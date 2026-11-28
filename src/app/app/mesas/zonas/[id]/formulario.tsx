"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";
import type { Database } from "@/types/database";

import {
  actualizarZona,
  type CampoEditarZona,
  type EstadoEditarZona,
} from "./actions";

type ZonaEditable = Pick<
  Database["public"]["Tables"]["zonas"]["Row"],
  "id" | "nombre" | "activo"
>;

const ESTADO_INICIAL: EstadoEditarZona = {};

export function FormularioEditarZona({
  zona,
  tieneCuentaAbierta,
}: {
  zona: ZonaEditable;
  tieneCuentaAbierta: boolean;
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarZona,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? zona.nombre);

  // Remonte del `<select>` en cada envío — ver "Trampa conocida: el reset del
  // formulario" en docs/ARQUITECTURA.md.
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
      CampoEditarZona,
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
      <input type="hidden" name="id" value={zona.id} />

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
        key={`activo-${intento}`}
        ref={refActivo}
        id="activo"
        name="activo"
        etiqueta="Estado"
        defaultValue={estado.valores?.activo ?? String(zona.activo)}
        error={estado.campo === "activo" ? estado.error : undefined}
        ayuda={
          estado.campo !== "activo" && tieneCuentaAbierta
            ? "Esta zona tiene una mesa con una cuenta abierta: no se puede desactivar hasta que se cierre."
            : undefined
        }
      >
        <option value="true">Activa</option>
        <option value="false" disabled={tieneCuentaAbierta}>
          Inactiva{tieneCuentaAbierta ? " (tiene una cuenta abierta)" : ""}
        </option>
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
