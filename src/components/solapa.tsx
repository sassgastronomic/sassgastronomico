import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import {
  Pastilla,
  type IntensidadPastilla,
  type TonoPastilla,
} from "./pastilla";

/**
 * La solapa de la operativa (docs/DISENO.md, 4.9).
 *
 * **No es un `Boton`, y ese era el motivo por el que esperó hasta acá.** Una
 * solapa elegida usa el color del primario para decir "estás acá", no para
 * decir "esta es la acción", y `Boton` ata la sombra dura a la variante: en
 * operativa el relieve es exclusivo del primario, así que una solapa hecha
 * con `variante="primario"` levanta una sombra que la regla no le da. La
 * otra salida era separar la sombra de la variante en `Boton`, y esa regla
 * de `Boton` está bien. Lo que hay acá no es una acción: es estado de
 * navegación.
 *
 * Reemplaza a `SOLAPA`, `SOLAPA_ELEGIDA` y `SOLAPA_SUELTA`, que eran tres
 * cadenas repetidas en **cuatro** tiras (las pestañas del mostrador, el link
 * a Disponibilidad, la vuelta desde Disponibilidad y la pantalla de sector),
 * y se lleva también el `role` y el `aria-*` que cada pantalla escribía a
 * mano — o no escribía: de las cuatro tiras, una sola tenía el `role="tab"`
 * completo.
 *
 * Sin `"use client"`, igual que `Boton`: no tiene estado ni hooks, así que
 * la importan tanto los Server Components que pintan links como los Client
 * Components que cambian una pestaña.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * Lo que cambia entre audiencias (tabla de la sección 2).
 *
 * **Sin `uppercase` en operativa, al revés de lo que hacían las cuatro
 * tiras.** Esas cadenas son del diseño viejo y contradicen la tabla de la
 * sección 2, que reserva las mayúsculas de la operativa para las pastillas
 * de estado: manda el doc. Y de paso compra el ancho que la solapa más
 * larga necesitaba — "Listos para entregar" con un contador al lado, en una
 * tira de tres que se reparte el ancho de un celular, es el renglón más
 * apretado de la pantalla.
 *
 * Sin sombra en ninguna densidad, tampoco en cliente: la sombra dura de la
 * sección 2 es de lo clickeable, y una tira de solapas con relieve se lee
 * como tres botones en fila en vez de como una pestaña elegida.
 */
const DENSIDAD: Record<Densidad, string> = {
  cliente:
    "rounded-chapa borde-cliente border-tinta px-6 py-3 min-h-[var(--alto-cliente)] text-base font-bold uppercase tracking-wide",
  operativa:
    "rounded-chapa borde-operativa border-tinta px-6 py-3 min-h-[var(--alto-operativa)] text-base font-bold",
  interna:
    "rounded-interna borde-interna border-borde-suave px-4 py-2 min-h-[var(--alto-interna)] text-sm font-medium",
};

/**
 * Elegida contra suelta. El `active:` / `hover:` sale de la misma regla que
 * `Boton`: dedo en cliente y operativa, mouse en interna.
 *
 * La elegida no responde al toque a propósito: ya estás ahí, y un
 * `active:` que no lleva a ninguna parte miente.
 */
const ESTADO: Record<Densidad, { elegida: string; suelta: string }> = {
  cliente: {
    elegida: "bg-esmalte text-esmalte-texto",
    suelta: "bg-papel text-tinta active:bg-crema",
  },
  operativa: {
    elegida: "bg-esmalte text-esmalte-texto",
    suelta: "bg-papel text-tinta active:bg-crema",
  },
  interna: {
    elegida: "bg-esmalte text-esmalte-texto",
    suelta: "bg-papel text-tinta transition-colors hover:bg-crema",
  },
};

/**
 * El contador va **adentro** del componente y no como un número suelto al
 * lado, que es lo que pedía la sección 10 del doc. El caso que lo justifica:
 * un cliente pregunta por su pedido y el del mostrador tiene que ver de un
 * vistazo que hay cuatro esperando en otra pestaña, sin entrar a mirar.
 *
 * **`unidad` es obligatoria cuando hay `cantidad`**, y lo impone el
 * compilador igual que `Boton` impone el `aria-label` de un botón de solo
 * icono. Sin eso, el número se anuncia pelado: hoy la pastilla vive adentro
 * del `<button>` y un lector de pantalla lee "Listos para entregar 4" sin
 * decir qué es ese 4. Con las dos formas escritas a mano —y no armando el
 * plural con una regla— se lee "Listos para entregar, 4 pedidos" y también
 * "…, 1 pedido".
 */
type Cuenta =
  | {
      cantidad: number;
      unidad: { uno: string; varios: string };
      /** Por defecto `neutro`. El mostrador pone `aviso` en lo que no se miró. */
      tonoCantidad?: TonoPastilla;
      /** Por defecto `suave`. */
      intensidadCantidad?: IntensidadPastilla;
    }
  | {
      cantidad?: undefined;
      unidad?: undefined;
      tonoCantidad?: undefined;
      intensidadCantidad?: undefined;
    };

type Comun = {
  densidad: Densidad;
  children: ReactNode;
  /**
   * `reparte` es `flex-1`: las tres pestañas del mostrador se parten el
   * ancho en partes iguales. Por defecto `auto`, que es lo que quieren las
   * dos del sector, que son cortas y van en una tira que envuelve.
   */
  ancho?: "auto" | "reparte";
  className?: string;
} & Cuenta;

/**
 * Las tres formas de una solapa, que son tres elementos distintos porque su
 * semántica es distinta — y es la razón por la que `role` no es una prop
 * libre:
 *
 * 1. **Una pestaña de verdad**: misma página, cambia lo que se muestra
 *    abajo. Es un `<button role="tab">` y necesita el `id` propio más el
 *    del panel, porque un `role="tab"` suelto no significa nada: tiene que
 *    vivir dentro de un `role="tablist"` y apuntar a un `role="tabpanel"`
 *    que lo referencie de vuelta con `aria-labelledby`.
 * 2. **Otra página con el mismo aspecto**: es un `<Link>`. **No** lleva
 *    `role="tab"` aunque se dibuje igual — activarla navega, y un lector de
 *    pantalla que anuncia "pestaña" sobre algo que cambia de página miente.
 *    Va fuera del `tablist`, que es donde ya estaba.
 * 3. **La página en la que ya estás**, dentro de una tira de links: es un
 *    `<span aria-current="page">` y no un link a donde ya estás.
 * 4. **Un lugar de la misma página**: la barra de categorías de la carta del
 *    cliente. Es un `<button aria-current="true">`, y la diferencia con la
 *    pestaña es toda semántica: acá no hay panel que cambie —la carta entera
 *    está a la vista y el botón scrollea hasta una sección—, así que un
 *    `role="tab"` prometería algo que no pasa. Se distingue de la pestaña
 *    por no llevar `panelId`, y el compilador lo pide o no lo pide según eso.
 */
type Props = Comun &
  (
    | {
        elegida: boolean;
        id: string;
        panelId: string;
        onElegir: () => void;
        href?: undefined;
      }
    | {
        href: ComponentProps<typeof Link>["href"];
        elegida?: false;
        id?: undefined;
        panelId?: undefined;
        onElegir?: undefined;
      }
    | {
        elegida: true;
        href?: undefined;
        id?: undefined;
        panelId?: undefined;
        onElegir?: undefined;
      }
    | {
        elegida: boolean;
        onElegir: () => void;
        href?: undefined;
        id?: undefined;
        panelId?: undefined;
      }
  );

export function Solapa(props: Props) {
  const {
    densidad,
    children,
    ancho = "auto",
    className,
    cantidad,
    unidad,
    tonoCantidad = "neutro",
    intensidadCantidad = "suave",
  } = props;

  const elegida = props.elegida === true;

  const clases = [
    "flex items-center justify-center gap-2 whitespace-nowrap",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-esmalte",
    DENSIDAD[densidad],
    elegida ? ESTADO[densidad].elegida : ESTADO[densidad].suelta,
    ancho === "reparte" ? "flex-1" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const contenido = (
    <>
      {children}
      {cantidad !== undefined && (
        <Pastilla
          tono={tonoCantidad}
          densidad={densidad}
          intensidad={intensidadCantidad}
          className="tabular-nums"
        >
          {/* El número se ve y no se anuncia; lo que se anuncia es la frase
              entera. El `sr-only` no ocupa lugar (sale del flujo), así que
              la pastilla mide lo mismo que si solo tuviera el número. */}
          <span aria-hidden="true">{cantidad}</span>
          <span className="sr-only">
            {`, ${cantidad} ${cantidad === 1 ? unidad.uno : unidad.varios}`}
          </span>
        </Pastilla>
      )}
    </>
  );

  if (props.onElegir !== undefined) {
    // Sin `panelId` es la cuarta forma: un lugar de la misma página, no una
    // pestaña. `aria-current` y nada de `role`.
    if (props.panelId === undefined) {
      return (
        <button
          type="button"
          aria-current={elegida || undefined}
          onClick={props.onElegir}
          className={clases}
        >
          {contenido}
        </button>
      );
    }

    return (
      <button
        type="button"
        role="tab"
        id={props.id}
        aria-selected={props.elegida}
        aria-controls={props.panelId}
        onClick={props.onElegir}
        className={clases}
      >
        {contenido}
      </button>
    );
  }

  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={clases}>
        {contenido}
      </Link>
    );
  }

  return (
    <span aria-current="page" className={clases}>
      {contenido}
    </span>
  );
}
