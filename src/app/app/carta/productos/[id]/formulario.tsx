"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { GrupoOpciones, Opcion } from "@/components/opcion";
import { Tarjeta } from "@/components/tarjeta";
import type { Database } from "@/types/database";

import {
  actualizarProducto,
  type CampoEditarProducto,
  type EstadoEditarProducto,
} from "./actions";

type ProductoEditable = Pick<
  Database["public"]["Tables"]["productos"]["Row"],
  "id" | "categoria_id" | "nombre" | "descripcion" | "precio" | "activo"
>;

type CategoriaOpcion = Pick<
  Database["public"]["Tables"]["categorias"]["Row"],
  "id" | "nombre" | "activo"
> & { sectorNombre: string };

type AdicionalOpcion = Pick<
  Database["public"]["Tables"]["adicionales"]["Row"],
  "id" | "nombre" | "precio_extra"
>;

const formateadorPrecio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

const ESTADO_INICIAL: EstadoEditarProducto = {};

export function FormularioEditarProducto({
  producto,
  categorias,
  adicionales,
  adicionalesAsignadosIniciales,
}: {
  producto: ProductoEditable;
  categorias: CategoriaOpcion[];
  adicionales: AdicionalOpcion[];
  adicionalesAsignadosIniciales: string[];
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarProducto,
    ESTADO_INICIAL,
  );

  const [categoriaId, setCategoriaId] = useState(
    estado.valores?.categoriaId ?? producto.categoria_id,
  );
  const [nombre, setNombre] = useState(estado.valores?.nombre ?? producto.nombre);
  const [descripcion, setDescripcion] = useState(
    estado.valores?.descripcion ?? producto.descripcion ?? "",
  );
  const [precio, setPrecio] = useState(
    estado.valores?.precio ?? String(producto.precio),
  );
  const [adicionalesAsignados, setAdicionalesAsignados] = useState<string[]>(
    estado.valores?.adicionalesAsignados ?? adicionalesAsignadosIniciales,
  );

  // Un solo contador para los dos `<select>`. Los checkboxes no lo necesitan:
  // van con `defaultChecked`, que React mantiene al día en cada render. Ver
  // "Trampa conocida: el reset del formulario" en docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refCategoria = useRef<HTMLSelectElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  const refPrecio = useRef<HTMLInputElement>(null);
  const refActivo = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoEditarProducto,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      categoria_id: refCategoria,
      nombre: refNombre,
      precio: refPrecio,
      activo: refActivo,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  // Se prepara en el sector de la categoría elegida: no hay forma de
  // pisarlo desde acá (decisión de negocio, ver docs/SCHEMA.md). Se
  // recalcula solo al cambiar `categoriaId`, sin efecto extra.
  const sectorDeLaCategoria =
    categorias.find((categoria) => categoria.id === categoriaId)
      ?.sectorNombre ?? "—";

  function alternarAdicional(adicionalId: string, marcado: boolean) {
    setAdicionalesAsignados((actuales) =>
      marcado
        ? [...actuales, adicionalId]
        : actuales.filter((id) => id !== adicionalId),
    );
  }

  return (
    <Tarjeta
      as="form"
      densidad="interna"
      action={accion}
      className="max-w-xl space-y-4"
    >
      <input type="hidden" name="id" value={producto.id} />

      <Campo
        as="select"
        densidad="interna"
        key={`categoria-${intento}`}
        ref={refCategoria}
        id="categoria_id"
        name="categoria_id"
        etiqueta="Categoría"
        defaultValue={estado.valores?.categoriaId ?? producto.categoria_id}
        onChange={(evento) => setCategoriaId(evento.target.value)}
        error={estado.campo === "categoria_id" ? estado.error : undefined}
        ayuda={
          <>
            {estado.campo === "categoria_id" ? null : (
              <span className="block">
                Si cambiás la categoría, el producto pasa al final de la nueva.
              </span>
            )}
            <span className="block">
              Se prepara en: {sectorDeLaCategoria}
            </span>
          </>
        }
      >
        {categorias.map((categoria) => (
          <option key={categoria.id} value={categoria.id}>
            {categoria.nombre}
            {!categoria.activo && " (inactiva)"}
          </option>
        ))}
      </Campo>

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

      <Campo
        as="textarea"
        densidad="interna"
        id="descripcion"
        name="descripcion"
        etiqueta="Descripción (opcional)"
        rows={2}
        value={descripcion}
        onChange={(evento) => setDescripcion(evento.target.value)}
      />

      <Campo
        densidad="interna"
        ref={refPrecio}
        id="precio"
        name="precio"
        etiqueta="Precio"
        type="number"
        min={0}
        step="0.01"
        required
        value={precio}
        onChange={(evento) => setPrecio(evento.target.value)}
        error={estado.campo === "precio" ? estado.error : undefined}
      />

      <Campo
        as="select"
        densidad="interna"
        key={`activo-${intento}`}
        ref={refActivo}
        id="activo"
        name="activo"
        etiqueta="Estado"
        defaultValue={estado.valores?.activo ?? String(producto.activo)}
        error={estado.campo === "activo" ? estado.error : undefined}
      >
        <option value="true">Activo</option>
        <option value="false">Inactivo</option>
      </Campo>

      <GrupoOpciones
        densidad="interna"
        etiqueta="Adicionales"
        ayuda="Cuáles ofrece este producto."
        className="borde-t-interna border-borde-suave pt-4"
      >
        {adicionales.length === 0 ? (
          <p className="mt-2 text-sm text-tinta-suave">
            Todavía no hay adicionales cargados.{" "}
            <Link
              href="/app/carta/adicionales"
              className="font-medium text-esmalte underline underline-offset-2 transition-colors hover:text-esmalte-oscuro"
            >
              Creá uno acá →
            </Link>
          </p>
        ) : (
          <div className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-interna border-borde-suave borde-interna p-3">
            {adicionales.map((adicional) => (
              <Opcion
                key={adicional.id}
                tipo="checkbox"
                densidad="interna"
                name="adicional_id"
                value={adicional.id}
                defaultChecked={adicionalesAsignados.includes(adicional.id)}
                onChange={(evento) =>
                  alternarAdicional(adicional.id, evento.target.checked)
                }
              >
                {adicional.nombre}{" "}
                <span className="text-tinta-suave">
                  (
                  {adicional.precio_extra === 0
                    ? "sin cargo"
                    : formateadorPrecio.format(adicional.precio_extra)}
                  )
                </span>
              </Opcion>
            ))}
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
