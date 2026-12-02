"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Opcion } from "@/components/opcion";
import { Solapa } from "@/components/solapa";
import { formatearTiempoAbierta } from "@/lib/salon/tiempo";
import { estaDemorado } from "@/lib/sector/tiempo";
import { suscribirseConSesion } from "@/lib/supabase/realtime";
import type { EstadoItem, ModalidadPedido } from "@/types/database";

import { avanzarItem, avanzarPedido, retrocederItem } from "./actions";

export type ItemPedido = {
  id: string;
  nombre: string;
  categoriaNombre: string | null;
  cantidad: number;
  nota: string | null;
  estado: EstadoItem;
  adicionales: string[];
};

export type PedidoConItems = {
  id: string;
  numero: number | null;
  // Desde cuándo corre el reloj: cuando se cargó (salón) o cuando el
  // mostrador lo aceptó (pedido online) — ver page.tsx.
  inicio: string;
  mesaNombre: string | null;
  // Solo pedidos de la landing: a nombre de quién, retiro o envío, y la
  // aclaración general del pedido (las de cada ítem van en el ítem).
  online: {
    cliente: string;
    modalidad: ModalidadPedido | null;
    nota: string | null;
  } | null;
  items: ItemPedido[];
};

// Lo que queda de un pedido que ya desapareció de la lista: con esto se
// arma el aviso, porque el pedido cancelado no vuelve en el refresco.
type PedidoCancelado = {
  id: string;
  numero: number | null;
  // De quién era: el cliente de la landing, la mesa, o nada de eso.
  quien: string;
};

const ETIQUETA_ESTADO: Record<EstadoItem, string> = {
  pendiente: "Pendiente",
  en_preparacion: "En preparación",
  listo: "Listo",
  entregado: "Entregado",
};

/**
 * El estado de un ítem, con el par suave del semántico que corresponde.
 *
 * En cocina el estado va como **palabra grande en mayúsculas** y no como
 * icono: la pantalla se lee de pie, de reojo, a un metro y con las manos
 * ocupadas, y ahí la palabra gana porque no hay que interpretarla (sección
 * 2 del doc).
 */
const ESTILO_ESTADO: Record<EstadoItem, string> = {
  pendiente: "bg-crema text-tinta-suave",
  en_preparacion: "bg-aviso-suave text-aviso-texto",
  listo: "bg-exito-suave text-exito-texto",
  entregado: "bg-exito-solido text-exito-texto-solido",
};

// Densidad operativa (sección 2 del doc): borde de 2px tinta, radio 0.
const CHAPA =
  "rounded-chapa border-tinta borde-operativa";
// Separadores internos de una tarjeta: el mismo ancho, color borde-suave.
const CHAPA_SUAVE =
  "rounded-chapa border-borde-suave borde-operativa";
// Altos mínimos clickeables de la operativa, los dos como token desde el
// paso 3: 52px todo lo clickeable y 58px el primario, que es el que se toca
// con el pulgar sin mirar.
const TOCABLE = "min-h-[var(--alto-operativa)]";
const TOCABLE_PRIMARIO = "min-h-[var(--alto-primario)]";
// La sombra dura, en operativa, va **solo** en el botón primario.
const PRIMARIO = `${CHAPA} ${TOCABLE_PRIMARIO} bg-esmalte font-bold text-esmalte-texto shadow-chapa active:bg-esmalte-oscuro`;
const SECUNDARIO = `${CHAPA} ${TOCABLE} bg-papel font-bold text-tinta active:bg-crema`;

// Nunca "cambia" en el sentido de useSyncExternalStore (es una capacidad
// del navegador, no un valor que varíe en caliente) — el único motivo de
// usar este hook en vez de un simple useState es evitar leer `navigator`
// durante el render del servidor (no existe ahí) sin caer en un setState
// dentro de un efecto, que el lint del proyecto bloquea.
function suscribirseNunca(): () => void {
  return () => {};
}
function hayWakeLockEnNavegador(): boolean {
  return typeof navigator !== "undefined" && "wakeLock" in navigator;
}
function hayWakeLockEnServidor(): boolean {
  return false;
}

function filtrarPorSolapa(
  pedidos: PedidoConItems[],
  solapa: "en_cocina" | "listos",
): PedidoConItems[] {
  return pedidos
    .map((pedido) => ({
      ...pedido,
      items: pedido.items.filter((item) =>
        solapa === "en_cocina" ? item.estado !== "listo" : item.estado === "listo",
      ),
    }))
    .filter((pedido) => pedido.items.length > 0);
}

/**
 * Pantalla de sector: se lee de un metro de distancia y se toca con las
 * manos ocupadas — todo grande, alto contraste, nada de texto chico. Dos
 * mecanismos que no existían en ninguna otra pantalla del proyecto hasta
 * ahora:
 *
 * - Realtime (`pedido_items`, filtrado por sector): en vez de mezclar el
 *   payload del evento a mano, cualquier cambio dispara `router.refresh()`
 *   y trae el estado real de vuelta — así una reconexión después de un
 *   corte de wifi (el callback de estado vuelve a pasar por "SUBSCRIBED")
 *   se resuelve sola, sin depender de qué eventos se perdieron mientras
 *   tanto.
 * - Wake Lock: mantiene la pantalla encendida mientras esto está abierto,
 *   con un interruptor para apagarlo. El navegador libera el lock solo en
 *   cuanto la pestaña deja de estar visible, así que hay que volver a
 *   pedirlo cada vez que vuelve a primer plano.
 */
export function PantallaSector({
  comercioId,
  sectorId,
  pedidos,
  solapaInicial,
}: {
  comercioId: string;
  sectorId: string;
  pedidos: PedidoConItems[];
  // Para volver desde la solapa de disponibilidad (otra página) a la que
  // corresponde (?solapa=listos).
  solapaInicial: "en_cocina" | "listos";
}) {
  const router = useRouter();
  const [solapa, setSolapa] = useState<"en_cocina" | "listos">(solapaInicial);
  const [avisoNuevo, setAvisoNuevo] = useState(false);
  const [cancelados, setCancelados] = useState<PedidoCancelado[]>([]);
  const [conectado, setConectado] = useState(true);
  const [wakeLockActivo, setWakeLockActivo] = useState(true);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const wakeLockSoportado = useSyncExternalStore(
    suscribirseNunca,
    hayWakeLockEnNavegador,
    hayWakeLockEnServidor,
  );

  useEffect(() => {
    if (!wakeLockSoportado || !wakeLockActivo) {
      void wakeLockRef.current?.release();
      wakeLockRef.current = null;
      return;
    }

    let cancelado = false;

    async function pedirWakeLock() {
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (cancelado) {
          void sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
      } catch {
        // Rechazado (pestaña no visible, política del dispositivo, etc.):
        // no hay nada que mostrarle al usuario por esto — se reintenta
        // solo cuando vuelva a estar visible, más abajo.
      }
    }

    function alCambiarVisibilidad() {
      if (document.visibilityState === "visible" && !wakeLockRef.current) {
        void pedirWakeLock();
      }
    }

    void pedirWakeLock();
    document.addEventListener("visibilitychange", alCambiarVisibilidad);

    return () => {
      cancelado = true;
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      void wakeLockRef.current?.release();
      wakeLockRef.current = null;
    };
  }, [wakeLockActivo, wakeLockSoportado]);

  // Un pedido cancelado deja de cumplir el filtro de la consulta, así que
  // en el refresco que viene se va de la pantalla sin más. Hay que anotar
  // quién era ANTES de refrescar, y para eso hace falta la lista de ahora:
  // `useEffectEvent` la lee sin tener que volver a suscribirse a Realtime
  // cada vez que cambia un pedido.
  const anotarCancelado = useEffectEvent((pedidoId: string) => {
    const pedido = pedidos.find((candidato) => candidato.id === pedidoId);
    // No está en esta pantalla: no tiene ítems de este sector, o es un
    // pedido de la landing que el mostrador rechazó antes de aceptarlo.
    // Nadie lo estaba preparando, así que no hay nada que avisar.
    if (!pedido) return;
    setCancelados((actuales) =>
      actuales.some((cancelado) => cancelado.id === pedidoId)
        ? actuales
        : [
            ...actuales,
            {
              id: pedido.id,
              numero: pedido.numero,
              quien:
                pedido.online?.cliente || pedido.mesaNombre || "Para llevar",
            },
          ],
    );
  });

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let huboInsert = false;

    // Los inserts se agrupan: un pedido con varios ítems dispara varios
    // eventos casi juntos, y no tiene sentido refrescar (ni avisar "pedido
    // nuevo") una vez por cada uno.
    function programarRefresco(esInsert: boolean) {
      if (esInsert) huboInsert = true;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (huboInsert) {
          setAvisoNuevo(true);
          setTimeout(() => setAvisoNuevo(false), 4000);
        }
        huboInsert = false;
        router.refresh();
      }, 400);
    }

    // Dos tablas:
    // - `pedido_items` del sector: una ronda nueva del mozo, o un cambio de
    //   estado de un ítem (desde esta pantalla o desde otra tablet).
    // - `pedidos` del comercio: el mostrador acepta o cancela un pedido
    //   online cambiando el pedido, no sus ítems — sin esto, un pedido
    //   aceptado no aparecería hasta el próximo refresco. Un pedido aceptado
    //   cuenta como "nuevo" para el aviso, igual que una ronda del mozo, y
    //   uno cancelado deja su propio aviso (ver `anotarCancelado`).
    const desuscribirse = suscribirseConSesion((supabase) =>
      supabase
        .channel(`sector-${sectorId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "pedido_items",
            filter: `sector_id=eq.${sectorId}`,
          },
          (payload) => programarRefresco(payload.eventType === "INSERT"),
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "pedidos",
            filter: `comercio_id=eq.${comercioId}`,
          },
          (payload) => {
            const fila = payload.new;
            const estado = "estado" in fila ? fila.estado : null;
            if (estado === "cancelado" && typeof fila.id === "string") {
              anotarCancelado(fila.id);
            }
            programarRefresco(estado === "confirmado");
          },
        )
        .subscribe((estado) => {
          setConectado(estado === "SUBSCRIBED");
          if (estado === "SUBSCRIBED") {
            router.refresh();
          }
        }),
    );

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      desuscribirse();
    };
  }, [comercioId, sectorId, router]);

  async function alAvanzarItem(itemId: string) {
    await avanzarItem(itemId, sectorId);
    router.refresh();
  }

  async function alAvanzarPedido(pedidoId: string) {
    await avanzarPedido(pedidoId, sectorId);
    router.refresh();
  }

  async function alRetrocederItem(itemId: string) {
    await retrocederItem(itemId, sectorId);
    router.refresh();
  }

  const pedidosVisibles = filtrarPorSolapa(pedidos, solapa);
  // Cuál de las dos pestañas nombra al panel. Las dos ramas de abajo lo
  // llevan, porque las dos **son** el panel.
  const panelEtiquetadoPor =
    solapa === "en_cocina" ? "solapa-en-cocina" : "solapa-listos";

  return (
    <div className="space-y-4">
      {/* El más importante de los tres avisos, y el único que no se va
          solo: hay que cerrarlo. Queda pegado arriba mientras esté abierto
          para que no se pierda al bajar por la lista de pedidos — al
          cocinero le puede estar saliendo algo que ya no va. */}
      {cancelados.length > 0 && (
        <div
          role="alert"
          className={`sticky top-0 z-40 p-4 ${CHAPA} bg-error-solido text-error-texto-solido`}
        >
          {/* Anton: tres palabras, en mayúsculas. Es el único título de esta
              pantalla que pide display. */}
          <p className="font-display text-display-sm uppercase">
            {cancelados.length === 1
              ? "Pedido cancelado"
              : `${cancelados.length} pedidos cancelados`}
          </p>
          <ul className="mt-2 space-y-1">
            {cancelados.map((cancelado) => (
              <li key={cancelado.id} className="text-xl font-bold">
                #{cancelado.numero ?? "—"} · {cancelado.quien}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-base font-bold">
            {cancelados.length === 1 ? "No lo prepares" : "No los prepares"}. Si
            ya estaba hecho, avisale al mostrador.
          </p>
          <button
            type="button"
            onClick={() => setCancelados([])}
            className={`mt-3 w-full px-4 py-3 ${CHAPA} ${TOCABLE} bg-papel font-bold text-error-texto uppercase active:bg-crema`}
          >
            Entendido
          </button>
        </div>
      )}

      {!conectado && (
        <p
          className={`px-4 py-3 ${CHAPA} bg-aviso-suave text-base font-bold text-aviso-texto`}
        >
          Reconectando…
        </p>
      )}

      {avisoNuevo && (
        <p
          className={`animate-pulse px-4 py-3 text-center ${CHAPA} bg-atencion-solido text-xl font-extrabold text-atencion-texto-solido uppercase`}
        >
          Pedido nuevo
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Las dos primeras son pestañas de verdad —misma página, cambia
            lo que se lista abajo— así que van dentro de un `tablist` y
            apuntan al panel. La tercera es otra página (carga la carta
            solo cuando se la mira) y por eso queda afuera: un
            `role="tab"` sobre algo que navega le miente al lector de
            pantalla. Las tres salen de `Solapa`. */}
        <div className="flex flex-wrap gap-2">
          <div
            role="tablist"
            aria-label="Secciones del sector"
            className="flex flex-wrap gap-2"
          >
            <Solapa
              densidad="operativa"
              id="solapa-en-cocina"
              panelId="panel-sector"
              elegida={solapa === "en_cocina"}
              onElegir={() => setSolapa("en_cocina")}
            >
              En cocina
            </Solapa>
            <Solapa
              densidad="operativa"
              id="solapa-listos"
              panelId="panel-sector"
              elegida={solapa === "listos"}
              onElegir={() => setSolapa("listos")}
            >
              Listos
            </Solapa>
          </div>
          {/* Afuera del `tablist`, con el mismo aspecto: es otra página. */}
          <Solapa
            densidad="operativa"
            href={`/app/sector/${sectorId}/disponibilidad`}
          >
            Disponibilidad
          </Solapa>
        </div>

        {/* `checked` y no `defaultChecked`: no viaja en ningún formulario,
            es un interruptor de pantalla (la excepción de la sección 4.6).
            Era el último control nativo visible escrito a mano del
            proyecto. */}
        {wakeLockSoportado && (
          <Opcion
            tipo="checkbox"
            densidad="operativa"
            checked={wakeLockActivo}
            onChange={(evento) => setWakeLockActivo(evento.target.checked)}
          >
            Pantalla siempre encendida
          </Opcion>
        )}
      </div>

      {pedidosVisibles.length === 0 ? (
        /* Estado vacío (sección 4.3): borde punteado, fondo papel, centrado.
           Es el patrón que el proyecto ya tenía bien y se conserva. */
        <p
          role="tabpanel"
          id="panel-sector"
          aria-labelledby={panelEtiquetadoPor}
          className="rounded-chapa border-2 border-dashed border-borde-suave bg-papel px-6 py-16 text-center text-xl font-bold text-tinta-suave"
        >
          {solapa === "en_cocina"
            ? "No hay pedidos pendientes."
            : "No hay ítems listos todavía."}
        </p>
      ) : (
        <div
          role="tabpanel"
          id="panel-sector"
          aria-labelledby={panelEtiquetadoPor}
          className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
          {pedidosVisibles.map((pedido) => {
            const demorado = estaDemorado(pedido.inicio);
            // El atraso se avisa por fondo **y** por la pastilla DEMORADO:
            // el color nunca comunica solo. El borde es tinta en los dos
            // casos, como toda chapa.
            return (
              <div
                key={pedido.id}
                className={`p-5 ${CHAPA} ${
                  demorado ? "bg-error-suave" : "bg-papel"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {/* Anton: el número del pedido es lo que el cocinero
                        busca de un metro de distancia. Es uno de los
                        "números grandes" que el display sí lleva en la
                        operativa. */}
                    <p className="font-display text-display-lg">
                      #{pedido.numero ?? "—"}
                    </p>
                    <p className="mt-1 text-sm font-bold text-tinta-suave uppercase">
                      {pedido.online
                        ? pedido.online.modalidad === "envio"
                          ? "Envío"
                          : "Retiro"
                        : pedido.mesaNombre
                          ? "Mesa"
                          : "Para llevar"}
                    </p>
                    {(pedido.online?.cliente || pedido.mesaNombre) && (
                      <p className="text-xl font-bold">
                        {pedido.online?.cliente || pedido.mesaNombre}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    {demorado && (
                      <p
                        className={`mb-1 inline-block px-3 py-1 ${CHAPA} bg-error-solido text-sm font-extrabold text-error-texto-solido uppercase`}
                      >
                        Demorado
                      </p>
                    )}
                    <p
                      className={`text-base font-bold ${
                        demorado ? "text-error-texto" : "text-tinta-suave"
                      }`}
                    >
                      {formatearTiempoAbierta(pedido.inicio)}
                    </p>
                  </div>
                </div>

                {pedido.online?.nota && (
                  <p
                    className={`mt-3 px-3 py-2 ${CHAPA} bg-aviso-suave text-base font-bold text-aviso-texto`}
                  >
                    Aclaración: {pedido.online.nota}
                  </p>
                )}

                <div className="mt-4 space-y-3">
                  {pedido.items.map((item) => (
                    <div key={item.id} className={`p-3 ${CHAPA_SUAVE}`}>
                      {/* `flex-wrap`: la palabra del estado va grande, y
                          "EN PREPARACIÓN" al lado de un nombre largo no
                          entra en un celular. Que baje, no que se apriete. */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xl font-bold">
                            {item.cantidad}× {item.nombre}
                          </p>
                          {item.categoriaNombre && (
                            <p className="text-base font-bold text-tinta-suave">
                              {item.categoriaNombre}
                            </p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 px-3 py-1 ${CHAPA} text-base font-extrabold uppercase ${ESTILO_ESTADO[item.estado]}`}
                        >
                          {ETIQUETA_ESTADO[item.estado]}
                        </span>
                      </div>

                      {item.adicionales.length > 0 && (
                        <p className="mt-1 text-base text-tinta-suave">
                          {item.adicionales.join(", ")}
                        </p>
                      )}

                      {item.nota && (
                        <p
                          className={`mt-2 px-3 py-2 ${CHAPA} bg-aviso-suave text-base font-bold text-aviso-texto`}
                        >
                          {item.nota}
                        </p>
                      )}

                      {/* Sin flechas: en cocina va la palabra sola. */}
                      <div className="mt-3">
                        {item.estado === "listo" ? (
                          <button
                            type="button"
                            onClick={() => alRetrocederItem(item.id)}
                            className={`px-4 py-2.5 ${SECUNDARIO} uppercase`}
                          >
                            Volver a en preparación
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => alAvanzarItem(item.id)}
                            className={`px-5 py-3 ${PRIMARIO} uppercase`}
                          >
                            {item.estado === "pendiente"
                              ? "Empezar"
                              : "Marcar listo"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {solapa === "en_cocina" && (
                  <button
                    type="button"
                    onClick={() => alAvanzarPedido(pedido.id)}
                    className={`mt-4 w-full px-5 py-4 ${PRIMARIO} text-xl uppercase`}
                  >
                    Avanzar todo el pedido
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
