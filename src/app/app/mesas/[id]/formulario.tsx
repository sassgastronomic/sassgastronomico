"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";
import type { Database } from "@/types/database";

import {
  actualizarMesa,
  type CampoEditarMesa,
  type EstadoEditarMesa,
} from "./actions";

type MesaEditable = Pick<
  Database["public"]["Tables"]["mesas"]["Row"],
  "id" | "nombre" | "activo" | "zona_id"
>;

type ZonaOpcion = Pick<
  Database["public"]["Tables"]["zonas"]["Row"],
  "id" | "nombre" | "activo"
>;

const ESTADO_INICIAL: EstadoEditarMesa = {};

export function FormularioEditarMesa({
  mesa,
  zonas,
  tieneCuentaAbierta,
}: {
  mesa: MesaEditable;
  zonas: ZonaOpcion[];
  tieneCuentaAbierta: boolean;
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarMesa,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? mesa.nombre);

  // Un solo contador para los dos `<select>` — ver "Trampa conocida: el reset
  // del formulario" en docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refZona = useRef<HTMLSelectElement>(null);
  const refActivo = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoEditarMesa,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      zona: refZona,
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
      <input type="hidden" name="id" value={mesa.id} />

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
        key={`zona-${intento}`}
        ref={refZona}
        id="zona_id"
        name="zona_id"
        etiqueta="Zona"
        defaultValue={estado.valores?.zonaId ?? mesa.zona_id}
        error={estado.campo === "zona" ? estado.error : undefined}
      >
        {zonas.map((zona) => (
          <option key={zona.id} value={zona.id}>
            {zona.nombre}
            {!zona.activo && " (inactiva)"}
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
        defaultValue={estado.valores?.activo ?? String(mesa.activo)}
        error={estado.campo === "activo" ? estado.error : undefined}
        ayuda={
          estado.campo !== "activo" && tieneCuentaAbierta
            ? "Esta mesa tiene una cuenta abierta: no se puede desactivar hasta que se cierre."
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
