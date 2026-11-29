import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { crearClienteServidor } from "@/lib/supabase/server";

import { FormularioNuevaCategoria } from "./formulario";

export default async function PaginaNuevaCategoria() {
  // Autorización propia, sin depender del menú: solo dueño.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }

  const supabase = await crearClienteServidor();
  const { data: sectores } = await supabase
    .from("sectores")
    .select("id, nombre")
    .eq("comercio_id", contexto.comercio.id)
    .eq("activo", true)
    .order("orden", { ascending: true });

  const sectoresActivos = sectores ?? [];

  return (
    <div className="space-y-6">
      <Link
        href="/app/carta/categorias"
        className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
      >
        ← Categorías
      </Link>
      <h1 className="text-lg font-extrabold">Crear categoría</h1>

      {sectoresActivos.length === 0 ? (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          className="max-w-xl"
          accion={
            <Boton href="/app/carta/sectores" densidad="interna">
              Ir a Sectores
            </Boton>
          }
        >
          Necesitás al menos un sector activo para crear una categoría.
        </CajaDeEstado>
      ) : (
        <FormularioNuevaCategoria sectores={sectoresActivos} />
      )}
    </div>
  );
}
