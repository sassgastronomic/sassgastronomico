"use client";

import { useFormStatus } from "react-dom";

import { Boton } from "@/components/boton";

/**
 * Botón de submit que se deshabilita y cambia el texto mientras el
 * `<form>` que lo contiene se está enviando. Tocar dos veces igual sería
 * inofensivo (la acción solo entrega lo que sigue listo), pero sin
 * respuesta visible el mozo no sabe si el toque entró.
 *
 * **Sigue existiendo después del paso 10, y no es un `Boton` de más.** Lo
 * único que hace es leer `useFormStatus`, que es un hook y por lo tanto
 * obliga al `"use client"`: `Boton` no lo tiene a propósito, para que lo
 * puedan importar los Server Components que pintan links. Así que esta es
 * la cáscara de cliente, y el botón de abajo es el del sistema.
 *
 * Se fue la prop `className`, que era la forma de pasarle la cadena de
 * estilos escrita a mano en cada uso: ahora el aspecto sale de la densidad
 * y de la variante, igual que en cualquier otro botón del producto.
 */
export function BotonEnvio({
  children,
  textoPendiente,
  variante = "primario",
  ancho = "auto",
}: {
  children: React.ReactNode;
  textoPendiente: string;
  variante?: "primario" | "secundario";
  ancho?: "auto" | "lleno";
}) {
  const { pending } = useFormStatus();
  return (
    <Boton
      densidad="operativa"
      variante={variante}
      ancho={ancho}
      type="submit"
      // `cargando` y no `disabled`: además de dejarlo inerte, prende la
      // franja de la sección 6. El `disabled:opacity-60` de antes era una de
      // las cuatro opacidades sin criterio que el paso 1 sacó del proyecto.
      cargando={pending}
    >
      {pending ? textoPendiente : children}
    </Boton>
  );
}
