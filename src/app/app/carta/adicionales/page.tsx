import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { crearClienteServidor } from "@/lib/supabase/server";

type AdicionalListado = {
  id: string;
  nombre: string;
  precioExtra: number;
  activo: boolean;
  productos: number;
};

type ResultadoAdicionales =
  | { adicionales: AdicionalListado[]; error: null }
  | { adicionales: null; error: string };

const formateadorPrecio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

/**
 * Adicionales del comercio más, de una consulta aparte a
 * `producto_adicionales`, en cuántos productos *alcanzables* está asignado
 * cada uno — no alcanza con que el producto esté activo: su categoría y el
 * sector de esa categoría (o el propio del producto, si lo pisa) también
 * tienen que estarlo, mismo criterio que carta_publica. Nada de una
 * consulta por fila.
 */
async function obtenerAdicionales(
  comercioId: string,
): Promise<ResultadoAdicionales> {
  const supabase = await crearClienteServidor();

  const { data: adicionales, error: errorAdicionales } = await supabase
    .from("adicionales")
    .select("id, nombre, precio_extra, activo")
    .eq("comercio_id", comercioId)
    .order("nombre", { ascending: true });

  if (errorAdicionales || !adicionales) {
    return {
      adicionales: null,
      error: "No se pudieron cargar los adicionales. Probá de nuevo en un momento.",
    };
  }

  const { data: asignaciones, error: errorAsignaciones } = await supabase
    .from("producto_adicionales")
    .select(
      "adicional_id, productos(activo, sector_id, categorias(activo, sector_id, sectores(activo)))",
    )
    .eq("comercio_id", comercioId);

  if (errorAsignaciones) {
    return {
      adicionales: null,
      error: "No se pudieron cargar los adicionales. Probá de nuevo en un momento.",
    };
  }

  const { data: sectores, error: errorSectores } = await supabase
    .from("sectores")
    .select("id, activo")
    .eq("comercio_id", comercioId);

  if (errorSectores) {
    return {
      adicionales: null,
      error: "No se pudieron cargar los adicionales. Probá de nuevo en un momento.",
    };
  }

  const sectorActivoPorId = new Map(
    sectores.map((sector) => [sector.id, sector.activo]),
  );

  const productosPorAdicional = new Map<string, number>();
  for (const asignacion of asignaciones) {
    const producto = asignacion.productos;
    const categoria = producto?.categorias;
    if (!producto?.activo || !categoria?.activo || !categoria.sectores?.activo) {
      continue;
    }
    const sectorEfectivo = producto.sector_id ?? categoria.sector_id;
    if (!(sectorActivoPorId.get(sectorEfectivo) ?? false)) continue;

    productosPorAdicional.set(
      asignacion.adicional_id,
      (productosPorAdicional.get(asignacion.adicional_id) ?? 0) + 1,
    );
  }

  return {
    adicionales: adicionales.map((adicional) => ({
      id: adicional.id,
      nombre: adicional.nombre,
      precioExtra: adicional.precio_extra,
      activo: adicional.activo,
      productos: productosPorAdicional.get(adicional.id) ?? 0,
    })),
    error: null,
  };
}

export default async function PaginaAdicionales() {
  // Autorización propia, sin depender del menú: solo dueño.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }

  const resultado = await obtenerAdicionales(contexto.comercio.id);

  if (resultado.error !== null) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-extrabold">Adicionales</h1>
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      </div>
    );
  }

  const { adicionales } = resultado;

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
            Adicionales
          </h1>
        </div>
        <Boton href="/app/carta/adicionales/nuevo" densidad="interna">
          Crear adicional
        </Boton>
      </div>

      {adicionales.length === 0 && (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          accion={
            <Boton href="/app/carta/adicionales/nuevo" densidad="interna">
              Crear adicional
            </Boton>
          }
        >
          Todavía no hay adicionales cargados.
        </CajaDeEstado>
      )}

      {adicionales.length > 0 && (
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
                  Precio extra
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
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-suave">
              {adicionales.map((adicional) => {
                const hrefEditar = `/app/carta/adicionales/${adicional.id}`;
                return (
                  <tr key={adicional.id} className="transition-colors hover:bg-crema">
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 font-medium transition-colors hover:text-esmalte"
                      >
                        {adicional.nombre}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta-suave"
                      >
                        {adicional.precioExtra === 0
                          ? "Sin cargo"
                          : formateadorPrecio.format(adicional.precioExtra)}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={hrefEditar} className="block px-4 py-3">
                        <Pastilla
                          tono={adicional.activo ? "exito" : "neutro"}
                          densidad="interna"
                        >
                          {adicional.activo ? "Activo" : "Inactivo"}
                        </Pastilla>
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta-suave"
                      >
                        {adicional.productos}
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
