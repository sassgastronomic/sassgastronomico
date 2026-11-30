"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";

import { IconoReloj } from "@/components/iconos";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { formatearTiempoAbierta } from "@/lib/salon/tiempo";

import { abrirCuenta } from "./actions";

export type MesaSalon = {
  id: string;
  nombre: string;
  // `listos`: unidades que cocina ya terminó y el mozo todavía no llevó.
  cuenta: { abiertaEn: string; listos: number } | null;
};

export type ZonaSalon = {
  id: string;
  nombre: string;
  mesas: MesaSalon[];
};

function claveAlmacenamiento(comercioId: string, usuarioId: string): string {
  return `salon:zonas-abiertas:${comercioId}:${usuarioId}`;
}

// El evento nativo "storage" no llega a la misma pestaña que escribió —
// alcanza igual para que useSyncExternalStore sepa que tiene que volver a
// leer, porque guardarZonasAbiertas() lo dispara a mano después de cada
// escritura (ver más abajo).
function suscribirseAAlmacenamiento(notificar: () => void): () => void {
  window.addEventListener("storage", notificar);
  return () => window.removeEventListener("storage", notificar);
}

function obtenerSnapshotServidor(): string | null {
  return null;
}

function leerAlmacenamiento(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function guardarZonasAbiertas(clave: string, ids: string[]): void {
  try {
    window.localStorage.setItem(clave, JSON.stringify(ids));
    window.dispatchEvent(new Event("storage"));
  } catch {
    // Modo privado, storage lleno o bloqueado: la pantalla sigue andando,
    // solo no recuerda qué dejó abierto para la próxima.
  }
}

/**
 * Set de zonas abiertas a partir del string crudo de localStorage. Sin
 * nada guardado (o si no se pudo parsear), todas abiertas — ese es el
 * default la primera vez que un mozo entra acá.
 */
function parsearAbiertas(crudo: string | null, zonas: ZonaSalon[]): Set<string> {
  if (crudo !== null) {
    try {
      const parseado: unknown = JSON.parse(crudo);
      if (Array.isArray(parseado)) {
        return new Set(
          parseado.filter(
            (valor): valor is string => typeof valor === "string",
          ),
        );
      }
    } catch {
      // Sigue al default de abajo.
    }
  }
  return new Set(zonas.map((zona) => zona.id));
}

/**
 * La teja de una mesa: el blanco de dedo del mozo, en una grilla de dos
 * columnas.
 *
 * **La superficie es neutra y el estado va en una pastilla**, que es la
 * respuesta que el sistema ya tenía y que este paso no inventa. Antes cada
 * teja se pintaba entera del color de su estado: verde claro para libre,
 * ámbar para ocupada, azul con borde de 4px para la que tiene platos
 * listos. Eso hoy no se puede escribir sin pelearse con la superficie —un
 * `bg-aviso-suave` arriba del `bg-papel` de la densidad deja dos clases de
 * fondo sobre el mismo elemento, y cuál gana lo decide el orden en que
 * Tailwind las genera— y tampoco hace falta: es el mismo patrón que
 * /app/mesas y que las tarjetas del mostrador, donde la fila es neutra y lo
 * que tiene color es la pastilla. El azul sólido de "para llevar" sigue
 * saltando a la vista igual, porque sigue siendo el único sólido de la
 * pantalla.
 *
 * Las tres formas son tres elementos distintos, y por eso están acá y no
 * repetidas cuatro veces en el render: con cuenta abierta es un link al
 * detalle; libre y con la caja abierta es el submit que abre la cuenta en
 * el mismo gesto; libre con la caja cerrada no es nada clickeable, porque
 * no hay nada que se pueda hacer.
 */
function Teja({
  nombre,
  estado,
  abiertaEn,
  ...props
}: {
  nombre: string;
  estado: ReactNode;
  /** Desde cuándo está abierta la cuenta, cuando hay una. */
  abiertaEn?: string;
} & (
  | { href: string; mesaId?: undefined }
  | { mesaId: string; href?: undefined }
  | { href?: undefined; mesaId?: undefined }
)) {
  const clases =
    "flex min-h-28 w-full flex-col justify-between gap-2 rounded-chapa borde-operativa border-tinta p-4 text-left";

  const cuerpo = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="text-xl font-bold text-tinta">{nombre}</span>
        {abiertaEn && (
          <span className="flex shrink-0 items-center gap-1 text-sm text-tinta-suave">
            <IconoReloj densidad="operativa" className="h-4 w-4" />
            {formatearTiempoAbierta(abiertaEn)}
          </span>
        )}
      </span>
      <span className="flex">{estado}</span>
    </>
  );

  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={`${clases} active:bg-crema`}>
        {cuerpo}
      </Link>
    );
  }

  if (props.mesaId !== undefined) {
    return (
      <form action={abrirCuenta.bind(null, props.mesaId)}>
        <button type="submit" className={`${clases} active:bg-crema`}>
          {cuerpo}
        </button>
      </form>
    );
  }

  // Sin caja abierta no hay nada que tocar: ni link ni botón, y el texto en
  // `tinta-suave` para que se lea como lo que es.
  return <div className={clases}>{cuerpo}</div>;
}

/**
 * Zonas como <details>/<summary>, mismo patrón que /app/carta y
 * /app/mesas — con una diferencia a propósito: acá se recuerda qué dejó
 * abierto el mozo (localStorage por comercio + usuario, vía
 * useSyncExternalStore: esta pantalla se usa decenas de veces por turno,
 * no puede arrancar siempre cerrada). Con una sola zona, siempre abierta
 * — ni siquiera consulta el storage.
 */
export function ListadoSalon({
  zonas,
  comercioId,
  usuarioId,
  cajaAbierta,
}: {
  zonas: ZonaSalon[];
  comercioId: string;
  usuarioId: string;
  // Sin caja abierta, las mesas libres no se pueden abrir.
  cajaAbierta: boolean;
}) {
  const unicaZona = zonas.length === 1;
  const clave = claveAlmacenamiento(comercioId, usuarioId);

  // getServerSnapshot (null) es lo que también usa React en el primer
  // render del cliente, antes de hidratar — coincide con el HTML del
  // servidor (que tampoco puede leer localStorage), así que no hay
  // desajuste de hidratación.
  const crudo = useSyncExternalStore(
    suscribirseAAlmacenamiento,
    () => leerAlmacenamiento(clave),
    obtenerSnapshotServidor,
  );

  const abiertas = parsearAbiertas(crudo, zonas);

  function alCambiarApertura(zonaId: string, abierta: boolean) {
    if (unicaZona) return;
    const siguientes = new Set(abiertas);
    if (abierta) {
      siguientes.add(zonaId);
    } else {
      siguientes.delete(zonaId);
    }
    guardarZonasAbiertas(clave, [...siguientes]);
  }

  return (
    // Una sola superficie para todas las zonas, con los `<details>` adentro
    // separados por su borde — mismo armado que /app/mesas. Antes cada zona
    // era su propia tarjeta, o sea su propio borde y su propia sombra: en
    // operativa eso son cuatro chapas apiladas con relieve.
    <Tarjeta densidad="operativa" relleno="sin">
      {zonas.map((zona, indice) => {
        const ocupadas = zona.mesas.filter(
          (mesa) => mesa.cuenta !== null,
        ).length;
        const listos = zona.mesas.reduce(
          (suma, mesa) => suma + (mesa.cuenta?.listos ?? 0),
          0,
        );
        const abierta = unicaZona || abiertas.has(zona.id);

        return (
          <details
            key={zona.id}
            open={abierta}
            onToggle={(evento) =>
              alCambiarApertura(zona.id, evento.currentTarget.open)
            }
            // El separador entre zonas se calcula acá y no con `divide-y`,
            // que es 1px fijo: la densidad operativa pide 2px. Y se decide
            // por índice en vez de con un `first:border-t-0`, porque eso
            // dejaría dos clases de ancho de borde superior sobre el mismo
            // elemento.
            className={indice > 0 ? "borde-t-operativa border-tinta" : ""}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 select-none">
              <span className="text-lg font-bold text-tinta">
                {zona.nombre}
              </span>
              <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                {listos > 0 && (
                  <Pastilla
                    tono="atencion"
                    densidad="operativa"
                    intensidad="solido"
                  >
                    {listos} para llevar
                  </Pastilla>
                )}
                {ocupadas > 0 && (
                  <Pastilla tono="aviso" densidad="operativa">
                    {ocupadas} ocupada{ocupadas === 1 ? "" : "s"}
                  </Pastilla>
                )}
                <Pastilla tono="neutro" densidad="operativa">
                  {zona.mesas.length} mesa
                  {zona.mesas.length === 1 ? "" : "s"}
                </Pastilla>
              </span>
            </summary>

            <div className="grid grid-cols-1 gap-3 borde-t-operativa border-tinta p-4 sm:grid-cols-2">
              {zona.mesas.map((mesa) =>
                mesa.cuenta && mesa.cuenta.listos > 0 ? (
                  <Teja
                    key={mesa.id}
                    href={`/app/salon/${mesa.id}`}
                    nombre={mesa.nombre}
                    abiertaEn={mesa.cuenta.abiertaEn}
                    estado={
                      <Pastilla
                        tono="atencion"
                        densidad="operativa"
                        intensidad="solido"
                      >
                        {mesa.cuenta.listos} listo
                        {mesa.cuenta.listos === 1 ? "" : "s"} para llevar
                      </Pastilla>
                    }
                  />
                ) : mesa.cuenta ? (
                  <Teja
                    key={mesa.id}
                    href={`/app/salon/${mesa.id}`}
                    nombre={mesa.nombre}
                    abiertaEn={mesa.cuenta.abiertaEn}
                    estado={
                      <Pastilla tono="aviso" densidad="operativa">
                        Ocupada
                      </Pastilla>
                    }
                  />
                ) : !cajaAbierta ? (
                  <Teja
                    key={mesa.id}
                    nombre={mesa.nombre}
                    estado={
                      <Pastilla tono="neutro" densidad="operativa">
                        Libre — la caja está cerrada
                      </Pastilla>
                    }
                  />
                ) : (
                  <Teja
                    key={mesa.id}
                    mesaId={mesa.id}
                    nombre={mesa.nombre}
                    estado={
                      <Pastilla tono="exito" densidad="operativa">
                        Libre — tocar para abrir
                      </Pastilla>
                    }
                  />
                ),
              )}
            </div>
          </details>
        );
      })}
    </Tarjeta>
  );
}
