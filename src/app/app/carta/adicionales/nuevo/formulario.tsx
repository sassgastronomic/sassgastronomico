"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";

import {
  crearAdicional,
  type CampoNuevoAdicional,
  type EstadoNuevoAdicional,
} from "./actions";

const ESTADO_INICIAL: EstadoNuevoAdicional = {};

export function FormularioNuevoAdicional() {
  const [estado, accion, pendiente] = useActionState(
    crearAdicional,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");
  const [precioExtra, setPrecioExtra] = useState(
    estado.valores?.precioExtra ?? "0",
  );

  // Sin contador de intento: los dos campos son de texto y van controlados,
  // así que sobreviven el reset por su cuenta. Ver "Trampa conocida: el reset
  // del formulario" en docs/ARQUITECTURA.md.
  const refNombre = useRef<HTMLInputElement>(null);
  const refPrecio = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoNuevoAdicional,
      React.RefObject<HTMLInputElement | null>
    > = {
      nombre: refNombre,
      precio_extra: refPrecio,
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
        ayuda="0 si es gratis."
        error={estado.campo === "precio_extra" ? estado.error : undefined}
      />

      {estado.error && !estado.campo && (
        <CajaDeEstado tono="error" densidad="interna">
          {estado.error}
        </CajaDeEstado>
      )}

      <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
        {pendiente ? "Creando…" : "Crear adicional"}
      </Boton>
    </Tarjeta>
  );
}
