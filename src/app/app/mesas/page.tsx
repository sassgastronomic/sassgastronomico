import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { origenDelRequest } from "@/lib/landing/link";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { crearClienteServidor } from "@/lib/supabase/server";

import { InterruptorQrMesa } from "./interruptor-qr";
import { ListadoMesas, type MesaListado, type ZonaConMesas } from "./listado";

type ResultadoMesas =
  | { zonas: ZonaConMesas[]; error: null }
  | { zonas: null; error: string };

/**
 * Zonas del comercio (todas, no solo las activas: una zona desactivada con
 * mesas igual tiene que poder verse) más sus mesas agrupadas, más — de una
 * consulta aparte a `cuentas` — cuáles tienen una cuenta abierta ahora
 * mismo. Tres consultas de tamaño fijo, nada de una por fila ni por zona.
 */
async function obtenerMesasPorZona(comercioId: string): Promise<ResultadoMesas> {
  const supabase = await crearClienteServidor();

  const { data: zonas, error: errorZonas } = await supabase
    .from("zonas")
    .select("id, nombre, activo")
    .eq("comercio_id", comercioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  if (errorZonas || !zonas) {
    return {
      zonas: null,
      error: "No se pudieron cargar las mesas. Probá de nuevo en un momento.",
    };
  }

  const { data: mesas, error: errorMesas } = await supabase
    .from("mesas")
    .select("id, nombre, activo, zona_id")
    .eq("comercio_id", comercioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  if (errorMesas || !mesas) {
    return {
      zonas: null,
      error: "No se pudieron cargar las mesas. Probá de nuevo en un momento.",
    };
  }

  const { data: cuentasAbiertas, error: errorCuentas } = await supabase
    .from("cuentas")
    .select("mesa_id")
    .eq("comercio_id", comercioId)
    .eq("estado", "abierta");

  if (errorCuentas) {
    return {
      zonas: null,
      error: "No se pudieron cargar las mesas. Probá de nuevo en un momento.",
    };
  }

  const mesasConCuentaAbierta = new Set(
    (cuentasAbiertas ?? []).map((cuenta) => cuenta.mesa_id),
  );

  const mesasPorZona = new Map<string, MesaListado[]>();
  for (const mesa of mesas) {
    const lista = mesasPorZona.get(mesa.zona_id) ?? [];
    lista.push({
      id: mesa.id,
      nombre: mesa.nombre,
      activo: mesa.activo,
      tieneCuentaAbierta: mesasConCuentaAbierta.has(mesa.id),
    });
    mesasPorZona.set(mesa.zona_id, lista);
  }

  return {
    zonas: zonas.map((zona) => ({
      id: zona.id,
      nombre: zona.nombre,
      activo: zona.activo,
      mesas: mesasPorZona.get(zona.id) ?? [],
    })),
    error: null,
  };
}

export default async function PaginaMesas({
  searchParams,
}: PageProps<"/app/mesas">) {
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

  const parametros = await searchParams;
  const zonaInactiva = parametros.zona_inactiva === "1";

  const resultado = await obtenerMesasPorZona(contexto.comercio.id);

  if (resultado.error !== null) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-extrabold">Mesas</h1>
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      </div>
    );
  }

  const { zonas } = resultado;
  const hayAlgunaMesa = zonas.some((zona) => zona.mesas.length > 0);
  // Zona inactiva y sin mesas: no aporta nada mostrarla.
  const zonasVisibles = zonas.filter(
    (zona) => zona.activo || zona.mesas.length > 0,
  );

  return (
    <div className="space-y-6">
      {zonaInactiva && (
        <p className="rounded-interna border-aviso-texto borde-interna bg-aviso-suave px-4 py-3 text-sm text-aviso-texto">
          Esa mesa pertenece a una zona inactiva: activá la zona para poder
          editarla.
        </p>
      )}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-lg font-extrabold">Mesas</h1>
        <div className="flex gap-2">
          <Boton href="/app/mesas/zonas" densidad="interna" variante="secundario">
            Zonas
          </Boton>
          <Boton href="/app/mesas/nuevo" densidad="interna">
            Crear mesas
          </Boton>
        </div>
      </div>

      {zonas.length === 0 && (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          accion={
            <Boton href="/app/mesas/zonas/nuevo" densidad="interna">
              Crear zona
            </Boton>
          }
        >
          Todavía no hay zonas cargadas. Creá una para poder cargar mesas.
        </CajaDeEstado>
      )}

      {zonas.length > 0 && !hayAlgunaMesa && (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          accion={
            <Boton href="/app/mesas/nuevo" densidad="interna">
              Crear mesas
            </Boton>
          }
        >
          Todavía no hay mesas cargadas.
        </CajaDeEstado>
      )}

      {zonasVisibles.length > 0 && <ListadoMesas zonas={zonasVisibles} />}

      {/* Configuración del salón, debajo de las mesas: es lo que el dueño
          toca una vez, no todos los días. */}
      <InterruptorQrMesa
        activo={contexto.comercio.qr_mesa_activo}
        linkMesa={`${await origenDelRequest()}/${contexto.comercio.slug}/mesa`}
      />
    </div>
  );
}
