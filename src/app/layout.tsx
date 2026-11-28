import type { Metadata, Viewport } from "next";
import { Anton, Archivo } from "next/font/google";
import "./globals.css";

/**
 * Las dos fuentes del sistema de diseño (docs/DISENO.md, sección 3).
 *
 * Geist se fue: nadie la había elegido y la veía el cliente por accidente
 * —el `font-family: Arial` del body pisaba la fuente en toda la app interna
 * y operativa, así que la única pantalla que llegaba a mostrarla era la
 * pública—.
 *
 * Los nombres de las variables son plomería: los tokens del sistema son
 * `--font-display` y `--font-texto`, que `globals.css` arma a partir de
 * estas dos y que generan las clases `font-display` y `font-texto`.
 */

// Anton: solo títulos, siempre en mayúsculas, nunca en un párrafo y nunca
// en la app interna. Tiene un solo peso.
const anton = Anton({
  variable: "--fuente-anton",
  subsets: ["latin"],
  weight: "400",
});

// Archivo: todo lo demás. Los cuatro pesos que usa el sistema: 400 de
// cuerpo, 500 en cliente e interna, 700 en operativa y 800 para los títulos
// de la interna (que no llevan Anton).
const archivo = Archivo({
  variable: "--fuente-archivo",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

// El título de las pantallas internas: el login, /app y /admin. Las dos
// páginas públicas (la landing y el seguimiento del pedido) arman el suyo
// con el nombre del comercio en su propio generateMetadata y pisan este.
// Por eso acá no hay `template`: al cliente que abre la carta no le tiene
// que aparecer el nombre del sistema colgado del nombre del local.
export const metadata: Metadata = {
  title: "micomanda",
  description:
    "Pedidos, salón y caja del local, desde el celular de quien atiende.",
};

// Next ya emite estos dos valores por defecto; quedan explícitos porque esto
// se usa casi todo desde un celular y es una decisión, no un descuido.
//
// Sin maximumScale ni userScalable: el cliente tiene que poder agrandar la
// carta con los dedos si no llega a leerla, y el mozo también. Bloquear el
// zoom deja afuera a quien ve poco.
//
// Ojo: esto NO es lo que hace que iOS agrande la página al tocar un campo.
// Eso pasa cuando el campo tiene letra de menos de 16px (ver ESTILO_INPUT_BASE
// en los formularios y el login).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      // En español: con "en", Chrome le ofrece al cliente de la landing
      // "traducir del inglés" una página que ya está en castellano.
      lang="es"
      className={`${anton.variable} ${archivo.variable} h-full antialiased`}
    >
      {/* `font-texto` acá: antes la fuente la fijaba (y la rompía) la regla
          `body { font-family: Arial }` de globals.css. */}
      <body className="flex min-h-full flex-col font-texto">{children}</body>
    </html>
  );
}
