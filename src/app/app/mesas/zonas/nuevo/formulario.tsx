"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";

import {
  crearZona,
  type CampoNuevaZona,
  type EstadoNuevaZona,
} from "./actions";

const ESTADO_INICIAL: EstadoNuevaZona = {};

export function FormularioNuevaZona() {
  const [estado, accion, pendiente] = useActionState(crearZona, ESTADO_INICIAL);

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");

  const refNombre = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<CampoNuevaZona, React.RefObject<HTMLInputElement | null>> = {
      nombre: refNombre,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  // Sin contador de intento: esta pantalla no tiene ningún `<select>`, y un
  // `<input>` de texto controlado sobrevive el reset por su cuenta (React le
  // mantiene el `defaultValue` al día).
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
        ayuda={estado.campo === "nombre" ? undefined : "Ej: Salón, Terraza, Vereda."}
      />

      {estado.error && !estado.campo && (
        <CajaDeEstado tono="error" densidad="interna">
          {estado.error}
        </CajaDeEstado>
      )}

      <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
        {pendiente ? "Creando…" : "Crear zona"}
      </Boton>
    </Tarjeta>
  );
}
