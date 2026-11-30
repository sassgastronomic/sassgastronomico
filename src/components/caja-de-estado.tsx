import type { ReactNode } from "react";

/**
 * La caja de estado del sistema de diseño (docs/DISENO.md, 4.3).
 *
 * Reemplaza a `CAJA_ERROR_INTERNA` y `VACIO_INTERNA` de `estilos-interna.ts`,
 * y a las 22 cajas de error distintas que había en el proyecto.
 *
 * Sin `"use client"`: no tiene estado ni hooks.
 *
 * **`role="alert"` va solo en `error`.** Un lector de pantalla interrumpe lo
 * que está leyendo para anunciar un `alert`, así que ponerlo en los cinco
 * tonos convierte un estado vacío —que es decoración de una pantalla que
 * cargó bien— en una interrupción. El aviso, el éxito y la atención ya se
 * leen cuando el foco llega; el error es el único que no puede esperar.
 */

type Densidad = "cliente" | "operativa" | "interna";
type Tono = "error" | "aviso" | "exito" | "atencion" | "vacio";

/**
 * Los cuatro tonos con color usan el par suave del semántico, y el borde es
 * el **texto** de ese par, no `borde-suave`: es la excepción escrita en la
 * sección 3 del doc. Las cadenas van literales porque Tailwind no detecta
 * una clase armada con un template (`bg-${tono}-suave` no existe para el
 * compilador).
 */
const TONO: Record<Exclude<Tono, "vacio">, string> = {
  error: "border-error-texto bg-error-suave text-error-texto",
  aviso: "border-aviso-texto bg-aviso-suave text-aviso-texto",
  exito: "border-exito-texto bg-exito-suave text-exito-texto",
  atencion: "border-atencion-texto bg-atencion-suave text-atencion-texto",
};

const DENSIDAD: Record<
  Densidad,
  { radio: string; borde: string; caja: string; texto: string; titulo: string }
> = {
  cliente: {
    radio: "rounded-chapa",
    borde: "borde-cliente",
    caja: "px-4 py-3",
    texto: "text-base font-medium",
    titulo: "text-base font-bold",
  },
  operativa: {
    radio: "rounded-chapa",
    borde: "borde-operativa",
    caja: "px-4 py-3",
    texto: "text-base font-bold",
    titulo: "text-base font-bold",
  },
  interna: {
    radio: "rounded-interna",
    borde: "borde-interna",
    caja: "px-3 py-2",
    texto: "text-sm",
    titulo: "text-sm font-medium",
  },
};

type Props = {
  tono: Tono;
  densidad: Densidad;
  /** Título opcional arriba del contenido. */
  titulo?: string;
  /**
   * El icono del tono, a la izquierda. La ranura existía desde el paso 7 y
   * recién en el 10 tuvo con qué llenarse, cuando se hizo el juego
   * compartido de la sección 5. La caja **nunca** depende del icono para
   * comunicar — siempre lleva palabra, que es la regla 2 de la sección 8,
   * y por eso en interna casi ninguna lo lleva: ahí el icono es ruido al
   * lado de 13px de texto.
   */
  icono?: ReactNode;
  /** Un botón de acción, debajo del contenido. En `vacio` va centrado. */
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function CajaDeEstado({
  tono,
  densidad,
  titulo,
  icono,
  accion,
  children,
  className,
}: Props) {
  const d = DENSIDAD[densidad];

  // El vacío es el patrón que el proyecto ya tenía bien —15 lugares con la
  // misma cadena— y se conserva casi igual. El borde punteado va a 2px en
  // las tres densidades, como pide la sección 4.3, y no al ancho de la
  // densidad: punteado de 2px se lee más liviano que sólido de 1px, porque
  // más de la mitad del trazo es aire.
  if (tono === "vacio") {
    return (
      <div
        className={`${d.radio} border-2 border-dashed border-borde-suave bg-papel px-6 py-16 text-center ${className ?? ""}`}
      >
        {titulo && <p className={`mb-2 ${d.titulo} text-tinta`}>{titulo}</p>}
        <div className={`${d.texto} text-tinta-suave`}>{children}</div>
        {accion && <div className="mt-4 flex justify-center">{accion}</div>}
      </div>
    );
  }

  return (
    <div
      role={tono === "error" ? "alert" : undefined}
      className={`${d.radio} ${d.borde} ${d.caja} ${TONO[tono]} ${className ?? ""}`}
    >
      <div className="flex items-start gap-2">
        {icono}
        <div className="min-w-0">
          {titulo && <p className={`mb-1 ${d.titulo}`}>{titulo}</p>}
          <div className={d.texto}>{children}</div>
        </div>
      </div>
      {accion && <div className="mt-3">{accion}</div>}
    </div>
  );
}
