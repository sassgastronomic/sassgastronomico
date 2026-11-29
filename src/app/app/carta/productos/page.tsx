import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Interruptor } from "@/components/interruptor";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { crearClienteServidor } from "@/lib/supabase/server";

import { alternarSinStock, moverProducto } from "./acciones-listado";

type CategoriaCompleta = {
  id: string;
  nombre: string;
  activo: boolean;
  sectorNombre: string;
  sectorActivo: boolean;
};

type ProductoListado = {
  id: string;
  nombre: string;
  precio: number;
  activo: boolean;
  sinStock: boolean;
  sector: string;
  categoriaId: string;
};

type ResultadoProductos =
  | {
      categorias: CategoriaCompleta[];
      productosPorCategoria: Map<string, ProductoListado[]>;
      error: null;
    }
  | { categorias: null; productosPorCategoria: null; error: string };

const formateadorPrecio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

/**
 * Productos, agrupados por categoría (la lista de categorías —con el
 * nombre de su sector ya resuelto— la trae la página, para no repetir esa
 * consulta con la de las "pastillas" del filtro). Una sola consulta acá,
 * nada de una por fila. Si `categoriaId` viene, se filtra a esa sola
 * categoría.
 *
 * El sector que se muestra es siempre el de la categoría: un producto se
 * prepara en el sector de su categoría, sin excepción (decisión de
 * negocio, ver docs/SCHEMA.md) — no hace falta mirar el `sector_id` propio
 * del producto para nada acá.
 */
async function obtenerProductos(
  comercioId: string,
  categorias: CategoriaCompleta[],
  categoriaId: string | undefined,
): Promise<ResultadoProductos> {
  const supabase = await crearClienteServidor();

  const categoriasVisibles = categoriaId
    ? categorias.filter((c) => c.id === categoriaId)
    : categorias;

  let consultaProductos = supabase
    .from("productos")
    .select("id, nombre, precio, activo, sin_stock, orden, categoria_id")
    .eq("comercio_id", comercioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  if (categoriaId) {
    consultaProductos = consultaProductos.eq("categoria_id", categoriaId);
  }

  const { data: productos, error: errorProductos } = await consultaProductos;

  if (errorProductos || !productos) {
    return {
      categorias: null,
      productosPorCategoria: null,
      error: "No se pudieron cargar los productos. Probá de nuevo en un momento.",
    };
  }

  const sectorPorCategoria = new Map(
    categorias.map((c) => [c.id, c.sectorNombre]),
  );

  const productosPorCategoria = new Map<string, ProductoListado[]>();
  for (const producto of productos) {
    const sector = sectorPorCategoria.get(producto.categoria_id) ?? "—";

    const lista = productosPorCategoria.get(producto.categoria_id) ?? [];
    lista.push({
      id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      activo: producto.activo,
      sinStock: producto.sin_stock,
      sector,
      categoriaId: producto.categoria_id,
    });
    productosPorCategoria.set(producto.categoria_id, lista);
  }

  return {
    categorias: categoriasVisibles,
    productosPorCategoria,
    error: null,
  };
}

export default async function PaginaProductos({
  searchParams,
}: PageProps<"/app/carta/productos">) {
  // Autorización propia, sin depender del menú: solo dueño.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }

  const parametros = await searchParams;
  const categoriaFiltro =
    typeof parametros.categoria === "string" ? parametros.categoria : undefined;

  // Todas las categorías (para las "pastillas" del filtro y para agrupar
  // los productos), con el nombre de su sector embebido por la FK
  // `sector_id` (ver Relationships en src/types/database.ts), sin aplicar
  // el recorte todavía.
  const supabase = await crearClienteServidor();
  const { data: categoriasCrudo } = await supabase
    .from("categorias")
    .select("id, nombre, activo, sectores(nombre, activo)")
    .eq("comercio_id", contexto.comercio.id)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  const todasLasCategorias: CategoriaCompleta[] = (categoriasCrudo ?? []).map(
    (categoria) => ({
      id: categoria.id,
      nombre: categoria.nombre,
      activo: categoria.activo,
      sectorNombre: categoria.sectores?.nombre ?? "—",
      sectorActivo: categoria.sectores?.activo ?? false,
    }),
  );

  const resultado = await obtenerProductos(
    contexto.comercio.id,
    todasLasCategorias,
    categoriaFiltro,
  );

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
          <h1 className="mt-1 text-lg font-extrabold">Productos</h1>
        </div>
        <Boton
          href={
            categoriaFiltro
              ? `/app/carta/productos/nuevo?categoria=${categoriaFiltro}`
              : "/app/carta/productos/nuevo"
          }
          densidad="interna"
        >
          Crear producto
        </Boton>
      </div>

      <div className="flex flex-wrap gap-2">
        <Boton
          href="/app/carta/productos"
          densidad="interna"
          variante={!categoriaFiltro ? "primario" : "secundario"}
          aria-current={!categoriaFiltro ? "page" : undefined}
        >
          Todas
        </Boton>
        {(todasLasCategorias ?? []).map((categoria) => (
          <Boton
            key={categoria.id}
            href={`/app/carta/productos?categoria=${categoria.id}`}
            densidad="interna"
            variante={
              categoriaFiltro === categoria.id ? "primario" : "secundario"
            }
            aria-current={
              categoriaFiltro === categoria.id ? "page" : undefined
            }
          >
            {categoria.nombre}
            {!categoria.activo && " (inactiva)"}
          </Boton>
        ))}
      </div>

      {resultado.error !== null && (
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      )}

      {resultado.error === null && resultado.categorias.length === 0 && (
        <CajaDeEstado tono="vacio" densidad="interna">
          No hay categorías que coincidan con este filtro.
        </CajaDeEstado>
      )}

      {resultado.error === null &&
        resultado.categorias.map((categoria) => {
          const productos =
            resultado.productosPorCategoria.get(categoria.id) ?? [];

          return (
            <div key={categoria.id} className="space-y-3">
              <h2 className="text-sm font-bold text-tinta">
                {categoria.nombre}
                {!categoria.activo && (
                  <Pastilla tono="aviso" densidad="interna" className="ml-2">
                    Categoría inactiva
                  </Pastilla>
                )}
                {categoria.activo && !categoria.sectorActivo && (
                  <Pastilla tono="aviso" densidad="interna" className="ml-2">
                    Sector inactivo
                  </Pastilla>
                )}
              </h2>

              {productos.length === 0 ? (
                <p className="text-sm text-tinta-suave">
                  Todavía no hay productos en esta categoría.
                </p>
              ) : (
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
                          Precio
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
                          Stock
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
                      {productos.map((producto, indice) => {
                        const hrefEditar = `/app/carta/productos/${producto.id}`;
                        const esPrimero = indice === 0;
                        const esUltimo = indice === productos.length - 1;
                        return (
                          <tr key={producto.id} className="transition-colors hover:bg-crema">
                            <td className="p-0">
                              <Link
                                href={hrefEditar}
                                className="block px-4 py-3 font-medium transition-colors hover:text-esmalte"
                              >
                                {producto.nombre}
                              </Link>
                            </td>
                            <td className="p-0">
                              <Link
                                href={hrefEditar}
                                className="block px-4 py-3 text-tinta-suave"
                              >
                                {formateadorPrecio.format(producto.precio)}
                              </Link>
                            </td>
                            <td className="p-0">
                              <Link
                                href={hrefEditar}
                                className="block px-4 py-3 text-tinta-suave"
                              >
                                {producto.sector}
                              </Link>
                            </td>
                            <td className="p-0">
                              <Link href={hrefEditar} className="block px-4 py-3">
                                <Pastilla
                                  tono={producto.activo ? "exito" : "neutro"}
                                  densidad="interna"
                                >
                                  {producto.activo ? "Activo" : "Inactivo"}
                                </Pastilla>
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              <form
                                action={alternarSinStock.bind(null, producto.id)}
                              >
                                {/* Un estado que se alterna, así que es un
                                    `Interruptor` y no un `Boton`: el lector
                                    de pantalla anuncia "activado /
                                    desactivado" por el `aria-checked`, que
                                    con un botón no pasaba.

                                    La palabra es fija ("Sin stock") y no
                                    cambia con el estado, al revés de lo que
                                    hacía antes. Es lo que hace que el nombre
                                    accesible coincida con el texto visible:
                                    un interruptor se llama por lo que
                                    controla y su posición dice si está
                                    puesto. Lo que cambia es el tono —ámbar
                                    prendido, apagado si no— y la palanca. */}
                                <Interruptor
                                  densidad="interna"
                                  type="submit"
                                  prendido={producto.sinStock}
                                  tono="aviso"
                                >
                                  Sin stock
                                </Interruptor>
                              </form>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex gap-1">
                                <form
                                  action={moverProducto.bind(
                                    null,
                                    producto.id,
                                    "arriba",
                                  )}
                                >
                                  <Boton
                                    densidad="interna"
                                    variante="secundario"
                                    type="submit"
                                    disabled={esPrimero}
                                    aria-label={`Subir ${producto.nombre}`}
                                    icono={<span aria-hidden="true">↑</span>}
                                  />
                                </form>
                                <form
                                  action={moverProducto.bind(
                                    null,
                                    producto.id,
                                    "abajo",
                                  )}
                                >
                                  <Boton
                                    densidad="interna"
                                    variante="secundario"
                                    type="submit"
                                    disabled={esUltimo}
                                    aria-label={`Bajar ${producto.nombre}`}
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
        })}
    </div>
  );
}
