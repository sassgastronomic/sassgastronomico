"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Hoja } from "@/components/hoja";
import { Tarjeta } from "@/components/tarjeta";
import { formatearPrecio } from "@/lib/landing/precios";
import { suscribirseConSesion } from "@/lib/supabase/realtime";
import type { PendientesCaja, ResumenJornada } from "@/types/database";

import { abrirCaja, cerrarCaja } from "./actions";

type CajaAbiertaVista = {
  id: string;
  // Ya formateada ("mar 14/10").
  jornada: string;
  // false: quedó abierta la de una jornada anterior.
  esDeHoy: boolean;
  horaApertura: string;
  abiertaPor: string | null;
};

/**
 * Pantalla de caja (celular). Tres situaciones:
 * - cerrada: botón para abrir la jornada de hoy (o reabrirla, si ya se
 *   cerró hoy);
 * - abierta, de hoy: el resumen de la jornada y el botón para cerrarla;
 * - abierta, pero de una jornada anterior: lo mismo, con el aviso de que
 *   hay que cerrarla antes de abrir la de hoy (la base no deja abrir otra
 *   mientras tanto), para que los números de cada jornada no se mezclen.
 *
 * Se actualiza en vivo (caja, pedidos y mesas del comercio): lo que falta
 * para cerrar se va tachando solo a medida que se entrega.
 */
export function PantallaCaja({
  comercioId,
  jornadaHoy,
  cerradaHoy,
  abierta,
  resumen,
  conPedidosOnline,
}: {
  comercioId: string;
  jornadaHoy: string;
  cerradaHoy: boolean;
  abierta: CajaAbiertaVista | null;
  resumen: (ResumenJornada & { pendientes: PendientesCaja }) | null;
  conPedidosOnline: boolean;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cierre, setCierre] = useState<{
    jornada: string;
    reactivados: number;
  } | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    function programarRefresco() {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => router.refresh(), 400);
    }
    const desuscribirse = suscribirseConSesion((supabase) => {
      let canal = supabase.channel(`caja-${comercioId}`);
      for (const tabla of ["cajas", "pedidos", "cuentas"] as const) {
        canal = canal.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: tabla,
            filter: `comercio_id=eq.${comercioId}`,
          },
          programarRefresco,
        );
      }
      return canal.subscribe();
    });
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      desuscribirse();
    };
  }, [comercioId, router]);

  function abrir() {
    setError(null);
    setCierre(null);
    iniciarTransicion(async () => {
      const resultado = await abrirCaja();
      if (!resultado.ok) setError(resultado.error);
    });
  }

  function cerrar(caja: CajaAbiertaVista) {
    setConfirmando(false);
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await cerrarCaja(caja.id);
      if (resultado.tipo === "cerrada") {
        setCierre({ jornada: caja.jornada, reactivados: resultado.reactivados });
      } else if (resultado.tipo === "pendientes") {
        // La página ya se volvió a pedir: lo que falta aparece abajo.
        setError("Todavía hay cosas sin terminar: mirá abajo qué falta.");
        router.refresh();
      } else {
        setError(resultado.error);
      }
    });
  }

  const pendientes = resumen?.pendientes;
  const hayPendientes =
    !!pendientes &&
    (pendientes.mesas_abiertas.length > 0 ||
      pendientes.pedidos_sin_entregar.length > 0);

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-10">
      <h1 className="font-display text-display-sm uppercase">Caja</h1>

      {cierre && (
        /* `role="status"` va en el envoltorio y no en `CajaDeEstado`, que
           reserva su `role` para el `alert` del tono error: un cierre que
           salió bien se lee cuando el foco llega, no interrumpiendo. */
        <div role="status">
          <CajaDeEstado
            tono="exito"
            densidad="operativa"
            titulo={`Caja de la jornada ${cierre.jornada} cerrada.`}
          >
            {cierre.reactivados > 0
              ? `Se reactivaron ${cierre.reactivados} ${
                  cierre.reactivados === 1
                    ? "producto que estaba"
                    : "productos que estaban"
                } sin stock, para la jornada siguiente.`
              : "No había productos sin stock para reactivar."}
          </CajaDeEstado>
        </div>
      )}

      {error && (
        <CajaDeEstado tono="error" densidad="operativa">
          {error}
        </CajaDeEstado>
      )}

      {!abierta ? (
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="La caja está cerrada"
          accion={
            <>
              <Boton
                densidad="operativa"
                type="button"
                ancho="lleno"
                onClick={abrir}
                cargando={pendiente}
              >
                {pendiente
                  ? "Abriendo…"
                  : cerradaHoy
                    ? `Reabrir la caja de hoy (${jornadaHoy})`
                    : `Abrir la caja · jornada ${jornadaHoy}`}
              </Boton>
              {cerradaHoy && (
                <p className="mt-3 text-sm text-pretty">
                  La caja de hoy ya se cerró una vez. Si la reabrís, la
                  jornada sigue con los mismos números y el próximo cierre
                  vuelve a incluir todo el día.
                </p>
              )}
            </>
          }
        >
          Con la caja cerrada el local no opera:{" "}
          {conPedidosOnline ? "no entran pedidos online y " : ""}los mozos no
          pueden abrir mesas ni cargar pedidos.
        </CajaDeEstado>
      ) : (
        <>
          {!abierta.esDeHoy && (
            <CajaDeEstado
              tono="error"
              densidad="operativa"
              titulo="Quedó una jornada sin cerrar"
            >
              <ul className="list-disc pl-5">
                <li>Jornada {abierta.jornada}</li>
              </ul>
              <p className="mt-2 text-pretty">
                Cerrala antes de abrir la de hoy ({jornadaHoy}), así los
                números de cada jornada no se mezclan. Abajo está su resumen.
              </p>
            </CajaDeEstado>
          )}

          <Tarjeta densidad="operativa" as="section">
            <p className="flex items-center gap-2 text-base font-bold">
              {/* Cuadrado: un punto no comunica nada por ser redondo, y el
                  canto recto es la regla. La palabra al lado hace el
                  trabajo. */}
              <span aria-hidden="true" className="h-2.5 w-2.5 bg-exito-solido" />
              Caja abierta · jornada {abierta.jornada}
            </p>
            <p className="mt-1 text-sm text-tinta-suave">
              Desde las {abierta.horaApertura}
              {abierta.abiertaPor ? `, la abrió ${abierta.abiertaPor}` : ""}.
            </p>
            {abierta.esDeHoy && conPedidosOnline && (
              <Boton
                href="/app/pedidos"
                densidad="operativa"
                variante="secundario"
                className="mt-3"
              >
                Ir a pedidos online →
              </Boton>
            )}
          </Tarjeta>

          {resumen && <ResumenDeJornada resumen={resumen} />}

          {hayPendientes && pendientes && (
            <CajaDeEstado
              tono="error"
              densidad="operativa"
              titulo="Para cerrar la caja falta:"
            >
              <ul className="list-disc space-y-1 pl-5">
                {pendientes.mesas_abiertas.length > 0 && (
                  <li>
                    {pendientes.mesas_abiertas.length === 1
                      ? "1 mesa con la cuenta abierta"
                      : `${pendientes.mesas_abiertas.length} mesas con la cuenta abierta`}
                    : {pendientes.mesas_abiertas.join(", ")}
                  </li>
                )}
                {pendientes.pedidos_sin_entregar.length > 0 && (
                  <li>
                    {pendientes.pedidos_sin_entregar.length === 1
                      ? "1 pedido sin entregar"
                      : `${pendientes.pedidos_sin_entregar.length} pedidos sin entregar`}
                    :{" "}
                    {pendientes.pedidos_sin_entregar
                      .map((numero) => `#${numero}`)
                      .join(", ")}
                  </li>
                )}
              </ul>
              <p className="mt-2 text-sm text-pretty">
                Las mesas se cierran desde Atender mesas; los pedidos se
                entregan o se cancelan
                {conPedidosOnline ? " desde Pedidos online" : ""}.
              </p>
            </CajaDeEstado>
          )}

          <Boton
            densidad="operativa"
            type="button"
            ancho="lleno"
            onClick={() => setConfirmando(true)}
            disabled={hayPendientes}
            cargando={pendiente}
          >
            {pendiente
              ? "Cerrando…"
              : `Cerrar la caja · jornada ${abierta.jornada}`}
          </Boton>

          {confirmando && (
            /* Era una capa a mano con Escape y nada más: sin foco atrapado y
               sin devolver el foco al cerrar. `Hoja` trae las tres, y el
               botón de cerrar del encabezado es el mismo "Volver" — por eso
               el foco arranca ahí, que es la opción que no hace nada. */
            <Hoja
              densidad="operativa"
              titulo={`¿Cerrar la caja de la jornada ${abierta.jornada}?`}
              etiquetaCerrar="Volver sin cerrar la caja"
              onCerrar={() => setConfirmando(false)}
            >
              <p className="text-base text-pretty">
                Hasta que se abra de nuevo no entran pedidos ni se abren
                mesas. Los productos marcados sin stock se reactivan para la
                jornada siguiente.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-2">
                <Boton
                  densidad="operativa"
                  variante="secundario"
                  type="button"
                  onClick={() => setConfirmando(false)}
                >
                  Volver
                </Boton>
                <Boton
                  densidad="operativa"
                  type="button"
                  onClick={() => cerrar(abierta)}
                >
                  Sí, cerrar
                </Boton>
              </div>
            </Hoja>
          )}
        </>
      )}
    </div>
  );
}

function ResumenDeJornada({ resumen }: { resumen: ResumenJornada }) {
  const { pedidos } = resumen;
  return (
    <Tarjeta densidad="operativa" as="section" className="space-y-4">
      <h2 className="text-lg font-extrabold">Resumen de la jornada</h2>

      <div className="grid grid-cols-2 gap-3">
        {/* Los números van en Archivo 800 y no en Anton: `tabular-nums`
            necesita que la fuente tenga cifras de ancho fijo, y es lo que
            hace que una columna de precios quede alineada. El display queda
            para el título de la pantalla. */}
        <div className="col-span-2 rounded-chapa bg-crema p-4">
          <p className="text-sm text-tinta-suave">Total vendido</p>
          <p className="text-2xl font-extrabold tabular-nums">
            {formatearPrecio(resumen.total)}
          </p>
        </div>
        <div className="rounded-chapa bg-crema p-4">
          <p className="text-sm text-tinta-suave">Salón</p>
          <p className="text-xl font-extrabold tabular-nums">
            {pedidos.salon_mesas} {pedidos.salon_mesas === 1 ? "mesa" : "mesas"}
          </p>
          <p className="text-sm text-tinta-suave">
            {pedidos.salon_rondas}{" "}
            {pedidos.salon_rondas === 1 ? "ronda" : "rondas"}
          </p>
        </div>
        <div className="rounded-chapa bg-crema p-4">
          <p className="text-sm text-tinta-suave">Take away</p>
          <p className="text-xl font-extrabold tabular-nums">
            {pedidos.take_away} {pedidos.take_away === 1 ? "pedido" : "pedidos"}
          </p>
        </div>
      </div>
      {pedidos.cancelados > 0 && (
        <p className="text-sm text-tinta-suave">
          {pedidos.cancelados}{" "}
          {pedidos.cancelados === 1 ? "pedido cancelado" : "pedidos cancelados"}{" "}
          (no suman al total).
        </p>
      )}

      <div>
        <h3 className="text-base font-bold">Por categoría</h3>
        {resumen.categorias.length === 0 ? (
          /* Vacío en línea (sección 4.3): esto va adentro de una tarjeta que
             ya tiene marco propio, así que es una línea de texto y no una
             caja punteada. */
          <p className="mt-1 text-base text-tinta-suave">
            Todavía no hay ventas en esta jornada.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-borde-suave rounded-chapa borde-operativa border-tinta">
            {resumen.categorias.map((categoria) => (
              <li key={categoria.nombre}>
                <details>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0">
                      <span className="block font-bold">
                        {categoria.nombre}
                      </span>
                      <span className="block text-sm text-tinta-suave">
                        {categoria.unidades}{" "}
                        {categoria.unidades === 1 ? "unidad" : "unidades"} ·
                        tocá para ver los productos
                      </span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">
                      {formatearPrecio(categoria.total)}
                    </span>
                  </summary>
                  <ul className="space-y-1 borde-t-operativa border-borde-suave bg-crema px-4 py-3 text-sm">
                    {categoria.productos.map((producto) => (
                      <li
                        key={producto.nombre}
                        className="flex justify-between gap-3"
                      >
                        <span className="text-tinta-suave">
                          {producto.unidades} × {producto.nombre}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatearPrecio(producto.total)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-xs text-pretty text-tinta-suave">
        Resumen interno de gestión: cuenta solo los pedidos de esta jornada y
        lo cancelado no suma. No es un comprobante y no reemplaza el cierre
        fiscal ni los comprobantes del local.
      </p>
    </Tarjeta>
  );
}
