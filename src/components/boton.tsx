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
 * El tono de la variante `texto`, y **solo** de esa variante.
 *
 * Esto no contradice la decisión del paso 9 de no meterle tonos a `Boton`:
 * ahí se hablaba de botones **con fondo**, donde un relleno de colores
 * arbitrarios abre la puerta a un arcoíris de botones por toda la app. La
 * variante `texto` no tiene fondo ni borde, así que el tono es nada más que
 * el color de la palabra.
 *
 * Existe por el destructivo de poca jerarquía, que estaba anotado en la
 * sección 10: `peligro` es la variante con fondo y está bien para el botón
 * que rechaza un pedido entre otros dos, pero "Quitar" un ítem del carrito y
 * "Cancelar pedido" en la última fila de una tarjeta no merecen ese peso.
 * Antes eran texto rojo, y al pasar a `texto` —que es `tinta`— el rojo
 * desaparecía.
 *
 * Son los cuatro semánticos de la sección 3, que es la misma tabla que leen
 * `CajaDeEstado`, `Pastilla` e `Interruptor`: no es una paleta nueva. Hoy el
 * único con consumidores es `error`.
 */
export type TonoBotonTexto = "error" | "aviso" | "exito" | "atencion";

/**
 * El par de cada tono: el color de la palabra y hacia dónde va al tocarla.
 *
 * El realce es el `solido` del mismo tono y no `esmalte`, que es a donde va
 * un `texto` sin tono: sobre una acción destructiva, pasar a verde al tocar
 * la contradice. `solido` es la versión más fuerte del mismo significado,
 * que es exactamente lo que tiene que decir una pulsación.
 *
 * Las cadenas van **literales y completas**, con el `hover:` y el `active:`
 * escritos adentro, porque Tailwind no detecta una clase armada con un
 * template: `hover:${realce}` no genera nada. Es la misma razón por la que
 * `Pastilla` repite sus diez pares a mano.
 */
const TONO_TEXTO: Record<
  TonoBotonTexto,
  { color: string; hover: string; active: string }
> = {
  error: {
    color: "text-error-texto",
    hover:
      "transition-colors hover:text-error-solido hover:underline underline-offset-2",
    active: "active:text-error-solido",
  },
  aviso: {
    color: "text-aviso-texto",
    hover:
      "transition-colors hover:text-aviso-solido hover:underline underline-offset-2",
    active: "active:text-aviso-solido",
  },
  exito: {
    color: "text-exito-texto",
    hover:
      "transition-colors hover:text-exito-solido hover:underline underline-offset-2",
    active: "active:text-exito-solido",
  },
  atencion: {
    color: "text-atencion-texto",
    hover:
      "transition-colors hover:text-atencion-solido hover:underline underline-offset-2",
    active: "active:text-atencion-solido",
  },
};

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
  // **Sin `text-*`**, al revés de las otras tres: el color de la palabra lo
  // pone el tono, o `tinta` cuando no hay ninguno. Si la cadena trajera su
  // `text-tinta`, con un tono habría dos clases de `color` sobre el mismo
  // elemento y cuál gana lo resuelve el orden en que Tailwind las genera,
  // no el orden del `className` — la trampa que este sistema vino a sacar.
  texto: "bg-transparent disabled:bg-transparent disabled:text-apagado",
};

/** Lo que responde al dedo o al mouse, por densidad y variante. */
function interaccion(
  densidad: Densidad,
  variante: Variante,
  conSombra: boolean,
  tono: TonoBotonTexto | undefined,
) {
  if (densidad === "interna") {
    // Mouse: `hover:` con transición. Sin sombra nunca.
    const hover: Record<Variante, string> = {
      primario: "transition-colors hover:bg-esmalte-oscuro",
      secundario: "transition-colors hover:bg-crema",
      peligro: "transition-colors hover:bg-error-texto",
      texto: tono
        ? TONO_TEXTO[tono].hover
        : "transition-colors hover:text-esmalte hover:underline underline-offset-2",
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
    return tono ? TONO_TEXTO[tono].active : "active:text-esmalte";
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

/**
 * El tono acotado a `texto`, por el compilador y no por una convención: un
 * `<Boton variante="primario" tono="error">` no compila. Es la misma forma
 * que usa `Interruptor` para su `type="submit"` sin handler.
 */
type ConVariante =
  | { variante: "texto"; tono?: TonoBotonTexto }
  | { variante?: "primario" | "secundario" | "peligro"; tono?: undefined };

type Base = {
  densidad: Densidad;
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
  ConVariante &
  Contenido & { href?: undefined } & Omit<
    ComponentProps<"button">,
    "className" | "children"
  >;

type PropsComoLink = Base &
  ConVariante &
  Contenido & { href: ComponentProps<typeof Link>["href"] } & Omit<
    ComponentProps<typeof Link>,
    "className" | "children" | "href"
  >;

type Props = PropsComoBoton | PropsComoLink;

/** Las props del componente, que no van al DOM. */
const CLAVES_PROPIAS = [
  "densidad",
  "variante",
  "tono",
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
  const { densidad, ancho = "auto", cargando = false, className, icono, children } =
    props;
  // Aparte de la desestructuración de arriba: `variante` y `tono` viven en
  // la unión `ConVariante`, y desestructurar de una unión con un default
  // ensancha el tipo de `variante` a todas las ramas.
  const variante: Variante = props.variante ?? "primario";
  const tono = props.tono;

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
    // El color de la palabra de la variante `texto`, que es la única cuya
    // cadena no lo trae (ver `VARIANTE` arriba). Una sola clase de `color`
    // sale de acá, nunca dos.
    variante === "texto" ? (tono ? TONO_TEXTO[tono].color : "text-tinta") : "",
    conSombra ? "shadow-chapa" : "",
    interaccion(densidad, variante, conSombra, tono),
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
          className="franja-de-carga absolute bottom-0 left-0 h-0.75 w-1/3 bg-mostaza"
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
