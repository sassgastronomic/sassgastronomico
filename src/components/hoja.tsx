"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * La hoja del sistema de diseño (docs/DISENO.md, 4.4).
 *
 * Reemplaza los 10 lugares que abrían una capa encima de la pantalla con 7
 * cadenas distintas, dos patrones de fondo y `z-50` / `z-60` sin regla
 * escrita. Ahora la capa es un token (`--z-hoja`) y el fondo es `--color-velo`
 * en las tres densidades.
 *
 * **Es el único de los cinco componentes con `"use client"`**, y no por
 * estilo: necesita el DOM para cerrar con Escape, para atrapar el foco y
 * para devolverlo a donde estaba.
 *
 * Se monta cuando está abierta y se desmonta cuando se cierra —
 * `{abierto && <Hoja …/>}`— en vez de llevar una prop `abierta`. Así el
 * trabajo de montaje (bloquear el scroll, guardar el foco) y el de
 * desmontaje (devolverlo) son el efecto y su propia limpieza, sin una rama
 * que decida si corresponde.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * **El ancho decide si ocupa todo, no la densidad.** A pantalla completa en
 * anchos de celular, donde una tarjeta centrada con velo alrededor
 * desperdicia la mitad de la pantalla; tarjeta centrada de `sm` para
 * arriba, en las tres densidades.
 *
 * La regla vieja ataba el "pantalla completa" a cliente y operativa, y eso
 * se rompía en el primer monitor: la confirmación de cerrar caja tapaba la
 * pantalla entera, con el contenido apretado arriba y los dos botones
 * estirados a lo ancho. La densidad no sabe en qué pantalla está.
 *
 * Lo que sí cambia por densidad es el **tamaño del contenido**: el título,
 * el ancho del borde, el separador del encabezado y hasta dónde puede
 * crecer la tarjeta — cliente tiene la letra más grande, así que necesita
 * algo más de ancho para que un título de display no corte en tres líneas.
 */
const DENSIDAD: Record<
  Densidad,
  { tarjeta: string; titulo: string; borde: string; separador: string }
> = {
  cliente: {
    tarjeta: "sm:max-w-xl",
    titulo: "font-display text-display-sm uppercase",
    borde: "borde-cliente border-tinta",
    separador: "borde-b-cliente border-tinta",
  },
  operativa: {
    tarjeta: "sm:max-w-lg",
    titulo: "font-display text-xl uppercase",
    borde: "borde-operativa border-tinta",
    separador: "borde-b-operativa border-tinta",
  },
  interna: {
    // El único radio que vuelve al cerrar la pantalla completa: en celular
    // la hoja llega a los cuatro bordes y ahí el canto es recto igual.
    tarjeta: "sm:max-w-lg sm:rounded-interna",
    titulo: "text-lg font-extrabold",
    borde: "borde-interna border-borde-suave",
    separador: "borde-b-interna border-borde-suave",
  },
};

/** Lo que puede recibir foco adentro de la hoja. */
const FOCUSABLES = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function Hoja({
  densidad,
  titulo,
  onCerrar,
  etiquetaCerrar = "Cerrar",
  children,
  className,
}: {
  densidad: Densidad;
  titulo: string;
  onCerrar: () => void;
  /** El `aria-label` del botón de cerrar. */
  etiquetaCerrar?: string;
  children: ReactNode;
  className?: string;
}) {
  const d = DENSIDAD[densidad];
  const idTitulo = useId();
  const refTarjeta = useRef<HTMLDivElement>(null);
  const refCerrar = useRef<HTMLButtonElement>(null);

  // Una sola referencia a `onCerrar` para que el efecto de abajo no se
  // vuelva a armar en cada render por una función nueva. Sin esto hay que
  // elegir entre pedirle a cada pantalla que memorice su handler, o volver a
  // guardar el foco previo y re-enfocar el botón de cerrar en cada render.
  //
  // La sincronización va en su propio efecto y no en el render: escribir un
  // ref mientras se renderiza es lo que marca `react-hooks/refs`, y con
  // razón. El valor inicial ya lo pone `useRef`, así que el primer montaje
  // sale correcto sin esperar este efecto.
  const refCerrarFn = useRef(onCerrar);
  useEffect(() => {
    refCerrarFn.current = onCerrar;
  }, [onCerrar]);

  useEffect(() => {
    // Quién tenía el foco antes de abrir, para devolverlo al cerrar: si no,
    // el foco cae al principio del documento y quien navega con teclado
    // pierde el lugar.
    const focoPrevio = document.activeElement;

    // Scroll del fondo bloqueado mientras la hoja está abierta. Se guarda el
    // valor anterior en vez de asumir que era vacío.
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    refCerrar.current?.focus();

    function alTeclear(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        evento.preventDefault();
        refCerrarFn.current();
        return;
      }

      if (evento.key !== "Tab") return;

      // Foco atrapado: el Tab circula entre el primero y el último elemento
      // enfocable de la tarjeta, sin salir a la pantalla de atrás.
      const tarjeta = refTarjeta.current;
      if (!tarjeta) return;
      const enfocables = Array.from(
        tarjeta.querySelectorAll<HTMLElement>(FOCUSABLES),
      );
      if (enfocables.length === 0) return;

      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      const activo = document.activeElement;

      if (evento.shiftKey && activo === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && activo === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    }

    document.addEventListener("keydown", alTeclear);

    return () => {
      document.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = overflowPrevio;
      if (focoPrevio instanceof HTMLElement) {
        focoPrevio.focus();
      }
    };
  }, []);

  return (
    <div
      // El velo. `onClick` con la comparación de `target` y `currentTarget`
      // en vez de un `stopPropagation` en la tarjeta: así un clic que empieza
      // adentro y termina afuera (arrastrar para seleccionar texto) no cierra
      // la hoja por accidente.
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar();
      }}
      // Debajo de `sm` no hay `items-*`, así que el `stretch` por defecto
      // hace que la tarjeta llene la altura: no queda velo alrededor y el
      // clic afuera no existe, que es lo correcto ahí. De `sm` para arriba
      // el `p-4` deja un marco de velo clickeable alrededor de la tarjeta,
      // que es lo que hace que "cerrar haciendo clic afuera" tenga un afuera.
      className="fixed z-hoja inset-0 flex justify-center bg-velo sm:items-center sm:p-4"
    >
      <div
        ref={refTarjeta}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className={`flex h-full w-full flex-col overflow-hidden rounded-chapa bg-papel sm:h-auto sm:max-h-full ${d.tarjeta} ${d.borde} ${className ?? ""}`}
      >
        <div
          className={`flex shrink-0 items-start justify-between gap-4 px-4 py-3 ${d.separador}`}
        >
          <h2 id={idTitulo} className={d.titulo}>
            {titulo}
          </h2>
          <button
            ref={refCerrar}
            type="button"
            onClick={onCerrar}
            aria-label={etiquetaCerrar}
            className="shrink-0 rounded-interna px-2 py-1 text-lg leading-none text-tinta-suave transition-colors hover:text-esmalte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-esmalte"
          >
            ✕
          </button>
        </div>

        {/* El contenido tiene su propio scroll: el encabezado queda fijo
            arriba, que es lo que hace que una hoja larga siga teniendo a
            mano el botón de cerrar. */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {children}
        </div>
      </div>
    </div>
  );
}
