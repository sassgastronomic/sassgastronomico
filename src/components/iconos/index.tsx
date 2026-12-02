import type { ReactNode } from "react";

/**
 * El juego de iconos compartido (docs/DISENO.md, 5).
 *
 * Hasta el paso 10 los únicos iconos del producto eran los doce de
 * `src/app/[slug]/iconos.tsx`, o sea solo del cliente: la app interna y la
 * operativa no tenían ninguno, y por eso se apoyaban tanto en el color y en
 * el tamaño de letra para comunicar.
 *
 * **Se adelantaron del final del plan a este paso**, y el motivo por el que
 * iban últimos ya venció: el doc decía que la operativa comunica con color
 * y que el color se redefinía en el paso 1, así que hacerlos antes
 * significaba rehacerlos. La paleta está cerrada desde entonces, y las
 * pantallas que los piden son justo las de este paso. Dejarlos para después
 * obligaba a volver a abrir los once archivos.
 *
 * Sin `"use client"`: son funciones puras que devuelven un `<svg>`.
 *
 * **Quién lleva iconos y quién no** sale de la tabla de la sección 2, y no
 * es una preferencia: el mozo y el mostrador sí, la cocina y la barra no.
 * La pantalla de sector se lee de pie, a un metro, con las manos ocupadas,
 * y ahí la palabra grande (`EN PREPARACIÓN`) gana a cualquier icono porque
 * no hay que interpretarla. Por eso en este paso `sector/[id]/disponibilidad`
 * es la única pantalla que no recibió ninguno.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * El grosor del trazo por densidad, de la sección 5. La chapa pide trazo
 * gordo: un icono de 1.5 al lado de un borde de 2px y una tipografía de
 * peso 700 se ve enfermo.
 *
 * Va como número y no como token de CSS porque `stroke-width` es un
 * atributo del `<svg>`, no una clase: no hay nada que escribir a mano en un
 * `className`, y este `Record` **es** el único lugar donde viven los tres
 * valores.
 */
const TRAZO: Record<Densidad, number> = {
  cliente: 2.8,
  operativa: 3.2,
  interna: 2.4,
};

/**
 * El tamaño por densidad. Un icono acompaña texto (sección 5: nunca es la
 * única pista), así que se elige para el cuerpo de cada audiencia: 24px al
 * lado de los 15px de cliente y operativa, 16px al lado de los 13px de la
 * interna.
 *
 * `className` lo puede pisar, y es la única cosa que una pantalla le pasa:
 * hay lugares donde el icono **es** el contenido de un botón —el `+` y el
 * `−` de la cantidad, que son blancos de dedo de 56px— y ahí 24px queda
 * perdido en el medio. No colisiona con nada porque acá no hay dos clases
 * del mismo lado peleándose: `h-*`/`w-*` del uso pisan a las de la
 * densidad y es lo que se busca.
 */
const TAMANO: Record<Densidad, string> = {
  cliente: "h-6 w-6",
  operativa: "h-6 w-6",
  interna: "h-4 w-4",
};

/**
 * Decorativo o con significado, y el compilador decide cuál:
 *
 * - Sin `etiqueta` va `aria-hidden="true"`, que es el caso normal — el
 *   icono repite lo que ya dice el texto de al lado, y anunciarlo dos veces
 *   es ruido.
 * - Con `etiqueta` pasa a `role="img"` + `aria-label`, para cuando el icono
 *   es lo único que hay. Es la misma forma que usa `Boton` para garantizar
 *   que un botón de solo icono tenga nombre: una convención que se olvida
 *   se convierte en un tipo que no compila.
 */
type PropsIcono = {
  densidad: Densidad;
  /** Lo que el icono dice, cuando dice algo por su cuenta. */
  etiqueta?: string;
  className?: string;
};

function Icono({
  densidad,
  etiqueta,
  className,
  children,
}: PropsIcono & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={TRAZO[densidad]}
      // Remate de trazo, no forma: ablanda la punta de la línea sin
      // redondear ninguna superficie, así que no contradice el canto recto
      // del sistema (sección 5).
      strokeLinecap="round"
      strokeLinejoin="round"
      // `currentColor` arriba y nada de color acá: el icono hereda el del
      // texto, así que un botón primario, una pastilla de error y un link
      // le dan el suyo sin que el icono sepa de ninguno.
      role={etiqueta ? "img" : undefined}
      aria-label={etiqueta}
      aria-hidden={etiqueta ? undefined : "true"}
      // `shrink-0`: casi todos viven en una fila flex al lado de un texto
      // que puede ser largo, y sin esto el icono se achata antes que el
      // texto se corte.
      className={`shrink-0 ${TAMANO[densidad]} ${className ?? ""}`}
    >
      {children}
    </svg>
  );
}

// ---------------------------------------------------------------------
// Los doce de la sección 5, por orden de necesidad
//
// Cuatro todavía no tienen consumidor —olla, vaso, moto y bolsa— y están
// igual porque el doc los nombra: son del mostrador y del cliente, y los
// usa el paso 11. Es la única excepción a la regla de abajo (un icono sin
// quién lo use no entra), y vale porque hay una fecha, no una esperanza.
// ---------------------------------------------------------------------

/** Volver: el `←` que encabezaba seis pantallas escrito como carácter. */
export function IconoVolver(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M20 12H4" />
      <path d="m10 6-6 6 6 6" />
    </Icono>
  );
}

export function IconoMas(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icono>
  );
}

export function IconoMenos(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M5 12h14" />
    </Icono>
  );
}

export function IconoTilde(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="m5 13 4 4L19 7" />
    </Icono>
  );
}

export function IconoCruz(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Icono>
  );
}

export function IconoReloj(props: PropsIcono) {
  return (
    <Icono {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icono>
  );
}

export function IconoPersona(props: PropsIcono) {
  return (
    <Icono {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </Icono>
  );
}

/** Una mesa de bar, de perfil: tapa, pie y base. */
export function IconoMesa(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M3 8h18" />
      <path d="M12 8v9" />
      <path d="M7 20h10" />
    </Icono>
  );
}

export function IconoOlla(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M4 11h16v2a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7z" />
      <path d="M2 11h2M20 11h2" />
      <path d="M9 4c-1 1 1 2 0 4M13 3c-1 1.5 1 2.5 0 5M17 4c-1 1 1 2 0 4" />
    </Icono>
  );
}

export function IconoVaso(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M6 4h12l-1.5 16h-9z" />
      <path d="M7 10h10" />
    </Icono>
  );
}

export function IconoMoto(props: PropsIcono) {
  return (
    <Icono {...props}>
      <circle cx="5" cy="17" r="3" />
      <circle cx="19" cy="17" r="3" />
      <path d="M8 17h5l-2-6H8" />
      <path d="m13 11 3-3h3" />
    </Icono>
  );
}

export function IconoBolsa(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M5 8h14l-1.2 12H6.2z" />
      <path d="M9 10V7a3 3 0 0 1 6 0v3" />
    </Icono>
  );
}

// ---------------------------------------------------------------------
// El que pidieron las pantallas de este paso
//
// Uno solo, y vale decir por qué: el `→` que encabezaba tres links y la
// lupa del buscador se dibujaron y se tiraron. Los tres links pasaron a ser
// `Boton`, que ya se ve tocable sin una flecha que lo explique, y el
// buscador quedó con su texto de ayuda y la ✕ al lado. Un icono que no
// tiene quién lo use no entra al juego: el set se mide por lo que resuelve,
// no por lo que cubre.
// ---------------------------------------------------------------------

/**
 * El triángulo de atención, para el `icono` de `CajaDeEstado`: la caja ya
 * tiene el hueco y hasta ahora nadie se lo llenaba. En las pantallas del
 * mozo hay tres avisos que lo piden ("la caja no está abierta", "esta mesa
 * se cerró", "no se puede cargar"), y los lee alguien que está mirando a un
 * cliente a los ojos mientras tanto.
 */
export function IconoAtencion(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M12 4 2.5 20h19z" />
      <path d="M12 10v4" />
      <path d="M12 17h0" />
    </Icono>
  );
}

// ---------------------------------------------------------------------
// Los seis que trajo el cliente en el paso 11
//
// Venían de `src/app/[slug]/iconos.tsx`, que era un segundo juego de iconos
// hecho antes del sistema y que este paso borró: no pueden convivir dos.
// Los otros seis de ese archivo ya tenían equivalente acá (reloj, olla,
// bolsa, más, menos, y su "cerrar" que es `cruz`).
// ---------------------------------------------------------------------

/**
 * `listo` y `cancelado` son el tilde y la cruz **dentro de un círculo**, y
 * son glifos aparte de `tilde` y `cruz` por lo que significan, no por cómo
 * se ven: `tilde` es "marcá esto" y `cruz` es "cerrá esto" —los dos son
 * acciones—, mientras que éstos dos son estados terminados. Se usan a 40px
 * en el seguimiento del pedido, donde son lo primero que el cliente mira, y
 * ahí un trazo suelto sin nada alrededor se lee como un adorno.
 */
export function IconoListo(props: PropsIcono) {
  return (
    <Icono {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.5 2.5L16 9.5" />
    </Icono>
  );
}

export function IconoCancelado(props: PropsIcono) {
  return (
    <Icono {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </Icono>
  );
}

/** El local: la pantalla de "acá no hay nada para pedir" y la del QR apagado. */
export function IconoLocal(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M4 11v9h16v-9" />
      <path d="M3 10 5 4h14l2 6" />
      <path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M10 20v-5h4v5" />
    </Icono>
  );
}

/**
 * El chat. Es siempre WhatsApp en el producto, pero el icono es un globo de
 * diálogo genérico y no el logo: el logo de otra empresa no entra en un
 * sistema de diseño propio, y además el texto de al lado ya dice "por
 * WhatsApp".
 */
export function IconoChat(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.1A8 8 0 1 1 20 11.5z" />
      <path d="M9 10.5h6M9 13.5h4" />
    </Icono>
  );
}

/**
 * Copiar, para el link de seguimiento. El original tenía un `rx="2"` en el
 * rectángulo de adelante: un radio dibujado a mano, que es justo lo que el
 * canto recto del sistema no tiene. Acá va con esquina viva.
 */
export function IconoCopiar(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M9 9h11v11H9z" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </Icono>
  );
}

/** Compartir, al lado de copiar: el menú nativo del celular. */
export function IconoCompartir(props: PropsIcono) {
  return (
    <Icono {...props}>
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </Icono>
  );
}
