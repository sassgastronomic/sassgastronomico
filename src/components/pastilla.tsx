import type { ReactNode } from "react";

/**
 * La pastilla de estado (docs/DISENO.md, 4.5).
 *
 * Reemplaza a `PASTILLA_INTERNA` de `estilos-interna.ts` y a las cuatro
 * copias de esa cadena que había en los listados de usuarios, zonas,
 * comercios y el dueño de un comercio.
 *
 * Es el quinto componente y no un tono de `CajaDeEstado`, aunque los dos
 * pinten un par suave de semántico: **una caja ocupa el ancho y anuncia, una
 * pastilla va dentro de una celda de tabla y no anuncia nada.** Por eso acá
 * no hay `role` ni `aria-live`: es texto con fondo. Lo que la pastilla dice
 * ya está en su propio texto, que es lo que cumple la regla 2 de la sección
 * 8 (el color nunca comunica solo).
 *
 * Sin `"use client"`: no tiene estado ni hooks.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * Los dos se exportan porque hay pantallas que mapean un dato del dominio a
 * una pastilla con un `Record` (el plan y el estado de un comercio en
 * `/admin`), y ese `Record` tiene que poder declarar su tipo sin repetir la
 * lista de tonos a mano.
 */
export type TonoPastilla =
  | "error"
  | "aviso"
  | "exito"
  | "atencion"
  | "neutro";
export type IntensidadPastilla = "suave" | "solido";

type Tono = TonoPastilla;
type Intensidad = IntensidadPastilla;

/**
 * Cada tono en sus dos intensidades. Las cadenas van literales porque
 * Tailwind no detecta una clase armada con un template.
 *
 * Las dos intensidades existen por un caso concreto: el plan de un comercio
 * en `/admin`. Un plan no es un estado —no dice "salió bien o mal"— sino una
 * categoría **con orden**: take away ⊂ salón ⊂ completo. Antes eran tres
 * matices distintos (azul, violeta, índigo), que no entran en un sistema de
 * cuatro semánticos. Con esto se dibuja como lo que es, una escalera: el
 * mismo tono en neutro → suave → sólido.
 */
const TONO: Record<Tono, Record<Intensidad, string>> = {
  error: {
    suave: "border-error-texto bg-error-suave text-error-texto",
    solido: "border-error-solido bg-error-solido text-error-texto-solido",
  },
  aviso: {
    suave: "border-aviso-texto bg-aviso-suave text-aviso-texto",
    solido: "border-aviso-solido bg-aviso-solido text-aviso-texto-solido",
  },
  exito: {
    suave: "border-exito-texto bg-exito-suave text-exito-texto",
    solido: "border-exito-solido bg-exito-solido text-exito-texto-solido",
  },
  atencion: {
    suave: "border-atencion-texto bg-atencion-suave text-atencion-texto",
    solido:
      "border-atencion-solido bg-atencion-solido text-atencion-texto-solido",
  },
  neutro: {
    suave: "border-borde-suave bg-crema text-tinta-suave",
    // El neutro no tiene par semántico, así que su sólido sale de los dos
    // tokens de marca que cumplen ese papel en el resto del sistema: el
    // fondo de lo deshabilitado y su texto.
    solido: "border-apagado bg-apagado text-crema",
  },
};

/**
 * Las mayúsculas salen de la tabla de la sección 2, y son el único lugar
 * donde la operativa las usa. En interna no van nunca.
 */
const DENSIDAD: Record<Densidad, string> = {
  cliente: "rounded-chapa borde-cliente px-2.5 py-0.5 text-sm font-bold uppercase",
  operativa:
    "rounded-chapa borde-operativa px-2.5 py-0.5 text-sm font-bold uppercase",
  interna: "rounded-interna border px-2 py-0.5 text-micro font-medium",
};

export function Pastilla({
  tono,
  densidad,
  intensidad = "suave",
  children,
  className,
}: {
  tono: Tono;
  densidad: Densidad;
  /** Por defecto `suave`. `solido` es para el escalón de arriba. */
  intensidad?: Intensidad;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center ${DENSIDAD[densidad]} ${TONO[tono][intensidad]} ${className ?? ""}`}
    >
      {children}
    </span>
  );
}
