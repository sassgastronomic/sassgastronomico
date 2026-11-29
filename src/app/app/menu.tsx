"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Boton } from "@/components/boton";

export type ItemMenu = {
  href: string;
  etiqueta: string;
};

/**
 * **Densidad interna, con el alto táctil en el celular.** El menú lo abren
 * también el mozo y la gente de sector desde el teléfono, y la regla 5 de
 * la sección 8 (44px mínimo en lo que se toca) no es una regla de densidad
 * sino de dedo: no se arregla cambiándole la densidad al armazón, se
 * arregla con un breakpoint. Así que las filas van en `--alto-tactil` hasta
 * `lg` y en `--alto-interna` a partir de ahí, que es donde hay mouse.
 *
 * La densidad sigue siendo interna porque esto es armazón, no la tarea: la
 * pantalla de adentro elige la suya —salón y sector son operativa— y el
 * menú solo lleva a ella. Sin iconos a propósito: el juego compartido de la
 * sección 5 del doc todavía no existe, y hacerlos acá significa rehacerlos.
 *
 * Menú de secciones de /app. La lista de secciones ya viene filtrada por
 * plan y rol desde el layout (Server Component); acá solo se decide qué
 * link está activo (necesita `usePathname`, por eso es Client Component) y
 * se maneja el colapso a hamburguesa en pantallas chicas — mozos y personal
 * de sector suelen entrar desde el celular o una tablet.
 */
export function MenuApp({ secciones }: { secciones: ItemMenu[] }) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <div className="borde-b-interna border-borde-suave bg-papel px-4 py-2 lg:hidden">
        <Boton
          densidad="interna"
          variante="texto"
          type="button"
          onClick={() => setAbierto((valor) => !valor)}
          aria-expanded={abierto}
          aria-controls="menu-app"
          icono={<span aria-hidden="true">☰</span>}
        >
          Menú
        </Boton>
      </div>

      <nav
        id="menu-app"
        aria-label="Secciones"
        className={`${abierto ? "block" : "hidden"} shrink-0 borde-b-interna border-borde-suave bg-papel px-2 py-2 lg:block lg:w-56 lg:border-b-0 lg:borde-r-interna lg:px-3 lg:py-6`}
      >
        <ul className="space-y-1">
          {secciones.map((seccion) => {
            const activa = pathname.startsWith(seccion.href);
            return (
              <li key={seccion.href}>
                <Link
                  href={seccion.href}
                  onClick={() => setAbierto(false)}
                  aria-current={activa ? "page" : undefined}
                  className={`flex min-h-[var(--alto-tactil)] items-center rounded-interna px-3 py-2 text-sm font-medium transition-colors lg:min-h-[var(--alto-interna)] ${
                    activa
                      ? "bg-esmalte text-esmalte-texto"
                      : "text-tinta hover:bg-crema"
                  }`}
                >
                  {seccion.etiqueta}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
