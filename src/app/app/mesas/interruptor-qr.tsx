"use client";

import { useState, useTransition } from "react";

import { CajaDeEstado } from "@/components/caja-de-estado";
import { Interruptor } from "@/components/interruptor";

import { cambiarQrMesa } from "./actions";

/**
 * El interruptor del pedido por QR de mesa, en la pantalla donde el dueño
 * configura el salón.
 *
 * Viene apagado: es una forma de trabajar que el local tiene que elegir, no
 * algo que le aparezca solo. Mientras está prendido, el link de abajo es el
 * que va impreso en las mesas — **el mismo para todas**: el cliente no
 * elige mesa, la elige el mozo al escanear el código que la pantalla del
 * cliente le muestra.
 *
 * El estado que manda es el del servidor (`activo`), que llega por props y
 * se rearma con `revalidatePath`. `optimista` es solo para que el
 * interruptor no quede quieto mientras viaja la llamada.
 */
export function InterruptorQrMesa({
  activo,
  linkMesa,
}: {
  activo: boolean;
  // Absoluto: es para copiar y generar el QR impreso, no para navegar.
  linkMesa: string;
}) {
  const [pendiente, iniciarTransicion] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimista, setOptimista] = useState<boolean | null>(null);
  const [copiado, setCopiado] = useState(false);

  const prendido = optimista ?? activo;

  function alternar() {
    if (pendiente) return;
    const siguiente = !prendido;
    setError(null);
    setOptimista(siguiente);

    iniciarTransicion(async () => {
      const resultado = await cambiarQrMesa(siguiente);
      setOptimista(null);
      if (!resultado.ok) setError(resultado.error);
    });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(linkMesa);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles (o sin https): el link está a la vista
      // igual, se puede seleccionar a mano.
      setError("No se pudo copiar. Seleccioná el link y copialo a mano.");
    }
  }

  return (
    <section
      aria-labelledby="titulo-qr-mesa"
      className="rounded-interna border-borde-suave borde-interna bg-papel p-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="titulo-qr-mesa" className="text-sm font-medium text-tinta">
            Pedido por QR en la mesa
          </h2>
          <p className="mt-1 text-sm text-tinta-suave">
            El cliente arma su pedido en el celular y le muestra un código al
            mozo, que elige la mesa y lo carga. Nada entra a la cocina hasta
            que el mozo lo escanea.
          </p>
        </div>

        <Interruptor
          densidad="interna"
          prendido={prendido}
          onAlternar={alternar}
          etiquetaId="titulo-qr-mesa"
          disabled={pendiente}
        />
      </div>

      {error && (
        <CajaDeEstado tono="error" densidad="interna" className="mt-3">
          {error}
        </CajaDeEstado>
      )}

      {prendido && (
        <div className="mt-4 borde-t-interna border-borde-suave pt-4">
          <p className="text-sm font-medium text-tinta">
            El QR de las mesas apunta acá
          </p>
          <p className="mt-1 text-sm text-tinta-suave">
            Es el mismo para todas las mesas: generá un QR con este link e
            imprimilo.
          </p>
          <div className="mt-2 flex items-center gap-2">
            {/* `font-codigo`, el stack monoespaciado del sistema: es
                exactamente el caso para el que existe — una cadena que se
                lee carácter por carácter para comprobar que no se copió
                mal. El otro lugar es la contraseña generada de
                /app/usuarios/nuevo. */}
            <code className="min-w-0 flex-1 overflow-x-auto rounded-interna bg-crema px-3 py-2 font-codigo text-sm whitespace-nowrap text-tinta">
              {linkMesa}
            </code>
            <button
              type="button"
              onClick={copiar}
              className="min-h-[var(--alto-interna)] shrink-0 rounded-interna border-borde-suave borde-interna bg-papel px-3 py-2 text-sm font-medium text-tinta transition hover:bg-crema"
            >
              {copiado ? "¡Copiado!" : "Copiar"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
