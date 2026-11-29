import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Tarjeta } from "@/components/tarjeta";
import { cerrarSesion } from "@/lib/auth/actions";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteTakeAway } from "@/lib/comercios/validacion";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { PlanComercio, RolMiembro } from "@/types/database";

import { MenuApp, type ItemMenu } from "./menu";

const ETIQUETA_ROL: Record<RolMiembro, string> = {
  duenio: "Dueño",
  mostrador: "Mostrador",
  mozo: "Mozo",
  sector: "Sector",
};

type SectorVisible = { id: string; nombre: string };

/**
 * Arma las secciones visibles para este rol y plan (docs/SCHEMA.md, "Roles"
 * y "Planes"). Una entrada de menú por sector visible: el dueño ve todos
 * los sectores activos del comercio; un rol `sector` ve solo los que tiene
 * asignados en `miembro_sectores` (ver src/lib/comercio/contexto.ts). Ya no
 * hay "Cocina"/"Barra" fijos ni se matchea por nombre de sector.
 */
function construirSecciones({
  rol,
  plan,
  qrMesaActivo,
  sectoresVisibles,
}: {
  rol: RolMiembro;
  plan: PlanComercio;
  qrMesaActivo: boolean;
  sectoresVisibles: SectorVisible[];
}): ItemMenu[] {
  const secciones: ItemMenu[] = [];

  if (rol === "duenio") {
    secciones.push({ href: "/app/carta", etiqueta: "Carta" });
  }

  // La caja: dueño y mostrador, en cualquier plan (sin caja abierta el
  // local no opera).
  if (rol === "duenio" || rol === "mostrador") {
    secciones.push({ href: "/app/caja", etiqueta: "Caja" });
  }

  // Los pedidos online (mostrador): solo con un plan que tenga take away.
  // En plan salón no hay landing, y el mostrador ahí todavía no tiene
  // pantalla propia.
  if (
    planPermiteTakeAway(plan) &&
    (rol === "duenio" || rol === "mostrador")
  ) {
    secciones.push({ href: "/app/pedidos", etiqueta: "Pedidos online" });
  }

  // Dos pantallas de mesas, para dos tareas distintas: "Atender mesas" es
  // operativa (abrir cuentas, ver quién está ocupado) y la usa también el
  // mozo; "Configurar mesas" es administración (crear zonas y mesas,
  // activar/desactivar) y es solo del dueño — antes había una sola entrada
  // de menú ("Mesas") que apuntaba a la de administración pero se mostraba
  // también al mozo, que al entrar rebotaba (la página ya exigía
  // rol === "duenio").
  if (
    (plan === "salon" || plan === "completo") &&
    (rol === "duenio" || rol === "mozo")
  ) {
    secciones.push({ href: "/app/salon", etiqueta: "Atender mesas" });
  }

  // Escribir a mano el código del cliente. Solo aparece con el pedido por
  // QR prendido: sin eso no hay códigos que cargar. El camino normal es
  // escanear el QR con la cámara (lleva directo a /app/qr/[codigo]); esta
  // entrada es para cuando la cámara no quiere leer la pantalla del
  // cliente, que es por lo que esa pantalla le muestra el código escrito.
  if (
    (plan === "salon" || plan === "completo") &&
    (rol === "duenio" || rol === "mozo") &&
    qrMesaActivo
  ) {
    secciones.push({ href: "/app/qr", etiqueta: "Código QR" });
  }

  if ((plan === "salon" || plan === "completo") && rol === "duenio") {
    secciones.push({ href: "/app/mesas", etiqueta: "Configurar mesas" });
  }

  for (const sector of sectoresVisibles) {
    secciones.push({
      href: `/app/sector/${sector.id}`,
      etiqueta: sector.nombre,
    });
  }

  if (rol === "duenio") {
    secciones.push({ href: "/app/usuarios", etiqueta: "Usuarios" });
  }

  return secciones;
}

export default async function LayoutApp({ children }: LayoutProps<"/app">) {
  const contexto = await obtenerContextoComercio();

  if (contexto.tipo === "sin_membresia") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-crema px-4">
        <Tarjeta densidad="interna" className="w-full max-w-sm text-center">
          <h1 className="mb-2 text-lg font-extrabold">
            Todavía no formás parte de ningún comercio
          </h1>
          <p className="mb-6 text-sm text-tinta-suave">
            Tu cuenta no tiene ninguna membresía activa. Si esto es un error,
            pedile al dueño de tu comercio (o al administrador) que te dé de
            alta.
          </p>
          <form action={cerrarSesion}>
            <Boton densidad="interna" type="submit" ancho="lleno">
              Cerrar sesión
            </Boton>
          </form>
        </Tarjeta>
      </main>
    );
  }

  if (contexto.tipo === "suspendido") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-crema px-4">
        <CajaDeEstado
          tono="aviso"
          densidad="interna"
          titulo="Servicio suspendido"
          className="w-full max-w-sm"
          accion={
            <form action={cerrarSesion}>
              <Boton densidad="interna" type="submit" ancho="lleno">
                Cerrar sesión
              </Boton>
            </form>
          }
        >
          {contexto.comercio.nombre} tiene el servicio suspendido. Contactate
          con el administrador de la plataforma para reactivarlo.
        </CajaDeEstado>
      </main>
    );
  }

  const { comercio, rol, usuario, sectoresAsignados } = contexto;

  // Sectores visibles en el menú: todos los activos del comercio si es
  // dueño, o los que tiene asignados en miembro_sectores si es rol
  // 'sector' (ya vienen en el contexto, sin consulta aparte).
  let sectoresVisibles: SectorVisible[] = [];

  if (rol === "duenio") {
    const supabase = await crearClienteServidor();
    const { data: sectores } = await supabase
      .from("sectores")
      .select("id, nombre")
      .eq("comercio_id", comercio.id)
      .eq("activo", true)
      .order("orden", { ascending: true });
    sectoresVisibles = sectores ?? [];
  } else if (rol === "sector") {
    sectoresVisibles = sectoresAsignados;
  }

  const secciones = construirSecciones({
    rol,
    plan: comercio.plan,
    qrMesaActivo: comercio.qr_mesa_activo,
    sectoresVisibles,
  });

  return (
    <div className="flex min-h-screen flex-col bg-crema">
      <header className="borde-b-interna border-borde-suave bg-papel">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <p className="truncate text-sm font-bold text-tinta">
            {comercio.nombre}
          </p>
          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="text-sm text-tinta">{usuario.nombre}</p>
              <p className="text-xs text-tinta-suave">{ETIQUETA_ROL[rol]}</p>
            </div>
            <form action={cerrarSesion}>
              <Boton densidad="interna" variante="secundario" type="submit">
                Cerrar sesión
              </Boton>
            </form>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <MenuApp secciones={secciones} />
        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
