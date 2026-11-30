"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Hoja } from "@/components/hoja";
import { IconoAtencion } from "@/components/iconos";
import { Opcion } from "@/components/opcion";
import { Tarjeta } from "@/components/tarjeta";
import type { ResumenCuenta } from "@/lib/salon/resumen";

import { cerrarCuenta, type PendientesPorEstado } from "./actions";

const formateadorPrecio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

function describirPendientes(pendientes: PendientesPorEstado): string {
  const partes: string[] = [];
  if (pendientes.pendiente > 0) {
    partes.push(
      `${pendientes.pendiente} pendiente${pendientes.pendiente === 1 ? "" : "s"}`,
    );
  }
  if (pendientes.en_preparacion > 0) {
    partes.push(`${pendientes.en_preparacion} en preparación`);
  }
  if (pendientes.listo > 0) {
    partes.push(
      `${pendientes.listo} listo${pendientes.listo === 1 ? "" : "s"} para llevar`,
    );
  }
  return partes.join(" · ");
}

/**
 * Cerrar la cuenta de la mesa. Pide intención a propósito, en dos pasos:
 * el botón de abajo de todo solo abre la hoja con el resumen, y adentro
 * hay que tildar que se entiende que no se deshace antes de poder
 * confirmar. Así un toque de más (o dos toques seguidos en el mismo lugar)
 * nunca cierra una mesa.
 *
 * Los pendientes que muestra son los de cuando se armó la página; el
 * bloqueo real lo hace la base al cerrar (ver ./actions.ts).
 *
 * **La capa a mano pasó a `Hoja`**, que es lo que trae el Escape, el foco
 * atrapado, el scroll del fondo bloqueado, el clic afuera y —de `sm` para
 * arriba— la tarjeta centrada en vez de la pantalla entera. Lo que la hoja
 * no tenía y este caso pidió es el **pie**: la acción iba con
 * `fixed inset-x-0 bottom-0`, que funciona cuando la capa tapa toda la
 * pantalla y se escapa de la tarjeta en cuanto deja de taparla.
 *
 * El botón que la abre es `texto` con tono de error, y es el caso que
 * justificó que esa variante acepte tono: cerrar una mesa es destructivo,
 * pero es también lo último que el mozo hace en cada mesa de cada turno, y
 * un botón rojo lleno repetido así deja de significar "ojo".
 */
export function CerrarCuenta({
  mesaId,
  mesaNombre,
  resumen,
  pendientes,
}: {
  mesaId: string;
  mesaNombre: string;
  resumen: ResumenCuenta;
  pendientes: PendientesPorEstado;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [abierta, setAbierta] = useState(false);
  const [entendido, setEntendido] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const faltan =
    pendientes.pendiente + pendientes.en_preparacion + pendientes.listo;

  function abrir() {
    setEntendido(false);
    setError(null);
    setAbierta(true);
  }

  function confirmar() {
    setError(null);
    iniciarTransicion(async () => {
      // Si cierra, la acción redirige a /app/salon y esto no vuelve.
      const resultado = await cerrarCuenta(mesaId);
      if (resultado.tipo === "pendientes") {
        // Algo cambió desde que se abrió la hoja (otra ronda, cocina
        // devolvió un ítem): se trae el estado real para mostrar qué falta.
        setError(
          `No se pudo cerrar: falta entregar ${describirPendientes(resultado.pendientes)}.`,
        );
        router.refresh();
        return;
      }
      setError(resultado.error);
    });
  }

  return (
    <>
      <section className="space-y-2 borde-t-operativa border-tinta pt-6">
        <p className="text-sm text-tinta-suave">
          Cuando la mesa terminó y ya se entregó todo.
        </p>
        <Boton
          densidad="operativa"
          variante="texto"
          tono="error"
          type="button"
          onClick={abrir}
        >
          Cerrar la cuenta…
        </Boton>
      </section>

      {abierta && (
        <Hoja
          densidad="operativa"
          titulo={`Cerrar ${mesaNombre}`}
          onCerrar={() => setAbierta(false)}
          etiquetaCerrar="Volver a la mesa sin cerrarla"
          pie={
            faltan > 0 ? (
              <Boton
                densidad="operativa"
                ancho="lleno"
                type="button"
                onClick={() => setAbierta(false)}
              >
                Volver a la mesa
              </Boton>
            ) : (
              <Boton
                densidad="operativa"
                variante="peligro"
                ancho="lleno"
                type="button"
                onClick={confirmar}
                disabled={!entendido}
                cargando={pendiente}
              >
                {pendiente ? "Cerrando…" : "Cerrar la mesa"}
              </Boton>
            )
          }
        >
          <div className="space-y-5">
            {resumen.lineas.length === 0 ? (
              <p className="text-base text-tinta-suave">
                No se cargó nada en esta mesa.
              </p>
            ) : (
              <Tarjeta densidad="operativa" relleno="sin">
                {resumen.lineas.map((linea, indice) => (
                  <div
                    key={linea.clave}
                    className={`flex items-start justify-between gap-3 px-4 py-3 ${
                      indice > 0 ? "borde-t-operativa border-tinta" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-base font-bold text-tinta">
                        {linea.cantidad}× {linea.nombre}
                      </p>
                      {linea.categoriaNombre && (
                        <p className="text-sm text-tinta-suave">
                          {linea.categoriaNombre}
                        </p>
                      )}
                      {linea.adicionalesConCosto.map((adicional) => (
                        <p
                          key={adicional.nombre}
                          className="text-sm text-tinta-suave"
                        >
                          + {adicional.nombre} (
                          {formateadorPrecio.format(adicional.precioExtra)})
                        </p>
                      ))}
                      {linea.cantidad > 1 && (
                        <p className="text-xs text-tinta-suave">
                          {formateadorPrecio.format(linea.precioUnidad)} c/u
                        </p>
                      )}
                    </div>
                    <p className="shrink-0 text-base font-bold text-tinta tabular-nums">
                      {formateadorPrecio.format(linea.subtotal)}
                    </p>
                  </div>
                ))}
              </Tarjeta>
            )}

            {/* El total en esmalte sólido y no en una tarjeta: es el único
                bloque de la hoja que el mozo le muestra a la mesa, así que
                tiene que leerse de lejos y de una. Sin borde — un sólido de
                marca sobre papel ya se separa solo. */}
            <div className="rounded-chapa bg-esmalte px-4 py-3 text-esmalte-texto">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-bold">Total</span>
                <span className="font-display text-display-md tabular-nums">
                  {formateadorPrecio.format(resumen.total)}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold uppercase">
                Documento no válido como factura
              </p>
            </div>

            {faltan > 0 ? (
              <CajaDeEstado
                tono="aviso"
                densidad="operativa"
                titulo="Todavía no se puede cerrar"
                icono={<IconoAtencion densidad="operativa" />}
              >
                Falta entregar {faltan} ítem{faltan === 1 ? "" : "s"}:{" "}
                {describirPendientes(pendientes)}.
              </CajaDeEstado>
            ) : (
              // `checked` y no `defaultChecked`: es la excepción escrita en
              // la sección 4.6 del doc — este control no viaja en ningún
              // `<form action={...}>`, así que no hay reset que lo toque y
              // controlarlo es lo correcto. Lo que lee es el botón del pie.
              <Opcion
                tipo="checkbox"
                densidad="operativa"
                checked={entendido}
                onChange={(evento) => setEntendido(evento.target.checked)}
                className="borde-operativa border-tinta"
              >
                Entiendo que cerrar la mesa no se puede deshacer
              </Opcion>
            )}

            {error && (
              <CajaDeEstado tono="error" densidad="operativa">
                {error}
              </CajaDeEstado>
            )}
          </div>
        </Hoja>
      )}
    </>
  );
}
