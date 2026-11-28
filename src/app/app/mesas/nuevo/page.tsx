import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { crearClienteServidor } from "@/lib/supabase/server";

import { FormularioNuevaMesa } from "./formulario";

export default async function PaginaNuevaMesa() {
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

  const supabase = await crearClienteServidor();

  const { data: zonas } = await supabase
    .from("zonas")
    .select("id, nombre")
    .eq("comercio_id", contexto.comercio.id)
    .eq("activo", true)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  const zonasActivas = zonas ?? [];

  if (zonasActivas.length === 0) {
    return (
      <div className="space-y-6">
        <Link
          href="/app/mesas"
          className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
        >
          ← Mesas
        </Link>
        <h1 className="text-lg font-extrabold">
          Crear mesas
        </h1>
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          className="max-w-xl"
          accion={
            <Boton href="/app/mesas/zonas/nuevo" densidad="interna">
              Crear zona
            </Boton>
          }
        >
          Necesitás al menos una zona activa para crear una mesa.
        </CajaDeEstado>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/app/mesas"
        className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
      >
        ← Mesas
      </Link>
      <h1 className="text-lg font-extrabold">Crear mesas</h1>
      <FormularioNuevaMesa zonas={zonasActivas} />
    </div>
  );
}
