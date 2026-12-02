import type { ReactNode } from "react";

import { IconoLocal } from "@/components/iconos";

/**
 * Pantalla de "acá no hay nada para pedir" de las rutas públicas: local
 * inexistente o suspendido, sin take away, sin carta, link de seguimiento
 * vencido. Un mensaje claro en vez de un error, con la misma cara que el
 * resto de la landing.
 */
export function AvisoPublico({
  titulo,
  children,
  icono,
}: {
  titulo: string;
  children: ReactNode;
  icono?: ReactNode;
}) {
  return (
    // `scheme-light` se queda: el modo oscuro está diseñado pero no
    // implementado (sección 3), y mientras tanto `color-scheme: light` es lo
    // que evita que los controles nativos se pinten oscuros sobre pantallas
    // claras.
    <main className="flex min-h-dvh flex-1 items-center justify-center bg-crema px-6 py-16 text-tinta scheme-light">
      <div className="w-full max-w-sm text-center">
        {/* El icono en una chapa cuadrada, no en un círculo: el canto recto
            vale también para esto. Sin sombra dura — la de la densidad
            cliente es de lo clickeable, y esto no se toca. */}
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-chapa borde-cliente border-tinta bg-papel">
          {icono ?? <IconoLocal densidad="cliente" className="h-8 w-8" />}
        </div>
        <h1 className="font-display text-display-md text-balance uppercase">
          {titulo}
        </h1>
        <div className="mt-3 space-y-5 text-base text-pretty text-tinta-suave">
          {children}
        </div>
      </div>
    </main>
  );
}
