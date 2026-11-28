import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/**
 * El botón del sistema de diseño (docs/DISENO.md, 4.2).
 *
 * Reemplaza a `BOTON_INTERNA`, `BOTON_CHICO` y `BOTON_ENLACE` de
 * `estilos-interna.ts` —que era andamio y se borró en este paso— y a las 25
 * cadenas de botón primario que había repartidas por el proyecto.
 *
 * Sin `"use client"`, igual que `Campo` y `Opcion`: no tiene estado ni hooks,
 * así que lo importan tanto los Server Components que pintan links (el
 * listado de comercios, el de mesas) como los Client Components que mandan
 * formularios. `next/link` también funciona en los dos lados.
 *
 * **Es `<button>` o es `<Link>` según tenga `href`**, y nunca un `div` con
 * `onClick` (regla 6 de la sección 8). Las dos ramas llevan siempre
 * `inline-flex items-center justify-center`, que no es decoración: un `<a>`
 * es inline por defecto y `min-height` no aplica a un elemento inline, así
 * que sin eso los links quedan más bajos que los botones. Es el defecto que
 * apareció en el paso 5 y se arregló en el 6, y acá queda imposible de
 * repetir.
 */

type Densidad = "cliente" | "operativa" | "interna";
type Variante = "primario" | "secundario" | "peligro" | "texto";

/**
 * Lo que cambia entre audiencias (tabla de la sección 2). Ninguna pantalla
 * vuelve a escribir estas clases.
 *
 * `interaccion` es la diferencia de fondo entre las dos primeras y la
 * tercera: cliente y operativa se tocan con el dedo y responden con
 * `active:`; interna se usa con mouse y responde con `hover:` y transición.
 * Por eso la transición va **solo** en interna: en una pantalla que se toca,
 * una transición de 150ms es latencia que se ve.
 */
const DENSIDAD: Record<
  Densidad,
  {
    alto: string;
    altoPrimario: string;
    relleno: string;
    radio: string;
    texto: string;
    borde: string;
  }
> = {
  cliente: {
    alto: "min-h-[var(--alto-cliente)]",
    altoPrimario: "min-h-[var(--alto-cliente)]",
    relleno: "px-5 py-3",
    radio: "rounded-chapa",
    // Mayúsculas: la tabla de la sección 2 las pide en los botones del
    // cliente, y acá sí corresponde (al revés que en las etiquetas de
    // `Campo`, que son preguntas largas). Un botón de cliente dice "PEDIR".
    texto: "text-base font-bold uppercase tracking-wide",
    borde: "borde-cliente",
  },
  operativa: {
    alto: "min-h-[var(--alto-operativa)]",
    // El primario de la operativa es el más alto de todo el producto: es el
    // que se toca con el pulgar sin mirar.
    altoPrimario: "min-h-[var(--alto-primario)]",
    relleno: "px-5 py-3",
    radio: "rounded-chapa",
    texto: "text-base font-bold",
    borde: "borde-operativa",
  },
  interna: {
    alto: "min-h-[var(--alto-interna)]",
    altoPrimario: "min-h-[var(--alto-interna)]",
    relleno: "px-3 py-2",
    radio: "rounded-interna",
    texto: "text-sm font-medium",
    // En interna el borde solo aparece en el secundario, y es `borde-suave`,
    // no `tinta`. La tabla de la sección 4.2 dice `tinta` para las tres
    // variantes con fondo, pero la de la sección 2 dice que el borde de la
    // interna es 1px `borde-suave` — y manda la de la sección 2, que es la
    // que define la densidad. En un botón con fondo lleno el borde es
    // decoración, así que ahí no va ninguno.
    borde: "borde-interna border-borde-suave",
  },
};

/**
 * El color de cada variante. El `disabled:` va acá y no en la densidad
 * porque es el mismo en las tres: fondo `apagado`, texto `crema`, nunca
 * opacidad (sección 4.2). Sobre un botón oscuro `opacity-60` deja un
 * contraste flojo, y en el diseño viejo convivían cuatro opacidades
 * distintas sin criterio.
 *
 * El primario usa `esmalte-texto` y no `crema`, aunque hoy son el mismo
 * valor: es el token que existe para ese par, así que si `esmalte` se
 * oscurece hay un solo lugar donde ajustar su texto.
 */
const VARIANTE: Record<Variante, string> = {
  primario:
    "bg-esmalte text-esmalte-texto disabled:bg-apagado disabled:text-crema",
  secundario:
    "bg-papel text-tinta disabled:bg-apagado disabled:text-crema",
  peligro:
    "bg-error-solido text-error-texto-solido disabled:bg-apagado disabled:text-crema",
  texto: "bg-transparent text-tinta disabled:bg-transparent disabled:text-apagado",
};

/** Lo que responde al dedo o al mouse, por densidad y variante. */
function interaccion(densidad: Densidad, variante: Variante, conSombra: boolean) {
  if (densidad === "interna") {
    // Mouse: `hover:` con transición. Sin sombra nunca.
    const hover: Record<Variante, string> = {
      primario: "transition-colors hover:bg-esmalte-oscuro",
      secundario: "transition-colors hover:bg-crema",
      peligro: "transition-colors hover:bg-error-texto",
      texto: "transition-colors hover:text-esmalte hover:underline underline-offset-2",
    };
    return hover[variante];
  }

  // Dedo: `active:`. Con sombra dura, la pulsación correcta es mover el
  // botón 1px hacia la sombra y encoger la sombra 1px: la esquina de abajo
  // a la derecha queda clavada en el mismo lugar y el botón parece hundirse
  // de verdad, en vez de saltar.
  if (conSombra) {
    return "active:translate-x-px active:translate-y-px active:shadow-chapa-sm";
  }
  if (variante === "texto") {
    return "active:text-esmalte";
  }
  return "active:bg-crema";
}

/**
 * La sombra dura, que es una sola en todo el producto. Cliente: en todo lo
 * clickeable. Operativa: solo en el primario. Interna: nunca.
 *
 * `texto` no lleva sombra en ninguna densidad: no tiene fondo ni borde, así
 * que una sombra flotaría suelta.
 */
function llevaSombra(densidad: Densidad, variante: Variante): boolean {
  if (variante === "texto") return false;
  if (densidad === "cliente") return true;
  if (densidad === "operativa") return variante === "primario";
  return false;
}

type Base = {
  densidad: Densidad;
  /** Por defecto `primario`. */
  variante?: Variante;
  /** `lleno` es `w-full`. Por defecto `auto`. */
  ancho?: "auto" | "lleno";
  /**
   * Acción en curso: aparece la franja de la sección 6 y el botón queda
   * inerte. El texto lo cambia quien lo usa ("Guardando…", "Creando…"),
   * porque las palabras son de la pantalla, no del componente.
   */
  cargando?: boolean;
  className?: string;
};

/**
 * El contenido, como unión para que el compilador garantice la regla del
 * doc: **un botón con solo icono lleva `aria-label`**. Sin esto es una
 * convención que se olvida; así no compila.
 */
type Contenido =
  | { children: ReactNode; icono?: ReactNode }
  | { children?: undefined; icono: ReactNode; "aria-label": string };

type PropsComoBoton = Base &
  Contenido & { href?: undefined } & Omit<
    ComponentProps<"button">,
    "className" | "children"
  >;

type PropsComoLink = Base &
  Contenido & { href: ComponentProps<typeof Link>["href"] } & Omit<
    ComponentProps<typeof Link>,
    "className" | "children" | "href"
  >;

type Props = PropsComoBoton | PropsComoLink;

/** Las props del componente, que no van al DOM. */
const CLAVES_PROPIAS = [
  "densidad",
  "variante",
  "ancho",
  "cargando",
  "className",
  "icono",
  "children",
  "href",
] as const;

type ClavePropia = (typeof CLAVES_PROPIAS)[number];

function soloNativas<T extends object>(props: T): Omit<T, ClavePropia> {
  const copia = { ...props } as Record<string, unknown>;
  for (const clave of CLAVES_PROPIAS) {
    delete copia[clave];
  }
  return copia as Omit<T, ClavePropia>;
}

export function Boton(props: Props) {
  const {
    densidad,
    variante = "primario",
    ancho = "auto",
    cargando = false,
    className,
    icono,
    children,
  } = props;

  const d = DENSIDAD[densidad];
  const conSombra = llevaSombra(densidad, variante);

  const clases = [
    // `relative` y `overflow-hidden` son para la franja: va absoluta contra
    // el borde de abajo y lo que sobresale se recorta. La sombra dura es un
    // `box-shadow`, que `overflow-hidden` no toca.
    "relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden",
    // El foco es un `outline`, no un borde ni un `ring`. Un borde no sirve
    // acá porque la variante `texto` no tiene ninguno, y `ring` no existe en
    // este sistema (se fue en el paso 1). El `outline` además es lo que el
    // navegador ya sabe dibujar, así que no hay que apagarlo primero.
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-esmalte",
    variante === "primario" ? d.altoPrimario : d.alto,
    // La variante `texto` no lleva relleno horizontal: no tiene fondo ni
    // borde, así que un inset de 12px la desalinea del borde del campo o de
    // la tarjeta que tiene al lado. El alto mínimo **sí** lo conserva, que
    // es lo que pide la sección 4.2 — un botón de texto sigue siendo un
    // botón, y 36px de blanco clickeable no se ven pero se tocan.
    variante === "texto" ? "py-2" : d.relleno,
    d.radio,
    d.texto,
    variante === "texto" ? "" : densidad === "interna" ? d.borde : `${d.borde} border-tinta`,
    VARIANTE[variante],
    conSombra ? "shadow-chapa" : "",
    interaccion(densidad, variante, conSombra),
    ancho === "lleno" ? "w-full" : "",
    "disabled:cursor-not-allowed disabled:shadow-none",
    // Un `<Link>` no tiene `disabled`, así que cuando está cargando se le
    // apaga el puntero a mano. `aria-disabled` lo dice al lector de
    // pantalla.
    cargando ? "pointer-events-none" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const contenido = (
    <>
      {icono}
      {children}
      {cargando && (
        <span
          aria-hidden="true"
          className="franja-de-carga absolute bottom-0 left-0 h-[3px] w-1/3 bg-mostaza"
        />
      )}
    </>
  );

  // El spread va **primero** en las dos ramas, y lo propio después. Al
  // revés, el `disabled` que llega por props pisaría al que calcula
  // `cargando` y el botón se podría enviar dos veces.
  if (props.href !== undefined) {
    const { href } = props;
    return (
      <Link
        {...soloNativas(props)}
        href={href}
        className={clases}
        aria-busy={cargando || undefined}
        // Un `<Link>` no tiene `disabled`, así que mientras carga se le
        // apaga el puntero por clase y se lo dice al lector de pantalla.
        aria-disabled={cargando || undefined}
      >
        {contenido}
      </Link>
    );
  }

  return (
    <button
      {...soloNativas(props)}
      className={clases}
      aria-busy={cargando || undefined}
      // Cargando implica deshabilitado: evita el doble envío sin que cada
      // pantalla se acuerde de pasar las dos props.
      disabled={cargando || props.disabled}
    >
      {contenido}
    </button>
  );
}
