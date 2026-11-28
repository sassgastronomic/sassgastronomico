import Link from "next/link";
import { notFound } from "next/navigation";

import { CajaDeEstado } from "@/components/caja-de-estado";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { formatearFecha } from "@/lib/fechas";
import { crearClienteServidor } from "@/lib/supabase/server";

import { FormularioEditarComercio } from "./formulario";

export default async function PaginaEditarComercio({
  params,
}: PageProps<"/admin/comercios/[id]">) {
  const { id } = await params;

  const supabase = await crearClienteServidor();

  // RLS: `comercios_admin` exige `es_admin()`. Un id inexistente o mal
  // formado (no-UUID) también cae en `!comercio` → 404, no hace falta
  // distinguir el motivo acá.
  const { data: comercio } = await supabase
    .from("comercios")
    .select(
      "id, nombre, slug, plan, estado, limite_usuarios, whatsapp, zona_horaria",
    )
    .eq("id", id)
    .single();

  if (!comercio) {
    notFound();
  }

  // El dueño, con su perfil embebido por la FK `perfil_id` (misma relación
  // declarada en src/types/database.ts) — una sola consulta, sin service_role:
  // `perfiles` ya es legible por un admin vía RLS (`perfiles_propio`).
  // `.limit(1)` + `.maybeSingle()` en vez de `.single()`: no encontrar dueño
  // es un caso válido (falló un rollback), no un error.
  const { data: duenio, error: errorDuenio } = await supabase
    .from("miembros")
    .select("creado_en, perfiles(nombre, email)")
    .eq("comercio_id", comercio.id)
    .eq("rol", "duenio")
    .order("creado_en", { ascending: true })
    .limit(1)
    .maybeSingle();

  return (
    <div className="space-y-6">
      <Link
        href="/admin"
        className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
      >
        ← Comercios
      </Link>

      <div>
        <h1 className="text-lg font-extrabold">{comercio.nombre}</h1>
        <p className="text-sm text-tinta-suave">
          <span className="font-codigo">/{comercio.slug}</span> (el slug no se
          puede editar)
        </p>
      </div>

      <Tarjeta as="section" densidad="interna" className="max-w-xl">
        <h2 className="mb-4 text-sm font-bold text-tinta">Dueño</h2>

        {errorDuenio ? (
          <CajaDeEstado tono="error" densidad="interna">
            No se pudo cargar el dueño. Probá de nuevo en un momento.
          </CajaDeEstado>
        ) : duenio?.perfiles ? (
          <dl className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-tinta-suave">Nombre</dt>
              <dd className="text-tinta">{duenio.perfiles.nombre}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-tinta-suave">Email</dt>
              <dd className="text-tinta">{duenio.perfiles.email ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-tinta-suave">Miembro desde</dt>
              <dd className="text-tinta">
                {formatearFecha(duenio.creado_en, comercio.zona_horaria)}
              </dd>
            </div>
          </dl>
        ) : (
          <Pastilla tono="aviso" densidad="interna">
            Sin dueño asignado
          </Pastilla>
        )}
      </Tarjeta>

      <FormularioEditarComercio comercio={comercio} />
    </div>
  );
}
