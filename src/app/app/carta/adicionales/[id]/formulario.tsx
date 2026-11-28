"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { GrupoOpciones, Opcion } from "@/components/opcion";
import { Tarjeta } from "@/components/tarjeta";
import type { Database } from "@/types/database";

import {
  actualizarAdicional,
  type CampoEditarAdicional,
  type EstadoEditarAdicional,
} from "./actions";

type AdicionalEditable = Pick<
  Database["public"]["Tables"]["adicionales"]["Row"],
  "id" | "nombre" | "precio_extra" | "activo"
>;

type ProductoOpcion = {
  id: string;
  nombre: string;
};

type CategoriaConProductos = {
  id: string;
  nombre: string;
  productos: ProductoOpcion[];
};

const ESTADO_INICIAL: EstadoEditarAdicional = {};

export function FormularioEditarAdicional({
  adicional,
  categorias,
  productosAsignadosIniciales,
}: {
  adicional: AdicionalEditable;
  categorias: CategoriaConProductos[];
  productosAsignadosIniciales: string[];
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarAdicional,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(
    estado.valores?.nombre ?? adicional.nombre,
  );
  const [precioExtra, setPrecioExtra] = useState(
    estado.valores?.precioExtra ?? String(adicional.precio_extra),
  );
  const [productosAsignados, setProductosAsignados] = useState<string[]>(
    estado.valores?.productosAsignados ?? productosAsignadosIniciales,
  );

  // Remonte del `<select>` de estado en cada envío. Los checkboxes van con
  // `defaultChecked` y no lo necesitan. Ver "Trampa conocida: el reset del
  // formulario" en docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refPrecio = useRef<HTMLInputElement>(null);
  const refActivo = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoEditarAdicional,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      precio_extra: refPrecio,
      activo: refActivo,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  function alternarProducto(productoId: string, marcado: boolean) {
    setProductosAsignados((actuales) =>
      marcado
        ? [...actuales, productoId]
        : actuales.filter((id) => id !== productoId),
    );
  }

  const hayProductos = categorias.some(
    (categoria) => categoria.productos.length > 0,
  );

  return (
    <Tarjeta
      as="form"
      densidad="interna"
      action={accion}
      className="max-w-xl space-y-6"
    >
      <input type="hidden" name="id" value={adicional.id} />

      <div className="space-y-4">
        <Campo
          densidad="interna"
          ref={refNombre}
          id="nombre"
          name="nombre"
          etiqueta="Nombre"
          required
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          error={estado.campo === "nombre" ? estado.error : undefined}
        />

        <div className="grid grid-cols-2 gap-4">
          <Campo
            densidad="interna"
            ref={refPrecio}
            id="precio_extra"
            name="precio_extra"
            etiqueta="Precio extra"
            type="number"
            min={0}
            step="0.01"
            required
            value={precioExtra}
            onChange={(evento) => setPrecioExtra(evento.target.value)}
            error={estado.campo === "precio_extra" ? estado.error : undefined}
            ayuda={
              estado.campo === "precio_extra" ? undefined : "0 si es gratis."
            }
          />

          <Campo
            as="select"
            densidad="interna"
            key={`activo-${intento}`}
            ref={refActivo}
            id="activo"
            name="activo"
            etiqueta="Estado"
            defaultValue={estado.valores?.activo ?? String(adicional.activo)}
            error={estado.campo === "activo" ? estado.error : undefined}
          >
            <option value="true">Activo</option>
            <option value="false">Inactivo</option>
          </Campo>
        </div>
      </div>

      <GrupoOpciones
        densidad="interna"
        etiqueta="Productos"
        ayuda="A qué productos se les ofrece este adicional."
        className="borde-t-interna border-borde-suave pt-4"
      >
        {!hayProductos ? (
          <p className="mt-2 text-sm text-tinta-suave">
            Todavía no hay productos activos cargados.
          </p>
        ) : (
          <div className="mt-2 max-h-80 space-y-4 overflow-y-auto rounded-interna border-borde-suave borde-interna p-3">
            {categorias.map(
              (categoria) =>
                categoria.productos.length > 0 && (
                  <div key={categoria.id}>
                    <p className="mb-1 text-xs font-medium text-tinta-suave">
                      {categoria.nombre}
                    </p>
                    <div className="space-y-1">
                      {categoria.productos.map((producto) => (
                        <Opcion
                          key={producto.id}
                          tipo="checkbox"
                          densidad="interna"
                          name="producto_id"
                          value={producto.id}
                          defaultChecked={productosAsignados.includes(
                            producto.id,
                          )}
                          onChange={(evento) =>
                            alternarProducto(
                              producto.id,
                              evento.target.checked,
                            )
                          }
                        >
                          {producto.nombre}
                        </Opcion>
                      ))}
                    </div>
                  </div>
                ),
            )}
          </div>
        )}
      </GrupoOpciones>

      {estado.error && !estado.campo && (
        <CajaDeEstado tono="error" densidad="interna">
          {estado.error}
        </CajaDeEstado>
      )}

      <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
        {pendiente ? "Guardando…" : "Guardar cambios"}
      </Boton>
    </Tarjeta>
  );
}
