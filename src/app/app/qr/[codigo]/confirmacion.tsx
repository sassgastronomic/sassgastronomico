"use client";

import { useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { GrupoOpciones, Opcion } from "@/components/opcion";
import type { ZonaConMesas } from "@/lib/salon/mesas";
import { formatearTiempoAbierta } from "@/lib/salon/tiempo";

import { cargarBorradorEnMesa } from "./actions";

/**
 * El paso final de la pantalla del mozo: elegir la mesa y cargar.
 *
 * Se usa parado al lado de la mesa, con una mano, apurado. De ahí las
 * decisiones:
 *
 * - Las mesas van en el mismo orden que /app/salon (por zona, y dentro de
 *   la zona por `orden`): el mozo ya las tiene memorizadas así. No se
 *   reordenan poniendo las ocupadas primero, aunque sea más probable que
 *   el cliente esté en una ocupada — buscar una mesa en una lista que
 *   cambia de orden es peor que leer un cartelito.
 * - Cada mesa dice si está ocupada y hace cuánto. Una mesa libre se puede
 *   elegir igual: la cuenta se abre en el mismo gesto, y el botón lo
 *   avisa antes de tocarlo.
 * - Un solo botón grande, abajo y fijo, que nombra la mesa elegida. Así no
 *   hay forma de cargarle el pedido a la mesa de al lado por tocar mal.
 *
 * Son `<input type="radio">` de verdad: un lector de pantalla los lee como
 * "mesa 4, 1 de 19", y el teclado se mueve con las flechas.
 *
 * **El radio pasó de escondido a visible**, que es lo que pide la sección
 * 4.6: antes iba `sr-only` y la tarjeta entera se invertía para decir cuál
 * estaba elegida. El control nativo teñido con `accent-esmalte` dice lo
 * mismo y trae gratis el foco del teclado y el modo de alto contraste, que
 * una tarjeta invertida no tiene. Y el `role="radiogroup"` escrito a mano
 * pasa a `GrupoOpciones`, o sea a un `<fieldset>` con `<legend>` de verdad.
 */
export function Confirmacion({
  codigo,
  zonas,
  mesaInicial,
}: {
  codigo: string;
  zonas: ZonaConMesas[];
  /** Mesa preelegida (`?mesa=`), cuando el mozo viene del detalle de una. */
  mesaInicial: string | null;
}) {
  const [mesaId, setMesaId] = useState<string | null>(mesaInicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  const mesas = zonas.flatMap((zona) => zona.mesas);
  const elegida = mesas.find((mesa) => mesa.id === mesaId) ?? null;

  function cargar() {
    if (pendiente || mesaId === null) return;
    setError(null);
    iniciarTransicion(async () => {
      // Si sale bien no vuelve: la acción redirige al detalle de la mesa.
      const resultado = await cargarBorradorEnMesa(codigo, mesaId);
      setError(resultado.error);
    });
  }

  return (
    <>
      <section aria-labelledby="titulo-mesa" className="space-y-4">
        <h2 id="titulo-mesa" className="font-display text-xl uppercase">
          ¿En qué mesa va?
        </h2>

        {zonas.map((zona) => (
          <GrupoOpciones
            key={zona.id}
            densidad="operativa"
            // El nombre de la zona ahora se ve **también** cuando hay una
            // sola, donde antes se escondía. Es que el `<legend>` es el
            // nombre del grupo, no un título decorativo: esconderlo pedía
            // un `sr-only` metido con una variante arbitraria sobre el
            // elemento interno del componente, y un renglón de 13px es más
            // barato que ese agujero.
            etiqueta={zona.nombre}
          >
            <div className="mt-2 grid grid-cols-2 gap-2">
              {zona.mesas.map((mesa) => (
                // `checked` y no `defaultChecked`: la excepción de la
                // sección 4.6 — estos radios no viajan en ningún
                // `<form action={...}>`, el que carga es el botón de abajo
                // con el estado de React.
                <Opcion
                  key={mesa.id}
                  tipo="radio"
                  densidad="operativa"
                  name="mesa"
                  value={mesa.id}
                  checked={mesa.id === mesaId}
                  onChange={() => setMesaId(mesa.id)}
                  disabled={pendiente}
                  detalle={
                    mesa.cuenta
                      ? `Ocupada ${formatearTiempoAbierta(mesa.cuenta.abiertaEn)}`
                      : "Libre"
                  }
                  className="borde-operativa border-tinta"
                >
                  {mesa.nombre}
                </Opcion>
              ))}
            </div>
          </GrupoOpciones>
        ))}
      </section>

      {error && (
        <CajaDeEstado tono="error" densidad="operativa">
          {error}
        </CajaDeEstado>
      )}

      {/* Fijo abajo: con 20 mesas en pantalla, un botón al final de la
          lista obligaría a scrollear de nuevo después de elegir. */}
      <div className="sticky bottom-0 -mx-4 borde-t-operativa border-tinta bg-crema px-4 py-3 lg:-mx-8 lg:px-8">
        <Boton
          densidad="operativa"
          ancho="lleno"
          type="button"
          onClick={cargar}
          disabled={elegida === null}
          cargando={pendiente}
        >
          {pendiente
            ? "Cargando…"
            : elegida === null
              ? "Elegí una mesa"
              : elegida.cuenta
                ? `Cargar en ${elegida.nombre}`
                : `Abrir ${elegida.nombre} y cargar`}
        </Boton>
      </div>
    </>
  );
}
