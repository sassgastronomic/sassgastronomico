"use client";

import { useOptimistic, useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Interruptor } from "@/components/interruptor";
import { Tarjeta } from "@/components/tarjeta";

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
 * se rearma con `revalidatePath`.
 *
 * **El bloque del link parpadeaba, y la causa estaba acá.** Antes el valor
 * optimista era un `useState` que se limpiaba a mano
 * (`setOptimista(null)`) apenas volvía la Server Action. Pero las props
 * nuevas llegan en un render posterior al de ese `setState`, así que entre
 * los dos quedaba una pasada con el valor **viejo** del servidor: el
 * interruptor volvía a su posición anterior y el bloque entero se
 * desmontaba y se volvía a montar.
 *
 * `useOptimistic` lo arregla porque no hay nada que limpiar a mano: React
 * se queda con el valor optimista **hasta que la transición termina**, y la
 * revalidación entra en esa misma transición. No hay ventana intermedia.
 * Mismo patrón que la lista de disponibilidad.
 *
 * El bloque sigue apareciendo y desapareciendo con el interruptor, y eso es
 * a propósito: con el QR apagado ese link no funciona —`/{slug}/mesa`
 * responde "acá el pedido se lo hacés al mozo"— así que dejarlo a la vista
 * sería ofrecer algo que no anda.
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
  const [copiado, setCopiado] = useState(false);
  // El valor que se ve: el del servidor, o el optimista mientras la acción
  // está en vuelo. React lo descarta solo al terminar la transición, con las
  // props ya actualizadas.
  const [prendido, aplicarOptimista] = useOptimistic(
    activo,
    (_actual, siguiente: boolean) => siguiente,
  );

  function alternar() {
    const siguiente = !prendido;
    setError(null);
    // Adentro de la transición, que es lo que `useOptimistic` necesita para
    // saber hasta cuándo sostener el valor.
    iniciarTransicion(async () => {
      aplicarOptimista(siguiente);
      const resultado = await cambiarQrMesa(siguiente);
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

  // Sin relleno propio por `className`: el `p-4` que tenía antes colisionaba
  // con el `p-6` de la densidad, y cuál gana lo decide el orden en que
  // Tailwind genera las dos clases, no el orden del `className`. El relleno
  // de una superficie sale de la densidad.
  return (
    <Tarjeta densidad="interna" as="section" aria-labelledby="titulo-qr-mesa">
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

        {/* `cargando` y no `disabled`: además de dejarlo inerte para que no
            se toque dos veces, prende la franja de la sección 6, que es lo
            que dice que algo está en curso. El interruptor ya se ve en la
            posición nueva, así que sin la franja no habría ninguna señal de
            que todavía falta confirmar. */}
        <Interruptor
          densidad="interna"
          prendido={prendido}
          onAlternar={alternar}
          etiquetaId="titulo-qr-mesa"
          cargando={pendiente}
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
            <Boton
              densidad="interna"
              variante="secundario"
              type="button"
              onClick={copiar}
            >
              {copiado ? "¡Copiado!" : "Copiar"}
            </Boton>
          </div>
        </div>
      )}
    </Tarjeta>
  );
}
