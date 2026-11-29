import type { ComponentProps, ReactNode } from "react";

/**
 * La superficie que envuelve a un bloque de contenido (docs/DISENO.md, 4.7).
 *
 * Apareció en el paso 7 como la séptima de las siete cadenas de
 * `estilos-interna.ts`, la única que no encontró dueño entre los componentes
 * de la sección 4 porque ninguno de los seis es una superficie. Quedó
 * ratificada en el paso 9, y ahí se llevó también el caso que había quedado
 * abierto: la superficie de una tabla o de una lista.
 *
 * Sin `"use client"`: no tiene estado ni hooks.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * Sale de la tabla de la sección 2, igual que los otros componentes: radio,
 * borde y sombra por densidad. No es generalidad especulativa — es la misma
 * tabla que leen `Boton`, `Campo` y `CajaDeEstado`.
 *
 * Cliente y operativa llevan la sombra dura (en cliente va en todo, en
 * operativa la superficie es el contenedor de la pantalla y también la
 * lleva); interna nunca.
 */
const DENSIDAD: Record<Densidad, string> = {
  cliente: "rounded-chapa borde-cliente border-tinta bg-papel shadow-chapa",
  operativa: "rounded-chapa borde-operativa border-tinta bg-papel shadow-chapa",
  interna: "rounded-interna borde-interna border-borde-suave bg-papel",
};

/**
 * El relleno va aparte del resto por el caso de la tabla. Una tabla necesita
 * que cada fila llegue hasta el borde de la superficie —el `px-4` lo pone
 * cada celda, no el contenedor— y lo mismo una lista de `<details>`, donde
 * cada fila se separa con su propia línea de ancho completo.
 *
 * **Es una prop y no un `p-0` por `className`** porque dos clases de
 * relleno sobre el mismo elemento las resuelve el orden en que Tailwind las
 * genera, no el orden del `className`: `p-0 p-6` y `p-6 p-0` dan lo mismo, y
 * cuál gana no se puede leer en el lugar de uso. Es la trampa que este
 * sistema vino a sacar, así que acá se elige y no se pisa.
 */
const RELLENO: Record<Densidad, string> = {
  cliente: "p-5",
  operativa: "p-4",
  interna: "p-6",
};

type Comun = {
  densidad: Densidad;
  /**
   * `normal` (el defecto) es el relleno de la densidad. `sin` lo saca, para
   * las superficies cuyo contenido llega hasta el borde: tablas y listas.
   */
  relleno?: "normal" | "sin";
  children: ReactNode;
  className?: string;
};

/**
 * `as` resuelve qué elemento es, igual que en `Campo`: la superficie es el
 * `<form>` o la `<section>`, no un `<div>` que los envuelve. Envolverlos
 * costaría un nodo extra por tarjeta y dejaría el `space-y` del contenido en
 * un elemento distinto del que tiene el padding.
 */
type Props =
  | (Comun & { as?: "div" } & Omit<ComponentProps<"div">, "className" | "children">)
  | (Comun & { as: "form" } & Omit<ComponentProps<"form">, "className" | "children">)
  | (Comun & { as: "section" } & Omit<
        ComponentProps<"section">,
        "className" | "children"
      >)
  | (Comun & { as: "article" } & Omit<
        ComponentProps<"article">,
        "className" | "children"
      >);

const CLAVES_PROPIAS = [
  "densidad",
  "relleno",
  "children",
  "className",
  "as",
] as const;

type ClavePropia = (typeof CLAVES_PROPIAS)[number];

function soloNativas<T extends object>(props: T): Omit<T, ClavePropia> {
  const copia = { ...props } as Record<string, unknown>;
  for (const clave of CLAVES_PROPIAS) {
    delete copia[clave];
  }
  return copia as Omit<T, ClavePropia>;
}

export function Tarjeta(props: Props) {
  const { densidad, relleno = "normal", children, className } = props;
  const clases = [
    DENSIDAD[densidad],
    relleno === "normal" ? RELLENO[densidad] : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  if (props.as === "form") {
    return (
      <form {...soloNativas(props)} className={clases}>
        {children}
      </form>
    );
  }

  if (props.as === "section") {
    return (
      <section {...soloNativas(props)} className={clases}>
        {children}
      </section>
    );
  }

  // `article` entró en el paso 9, con las tarjetas de pedido del mostrador:
  // cada una es una pieza autocontenida que se entiende sola fuera de su
  // lista, que es exactamente lo que un `<article>` significa. Un
  // `<section>` con `aria-label` habría convertido cada pedido en un
  // landmark, y una pantalla con doce landmarks no se navega.
  if (props.as === "article") {
    return (
      <article {...soloNativas(props)} className={clases}>
        {children}
      </article>
    );
  }

  return (
    <div {...soloNativas(props)} className={clases}>
      {children}
    </div>
  );
}
