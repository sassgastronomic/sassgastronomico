"use client";

import { useEffect } from "react";

import { Boton } from "@/components/boton";
import { Tarjeta } from "@/components/tarjeta";

/**
 * Error boundary de toda la app (cubre /, /login, /admin y /app: ninguno
 * tiene un layout propio entre ellos y este archivo).
 *
 * Sin esto, si Supabase no responde (getUser(), una query a `perfiles`,
 * etc. tiran una excepción en vez de devolver `{ error }`), la ruta rompe
 * con la pantalla de error genérica de Next. Con esto se ve un mensaje en
 * español y un botón para reintentar.
 *
 * **Densidad operativa**, y es el único lugar del producto donde la
 * densidad no se elige por audiencia: este archivo cubre /, /login, /admin y
 * /app, así que quien lo ve puede ser un cliente en la calle, el dueño en su
 * compu o un mozo con las manos ocupadas. No se puede saber. Entre las tres,
 * la operativa es la que no falla con ninguna: el botón de reintentar queda
 * en 58px —se acierta con el pulgar sin mirar— y el borde de 2px con la
 * sombra dura hace que la pantalla se lea como parte de la app y no como el
 * error del navegador. La cliente sumaría display de 40px y borde de 3px
 * para decir "algo salió mal", que es gritar; la interna dejaría el botón en
 * 36px para alguien que quizás está parado.
 *
 * Nota: en Next.js 16 la prop para reintentar se llama `retry` (antes
 * `reset`). Ver node_modules/next/dist/docs/01-app/03-api-reference/
 * 03-file-conventions/error.md.
 */
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // Error de servidor: acá solo llega un mensaje genérico + `digest` para
    // buscarlo en los logs del servidor (Next ya lo hace así a propósito).
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-crema px-4">
      <Tarjeta densidad="operativa" className="w-full max-w-sm text-center">
        {/* Tres palabras en mayúsculas: el único título de esta pantalla, y
            el caso para el que existe el display (sección 2). */}
        <h1 className="font-display text-display-sm uppercase">
          Algo salió mal
        </h1>
        <p className="mt-2 mb-6 text-base font-bold text-tinta-suave">
          No pudimos completar la operación. Puede ser algo temporal, probá
          de nuevo.
        </p>
        <Boton
          densidad="operativa"
          type="button"
          ancho="lleno"
          onClick={() => retry()}
        >
          Reintentar
        </Boton>
      </Tarjeta>
    </main>
  );
}
