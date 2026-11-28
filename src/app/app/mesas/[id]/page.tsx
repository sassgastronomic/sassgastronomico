import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { crearClienteServidor } from "@/lib/supabase/server";

import { BloqueDeBorrado } from "../borrar";
import { FormularioEditarMesa } from "./formulario";
import { borrarMesa } from "./actions";

export default async function PaginaEditarMesa({
  params,
}: PageProps<"/app/mesas/[id]">) {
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

  // RLS: `mesas_leer` (es_miembro) ya lo permite; igual se filtra por
  // comercio_id acá para que un id de otro comercio dé 404, no un permiso
  // denegado ambiguo.
  const { data: mesa } = await supabase
    .from("mesas")
    .select("id, nombre, activo, zona_id")
    .eq("id", id)
    .eq("comercio_id", contexto.comercio.id)
    .single();

  if (!mesa) {
    notFound();
  }

  // Todas las zonas del comercio (no solo las activas): si la zona actual
  // de la mesa ya no está activa, tiene que poder seguir apareciendo
  // seleccionada en vez de romper el <select> — mismo criterio que el
  // sector de una categoría en /app/carta.
  const { data: zonas } = await supabase
    .from("zonas")
    .select("id, nombre, activo")
    .eq("comercio_id", contexto.comercio.id)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  // Una zona inactiva arrastra su estado a todas sus mesas
  // (actualizar_zona_con_mesas): no tiene sentido dejar editar una mesa
  // individual mientras herede "Inactiva" de la zona — hay que activar la
  // zona primero.
  const zonaDeLaMesa = zonas?.find((zona) => zona.id === mesa.zona_id);
  if (zonaDeLaMesa && !zonaDeLaMesa.activo) {
    redirect("/app/mesas?zona_inactiva=1");
  }

  // Dos preguntas distintas sobre la misma tabla, y conviene no
  // confundirlas:
  //
  //   * ¿tiene una cuenta **abierta** ahora? → no se puede *desactivar*
  //   * ¿tuvo **alguna** cuenta, abierta o cerrada? → no se puede *borrar*
  //
  // Las dos son solo para la pantalla: los bloqueos reales están en la
  // Server Action y en `borrar_mesa` respectivamente.
  //
  // Un solo viaje para las dos: se traen los estados y se cuentan en
  // memoria, que son pocas filas por mesa.
  const { data: cuentas } = await supabase
    .from("cuentas")
    .select("estado")
    .eq("mesa_id", id)
    .eq("comercio_id", contexto.comercio.id);

  const cuentasDeLaMesa = cuentas ?? [];
  const tieneCuentaAbierta = cuentasDeLaMesa.some(
    (cuenta) => cuenta.estado === "abierta",
  );
  const cantidadDeCuentas = cuentasDeLaMesa.length;

  return (
    <div className="space-y-6">
      <Link
        href="/app/mesas"
        className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
      >
        ← Mesas
      </Link>
      <h1 className="text-lg font-extrabold">{mesa.nombre}</h1>
      <FormularioEditarMesa
        mesa={mesa}
        zonas={zonas ?? []}
        tieneCuentaAbierta={tieneCuentaAbierta}
      />
      <BloqueDeBorrado
        titulo="Borrar la mesa"
        diferencia="Desactivarla la saca del salón pero la conserva, con todo su historial. Borrarla la elimina para siempre, y solo se puede mientras no haya tenido ninguna cuenta."
        etiquetaBoton="Borrar la mesa"
        tituloConfirmacion={`¿Borrar "${mesa.nombre}"?`}
        advertencia="La mesa desaparece del salón y de la lista. No afecta a ninguna otra mesa ni a la zona."
        bloqueo={
          cantidadDeCuentas > 0
            ? `Esta mesa ya se usó: tiene ${cantidadDeCuentas} cuenta${cantidadDeCuentas === 1 ? "" : "s"} registrada${cantidadDeCuentas === 1 ? "" : "s"}. Desactivala en vez de borrarla.`
            : null
        }
        onBorrar={borrarMesa.bind(null, mesa.id)}
      />
    </div>
  );
}
