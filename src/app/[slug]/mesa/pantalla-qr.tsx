"use client";

import { QRCodeSVG } from "qrcode.react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Hoja } from "@/components/hoja";
import { IconoReloj, IconoTilde } from "@/components/iconos";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { formatearPrecio } from "@/lib/landing/precios";
import type { BorradorConsultado } from "@/lib/qr-mesa/estado";

import type { BorradorQr } from "../almacen-local";
import { textoRestante, UMBRAL_APURO_MS } from "./vencimiento";

/**
 * El código que el cliente le muestra al mozo, después de confirmar su
 * pedido desde la mesa.
 *
 * El QR es lo único importante de la pantalla, así que va primero y lo más
 * grande que entre: se escanea desde el celular de otra persona, muchas
 * veces con poca luz, a contraluz o con la pantalla llena de reflejos. Por
 * eso además:
 *
 * - **SVG y no canvas**: se dibuja nítido a cualquier tamaño y en cualquier
 *   densidad de pantalla. Un canvas de tamaño fijo estirado por CSS se ve
 *   borroso, y un QR borroso es un QR que no lee.
 * - **Negro puro sobre blanco puro**, con su margen blanco alrededor (el
 *   "quiet zone" que el estándar necesita para encontrar el código). Es el
 *   único lugar del producto donde el blanco no es `papel` y el negro no es
 *   `tinta`: no son decisiones de diseño, son el requisito de contraste de
 *   un lector de códigos. Nada de grises ni de colores de marca acá.
 * - **Corrección de errores "M"** (recupera hasta un 15%): el dato es corto
 *   —un link de unos 40 caracteres—, así que el código entra chico y cada
 *   módulo queda grande; subir a "Q" o "H" agregaría módulos y los haría
 *   más chicos para el mismo tamaño en pantalla, que es justo lo que no
 *   conviene cuando hay reflejos.
 * - Debajo, el código en la monoespaciada del sistema: si la cámara no lo
 *   lee, el mozo lo puede tipear, y ahí los ocho caracteres se leen uno por
 *   uno.
 *
 * **Tres estados, y el cliente ve los tres.**
 *
 * - *Vigente*: el código grande, para mostrárselo al mozo.
 * - *Usado*: el mozo ya lo escaneó y la ronda entró a la cocina. Es el que
 *   cierra el circuito, y el que faltaba: hasta el paso en que se agregó,
 *   la pantalla seguía diciendo "vigente" después de que el mozo cargara el
 *   pedido, y el cliente se quedaba mirando el celular sin saber si lo
 *   habían tomado. Dice en qué mesa entró y con qué número de ronda.
 * - *Vencido*: pasó el tiempo sin que nadie lo escaneara. El resumen de
 *   abajo sigue a la vista para que el cliente sepa qué tenía que pedir, y
 *   el botón ofrece armarlo de nuevo.
 *
 * El estado **usado** lo decide el servidor (`estado_borrador_qr`, que
 * consulta `useEstadoBorrador` cada cinco segundos); *vigente* y *vencido*
 * los decide el reloj del cliente, que ya venía andando y corre cada
 * segundo. Son dos fuentes a propósito: el servidor es el único que puede
 * saber que el mozo escaneó, y el reloj local es el único que puede bajar
 * el contador sin pedir nada. No se pisan — `usado` gana sobre los otros
 * dos, porque un código escaneado ya no vence.
 */
export function PantallaQr({
  nombreComercio,
  borrador,
  restante,
  consultado,
  onVolverALaCarta,
  onEmpezarDeNuevo,
}: {
  nombreComercio: string;
  borrador: BorradorQr;
  // Cuánto falta para que venza, en milisegundos. Lo cuenta el contenedor,
  // con un solo temporizador, para que este número y el aviso de arriba de
  // la carta no se puedan contradecir (ver ./vencimiento.ts).
  restante: number;
  /** Lo último que dijo el servidor, o null si todavía no contestó. */
  consultado: BorradorConsultado | null;
  onVolverALaCarta: () => void;
  onEmpezarDeNuevo: () => void;
}) {
  const usado = consultado?.estado === "usado";
  // `usado` gana: un código que el mozo escaneó ya no vence.
  const vencido = !usado && restante <= 0;
  const apurado = !usado && !vencido && restante <= UMBRAL_APURO_MS;

  return (
    <Hoja
      densidad="cliente"
      titulo={
        usado
          ? "¡Listo, tu pedido entró!"
          : vencido
            ? "Tu código venció"
            : "Mostrale esto al mozo"
      }
      onCerrar={onVolverALaCarta}
      etiquetaCerrar="Volver a la carta"
      pie={
        vencido ? (
          <div className="space-y-2">
            <Boton
              densidad="cliente"
              ancho="lleno"
              type="button"
              onClick={onEmpezarDeNuevo}
            >
              Armar el pedido de nuevo
            </Boton>
            <Boton
              densidad="cliente"
              variante="texto"
              ancho="lleno"
              type="button"
              onClick={onVolverALaCarta}
            >
              Volver a la carta
            </Boton>
          </div>
        ) : (
          <Boton
            densidad="cliente"
            variante="secundario"
            ancho="lleno"
            type="button"
            onClick={onVolverALaCarta}
          >
            Volver a la carta
          </Boton>
        )
      }
    >
      <p className="text-sm font-bold tracking-wide text-tinta-suave uppercase">
        {nombreComercio}
      </p>

      {usado ? (
        <>
          {/* Lo primero y lo más grande: el cliente estaba esperando
              justamente esto. Verde sólido, con el tilde — es el único
              sólido de la pantalla. */}
          <div role="status" className="mt-3">
            <CajaDeEstado
              tono="exito"
              densidad="cliente"
              titulo={
                consultado?.mesaNombre
                  ? `Tu pedido entró en ${consultado.mesaNombre}`
                  : "Tu pedido entró a la cocina"
              }
              icono={<IconoTilde densidad="cliente" />}
            >
              El mozo escaneó tu código y lo cargó. Ya lo están preparando.
            </CajaDeEstado>
          </div>

          {consultado?.pedidoNumero !== null &&
            consultado?.pedidoNumero !== undefined && (
              <p className="mt-4 flex items-center gap-2 text-base text-tinta-suave">
                Es la
                <Pastilla tono="neutro" densidad="cliente">
                  Ronda #{consultado.pedidoNumero}
                </Pastilla>
                de tu mesa.
              </p>
            )}

          <p className="mt-4 text-base text-pretty text-tinta-suave">
            Ya no hace falta que le muestres nada: el código se usó y no
            sirve para pedir otra vez. Si querés algo más, pedíselo al mozo.
          </p>
        </>
      ) : vencido ? (
        <p className="mt-3 text-base text-pretty text-tinta-suave">
          Pasaron más de 30 minutos y nadie lo escaneó, así que ya no vale.
          Abajo está lo que habías pedido: armalo de nuevo y te damos un
          código nuevo.
        </p>
      ) : (
        <>
          <p className="mt-3 text-base font-medium text-pretty text-tinta">
            Tu pedido todavía no entró a la cocina: entra cuando el mozo
            escanee este código.
          </p>

          {/* La tarjeta blanca es parte del código: le da el margen claro
              que el lector necesita alrededor. `bg-white` y no `bg-papel`
              por lo mismo que el QR va en negro puro. */}
          <div className="mt-6 rounded-chapa borde-cliente border-tinta bg-white p-5">
            <QRCodeSVG
              value={borrador.link}
              title="Código de tu pedido, para que lo escanee el mozo"
              size={512}
              level="M"
              marginSize={2}
              bgColor="#ffffff"
              fgColor="#000000"
              className="h-auto w-full"
            />
            <p className="mt-4 text-center text-sm text-tinta-suave">
              Si la cámara no lo lee, decile este código:
            </p>
            <p className="mt-1 text-center font-codigo text-display-sm tracking-widest text-tinta">
              {borrador.codigo}
            </p>
          </div>

          <div role="status" className="mt-4">
            <CajaDeEstado
              tono={apurado ? "aviso" : "atencion"}
              densidad="cliente"
              icono={<IconoReloj densidad="cliente" />}
            >
              {textoRestante(restante)}
            </CajaDeEstado>
          </div>

          <p className="mt-4 text-base text-pretty text-tinta-suave">
            Si tarda en leerlo, subí el brillo de tu pantalla. Podés cerrar
            esta pantalla y volver: el código te queda guardado mientras siga
            valiendo.
          </p>
        </>
      )}

      <section aria-labelledby="titulo-resumen-qr" className="mt-8">
        <h2
          id="titulo-resumen-qr"
          className="font-display text-display-sm uppercase"
        >
          {usado ? "Lo que entró" : "Lo que pediste"}
        </h2>
        <Tarjeta densidad="cliente" relleno="sin" className="mt-3">
          <ul>
            {borrador.lineas.map((linea, indice) => (
              <li
                // No hay id de línea en la foto guardada, y el orden no
                // cambia nunca: el índice alcanza como clave.
                key={indice}
                className={`flex items-start justify-between gap-4 px-4 py-3 ${
                  indice > 0 ? "borde-t-cliente border-tinta" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="text-base font-medium">
                    {linea.cantidad} × {linea.nombre}
                  </p>
                  {linea.categoriaNombre && (
                    <p className="text-sm text-tinta-suave">
                      {linea.categoriaNombre}
                    </p>
                  )}
                  {linea.adicionales.length > 0 && (
                    <p className="mt-0.5 text-sm text-tinta-suave">
                      Con: {linea.adicionales.join(", ")}
                    </p>
                  )}
                  {linea.nota && (
                    <p className="mt-0.5 text-sm text-tinta-suave italic">
                      “{linea.nota}”
                    </p>
                  )}
                </div>
                <p className="shrink-0 font-display text-xl tabular-nums">
                  {formatearPrecio(linea.subtotal)}
                </p>
              </li>
            ))}
          </ul>
        </Tarjeta>

        <div className="mt-4 flex items-baseline justify-between gap-4 px-1">
          <span className="text-base font-bold uppercase">Total</span>
          <span className="font-display text-display-md tabular-nums">
            {formatearPrecio(borrador.total)}
          </span>
        </div>
        <p className="mt-2 px-1 text-sm text-tinta-suave">
          No se paga online: el pago lo arreglás con el local.
        </p>
        <p className="mt-1 px-1 text-xs text-tinta-suave">
          Documento no válido como factura.
        </p>
      </section>
    </Hoja>
  );
}
