import type { ComponentProps, ReactNode } from "react";

/**
 * El campo de formulario del sistema de diseño (docs/DISENO.md, 4.1).
 *
 * Reemplaza las 32 copias de `ESTILO_LABEL` y `ESTILO_INPUT_BASE` que había
 * repartidas por el proyecto: 16 y 16, una por formulario, con un valor que
 * ya había empezado a divergir.
 *
 * No lleva `"use client"` a propósito: no tiene estado ni hooks, así que lo
 * puede importar tanto un Server Component como un Client Component. Los
 * `onChange` y los `ref` que le pasa una pantalla cliente viajan como props
 * normales dentro del bundle del cliente.
 *
 * Tres reglas que el componente garantiza y ninguna pantalla puede romper:
 *
 * - **El `<label>` siempre existe** y siempre va asociado con `htmlFor`. Si
 *   el diseño no lo muestra, `etiquetaOculta` lo esconde de la vista pero no
 *   del lector de pantalla. Nunca se omite.
 * - **Siempre `text-campo` (16px), nunca `text-base`.** Safari en iOS
 *   agranda la página al enfocar un campo con letra más chica y no vuelve
 *   solo. Es la regla 4 de la sección 8.
 * - **El error lleva `role="alert"`.** Los 48 que hay en el proyecto son lo
 *   único accesible que sobrevivió al diseño viejo; acá quedan garantizados
 *   en vez de depender de que cada pantalla se acuerde.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * Lo que cambia entre audiencias (tabla de la sección 2). Ninguna pantalla
 * vuelve a escribir estas clases.
 *
 * El `focus:` no está en el doc y hubo que decidirlo: en cliente y operativa
 * el borde ya es oscuro, así que un cambio de color solo no alcanza como
 * indicador y se le suma la sombra dura; en interna el borde en reposo es
 * claro, así que pasar a esmalte ya se ve, y ahí la sombra está prohibida.
 * Reemplaza al `focus:ring-1` del diseño viejo — el sistema no tiene `ring`.
 */
const DENSIDAD: Record<
  Densidad,
  {
    etiqueta: string;
    ayuda: string;
    error: string;
    control: string;
    bordeNormal: string;
  }
> = {
  cliente: {
    // Sin mayúsculas, aunque la tabla del doc diga que en cliente las
    // etiquetas van en caja alta. Esa regla está pensada para etiquetas
    // cortas ("TOTAL", "ENTREGA"), y las etiquetas de campo de este producto
    // son preguntas: "¿A nombre de quién?", "¿Algo más que el local tenga
    // que saber?". Una pregunta de siete palabras en mayúsculas grita, y
    // eso contradice la voz de la sección 7 (tuteo, como habla un mozo).
    // Es una contradicción del doc, anotada para resolver.
    etiqueta: "block text-base font-bold",
    ayuda: "mt-0.5 text-sm text-tinta-suave",
    error: "mt-1.5 text-sm font-bold text-error-texto",
    control:
      "mt-2 rounded-chapa borde-cliente min-h-[var(--alto-cliente)] px-4 py-3.5 focus:shadow-chapa-sm",
    bordeNormal: "border-tinta focus:border-esmalte",
  },
  operativa: {
    // Sin mayúsculas: en operativa van solo en las pastillas de estado.
    etiqueta: "block text-sm font-bold",
    ayuda: "mt-0.5 text-sm text-tinta-suave",
    error: "mt-1.5 text-sm font-bold text-error-texto",
    control:
      "mt-2 rounded-chapa borde-operativa min-h-[var(--alto-operativa)] px-4 py-3 focus:shadow-chapa-sm",
    bordeNormal: "border-tinta focus:border-esmalte",
  },
  interna: {
    etiqueta: "block text-sm font-medium text-tinta",
    ayuda: "mt-0.5 text-xs text-tinta-suave",
    error: "mt-1 text-xs font-medium text-error-texto",
    // Sin sombra: en interna está prohibida.
    control:
      "mt-1 rounded-interna borde-interna min-h-[var(--alto-interna)] px-3 py-2",
    bordeNormal: "border-borde-suave focus:border-esmalte",
  },
};

// Lo que no cambia entre audiencias.
const CONTROL_BASE =
  "w-full bg-papel text-campo text-tinta placeholder:text-apagado outline-none " +
  // Deshabilitado: fondo apagado con texto crema, nunca opacidad. Sobre un
  // campo claro la opacidad deja un contraste flojo, y en el diseño viejo
  // convivían cuatro opacidades distintas sin criterio.
  "disabled:cursor-not-allowed disabled:bg-apagado disabled:text-crema";

type Comun = {
  /** Obligatorio: es lo que ata el `<label>` al control con `htmlFor`. */
  id: string;
  /** Obligatoria. Si el diseño no la muestra, va `etiquetaOculta`. */
  etiqueta: string;
  densidad: Densidad;
  /**
   * Texto de ayuda, debajo de la etiqueta. Es `ReactNode` y no `string`
   * porque hay campos con dos aclaraciones distintas (el select de categoría
   * de un producto dice qué pasa si se cambia **y** en qué sector se
   * prepara): van en un fragmento, con la segunda en un `<span className="block">`.
   */
  ayuda?: ReactNode;
  /** Mensaje de error. Pinta el borde y se anuncia con `role="alert"`. */
  error?: string;
  /** Esconde la etiqueta de la vista, no del lector de pantalla. */
  etiquetaOculta?: boolean;
  /**
   * Clases **para el control**, no para el bloque: `className` va al
   * `<div>` que envuelve etiqueta, control y error, y hasta el paso 10 no
   * había forma de llegar al `<input>`.
   *
   * Lo pidió el código del QR del mozo, que necesita la monoespaciada del
   * sistema y mayúsculas: ocho caracteres que se leen uno por uno
   * comparándolos con la pantalla de un cliente, en un alfabeto que
   * justamente excluye I, L, O y U para que no se confundan con 1 y 0. Sin
   * esto, ese campo se quedaba escrito a mano.
   *
   * **Es para lo que la densidad no define**: tipografía, mayúsculas,
   * alineado, `tabular-nums`. Nunca para el tamaño de letra, el relleno, el
   * borde ni el color — ésos los pone la densidad, y una segunda clase de
   * la misma propiedad se resuelve por el orden en que Tailwind la genera y
   * no por el orden del `className`. En particular el tamaño: todo campo va
   * en `text-campo` (16px) y no se pisa, que es la regla 4 de la sección 8
   * y lo que evita que Safari en iOS agrande la página al enfocar.
   */
  claseControl?: string;
  /** Al lado de la etiqueta: un "Editar", un "Volver a generar". */
  accionEtiqueta?: ReactNode;
  /** Clases del contenedor, para el margen o el `grid` que lo rodea. */
  className?: string;
};

type PropsNativas<E extends "input" | "select" | "textarea"> = Omit<
  ComponentProps<E>,
  "id" | "className"
>;

type Props =
  | (Comun & { as?: "input" } & PropsNativas<"input">)
  | (Comun & { as: "select" } & PropsNativas<"select">)
  | (Comun & { as: "textarea" } & PropsNativas<"textarea">);

export function Campo(props: Props) {
  const {
    id,
    etiqueta,
    densidad,
    ayuda,
    error,
    etiquetaOculta,
    accionEtiqueta,
    claseControl,
    className,
  } = props;

  const d = DENSIDAD[densidad];
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;

  const clasesControl = [
    CONTROL_BASE,
    d.control,
    error ? "border-error-solido" : d.bordeNormal,
    claseControl ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  // `aria-describedby` y no `aria-errormessage`: el soporte de
  // `aria-errormessage` todavía es irregular, y con `describedby` el lector
  // lee la ayuda y el error juntos, que es lo que hace falta.
  const comunesControl = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby":
      [idAyuda, idError].filter(Boolean).join(" ") || undefined,
    className: clasesControl,
  };

  return (
    <div className={className}>
      {accionEtiqueta ? (
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor={id}
            className={etiquetaOculta ? "sr-only" : d.etiqueta}
          >
            {etiqueta}
          </label>
          {accionEtiqueta}
        </div>
      ) : (
        <label htmlFor={id} className={etiquetaOculta ? "sr-only" : d.etiqueta}>
          {etiqueta}
        </label>
      )}

      {ayuda && (
        <p id={idAyuda} className={d.ayuda}>
          {ayuda}
        </p>
      )}

      <Control props={props} comunes={comunesControl} clases={clasesControl} />

      {error && (
        <p id={idError} role="alert" className={d.error}>
          {error}
        </p>
      )}
    </div>
  );
}

type Comunes = {
  id: string;
  "aria-invalid": boolean | undefined;
  "aria-describedby": string | undefined;
  className: string;
};

/** Las props del componente, que no van al DOM. */
const CLAVES_PROPIAS = [
  "id",
  "etiqueta",
  "densidad",
  "ayuda",
  "error",
  "etiquetaOculta",
  "accionEtiqueta",
  "claseControl",
  "className",
  "as",
] as const;

type ClavePropia = (typeof CLAVES_PROPIAS)[number];

/**
 * Saca las props propias y devuelve solo las nativas, para pasarlas al
 * elemento tal cual. `ref` incluido: en React 19 es una prop normal de un
 * componente de función, así que los formularios que mueven el foco al campo
 * con error siguen funcionando sin `forwardRef`.
 *
 * Las dos conversiones son el precio de borrar claves de un objeto genérico
 * sin enumerarlas tres veces a mano (una por rama), que es lo que había
 * antes y dejaba 27 variables sin usar.
 */
function soloNativas<T extends object>(props: T): Omit<T, ClavePropia> {
  const copia = { ...props } as Record<string, unknown>;
  for (const clave of CLAVES_PROPIAS) {
    delete copia[clave];
  }
  return copia as Omit<T, ClavePropia>;
}

/**
 * El control en sí. Va aparte para que TypeScript pueda angostar la unión
 * por `props.as` en cada rama: si `as` se destructurara arriba, dejaría de
 * discriminar nada.
 */
function Control({
  props,
  comunes,
  clases,
}: {
  props: Props;
  comunes: Comunes;
  clases: string;
}) {
  if (props.as === "select") {
    return <select {...comunes} {...soloNativas(props)} />;
  }

  if (props.as === "textarea") {
    return (
      <textarea
        {...comunes}
        {...soloNativas(props)}
        className={`${clases} resize-none`}
      />
    );
  }

  return <input {...comunes} {...soloNativas(props)} />;
}
