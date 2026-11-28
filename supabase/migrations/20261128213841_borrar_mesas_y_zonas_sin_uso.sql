-- =====================================================================
-- Borrado real de mesas y zonas, acotado a lo que nunca se usó.
--
-- La regla de oro 2 del proyecto es "no se borra, se desactiva", y sigue
-- valiendo para todo lo que tuvo uso: un pedido viejo tiene que poder
-- seguir contando de qué mesa salió. Pero desactivar es el único camino
-- también para una mesa creada por error o una zona de prueba, y eso deja
-- basura permanente en la pantalla del dueño. Esta migración abre la
-- excepción, con el límite más estrecho posible:
--
--   * Una mesa se borra solo si no tiene **ninguna** cuenta asociada, ni
--     abierta ni cerrada. Con una sola, el único camino sigue siendo
--     desactivarla.
--   * Una zona se borra solo si no tiene **ninguna** mesa, activa o
--     inactiva. No se borra nada en cascada.
--
-- Por qué la regla va acá y no solo en la pantalla: las policies
-- `mesas_duenio` y `zonas_duenio` son `for all`, así que RLS ya le permite
-- al dueño un DELETE directo. Sin estas funciones, lo único que frena un
-- borrado indebido son las dos claves foráneas
-- (`cuentas_mesa_id_fkey` y `mesas_zona_id_fkey`, las dos `no action`), que
-- **sí** son un candado del motor —por eso el dato nunca se puede perder—
-- pero contestan un `23503` ilegible. Estas funciones hacen explícita la
-- regla y devuelven un mensaje que la pantalla puede mostrar tal cual.
--
-- Las dos son `security definer`, así que corren sin RLS: el candado de
-- permisos va adentro, con `tiene_rol`. Ese helper ya exige miembro activo,
-- comercio activo y plan que permita el rol, igual que en
-- `actualizar_zona_con_mesas`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Borrar una mesa
-- ---------------------------------------------------------------------
create or replace function borrar_mesa(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_comercio_id uuid;
  v_cuentas     int;
begin
  select comercio_id into v_comercio_id from mesas where id = p_id;

  if not found then
    raise exception 'Mesa no encontrada';
  end if;

  -- El rol se chequea antes de contar cuentas: quien no es dueño de este
  -- comercio no se entera de nada sobre la mesa, ni de si tuvo uso. Mismo
  -- orden que `convertir_borrador_qr` y `leer_borrador_qr`.
  if not tiene_rol(v_comercio_id, '{duenio}') then
    raise exception 'No autorizado';
  end if;

  -- Sin filtrar por estado: una cuenta cerrada es historial y pesa igual
  -- que una abierta. Y sin filtrar por comercio_id tampoco hace falta —
  -- `cuentas.mesa_id` ya apunta a esta mesa, que es de este comercio.
  select count(*) into v_cuentas from cuentas where mesa_id = p_id;

  if v_cuentas > 0 then
    raise exception 'Esta mesa ya se usó: tiene % cuenta(s) registrada(s). Desactivala en vez de borrarla.', v_cuentas;
  end if;

  delete from mesas where id = p_id;
end;
$$;

revoke execute on function borrar_mesa(uuid) from public, anon;

grant execute on function borrar_mesa(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Borrar una zona
-- ---------------------------------------------------------------------
create or replace function borrar_zona(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_comercio_id uuid;
  v_mesas       int;
begin
  select comercio_id into v_comercio_id from zonas where id = p_id;

  if not found then
    raise exception 'Zona no encontrada';
  end if;

  if not tiene_rol(v_comercio_id, '{duenio}') then
    raise exception 'No autorizado';
  end if;

  -- Activas e inactivas: una mesa inactiva sigue existiendo y sigue
  -- apuntando a esta zona. Nada se borra en cascada, así que el dueño
  -- tiene que mover o borrar esas mesas primero.
  select count(*) into v_mesas from mesas where zona_id = p_id;

  if v_mesas > 0 then
    raise exception 'Esta zona tiene % mesa(s). Movelas a otra zona o borralas antes de borrar la zona.', v_mesas;
  end if;

  -- A propósito **no** se protege a la última zona del comercio, al revés
  -- de lo que hace `actualizar_zona_con_mesas` al desactivar. Esa
  -- protección existe para que el salón no quede sin ninguna zona activa
  -- teniendo mesas; una zona sin mesas no puede dejar nada huérfano, y
  -- /app/mesas ya guía a crear una zona cuando no hay ninguna.
  delete from zonas where id = p_id;
end;
$$;

revoke execute on function borrar_zona(uuid) from public, anon;

grant execute on function borrar_zona(uuid) to authenticated;
