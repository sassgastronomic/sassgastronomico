"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";
import type { Database } from "@/types/database";

import {
  actualizarCategoria,
  type CampoEditarCategoria,
  type EstadoEditarCategoria,
} from "./actions";

type CategoriaEditable = Pick<
  Database["public"]["Tables"]["categorias"]["Row"],
  "id" | "nombre" | "sector_id" | "activo"
>;

type SectorOpcion = Pick<
  Database["public"]["Tables"]["sectores"]["Row"],
  "id" | "nombre" | "activo"
>;

const ESTADO_INICIAL: EstadoEditarCategoria = {};

export function FormularioEditarCategoria({
  categoria,
  sectores,
}: {
  categoria: CategoriaEditable;
  sectores: SectorOpcion[];
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarCategoria,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(
    estado.valores?.nombre ?? categoria.nombre,
  );

  // Un solo contador para los dos `<select>` de la pantalla: los dos se
  // remontan juntos en cada envío. Ver "Trampa conocida: el reset del
  // formulario" en docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refSector = useRef<HTMLSelectElement>(null);
  const refActivo = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoEditarCategoria,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      sector_id: refSector,
      activo: refActivo,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  return (
    <Tarjeta
      as="form"
      densidad="interna"
      action={accion}
      className="max-w-xl space-y-4"
    >
      <input type="hidden" name="id" value={categoria.id} />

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
        as="select"
        densidad="interna"
        key={`sector-${intento}`}
        ref={refSector}
        id="sector_id"
        name="sector_id"
        etiqueta="Sector"
        defaultValue={estado.valores?.sectorId ?? categoria.sector_id}
        error={estado.campo === "sector_id" ? estado.error : undefined}
        ayuda={
          estado.campo === "sector_id"
            ? undefined
            : "Si cambiás el sector, los productos de esta categoría que no tengan un sector propio van a pasar a usar el nuevo automáticamente."
        }
      >
        {sectores.map((sector) => (
          <option key={sector.id} value={sector.id}>
            {sector.nombre}
            {!sector.activo && " (inactivo)"}
          </option>
        ))}
      </Campo>

      <Campo
        as="select"
        densidad="interna"
        key={`activo-${intento}`}
        ref={refActivo}
        id="activo"
        name="activo"
        etiqueta="Estado"
        defaultValue={estado.valores?.activo ?? String(categoria.activo)}
        error={estado.campo === "activo" ? estado.error : undefined}
      >
        <option value="true">Activa</option>
        <option value="false">Inactiva</option>
      </Campo>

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
