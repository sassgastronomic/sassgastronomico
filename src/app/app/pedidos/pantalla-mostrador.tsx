"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Hoja } from "@/components/hoja";
import {
  Pastilla,
  type IntensidadPastilla,
  type TonoPastilla,
} from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { formatearPrecio } from "@/lib/landing/precios";
import { suscribirseConSesion } from "@/lib/supabase/realtime";
import type { EstadoItem, ModalidadPedido } from "@/types/database";

import {
  aceptarPedido,
  cambiarCantidadItem,
  cancelarPedido,
  entregarPedido,
  type ResultadoAccionPedido,
} from "./actions";

export type EtapaMostrador = "nuevo" | "en_cocina" | "listo";

export type ItemMostrador = {
  id: string;
  nombre: string;
  categoriaNombre: string | null;
  cantidad: number;
  nota: string | null;
  estado: EstadoItem;
  adicionales: { nombre: string; precioExtra: number }[];
  subtotal: number;
};

export type PedidoMostrador = {
  id: string;
  numero: number | null;
  etapa: EtapaMostrador;
  modalidad: ModalidadPedido | null;
  clienteNombre: string;
  direccion: string | null;
  nota: string | null;
  // Desde cuándo está en la etapa actual, y lo mismo dicho para leer
  // ("hace 4 min"), calculado en el servidor.
  desde: string;
  hace: string;
  link: string | null;
  // El mensaje con el link, listo para pegar en el chat del cliente.
  mensajeLink: string | null;
  items: ItemMostrador[];
  listos: number;
  total: number;
};

const PESTANAS: { etapa: EtapaMostrador; etiqueta: string; vacio: string }[] = [
  {
    etapa: "nuevo",
    etiqueta: "Nuevos",
    vacio: "No hay pedidos nuevos. Cuando entre uno, aparece acá solo.",
  },
  {
    etapa: "en_cocina",
    etiqueta: "En cocina",
    vacio: "No hay pedidos en cocina.",
  },
  {
    etapa: "listo",
    etiqueta: "Listos para entregar",
    vacio: "No hay pedidos listos para entregar.",
  },
];

const TEXTO_TIEMPO: Record<EtapaMostrador, string> = {
  nuevo: "Llegó",
  en_cocina: "Aceptado",
  listo: "Listo",
};

/**
 * El estado de cada ítem, con el tono semántico que le toca.
 *
 * **"Listo" va en `atencion`, que es el azul**, y no en `exito`: en este
 * producto el verde ya significa "mesa libre", así que lo que está listo
 * para llevar necesitaba otro color. La decisión viene de las pantallas del
 * mozo y acá se respeta igual.
 *
 * Y `listo` es el único sólido de los cuatro: es el que hay que ver desde
 * el otro lado del mostrador.
 */
const ESTADO_ITEM: Record<
  EstadoItem,
  { texto: string; tono: TonoPastilla; intensidad: IntensidadPastilla }
> = {
  pendiente: { texto: "Pendiente", tono: "neutro", intensidad: "suave" },
  en_preparacion: {
    texto: "En preparación",
    tono: "aviso",
    intensidad: "suave",
  },
  listo: { texto: "Listo", tono: "atencion", intensidad: "solido" },
  entregado: { texto: "Entregado", tono: "exito", intensidad: "suave" },
};

/**
 * La solapa de la operativa: una chapa, la elegida en esmalte sólido y las
 * otras en papel. **Sin sombra dura**, que en operativa es exclusiva del
 * botón primario — por eso no es un `Boton`, que ataría el relieve al color.
 * Es la misma cadena que la pantalla de sector, y está anotada en la
 * sección 10 del doc como el caso que todavía no tiene componente.
 */
const SOLAPA =
  "flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-chapa borde-operativa border-tinta px-6 py-3 min-h-[var(--alto-operativa)] font-bold uppercase";
const SOLAPA_ELEGIDA = "bg-esmalte text-esmalte-texto";
const SOLAPA_SUELTA = "bg-papel text-tinta active:bg-crema";

/**
 * Mostrador: los pedidos de la landing, en tres pestañas.
 *
 * - Nuevos: se pueden editar (cantidades, sacar ítems) y después aceptar
 *   o rechazar. Aceptar es lo que lo convierte en comanda: cocina lo ve
 *   desde ese momento, igual que una ronda de salón.
 * - En cocina: el avance de cada ítem, en vivo.
 * - Listos para entregar: cuando cocina terminó todo, se entrega con un
 *   botón (todo junto).
 *
 * Cancelar se puede siempre, también después de aceptado. Y en las tres,
 * "Copiar link para el cliente" deja en el portapapeles un mensaje con el
 * link de seguimiento, para reenviárselo por el chat si lo perdió.
 *
 * Pensada para la compu del mostrador; en tablet, las tarjetas pasan a
 * una o dos columnas.
 */
export function PantallaMostrador({
  comercioId,
  pedidos,
  pestanaInicial,
}: {
  comercioId: string;
  pedidos: PedidoMostrador[];
  // Para volver desde la solapa de disponibilidad (otra página) a la que
  // corresponde (?pestana=en_cocina).
  pestanaInicial: EtapaMostrador;
}) {
  const router = useRouter();
  const [, iniciarTransicion] = useTransition();
  const [pestana, setPestana] = useState<EtapaMostrador>(pestanaInicial);
  const [conectado, setConectado] = useState(true);
  const [editando, setEditando] = useState<string | null>(null);
  const [aCancelar, setACancelar] = useState<PedidoMostrador | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const refTimerAviso = useRef<ReturnType<typeof setTimeout> | null>(null);

  // En vivo: un pedido nuevo, otro mostrador que acepta, cocina que
  // avanza un ítem. No se mezcla el payload a mano: se vuelve a pedir la
  // página (mismo criterio que salón). Y un refresco por minuto, aunque no
  // cambie nada, para que los "hace X min" no queden viejos.
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    function programarRefresco() {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => router.refresh(), 400);
    }

    const desuscribirse = suscribirseConSesion((supabase) =>
      supabase
        .channel(`mostrador-${comercioId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "pedidos",
            filter: `comercio_id=eq.${comercioId}`,
          },
          programarRefresco,
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "pedido_items",
            filter: `comercio_id=eq.${comercioId}`,
          },
          programarRefresco,
        )
        // Se abrió o se cerró la caja (el aviso de arriba cambia).
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "cajas",
            filter: `comercio_id=eq.${comercioId}`,
          },
          programarRefresco,
        )
        .subscribe((estado) => {
          setConectado(estado === "SUBSCRIBED");
          if (estado === "SUBSCRIBED") programarRefresco();
        }),
    );

    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 60_000);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      clearInterval(intervalo);
      desuscribirse();
    };
  }, [comercioId, router]);

  function mostrarAviso(texto: string) {
    if (refTimerAviso.current) clearTimeout(refTimerAviso.current);
    setAviso(texto);
    refTimerAviso.current = setTimeout(() => setAviso(null), 3500);
  }

  function ejecutar(
    pedido: PedidoMostrador,
    accion: () => Promise<ResultadoAccionPedido>,
    alSalirBien?: () => void,
  ) {
    setOcupado(pedido.id);
    setErrores(({ [pedido.id]: _anterior, ...resto }) => {
      void _anterior;
      return resto;
    });
    iniciarTransicion(async () => {
      const resultado = await accion();
      setOcupado(null);
      if (resultado.ok) {
        // La acción ya revalida la página; esto es solo el aviso.
        alSalirBien?.();
        return;
      }
      setErrores((actuales) => ({ ...actuales, [pedido.id]: resultado.error }));
      // Puede que otro lo haya cambiado mientras tanto (ya aceptado, ya
      // cancelado): se trae el estado de verdad.
      router.refresh();
    });
  }

  async function copiarLink(pedido: PedidoMostrador) {
    if (!pedido.mensajeLink) return;
    try {
      await navigator.clipboard.writeText(pedido.mensajeLink);
      mostrarAviso("Mensaje copiado: pegalo en el chat del cliente.");
    } catch {
      // Sin portapapeles (fuera de https): el texto queda para copiarlo a
      // mano.
      window.prompt("Copiá este mensaje para el cliente:", pedido.mensajeLink);
    }
  }

  const visibles = pedidos.filter((pedido) => pedido.etapa === pestana);
  const pestanaActual = PESTANAS.find((p) => p.etapa === pestana) ?? PESTANAS[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-display-sm uppercase">
            Pedidos online
          </h1>
          <p className="text-sm text-tinta-suave">
            Los que entran por la página del local. Al aceptarlos, pasan a
            cocina.
          </p>
        </div>
        {conectado ? (
          <p className="flex items-center gap-2 text-sm text-tinta-suave">
            {/* Cuadrado: el canto recto es la regla, y un punto no comunica
                nada por ser redondo. La palabra al lado es la que dice qué
                pasa. */}
            <span aria-hidden="true" className="h-2 w-2 bg-exito-solido" />
            En vivo
          </p>
        ) : (
          <CajaDeEstado tono="aviso" densidad="operativa">
            Reconectando… lo que ves puede no estar al día.
          </CajaDeEstado>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto">
        <div
          role="tablist"
          aria-label="Etapas de los pedidos"
          className="flex flex-3 gap-2"
        >
          {PESTANAS.map((p) => {
            const cantidad = pedidos.filter((pedido) => pedido.etapa === p.etapa)
              .length;
            const activa = p.etapa === pestana;
            const urgente = p.etapa === "nuevo" && cantidad > 0;
            return (
              <button
                key={p.etapa}
                type="button"
                role="tab"
                id={`pestana-${p.etapa}`}
                aria-selected={activa}
                aria-controls="panel-pedidos"
                onClick={() => setPestana(p.etapa)}
                className={`${SOLAPA} ${activa ? SOLAPA_ELEGIDA : SOLAPA_SUELTA}`}
              >
                {p.etiqueta}
                {/* El contador en ámbar cuando hay pedidos nuevos sin
                    atender: es el único lugar de la pantalla que avisa de
                    algo que todavía no se miró. */}
                <Pastilla
                  tono={urgente ? "aviso" : "neutro"}
                  densidad="operativa"
                  intensidad={urgente ? "solido" : "suave"}
                  className="tabular-nums"
                >
                  {cantidad}
                </Pastilla>
              </button>
            );
          })}
        </div>
        {/* Otra página (carga la carta solo cuando se la mira), con el
            mismo aspecto de solapa. */}
        <Link
          href="/app/pedidos/disponibilidad"
          className={`${SOLAPA} ${SOLAPA_SUELTA}`}
        >
          Disponibilidad
        </Link>
      </div>

      <div
        role="tabpanel"
        id="panel-pedidos"
        aria-labelledby={`pestana-${pestana}`}
      >
        {visibles.length === 0 ? (
          <CajaDeEstado tono="vacio" densidad="operativa">
            {pestanaActual.vacio}
          </CajaDeEstado>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibles.map((pedido) => (
              <TarjetaPedido
                key={pedido.id}
                pedido={pedido}
                editando={editando === pedido.id}
                ocupado={ocupado === pedido.id}
                error={errores[pedido.id] ?? null}
                onEditar={() =>
                  setEditando((actual) =>
                    actual === pedido.id ? null : pedido.id,
                  )
                }
                onCambiarCantidad={(item, cantidad) =>
                  ejecutar(pedido, () => cambiarCantidadItem(item.id, cantidad))
                }
                onAceptar={() => {
                  setEditando(null);
                  ejecutar(
                    pedido,
                    () => aceptarPedido(pedido.id),
                    () =>
                      mostrarAviso(
                        `Pedido #${pedido.numero ?? "—"} aceptado: pasó a "En cocina".`,
                      ),
                  );
                }}
                onCancelar={() => setACancelar(pedido)}
                onEntregar={() =>
                  ejecutar(
                    pedido,
                    () => entregarPedido(pedido.id),
                    () =>
                      mostrarAviso(`Pedido #${pedido.numero ?? "—"} entregado.`),
                  )
                }
                onCopiarLink={() => void copiarLink(pedido)}
              />
            ))}
          </div>
        )}
      </div>

      {aCancelar && (
        <DialogoCancelar
          pedido={aCancelar}
          onVolver={() => setACancelar(null)}
          onConfirmar={() => {
            const pedido = aCancelar;
            setACancelar(null);
            setEditando(null);
            ejecutar(
              pedido,
              () => cancelarPedido(pedido.id),
              () =>
                mostrarAviso(
                  pedido.etapa === "nuevo"
                    ? `Pedido #${pedido.numero ?? "—"} rechazado.`
                    : `Pedido #${pedido.numero ?? "—"} cancelado.`,
                ),
            );
          }}
        />
      )}

      <p aria-live="polite" className="sr-only">
        {aviso}
      </p>
      {aviso && (
        <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-40 flex justify-center sm:left-auto">
          <p className="rounded-chapa borde-operativa border-tinta bg-tinta px-5 py-3 text-base font-bold text-crema shadow-chapa">
            {aviso}
          </p>
        </div>
      )}
    </div>
  );
}

function TarjetaPedido({
  pedido,
  editando,
  ocupado,
  error,
  onEditar,
  onCambiarCantidad,
  onAceptar,
  onCancelar,
  onEntregar,
  onCopiarLink,
}: {
  pedido: PedidoMostrador;
  editando: boolean;
  ocupado: boolean;
  error: string | null;
  onEditar: () => void;
  onCambiarCantidad: (item: ItemMostrador, cantidad: number) => void;
  onAceptar: () => void;
  onCancelar: () => void;
  onEntregar: () => void;
  onCopiarLink: () => void;
}) {
  const esNuevo = pedido.etapa === "nuevo";
  const esEnvio = pedido.modalidad === "envio";
  const unicoItem = pedido.items.length === 1;

  return (
    <Tarjeta
      densidad="operativa"
      as="article"
      aria-busy={ocupado}
      aria-label={`Pedido ${pedido.numero ?? ""}`}
      // El borde dice en qué etapa está, y es la excepción semántica de la
      // sección 3: ámbar lo que espera que lo acepten, azul lo que está
      // listo para entregar, tinta el resto.
      className={`flex flex-col transition-opacity ${
        ocupado ? "opacity-60" : ""
      } ${
        esNuevo
          ? "border-aviso-texto"
          : pedido.etapa === "listo"
            ? "border-atencion-texto"
            : "border-tinta"
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-display-md">
            #{pedido.numero ?? "—"}
          </p>
          <p className="mt-0.5 truncate text-base font-bold">
            {pedido.clienteNombre}
          </p>
        </div>
        <div className="shrink-0 text-right">
          {/* Envío contra retiro no es un estado —no dice si salió bien o
              mal—, así que no le toca ninguno de los cuatro semánticos: el
              violeta que había acá es uno de los colores que el sistema
              mató. Van los dos en `neutro`, y lo que los separa es la
              intensidad: sólido el que necesita que se mire la dirección.
              Es la misma escalera de la sección 4.5, y el caso sigue
              anotado en la 10. */}
          <Pastilla
            tono="neutro"
            densidad="operativa"
            intensidad={esEnvio ? "solido" : "suave"}
          >
            {esEnvio ? "Envío" : "Retiro"}
          </Pastilla>
          <p className="mt-1.5 text-sm text-tinta-suave">
            {TEXTO_TIEMPO[pedido.etapa]} {pedido.hace}
          </p>
        </div>
      </header>

      {esEnvio && pedido.direccion && (
        <p className="mt-2 text-sm text-tinta-suave">
          <span className="font-bold">Envío a:</span> {pedido.direccion}
        </p>
      )}
      {pedido.nota && (
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="Aclaración"
          className="mt-3"
        >
          {pedido.nota}
        </CajaDeEstado>
      )}

      <ul className="mt-4 flex-1 divide-y divide-borde-suave">
        {pedido.items.map((item) => (
          <li key={item.id} className="py-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-bold">
                  {item.cantidad} × {item.nombre}
                </p>
                {item.categoriaNombre && (
                  <p className="text-sm text-tinta-suave">
                    {item.categoriaNombre}
                  </p>
                )}
                {item.adicionales.length > 0 && (
                  <p className="text-sm text-tinta-suave">
                    Con:{" "}
                    {item.adicionales
                      .map((adicional) => adicional.nombre)
                      .join(", ")}
                  </p>
                )}
                {item.nota && (
                  <p className="text-sm text-tinta-suave italic">
                    “{item.nota}”
                  </p>
                )}
              </div>
              {esNuevo ? (
                <p className="shrink-0 text-base font-bold tabular-nums">
                  {formatearPrecio(item.subtotal)}
                </p>
              ) : (
                <Pastilla
                  tono={ESTADO_ITEM[item.estado].tono}
                  densidad="operativa"
                  intensidad={ESTADO_ITEM[item.estado].intensidad}
                  className="shrink-0"
                >
                  {ESTADO_ITEM[item.estado].texto}
                </Pastilla>
              )}
            </div>

            {esNuevo && editando && (
              <div className="mt-2 flex items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label={`Cantidad de ${item.nombre}`}
                  className="flex items-center gap-2"
                >
                  <Boton
                    densidad="operativa"
                    variante="secundario"
                    type="button"
                    onClick={() => onCambiarCantidad(item, item.cantidad - 1)}
                    disabled={ocupado || item.cantidad <= 1}
                    aria-label="Uno menos"
                    icono={<span aria-hidden="true">−</span>}
                  />
                  <span className="w-8 text-center text-base font-bold tabular-nums">
                    {item.cantidad}
                  </span>
                  <Boton
                    densidad="operativa"
                    variante="secundario"
                    type="button"
                    onClick={() => onCambiarCantidad(item, item.cantidad + 1)}
                    disabled={ocupado || item.cantidad >= 99}
                    aria-label="Uno más"
                    icono={<span aria-hidden="true">+</span>}
                  />
                </div>
                <Boton
                  densidad="operativa"
                  variante="texto"
                  type="button"
                  onClick={() => onCambiarCantidad(item, 0)}
                  disabled={ocupado || unicoItem}
                  title={
                    unicoItem
                      ? "Es el único producto: para sacarlo, rechazá el pedido"
                      : undefined
                  }
                >
                  Quitar
                </Boton>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-baseline justify-between gap-3 borde-t-operativa border-borde-suave pt-3">
        <span className="text-base font-bold">
          {pedido.etapa === "en_cocina"
            ? `${pedido.listos} de ${pedido.items.length} listos`
            : "Total"}
        </span>
        <span className="text-xl font-extrabold tabular-nums">
          {formatearPrecio(pedido.total)}
        </span>
      </div>

      {error && (
        <CajaDeEstado tono="error" densidad="operativa" className="mt-3">
          {error}
        </CajaDeEstado>
      )}

      <footer className="mt-4 space-y-2">
        {esNuevo && (
          <div className="grid grid-cols-3 gap-2">
            <Boton
              densidad="operativa"
              variante="secundario"
              type="button"
              onClick={onEditar}
              disabled={ocupado}
              aria-pressed={editando}
            >
              {editando ? "Listo" : "Editar"}
            </Boton>
            <Boton
              densidad="operativa"
              variante="peligro"
              type="button"
              onClick={onCancelar}
              disabled={ocupado}
            >
              Rechazar
            </Boton>
            <Boton
              densidad="operativa"
              type="button"
              onClick={onAceptar}
              disabled={ocupado}
            >
              Aceptar
            </Boton>
          </div>
        )}

        {pedido.etapa === "listo" && (
          /* El primario de la etapa: 58px y la única sombra dura de la
             tarjeta. El azul de "listo" es el estado, no la acción. */
          <Boton
            densidad="operativa"
            type="button"
            ancho="lleno"
            onClick={onEntregar}
            disabled={ocupado}
          >
            Marcar entregado
          </Boton>
        )}

        <div className="flex flex-wrap gap-2">
          {pedido.mensajeLink && (
            <Boton
              densidad="operativa"
              variante="secundario"
              type="button"
              onClick={onCopiarLink}
              className="flex-1"
            >
              Copiar link para el cliente
            </Boton>
          )}
          {!esNuevo && (
            <Boton
              densidad="operativa"
              variante="texto"
              type="button"
              onClick={onCancelar}
              disabled={ocupado}
            >
              Cancelar pedido
            </Boton>
          )}
        </div>
      </footer>
    </Tarjeta>
  );
}

function DialogoCancelar({
  pedido,
  onVolver,
  onConfirmar,
}: {
  pedido: PedidoMostrador;
  onVolver: () => void;
  onConfirmar: () => void;
}) {
  const esNuevo = pedido.etapa === "nuevo";
  const numero = pedido.numero ?? "—";

  return (
    /* Era una capa a mano: Escape sí, foco atrapado no, y el foco no volvía
       a donde estaba. `Hoja` trae las tres, y su botón de cerrar **es** el
       "Volver" — ahí arranca el foco, que es la opción que no hace nada
       irreversible. */
    <Hoja
      densidad="operativa"
      titulo={
        esNuevo
          ? `¿Rechazar el pedido #${numero}?`
          : `¿Cancelar el pedido #${numero}?`
      }
      etiquetaCerrar="Volver sin cancelar"
      onCerrar={onVolver}
    >
      <p className="text-base">
        {esNuevo ? "No va a llegar a cocina." : "Cocina lo deja de ver."} No
        se puede deshacer.{" "}
        {pedido.clienteNombre
          ? `Avisale a ${pedido.clienteNombre} por WhatsApp.`
          : "Avisale al cliente por WhatsApp."}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Boton
          densidad="operativa"
          variante="secundario"
          type="button"
          onClick={onVolver}
        >
          Volver
        </Boton>
        <Boton
          densidad="operativa"
          variante="peligro"
          type="button"
          onClick={onConfirmar}
        >
          {esNuevo ? "Sí, rechazar" : "Sí, cancelar"}
        </Boton>
      </div>
    </Hoja>
  );
}
