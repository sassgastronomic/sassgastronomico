import { notFound, redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import {
  IconoAtencion,
  IconoPersona,
  IconoReloj,
  IconoVolver,
} from "@/components/iconos";
import {
  Pastilla,
  type IntensidadPastilla,
  type TonoPastilla,
} from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerCajaAbierta } from "@/lib/caja/caja";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { formatearHora } from "@/lib/fechas";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { armarResumen } from "@/lib/salon/resumen";
import { formatearTiempoAbierta } from "@/lib/salon/tiempo";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { EstadoItem } from "@/types/database";

import { ActualizarEnVivo } from "../actualizar-en-vivo";

import { marcarEntregado, marcarTodoEntregado } from "./actions";
import { BotonEnvio } from "./boton-envio";
import { CerrarCuenta } from "./cerrar-cuenta";
import { TarjetaRonda } from "./tarjeta-ronda";
import {
  CargaPedido,
  type CategoriaPicker,
  type ProductoPicker,
} from "./carga-pedido";

// El azul de "listo" (lo que el mozo tiene que llevar) es el tono
// `atencion`, y va sólido: es el único estado de la lista que pide una
// acción. El verde queda para "entregado" y no para "listo", porque en
// /app/salon el verde ya significa "mesa libre". Siempre con texto, nunca
// solo color (regla 2 de la sección 8).
//
// Es el mismo record que /app/pedidos, y a propósito: un ítem en cocina se
// ve igual desde el mostrador y desde la mesa.
const ESTADO_ITEM: Record<
  EstadoItem,
  { texto: string; tono: TonoPastilla; intensidad: IntensidadPastilla }
> = {
  pendiente: { texto: "Pendiente", tono: "neutro", intensidad: "suave" },
  en_preparacion: {
    texto: "En preparación",
    tono: "aviso",
    intensidad: "suave",
  },
  listo: { texto: "Listo", tono: "atencion", intensidad: "solido" },
  entregado: { texto: "Entregado", tono: "exito", intensidad: "suave" },
};

const formateadorPrecio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});
// Ventana de historial y tope de resultados para "Más pedidos" — números
// elegidos a criterio (no pedidos por la tarea): dos semanas alcanza para
// reflejar patrones sin quedar desactualizado, y por debajo de 3
// resultados la fila no aporta nada, mejor no mostrarla.
const DIAS_HISTORIAL_ACCESOS_RAPIDOS = 14;
const LIMITE_ACCESOS_RAPIDOS = 8;
const MINIMO_ACCESOS_RAPIDOS = 3;

type RondaItem = {
  id: string;
  nombre: string;
  categoriaNombre: string | null;
  precioUnitario: number;
  cantidad: number;
  nota: string | null;
  estado: EstadoItem;
  adicionales: { nombre: string; precioExtra: number }[];
};

type Ronda = {
  id: string;
  numero: number | null;
  creadoEn: string;
  // Solo lo de pedidos confirmados va a "Listo para llevar" (mismo filtro
  // que la pantalla de cocina).
  confirmado: boolean;
  // Lo cancelado no se cobra ni bloquea el cierre de la mesa.
  cancelado: boolean;
  items: RondaItem[];
};

/**
 * Carta disponible para pedir, vía `carta_publica` (RPC) — misma fuente
 * de verdad que /app/carta y la futura landing, nada de reimplementar acá
 * el filtro de sector→categoría→producto. Se le saca, además, lo que
 * tiene `sin_stock`: la carta pública lo deja atenuado para que el
 * cliente entienda por qué no está, pero acá no tiene sentido ofrecerlo
 * como opción tocable — el mozo no necesita "verlo aunque no se pueda".
 */
async function obtenerCategoriasParaPedir(
  slug: string,
): Promise<CategoriaPicker[]> {
  const supabase = await crearClienteServidor();
  const { data: carta } = await supabase.rpc("carta_publica", {
    p_slug: slug,
  });

  return (carta?.categorias ?? [])
    .map((categoria) => ({
      id: categoria.id,
      nombre: categoria.nombre,
      productos: categoria.productos
        .filter((producto) => !producto.sin_stock)
        .map((producto) => ({
          id: producto.id,
          nombre: producto.nombre,
          categoriaNombre: categoria.nombre,
          descripcion: producto.descripcion,
          precio: producto.precio,
          adicionales: producto.adicionales.map((adicional) => ({
            id: adicional.id,
            nombre: adicional.nombre,
            precioExtra: adicional.precio_extra,
          })),
        })),
    }))
    .filter((categoria) => categoria.productos.length > 0);
}

/**
 * Los productos más pedidos del comercio en los últimos
 * `DIAS_HISTORIAL_ACCESOS_RAPIDOS` días, calculados de `pedido_items` (no
 * de una tabla de resumen: no existe ninguna todavía). Se cruza contra lo
 * efectivamente disponible ahora mismo (`disponibles`, ya filtrado por
 * `obtenerCategoriasParaPedir`) — un producto que se pedía mucho pero hoy
 * está apagado no tiene sentido ofrecerlo como acceso rápido. Sin
 * historial suficiente, no se muestra la sección.
 */
async function obtenerAccesosRapidos(
  comercioId: string,
  disponibles: CategoriaPicker[],
): Promise<ProductoPicker[]> {
  const supabase = await crearClienteServidor();

  const desde = new Date();
  desde.setDate(desde.getDate() - DIAS_HISTORIAL_ACCESOS_RAPIDOS);

  const { data: pedidosRecientes } = await supabase
    .from("pedidos")
    .select("id")
    .eq("comercio_id", comercioId)
    .gte("creado_en", desde.toISOString());

  const pedidoIds = (pedidosRecientes ?? []).map((pedido) => pedido.id);
  if (pedidoIds.length === 0) return [];

  const { data: items } = await supabase
    .from("pedido_items")
    .select("producto_id, cantidad")
    .eq("comercio_id", comercioId)
    .in("pedido_id", pedidoIds);

  const cantidadPorProducto = new Map<string, number>();
  for (const item of items ?? []) {
    if (!item.producto_id) continue;
    cantidadPorProducto.set(
      item.producto_id,
      (cantidadPorProducto.get(item.producto_id) ?? 0) + item.cantidad,
    );
  }

  const disponiblesPorId = new Map(
    disponibles
      .flatMap((categoria) => categoria.productos)
      .map((producto) => [producto.id, producto] as const),
  );

  const ranking = [...cantidadPorProducto.entries()]
    .sort(([, cantidadA], [, cantidadB]) => cantidadB - cantidadA)
    .map(([productoId]) => disponiblesPorId.get(productoId))
    .filter((producto): producto is ProductoPicker => producto !== undefined)
    .slice(0, LIMITE_ACCESOS_RAPIDOS);

  return ranking.length >= MINIMO_ACCESOS_RAPIDOS ? ranking : [];
}

/**
 * Rondas ya cargadas sobre esta cuenta, con sus ítems y adicionales — tres
 * consultas de tamaño fijo (pedidos → pedido_items → pedido_item_adicionales),
 * nada de una por ronda. Más reciente primero: lo que más le importa
 * confirmar al mozo es "¿la que acabo de cargar entró bien?".
 */
async function obtenerRondas(
  comercioId: string,
  cuentaId: string,
): Promise<Ronda[]> {
  const supabase = await crearClienteServidor();

  const { data: pedidos } = await supabase
    .from("pedidos")
    .select("id, numero, creado_en, estado")
    .eq("cuenta_id", cuentaId)
    .eq("comercio_id", comercioId)
    .order("creado_en", { ascending: false });

  if (!pedidos || pedidos.length === 0) return [];

  const pedidoIds = pedidos.map((pedido) => pedido.id);

  const { data: items } = await supabase
    .from("pedido_items")
    .select(
      "id, pedido_id, nombre, categoria_nombre, precio_unitario, cantidad, nota, estado",
    )
    .eq("comercio_id", comercioId)
    .in("pedido_id", pedidoIds)
    .order("nombre", { ascending: true });

  const itemIds = (items ?? []).map((item) => item.id);

  const { data: adicionales } =
    itemIds.length > 0
      ? await supabase
          .from("pedido_item_adicionales")
          .select("item_id, nombre, precio_extra")
          .eq("comercio_id", comercioId)
          .in("item_id", itemIds)
      : { data: [] };

  const adicionalesPorItem = new Map<
    string,
    { nombre: string; precioExtra: number }[]
  >();
  for (const adicional of adicionales ?? []) {
    const lista = adicionalesPorItem.get(adicional.item_id) ?? [];
    lista.push({ nombre: adicional.nombre, precioExtra: adicional.precio_extra });
    adicionalesPorItem.set(adicional.item_id, lista);
  }

  const itemsPorPedido = new Map<string, RondaItem[]>();
  for (const item of items ?? []) {
    const lista = itemsPorPedido.get(item.pedido_id) ?? [];
    lista.push({
      id: item.id,
      nombre: item.nombre,
      categoriaNombre: item.categoria_nombre,
      precioUnitario: item.precio_unitario,
      cantidad: item.cantidad,
      nota: item.nota,
      estado: item.estado,
      adicionales: adicionalesPorItem.get(item.id) ?? [],
    });
    itemsPorPedido.set(item.pedido_id, lista);
  }

  return pedidos.map((pedido) => ({
    id: pedido.id,
    numero: pedido.numero,
    creadoEn: pedido.creado_en,
    confirmado: pedido.estado === "confirmado",
    cancelado: pedido.estado === "cancelado",
    items: itemsPorPedido.get(pedido.id) ?? [],
  }));
}

export default async function PaginaSalonMesa({
  params,
  searchParams,
}: PageProps<"/app/salon/[id]">) {
  const [{ id }, parametros] = await Promise.all([params, searchParams]);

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

  // RLS: `mesas_leer` (es_miembro) ya lo permite; se filtra por
  // comercio_id acá para que un id de otro comercio dé 404 en vez de un
  // permiso denegado ambiguo.
  const supabase = await crearClienteServidor();
  const { data: mesa } = await supabase
    .from("mesas")
    .select("id, nombre, zonas(nombre)")
    .eq("id", id)
    .eq("comercio_id", contexto.comercio.id)
    .single();

  if (!mesa) {
    notFound();
  }

  // Si no tiene cuenta abierta, no hay nada que detallar acá — vuelve al
  // listado, donde va a aparecer como libre para abrirla desde ahí.
  const { data: cuenta } = await supabase
    .from("cuentas")
    .select("id, abierta_en, perfiles(nombre)")
    .eq("mesa_id", id)
    .eq("comercio_id", contexto.comercio.id)
    .eq("estado", "abierta")
    .maybeSingle();

  if (!cuenta) {
    redirect("/app/salon?error=sin_cuenta");
  }

  const [categorias, rondas, caja] = await Promise.all([
    obtenerCategoriasParaPedir(contexto.comercio.slug),
    obtenerRondas(contexto.comercio.id, cuenta.id),
    obtenerCajaAbierta(contexto.comercio.id),
  ]);
  const cajaAbierta = caja !== null;
  const accesosRapidos = await obtenerAccesosRapidos(
    contexto.comercio.id,
    categorias,
  );

  // La ronda que el mozo acaba de cargar, para destacarla y traerla a la
  // vista (./carga-pedido.tsx la pone acá al confirmar). Es el número del
  // pedido, no un id: es lo que devuelve `crear_pedido_mozo` y lo que la
  // tarjeta muestra como "Ronda #N".
  const cargada = typeof parametros.cargada === "string" ? parametros.cargada : null;
  const rondaDestacada =
    cargada !== null && /^\d+$/.test(cargada) ? Number(cargada) : null;

  // Lo que cocina ya terminó, de la ronda más vieja a la más nueva: lo que
  // espera hace más tiempo se lleva primero.
  const listos = rondas
    .filter((ronda) => ronda.confirmado)
    .toReversed()
    .flatMap((ronda) =>
      ronda.items
        .filter((item) => item.estado === "listo")
        .map((item) => ({ ...item, rondaNumero: ronda.numero })),
    );
  const unidadesListas = listos.reduce((suma, item) => suma + item.cantidad, 0);

  // Para cerrar la cuenta: lo consumido (sin lo cancelado) y lo que falta
  // entregar. La base lo vuelve a contar al cerrar; esto es para mostrar.
  const itemsCobrables = rondas
    .filter((ronda) => !ronda.cancelado)
    .flatMap((ronda) => ronda.items);
  const resumen = armarResumen(itemsCobrables);
  const pendientes = {
    pendiente: itemsCobrables.filter((i) => i.estado === "pendiente").length,
    en_preparacion: itemsCobrables.filter((i) => i.estado === "en_preparacion")
      .length,
    listo: itemsCobrables.filter((i) => i.estado === "listo").length,
  };

  return (
    <div className="space-y-6 pb-8">
      <ActualizarEnVivo
        comercioId={contexto.comercio.id}
        cuentaId={cuenta.id}
        escucharCarta
      />

      <Boton
        href="/app/salon"
        densidad="operativa"
        variante="texto"
        icono={<IconoVolver densidad="operativa" />}
      >
        Mesas
      </Boton>

      {listos.length > 0 && (
        // Era una caja azul con borde de 4px. Ahora es una tarjeta de la
        // densidad, y lo que lleva el azul es la pastilla del encabezado:
        // el color va donde el sistema tiene lugar para el color, y el
        // borde ya no tiene que gritar porque la densidad operativa le da
        // 2px de tinta a cualquier superficie.
        <Tarjeta
          densidad="operativa"
          as="section"
          aria-labelledby="titulo-para-llevar"
          className="space-y-3"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="titulo-para-llevar"
              className="font-display text-xl uppercase"
            >
              Listo para llevar
            </h2>
            <Pastilla
              tono="atencion"
              densidad="operativa"
              intensidad="solido"
              className="tabular-nums"
            >
              {unidadesListas} {unidadesListas === 1 ? "plato" : "platos"}
            </Pastilla>
          </div>

          {listos.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 borde-t-operativa border-tinta pt-3"
            >
              <div className="min-w-0">
                <p className="text-lg font-bold text-tinta">
                  {item.cantidad}× {item.nombre}
                </p>
                {item.categoriaNombre && (
                  <p className="text-sm text-tinta-suave">
                    {item.categoriaNombre}
                  </p>
                )}
                {item.adicionales.length > 0 && (
                  <p className="text-sm text-tinta-suave">
                    {item.adicionales.map((a) => a.nombre).join(", ")}
                  </p>
                )}
                {/* La nota del cliente en ámbar: es lo único de la línea
                    que cocina puede haber interpretado mal, así que el
                    mozo tiene que leerla antes de llevar el plato. */}
                {item.nota && (
                  <p className="text-sm font-bold text-aviso-texto">
                    &quot;{item.nota}&quot;
                  </p>
                )}
                <p className="text-xs text-tinta-suave">
                  Ronda #{item.rondaNumero ?? "—"}
                </p>
              </div>
              <form action={marcarEntregado.bind(null, mesa.id, item.id)}>
                <BotonEnvio textoPendiente="…" variante="secundario">
                  Entregar
                </BotonEnvio>
              </form>
            </div>
          ))}

          {/* El primario de la sección, y el único: entregar todo junto es
              lo que el mozo hace cuando cocina terminó la mesa entera. Los
              de cada línea quedan secundarios para que se note cuál es el
              camino rápido. */}
          {listos.length > 1 && (
            <form action={marcarTodoEntregado.bind(null, mesa.id)}>
              <BotonEnvio textoPendiente="Entregando…" ancho="lleno">
                Entregar todo ({unidadesListas})
              </BotonEnvio>
            </form>
          )}
        </Tarjeta>
      )}

      {/* El encabezado de la mesa. El `● Ocupada` escrito con un carácter
          pasa a pastilla: el bolito no decía nada que la palabra no
          dijera, y el ámbar ahora vive donde el sistema lo pone. */}
      <Tarjeta densidad="operativa" as="section">
        <p className="text-sm font-bold text-tinta-suave uppercase">
          {mesa.zonas?.nombre ?? "—"}
        </p>
        <p className="mt-1 font-display text-display-md uppercase">
          {mesa.nombre}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Pastilla tono="aviso" densidad="operativa">
            Ocupada
          </Pastilla>
          <span className="flex items-center gap-1 text-sm text-tinta-suave">
            <IconoReloj densidad="operativa" className="h-4 w-4" />
            {formatearTiempoAbierta(cuenta.abierta_en)}
          </span>
          {cuenta.perfiles?.nombre && (
            <span className="flex items-center gap-1 text-sm text-tinta-suave">
              <IconoPersona densidad="operativa" className="h-4 w-4" />
              {cuenta.perfiles.nombre}
            </span>
          )}
        </div>
      </Tarjeta>

      {/* Sin caja abierta no se cargan rondas (la base las rechaza). Con
          la regla de cierre no debería haber una mesa abierta sin caja,
          pero si la hay, se avisa en vez de dejar cargar algo que va a
          fallar. */}
      {cajaAbierta ? (
        <CargaPedido
          mesaId={mesa.id}
          cuentaId={cuenta.id}
          categorias={categorias}
          accesosRapidos={accesosRapidos}
        />
      ) : (
        <CajaDeEstado
          tono="aviso"
          densidad="operativa"
          titulo="La caja no está abierta"
          icono={<IconoAtencion densidad="operativa" />}
        >
          Pedile al mostrador que la abra para cargar pedidos.
        </CajaDeEstado>
      )}

      {/* El cliente de esta mesa armó su pedido con el QR y la cámara no
          quiere leerle la pantalla: se escribe el código a mano, con esta
          mesa ya elegida del otro lado. */}
      {cajaAbierta && contexto.comercio.qr_mesa_activo && (
        <Boton
          href={`/app/qr?mesa=${mesa.id}`}
          densidad="operativa"
          variante="secundario"
          ancho="lleno"
        >
          Cargar un código del cliente
        </Boton>
      )}

      {rondas.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-xl uppercase">
            Rondas de esta mesa
          </h2>
          {rondas.map((ronda) => (
            <TarjetaRonda
              key={ronda.id}
              destacada={
                ronda.numero !== null && ronda.numero === rondaDestacada
              }
            >
              <div className="flex items-center justify-between">
                <p className="text-base font-bold text-tinta">
                  Ronda #{ronda.numero ?? "—"}
                </p>
                <p className="text-sm text-tinta-suave">
                  {formatearHora(ronda.creadoEn, contexto.comercio.zona_horaria)}
                </p>
              </div>
              <div className="mt-2 space-y-1.5">
                {ronda.items.map((item) => (
                  <div key={item.id} className="flow-root text-sm text-tinta">
                    {/* `float-right` sobre `flow-root`: la pastilla se va
                        al margen derecho y el texto de la línea la
                        envuelve, en vez de empujarla a un renglón propio
                        cuando el nombre del producto es largo. */}
                    <Pastilla
                      tono={ESTADO_ITEM[item.estado].tono}
                      densidad="operativa"
                      intensidad={ESTADO_ITEM[item.estado].intensidad}
                      className="float-right ml-2"
                    >
                      {ESTADO_ITEM[item.estado].texto}
                    </Pastilla>
                    <p>
                      <span className="font-bold">{item.cantidad}×</span>{" "}
                      {item.nombre}
                      {item.adicionales.length > 0 && (
                        <span className="text-tinta-suave">
                          {" "}
                          ({item.adicionales.map((a) => a.nombre).join(", ")})
                        </span>
                      )}
                      {item.nota && (
                        <span className="text-tinta-suave italic">
                          {" "}
                          — &quot;{item.nota}&quot;
                        </span>
                      )}
                      <span className="text-tinta-suave">
                        {" "}
                        · {formateadorPrecio.format(item.precioUnitario)}
                      </span>
                    </p>
                    {item.categoriaNombre && (
                      <p className="text-xs text-tinta-suave">
                        {item.categoriaNombre}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </TarjetaRonda>
          ))}
        </div>
      )}

      <CerrarCuenta
        mesaId={mesa.id}
        mesaNombre={mesa.nombre}
        resumen={resumen}
        pendientes={pendientes}
      />
    </div>
  );
}
