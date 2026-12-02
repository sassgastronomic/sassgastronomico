import type { Metadata, Viewport } from "next";

import { Boton } from "@/components/boton";
import { IconoChat } from "@/components/iconos";
import { enlaceWhatsApp } from "@/lib/landing/whatsapp";

import { AvisoPublico } from "./aviso-publico";
import { aCategoriasCarta, obtenerCarta } from "./carta-leida";
import { Landing } from "./landing";

// El color de la barra del navegador en el celular: `papel`, el fondo de
// las superficies del cliente. Antes era blanco puro, que no es un color del
// sistema.
export const viewport: Viewport = { themeColor: "#fffcf4" };

export async function generateMetadata({
  params,
}: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const carta = await obtenerCarta(slug);
  if (!carta) {
    return { title: "Local no disponible", robots: { index: false } };
  }
  const { nombre } = carta.comercio;
  if (carta.comercio.plan === "salon" || !carta.comercio.whatsapp) {
    return { title: nombre, robots: { index: false } };
  }
  return {
    title: `${nombre} · Pedí online`,
    description: `Mirá la carta de ${nombre} y hacé tu pedido para retirar o con envío.`,
  };
}

export default async function PaginaLanding({
  params,
}: PageProps<"/[slug]">) {
  const { slug } = await params;
  const carta = await obtenerCarta(slug);

  // Sin `notFound()` a propósito: con eso Next manda el HTML vacío y el
  // aviso lo dibuja recién el JavaScript (en un celular lento, pantalla en
  // blanco). Así llega armado; `robots: noindex` lo deja fuera de los
  // buscadores igual. `carta_publica` no distingue "no existe" de
  // "suspendido" (las dos dan null) y está bien: a quien abre el link no le
  // cambia nada, y la página tampoco confirma qué comercios existen.
  if (!carta) {
    return (
      <AvisoPublico titulo="Este local no está disponible">
        <p>
          Puede que el link esté mal escrito o que el local no esté tomando
          pedidos por acá en este momento.
        </p>
      </AvisoPublico>
    );
  }

  const { comercio } = carta;
  const contacto = comercio.whatsapp && (
    <Boton
      href={enlaceWhatsApp(comercio.whatsapp, "¡Hola! Tengo una consulta.")}
      densidad="cliente"
      variante="secundario"
      target="_blank"
      rel="noopener noreferrer"
      icono={<IconoChat densidad="cliente" />}
    >
      Escribirle por WhatsApp
    </Boton>
  );

  // Dos casos en los que el local no toma pedidos online, con las mismas
  // reglas que crear_pedido_landing:
  // - plan solo salón: la carta existe (es la del QR de mesa), pero no hay
  //   take away;
  // - sin WhatsApp cargado: el cliente no deja teléfono, el contacto es el
  //   chat que abre al confirmar; sin número no habría cómo hablarle.
  if (comercio.plan === "salon" || !comercio.whatsapp) {
    return (
      <AvisoPublico titulo={`${comercio.nombre} no toma pedidos online`}>
        <p>Acercate al local para hacer tu pedido.</p>
        {contacto}
      </AvisoPublico>
    );
  }

  const categorias = aCategoriasCarta(carta);

  if (categorias.length === 0) {
    return (
      <AvisoPublico titulo={`${comercio.nombre} todavía no tiene su carta online`}>
        <p>Volvé a pasar en un rato.</p>
        {contacto}
      </AvisoPublico>
    );
  }

  return (
    <Landing
      slug={slug}
      comercio={{ nombre: comercio.nombre, whatsapp: comercio.whatsapp }}
      tomandoPedidos={comercio.tomando_pedidos}
      leidaEn={carta.leidaEn}
      categorias={categorias}
    />
  );
}
