"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Hoja } from "@/components/hoja";
import { IconoReloj } from "@/components/iconos";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { formatearPrecio } from "@/lib/landing/precios";

import {
  almacenBorradorQr,
  useAlmacen,
  type LineaBorrador,
} from "../almacen-local";
import { ArmazonCarta, CartelNoTomaPedidos } from "../carta/armazon";
import { BarraPedido, HojaProducto, LineaDelPedido } from "../carta/piezas";
import type { CategoriaCarta, LineaVista } from "../carta/tipos";
import { useCarrito, type Carrito } from "../carta/usar-carrito";
import {
  PARAM_PRODUCTO,
  PARAM_QR,
  PARAM_VER,
  paramsSinVistas,
  useVistas,
} from "../carta/vistas";
import { VigilarEstadoLocal } from "../vigilar-estado-local";
import { useEstadoBorrador } from "./usar-estado-borrador";
import { crearBorradorMesa, type ResultadoBorradorQr } from "./actions";
import { PantallaQr } from "./pantalla-qr";
import { useRestante } from "./vencimiento";

/**
 * Pedido desde la mesa con el QR impreso (/{slug}/mesa).
 *
 * La carta, el carrito y la navegación son exactamente los de la landing
 * de take away (ver ../carta/): el cliente es el mismo y no tiene por qué
 * aprender dos pantallas. Lo que cambia es todo lo de alrededor del
 * pedido:
 *
 * - **No se le pide nada.** Ni nombre, ni teléfono, ni cómo lo recibe:
 *   está sentado en una mesa y el mozo lo tiene adelante. Armar el pedido
 *   es lo único que tiene que hacer.
 * - **Confirmar no crea un pedido**, crea un borrador que vale 30 minutos
 *   y no vale nada hasta que un mozo lo escanea. Por eso alcanza un solo
 *   paso de confirmación (la hoja del pedido ya es la revisión) en vez de
 *   los dos de la landing: acá nada es irreversible todavía.
 * - **Lo que sigue es el QR**, que el cliente le muestra al mozo.
 */
export function CartaMesa({
  slug,
  comercio,
  categorias,
  tomandoPedidos,
  leidaEn,
}: {
  slug: string;
  comercio: { nombre: string };
  categorias: CategoriaCarta[];
  // Con la caja del local cerrada: se ve la carta (para los precios), pero
  // no se puede pedir. crear_borrador_qr lo rechaza igual. Se mantiene al
  // día solo, sin recargar (VigilarEstadoLocal).
  tomandoPedidos: boolean;
  // Cuándo se leyó esta carta de la base (reloj del servidor): para no
  // pisarla con un estado del local más viejo (VigilarEstadoLocal).
  leidaEn: number;
}) {
  const searchParams = useSearchParams();
  const carrito = useCarrito({ slug, categorias, tomandoPedidos });
  const { abrirVista, reemplazarVista, volverUnPaso, volverALaCarta } =
    useVistas();

  const almacenDelBorrador = useMemo(() => almacenBorradorQr(slug), [slug]);
  const borrador = useAlmacen(almacenDelBorrador);

  // --- Vistas ----------------------------------------------------------

  // Sin tomar pedidos no se abre ninguna hoja de pedir (aunque la URL las
  // traiga): solo el QR, para quien vuelve a buscarlo.
  const productoAbiertoId = tomandoPedidos
    ? searchParams.get(PARAM_PRODUCTO)
    : null;
  const productoAbierto = productoAbiertoId
    ? (carrito.productosPorId.get(productoAbiertoId) ?? null)
    : null;
  const pedidoAbierto =
    tomandoPedidos && !productoAbierto && searchParams.get(PARAM_VER) === "pedido";
  // Si no hay borrador guardado, el parámetro se ignora y se ve la carta:
  // pasa con el celular de otra persona o con el almacenamiento borrado, y
  // no hay nada que mostrar.
  const qrAbierto =
    !productoAbierto &&
    !pedidoAbierto &&
    searchParams.get(PARAM_QR) === "1" &&
    borrador !== null;
  const hojaAbierta = productoAbierto !== null || pedidoAbierto || qrAbierto;

  const cerrarVistaActual = useCallback(() => {
    volverUnPaso(paramsSinVistas());
  }, [volverUnPaso]);

  // Mismo caso que la landing: acá había un bloqueo de scroll y un Escape
  // propios, duplicados con los de `Hoja`, y el duplicado era el que dejaba
  // la carta trabada. Cada hoja recibe en `onCerrar` lo que hacía este
  // efecto — `cerrarVistaActual` en la del producto y la del pedido,
  // `volverALaCarta` en la del QR.

  // --- El código ya armado ---------------------------------------------

  // Un solo reloj para las dos pantallas que lo miran: el aviso de arriba
  // de la carta y la pantalla del QR. Al llegar a cero el borrador **no**
  // se borra: la pantalla del QR lo necesita para poder decir "tu código
  // venció" y devolverle el pedido al carrito, que quedó vacío al
  // confirmar. Lo borra el cliente al armarlo de nuevo, o la gracia de
  // ../almacen-local.ts si nunca vuelve.
  const restante = useRestante(borrador?.venceEn ?? null);

  // Lo que dice el servidor del código, mientras la pantalla del QR está a
  // la vista: es lo único que puede enterarse de que el mozo lo escaneó.
  // Solo consulta con esa pantalla abierta — con la carta a la vista el
  // cliente todavía no está esperando nada, y la consulta sería de más.
  const consultado = useEstadoBorrador(
    qrAbierto && borrador ? borrador.codigo : null,
  );
  const usado = consultado?.estado === "usado";

  // `usado` gana sobre el reloj: un código que el mozo escaneó ya no vence,
  // y el aviso de arriba de la carta no puede decir lo contrario que la
  // pantalla del QR.
  const vencido = !usado && borrador !== null && restante <= 0;

  function alArmarBorrador(
    resultado: Extract<ResultadoBorradorQr, { ok: true }>,
    lineas: LineaBorrador[],
    total: number,
  ) {
    almacenDelBorrador.guardar({
      codigo: resultado.codigo,
      link: resultado.link,
      venceEn: resultado.venceEn,
      lineas,
      total,
    });
    // El carrito se vacía: lo que el cliente pidió ya quedó fijo en el
    // borrador, y dejarlo lleno haría que la carta y el QR muestren cosas
    // distintas. La foto de las líneas queda guardada con el código, así
    // que la pantalla del QR sigue mostrando lo que el QR contiene.
    carrito.vaciar();
    // La hoja del pedido pasa a ser la pantalla del QR: misma entrada del
    // historial y misma profundidad, así "Volver a la carta" sabe cuánto
    // retroceder.
    reemplazarVista(PARAM_QR, "1");
  }

  function empezarDeNuevo() {
    if (!borrador) return;
    const noReponibles = carrito.reponer(borrador.lineas);
    almacenDelBorrador.guardar(null);
    volverALaCarta();
    carrito.mostrarAviso(
      noReponibles > 0
        ? "Te devolvimos tu pedido, menos lo que ya no está"
        : "Te devolvimos tu pedido: confirmalo de nuevo",
    );
  }

  return (
    <>
      <ArmazonCarta
        titulo={comercio.nombre}
        subtitulo={
          tomandoPedidos
            ? "Armá tu pedido acá y después mostrale el código al mozo."
            : "Mirá la carta y los precios."
        }
        encabezado={
          <>
            {!tomandoPedidos && (
              <div role="status" className="mt-5">
                <CajaDeEstado
                  tono="aviso"
                  densidad="cliente"
                  titulo="Ahora no estamos tomando pedidos"
                >
                  Podés mirar la carta igual; para pedir, llamá al mozo.
                </CajaDeEstado>
              </div>
            )}
            {/* El código guardado. La superficie es neutra y el estado va
                en la pastilla: vencido en gris, vigente en ámbar. */}
            {borrador && (
              <Tarjeta
                densidad="cliente"
                as="button"
                type="button"
                onClick={() => abrirVista(PARAM_QR, "1")}
                className="mt-5 flex items-center gap-3"
              >
                <IconoReloj densidad="cliente" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-tinta">
                    {vencido
                      ? "Tu código venció"
                      : `Tu código: ${borrador.codigo}`}
                  </span>
                  <span className="block text-sm text-tinta-suave">
                    {vencido
                      ? "Tocá para armar el pedido de nuevo"
                      : "Tocá para mostrárselo al mozo"}
                  </span>
                </span>
                <Pastilla
                  tono={vencido ? "neutro" : "aviso"}
                  densidad="cliente"
                  className="shrink-0"
                >
                  {vencido ? "Vencido" : "Vigente"}
                </Pastilla>
              </Tarjeta>
              )}
          </>
        }
        carrito={carrito}
        tomandoPedidos={tomandoPedidos}
        hojaAbierta={hojaAbierta}
        pieCarta={
          <>
            <p>Para pedir no hace falta instalar nada ni dar tus datos.</p>
            <p>No se paga online: el pago lo arreglás con el local.</p>
          </>
        }
        barraInferior={
          tomandoPedidos ? (
            <BarraPedido
              unidades={carrito.unidades}
              total={carrito.total}
              hayNoDisponibles={carrito.lineasNoDisponibles > 0}
              textoVacio="Tu pedido"
              textoAbrir="Ver mi pedido"
              onAbrir={() => abrirVista(PARAM_VER, "pedido")}
            />
          ) : (
            <CartelNoTomaPedidos texto="Ahora no se están tomando pedidos" />
          )
        }
        onElegirProducto={(productoId) => abrirVista(PARAM_PRODUCTO, productoId)}
      />

      {productoAbierto && (
        <HojaProducto
          key={productoAbierto.id}
          producto={productoAbierto}
          onAgregar={(cantidad, nota, adicionales) => {
            carrito.agregar(productoAbierto, cantidad, nota, adicionales);
            cerrarVistaActual();
          }}
          onCerrar={cerrarVistaActual}
        />
      )}

      {pedidoAbierto && (
        <HojaPedidoMesa
          slug={slug}
          carrito={carrito}
          onArmado={alArmarBorrador}
          onCerrar={cerrarVistaActual}
        />
      )}

      <VigilarEstadoLocal
        slug={slug}
        tomandoPedidos={tomandoPedidos}
        leidaEn={leidaEn}
        pausado={hojaAbierta}
        onSinStock={carrito.alSaberStock}
      />

      {qrAbierto && borrador && (
        <PantallaQr
          nombreComercio={comercio.nombre}
          borrador={borrador}
          restante={restante}
          consultado={consultado}
          onVolverALaCarta={volverALaCarta}
          onEmpezarDeNuevo={empezarDeNuevo}
        />
      )}
    </>
  );
}

/** La foto de una línea que se guarda con el código (ver ../almacen-local.ts). */
function aLineaBorrador(linea: LineaVista): LineaBorrador {
  return {
    nombre: linea.nombre,
    categoriaNombre: linea.categoriaNombre,
    cantidad: linea.cantidad,
    nota: linea.nota,
    adicionales: linea.adicionales.map((adicional) => adicional.nombre),
    subtotal: linea.subtotal ?? 0,
    productoId: linea.productoId,
    adicionalesIds: linea.adicionales.map((adicional) => adicional.id),
  };
}

/**
 * El pedido antes de pedirle el código a la base. Es la revisión y la
 * confirmación en una sola pantalla: no hay datos que completar ni nada
 * irreversible del otro lado del botón (el borrador vence solo y no es un
 * pedido), así que un segundo modal de confirmación sería un paso de más.
 */
function HojaPedidoMesa({
  slug,
  carrito,
  onArmado,
  onCerrar,
}: {
  slug: string;
  carrito: Carrito;
  onArmado: (
    resultado: Extract<ResultadoBorradorQr, { ok: true }>,
    lineas: LineaBorrador[],
    total: number,
  ) => void;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const { lineas, total, lineasNoDisponibles } = carrito;
  const bloqueado = lineas.length === 0 || lineasNoDisponibles > 0;

  function confirmar() {
    if (pendiente || bloqueado) return;
    setError(null);

    // La foto se arma con las líneas de ahora, antes de la llamada: es lo
    // que el cliente está viendo y lo que se le va a mostrar junto al QR.
    const foto = lineas.map(aLineaBorrador);
    const totalAhora = total;

    iniciarTransicion(async () => {
      const resultado = await crearBorradorMesa(
        slug,
        lineas.map((linea) => ({
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          nota: linea.nota,
          adicionales: linea.adicionales.map((adicional) => adicional.id),
        })),
      );

      if (resultado.ok) {
        onArmado(resultado, foto, totalAhora);
        return;
      }

      setError(resultado.error);
      // El local dejó de tomar pedidos desde la mesa: la página entera
      // pasa a ser el aviso que corresponda.
      if (resultado.recargarPagina) {
        router.refresh();
        return;
      }
      // Algo se quedó sin stock: se marca en rojo en esta misma hoja, que
      // es donde el cliente lo puede sacar.
      if (resultado.noDisponibles) {
        carrito.marcarNoDisponibles(resultado.noDisponibles);
      }
    });
  }

  return (
    <Hoja
      densidad="cliente"
      titulo="Tu pedido"
      onCerrar={onCerrar}
      etiquetaCerrar="Seguir eligiendo"
      pie={
        <div className="space-y-3">
          {error && (
            <CajaDeEstado tono="error" densidad="cliente">
              {error}
            </CajaDeEstado>
          )}
          {lineasNoDisponibles > 0 ? (
            <Boton
              densidad="cliente"
              variante="peligro"
              ancho="lleno"
              type="button"
              onClick={confirmar}
              disabled
            >
              Sacá lo que ya no está disponible
            </Boton>
          ) : (
            <Boton
              densidad="cliente"
              ancho="lleno"
              type="button"
              onClick={confirmar}
              disabled={bloqueado}
              cargando={pendiente}
            >
              {pendiente
                ? "Armando tu código…"
                : `Pedir esto — ${formatearPrecio(total)}`}
            </Boton>
          )}
        </div>
      }
    >
      {lineas.length === 0 ? (
        <CajaDeEstado
          tono="vacio"
          densidad="cliente"
          accion={
            <Boton
              densidad="cliente"
              variante="secundario"
              type="button"
              onClick={onCerrar}
            >
              Ver la carta
            </Boton>
          }
        >
          Todavía no agregaste nada.
        </CajaDeEstado>
      ) : (
        <>
          <p className="text-base text-pretty text-tinta-suave">
            Cuando lo confirmes te vamos a dar un código para mostrarle al
            mozo. Tu pedido entra a la cocina cuando él lo escanea.
          </p>

          <Tarjeta densidad="cliente" relleno="sin" className="mt-4">
            <ul className="divide-y divide-tinta">
              {lineas.map((linea) => (
                <LineaDelPedido
                  key={linea.clave}
                  linea={linea}
                  onCambiarCantidad={(delta) =>
                    carrito.cambiarCantidad(linea.clave, delta)
                  }
                  onQuitar={() => carrito.quitar(linea.clave)}
                />
              ))}
            </ul>
          </Tarjeta>

          {/* "TOTAL" en mayúsculas: es una etiqueta corta, que es
              exactamente para lo que el cliente las usa. */}
          <div className="mt-5 flex items-baseline justify-between gap-4 px-1">
            <span className="text-base font-bold uppercase">Total</span>
            <span className="font-display text-display-md tabular-nums">
              {formatearPrecio(total)}
            </span>
          </div>
          <p className="mt-2 px-1 text-sm text-tinta-suave">
            No se paga online: el pago lo arreglás con el local.
          </p>
          <p className="mt-1 px-1 text-xs text-tinta-suave">
            Documento no válido como factura.
          </p>
        </>
      )}
    </Hoja>
  );
}
