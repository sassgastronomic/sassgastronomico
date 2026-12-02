"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Hoja } from "@/components/hoja";
import { IconoChat, IconoListo, IconoReloj } from "@/components/iconos";
import { GrupoOpciones, Opcion } from "@/components/opcion";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { formatearPrecio } from "@/lib/landing/precios";
import {
  LIMITES_PEDIDO,
  validarDireccion,
  validarModalidad,
  validarNombreCliente,
  validarNotaPedido,
} from "@/lib/landing/validacion";
import { enlaceWhatsApp } from "@/lib/landing/whatsapp";
import type { ModalidadPedido } from "@/types/database";

import { enviarPedido, type CampoPedido } from "./actions";
import {
  almacenDatosCliente,
  almacenPedidosRecientes,
  limpiarPedidosVencidos,
  olvidarPedido,
  recordarPedido,
  useAlmacen,
  VIGENCIA_PEDIDO_RECIENTE_MS,
  type DatosCliente,
} from "./almacen-local";
import { ArmazonCarta, CartelNoTomaPedidos } from "./carta/armazon";
import {
  BarraPedido,
  HojaProducto,
  LineaDelPedido,
  ResumenLineas,
} from "./carta/piezas";
import type { CategoriaCarta, LineaVista } from "./carta/tipos";
import { useCarrito } from "./carta/usar-carrito";
import {
  comportamientoScroll,
  PARAM_ENVIADO,
  PARAM_PRODUCTO,
  PARAM_VER,
  paramsSinVistas,
  useVistas,
} from "./carta/vistas";
import { PantallaEnviado } from "./pantalla-enviado";
import { VigilarEstadoLocal } from "./vigilar-estado-local";

// Lo que devuelve enviarPedido cuando sale bien (sin el `ok`).
type PedidoEnviado = {
  numero: number;
  codigo: string;
  link: string;
  mensaje: string;
};

const ORDEN_CAMPOS: CampoPedido[] = ["modalidad", "direccion", "nombre", "nota"];

function numeroDePedido(texto: string | null): number | null {
  if (!texto) return null;
  const numero = Number(texto);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

/**
 * Landing pública de take away (/{slug}): la primera pantalla del sistema
 * que ve un cliente del local. La carta, el carrito y la navegación son
 * los mismos que en el pedido por QR de mesa (/{slug}/mesa) — ver
 * ./carta/. Lo propio de acá es el final: qué datos se le piden al cliente
 * y qué pasa al confirmar.
 *
 * El contacto con el cliente es WhatsApp (no se le pide teléfono): al
 * confirmar se crea el pedido, y la pantalla que sigue tiene el botón
 * —un enlace de verdad— con el que el cliente le manda el pedido al
 * local. Ahí mismo se le muestra el link de seguimiento (que además va en
 * el mensaje), para que lo guarde.
 */
export function Landing({
  slug,
  comercio,
  categorias,
  tomandoPedidos,
  leidaEn,
}: {
  slug: string;
  comercio: { nombre: string; whatsapp: string };
  categorias: CategoriaCarta[];
  // Con la caja del local cerrada: se ve la carta (para los precios), pero
  // no se puede pedir. crear_pedido_landing lo rechaza igual. Se mantiene
  // al día solo, sin recargar (VigilarEstadoLocal).
  tomandoPedidos: boolean;
  // Cuándo se leyó esta carta de la base (reloj del servidor): para no
  // pisarla con un estado del local más viejo (VigilarEstadoLocal).
  leidaEn: number;
}) {
  const searchParams = useSearchParams();
  const carrito = useCarrito({ slug, categorias, tomandoPedidos });
  const { abrirVista, reemplazarVista, volverUnPaso, volverALaCarta } =
    useVistas();

  const almacenDeDatos = useMemo(() => almacenDatosCliente(slug), [slug]);
  const almacenDePedidos = useMemo(() => almacenPedidosRecientes(slug), [slug]);
  const datosGuardados = useAlmacen(almacenDeDatos);
  const pedidosRecientes = useAlmacen(almacenDePedidos);
  const pedidoReciente = pedidosRecientes[0] ?? null;

  // El aviso "Tu pedido #N" vive de lo guardado en el celular: la landing
  // no le pregunta al servidor cómo va (la abren muchos clientes a la vez,
  // y consultar desde cada uno sería tráfico que se multiplica sin aportar
  // nada; para mirar el estado está el seguimiento). Se va cuando el
  // cliente ve en el seguimiento que el pedido se cerró
  // (pedido/[codigo]/olvidar-pedido.tsx), o solo, cuando se cumple
  // VIGENCIA_PEDIDO_RECIENTE_MS desde que lo hizo — también con la landing
  // abierta, con un temporizador local, sin red.
  const codigoReciente = pedidoReciente?.codigo ?? null;
  const creadoReciente = pedidoReciente?.creadoEn ?? null;

  useEffect(() => {
    limpiarPedidosVencidos(slug);
  }, [slug]);

  useEffect(() => {
    if (!codigoReciente || creadoReciente === null) return;
    const codigo = codigoReciente;
    const temporizador = setTimeout(
      () => olvidarPedido(slug, codigo),
      Math.max(0, creadoReciente + VIGENCIA_PEDIDO_RECIENTE_MS - Date.now()),
    );
    return () => clearTimeout(temporizador);
  }, [slug, codigoReciente, creadoReciente]);

  // --- Vistas ----------------------------------------------------------

  // Sin tomar pedidos no se abre ninguna hoja de pedir (aunque la URL las
  // traiga): solo la pantalla de "pedido enviado", para quien vuelve.
  const productoAbiertoId = tomandoPedidos
    ? searchParams.get(PARAM_PRODUCTO)
    : null;
  const productoAbierto = productoAbiertoId
    ? (carrito.productosPorId.get(productoAbiertoId) ?? null)
    : null;
  const ver = searchParams.get(PARAM_VER);
  const pedidoAbierto =
    tomandoPedidos &&
    !productoAbierto &&
    (ver === "pedido" || ver === "confirmar");
  const confirmando = pedidoAbierto && ver === "confirmar";
  const numeroEnviado = numeroDePedido(searchParams.get(PARAM_ENVIADO));
  const enviadoAbierto =
    !productoAbierto && !pedidoAbierto && numeroEnviado !== null;
  const hojaAbierta = productoAbierto !== null || pedidoAbierto || enviadoAbierto;

  const cerrarVistaActual = useCallback(() => {
    const destino = paramsSinVistas();
    // De la confirmación se vuelve a la hoja del pedido, no a la carta.
    if (new URLSearchParams(window.location.search).get(PARAM_VER) === "confirmar") {
      destino.set(PARAM_VER, "pedido");
    }
    volverUnPaso(destino);
  }, [volverUnPaso]);

  // Con una vista abierta: la página de atrás no se desplaza, y Escape
  // (teclado, en compu) la cierra.
  useEffect(() => {
    if (!hojaAbierta) return;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function alApretarTecla(evento: KeyboardEvent) {
      if (evento.key !== "Escape") return;
      if (enviadoAbierto) volverALaCarta();
      else cerrarVistaActual();
    }
    window.addEventListener("keydown", alApretarTecla);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener("keydown", alApretarTecla);
    };
  }, [hojaAbierta, enviadoAbierto, cerrarVistaActual, volverALaCarta]);

  // --- Pedido enviado -----------------------------------------------

  function alEnviarPedido(resultado: PedidoEnviado, datos: DatosCliente) {
    recordarPedido(slug, {
      numero: resultado.numero,
      codigo: resultado.codigo,
      link: resultado.link,
      mensaje: resultado.mensaje,
      creadoEn: Date.now(),
    });
    almacenDeDatos.guardar(datos);
    carrito.vaciar();
    // La confirmación pasa a ser la pantalla de "pedido enviado": misma
    // entrada del historial y misma profundidad, así "Volver a la carta"
    // sabe cuánto retroceder.
    reemplazarVista(PARAM_ENVIADO, String(resultado.numero));
    // Y ahí termina lo que hace el código: el mensaje al local lo manda el
    // cliente tocando el botón de esa pantalla, que es un enlace de
    // verdad (ver pantalla-enviado.tsx). No se abre WhatsApp por código:
    // es lo que hacía que iOS preguntara antes de abrirlo.
  }

  return (
    <>
      <ArmazonCarta
        titulo={comercio.nombre}
        subtitulo={
          tomandoPedidos
            ? "Elegí lo que quieras y hacé tu pedido para retirar o con envío."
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
                  Podés mirar la carta igual; volvé a pasar más tarde para
                  pedir.
                </CajaDeEstado>
              </div>
            )}
            {pedidoReciente && (
              <AvisoPedidoReciente
                href={`/${slug}/pedido/${pedidoReciente.codigo}`}
                numero={pedidoReciente.numero}
              />
            )}
          </>
        }
        carrito={carrito}
        tomandoPedidos={tomandoPedidos}
        hojaAbierta={hojaAbierta}
        pieCarta={
          <>
            <Boton
              href={enlaceWhatsApp(
                comercio.whatsapp,
                "¡Hola! Tengo una consulta.",
              )}
              densidad="cliente"
              variante="secundario"
              target="_blank"
              rel="noopener noreferrer"
              icono={<IconoChat densidad="cliente" />}
            >
              ¿Dudas? Escribile al local
            </Boton>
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
        <HojaPedido
          slug={slug}
          lineas={carrito.lineas}
          total={carrito.total}
          lineasNoDisponibles={carrito.lineasNoDisponibles}
          datosIniciales={datosGuardados}
          confirmando={confirmando}
          onAbrirConfirmacion={() => abrirVista(PARAM_VER, "confirmar")}
          onCerrarConfirmacion={cerrarVistaActual}
          onProductosNoDisponibles={carrito.marcarNoDisponibles}
          onCambiarCantidad={carrito.cambiarCantidad}
          onQuitar={carrito.quitar}
          onEnviado={alEnviarPedido}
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

      {enviadoAbierto && numeroEnviado !== null && (
        <PantallaEnviado
          slug={slug}
          comercio={comercio}
          numero={numeroEnviado}
          pedido={
            pedidosRecientes.find((pedido) => pedido.numero === numeroEnviado) ??
            null
          }
          nombreCliente={datosGuardados.nombre}
          onVolverALaCarta={volverALaCarta}
        />
      )}
    </>
  );
}

// "Tu pedido #N" arriba de la carta, mientras el celular tenga un pedido
// guardado. Siempre con el mismo texto: la landing no sabe cómo va el
// pedido (no lo consulta), así que solo lleva al seguimiento.
function AvisoPedidoReciente({
  href,
  numero,
}: {
  href: string;
  numero: number;
}) {
  return (
    // Superficie neutra y el estado en la pastilla, igual que el código
    // guardado de la carta de mesa: la `Tarjeta` clickeable de este paso.
    <Tarjeta
      densidad="cliente"
      as="a"
      href={href}
      className="mt-5 flex items-center gap-3"
    >
      <IconoReloj densidad="cliente" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-tinta">Tu pedido #{numero}</span>
        <span className="block text-sm text-tinta-suave">
          Tocá para ver cómo va
        </span>
      </span>
      <Pastilla tono="aviso" densidad="cliente" className="shrink-0">
        En curso
      </Pastilla>
    </Tarjeta>
  );
}

/**
 * El pedido antes de mandarlo: lo que lleva, cómo lo recibe y a nombre de
 * quién. Sin teléfono: el contacto es el chat de WhatsApp que se abre al
 * confirmar. "Revisar pedido" no manda nada todavía: abre la confirmación
 * (`confirmando`, que también es parte de la URL), y recién ahí se crea.
 */
function HojaPedido({
  slug,
  lineas,
  total,
  lineasNoDisponibles,
  datosIniciales,
  confirmando,
  onAbrirConfirmacion,
  onCerrarConfirmacion,
  onProductosNoDisponibles,
  onCambiarCantidad,
  onQuitar,
  onEnviado,
  onCerrar,
}: {
  slug: string;
  lineas: LineaVista[];
  total: number;
  lineasNoDisponibles: number;
  datosIniciales: DatosCliente;
  confirmando: boolean;
  onAbrirConfirmacion: () => void;
  onCerrarConfirmacion: () => void;
  onProductosNoDisponibles: (ids: string[]) => void;
  onCambiarCantidad: (clave: string, delta: number) => void;
  onQuitar: (clave: string) => void;
  onEnviado: (resultado: PedidoEnviado, datos: DatosCliente) => void;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();

  const [modalidad, setModalidad] = useState<ModalidadPedido | null>(
    datosIniciales.modalidad,
  );
  const [direccion, setDireccion] = useState(datosIniciales.direccion);
  const [nombre, setNombre] = useState(datosIniciales.nombre);
  const [nota, setNota] = useState("");
  const [errores, setErrores] = useState<Partial<Record<CampoPedido, string>>>(
    {},
  );
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  const refModalidad = useRef<HTMLInputElement>(null);
  const refDireccion = useRef<HTMLInputElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  const refNota = useRef<HTMLTextAreaElement>(null);

  // Validación en vivo: decide si la confirmación se puede mostrar (por
  // ejemplo, al recargar con ?ver=confirmar y el formulario vacío, se ve
  // la hoja). En pantalla, los errores aparecen recién al tocar "Revisar".
  const validaciones: [CampoPedido, string | null][] = [
    ["modalidad", validarModalidad(modalidad)],
    ["direccion", validarDireccion(direccion, modalidad)],
    ["nombre", validarNombreCliente(nombre)],
    ["nota", validarNotaPedido(nota)],
  ];
  const formularioValido = validaciones.every(([, error]) => error === null);
  const bloqueado = lineas.length === 0 || lineasNoDisponibles > 0;
  const mostrarConfirmacion =
    enviado || (confirmando && formularioValido && !bloqueado);

  function enfocar(campo: CampoPedido) {
    const refs: Record<
      CampoPedido,
      React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>
    > = {
      modalidad: refModalidad,
      direccion: refDireccion,
      nombre: refNombre,
      nota: refNota,
    };
    const elemento = refs[campo].current;
    elemento?.focus({ preventScroll: true });
    elemento?.scrollIntoView({ behavior: comportamientoScroll(), block: "center" });
  }

  function limpiarError(campo: CampoPedido) {
    setErrores((actuales) => {
      if (!actuales[campo]) return actuales;
      const siguientes = { ...actuales };
      delete siguientes[campo];
      return siguientes;
    });
  }

  function revisar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (bloqueado) return;

    const encontrados: Partial<Record<CampoPedido, string>> = {};
    for (const [campo, error] of validaciones) {
      if (error) encontrados[campo] = error;
    }
    setErrores(encontrados);
    setErrorEnvio(null);
    const primero = ORDEN_CAMPOS.find((campo) => encontrados[campo]);
    if (primero) {
      enfocar(primero);
      return;
    }
    // Si la URL ya dice "confirmar" (se recargó con el formulario a medio
    // llenar), la confirmación aparece sola ahora que está todo completo.
    if (!confirmando) onAbrirConfirmacion();
  }

  function confirmar() {
    if (pendiente || enviado || bloqueado || !formularioValido || !modalidad) {
      return;
    }
    setErrorEnvio(null);

    iniciarTransicion(async () => {
      const resultado = await enviarPedido(slug, {
        nombre,
        modalidad,
        direccion,
        nota,
        items: lineas.map((linea) => ({
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          nota: linea.nota,
          adicionales: linea.adicionales.map((adicional) => adicional.id),
        })),
      });

      if (resultado.ok) {
        setEnviado(true);
        onEnviado(resultado, {
          nombre: nombre.trim(),
          modalidad,
          direccion: direccion.trim(),
        });
        return;
      }

      setErrorEnvio(resultado.error);
      // El local dejó de tomar pedidos: la página entera pasa a ser el
      // aviso. (Solo acá se recarga: recargar y volver atrás a la vez se
      // pisan en el historial.)
      if (resultado.recargarPagina) {
        router.refresh();
        return;
      }
      // Lo que hay que corregir está en la hoja (algo que se quedó sin
      // stock, o un campo): se cierra la confirmación para verlo.
      if (resultado.noDisponibles) {
        onProductosNoDisponibles(resultado.noDisponibles);
        onCerrarConfirmacion();
        return;
      }
      if (resultado.campo) {
        onCerrarConfirmacion();
        setErrores({ [resultado.campo]: resultado.error });
        enfocar(resultado.campo);
      }
      // Cualquier otro error (sin conexión, por ejemplo): queda en la
      // confirmación, con el aviso, para reintentar.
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
          {errorEnvio && !mostrarConfirmacion && (
            <CajaDeEstado tono="error" densidad="cliente">
              {errorEnvio}
            </CajaDeEstado>
          )}
          {lineasNoDisponibles > 0 ? (
            <Boton
              densidad="cliente"
              variante="peligro"
              ancho="lleno"
              type="submit"
              form="formulario-pedido"
              disabled
            >
              Sacá lo que ya no está disponible
            </Boton>
          ) : (
            <Boton
              densidad="cliente"
              ancho="lleno"
              type="submit"
              form="formulario-pedido"
              disabled={bloqueado}
            >
              Revisar pedido — {formatearPrecio(total)}
            </Boton>
          )}
        </div>
      }
    >
      <form id="formulario-pedido" noValidate onSubmit={revisar}>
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
          <Tarjeta densidad="cliente" relleno="sin">
            <ul className="divide-y divide-tinta">
              {lineas.map((linea) => (
                <LineaDelPedido
                  key={linea.clave}
                  linea={linea}
                  onCambiarCantidad={(delta) =>
                    onCambiarCantidad(linea.clave, delta)
                  }
                  onQuitar={() => onQuitar(linea.clave)}
                />
              ))}
            </ul>
          </Tarjeta>
        )}

        {/* Sin mayúsculas en la etiqueta: es una pregunta. */}
        <GrupoOpciones
          densidad="cliente"
          etiqueta="¿Cómo lo recibís?"
          error={errores.modalidad}
          className="mt-8"
        >
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {/* `checked` y no `defaultChecked`: estos radios no viajan en
                ningún `<form action={...}>` — el envío lo hace `onSubmit`
                con el estado de React—, así que no hay reset que los toque.
                Es la excepción de la sección 4.6. */}
            <Opcion
              tipo="radio"
              densidad="cliente"
              ref={refModalidad}
              name="modalidad"
              value="retiro"
              checked={modalidad === "retiro"}
              detalle="Retiro en el local"
              className="borde-cliente border-tinta"
              onChange={() => {
                setModalidad("retiro");
                limpiarError("modalidad");
                limpiarError("direccion");
              }}
            >
              Lo paso a buscar
            </Opcion>
            <Opcion
              tipo="radio"
              densidad="cliente"
              name="modalidad"
              value="envio"
              checked={modalidad === "envio"}
              detalle="Envío a domicilio"
              className="borde-cliente border-tinta"
              onChange={() => {
                setModalidad("envio");
                limpiarError("modalidad");
              }}
            >
              Que me lo traigan
            </Opcion>
          </div>

          {modalidad === "envio" && (
            <div className="mt-5 space-y-3">
              <Campo
                densidad="cliente"
                ref={refDireccion}
                id="direccion-envio"
                etiqueta="¿A dónde te lo llevamos?"
                ayuda="Calle, número, y piso o depto si hace falta."
                error={errores.direccion}
                autoComplete="street-address"
                maxLength={LIMITES_PEDIDO.direccion}
                value={direccion}
                onChange={(evento) => {
                  setDireccion(evento.target.value);
                  limpiarError("direccion");
                }}
              />
              <CajaDeEstado
                tono="aviso"
                densidad="cliente"
                titulo="El envío no está incluido en el total"
              >
                Su costo lo arreglás directamente con el local.
              </CajaDeEstado>
            </div>
          )}
        </GrupoOpciones>

        <div className="mt-8">
          <Campo
            densidad="cliente"
            ref={refNombre}
            id="nombre-cliente"
            etiqueta="¿A nombre de quién?"
            ayuda="Para que el local sepa de quién es el pedido."
            error={errores.nombre}
            autoComplete="name"
            autoCapitalize="words"
            maxLength={LIMITES_PEDIDO.nombre}
            placeholder="Tu nombre"
            value={nombre}
            onChange={(evento) => {
              setNombre(evento.target.value);
              limpiarError("nombre");
            }}
          />
        </div>

        <Campo
          as="textarea"
          densidad="cliente"
          className="mt-8"
          ref={refNota}
          id="nota-pedido"
          etiqueta="¿Algo más que el local tenga que saber?"
          ayuda='Opcional. Ej: "tocar el timbre 2B", "sin cubiertos".'
          error={errores.nota}
          rows={2}
          maxLength={LIMITES_PEDIDO.nota}
          value={nota}
          onChange={(evento) => {
            setNota(evento.target.value);
            limpiarError("nota");
          }}
        />
      </form>

      {mostrarConfirmacion && (
        <ConfirmacionPedido
          lineas={lineas}
          total={total}
          modalidad={modalidad}
          direccion={direccion}
          nombre={nombre}
          nota={nota}
          pendiente={pendiente}
          enviado={enviado}
          errorEnvio={errorEnvio}
          onConfirmar={confirmar}
          onVolver={onCerrarConfirmacion}
        />
      )}
    </Hoja>
  );
}

/**
 * Último paso antes de crear el pedido: el resumen completo y el total,
 * para revisarlo con calma. Al confirmar se crea el pedido y aparece la
 * pantalla de enviado, donde el cliente toca el botón que se lo manda al
 * local por WhatsApp.
 */
function ConfirmacionPedido({
  lineas,
  total,
  modalidad,
  direccion,
  nombre,
  nota,
  pendiente,
  enviado,
  errorEnvio,
  onConfirmar,
  onVolver,
}: {
  lineas: LineaVista[];
  total: number;
  modalidad: ModalidadPedido | null;
  direccion: string;
  nombre: string;
  nota: string;
  pendiente: boolean;
  enviado: boolean;
  errorEnvio: string | null;
  onConfirmar: () => void;
  onVolver: () => void;
}) {
  const esEnvio = modalidad === "envio";

  // Es una hoja **arriba de otra hoja**: ésta se monta adentro de la del
  // pedido. Por eso `Hoja` lleva una pila desde el paso 11 — sin ella, las
  // dos escuchan Escape y una tecla cerraría la revisión y el pedido armado
  // de una. El foco arranca en la ✕, que es la opción que no hace nada
  // irreversible: es lo que antes hacía el `autoFocus` del botón de volver.
  return (
    <Hoja
      densidad="cliente"
      titulo={enviado ? "¡Listo, pedido hecho!" : "Revisá tu pedido"}
      onCerrar={onVolver}
      etiquetaCerrar="Volver y cambiar algo"
      pie={
        enviado ? undefined : (
          <div className="space-y-2">
            {errorEnvio && (
              <CajaDeEstado tono="error" densidad="cliente">
                {errorEnvio}
              </CajaDeEstado>
            )}
            <Boton
              densidad="cliente"
              ancho="lleno"
              type="button"
              onClick={onConfirmar}
              cargando={pendiente}
            >
              {pendiente ? "Confirmando tu pedido…" : "Confirmar pedido"}
            </Boton>
            <Boton
              densidad="cliente"
              variante="texto"
              ancho="lleno"
              type="button"
              onClick={onVolver}
              disabled={pendiente}
            >
              Volver y cambiar algo
            </Boton>
          </div>
        )
      }
    >
      {enviado ? (
        // Lo que se ve el instante que va de confirmar a la pantalla de
        // enviado: sin esto volvería a asomar el resumen.
        <div aria-live="polite" className="flex flex-col items-center py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-chapa borde-cliente border-tinta bg-exito-suave text-exito-texto">
            <IconoListo densidad="cliente" className="h-8 w-8" />
          </span>
          <p className="mt-4 text-base text-pretty text-tinta-suave">
            Ahora mandáselo al local por WhatsApp.
          </p>
        </div>
      ) : (
        <>
          <p className="text-base text-pretty text-tinta-suave">
            Si está todo bien, confirmalo: después se lo mandás al local por
            WhatsApp, con el pedido ya escrito.
          </p>

          <div className="mt-5">
            <ResumenLineas lineas={lineas} />
          </div>

          {/* Las etiquetas del resumen van en mayúsculas: son cortas y
              nombran un dato, que es para lo que el cliente las usa. */}
          <dl className="mt-4 space-y-3 rounded-chapa bg-crema px-4 py-4 text-base">
            <div>
              <dt className="text-sm font-bold text-tinta-suave uppercase">
                A nombre de
              </dt>
              <dd className="font-medium">{nombre.trim()}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-tinta-suave uppercase">
                Entrega
              </dt>
              <dd className="font-medium">
                {esEnvio
                  ? `Envío a ${direccion.trim()}`
                  : "Lo pasás a buscar por el local"}
              </dd>
            </div>
            {nota.trim() && (
              <div>
                <dt className="text-sm font-bold text-tinta-suave uppercase">
                  Aclaración
                </dt>
                <dd className="font-medium">{nota.trim()}</dd>
              </div>
            )}
          </dl>

          <div className="mt-5 flex items-baseline justify-between gap-4 px-1">
            <span className="text-base font-bold uppercase">Total</span>
            <span className="font-display text-display-md tabular-nums">
              {formatearPrecio(total)}
            </span>
          </div>
          {esEnvio && (
            <p className="mt-1 px-1 text-sm text-tinta-suave">
              Más el envío, que arreglás con el local.
            </p>
          )}
          <p className="mt-3 px-1 text-sm text-tinta-suave">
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

