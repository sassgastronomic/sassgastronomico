"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Hoja } from "@/components/hoja";
import { IconoCruz, IconoMas, IconoMenos } from "@/components/iconos";
import { Opcion } from "@/components/opcion";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { idLocal } from "@/lib/id-local";

import { confirmarPedido } from "./actions";

export type AdicionalPicker = { id: string; nombre: string; precioExtra: number };

export type ProductoPicker = {
  id: string;
  nombre: string;
  categoriaNombre: string;
  descripcion: string | null;
  precio: number;
  adicionales: AdicionalPicker[];
};

export type CategoriaPicker = {
  id: string;
  nombre: string;
  productos: ProductoPicker[];
};

// `categoriaNombre` es solo para mostrar: al confirmar, la categoría que
// queda guardada en el pedido la copia la base (crear_pedido_mozo), no se
// toma de acá.
type ItemCarrito = {
  clave: string;
  productoId: string;
  nombre: string;
  categoriaNombre: string;
  precioUnitario: number;
  cantidad: number;
  nota: string;
  adicionales: AdicionalPicker[];
};

const formateadorPrecio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

function totalItem(item: ItemCarrito): number {
  const extras = item.adicionales.reduce((suma, a) => suma + a.precioExtra, 0);
  return (item.precioUnitario + extras) * item.cantidad;
}

// Sin distinguir mayúsculas ni acentos: quita los diacríticos (NFD +
// sacar los combining marks) antes de comparar, mismo truco que
// normalizarParaUsuario en /app/usuarios/nuevo/formulario.tsx.
function normalizarBusqueda(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Una fila de producto en la lista: el blanco de dedo que abre la hoja de
 * personalizar. `borde-t-operativa` desde la segunda para arriba, calculado
 * por índice y no con `divide-y`, que es 1px fijo mientras la densidad
 * operativa pide 2.
 */
function FilaProducto({
  producto,
  primera,
  onSeleccionar,
}: {
  producto: ProductoPicker;
  primera: boolean;
  onSeleccionar: (producto: ProductoPicker) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSeleccionar(producto)}
      className={`flex min-h-[var(--alto-operativa)] w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-crema ${
        primera ? "" : "borde-t-operativa border-tinta"
      }`}
    >
      <span className="min-w-0 text-base font-bold text-tinta">
        {producto.nombre}
      </span>
      <span className="shrink-0 text-base text-tinta-suave tabular-nums">
        {formateadorPrecio.format(producto.precio)}
      </span>
    </button>
  );
}

// Fila de resultado de búsqueda: a diferencia de FilaProducto (que ya
// está agrupada bajo su categoría, sea en un <details> o en un grupo de
// resultados), acá se repite el nombre de la categoría en cada fila —
// productos con el mismo nombre en categorías distintas ("Completo" en
// Lomitos vs. en Hamburguesas) serían indistinguibles si no.
function FilaResultadoBusqueda({
  producto,
  primera,
  onSeleccionar,
}: {
  producto: ProductoPicker;
  primera: boolean;
  onSeleccionar: (producto: ProductoPicker) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSeleccionar(producto)}
      className={`flex min-h-[var(--alto-operativa)] w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-crema ${
        primera ? "" : "borde-t-operativa border-tinta"
      }`}
    >
      <span className="min-w-0">
        <span className="block text-base font-bold text-tinta">
          {producto.nombre}
        </span>
        <span className="block text-sm text-tinta-suave">
          {producto.categoriaNombre}
        </span>
      </span>
      <span className="shrink-0 text-base text-tinta-suave tabular-nums">
        {formateadorPrecio.format(producto.precio)}
      </span>
    </button>
  );
}

/**
 * Elegir productos, armar el carrito de la ronda y confirmarla. Pantalla
 * de celular, apurado, una mano. El mozo ya conoce la carta y quiere
 * encontrar rápido, no explorar — por eso el buscador manda: categorías
 * como <details> cerrados por defecto (el mozo abre la que necesita), y
 * mientras hay texto escrito se reemplazan por una lista plana de
 * resultados.
 *
 * **Las dos capas a pantalla completa pasaron a `Hoja`** (personalizar
 * producto / revisar el pedido). Lo que ganan: Escape, foco atrapado,
 * scroll del fondo bloqueado y clic afuera, que las tres hojas a mano no
 * tenían. En un celular se siguen viendo igual —la hoja va a pantalla
 * completa en anchos de celular, sección 4.4—, y en la tablet del mostrador
 * pasan a ser una tarjeta centrada en vez de tapar el monitor.
 *
 * El botón de abajo de cada hoja va en el **pie** de la hoja y no en un
 * `fixed bottom-0`, que es lo que eran: un `fixed` se escapa de la tarjeta
 * en cuanto la hoja deja de ocupar la pantalla entera.
 *
 * Con la nota del ítem pasada a `Campo`, de los dos campos que sostenían el
 * andamio de iOS de `globals.css` queda **uno**: el `<textarea>` de
 * /{slug}/carta/piezas.tsx, que se va en el paso 11. Ahí recién se borra la
 * regla.
 */
export function CargaPedido({
  mesaId,
  cuentaId,
  categorias,
  accesosRapidos,
}: {
  // Para volver al detalle de esta misma mesa con la ronda recién cargada
  // marcada en la URL — ver `confirmar()` más abajo.
  mesaId: string;
  cuentaId: string;
  categorias: CategoriaPicker[];
  accesosRapidos: ProductoPicker[];
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();

  const [busqueda, setBusqueda] = useState("");
  const refBusqueda = useRef<HTMLInputElement>(null);
  const [productoEnEdicion, setProductoEnEdicion] =
    useState<ProductoPicker | null>(null);
  const [cantidadEdicion, setCantidadEdicion] = useState(1);
  const [notaEdicion, setNotaEdicion] = useState("");
  // La aclaración arranca escondida: ver el bloque que la dibuja.
  const [notaAbierta, setNotaAbierta] = useState(false);
  const [adicionalesEdicion, setAdicionalesEdicion] = useState<Set<string>>(
    new Set(),
  );

  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buscando = busqueda.trim().length > 0;

  // Buscar "lom" tiene que traer todo "Lomitos"/"Lomos" (coincide la
  // categoría, no el producto — muchos productos son solo la variante,
  // "Completo", "Picante", y es la categoría la que les da sentido) más
  // cualquier producto cuyo propio nombre contenga "lom", esté donde esté.
  // Lo primero se agrupa bajo el nombre de la categoría que matcheó (para
  // que se entienda por qué aparecieron); lo segundo queda suelto, pero
  // ya no puede quedar duplicado si la categoría de ese producto también
  // matcheó.
  const resultados = useMemo(() => {
    if (!buscando) return { grupos: [], sueltos: [] };
    const termino = normalizarBusqueda(busqueda.trim());

    const categoriasQueMatchean = categorias.filter((categoria) =>
      normalizarBusqueda(categoria.nombre).includes(termino),
    );
    const idsEnGrupos = new Set(
      categoriasQueMatchean.flatMap((categoria) =>
        categoria.productos.map((producto) => producto.id),
      ),
    );

    const grupos = categoriasQueMatchean
      .filter((categoria) => categoria.productos.length > 0)
      .map((categoria) => ({
        categoriaId: categoria.id,
        categoriaNombre: categoria.nombre,
        productos: categoria.productos,
      }));

    const sueltos = categorias
      .flatMap((categoria) => categoria.productos)
      .filter(
        (producto) =>
          !idsEnGrupos.has(producto.id) &&
          normalizarBusqueda(producto.nombre).includes(termino),
      );

    return { grupos, sueltos };
  }, [categorias, busqueda, buscando]);

  // `categorias` ya viene filtrada por disponibilidad efectiva
  // (carta_publica, sin los sin_stock) y se mantiene al día sola:
  // ActualizarEnVivo refresca la página cuando cambia un producto, una
  // categoría o un sector. Lo que está en el carrito y ya no figura acá se
  // apagó mientras el mozo armaba la ronda. No se saca solo — el mozo
  // tiene que enterarse para avisarle a la mesa —: se marca y se bloquea
  // el confirmar hasta que lo quite.
  const idsDisponibles = useMemo(
    () =>
      new Set(
        categorias.flatMap((categoria) =>
          categoria.productos.map((producto) => producto.id),
        ),
      ),
    [categorias],
  );
  const lineasNoDisponibles = carrito.filter(
    (item) => !idsDisponibles.has(item.productoId),
  ).length;
  const edicionNoDisponible =
    productoEnEdicion !== null && !idsDisponibles.has(productoEnEdicion.id);

  const cantidadCarrito = carrito.reduce((suma, item) => suma + item.cantidad, 0);
  const totalCarrito = carrito.reduce((suma, item) => suma + totalItem(item), 0);

  const totalEdicion =
    productoEnEdicion === null
      ? 0
      : (productoEnEdicion.precio +
          productoEnEdicion.adicionales
            .filter((a) => adicionalesEdicion.has(a.id))
            .reduce((suma, a) => suma + a.precioExtra, 0)) *
        cantidadEdicion;

  // "nota" es para cuando se reabre un ítem que ya está en el carrito: lo
  // que ya tenga escrito manda, y el campo se muestra abierto.
  function abrirEdicion(producto: ProductoPicker, nota = "") {
    setProductoEnEdicion(producto);
    setCantidadEdicion(1);
    setNotaEdicion(nota);
    setNotaAbierta(nota.length > 0);
    setAdicionalesEdicion(new Set());
  }

  function alternarAdicionalEdicion(id: string) {
    setAdicionalesEdicion((actuales) => {
      const siguientes = new Set(actuales);
      if (siguientes.has(id)) {
        siguientes.delete(id);
      } else {
        siguientes.add(id);
      }
      return siguientes;
    });
  }

  function agregarAlCarrito() {
    if (!productoEnEdicion || edicionNoDisponible) return;
    const adicionalesElegidos = productoEnEdicion.adicionales.filter((a) =>
      adicionalesEdicion.has(a.id),
    );
    setCarrito((actual) => [
      ...actual,
      {
        clave: idLocal(),
        productoId: productoEnEdicion.id,
        nombre: productoEnEdicion.nombre,
        categoriaNombre: productoEnEdicion.categoriaNombre,
        precioUnitario: productoEnEdicion.precio,
        cantidad: cantidadEdicion,
        nota: notaEdicion.trim(),
        adicionales: adicionalesElegidos,
      },
    ]);
    setProductoEnEdicion(null);
  }

  function cambiarCantidadLinea(clave: string, delta: number) {
    setCarrito((actual) =>
      actual.map((item) =>
        item.clave === clave
          ? { ...item, cantidad: Math.max(1, item.cantidad + delta) }
          : item,
      ),
    );
  }

  function quitarDelCarrito(clave: string) {
    setCarrito((actual) => actual.filter((item) => item.clave !== clave));
  }

  // El bloqueo de acá es para que el mozo se entere a tiempo; el que manda
  // es crear_pedido_mozo, que vuelve a validar la disponibilidad de cada
  // producto al confirmar (puede apagarse entre el refresco y el toque).
  function confirmar() {
    if (lineasNoDisponibles > 0) return;
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await confirmarPedido(
        cuentaId,
        carrito.map((item) => ({
          productoId: item.productoId,
          cantidad: item.cantidad,
          nota: item.nota,
          adicionales: item.adicionales.map((a) => a.id),
        })),
      );
      if (resultado.ok) {
        setCarrito([]);
        setCarritoAbierto(false);
        // La búsqueda queda limpia: si el mozo vuelve a subir, encuentra la
        // carta como la deja siempre, no los resultados de lo último que
        // tipeó.
        setBusqueda("");

        // Acá estaba `router.refresh()`, y con eso la hoja del carrito se
        // cerraba dejando al mozo en la lista de productos: la misma
        // pantalla de antes, sin ninguna señal de que el pedido entró, y
        // con la lista de rondas más abajo, fuera de la vista.
        //
        // Ahora se navega al detalle de esta misma mesa con el número de la
        // ronda en la URL. Eso hace dos cosas de una: trae las rondas
        // frescas del servidor (es una navegación, no hace falta el
        // refresh) y le dice a la página cuál destacar, que es la que se
        // trae sola al centro de la pantalla (ver ./tarjeta-ronda.tsx).
        //
        // `replace` y no `push`: "atrás" tiene que seguir llevando al
        // listado de mesas, no a esta pantalla sin el parámetro.
        // `scroll: false` porque el salto a la vista lo maneja la tarjeta;
        // sin esto, Next primero manda la pantalla al principio.
        router.replace(`/app/salon/${mesaId}?cargada=${resultado.numero}`, {
          scroll: false,
        });
      } else {
        setError(resultado.error);
      }
    });
  }

  return (
    <div>
      {/* En Safari de iPhone quedaba dibujado un "Buscar…" doble. Por eso:
          capa propia (transform-gpu) y campo de texto común con teclado de
          búsqueda, no type="search", que en iOS suma su propia ✕ y una capa
          interna para el texto de ayuda. */}
      <div className="sticky top-0 z-30 -mx-4 transform-gpu bg-crema px-4 pt-1 pb-3">
        {/* La ✕ es **hermana** del campo y no está encima de él. Antes iba
            `absolute right-2`, y para que no se montara sobre el texto el
            campo necesitaba un relleno derecho propio: eso es pisarle a la
            densidad una clase que ya pone, y cuál gana lo decide el orden
            en que Tailwind las genera. Al lado, además, es un blanco de
            dedo de 52px en vez de los 36 que medía ahí adentro. */}
        <div className="flex items-start gap-2">
          <Campo
            as="input"
            id="buscar-producto"
            etiqueta="Buscar producto"
            etiquetaOculta
            densidad="operativa"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar producto…"
            ref={refBusqueda}
            className="min-w-0 flex-1"
          />
          {busqueda.length > 0 && (
            <Boton
              densidad="operativa"
              variante="secundario"
              type="button"
              // Sin esto, tocar la ✕ le saca el foco al campo y cierra el
              // teclado: para buscar otro producto había que volver a
              // tocarlo.
              onPointerDown={(evento) => evento.preventDefault()}
              onClick={() => {
                setBusqueda("");
                refBusqueda.current?.focus();
              }}
              icono={<IconoCruz densidad="operativa" />}
              aria-label="Borrar búsqueda"
            />
          )}
        </div>
      </div>

      {buscando ? (
        <div className="space-y-4 pb-24">
          {resultados.grupos.length === 0 && resultados.sueltos.length === 0 ? (
            <CajaDeEstado tono="vacio" densidad="operativa">
              No encontramos productos con ese nombre.
            </CajaDeEstado>
          ) : (
            <>
              {resultados.grupos.map((grupo) => (
                <div key={grupo.categoriaId}>
                  <p className="mb-2 text-sm font-bold text-tinta-suave uppercase">
                    {grupo.categoriaNombre}
                  </p>
                  <Tarjeta densidad="operativa" relleno="sin">
                    {grupo.productos.map((producto, indice) => (
                      <FilaResultadoBusqueda
                        key={producto.id}
                        producto={producto}
                        primera={indice === 0}
                        onSeleccionar={abrirEdicion}
                      />
                    ))}
                  </Tarjeta>
                </div>
              ))}

              {resultados.sueltos.length > 0 && (
                <Tarjeta densidad="operativa" relleno="sin">
                  {resultados.sueltos.map((producto, indice) => (
                    <FilaResultadoBusqueda
                      key={producto.id}
                      producto={producto}
                      primera={indice === 0}
                      onSeleccionar={abrirEdicion}
                    />
                  ))}
                </Tarjeta>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4 pb-24">
          {accesosRapidos.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-bold text-tinta-suave uppercase">
                Más pedidos
              </p>
              <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {accesosRapidos.map((producto) => (
                  <button
                    key={producto.id}
                    type="button"
                    onClick={() => abrirEdicion(producto)}
                    className="flex w-40 shrink-0 flex-col justify-between gap-2 rounded-chapa borde-operativa border-tinta bg-papel p-3 text-left active:bg-crema"
                  >
                    <span>
                      <span className="line-clamp-2 text-sm font-bold text-tinta">
                        {producto.nombre}
                      </span>
                      <span className="block truncate text-xs text-tinta-suave">
                        {producto.categoriaNombre}
                      </span>
                    </span>
                    <span className="text-sm text-tinta-suave tabular-nums">
                      {formateadorPrecio.format(producto.precio)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {categorias.length === 0 ? (
            <CajaDeEstado tono="vacio" densidad="operativa">
              No hay productos disponibles para pedir ahora.
            </CajaDeEstado>
          ) : (
            // Una sola superficie con los `<details>` adentro, igual que el
            // listado de mesas: antes cada categoría era su propia chapa,
            // o sea diez bordes y diez sombras apiladas.
            <Tarjeta densidad="operativa" relleno="sin">
              {categorias.map((categoria, indice) => (
                <details
                  key={categoria.id}
                  className={
                    indice > 0 ? "borde-t-operativa border-tinta" : ""
                  }
                >
                  <summary className="flex min-h-[var(--alto-operativa)] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 select-none">
                    <span className="text-lg font-bold text-tinta">
                      {categoria.nombre}
                    </span>
                    <Pastilla
                      tono="neutro"
                      densidad="operativa"
                      className="tabular-nums"
                    >
                      {categoria.productos.length}{" "}
                      {categoria.productos.length === 1
                        ? "producto"
                        : "productos"}
                    </Pastilla>
                  </summary>
                  <div>
                    {categoria.productos.map((producto) => (
                      <FilaProducto
                        key={producto.id}
                        producto={producto}
                        primera={false}
                        onSeleccionar={abrirEdicion}
                      />
                    ))}
                  </div>
                </details>
              ))}
            </Tarjeta>
          )}
        </div>
      )}

      {/* La barra del carrito, fija abajo. No es una hoja: no tapa nada ni
          atrapa el foco, es el resumen de lo que está armado y el camino a
          revisarlo. Nunca convive con una hoja abierta —las dos
          condiciones de abajo la apagan—, así que no necesita entrar en la
          escala de capas del sistema. */}
      {carrito.length > 0 && !productoEnEdicion && !carritoAbierto && (
        <button
          type="button"
          onClick={() => setCarritoAbierto(true)}
          className={`fixed inset-x-0 bottom-0 z-40 flex min-h-[var(--alto-primario)] items-center justify-between gap-3 px-5 py-4 ${
            lineasNoDisponibles > 0
              ? "bg-error-solido text-error-texto-solido active:bg-error-texto"
              : "bg-esmalte text-esmalte-texto active:bg-esmalte-oscuro"
          }`}
        >
          <span className="text-base font-bold">
            {lineasNoDisponibles > 0
              ? `${lineasNoDisponibles} no ${lineasNoDisponibles === 1 ? "disponible" : "disponibles"}`
              : `${cantidadCarrito} ${cantidadCarrito === 1 ? "ítem" : "ítems"}`}
          </span>
          <span className="text-lg font-bold tabular-nums">
            {formateadorPrecio.format(totalCarrito)}
          </span>
          <span className="text-base font-bold">Ver pedido</span>
        </button>
      )}

      {productoEnEdicion && (
        <Hoja
          densidad="operativa"
          titulo={productoEnEdicion.nombre}
          onCerrar={() => setProductoEnEdicion(null)}
          etiquetaCerrar="Cancelar y volver a la carta"
          pie={
            <Boton
              densidad="operativa"
              ancho="lleno"
              type="button"
              onClick={agregarAlCarrito}
              disabled={edicionNoDisponible}
            >
              {edicionNoDisponible
                ? "No disponible"
                : `Agregar — ${formateadorPrecio.format(totalEdicion)}`}
            </Boton>
          }
        >
          <div className="space-y-6">
            {edicionNoDisponible && (
              <CajaDeEstado tono="error" densidad="operativa">
                Este producto se acaba de quedar sin disponibilidad. No se
                puede agregar.
              </CajaDeEstado>
            )}

            <div>
              <p className="text-base text-tinta-suave">
                {productoEnEdicion.categoriaNombre}
              </p>
              {productoEnEdicion.descripcion && (
                <p className="mt-1 text-base text-tinta-suave">
                  {productoEnEdicion.descripcion}
                </p>
              )}
              <p className="mt-2 text-xl font-bold text-tinta tabular-nums">
                {formateadorPrecio.format(productoEnEdicion.precio)}
              </p>
            </div>

            {productoEnEdicion.adicionales.length > 0 && (
              <div>
                <p className="mb-2 text-base font-bold text-tinta">
                  Adicionales
                </p>
                <div className="space-y-2">
                  {productoEnEdicion.adicionales.map((adicional) => (
                    // `checked` y no `defaultChecked`: la excepción de la
                    // sección 4.6 — este control no viaja en ningún
                    // `<form action={...}>`, así que no hay reset que lo
                    // devuelva al valor del servidor.
                    //
                    // El precio va en `detalle`, debajo del nombre y dentro
                    // de la misma fila clickeable. Antes estaba alineado a
                    // la derecha, que es un lugar que `Opcion` no tiene: su
                    // forma es control + texto + aclaración, y la
                    // aclaración es exactamente lo que un "+$500" es.
                    <Opcion
                      key={adicional.id}
                      tipo="checkbox"
                      densidad="operativa"
                      checked={adicionalesEdicion.has(adicional.id)}
                      onChange={() => alternarAdicionalEdicion(adicional.id)}
                      detalle={
                        adicional.precioExtra > 0
                          ? `+${formateadorPrecio.format(adicional.precioExtra)}`
                          : undefined
                      }
                      className="borde-operativa border-tinta"
                    >
                      {adicional.nombre}
                    </Opcion>
                  ))}
                </div>
              </div>
            )}

            {/* Escondida detrás de un botón: en la mayoría de los
                productos no hace falta ninguna, y un campo abierto invita a
                escribir cualquier cosa (una gaseosa no lleva aclaración).
                Sigue siendo opcional y se guarda igual. Una vez abierta no se
                vuelve a cerrar: si se cerrara con algo escrito, se mandaría a
                la cocina una nota que el mozo ya no ve. */}
            <div>
              {notaAbierta ? (
                <Campo
                  as="input"
                  id="nota-producto"
                  etiqueta="Nota (opcional)"
                  densidad="operativa"
                  type="text"
                  // Recién montado, así que el foco y el teclado salen
                  // solos: lo acaban de tocar para escribir.
                  autoFocus
                  maxLength={140}
                  value={notaEdicion}
                  onChange={(evento) => setNotaEdicion(evento.target.value)}
                  placeholder='Ej: "sin sal", "bien cocida"'
                />
              ) : (
                <Boton
                  densidad="operativa"
                  variante="secundario"
                  ancho="lleno"
                  type="button"
                  onClick={() => setNotaAbierta(true)}
                  icono={<IconoMas densidad="operativa" />}
                >
                  Agregar aclaración
                </Boton>
              )}
            </div>

            <div>
              <p className="mb-2 text-base font-bold text-tinta">Cantidad</p>
              <div
                role="group"
                aria-label={`Cantidad de ${productoEnEdicion.nombre}`}
                className="flex items-center justify-center gap-8"
              >
                <Boton
                  densidad="operativa"
                  variante="secundario"
                  type="button"
                  onClick={() =>
                    setCantidadEdicion((cantidad) => Math.max(1, cantidad - 1))
                  }
                  icono={<IconoMenos densidad="operativa" />}
                  aria-label="Restar cantidad"
                />
                <span className="w-10 text-center font-display text-display-sm tabular-nums">
                  {cantidadEdicion}
                </span>
                <Boton
                  densidad="operativa"
                  variante="secundario"
                  type="button"
                  onClick={() => setCantidadEdicion((cantidad) => cantidad + 1)}
                  icono={<IconoMas densidad="operativa" />}
                  aria-label="Sumar cantidad"
                />
              </div>
            </div>
          </div>
        </Hoja>
      )}

      {carritoAbierto && (
        <Hoja
          densidad="operativa"
          titulo="El pedido"
          onCerrar={() => setCarritoAbierto(false)}
          etiquetaCerrar="Seguir pidiendo"
          pie={
            <Boton
              densidad="operativa"
              variante={lineasNoDisponibles > 0 ? "peligro" : "primario"}
              ancho="lleno"
              type="button"
              onClick={confirmar}
              disabled={carrito.length === 0 || lineasNoDisponibles > 0}
              cargando={pendiente}
            >
              {lineasNoDisponibles > 0
                ? lineasNoDisponibles === 1
                  ? "Quitá el producto no disponible para confirmar"
                  : `Quitá los ${lineasNoDisponibles} productos no disponibles para confirmar`
                : pendiente
                  ? "Confirmando…"
                  : `Confirmar pedido — ${formateadorPrecio.format(totalCarrito)}`}
            </Boton>
          }
        >
          <div className="space-y-3">
            {carrito.length === 0 ? (
              <p className="text-base text-tinta-suave">
                Todavía no agregaste nada.
              </p>
            ) : (
              carrito.map((item) => {
                const disponible = idsDisponibles.has(item.productoId);
                return (
                  <Tarjeta
                    key={item.clave}
                    densidad="operativa"
                    as="article"
                  >
                    {/* Lo no disponible se avisa con una caja de error
                        arriba de la línea y no pintando la tarjeta: la
                        superficie ya trae su fondo, y dos clases de fondo
                        sobre el mismo elemento las resuelve el orden en que
                        Tailwind las genera. */}
                    {!disponible && (
                      <CajaDeEstado
                        tono="error"
                        densidad="operativa"
                        className="mb-3"
                      >
                        No disponible — quitalo del pedido
                      </CajaDeEstado>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p
                          className={`text-lg font-bold ${
                            disponible
                              ? "text-tinta"
                              : "text-error-texto line-through"
                          }`}
                        >
                          {item.nombre}
                        </p>
                        <p className="text-sm text-tinta-suave">
                          {item.categoriaNombre}
                        </p>
                      </div>
                      <p className="shrink-0 text-lg font-bold text-tinta tabular-nums">
                        {formateadorPrecio.format(totalItem(item))}
                      </p>
                    </div>
                    {item.adicionales.length > 0 && (
                      <p className="mt-1 text-sm text-tinta-suave">
                        {item.adicionales.map((a) => a.nombre).join(", ")}
                      </p>
                    )}
                    {item.nota && (
                      <p className="mt-1 text-sm text-tinta-suave italic">
                        &quot;{item.nota}&quot;
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div
                        role="group"
                        aria-label={`Cantidad de ${item.nombre}`}
                        className="flex items-center gap-3"
                      >
                        <Boton
                          densidad="operativa"
                          variante="secundario"
                          type="button"
                          onClick={() => cambiarCantidadLinea(item.clave, -1)}
                          icono={<IconoMenos densidad="operativa" />}
                          aria-label={`Restar cantidad de ${item.nombre}`}
                        />
                        <span className="w-6 text-center text-xl font-bold text-tinta tabular-nums">
                          {item.cantidad}
                        </span>
                        <Boton
                          densidad="operativa"
                          variante="secundario"
                          type="button"
                          onClick={() => cambiarCantidadLinea(item.clave, 1)}
                          icono={<IconoMas densidad="operativa" />}
                          aria-label={`Sumar cantidad de ${item.nombre}`}
                        />
                      </div>
                      {/* Disponible: destructivo de poca jerarquía, que es
                          el caso que hizo que `texto` acepte tono. No
                          disponible: ahí quitarlo **es** lo que hay que
                          hacer para poder confirmar, así que sube a
                          `peligro`.

                          Van como dos ramas y no con un ternario en la
                          prop: `tono` solo existe en la rama `texto` de la
                          unión de `Boton`, así que un
                          `variante={x ? "texto" : "peligro"}` no compila.
                          Es el compilador haciendo su trabajo — con una
                          sola prop calculada, nada impediría escribir
                          `variante="peligro" tono="error"`. */}
                      {disponible ? (
                        <Boton
                          densidad="operativa"
                          variante="texto"
                          tono="error"
                          type="button"
                          onClick={() => quitarDelCarrito(item.clave)}
                        >
                          Quitar
                        </Boton>
                      ) : (
                        <Boton
                          densidad="operativa"
                          variante="peligro"
                          type="button"
                          onClick={() => quitarDelCarrito(item.clave)}
                        >
                          Quitar
                        </Boton>
                      )}
                    </div>
                  </Tarjeta>
                );
              })
            )}

            {error && (
              <CajaDeEstado tono="error" densidad="operativa">
                {error}
              </CajaDeEstado>
            )}
          </div>
        </Hoja>
      )}
    </div>
  );
}
