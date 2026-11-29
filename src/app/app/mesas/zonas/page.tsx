import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { crearClienteServidor } from "@/lib/supabase/server";

type ZonaListado = {
  id: string;
  nombre: string;
  activo: boolean;
  mesas: number;
};

type ResultadoZonas =
  | { zonas: ZonaListado[]; error: null }
  | { zonas: null; error: string };

/**
 * Zonas del comercio más, de una consulta aparte a `mesas`, cuántas mesas
 * activas tiene asignada cada una (nada de una consulta por fila).
 */
async function obtenerZonas(comercioId: string): Promise<ResultadoZonas> {
  const supabase = await crearClienteServidor();

  const { data: zonas, error: errorZonas } = await supabase
    .from("zonas")
    .select("id, nombre, activo")
    .eq("comercio_id", comercioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  if (errorZonas || !zonas) {
    return {
      zonas: null,
      error: "No se pudieron cargar las zonas. Probá de nuevo en un momento.",
    };
  }

  const { data: mesas, error: errorMesas } = await supabase
    .from("mesas")
    .select("zona_id")
    .eq("comercio_id", comercioId)
    .eq("activo", true);

  if (errorMesas) {
    return {
      zonas: null,
      error: "No se pudieron cargar las zonas. Probá de nuevo en un momento.",
    };
  }

  const mesasPorZona = new Map<string, number>();
  for (const { zona_id } of mesas) {
    mesasPorZona.set(zona_id, (mesasPorZona.get(zona_id) ?? 0) + 1);
  }

  return {
    zonas: zonas.map((zona) => ({
      ...zona,
      mesas: mesasPorZona.get(zona.id) ?? 0,
    })),
    error: null,
  };
}

export default async function PaginaZonas() {
  // Autorización propia, sin depender del menú: solo dueño, y solo si el
  // plan incluye salón.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }
  if (!planPermiteSalon(contexto.comercio.plan)) {
    redirect("/app");
  }

  const resultado = await obtenerZonas(contexto.comercio.id);

  if (resultado.error !== null) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-extrabold">Zonas</h1>
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      </div>
    );
  }

  const { zonas } = resultado;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/app/mesas"
            className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
          >
            ← Mesas
          </Link>
          <h1 className="mt-1 text-lg font-extrabold">Zonas</h1>
        </div>
        <Boton href="/app/mesas/zonas/nuevo" densidad="interna">
          Crear zona
        </Boton>
      </div>

      {zonas.length === 0 && (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          accion={
            <Boton href="/app/mesas/zonas/nuevo" densidad="interna">
              Crear zona
            </Boton>
          }
        >
          Todavía no hay zonas cargadas.
        </CajaDeEstado>
      )}

      {zonas.length > 0 && (
        <Tarjeta densidad="interna" relleno="sin" className="overflow-x-auto">
          <table className="min-w-full divide-y divide-borde-suave text-sm">
            <thead className="bg-crema">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Nombre
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Estado
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Mesas
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-suave">
              {zonas.map((zona) => {
                const hrefEditar = `/app/mesas/zonas/${zona.id}`;
                return (
                  <tr key={zona.id} className="transition-colors hover:bg-crema">
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 font-medium"
                      >
                        {zona.nombre}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={hrefEditar} className="block px-4 py-3">
                        <Pastilla
                          tono={zona.activo ? "exito" : "neutro"}
                          densidad="interna"
                        >
                          {zona.activo ? "Activa" : "Inactiva"}
                        </Pastilla>
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta-suave"
                      >
                        {zona.mesas}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Tarjeta>
      )}
    </div>
  );
}
