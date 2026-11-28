"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";

import {
  crearProducto,
  type CampoNuevoProducto,
  type EstadoNuevoProducto,
} from "./actions";

type CategoriaOpcion = { id: string; nombre: string; sectorNombre: string };

const ESTADO_INICIAL: EstadoNuevoProducto = {};

export function FormularioNuevoProducto({
  categorias,
  categoriaPreseleccionada,
}: {
  categorias: CategoriaOpcion[];
  categoriaPreseleccionada: string;
}) {
  const [estado, accion, pendiente] = useActionState(
    crearProducto,
    ESTADO_INICIAL,
  );

  const [categoriaId, setCategoriaId] = useState(
    estado.valores?.categoriaId ?? categoriaPreseleccionada,
  );
  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(
    estado.valores?.descripcion ?? "",
  );
  const [precio, setPrecio] = useState(estado.valores?.precio ?? "");

  // Remonte del `<select>` en cada envío — ver "Trampa conocida: el reset del
  // formulario" en docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refCategoria = useRef<HTMLSelectElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  const refPrecio = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoNuevoProducto,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      categoria_id: refCategoria,
      nombre: refNombre,
      precio: refPrecio,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  // Se prepara en el sector de la categoría elegida: no hay forma de
  // pisarlo desde acá (decisión de negocio, ver docs/SCHEMA.md). Se
  // recalcula solo al cambiar `categoriaId`, sin efecto extra.
  const sectorDeLaCategoria =
    categorias.find((categoria) => categoria.id === categoriaId)
      ?.sectorNombre ?? "—";

  return (
    <Tarjeta
      as="form"
      densidad="interna"
      action={accion}
      className="max-w-xl space-y-4"
    >
      {/* El `onChange` acá no es la fuente del valor —eso lo lee el
          `FormData` del DOM— sino lo que mantiene al día el "Se prepara en:"
          de abajo. */}
      <Campo
        as="select"
        densidad="interna"
        key={`categoria-${intento}`}
        ref={refCategoria}
        id="categoria_id"
        name="categoria_id"
        etiqueta="Categoría"
        defaultValue={estado.valores?.categoriaId ?? categoriaPreseleccionada}
        onChange={(evento) => setCategoriaId(evento.target.value)}
        error={estado.campo === "categoria_id" ? estado.error : undefined}
        ayuda={`Se prepara en: ${sectorDeLaCategoria}`}
      >
        {categorias.map((categoria) => (
          <option key={categoria.id} value={categoria.id}>
            {categoria.nombre}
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

      {estado.error && !estado.campo && (
        <CajaDeEstado tono="error" densidad="interna">
          {estado.error}
        </CajaDeEstado>
      )}

      <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
        {pendiente ? "Creando…" : "Crear producto"}
      </Boton>
    </Tarjeta>
  );
}
