"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";

import {
  crearCategoria,
  type CampoNuevaCategoria,
  type EstadoNuevaCategoria,
} from "./actions";

type SectorOpcion = { id: string; nombre: string };

const ESTADO_INICIAL: EstadoNuevaCategoria = {};

export function FormularioNuevaCategoria({
  sectores,
}: {
  sectores: SectorOpcion[];
}) {
  const [estado, accion, pendiente] = useActionState(
    crearCategoria,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");

  // Remonte del `<select>` en cada envío — ver "Trampa conocida: el reset del
  // formulario" en docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refSector = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoNuevaCategoria,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      sector_id: refSector,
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
        defaultValue={estado.valores?.sectorId ?? sectores[0]?.id ?? ""}
        error={estado.campo === "sector_id" ? estado.error : undefined}
      >
        {sectores.map((sector) => (
          <option key={sector.id} value={sector.id}>
            {sector.nombre}
          </option>
        ))}
      </Campo>

      {estado.error && !estado.campo && (
        <CajaDeEstado tono="error" densidad="interna">
          {estado.error}
        </CajaDeEstado>
      )}

      <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
        {pendiente ? "Creando…" : "Crear categoría"}
      </Boton>
    </Tarjeta>
  );
}
