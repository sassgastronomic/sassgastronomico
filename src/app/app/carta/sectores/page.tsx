import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { crearClienteServidor } from "@/lib/supabase/server";

type SectorListado = {
  id: string;
  nombre: string;
  activo: boolean;
  categorias: number;
};

type ResultadoSectores =
  | { sectores: SectorListado[]; error: null }
  | { sectores: null; error: string };

/**
 * Sectores del comercio más, de una consulta aparte a `categorias`, cuántas
 * categorías activas tiene asignada cada uno (nada de una consulta por
 * fila). El dueño no maneja `orden` a mano (ver ./nuevo/actions.ts), pero
 * el listado igual ordena por ese campo, y ante empate por nombre.
 */
async function obtenerSectores(comercioId: string): Promise<ResultadoSectores> {
  const supabase = await crearClienteServidor();

  const { data: sectores, error: errorSectores } = await supabase
    .from("sectores")
    .select("id, nombre, activo")
    .eq("comercio_id", comercioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  if (errorSectores || !sectores) {
    return {
      sectores: null,
      error: "No se pudieron cargar los sectores. Probá de nuevo en un momento.",
    };
  }

  const { data: categorias, error: errorCategorias } = await supabase
    .from("categorias")
    .select("sector_id")
    .eq("comercio_id", comercioId)
    .eq("activo", true);

  if (errorCategorias) {
    return {
      sectores: null,
      error: "No se pudieron cargar los sectores. Probá de nuevo en un momento.",
    };
  }

  const categoriasPorSector = new Map<string, number>();
  for (const { sector_id } of categorias) {
    categoriasPorSector.set(
      sector_id,
      (categoriasPorSector.get(sector_id) ?? 0) + 1,
    );
  }

  return {
    sectores: sectores.map((sector) => ({
      ...sector,
      categorias: categoriasPorSector.get(sector.id) ?? 0,
    })),
    error: null,
  };
}

export default async function PaginaSectores() {
  // Autorización propia, sin depender del menú: solo dueño.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }

  const resultado = await obtenerSectores(contexto.comercio.id);

  if (resultado.error !== null) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-extrabold">Sectores</h1>
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      </div>
    );
  }

  const { sectores } = resultado;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/app/carta"
            className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
          >
            ← Carta
          </Link>
          <h1 className="mt-1 text-lg font-extrabold">
            Sectores
          </h1>
        </div>
        <Boton href="/app/carta/sectores/nuevo" densidad="interna">
          Crear sector
        </Boton>
      </div>

      {sectores.length === 0 && (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          accion={
            <Boton href="/app/carta/sectores/nuevo" densidad="interna">
              Crear sector
            </Boton>
          }
        >
          Todavía no hay sectores cargados.
        </CajaDeEstado>
      )}

      {sectores.length > 0 && (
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
                  Categorías
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-suave">
              {sectores.map((sector) => {
                const hrefEditar = `/app/carta/sectores/${sector.id}`;
                return (
                  <tr key={sector.id} className="transition-colors hover:bg-crema">
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 font-medium transition-colors hover:text-esmalte"
                      >
                        {sector.nombre}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={hrefEditar} className="block px-4 py-3">
                        <Pastilla
                          tono={sector.activo ? "exito" : "neutro"}
                          densidad="interna"
                        >
                          {sector.activo ? "Activo" : "Inactivo"}
                        </Pastilla>
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta-suave"
                      >
                        {sector.categorias}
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
