"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { IconoAtencion, IconoVolver } from "@/components/iconos";
import { suscribirseConSesion } from "@/lib/supabase/realtime";

/**
 * Tiempo real de las pantallas del mozo (/app/salon y /app/salon/[id]).
 * Escucha dos tablas del comercio:
 *
 * - `pedido_items`: cocina marca algo listo, otro mozo carga o entrega →
 *   se vuelve a pedir la página al servidor con `router.refresh()`.
 * - `cuentas`: otro mozo abre o cierra una mesa → lo mismo, salvo un caso:
 *   si se cerró la cuenta que esta pantalla está mostrando (`cuentaId`),
 *   se tapa todo con un aviso y se deja de refrescar. No hay nada más que
 *   hacer sobre esa mesa, y las acciones igual lo rechazarían en el
 *   servidor.
 *
 * No se mezcla el payload a mano: se trae el estado real, y al reconectar
 * también. `router.refresh()` conserva el estado de los Client Components
 * (el carrito a medio armar no se pierde).
 */
export function ActualizarEnVivo({
  comercioId,
  cuentaId,
  escucharCarta = false,
}: {
  comercioId: string;
  cuentaId?: string;
  // Solo la carga de pedidos: si el dueño apaga un producto, su categoría
  // o su sector, la carta del mozo deja de ofrecerlo sin recargar.
  escucharCarta?: boolean;
}) {
  const router = useRouter();
  const [conectado, setConectado] = useState(true);
  const [cuentaCerrada, setCuentaCerrada] = useState(false);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cerrada = false;

    // Una ronda o un "entregar todo" son varios ítems casi juntos: un solo
    // refresco para todos.
    function programarRefresco() {
      if (cerrada) return;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => router.refresh(), 400);
    }

    const desuscribirse = suscribirseConSesion((supabase) => {
      let canal = supabase
        .channel(`salon-${comercioId}`)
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
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "cuentas",
            filter: `comercio_id=eq.${comercioId}`,
          },
          (payload) => {
            const fila = payload.new;
            if (
              cuentaId &&
              "id" in fila &&
              fila.id === cuentaId &&
              "estado" in fila &&
              fila.estado === "cerrada"
            ) {
              cerrada = true;
              if (timeoutId) clearTimeout(timeoutId);
              setCuentaCerrada(true);
              return;
            }
            programarRefresco();
          },
        );

      // La caja: si el mostrador la abre o la cierra, el aviso de "caja
      // cerrada" y las mesas libres cambian.
      canal = canal.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cajas",
          filter: `comercio_id=eq.${comercioId}`,
        },
        programarRefresco,
      );

      // Las tres tablas de las que depende la disponibilidad efectiva (ver
      // docs/SCHEMA.md). La página vuelve a pedir `carta_publica` al
      // refrescar, así que no hace falta mirar qué cambió.
      if (escucharCarta) {
        for (const tabla of ["productos", "categorias", "sectores"] as const) {
          canal = canal.on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: tabla,
              filter: `comercio_id=eq.${comercioId}`,
            },
            programarRefresco,
          );
        }
      }

      return canal.subscribe((estado) => {
        setConectado(estado === "SUBSCRIBED");
        if (estado === "SUBSCRIBED") {
          programarRefresco();
        }
      });
    });

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      desuscribirse();
    };
  }, [comercioId, cuentaId, escucharCarta, router]);

  if (cuentaCerrada) {
    return (
      <div
        role="alertdialog"
        // `z-tapa` y no `z-hoja`: este aviso tiene que tapar **también** a
        // una hoja abierta. El mozo puede estar con el carrito abierto
        // cuando otro mozo cierra la cuenta, y con el mismo z gana la hoja
        // por ir después en el DOM — seguiría tocando "Confirmar" sobre una
        // cuenta que ya no existe. Antes era un `z-60` suelto, que es uno de
        // los dos que el token vino a reemplazar.
        className="fixed z-tapa inset-0 flex flex-col items-center justify-center gap-6 bg-papel px-6 text-center"
      >
        <IconoAtencion densidad="operativa" className="h-12 w-12" />
        <p className="font-display text-display-md uppercase">
          Esta mesa se cerró
        </p>
        <p className="text-base text-tinta-suave">
          La cuenta ya está cerrada: no se le puede cargar ni entregar nada.
        </p>
        <Boton
          href="/app/salon"
          densidad="operativa"
          ancho="lleno"
          className="max-w-sm"
          icono={<IconoVolver densidad="operativa" />}
        >
          Volver a las mesas
        </Boton>
      </div>
    );
  }

  if (conectado) return null;

  return (
    <CajaDeEstado
      tono="aviso"
      densidad="operativa"
      icono={<IconoAtencion densidad="operativa" />}
    >
      Reconectando… lo que veas puede no estar al día.
    </CajaDeEstado>
  );
}
