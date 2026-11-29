"use client";

import { useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { Opcion } from "@/components/opcion";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";

export type ProductoPreview = {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  sinStock: boolean;
  // true si el cliente lo ve hoy en la carta (categoría y producto activos).
  visible: boolean;
  adicionales: { nombre: string; precioExtra: number }[];
};

export type CategoriaPreview = {
  id: string;
  nombre: string;
  sectorNombre: string;
  visible: boolean;
  productos: ProductoPreview[];
};

const formateadorPrecio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

/**
 * **Densidad interna, por dentro y por fuera.** El nombre engaña: esto no
 * dibuja la carta como la ve el cliente, dibuja **qué items le llegarían**,
 * que es otra cosa. Lo que agrega —la pastilla "No se ve en la carta", el
 * sector de cada categoría (dato interno, el cliente no lo ve), el filtro de
 * inactivos— no existe en la carta pública y es casi la mitad de lo que se
 * lee acá. Con densidad cliente adentro, esas anotaciones quedarían en una
 * densidad distinta de lo que anotan, y el dueño leería una herramienta de
 * auditoría con letra de 15px, borde de 3px y sombra dura.
 *
 * Que sea interna no es una renuncia: la carta de verdad existe y es
 * pública, así que "verla como la ve el cliente" se resuelve abriendo
 * /{slug}/carta, no imitándola acá. El día que se quiera un WYSIWYG real, es
 * un rediseño, no un cambio de densidad.
 *
 * Vista previa compacta y navegable: cada categoría es un <details>
 * nativo (se abre/cierra clickeando el <summary>, sin necesitar JS para
 * eso). "Expandir todo"/"Contraer todo" sí necesitan JS — como el resto
 * de este componente, que ya es Client Component por el interruptor de
 * inactivos — y manipulan el DOM directo por ref en vez de controlar
 * `open` por estado de React: así el toggle nativo de cada <summary>
 * nunca queda peleado con un re-render.
 */
export function VistaPreviaCarta({
  categorias,
}: {
  categorias: CategoriaPreview[];
}) {
  const [mostrarInactivos, setMostrarInactivos] = useState(false);
  const refLista = useRef<HTMLDivElement>(null);

  const categoriasVisibles = categorias.filter(
    (categoria) => categoria.visible || mostrarInactivos,
  );

  // Todas cerradas por defecto, salvo que haya una sola categoría en toda
  // la carta (ahí no tiene sentido esconderla). Valor fijo, no estado: ver
  // el comentario de arriba sobre por qué `open` no se controla acá.
  const abiertoPorDefecto = categorias.length === 1;

  function expandirTodo() {
    refLista.current?.querySelectorAll("details").forEach((detalle) => {
      detalle.open = true;
    });
  }

  function contraerTodo() {
    refLista.current?.querySelectorAll("details").forEach((detalle) => {
      detalle.open = false;
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Opcion
          tipo="checkbox"
          densidad="interna"
          checked={mostrarInactivos}
          onChange={(evento) => setMostrarInactivos(evento.target.checked)}
        >
          Mostrar lo inactivo
        </Opcion>

        <div className="flex gap-2">
          <Boton
            densidad="interna"
            variante="secundario"
            type="button"
            onClick={expandirTodo}
          >
            Expandir todo
          </Boton>
          <Boton
            densidad="interna"
            variante="secundario"
            type="button"
            onClick={contraerTodo}
          >
            Contraer todo
          </Boton>
        </div>
      </div>

      <Tarjeta
        densidad="interna"
        relleno="sin"
        ref={refLista}
        className="divide-y divide-borde-suave"
      >
        {categoriasVisibles.map((categoria) => {
          const productosVisibles = categoria.productos.filter(
            (producto) => producto.visible || mostrarInactivos,
          );

          return (
            <details
              key={categoria.id}
              open={abiertoPorDefecto}
              className={categoria.visible ? "" : "opacity-60"}
            >
              <summary className="cursor-pointer select-none px-4 py-2.5 sm:px-6">
                <div className="inline-flex w-[calc(100%-1.25rem)] flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 align-middle">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-bold text-tinta">
                      {categoria.nombre}
                    </span>
                    {!categoria.visible && (
                      <Pastilla tono="aviso" densidad="interna">
                        No se ve en la carta
                      </Pastilla>
                    )}
                  </div>
                  <span className="text-xs text-tinta-suave">
                    {productosVisibles.length}{" "}
                    {productosVisibles.length === 1 ? "producto" : "productos"}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-tinta-suave">
                  Sector: {categoria.sectorNombre} (dato interno, el cliente
                  no lo ve)
                </div>
              </summary>

              <div className="divide-y divide-borde-suave borde-t-interna border-borde-suave px-4 pb-2 sm:px-6">
                {productosVisibles.length === 0 ? (
                  <p className="py-2 text-sm text-tinta-suave">
                    Todavía no hay productos acá.
                  </p>
                ) : (
                  productosVisibles.map((producto) => {
                    const claseTexto = producto.sinStock
                      ? "text-tinta-suave"
                      : "text-tinta";
                    return (
                      <div
                        key={producto.id}
                        className={`py-1.5 ${producto.visible ? "" : "opacity-60"}`}
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <p className={`text-sm font-medium ${claseTexto}`}>
                            {producto.nombre}
                            {producto.sinStock && (
                              <Pastilla
                                tono="neutro"
                                densidad="interna"
                                className="ml-1.5"
                              >
                                Sin stock
                              </Pastilla>
                            )}
                            {!producto.visible && (
                              <Pastilla
                                tono="aviso"
                                densidad="interna"
                                className="ml-1.5"
                              >
                                No se ve en la carta
                              </Pastilla>
                            )}
                          </p>
                          <p
                            className={`shrink-0 text-sm font-medium tabular-nums ${claseTexto}`}
                          >
                            {formateadorPrecio.format(producto.precio)}
                          </p>
                        </div>
                        {producto.descripcion && (
                          <p className="text-xs text-tinta-suave">
                            {producto.descripcion}
                          </p>
                        )}
                        {producto.adicionales.length > 0 && (
                          <p className="text-xs text-tinta-suave">
                            Adicionales:{" "}
                            {producto.adicionales
                              .map((adicional) =>
                                adicional.precioExtra === 0
                                  ? adicional.nombre
                                  : `${adicional.nombre} (+${formateadorPrecio.format(adicional.precioExtra)})`,
                              )
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </details>
          );
        })}
      </Tarjeta>
    </div>
  );
}
