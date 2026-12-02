"use client";

import { useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Hoja } from "@/components/hoja";
import { IconoMas, IconoMenos } from "@/components/iconos";
import { Opcion } from "@/components/opcion";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { formatearPrecio, subtotalLinea } from "@/lib/landing/precios";
import { LIMITES_PEDIDO } from "@/lib/landing/validacion";

import type { LineaVista, ProductoCarta } from "./tipos";

/**
 * Las piezas visuales que comparten la landing de take away (`/{slug}`) y
 * el pedido por QR de mesa (`/{slug}/mesa`): la tarjeta de un producto, el
 * contador de cantidad, la barra del pedido y la línea del pedido. Ninguna
 * sabe en qué pantalla está — todo lo que cambia entra por props.
 *
 * Se usan desde el celular, por gente de cualquier edad y sin
 * explicación: nada chiquito que apuntar, todo con texto además del ícono,
 * y el botón principal siempre a mano abajo.
 *
 * **Acá vivía una `Hoja` local**, exportada y usada por tres pantallas (la
 * de producto de acá, la del pedido de la landing y la del pedido de la
 * mesa). Se borró en el paso 11: es la cuarta y última de las capas a mano
 * del proyecto, y lo que hacía ya lo hace la `Hoja` del sistema. Lo que
 * ganan las tres pantallas de una: Escape, el foco atrapado, el clic en el
 * velo y el área segura del iPhone en el pie — ninguna de las cuatro lo
 * tenía completo.
 *
 * Lo que se perdió, y vale decirlo: el botón de arriba decía
 * "← Volver a la carta" con palabras, que para un desconocido de cualquier
 * edad es más claro que una cruz. La `Hoja` del sistema lleva título y una
 * ✕ con `aria-label`, que es lo que define la sección 4.4 — el título
 * visible (antes solo era `aria-label`) compensa parte de eso, y el botón
 * del pie sigue siendo la salida grande.
 */

export function Contador({
  valor,
  etiqueta,
  onRestar,
  onSumar,
}: {
  valor: number;
  etiqueta: string;
  onRestar: () => void;
  onSumar: () => void;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex items-center gap-2">
      <Boton
        densidad="cliente"
        variante="secundario"
        type="button"
        onClick={onRestar}
        disabled={valor <= 1}
        icono={<IconoMenos densidad="cliente" />}
        aria-label="Uno menos"
      />
      <span className="w-9 text-center font-display text-display-sm tabular-nums">
        {valor}
      </span>
      <Boton
        densidad="cliente"
        variante="secundario"
        type="button"
        onClick={onSumar}
        disabled={valor >= LIMITES_PEDIDO.cantidad}
        icono={<IconoMas densidad="cliente" />}
        aria-label="Uno más"
      />
    </div>
  );
}

export function TarjetaProducto({
  producto,
  enElPedido,
  soloVer,
  onElegir,
}: {
  producto: ProductoCarta;
  enElPedido: number;
  // El local no está tomando pedidos: se muestra, pero no se toca.
  soloVer: boolean;
  onElegir: () => void;
}) {
  if (producto.sinStock) {
    // Apagado y con la palabra, no oculto: si el cliente lo viene a buscar,
    // tiene que entender por qué no lo puede pedir. La superficie es la
    // misma de siempre y lo que cambia es el texto y la pastilla — pintarle
    // el fondo dejaría dos clases de fondo peleándose con el `bg-papel` de
    // la densidad.
    return (
      <Tarjeta densidad="cliente">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-base font-medium text-tinta-suave">
              {producto.nombre}
            </p>
            {producto.descripcion && (
              <p className="mt-1 line-clamp-2 text-sm leading-snug text-tinta-suave">
                {producto.descripcion}
              </p>
            )}
            <Pastilla tono="neutro" densidad="cliente" className="mt-2">
              Sin stock por ahora
            </Pastilla>
          </div>
          <p className="shrink-0 font-display text-xl text-tinta-suave tabular-nums">
            {formatearPrecio(producto.precio)}
          </p>
        </div>
      </Tarjeta>
    );
  }

  if (soloVer) {
    return (
      <Tarjeta densidad="cliente">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-base font-medium text-tinta">
              {producto.nombre}
            </p>
            {producto.descripcion && (
              <p className="mt-1 line-clamp-2 text-sm leading-snug text-tinta-suave">
                {producto.descripcion}
              </p>
            )}
          </div>
          <p className="shrink-0 font-display text-xl tabular-nums">
            {formatearPrecio(producto.precio)}
          </p>
        </div>
      </Tarjeta>
    );
  }

  // La tarjeta entera es el blanco de toque, que es para lo que `Tarjeta`
  // aprendió a ser clickeable en este paso: un producto se toca completo, no
  // un "+" chiquito al costado.
  return (
    <Tarjeta densidad="cliente" as="button" type="button" onClick={onElegir}>
      <span className="flex items-start justify-between gap-4">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium text-tinta">
            {producto.nombre}
          </span>
          {producto.descripcion && (
            <span className="mt-1 line-clamp-2 block text-sm leading-snug text-tinta-suave">
              {producto.descripcion}
            </span>
          )}
          <span className="mt-2 block font-display text-xl tabular-nums">
            {formatearPrecio(producto.precio)}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-2">
          {/* El "+" sigue estando aunque toda la tarjeta sea tocable: es lo
              que dice que esto agrega algo y no abre una ficha. Cuadrado,
              como todo el resto. */}
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-chapa bg-esmalte text-esmalte-texto"
          >
            <IconoMas densidad="cliente" className="h-5 w-5" />
          </span>
          {enElPedido > 0 && (
            <Pastilla tono="exito" densidad="cliente">
              {enElPedido} en tu pedido
            </Pastilla>
          )}
        </span>
      </span>
    </Tarjeta>
  );
}

export function BarraPedido({
  unidades,
  total,
  hayNoDisponibles,
  textoVacio,
  textoAbrir,
  onAbrir,
}: {
  unidades: number;
  total: number;
  hayNoDisponibles: boolean;
  // Lo que dice cuando todavía no hay nada, y el botón cuando sí: cambian
  // entre las dos pantallas ("Tu pedido" / "Tu pedido para la mesa").
  textoVacio: string;
  textoAbrir: string;
  onAbrir: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto mx-auto max-w-2xl">
        {unidades === 0 ? (
          <Tarjeta densidad="cliente" className="flex items-center justify-between gap-4">
            <span className="min-w-0">
              <span className="block font-bold text-tinta">{textoVacio}</span>
              <span className="block text-sm text-tinta-suave">
                Tocá un producto para agregarlo
              </span>
            </span>
            <span className="shrink-0 font-display text-xl text-tinta-suave tabular-nums">
              {formatearPrecio(0)}
            </span>
          </Tarjeta>
        ) : (
          // Una sola clase de fondo en cada rama: cuál gana no lo decide el
          // orden del `className`.
          <button
            type="button"
            onClick={onAbrir}
            className={`flex w-full items-center gap-3 rounded-chapa borde-cliente border-tinta px-4 py-3.5 shadow-chapa active:translate-x-px active:translate-y-px active:shadow-chapa-sm ${
              hayNoDisponibles
                ? "bg-error-solido text-error-texto-solido"
                : "bg-esmalte text-esmalte-texto"
            }`}
          >
            <span className="flex h-9 min-w-9 items-center justify-center rounded-chapa bg-papel px-2 text-base font-bold text-tinta tabular-nums">
              {unidades}
            </span>
            <span className="flex-1 text-left text-base font-bold uppercase">
              {hayNoDisponibles ? "Revisá tu pedido" : textoAbrir}
            </span>
            <span className="font-display text-xl tabular-nums">
              {formatearPrecio(total)}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export function HojaProducto({
  producto,
  onAgregar,
  onCerrar,
}: {
  producto: ProductoCarta;
  onAgregar: (cantidad: number, nota: string, adicionales: string[]) => void;
  onCerrar: () => void;
}) {
  const [cantidad, setCantidad] = useState(1);
  const [nota, setNota] = useState("");
  // Abierta de entrada solo si el ítem ya trae una aclaración (al reabrirlo
  // desde el pedido): si no, escondería algo que ya está escrito.
  const [notaAbierta, setNotaAbierta] = useState(() => nota.length > 0);
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const adicionalesElegidos = producto.adicionales.filter((adicional) =>
    elegidos.has(adicional.id),
  );
  const subtotal = subtotalLinea(
    producto.precio,
    adicionalesElegidos.map((adicional) => adicional.precioExtra),
    cantidad,
  );

  function alternar(id: string) {
    setElegidos((actuales) => {
      const siguientes = new Set(actuales);
      if (siguientes.has(id)) siguientes.delete(id);
      else siguientes.add(id);
      return siguientes;
    });
  }

  return (
    <Hoja
      densidad="cliente"
      titulo={producto.nombre}
      onCerrar={onCerrar}
      etiquetaCerrar="Volver a la carta"
      pie={
        <Boton
          densidad="cliente"
          ancho="lleno"
          type="button"
          onClick={() =>
            onAgregar(
              cantidad,
              nota,
              adicionalesElegidos.map((adicional) => adicional.id),
            )
          }
          disabled={producto.sinStock}
        >
          {producto.sinStock
            ? "Sin stock por ahora"
            : cantidad > 1
              ? `Agregar ${cantidad} — ${formatearPrecio(subtotal)}`
              : `Agregar — ${formatearPrecio(subtotal)}`}
        </Boton>
      }
    >
      <p className="text-sm font-bold tracking-wide text-tinta-suave uppercase">
        {producto.categoriaNombre}
      </p>
      {producto.descripcion && (
        <p className="mt-2 text-base leading-relaxed text-pretty text-tinta-suave">
          {producto.descripcion}
        </p>
      )}
      <p className="mt-3 font-display text-display-sm tabular-nums">
        {formatearPrecio(producto.precio)}
      </p>

      {producto.sinStock ? (
        <CajaDeEstado tono="aviso" densidad="cliente" className="mt-6">
          Este producto no tiene stock por ahora, así que no se puede pedir.
        </CajaDeEstado>
      ) : (
        <>
          {producto.adicionales.length > 0 && (
            <fieldset className="mt-8">
              {/* Sin mayúsculas: es una pregunta, y las mayúsculas del
                  cliente son para etiquetas cortas tipo "TOTAL". */}
              <legend className="text-lg font-bold">¿Le agregás algo?</legend>
              <p className="text-sm text-tinta-suave">
                Opcional. Podés elegir varios.
              </p>
              <div className="mt-3 space-y-2">
                {producto.adicionales.map((adicional) => (
                  // `checked` y no `defaultChecked`: la excepción de la
                  // sección 4.6 — esto no viaja en ningún
                  // `<form action={...}>`, el pedido lo arma el botón del
                  // pie con el estado de React.
                  <Opcion
                    key={adicional.id}
                    tipo="checkbox"
                    densidad="cliente"
                    checked={elegidos.has(adicional.id)}
                    onChange={() => alternar(adicional.id)}
                    detalle={
                      adicional.precioExtra > 0
                        ? `+ ${formatearPrecio(adicional.precioExtra)}`
                        : "Sin cargo"
                    }
                    className="borde-cliente border-tinta"
                  >
                    {adicional.nombre}
                  </Opcion>
                ))}
              </div>
            </fieldset>
          )}

          {/* Escondida detrás de un botón: la mayoría de los productos no
              la necesita (una gaseosa no lleva aclaración) y un campo abierto
              invita a escribir cualquier cosa, que después alguien tiene que
              leer en la cocina. Sigue siendo opcional y se guarda igual. Una
              vez abierta no se vuelve a cerrar: si se cerrara con algo
              escrito, se mandaría una aclaración que el cliente ya no ve.

              **Este `<textarea>` era el último campo nativo del proyecto
              fuera de `Campo`**, y el segundo de los dos que sostenían el
              andamio de iOS de `globals.css`. Con esto, esa regla se borró. */}
          {notaAbierta ? (
            <Campo
              as="textarea"
              densidad="cliente"
              className="mt-8"
              id="nota-producto"
              etiqueta="¿Alguna aclaración?"
              ayuda="Opcional."
              rows={2}
              // Recién montado, así que el foco y el teclado salen solos:
              // lo acaban de tocar para escribir.
              autoFocus
              maxLength={LIMITES_PEDIDO.notaItem}
              value={nota}
              onChange={(evento) => setNota(evento.target.value)}
              placeholder='Ej: "sin sal", "bien cocida"'
            />
          ) : (
            <Boton
              densidad="cliente"
              variante="secundario"
              ancho="lleno"
              type="button"
              onClick={() => setNotaAbierta(true)}
              icono={<IconoMas densidad="cliente" />}
              className="mt-8"
            >
              Agregar aclaración
            </Boton>
          )}

          <div className="mt-8 flex items-center justify-between gap-4">
            <p className="text-lg font-bold">Cantidad</p>
            <Contador
              valor={cantidad}
              etiqueta={`Cantidad de ${producto.nombre}`}
              onRestar={() => setCantidad((actual) => Math.max(1, actual - 1))}
              onSumar={() =>
                setCantidad((actual) =>
                  Math.min(LIMITES_PEDIDO.cantidad, actual + 1),
                )
              }
            />
          </div>
        </>
      )}
    </Hoja>
  );
}

export function LineaDelPedido({
  linea,
  onCambiarCantidad,
  onQuitar,
}: {
  linea: LineaVista;
  onCambiarCantidad: (delta: number) => void;
  onQuitar: () => void;
}) {
  const disponible = linea.subtotal !== null;
  return (
    <li className="p-4">
      {!disponible && (
        <CajaDeEstado tono="error" densidad="cliente" className="mb-3">
          {linea.motivo}: sacalo para poder seguir.
        </CajaDeEstado>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`text-base font-medium ${
              disponible ? "text-tinta" : "text-error-texto line-through"
            }`}
          >
            {linea.nombre}
          </p>
          {linea.categoriaNombre && (
            <p className="text-sm text-tinta-suave">{linea.categoriaNombre}</p>
          )}
          {linea.adicionales.length > 0 && (
            <p className="mt-0.5 text-sm text-tinta-suave">
              Con:{" "}
              {linea.adicionales.map((adicional) => adicional.nombre).join(", ")}
            </p>
          )}
          {linea.nota && (
            <p className="mt-0.5 text-sm text-tinta-suave italic">
              “{linea.nota}”
            </p>
          )}
        </div>
        {linea.subtotal !== null && (
          <p className="shrink-0 font-display text-xl tabular-nums">
            {formatearPrecio(linea.subtotal)}
          </p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        {disponible ? (
          <Contador
            valor={linea.cantidad}
            etiqueta={`Cantidad de ${linea.nombre}`}
            onRestar={() => onCambiarCantidad(-1)}
            onSumar={() => onCambiarCantidad(1)}
          />
        ) : (
          <span className="text-sm text-error-texto">
            {linea.cantidad} {linea.cantidad === 1 ? "unidad" : "unidades"}
          </span>
        )}
        {/* Disponible: destructivo de poca jerarquía, el caso que hizo que
            `texto` acepte tono. No disponible: ahí sacarlo **es** lo que hay
            que hacer para poder seguir, así que sube a `peligro`. Dos ramas
            y no un ternario en la prop: `tono` solo existe en la rama
            `texto` de la unión de `Boton`. */}
        {disponible ? (
          <Boton
            densidad="cliente"
            variante="texto"
            tono="error"
            type="button"
            onClick={onQuitar}
          >
            Quitar
          </Boton>
        ) : (
          <Boton
            densidad="cliente"
            variante="peligro"
            type="button"
            onClick={onQuitar}
          >
            Quitar
          </Boton>
        )}
      </div>
    </li>
  );
}

/** Las líneas del pedido, tal como se leen al revisarlo antes de mandarlo. */
export function ResumenLineas({ lineas }: { lineas: LineaVista[] }) {
  return (
    <Tarjeta densidad="cliente" relleno="sin">
      <ul>
        {lineas.map((linea, indice) => (
          <li
            key={linea.clave}
            className={`flex items-start justify-between gap-4 px-4 py-3 ${
              indice > 0 ? "borde-t-cliente border-tinta" : ""
            }`}
          >
            <div className="min-w-0">
              <p className="text-base font-medium">
                {linea.cantidad} × {linea.nombre}
              </p>
              {linea.categoriaNombre && (
                <p className="text-sm text-tinta-suave">
                  {linea.categoriaNombre}
                </p>
              )}
              {linea.adicionales.length > 0 && (
                <p className="mt-0.5 text-sm text-tinta-suave">
                  Con:{" "}
                  {linea.adicionales
                    .map((adicional) => adicional.nombre)
                    .join(", ")}
                </p>
              )}
              {linea.nota && (
                <p className="mt-0.5 text-sm text-tinta-suave italic">
                  “{linea.nota}”
                </p>
              )}
            </div>
            <p className="shrink-0 font-display text-xl tabular-nums">
              {formatearPrecio(linea.subtotal ?? 0)}
            </p>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}
