import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { IconoAtencion, IconoTilde, IconoVolver } from "@/components/iconos";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerCajaAbierta } from "@/lib/caja/caja";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { formatearPrecio } from "@/lib/landing/precios";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import {
  esCodigoBorrador,
  normalizarCodigoBorrador,
} from "@/lib/qr-mesa/codigo";
import { obtenerZonasConMesas } from "@/lib/salon/mesas";
import { formatearTiempoAbierta } from "@/lib/salon/tiempo";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { BorradorQrLeido } from "@/types/database";

import { Confirmacion } from "./confirmacion";

/**
 * La pantalla del mozo: cierra el circuito del pedido por QR de mesa.
 *
 * El cliente armó su pedido en /{slug}/mesa y su celular le muestra un QR.
 * Ese QR es un link a esta dirección (`linkEscaneoMozo`, ver
 * src/lib/landing/link.ts), así que el mozo lo escanea con la cámara
 * nativa de su celular y cae acá, en la app donde ya está logueado. No hay
 * lector de QR dentro de la app a propósito: la cámara del sistema es más
 * rápida y no hay que pedirle permisos a nada.
 *
 * Nada de lo que ve acá está cargado todavía: el borrador no es un pedido.
 * El pedido nace cuando el mozo elige la mesa y confirma.
 *
 * Toda la plata y la disponibilidad salen de `leer_borrador_qr`, no del
 * código del QR: el QR solo trae ocho caracteres.
 */

// ---------------------------------------------------------------------
// Piezas compartidas por todos los estados de la pantalla
// ---------------------------------------------------------------------

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6 pb-8">
      <Boton
        href="/app/salon"
        densidad="operativa"
        variante="texto"
        icono={<IconoVolver densidad="operativa" />}
      >
        Mesas
      </Boton>
      {children}
    </div>
  );
}

/**
 * El pedido del cliente, línea por línea. Se muestra en todos los estados.
 *
 * `avisarFaltas` se apaga cuando el borrador ya se cargó: lo que se ve ahí
 * es lo que el cliente pidió, pero la ronda ya entró con los precios y el
 * stock de ese momento. Marcar ahora "ya no está disponible" sobre algo que
 * la cocina ya está haciendo sería mentirle al mozo. Con el código vencido,
 * en cambio, sí conviene avisar: el cliente lo va a tener que armar de
 * nuevo, y mejor que se entere antes de qué falta.
 */
function DetalleBorrador({
  borrador,
  avisarFaltas = true,
}: {
  borrador: BorradorQrLeido;
  avisarFaltas?: boolean;
}) {
  const unidades = borrador.items.reduce(
    (suma, item) => suma + item.cantidad,
    0,
  );

  return (
    <section aria-labelledby="titulo-detalle" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-detalle" className="font-display text-xl uppercase">
          Lo que pidió
        </h2>
        <span className="text-sm text-tinta-suave">
          {unidades} {unidades === 1 ? "unidad" : "unidades"} · código{" "}
          <span className="font-codigo font-bold tracking-widest">
            {borrador.codigo}
          </span>
        </span>
      </div>

      {/* `<ul>` adentro de la superficie y no `as` de la tarjeta: `Tarjeta`
          no pinta listas, y acá hace falta que siga siendo una lista para
          que un lector de pantalla diga "lista de 4 elementos". */}
      <Tarjeta densidad="operativa" relleno="sin">
        <ul>
          {borrador.items.map((item, indice) => (
            <li
              // El borrador no tiene ids de línea, y el orden no cambia
              // nunca (es el que armó el cliente): el índice alcanza como
              // clave.
              key={indice}
              className={`flex items-start justify-between gap-4 px-4 py-3 ${
                indice > 0 ? "borde-t-operativa border-tinta" : ""
              }`}
            >
              <div className="min-w-0">
                <p className="text-lg font-bold text-tinta">
                  {item.cantidad}×{" "}
                  {item.nombre ?? "Un producto que ya no está en la carta"}
                </p>
                {item.categoria_nombre && (
                  <p className="text-sm text-tinta-suave">
                    {item.categoria_nombre}
                  </p>
                )}
                {item.adicionales.length > 0 && (
                  <p className="text-sm text-tinta-suave">
                    Con: {item.adicionales.map((a) => a.nombre).join(", ")}
                  </p>
                )}
                {item.nota && (
                  <p className="text-base font-bold text-aviso-texto">
                    &quot;{item.nota}&quot;
                  </p>
                )}
                {/* Lo no disponible pasó de pintar la fila entera de rojo a
                    una pastilla: la fila vive sobre la superficie de la
                    tarjeta, que ya trae su fondo. */}
                {avisarFaltas && !item.disponible && (
                  <Pastilla
                    tono="error"
                    densidad="operativa"
                    intensidad="solido"
                    className="mt-1"
                  >
                    Ya no está disponible
                  </Pastilla>
                )}
                {/* Los agregados caídos no bloquean nada: la base los
                    filtra y carga la línea sin ellos. Se avisa para que el
                    mozo se lo diga al cliente antes y no después. */}
                {avisarFaltas && item.adicionales_caidos > 0 && (
                  <p className="mt-1 text-sm font-bold text-aviso-texto">
                    {item.adicionales_caidos === 1
                      ? "Un agregado que eligió ya no está: va sin eso"
                      : `${item.adicionales_caidos} agregados que eligió ya no están: va sin eso`}
                  </p>
                )}
              </div>
              <p className="shrink-0 text-base font-bold tabular-nums">
                {formatearPrecio(item.subtotal)}
              </p>
            </li>
          ))}
        </ul>
      </Tarjeta>

      <div className="flex items-baseline justify-between gap-4 px-1">
        <span className="text-lg font-bold text-tinta">Total</span>
        <span className="font-display text-xl tabular-nums">
          {formatearPrecio(borrador.total)}
        </span>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------
// La página
// ---------------------------------------------------------------------

export default async function PaginaCodigoQr({
  params,
  searchParams,
}: PageProps<"/app/qr/[codigo]">) {
  const [{ codigo }, parametros] = await Promise.all([params, searchParams]);

  // Autorización propia, sin depender del menú: dueño o mozo, con plan que
  // incluya salón. Mismo criterio que /app/salon, y repetido en la acción
  // (una página no es una frontera de seguridad: la acción se puede llamar
  // sin pasar por acá).
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio" && contexto.rol !== "mozo") {
    redirect("/app");
  }
  if (!planPermiteSalon(contexto.comercio.plan)) {
    redirect("/app");
  }

  const normalizado = normalizarCodigoBorrador(codigo);

  // El formato se chequea antes de ir a la base: un link mal copiado no
  // tiene por qué costar una consulta.
  if (!esCodigoBorrador(normalizado)) {
    return (
      <Marco>
        {/* El `Aviso` local se fue entero: era un `role="alert"` con tres
            paletas a mano, y es exactamente lo que `CajaDeEstado` hace —
            con el título, el icono y la acción en sus propios huecos, y con
            el `role="alert"` reservado para el tono de error, que es el
            único que puede interrumpir a un lector de pantalla. */}
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="Ese código no es válido"
          icono={<IconoAtencion densidad="operativa" />}
          accion={
            <Boton href="/app/qr" densidad="operativa" variante="secundario">
              Escribir el código de nuevo
            </Boton>
          }
        >
          Un código del cliente tiene 8 letras y números. Si lo estás
          tipeando, fijate de copiarlo igual que en su pantalla.
        </CajaDeEstado>
      </Marco>
    );
  }

  const supabase = await crearClienteServidor();
  const { data: borrador } = await supabase.rpc("leer_borrador_qr", {
    p_codigo: normalizado,
  });

  // `leer_borrador_qr` devuelve null si el código no existe o si quien
  // pregunta no atiende en ese comercio. La comparación de `comercio_id`
  // es para el caso raro del usuario que es miembro de más de un comercio:
  // `tiene_rol` mira cualquier membresía activa, pero la app entra a uno
  // solo (ver src/lib/comercio/contexto.ts), y la lista de mesas y la
  // conversión son de ese.
  if (!borrador || borrador.comercio_id !== contexto.comercio.id) {
    return (
      <Marco>
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="Ese código no existe o ya se borró"
          icono={<IconoAtencion densidad="operativa" />}
          accion={
            <Boton href="/app/salon" densidad="operativa" variante="secundario">
              Cargarlo a mano en una mesa
            </Boton>
          }
        >
          Puede que el cliente lo haya armado hace mucho —los códigos valen
          30 minutos— o que esté mostrando el de otro local. Pedile que lo
          arme de nuevo desde el QR de la mesa.
        </CajaDeEstado>
      </Marco>
    );
  }

  // Ya se cargó: el caso del segundo escaneo del mismo QR (el mozo dudó, o
  // escanearon dos, o otro mozo llegó primero). No es un error, es la
  // respuesta a "¿entró?".
  //
  // **Que no se cargue dos veces no depende de esta pantalla.**
  // `convertir_borrador_qr` toma la fila con `for update` y corta con "Ese
  // pedido ya se cargó en una mesa" antes de escribir nada, así que dos
  // mozos escaneando a la vez no pueden crear dos rondas: el segundo espera
  // en el lock y encuentra el borrador usado. Comprobado llamando a la
  // función dos veces contra la base, dentro de una transacción revertida.
  // Esto de acá es para que el mozo entienda qué pasó, no para impedirlo.
  if (borrador.estado === "usado") {
    const cargado = borrador.cargado;
    return (
      <Marco>
        {/* Tono `exito` y no neutro: el segundo escaneo del mismo QR no es
            un problema, es la respuesta a "¿entró?". Era la única de las
            tres paletas del `Aviso` local que no decía nada. */}
        <CajaDeEstado
          tono="exito"
          densidad="operativa"
          titulo="Este pedido ya está cargado"
          icono={<IconoTilde densidad="operativa" />}
          accion={
            cargado?.mesa_id ? (
              <Boton
                href={`/app/salon/${cargado.mesa_id}`}
                densidad="operativa"
                variante="secundario"
              >
                Ver {cargado.mesa_nombre ?? "la mesa"}
              </Boton>
            ) : undefined
          }
        >
          {cargado ? (
            <>
              Entró como la{" "}
              <strong className="font-bold">
                ronda #{cargado.pedido_numero ?? "—"}
              </strong>
              {cargado.mesa_nombre && (
                <>
                  {" "}
                  en <strong className="font-bold">{cargado.mesa_nombre}</strong>
                </>
              )}{" "}
              {/* Hace cuánto: es lo que distingue "lo acabo de cargar yo"
                  de "lo cargó otro hace veinte minutos", que son dos
                  situaciones muy distintas para el mozo que tiene al
                  cliente esperando. */}
              <strong className="font-bold">
                {formatearTiempoAbierta(cargado.usado_en)}
              </strong>
              . No hace falta cargarlo otra vez.
            </>
          ) : (
            <>
              Ya se usó para cargar una ronda. No hace falta cargarlo otra
              vez.
            </>
          )}
        </CajaDeEstado>
        <DetalleBorrador borrador={borrador} avisarFaltas={false} />
      </Marco>
    );
  }

  if (borrador.estado === "vencido") {
    return (
      <Marco>
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="Este código venció"
          icono={<IconoAtencion densidad="operativa" />}
          accion={
            <Boton href="/app/salon" densidad="operativa" variante="secundario">
              Cargarlo a mano en una mesa
            </Boton>
          }
        >
          Un código vale 30 minutos desde que el cliente lo arma. Pedile que
          lo arme de nuevo con el QR de la mesa: en su pantalla ya le
          aparece el botón para hacerlo, con el pedido guardado.
        </CajaDeEstado>
        <DetalleBorrador borrador={borrador} />
      </Marco>
    );
  }

  // Vigente: ahora sí hacen falta las mesas y el estado de la caja.
  const [zonas, caja] = await Promise.all([
    obtenerZonasConMesas(contexto.comercio.id),
    obtenerCajaAbierta(contexto.comercio.id),
  ]);
  const cajaAbierta = caja !== null;

  // `?mesa=` (viene del detalle de una mesa, ver /app/salon/[id]): se
  // valida contra la lista, nunca se confía en el parámetro.
  const mesaPedida =
    typeof parametros.mesa === "string" ? parametros.mesa : null;
  const mesaInicial =
    zonas.flatMap((zona) => zona.mesas).some((mesa) => mesa.id === mesaPedida)
      ? mesaPedida
      : null;

  return (
    <Marco>
      <div>
        <h1 className="font-display text-display-sm uppercase">
          Pedido del cliente
        </h1>
        <p className="mt-1 text-base text-tinta-suave">
          Todavía no entró a la cocina. Elegí la mesa y confirmá.
        </p>
      </div>

      {/* El interruptor apagado NO bloquea: apagarlo corta los borradores
          nuevos, no el que un cliente ya tiene en la mano. Mismo criterio
          que `convertir_borrador_qr`, que tampoco lo revalida. */}
      {!contexto.comercio.qr_mesa_activo && (
        <CajaDeEstado
          tono="atencion"
          densidad="operativa"
          titulo="El pedido por QR está apagado ahora"
        >
          Este código se armó antes de que lo apagaran, así que se puede
          cargar igual.
        </CajaDeEstado>
      )}

      <DetalleBorrador borrador={borrador} />

      {borrador.hay_no_disponibles ? (
        // Todo o nada: `crear_ronda_en_cuenta` corta con la primera línea
        // que no esté disponible, así que no se ofrece un botón que no
        // puede funcionar.
        <CajaDeEstado
          tono="error"
          densidad="operativa"
          titulo="Así no se puede cargar"
          accion={
            <Boton href="/app/salon" densidad="operativa" variante="secundario">
              Cargarlo a mano en una mesa
            </Boton>
          }
        >
          Lo que está marcado arriba ya no se vende. Decile al cliente que
          arme el pedido de nuevo sin eso, o cargáselo a mano con lo que sí
          hay.
        </CajaDeEstado>
      ) : !cajaAbierta ? (
        // Sin caja no entra ningún pedido: lo rechaza el trigger
        // `pedido_numero` en la base. Se avisa en vez de dejar tocar un
        // botón que va a fallar.
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="La caja no está abierta"
          icono={<IconoAtencion densidad="operativa" />}
        >
          Sin la caja abierta no entra ningún pedido. Pedile al mostrador
          que la abra y volvé a escanear el código del cliente: sigue
          valiendo.
        </CajaDeEstado>
      ) : zonas.length === 0 ? (
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="No hay mesas donde cargarlo"
          icono={<IconoAtencion densidad="operativa" />}
        >
          Este local todavía no tiene mesas activas. Pedile al dueño que las
          cargue en &quot;Configurar mesas&quot;.
        </CajaDeEstado>
      ) : (
        <Confirmacion
          codigo={borrador.codigo}
          zonas={zonas}
          mesaInicial={mesaInicial}
        />
      )}
    </Marco>
  );
}
