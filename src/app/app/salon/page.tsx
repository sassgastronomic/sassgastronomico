import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { IconoAtencion, IconoMesa } from "@/components/iconos";
import { Pastilla } from "@/components/pastilla";
import { obtenerCajaAbierta } from "@/lib/caja/caja";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { obtenerZonasConMesas } from "@/lib/salon/mesas";
import { crearClienteServidor } from "@/lib/supabase/server";

import { ActualizarEnVivo } from "./actualizar-en-vivo";
import { ListadoSalon, type ZonaSalon } from "./listado";

const MENSAJE_ERROR: Record<string, string> = {
  mesa_ocupada:
    "Esa mesa ya la abrió otro mozo justo ahora. Se actualizó la pantalla.",
  mesa_no_disponible: "Esa mesa ya no está disponible.",
  no_se_pudo_abrir: "No se pudo abrir la mesa. Probá de nuevo.",
  sin_cuenta: "Esa mesa ya no tiene una cuenta abierta: puede que la hayan cerrado.",
};

/**
 * Las zonas con sus mesas (`@/lib/salon/mesas`, compartido con
 * /app/qr/[codigo]) más lo que esta pantalla necesita de propio: cuántos
 * ítems tiene cada cuenta listos para llevar. Una consulta más, de tamaño
 * fijo, nada de una por mesa.
 */
async function obtenerZonasParaAtender(
  comercioId: string,
): Promise<ZonaSalon[]> {
  const zonas = await obtenerZonasConMesas(comercioId);

  const cuentaIds = zonas
    .flatMap((zona) => zona.mesas)
    .map((mesa) => mesa.cuenta?.id)
    .filter((id): id is string => id !== undefined);

  // Ítems listos (cocina ya los terminó) de pedidos confirmados de las
  // cuentas abiertas. Se cuentan unidades, no líneas: "2× Lomito" son dos
  // platos para llevar.
  const supabase = await crearClienteServidor();
  const { data: listos } =
    cuentaIds.length > 0
      ? await supabase
          .from("pedido_items")
          .select("cantidad, pedidos!inner(cuenta_id, estado)")
          .eq("comercio_id", comercioId)
          .eq("estado", "listo")
          .eq("pedidos.estado", "confirmado")
          .in("pedidos.cuenta_id", cuentaIds)
      : { data: [] };

  const listosPorCuenta = new Map<string, number>();
  for (const item of listos ?? []) {
    const cuentaId = item.pedidos.cuenta_id;
    if (!cuentaId) continue;
    listosPorCuenta.set(
      cuentaId,
      (listosPorCuenta.get(cuentaId) ?? 0) + item.cantidad,
    );
  }

  return zonas.map((zona) => ({
    id: zona.id,
    nombre: zona.nombre,
    mesas: zona.mesas.map((mesa) => ({
      id: mesa.id,
      nombre: mesa.nombre,
      cuenta:
        mesa.cuenta === null
          ? null
          : {
              abiertaEn: mesa.cuenta.abiertaEn,
              listos: listosPorCuenta.get(mesa.cuenta.id) ?? 0,
            },
    })),
  }));
}

export default async function PaginaSalon({
  searchParams,
}: PageProps<"/app/salon">) {
  // Autorización propia, sin depender del menú: dueño o mozo, con plan que
  // incluya salón.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio" && contexto.rol !== "mozo") {
    redirect("/app");
  }
  if (!planPermiteSalon(contexto.comercio.plan)) {
    redirect("/app");
  }

  const parametros = await searchParams;
  const codigoError =
    typeof parametros.error === "string" ? parametros.error : undefined;

  const zonas = await obtenerZonasParaAtender(contexto.comercio.id);
  const cajaAbierta = (await obtenerCajaAbierta(contexto.comercio.id)) !== null;

  // "caja_cerrada" no se muestra como error: si sigue cerrada ya está el
  // aviso fijo de abajo, y si la abrieron mientras tanto, quedó viejo.
  const mensajeError =
    codigoError && codigoError !== "caja_cerrada"
      ? MENSAJE_ERROR[codigoError]
      : undefined;

  // Lo primero que mira el mozo al entrar: qué tiene para llevar. Va
  // arriba de las zonas (que pueden estar plegadas) para que nunca quede
  // escondido.
  const mesasConListos = zonas.flatMap((zona) =>
    zona.mesas.filter((mesa) => (mesa.cuenta?.listos ?? 0) > 0),
  );

  return (
    <div className="space-y-6 pb-8">
      <ActualizarEnVivo comercioId={contexto.comercio.id} />

      <h1 className="font-display text-display-sm uppercase">Atender mesas</h1>

      {mesasConListos.length > 0 && (
        <section aria-labelledby="titulo-para-llevar" className="space-y-2">
          <h2
            id="titulo-para-llevar"
            className="text-sm font-bold text-atencion-texto"
          >
            Listo para llevar
          </h2>
          {/* Eran links pintados enteros de azul. Ahora son botones
              secundarios con la cuenta en una pastilla sólida: el azul
              sigue siendo el único sólido de la pantalla, así que salta
              igual, y de paso no hay cuatro rectángulos de color
              compitiendo con el listado de abajo. */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {mesasConListos.map((mesa) => (
              <Boton
                key={mesa.id}
                href={`/app/salon/${mesa.id}`}
                densidad="operativa"
                variante="secundario"
                ancho="lleno"
                icono={<IconoMesa densidad="operativa" />}
              >
                {mesa.nombre}
                <Pastilla
                  tono="atencion"
                  densidad="operativa"
                  intensidad="solido"
                  className="tabular-nums"
                >
                  {mesa.cuenta?.listos} para llevar
                </Pastilla>
              </Boton>
            ))}
          </div>
        </section>
      )}

      {/* Sin caja no se abren mesas ni se cargan rondas (la base lo
          rechaza). El mozo no puede abrirla: se lo pide al mostrador. Se
          actualiza solo cuando la abren (ActualizarEnVivo escucha cajas). */}
      {!cajaAbierta && (
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="La caja no está abierta"
          icono={<IconoAtencion densidad="operativa" />}
        >
          Pedile al mostrador que la abra para empezar a atender mesas.
        </CajaDeEstado>
      )}

      {mensajeError && (
        <CajaDeEstado tono="aviso" densidad="operativa">
          {mensajeError}
        </CajaDeEstado>
      )}

      {zonas.length === 0 && (
        <CajaDeEstado tono="vacio" densidad="operativa">
          No hay mesas activas para atender todavía.
        </CajaDeEstado>
      )}

      {zonas.length > 0 && (
        <ListadoSalon
          cajaAbierta={cajaAbierta}
          zonas={zonas}
          comercioId={contexto.comercio.id}
          usuarioId={contexto.usuario.id}
        />
      )}
    </div>
  );
}
