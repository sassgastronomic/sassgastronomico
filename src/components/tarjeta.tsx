import type { ComponentProps, ReactNode } from "react";

/**
 * La superficie que envuelve a un bloque de contenido.
 *
 * **Este componente no está en el doc, y es el hallazgo del paso 7.** Al
 * reemplazar `estilos-interna.ts` por los componentes, seis de las siete
 * constantes encontraron dueño (`Boton` se llevó tres, `CajaDeEstado` dos,
 * `Pastilla` una). La séptima, `TARJETA_INTERNA`, no: ninguno de los cinco
 * componentes de la sección 4 es una superficie, y esa cadena estaba en 20
 * lugares de 17 archivos.
 *
 * Se construyó igual en vez de dejar las cinco clases escritas en cada
 * formulario por una razón de orden, no de estilo: el paso 7 existe para que
 * cada pantalla se abra una sola vez. Escribir la cadena a mano hoy obliga a
 * volver a abrir esos 17 archivos el día que la superficie se decida, que es
 * exactamente lo que este paso vino a evitar.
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
 * lleva); interna nunca. El padding acompaña: más aire donde la letra es más
 * grande.
 */
const DENSIDAD: Record<Densidad, string> = {
  cliente: "rounded-chapa borde-cliente border-tinta bg-papel p-5 shadow-chapa",
  operativa:
    "rounded-chapa borde-operativa border-tinta bg-papel p-4 shadow-chapa",
  interna: "rounded-interna borde-interna border-borde-suave bg-papel p-6",
};

type Comun = {
  densidad: Densidad;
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
      >);

const CLAVES_PROPIAS = ["densidad", "children", "className", "as"] as const;

type ClavePropia = (typeof CLAVES_PROPIAS)[number];

function soloNativas<T extends object>(props: T): Omit<T, ClavePropia> {
  const copia = { ...props } as Record<string, unknown>;
  for (const clave of CLAVES_PROPIAS) {
    delete copia[clave];
  }
  return copia as Omit<T, ClavePropia>;
}

export function Tarjeta(props: Props) {
  const { densidad, children, className } = props;
  const clases = `${DENSIDAD[densidad]} ${className ?? ""}`;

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

  return (
    <div {...soloNativas(props)} className={clases}>
      {children}
    </div>
  );
}
