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
    texto: string;
    alto: string;
  }
> = {
  cliente: {
    riel: "h-9 w-16 borde-cliente",
    perilla: "h-6 w-6",
    corrida: "translate-x-8",
    texto: "text-base font-bold uppercase tracking-wide",
    alto: "min-h-[var(--alto-cliente)]",
  },
  operativa: {
    riel: "h-10 w-18 borde-operativa",
    perilla: "h-7 w-7",
    corrida: "translate-x-9",
    texto: "text-base font-bold",
    alto: "min-h-[var(--alto-operativa)]",
  },
  interna: {
    riel: "h-7 w-12 borde-interna",
    perilla: "h-5 w-5",
    corrida: "translate-x-6",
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
      {/* El aro de la perilla va en `--borde-perilla` (2px) y **no** en el
          borde de la densidad: con el 1px de la interna no se distinguía en
          pantalla. Es el único borde del sistema que no sigue a la
          audiencia, porque su trabajo no es decir de qué densidad es la
          pieza sino separar dos superficies que se tocan.

          Sobre el riel ámbar queda en 9.7:1 y se lee nítido, que es el caso
          para el que existe (papel sobre mostaza es 1.9:1 y la perilla
          desaparecía). Sobre los rieles oscuros queda en 1.8:1 y se funde
          con el riel: ahí no se ve, y está bien, porque la perilla de papel
          ya tiene 10:1 contra el fondo. */}
      <span
        className={`absolute rounded-full border-tinta bg-papel transition-transform borde-perilla ${d.perilla} ${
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
   * La palabra visible al lado de la palanca. Es lo que cumple la regla 2 de
   * la sección 8 cuando el estado importa: el color no comunica solo.
   *
   * **Puede aparecer solo en uno de los dos estados**, y es lo que hace el
   * "Sin stock" del listado de productos: con la palabra fija en las dos
   * posiciones, el dueño que recorre su carta leía "Sin stock" diez veces
   * seguidas y parecía que no tenía nada. El nombre accesible **no** se
   * mueve con esto: ese va en `etiqueta` y se queda fijo, que es lo que pide
   * "Label in Name".
   */
  children?: ReactNode;
  /**
   * Acción en curso: aparece la franja de la sección 6 y el control queda
   * inerte. No cambia de tamaño.
   */
  cargando?: boolean;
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
  cargando = false,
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
      aria-busy={cargando || undefined}
      onClick={onAlternar}
      // Cargando implica inerte: evita el doble toque sin que cada pantalla
      // se acuerde de pasar las dos props.
      disabled={cargando || disabled}
      // Sin radio ni fondo propios: el botón es solo el área clickeable, y lo
      // que se ve son la palabra y la palanca. El alto mínimo de la densidad
      // va siempre —también cuando no hay palabra— porque es el blanco de
      // toque, y un riel de 28px en una fila de tabla es menos de lo que
      // pide la regla 5.
      //
      // `relative` y `overflow-hidden` son para la franja, igual que en
      // `Boton`: va absoluta contra el borde de abajo y lo que sobresale se
      // recorta.
      className={`relative inline-flex shrink-0 items-center gap-2 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-esmalte disabled:cursor-not-allowed ${d.alto} ${className ?? ""}`}
    >
      {children && (
        <span
          className={`${d.texto} ${prendido ? TONO[tono].texto : "text-tinta-suave"}`}
        >
          {children}
        </span>
      )}
      <Palanca prendido={prendido} densidad={densidad} tono={tono} />
      {cargando && (
        <span
          aria-hidden="true"
          className="franja-de-carga absolute bottom-0 left-0 h-0.75 w-1/3 bg-mostaza"
        />
      )}
    </button>
  );
}
