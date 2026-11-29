import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { crearClienteServidor } from "@/lib/supabase/server";

import { FormularioNuevoProducto } from "./formulario";

export default async function PaginaNuevoProducto({
  searchParams,
}: PageProps<"/app/carta/productos/nuevo">) {
  // Autorización propia, sin depender del menú: solo dueño.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }

  const parametros = await searchParams;
  const categoriaParametro =
    typeof parametros.categoria === "string" ? parametros.categoria : undefined;

  const supabase = await crearClienteServidor();

  // El nombre del sector viene embebido por la FK `sector_id` de
  // categorías (ver Relationships en src/types/database.ts): un producto
  // siempre se prepara ahí, no hace falta traer sectores aparte.
  const { data: categorias } = await supabase
    .from("categorias")
    .select("id, nombre, sectores(nombre)")
    .eq("comercio_id", contexto.comercio.id)
    .eq("activo", true)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  const categoriasActivas = (categorias ?? []).map((categoria) => ({
    id: categoria.id,
    nombre: categoria.nombre,
    sectorNombre: categoria.sectores?.nombre ?? "—",
  }));

  if (categoriasActivas.length === 0) {
    return (
      <div className="space-y-6">
        <Link
          href="/app/carta/productos"
          className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
        >
          ← Productos
        </Link>
        <h1 className="text-lg font-extrabold">Crear producto</h1>
        {/* Vacío de pantalla (sección 4.3): ocupa el lugar del formulario
            que no se puede mostrar, así que lleva caja punteada y la acción
            que desbloquea el camino. */}
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          className="max-w-xl"
          accion={
            <Boton href="/app/carta/categorias" densidad="interna">
              Ir a Categorías
            </Boton>
          }
        >
          Necesitás al menos una categoría activa para crear un producto.
        </CajaDeEstado>
      </div>
    );
  }

  const categoriaPreseleccionada =
    categoriaParametro &&
    categoriasActivas.some((categoria) => categoria.id === categoriaParametro)
      ? categoriaParametro
      : (categoriasActivas[0]?.id ?? "");

  return (
    <div className="space-y-6">
      <Link
        href="/app/carta/productos"
        className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
      >
        ← Productos
      </Link>
      <h1 className="text-lg font-extrabold">Crear producto</h1>
      <FormularioNuevoProducto
        categorias={categoriasActivas}
        categoriaPreseleccionada={categoriaPreseleccionada}
      />
    </div>
  );
}
