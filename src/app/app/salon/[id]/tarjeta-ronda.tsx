"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Una ronda en la lista de la mesa, y el destaque de la que se acaba de
 * cargar.
 *
 * El problema que resuelve: el mozo confirma el pedido desde la hoja del
 * carrito, que es una capa a pantalla completa. Al cerrarse lo dejaba
 * parado en la lista de productos, con el buscador arriba — o sea, en la
 * misma pantalla de antes, sin ninguna señal de que el pedido entró. Y la
 * lista de rondas está más abajo, fuera de la vista.
 *
 * Así que la ronda nueva se viene a buscar sola: se trae al centro de la
 * pantalla y se pinta de verde con un tilde. La prueba de que el pedido
 * entró es la ronda **renderizada por el servidor**, no un cartel del
 * cliente diciendo que salió bien.
 *
 * Cuál es la nueva lo decide la página, con el número que viaja en
 * `?cargada=` (ver ./carga-pedido.tsx): mismo mecanismo de query param que
 * ya usa /app/salon para sus avisos.
 */

/**
 * Cuánto dura el verde. Suficiente para que el mozo lo vea incluso si
 * levantó la vista un segundo, y lo bastante corto para que no quede
 * mintiendo: la pantalla se vuelve a dibujar sola cuando cocina mueve algo
 * (ver ../actualizar-en-vivo.tsx), y una ronda de hace veinte minutos
 * marcada como "recién cargada" sería peor que no marcar nada.
 */
const DESTAQUE_MS = 15_000;

function IconoTilde({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

export function TarjetaRonda({
  destacada,
  children,
}: {
  destacada: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [resaltada, setResaltada] = useState(destacada);

  useEffect(() => {
    if (!destacada) return;

    // Scrollear acá y no desde quien confirma: este efecto corre cuando la
    // tarjeta ya existe en el DOM, así que no hay nada que esperar ni
    // ningún temporizador que adivinar. Es también el único caso que
    // funciona con la primera ronda de la mesa, cuando la lista todavía no
    // estaba dibujada.
    ref.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "center",
    });

    const temporizador = setTimeout(() => setResaltada(false), DESTAQUE_MS);
    return () => clearTimeout(temporizador);
  }, [destacada]);

  return (
    <div
      ref={ref}
      // Las dos ramas llevan el borde y el fondo completos: `border` y
      // `border-4` (o `bg-white` y `bg-green-50`) juntos se resuelven por
      // el orden del CSS, no por el de las clases.
      className={`rounded-2xl p-4 transition-colors duration-700 ${
        resaltada
          ? "border-4 border-green-600 bg-green-50"
          : "border border-neutral-200 bg-white"
      }`}
    >
      {resaltada && (
        <p
          // `role="status"`: el lector de pantalla lo anuncia solo, sin
          // robarle el foco a nada.
          role="status"
          className="mb-3 flex items-center gap-2 text-lg font-bold text-green-800"
        >
          <IconoTilde className="h-6 w-6 shrink-0" />
          Cargada
        </p>
      )}
      {children}
    </div>
  );
}
