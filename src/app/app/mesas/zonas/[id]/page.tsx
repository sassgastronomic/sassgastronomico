import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { crearClienteServidor } from "@/lib/supabase/server";

import { BloqueDeBorrado } from "../../borrar";
import { FormularioEditarZona } from "./formulario";
import { borrarZona } from "./actions";

export default async function PaginaEditarZona({
  params,
}: PageProps<"/app/mesas/zonas/[id]">) {
  const { id } = await params;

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

  // RLS: `zonas_leer` (es_miembro) ya lo permite; igual se filtra por
  // comercio_id acá para que un id de otro comercio dé 404, no un permiso
  // denegado ambiguo.
  const { data: zona } = await supabase
    .from("zonas")
    .select("id, nombre, activo")
    .eq("id", id)
    .eq("comercio_id", contexto.comercio.id)
    .single();

  if (!zona) {
    notFound();
  }

  // Las mesas de la zona contestan dos preguntas distintas:
  //
  //   * si alguna tiene una cuenta abierta ahora → no se puede *desactivar*
  //   * si hay aunque sea una, activa o inactiva → no se puede *borrar*
  //
  // Las dos son solo para la pantalla: los bloqueos reales están en la
  // Server Action y en `borrar_zona` respectivamente. Mismo criterio que
  // mesas/[id]/page.tsx.
  const { data: mesasZona } = await supabase
    .from("mesas")
    .select("id")
    .eq("zona_id", id)
    .eq("comercio_id", contexto.comercio.id);

  let tieneCuentaAbierta = false;
  const idsMesas = (mesasZona ?? []).map((mesa) => mesa.id);
  if (idsMesas.length > 0) {
    const { data: cuentaAbierta } = await supabase
      .from("cuentas")
      .select("id")
      .in("mesa_id", idsMesas)
      .eq("comercio_id", contexto.comercio.id)
      .eq("estado", "abierta")
      .limit(1)
      .maybeSingle();
    tieneCuentaAbierta = cuentaAbierta !== null;
  }

  return (
    <div className="space-y-6">
      <Link
        href="/app/mesas/zonas"
        className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
      >
        ← Zonas
      </Link>
      <h1 className="text-lg font-extrabold">{zona.nombre}</h1>
      <FormularioEditarZona zona={zona} tieneCuentaAbierta={tieneCuentaAbierta} />
      <BloqueDeBorrado
        titulo="Borrar la zona"
        diferencia="Desactivarla apaga también todas sus mesas, pero no pierde nada. Borrarla la elimina para siempre, y solo se puede si no le queda ninguna mesa: no se borra nada en cascada."
        etiquetaBoton="Borrar la zona"
        tituloConfirmacion={`¿Borrar "${zona.nombre}"?`}
        advertencia="La zona desaparece de la lista. Ninguna mesa se toca, porque no queda ninguna."
        bloqueo={
          idsMesas.length > 0
            ? `Esta zona tiene ${idsMesas.length} mesa${idsMesas.length === 1 ? "" : "s"}. Movelas a otra zona o borralas antes de borrar la zona.`
            : null
        }
        onBorrar={borrarZona.bind(null, zona.id)}
      />
    </div>
  );
}
