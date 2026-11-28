"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";

import { crearSector, type EstadoNuevoSector } from "./actions";

const ESTADO_INICIAL: EstadoNuevoSector = {};

export function FormularioNuevoSector() {
  const [estado, accion, pendiente] = useActionState(
    crearSector,
    ESTADO_INICIAL,
  );

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");

  // Sin contador de intento: esta pantalla no tiene ningún `<select>`, y un
  // `<input>` de texto controlado sobrevive el reset por su cuenta (React le
  // mantiene al día el atributo por defecto). Ver "Trampa conocida: el reset
  // del formulario" en docs/ARQUITECTURA.md.
  const refNombre = useRef<HTMLInputElement>(null);

  // Único campo del form: no hace falta un mapa campo → ref.
  useEffect(() => {
    if (estado.campo === "nombre") {
      refNombre.current?.focus();
    }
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

      {estado.error && !estado.campo && (
        <CajaDeEstado tono="error" densidad="interna">
          {estado.error}
        </CajaDeEstado>
      )}

      <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
        {pendiente ? "Creando…" : "Crear sector"}
      </Boton>
    </Tarjeta>
  );
}
