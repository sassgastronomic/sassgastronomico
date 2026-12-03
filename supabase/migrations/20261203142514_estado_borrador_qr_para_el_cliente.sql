-- ---------------------------------------------------------------------
-- El estado del borrador, para el cliente que está mirando su código
--
-- El problema: el cliente arma su pedido desde la mesa, confirma, y la
-- pantalla le muestra el QR. El mozo lo escanea y la ronda entra a la
-- cocina — pero la pantalla del cliente sigue diciendo "vigente", porque
-- lee de `localStorage` una foto que se guardó al crear el código. Se
-- queda mirando el celular sin saber si lo tomaron, que es justo el
-- momento de mayor incertidumbre del circuito.
--
-- La tabla no se toca: `convertir_borrador_qr` ya marca `usado_en` y
-- `pedido_id` en vez de borrar la fila, así que los tres estados ya
-- existen. Lo que falta es una puerta por la que el cliente pueda
-- preguntarlos.
--
-- **Por qué no alcanza `leer_borrador_qr`**: esa función está revocada
-- para `anon` y además exige `tiene_rol(comercio_id, '{duenio,mozo}')`, y
-- tiene que seguir así — devuelve los ítems, los precios de hoy y la
-- disponibilidad de cada línea, que es información del local y del
-- trabajo del mozo. Esta es su hermana chica: el estado y nada más.
-- ---------------------------------------------------------------------

create or replace function estado_borrador_qr(p_codigo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_borrador      borradores_pedido%rowtype;
  v_cargado       record;
  v_estado        text;
  -- Separados del `record` a propósito: en plpgsql, leer un campo de un
  -- `record` que nunca se asignó levanta "record is not assigned yet", y
  -- acá el `select` de abajo puede no correr nunca (si el borrador no se
  -- usó) o no encontrar nada (si el pedido se borró en cascada). Con dos
  -- variables sueltas, el caso normal es que queden en null.
  v_pedido_numero int  := null;
  v_mesa_nombre   text := null;
begin
  -- Mismo normalizado que `convertir_borrador_qr` y `leer_borrador_qr`:
  -- el código puede llegar en minúscula o con un espacio pegado.
  select * into v_borrador from borradores_pedido
   where codigo = upper(btrim(coalesce(p_codigo, '')));

  -- Un código que no existe devuelve null, igual que para el mozo. La
  -- pantalla del cliente lo trata como "no sé": se queda con lo que tenía
  -- guardado en vez de inventar un estado.
  if not found then
    return null;
  end if;

  -- **No se chequea ningún rol, y es el punto de toda la función.** Quien
  -- pregunta es el cliente que generó el código: anónimo, sin sesión y sin
  -- pertenecer a ningún comercio. Lo que lo autoriza es tener el código,
  -- que es la misma llave que ya usa `crear_borrador_qr` (también
  -- concedida a `anon`) y la que viaja dentro de su propio QR.
  --
  -- Qué se expone a quien tenga un código: que existe, en qué estado está,
  -- cuándo vence, y —si ya se cargó— el número de ronda, el nombre de la
  -- mesa y cuándo fue. Nada de ítems, precios, totales ni identidad del
  -- comercio: para eso está `leer_borrador_qr`, que sigue pidiendo rol.
  --
  -- Adivinar un código no es una vía: son 8 caracteres de base32 (40 bits,
  -- ~1,1 billones de combinaciones) que viven 30 minutos. Y el nombre de
  -- la mesa se lo estaría "revelando" a alguien que, para llegar hasta
  -- acá, ya tendría que tener el código del cliente en la mano.
  if v_borrador.usado_en is not null then
    v_estado := 'usado';
  elsif v_borrador.vence_en <= now() then
    v_estado := 'vencido';
  else
    v_estado := 'vigente';
  end if;

  -- Un borrador usado **siempre** tiene su pedido: el check
  -- `borradores_pedido_usado_con_pedido` exige que `usado_en` y `pedido_id`
  -- se escriban juntos, y el FK es `on delete cascade`, así que si el
  -- pedido se borra desaparece la fila entera en vez de quedar a medias.
  -- Comprobado contra la base: cero filas con `usado_en` sin `pedido_id`.
  --
  -- Las dos guardas de abajo quedan igual porque no cuestan nada y porque
  -- en plpgsql leer un campo de un `record` no asignado levanta un error
  -- en vez de dar null: si alguna vez ese check se relaja, esto devuelve
  -- "usado" sin el dónde en lugar de romper la pantalla del cliente.
  if v_borrador.pedido_id is not null then
    select pe.numero, m.nombre
      into v_cargado
      from pedidos pe
      left join cuentas cu on cu.id = pe.cuenta_id
      left join mesas m on m.id = cu.mesa_id
     where pe.id = v_borrador.pedido_id;

    if found then
      v_pedido_numero := v_cargado.numero;
      v_mesa_nombre := v_cargado.nombre;
    end if;
  end if;

  return jsonb_build_object(
    'estado', v_estado,
    'vence_en', v_borrador.vence_en,
    'usado_en', v_borrador.usado_en,
    'pedido_numero', v_pedido_numero,
    'mesa_nombre', v_mesa_nombre
  );
end;
$$;

comment on function estado_borrador_qr(text) is
  'El estado de un borrador de QR de mesa (vigente / usado / vencido) para '
  'el cliente anónimo que tiene el código. Sin ítems ni precios: para eso '
  'está leer_borrador_qr, que exige rol en el comercio.';

-- La convención de permisos del proyecto (docs/SCHEMA.md): se revoca de
-- `public` y se concede explícitamente a quien corresponde. Acá va `anon`,
-- que es el caso para el que existe, y `authenticated` porque el mismo
-- celular puede tener una sesión del local abierta (el dueño probando su
-- propio QR) y la respuesta no cambia según quién pregunte.
revoke execute on function estado_borrador_qr(text) from public;
grant execute on function estado_borrador_qr(text) to anon, authenticated;
