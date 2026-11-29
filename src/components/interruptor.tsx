import type { ReactNode } from "react";

/**
 * El interruptor del sistema de diseño: prendido / apagado.
 *
 * No lo cubre `Campo` (que es etiqueta arriba, control abajo) ni `Opcion`
 * (que es una fila con un radio o un checkbox nativo adentro). Esto es un
 * `<button role="switch">`: no tiene estado intermedio y su cambio se guarda
 * solo, sin un botón de "Guardar".
 *
 * **Y no es un `Boton`, aunque un `Boton` podría pintarse igual.** Lo que hay
 * acá es un estado que se puede alternar, que es literalmente lo que un
 * switch significa, y eso se nota en dos cosas que un botón no da: el lector
 * de pantalla anuncia "activado / desactivado" por el `aria-checked`, y el
 * tono semántico queda acotado a este control en vez de abrir la puerta a
 * botones de colores por toda la app.
 *
 * Hay tres montajes distintos del mismo control:
 *
 * 1. El del pedido por QR en `/app/mesas`: el `<button>` **es** el
 *    interruptor, al lado de un título, sin etiqueta propia.
 * 2. El "sin stock" del listado de productos: vive **adentro de un
 *    `<form>`** y se guarda con la Server Action, así que va con
 *    `type="submit"` y sin `onAlternar`. Lleva su palabra al lado, porque el
 *    color nunca comunica solo (regla 2 de la sección 8).
 * 3. La lista de disponibilidad: ahí el `<button>` es la fila entera y la
 *    palanca va adentro como adorno, para que se acierte con el dedo aunque
 *    se toque el nombre. Por eso `Palanca` se exporta.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * El tono del control cuando está **prendido**. Apagado es `apagado` en los
 * cinco, porque "apagado" no es un estado semántico: es la ausencia.
 *
 * `marca` es el defecto y es el del interruptor que no dice nada más que
 * sí/no (el del QR). Los otros cuatro son los semánticos de la sección 3, y
 * existen para un caso concreto: "Sin stock" tiene que leerse en ámbar
 * —`aviso`— porque es lo que hace que salte a la vista al recorrer una
 * columna de la tabla.
 */
export type TonoInterruptor =
  | "marca"
  | "error"
  | "aviso"
  | "exito"
  | "atencion";

const TONO: Record<TonoInterruptor, { riel: string; texto: string }> = {
  marca: { riel: "bg-esmalte", texto: "text-esmalte" },
  error: { riel: "bg-error-solido", texto: "text-error-texto" },
  aviso: { riel: "bg-aviso-solido", texto: "text-aviso-texto" },
  exito: { riel: "bg-exito-solido", texto: "text-exito-texto" },
  atencion: { riel: "bg-atencion-solido", texto: "text-atencion-texto" },
};

const DENSIDAD: Record<
  Densidad,
  {
    riel: string;
    perilla: string;
    corrida: string;
    borde: string;
    texto: string;
    alto: string;
  }
> = {
  cliente: {
    riel: "h-9 w-16 borde-cliente",
    perilla: "h-6 w-6",
    corrida: "translate-x-8",
    borde: "borde-cliente",
    texto: "text-base font-bold uppercase tracking-wide",
    alto: "min-h-[var(--alto-cliente)]",
  },
  operativa: {
    riel: "h-10 w-18 borde-operativa",
    perilla: "h-7 w-7",
    corrida: "translate-x-9",
    borde: "borde-operativa",
    texto: "text-base font-bold",
    alto: "min-h-[var(--alto-operativa)]",
  },
  interna: {
    riel: "h-7 w-12 borde-interna",
    perilla: "h-5 w-5",
    corrida: "translate-x-6",
    borde: "borde-interna",
    texto: "text-sm font-medium",
    alto: "min-h-[var(--alto-interna)]",
  },
};

/**
 * El dibujo del interruptor, sin semántica: siempre `aria-hidden`, porque lo
 * que anuncia el estado es el `role="switch"` del botón que lo contiene.
 *
 * **Redondo, contra el canto recto del resto del sistema**, y a propósito:
 * un riel rectangular con una perilla cuadrada se lee como una barra de
 * progreso, no como algo que se prende y se apaga. Es el mismo criterio que
 * deja el radio nativo redondo en `Opcion` — la forma de un control dice qué
 * hace, y eso gana sobre la estética de la chapa.
 *
 * Se exporta para el tercer montaje (la lista de disponibilidad), donde el
 * botón es la fila entera y esto va adentro.
 */
export function Palanca({
  prendido,
  densidad,
  tono = "marca",
}: {
  prendido: boolean;
  densidad: Densidad;
  tono?: TonoInterruptor;
}) {
  const d = DENSIDAD[densidad];
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center rounded-full border-tinta transition-colors ${d.riel} ${
        prendido ? TONO[tono].riel : "bg-apagado"
      }`}
    >
      {/* La perilla lleva su propio borde `tinta`. Sobre el esmalte oscuro
          bastaba el contraste del papel, pero `aviso` es mostaza: ahí una
          perilla de papel sin borde se pierde. Un borde en los cinco tonos
          es una regla menos que recordar. */}
      <span
        className={`absolute rounded-full border-tinta bg-papel transition-transform ${d.borde} ${d.perilla} ${
          prendido ? d.corrida : "translate-x-1"
        }`}
      />
    </span>
  );
}

type Base = {
  prendido: boolean;
  densidad: Densidad;
  /** Por defecto `marca`. Colorea el riel prendido y la palabra. */
  tono?: TonoInterruptor;
  /** `aria-label`, para cuando no hay un título al lado que lo nombre. */
  etiqueta?: string;
  /** `aria-labelledby`: el id del título que ya lo nombra. Mejor que repetir. */
  etiquetaId?: string;
  /**
   * La palabra visible al lado de la palanca, cuando el interruptor no tiene
   * un título propio que lo acompañe. Es lo que cumple la regla 2 de la
   * sección 8: el color no comunica solo.
   */
  children?: ReactNode;
  disabled?: boolean;
  className?: string;
};

/**
 * `type="submit"` no lleva `onAlternar`: adentro de un `<form action={...}>`
 * el cambio lo hace la Server Action, y un handler ahí sería una segunda
 * fuente de verdad. Al revés, un `type="button"` **sin** handler no haría
 * nada, así que el compilador lo pide.
 */
type Props = Base &
  (
    | { type?: "button"; onAlternar: () => void }
    | { type: "submit"; onAlternar?: undefined }
  );

export function Interruptor({
  prendido,
  densidad,
  tono = "marca",
  etiqueta,
  etiquetaId,
  children,
  disabled,
  className,
  type = "button",
  onAlternar,
}: Props) {
  const d = DENSIDAD[densidad];

  return (
    <button
      type={type}
      // `role="switch"` y no un checkbox disfrazado: así un lector de
      // pantalla dice "activado" / "desactivado" en vez de "casilla marcada".
      role="switch"
      aria-checked={prendido}
      aria-label={etiqueta}
      aria-labelledby={etiquetaId}
      onClick={onAlternar}
      disabled={disabled}
      // Sin radio ni fondo propios: el botón es solo el área clickeable, y lo
      // que se ve son la palabra y la palanca.
      className={`inline-flex shrink-0 items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-esmalte disabled:cursor-not-allowed ${
        children ? d.alto : ""
      } ${className ?? ""}`}
    >
      {children && (
        <span
          className={`${d.texto} ${prendido ? TONO[tono].texto : "text-tinta-suave"}`}
        >
          {children}
        </span>
      )}
      <Palanca prendido={prendido} densidad={densidad} tono={tono} />
    </button>
  );
}
