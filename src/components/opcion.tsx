import type { ComponentProps, ReactNode } from "react";

/**
 * Radios y checkboxes del sistema de diseño (docs/DISENO.md, sección 2).
 *
 * Es un componente aparte de `Campo` y no una variante suya por una razón
 * estructural, no estética: acá **el `<label>` envuelve al control**, en vez
 * de precederlo. Eso es lo que hace que toda la fila sea clickeable —el texto
 * incluido, no solo el cuadradito— y es imposible de conseguir con la forma de
 * `Campo`, donde el label va arriba y el control abajo. Dos armados distintos,
 * dos componentes.
 *
 * Igual que `Campo`: sin `"use client"`, porque no tiene estado ni hooks.
 *
 * **Ojo con el reset.** Estos controles van siempre con `defaultChecked`,
 * nunca con `checked`: React mantiene al día el atributo por defecto solo
 * cuando el campo va sin controlar, y en cada envío de un `<form
 * action={...}>` React pide un `form.reset()` que devuelve el control a ese
 * atributo. Con `checked` el reset lo manda al valor que pintó el servidor;
 * con `defaultChecked`, al que el estado tiene ahora. Por eso la prop se llama
 * así y no `marcada`: que se vea en el lugar de uso. Ver "Trampa conocida: el
 * reset del formulario" en docs/ARQUITECTURA.md.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * Lo que cambia entre audiencias. El alto mínimo aplica a la **fila entera**,
 * que es el área clickeable: en cliente y operativa eso es lo que cumple la
 * regla 5 de la sección 8 (44px de piso táctil).
 */
const DENSIDAD: Record<
  Densidad,
  { fila: string; control: string; texto: string; leyenda: string }
> = {
  cliente: {
    fila: "rounded-chapa min-h-[var(--alto-cliente)] gap-3 px-4 py-3",
    control: "h-6 w-6",
    texto: "text-base font-medium",
    leyenda: "text-base font-bold",
  },
  operativa: {
    fila: "rounded-chapa min-h-[var(--alto-operativa)] gap-3 px-4 py-3",
    control: "h-7 w-7",
    texto: "text-base font-bold",
    leyenda: "text-sm font-bold",
  },
  interna: {
    fila: "rounded-interna min-h-[var(--alto-interna)] gap-2 px-2 py-1",
    control: "h-4 w-4",
    texto: "text-sm text-tinta",
    leyenda: "text-sm font-medium text-tinta",
  },
};

// `accent-esmalte` pinta el control nativo con el color de marca. Es la única
// forma de teñirlo sin reemplazarlo por un cuadrado dibujado a mano, y un
// control nativo trae gratis el foco del teclado y el modo de alto contraste.
const CONTROL_BASE =
  "shrink-0 accent-esmalte disabled:cursor-not-allowed";

type Props = {
  tipo: "radio" | "checkbox";
  densidad: Densidad;
  /** El texto de la fila. Nunca va vacío: es la etiqueta del control. */
  children: ReactNode;
  /** Aclaración debajo del texto, en la misma fila clickeable. */
  detalle?: ReactNode;
  /** Clases de la fila, para el margen o el `grid` que la rodea. */
  className?: string;
} & Omit<ComponentProps<"input">, "type" | "className" | "children">;

export function Opcion({
  tipo,
  densidad,
  children,
  detalle,
  className,
  ...nativas
}: Props) {
  const d = DENSIDAD[densidad];

  return (
    <label
      className={`flex cursor-pointer items-center ${d.fila} ${className ?? ""}`}
    >
      <input
        type={tipo}
        // El radio nativo es redondo y el checkbox cuadrado, y así queda: es
        // la convención que distingue "elegí una" de "elegí las que quieras",
        // y pisarla por el canto recto de la chapa sería cambiar el
        // significado del control por una cuestión de estilo.
        className={`${CONTROL_BASE} ${d.control}`}
        {...nativas}
      />
      <span className="min-w-0">
        <span className={`block ${d.texto}`}>{children}</span>
        {detalle && (
          <span className="block text-sm text-tinta-suave">{detalle}</span>
        )}
      </span>
    </label>
  );
}

/**
 * Un grupo de radios o de checkboxes con su etiqueta.
 *
 * `<fieldset>` + `<legend>` y no un `<p>` con aspecto de etiqueta: es lo que
 * hace que un lector de pantalla anuncie "Contraseña, grupo" antes de leer
 * cada opción, en vez de leer dos radios sueltos sin contexto. Un grupo de
 * radios **siempre** va con esto; uno de checkboxes también, cuando tiene
 * nombre propio.
 *
 * `error` lleva `role="alert"`, igual que en `Campo`: es el error del grupo,
 * no de una opción.
 */
export function GrupoOpciones({
  densidad,
  etiqueta,
  ayuda,
  error,
  children,
  className,
  ...nativas
}: {
  densidad: Densidad;
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
} & Omit<ComponentProps<"fieldset">, "className" | "children">) {
  const d = DENSIDAD[densidad];

  return (
    <fieldset className={className} {...nativas}>
      <legend className={d.leyenda}>{etiqueta}</legend>
      {ayuda && <p className="mt-0.5 text-xs text-tinta-suave">{ayuda}</p>}
      {children}
      {error && (
        <p
          role="alert"
          className="mt-1 text-xs font-medium text-error-texto"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
