"use client";

import Link from "next/link";
import { useRef } from "react";

import { Boton } from "@/components/boton";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";

export type MesaListado = {
  id: string;
  nombre: string;
  activo: boolean;
  tieneCuentaAbierta: boolean;
};

export type ZonaConMesas = {
  id: string;
  nombre: string;
  activo: boolean;
  mesas: MesaListado[];
};

/**
 * Cada zona es un <details> nativo (se abre/cierra clickeando el
 * <summary>, sin necesitar JS para eso). "Expandir todo"/"Contraer todo" sí
 * necesitan JS — por eso este es un Client Component — y manipulan el DOM
 * directo por ref en vez de controlar `open` por estado de React: así el
 * toggle nativo de cada <summary> nunca queda peleado con un re-render.
 * Mismo patrón que la vista previa de la carta
 * (src/app/app/carta/vista-previa.tsx): reusado, no reescrito de cero.
 */
export function ListadoMesas({ zonas }: { zonas: ZonaConMesas[] }) {
  const refLista = useRef<HTMLDivElement>(null);

  // Todas cerradas por defecto, salvo que haya una sola zona (ahí no tiene
  // sentido esconderla). Valor fijo, no estado: ver el comentario de arriba
  // sobre por qué `open` no se controla acá.
  const abiertoPorDefecto = zonas.length === 1;

  function expandirTodo() {
    refLista.current?.querySelectorAll("details").forEach((detalle) => {
      detalle.open = true;
    });
  }

  function contraerTodo() {
    refLista.current?.querySelectorAll("details").forEach((detalle) => {
      detalle.open = false;
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end gap-2">
        <Boton
          densidad="interna"
          variante="secundario"
          type="button"
          onClick={expandirTodo}
        >
          Expandir todo
        </Boton>
        <Boton
          densidad="interna"
          variante="secundario"
          type="button"
          onClick={contraerTodo}
        >
          Contraer todo
        </Boton>
      </div>

      <Tarjeta
        densidad="interna"
        relleno="sin"
        ref={refLista}
        className="divide-y divide-borde-suave"
      >
        {zonas.map((zona) => {
          const cuentasAbiertas = zona.mesas.filter(
            (mesa) => mesa.tieneCuentaAbierta,
          ).length;

          return (
            <details
              key={zona.id}
              open={abiertoPorDefecto}
              className={zona.activo ? "" : "opacity-60"}
            >
              <summary className="cursor-pointer select-none px-4 py-2.5 sm:px-6">
                <div className="inline-flex w-[calc(100%-1.25rem)] flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 align-middle">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium text-tinta">
                      {zona.nombre}
                    </span>
                    {!zona.activo && (
                      <Pastilla tono="aviso" densidad="interna">
                        Zona inactiva
                      </Pastilla>
                    )}
                  </div>
                  <span className="text-xs text-tinta-suave">
                    {zona.mesas.length}{" "}
                    {zona.mesas.length === 1 ? "mesa" : "mesas"}
                    {cuentasAbiertas > 0 &&
                      `, ${cuentasAbiertas} con cuenta abierta`}
                  </span>
                </div>
              </summary>

              <div className="divide-y divide-borde-suave borde-t-interna border-borde-suave px-4 pb-2 sm:px-6">
                {zona.mesas.length === 0 ? (
                  <p className="py-2 text-sm text-tinta-suave">
                    Todavía no hay mesas en esta zona.
                  </p>
                ) : (
                  zona.mesas.map((mesa) =>
                    // La zona inactiva ya desactivó (en cascada) todas sus
                    // mesas y /app/mesas/[id] rechaza editarlas mientras
                    // dure — no tiene sentido que la fila sea un link. Una
                    // mesa desactivada aparte, con su zona activa, sigue
                    // siendo editable como siempre.
                    zona.activo ? (
                      <Link
                        key={mesa.id}
                        href={`/app/mesas/${mesa.id}`}
                        className="flex min-h-[var(--alto-interna)] items-center justify-between gap-3 py-1.5 text-sm transition-colors hover:bg-crema"
                      >
                        <span
                          className={
                            mesa.activo
                              ? "font-medium text-tinta"
                              : "font-medium text-tinta-suave"
                          }
                        >
                          {mesa.nombre}
                        </span>
                        <Pastilla
                          tono={mesa.activo ? "exito" : "neutro"}
                          densidad="interna"
                          className="shrink-0"
                        >
                          {mesa.activo ? "Activa" : "Inactiva"}
                        </Pastilla>
                      </Link>
                    ) : (
                      <div
                        key={mesa.id}
                        className="flex items-center justify-between gap-3 py-1.5 text-sm opacity-60"
                        title="La zona está inactiva: activala para poder editar esta mesa"
                      >
                        <span className="font-medium text-tinta-suave">
                          {mesa.nombre}
                        </span>
                        <Pastilla tono="aviso" densidad="interna">
                          Zona inactiva
                        </Pastilla>
                      </div>
                    ),
                  )
                )}
              </div>
            </details>
          );
        })}
      </Tarjeta>
    </div>
  );
}
