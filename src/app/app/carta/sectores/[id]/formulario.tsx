"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";
import type { Database } from "@/types/database";

import {
  actualizarSector,
  type CampoEditarSector,
  type EstadoEditarSector,
} from "./actions";

type SectorEditable = Pick<
  Database["public"]["Tables"]["sectores"]["Row"],
  "id" | "nombre" | "activo"
>;

const ESTADO_INICIAL: EstadoEditarSector = {};

export function FormularioEditarSector({
  sector,
}: {
  sector: SectorEditable;
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarSector,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(
    estado.valores?.nombre ?? sector.nombre,
  );

  // Número de intento, para remontar el `<select>` en cada envío: React pide
  // un `form.reset()` por envío y para un select no mantiene el atributo por
  // defecto al día, así que sin esto el estado vuelve al valor que pintó el
  // servidor. Ver "Trampa conocida: el reset del formulario" en
  // docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refActivo = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoEditarSector,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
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
      <input type="hidden" name="id" value={sector.id} />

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

      {/* Sin estado propio: el select va sin controlar, así que el valor lo
          lee el `FormData` del DOM y el `defaultValue` solo decide con qué
          arranca — el del sector, o el que se mandó si hubo error. */}
      <Campo
        as="select"
        densidad="interna"
        key={`activo-${intento}`}
        ref={refActivo}
        id="activo"
        name="activo"
        etiqueta="Estado"
        defaultValue={estado.valores?.activo ?? String(sector.activo)}
        error={estado.campo === "activo" ? estado.error : undefined}
      >
        <option value="true">Activo</option>
        <option value="false">Inactivo</option>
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
