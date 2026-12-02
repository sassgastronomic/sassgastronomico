import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { cache, type ReactNode } from "react";

import { validarSlug } from "@/lib/comercios/validacion";
import { formatearHora } from "@/lib/fechas";
import { formatearPrecio, subtotalLinea, totalDelPedido } from "@/lib/landing/precios";
import {
  etapaDelPedido,
  etapaTerminada,
  type EtapaPedido,
} from "@/lib/landing/seguimiento";
import { esUuid } from "@/lib/landing/validacion";
import { enlaceWhatsApp, mensajeConsultaPedido } from "@/lib/landing/whatsapp";
import { crearClientePublico } from "@/lib/supabase/publico";

import {
  IconoBolsa,
  IconoCancelado,
  IconoChat,
  IconoListo,
  IconoOlla,
  IconoReloj,
} from "@/components/iconos";

import { AvisoPublico } from "../../aviso-publico";

import { ActualizarSeguimiento } from "./actualizar-seguimiento";
import { OlvidarPedidoGuardado } from "./olvidar-pedido";

/**
 * Seguimiento de un pedido de la landing, sin cuenta ni login: el link
 * lleva el `codigo_seguimiento` (un uuid al azar, imposible de adivinar),
 * nunca el número de pedido. El cliente lo recibe apenas confirma (en la
 * pantalla de "pedido enviado" y en su propio mensaje de WhatsApp), y el
 * mostrador lo tiene para reenviárselo. `seguimiento_pedido` no devuelve
 * nada si el código no existe, si es de otro comercio, o si el link ya
 * venció (un rato después de entregado o cancelado, o el tope desde que
 * se hizo: ver plazos_seguimiento en supabase/migrations/) — en todos esos
 * casos, el mismo aviso de "no encontrado" (armado en el servidor, no con
 * `notFound()`: ver src/app/[slug]/page.tsx).
 *
 * Mismo cliente público que la landing (siempre como `anon`), y
 * `connection()` porque cada visita (y cada refresco automático) tiene que
 * traer el estado del momento.
 */
const obtenerSeguimiento = cache(async (slug: string, codigo: string) => {
  await connection();
  if (validarSlug(slug) !== null || !esUuid(codigo)) return null;

  const supabase = crearClientePublico();
  const { data, error } = await supabase.rpc("seguimiento_pedido", {
    p_slug: slug,
    p_codigo: codigo.toLowerCase(),
  });
  if (error) throw new Error(`seguimiento_pedido: ${error.message}`);
  return data;
});

// `crema`, el fondo de la página. Va el hex y no `var(--color-crema)` porque
// esto es metadata del documento, no CSS: el navegador lo lee del <meta> antes
// de que exista una hoja de estilos. Es una de las dos excepciones a la regla 1
// del doc (la otra son los colores del QR, que los consume una librería).
export const viewport: Viewport = { themeColor: "#f2eadb" };

export async function generateMetadata({
  params,
}: PageProps<"/[slug]/pedido/[codigo]">): Promise<Metadata> {
  const { slug, codigo } = await params;
  const pedido = await obtenerSeguimiento(slug, codigo);
  return {
    title: pedido
      ? `Pedido #${pedido.numero} · ${pedido.comercio.nombre}`
      : "Pedido no encontrado",
    // El link es la llave del pedido: que no lo indexe ningún buscador, y
    // que no viaje como "referer" al tocar un link hacia afuera (WhatsApp).
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

const TEXTO_ETAPA: Record<
  EtapaPedido,
  (esEnvio: boolean) => { titulo: string; detalle: string }
> = {
  esperando: () => ({
    titulo: "El local está revisando tu pedido",
    detalle: "Apenas lo acepte, vas a ver acá cómo avanza.",
  }),
  preparando: () => ({
    titulo: "Están preparando tu pedido",
    detalle: "Cuando esté listo, lo vas a ver acá.",
  }),
  listo: (esEnvio) =>
    esEnvio
      ? { titulo: "Tu pedido va en camino", detalle: "Ya salió para tu casa." }
      : {
          titulo: "Tu pedido está listo para retirar",
          detalle: "Ya podés pasar a buscarlo por el local.",
        },
  entregado: () => ({
    titulo: "¡Gracias por tu pedido!",
    detalle: "Que lo disfrutes.",
  }),
  cancelado: () => ({
    titulo: "Tu pedido se canceló",
    detalle: "Si tenés alguna duda, consultale al local por WhatsApp.",
  }),
};

/**
 * La pastilla de estado, con el par sólido/suave del semántico que
 * corresponde (sección 3 del doc). Densidad cliente: borde de 3px tinta,
 * radio 0.
 *
 * El color nunca comunica solo: cada etapa lleva su título escrito y su
 * icono, y los pasos de abajo dicen "(hecho)" / "(falta)" para el lector de
 * pantalla.
 *
 * `barra` y `barraVacia` nunca usan transparencia —una chapa no tiene
 * difuminados—: el paso cumplido y el que falta se distinguen con dos
 * colores planos del mismo semántico.
 */
const ESTILO_ETAPA: Record<
  EtapaPedido,
  { tarjeta: string; icono: ReactNode; barra: string; barraVacia: string }
> = {
  esperando: {
    tarjeta: "bg-aviso-suave text-aviso-texto",
    icono: <IconoReloj densidad="cliente" className="h-10 w-10" />,
    barra: "bg-aviso-texto",
    barraVacia: "bg-aviso-solido",
  },
  preparando: {
    tarjeta: "bg-atencion-suave text-atencion-texto",
    icono: <IconoOlla densidad="cliente" className="h-10 w-10" />,
    barra: "bg-atencion-texto",
    barraVacia: "bg-atencion-solido",
  },
  // La única etapa que va en sólido: es la que el cliente está esperando.
  listo: {
    tarjeta: "bg-exito-solido text-exito-texto-solido",
    icono: <IconoListo densidad="cliente" className="h-10 w-10" />,
    barra: "bg-exito-texto-solido",
    barraVacia: "bg-exito-texto",
  },
  entregado: {
    tarjeta: "bg-papel text-tinta",
    icono: <IconoBolsa densidad="cliente" className="h-10 w-10 text-exito-solido" />,
    barra: "bg-exito-solido",
    barraVacia: "bg-borde-suave",
  },
  cancelado: {
    tarjeta: "bg-error-suave text-error-texto",
    icono: <IconoCancelado densidad="cliente" className="h-10 w-10" />,
    barra: "",
    barraVacia: "",
  },
};

// Densidad cliente (sección 2 del doc): borde de 3px tinta, radio 0 y sombra
// dura en todo lo clickeable. Se repite en cada superficie de esta pantalla.
const CHAPA = "rounded-chapa border-tinta borde-cliente";
// Alto mínimo clickeable del cliente, token desde el paso 3.
const CLICKEABLE = "min-h-[var(--alto-cliente)]";

// Cuántos pasos de "Recibido → En preparación → Listo (o En camino) →
// Retirado (o Entregado)" ya se cumplieron.
const PASOS_CUMPLIDOS: Record<Exclude<EtapaPedido, "cancelado">, number> = {
  esperando: 1,
  preparando: 2,
  listo: 3,
  entregado: 4,
};

export default async function PaginaSeguimiento({
  params,
}: PageProps<"/[slug]/pedido/[codigo]">) {
  const { slug, codigo } = await params;
  const pedido = await obtenerSeguimiento(slug, codigo);

  if (!pedido) {
    return (
      <AvisoPublico titulo="No encontramos este pedido">
        {/* El link ya no sirve: si el celular lo tenía guardado, no tiene
            sentido seguir ofreciéndolo en la landing. */}
        <OlvidarPedidoGuardado slug={slug} codigo={codigo} />
        <p>
          Puede que el link esté incompleto, o que el pedido ya haya
          terminado.
        </p>
        {/* El aviso que lo envuelve (aviso-publico.tsx) lo comparten la
            landing y la pantalla de mesa, así que se repinta cuando les
            toque: por ahora solo este botón está en densidad cliente. */}
        <Link
          href={`/${slug}`}
          className={`inline-flex items-center ${CLICKEABLE} ${CHAPA} bg-esmalte px-6 py-3.5 font-bold text-esmalte-texto uppercase shadow-chapa active:bg-esmalte-oscuro`}
        >
          Ver la carta del local
        </Link>
      </AvisoPublico>
    );
  }

  const etapa = etapaDelPedido(pedido.estado, pedido.items);
  const terminado = etapaTerminada(etapa);
  const esEnvio = pedido.modalidad === "envio";
  const texto = TEXTO_ETAPA[etapa](esEnvio);
  const estilo = ESTILO_ETAPA[etapa];
  const total = totalDelPedido(pedido.items);
  const { whatsapp } = pedido.comercio;
  const hora = formatearHora(pedido.creado_en, pedido.comercio.zona_horaria);
  const pasos = esEnvio
    ? ["Recibido", "En preparación", "En camino", "Entregado"]
    : ["Recibido", "En preparación", "Listo", "Retirado"];

  return (
    <div className="min-h-dvh flex-1 bg-crema font-texto text-tinta scheme-light">
      {/* Pedido cerrado (entregado o cancelado): el cliente ya lo vio acá,
          así que la landing deja de ofrecerle "Tu pedido #N". Con el pedido
          en curso no se toca nada; si se cierra mientras mira, aparece con
          el refresco automático y lo borra en ese momento. */}
      {terminado && <OlvidarPedidoGuardado slug={slug} codigo={codigo} />}
      <main className="mx-auto max-w-lg px-4 pt-8 pb-16">
        <p className="text-base font-medium text-tinta-suave">
          {pedido.comercio.nombre}
        </p>
        {/* Anton: el número del pedido es lo que el cliente busca en la
            pantalla, y es el caso de uso del display (pocas palabras, en
            mayúsculas, bien grande). */}
        <h1 className="mt-1 font-display text-display-md uppercase">
          Pedido #{pedido.numero}
        </h1>
        <p className="mt-1 text-base text-tinta-suave">
          Hecho a las {hora}, a nombre de {pedido.cliente_nombre}
        </p>

        <section
          aria-live="polite"
          className={`mt-6 p-6 ${CHAPA} ${estilo.tarjeta}`}
        >
          {estilo.icono}
          {/* Archivo 800 y no Anton: estos títulos llegan a seis palabras
              ("El local está revisando tu pedido") y el display tiene tope
              de cuatro. */}
          <h2 className="mt-3 text-xl leading-tight font-extrabold text-balance">
            {texto.titulo}
          </h2>
          {/* Sin `opacity-90`: la transparencia decorativa no entra en el
              sistema, y acá además apagaba un texto que ya está sobre un
              fondo de color. */}
          <p className="mt-1 text-base font-medium text-pretty">
            {texto.detalle}
          </p>

          {etapa !== "cancelado" && (
            <ol className="mt-6 grid grid-cols-4 gap-2">
              {pasos.map((paso, indice) => {
                const cumplido = indice < PASOS_CUMPLIDOS[etapa];
                return (
                  <li key={paso} className="min-w-0">
                    {/* `rounded-chapa`: radio 0, como el resto de la
                        densidad cliente. Eran píldoras redondeadas. */}
                    <span
                      aria-hidden="true"
                      className={`block h-1.5 rounded-chapa ${
                        cumplido ? estilo.barra : estilo.barraVacia
                      }`}
                    />
                    <span
                      className={`mt-2 block text-micro leading-tight uppercase sm:text-xs ${
                        cumplido ? "font-extrabold" : "font-medium"
                      }`}
                    >
                      {paso}
                      <span className="sr-only">
                        {cumplido ? " (hecho)" : " (falta)"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          <ActualizarSeguimiento activo={!terminado} />
        </section>

        {whatsapp && etapa === "cancelado" && (
          <a
            href={enlaceWhatsApp(whatsapp, mensajeConsultaPedido(pedido))}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-6 flex w-full items-center justify-center gap-3 ${CLICKEABLE} ${CHAPA} bg-exito-solido px-6 py-5 text-lg font-bold text-exito-texto-solido uppercase shadow-chapa active:bg-exito-texto`}
          >
            <IconoChat densidad="cliente" className="h-6 w-6 shrink-0" />
            Consultar por WhatsApp
          </a>
        )}

        <section className={`mt-6 bg-papel ${CHAPA}`}>
          <h2 className="px-5 pt-5 text-lg font-extrabold uppercase">
            Tu pedido
          </h2>
          <ul className="mt-2 divide-y divide-borde-suave px-5">
            {pedido.items.map((item, indice) => (
              <li
                key={`${item.nombre}-${indice}`}
                className="flex items-start justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-base font-bold">
                    {item.cantidad} × {item.nombre}
                  </p>
                  {item.categoria_nombre && (
                    <p className="text-sm text-tinta-suave">
                      {item.categoria_nombre}
                    </p>
                  )}
                  {item.adicionales.length > 0 && (
                    <p className="mt-0.5 text-sm text-tinta-suave">
                      Con:{" "}
                      {item.adicionales
                        .map((adicional) => adicional.nombre)
                        .join(", ")}
                    </p>
                  )}
                  {item.nota && (
                    <p className="mt-0.5 text-sm text-tinta-suave italic">
                      “{item.nota}”
                    </p>
                  )}
                </div>
                {/* Anton: los precios son uno de los usos del display. A
                    17px, que es el mínimo que admite. */}
                <p className="shrink-0 font-display text-lg tabular-nums">
                  {formatearPrecio(
                    subtotalLinea(
                      item.precio_unitario,
                      item.adicionales.map((adicional) => adicional.precio_extra),
                      item.cantidad,
                    ),
                  )}
                </p>
              </li>
            ))}
          </ul>

          <div className="mx-5 border-t-2 border-tinta py-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-lg font-extrabold uppercase">Total</span>
              <span className="font-display text-display-sm tabular-nums">
                {formatearPrecio(total)}
              </span>
            </div>
            {esEnvio && (
              <p className="mt-1 text-sm text-tinta-suave">
                Más el envío, que arreglás con el local.
              </p>
            )}
            <p className="mt-1 text-xs text-tinta-suave">
              Documento no válido como factura.
            </p>
          </div>

          {/* Franja de crema al pie de la tarjeta, separada con borde de
              tinta: el radio es 0, así que ya no hace falta redondearla. */}
          <dl className="space-y-3 border-t-2 border-tinta bg-crema px-5 py-4 text-base">
            <div>
              <dt className="text-micro font-bold text-tinta-suave uppercase">
                Entrega
              </dt>
              <dd className="font-medium">
                {esEnvio
                  ? `Envío a ${pedido.direccion ?? ""}`
                  : "Lo pasás a buscar por el local"}
              </dd>
            </div>
            {pedido.nota && (
              <div>
                <dt className="text-micro font-bold text-tinta-suave uppercase">
                  Aclaración
                </dt>
                <dd className="font-medium">{pedido.nota}</dd>
              </div>
            )}
          </dl>
        </section>

        <div className="mt-8 flex flex-col items-center gap-3">
          {whatsapp && etapa !== "cancelado" && (
            <a
              href={enlaceWhatsApp(whatsapp, mensajeConsultaPedido(pedido))}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 ${CLICKEABLE} ${CHAPA} bg-papel px-5 py-3 font-bold uppercase shadow-chapa-sm active:bg-crema`}
            >
              <IconoChat densidad="cliente" className="h-5 w-5" />
              Escribirle al local
            </a>
          )}
          {/* Variante `texto` del botón: sin fondo, sin borde y sin sombra. */}
          <Link
            href={`/${slug}`}
            className={`flex items-center ${CLICKEABLE} rounded-chapa px-5 py-3 font-bold text-tinta-suave uppercase active:bg-papel`}
          >
            {terminado ? "Hacer otro pedido" : "Ver la carta del local"}
          </Link>
        </div>
      </main>
    </div>
  );
}
