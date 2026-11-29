"use client";

import { useActionState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";

import { iniciarSesion, type EstadoLogin } from "./actions";

const ESTADO_INICIAL: EstadoLogin = {};

export default function PaginaLogin() {
  const [estado, accion, pendiente] = useActionState(
    iniciarSesion,
    ESTADO_INICIAL,
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-crema px-4">
      {/* Densidad interna: el login es el camino que hacen todos, pero lo
          hacen sentados y una vez por turno. Es una pantalla interna, no
          operativa. */}
      <Tarjeta densidad="interna" className="w-full max-w-sm">
        <h1 className="mb-1 text-lg font-extrabold">Iniciar sesión</h1>
        <p className="mb-6 text-sm text-tinta-suave">
          Ingresá con la cuenta que te creó el administrador.
        </p>

        <form action={accion} className="space-y-4">
          <Campo
            densidad="interna"
            id="identificador"
            name="identificador"
            etiqueta="Email o usuario"
            type="text"
            autoComplete="username"
            required
          />

          <Campo
            densidad="interna"
            id="password"
            name="password"
            etiqueta="Contraseña"
            type="password"
            autoComplete="current-password"
            required
          />

          {/* El error del login no se ata a un campo a propósito: el mensaje
              es genérico para no filtrar si el email existe (ver
              ./actions.ts), así que no corresponde señalar uno de los dos. */}
          {estado.error && (
            <CajaDeEstado tono="error" densidad="interna">
              {estado.error}
            </CajaDeEstado>
          )}

          {/* `cargando` y no `disabled`: además de dejarlo inerte,
              prende la franja de la sección 6. Es el único envío de esta
              pantalla, así que es donde más se nota que algo está pasando. */}
          <Boton
            densidad="interna"
            type="submit"
            ancho="lleno"
            cargando={pendiente}
          >
            {pendiente ? "Ingresando…" : "Ingresar"}
          </Boton>
        </form>
      </Tarjeta>
    </main>
  );
}
