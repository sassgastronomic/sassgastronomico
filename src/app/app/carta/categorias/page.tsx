import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { crearClienteServidor } from "@/lib/supabase/server";

import { moverCategoria } from "./acciones-orden";

type CategoriaListado = {
  id: string;
  nombre: string;
  activo: boolean;
  sector: string;
  sectorActivo: boolean;
  productos: number;
};

type ResultadoCategorias =
  | { categorias: CategoriaListado[]; error: null }
  | { categorias: null; error: string };

/**
 * Categorías del comercio (con el nombre de su sector embebido por la FK
 * `sector_id`) más, de una consulta aparte a `productos`, cuántos
 * productos activos tiene cada una (nada de una consulta por fila).
 */
async function obtenerCategorias(comercioId: string): Promise<ResultadoCategorias> {
  const supabase = await crearClienteServidor();

  const { data: categorias, error: errorCategorias } = await supabase
    .from("categorias")
    .select("id, nombre, activo, sectores(nombre, activo)")
    .eq("comercio_id", comercioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  if (errorCategorias || !categorias) {
    return {
      categorias: null,
      error: "No se pudieron cargar las categorías. Probá de nuevo en un momento.",
    };
  }

  const { data: productos, error: errorProductos } = await supabase
    .from("productos")
    .select("categoria_id")
    .eq("comercio_id", comercioId)
    .eq("activo", true);

  if (errorProductos) {
    return {
      categorias: null,
      error: "No se pudieron cargar las categorías. Probá de nuevo en un momento.",
    };
  }

  const productosPorCategoria = new Map<string, number>();
  for (const { categoria_id } of productos) {
    productosPorCategoria.set(
      categoria_id,
      (productosPorCategoria.get(categoria_id) ?? 0) + 1,
    );
  }

  return {
    categorias: categorias.map((categoria) => ({
      id: categoria.id,
      nombre: categoria.nombre,
      activo: categoria.activo,
      sector: categoria.sectores?.nombre ?? "—",
      sectorActivo: categoria.sectores?.activo ?? false,
      productos: productosPorCategoria.get(categoria.id) ?? 0,
    })),
    error: null,
  };
}

export default async function PaginaCategorias() {
  // Autorización propia, sin depender del menú: solo dueño.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }

  const resultado = await obtenerCategorias(contexto.comercio.id);

  if (resultado.error !== null) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-extrabold">Categorías</h1>
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      </div>
    );
  }

  const { categorias } = resultado;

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
          <h1 className="mt-1 text-lg font-extrabold">Categorías</h1>
        </div>
        <Boton href="/app/carta/categorias/nuevo" densidad="interna">
          Crear categoría
        </Boton>
      </div>

      {categorias.length === 0 && (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          accion={
            <Boton href="/app/carta/categorias/nuevo" densidad="interna">
              Crear categoría
            </Boton>
          }
        >
          Todavía no hay categorías cargadas.
        </CajaDeEstado>
      )}

      {categorias.length > 0 && (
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
                  Sector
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
                  Productos
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Orden
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-suave">
              {categorias.map((categoria, indice) => {
                const hrefEditar = `/app/carta/categorias/${categoria.id}`;
                const esPrimera = indice === 0;
                const esUltima = indice === categorias.length - 1;
                return (
                  <tr key={categoria.id} className="transition-colors hover:bg-crema">
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 font-medium transition-colors hover:text-esmalte"
                      >
                        {categoria.nombre}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta-suave"
                      >
                        {categoria.sector}
                        {!categoria.sectorActivo && (
                          <Pastilla
                            tono="aviso"
                            densidad="interna"
                            className="ml-2"
                          >
                            Sector inactivo
                          </Pastilla>
                        )}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={hrefEditar} className="block px-4 py-3">
                        <Pastilla
                          tono={categoria.activo ? "exito" : "neutro"}
                          densidad="interna"
                        >
                          {categoria.activo ? "Activa" : "Inactiva"}
                        </Pastilla>
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta-suave"
                      >
                        {categoria.productos}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <form
                          action={moverCategoria.bind(
                            null,
                            categoria.id,
                            "arriba",
                          )}
                        >
                          <Boton
                            densidad="interna"
                            variante="secundario"
                            type="submit"
                            disabled={esPrimera}
                            aria-label={`Subir ${categoria.nombre}`}
                            icono={<span aria-hidden="true">↑</span>}
                          />
                        </form>
                        <form
                          action={moverCategoria.bind(
                            null,
                            categoria.id,
                            "abajo",
                          )}
                        >
                          <Boton
                            densidad="interna"
                            variante="secundario"
                            type="submit"
                            disabled={esUltima}
                            aria-label={`Bajar ${categoria.nombre}`}
                            icono={<span aria-hidden="true">↓</span>}
                          />
                        </form>
                      </div>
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
