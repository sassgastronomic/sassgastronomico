/**
 * El interruptor del sistema de diseño: prendido / apagado.
 *
 * No lo cubre `Campo` (que es etiqueta arriba, control abajo) ni `Opcion`
 * (que es una fila con un radio o un checkbox nativo adentro). Esto es un
 * `<button role="switch">`: no viaja en ningún `FormData`, no tiene estado
 * intermedio y su cambio se guarda solo, sin un botón de "Guardar".
 *
 * Hay dos en el proyecto —el del pedido por QR en `/app/mesas` y el de "sin
 * stock" de la lista de disponibilidad—, y son dos montajes distintos del
 * mismo control: acá el `<button>` **es** el interruptor, al lado de un
 * título; allá el `<button>` es la fila entera y la palanca va adentro como
 * adorno, para que se acierte con el dedo aunque se toque el nombre.
 *
 * Por eso la palanca está separada en `Palanca`, sin exportar: cuando se
 * migre la lista de disponibilidad (no es de esta zona), se exporta y esa
 * pantalla la usa adentro de su propio `<button>`. Cambiar una palabra, no
 * rehacer el control.
 */

type Densidad = "cliente" | "operativa" | "interna";

const DENSIDAD: Record<Densidad, { riel: string; perilla: string; corrida: string }> =
  {
    cliente: {
      riel: "h-9 w-16 borde-cliente",
      perilla: "h-6 w-6",
      corrida: "translate-x-8",
    },
    operativa: {
      riel: "h-10 w-18 borde-operativa",
      perilla: "h-7 w-7",
      corrida: "translate-x-9",
    },
    interna: {
      riel: "h-7 w-12 borde-interna",
      perilla: "h-5 w-5",
      corrida: "translate-x-6",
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
 */
function Palanca({
  prendido,
  densidad,
}: {
  prendido: boolean;
  densidad: Densidad;
}) {
  const d = DENSIDAD[densidad];
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center rounded-full border-tinta transition-colors ${d.riel} ${
        prendido ? "bg-esmalte" : "bg-apagado"
      }`}
    >
      <span
        className={`absolute rounded-full bg-papel transition-transform ${d.perilla} ${
          prendido ? d.corrida : "translate-x-1"
        }`}
      />
    </span>
  );
}

export function Interruptor({
  prendido,
  onAlternar,
  densidad,
  etiqueta,
  etiquetaId,
  disabled,
  className,
}: {
  prendido: boolean;
  onAlternar: () => void;
  densidad: Densidad;
  /** `aria-label`, para cuando no hay un título al lado que lo nombre. */
  etiqueta?: string;
  /** `aria-labelledby`: el id del título que ya lo nombra. Mejor que repetir. */
  etiquetaId?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      // `role="switch"` y no un checkbox disfrazado: así un lector de
      // pantalla dice "activado" / "desactivado" en vez de "casilla marcada".
      role="switch"
      aria-checked={prendido}
      aria-label={etiqueta}
      aria-labelledby={etiquetaId}
      onClick={onAlternar}
      disabled={disabled}
      className={`disabled:cursor-not-allowed ${className ?? ""}`}
    >
      <Palanca prendido={prendido} densidad={densidad} />
    </button>
  );
}
