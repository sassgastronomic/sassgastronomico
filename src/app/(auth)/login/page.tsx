"use client";

import { useActionState } from "react";

import { Campo } from "@/components/campo";

import { iniciarSesion, type EstadoLogin } from "./actions";

const ESTADO_INICIAL: EstadoLogin = {};

export default function PaginaLogin() {
  const [estado, accion, pendiente] = useActionState(
    iniciarSesion,
    ESTADO_INICIAL,
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-crema px-4">
      {/* Densidad interna: borde de 1px borde-suave, radio 2px, sin sombra.
          El login es el camino que hacen todos, pero lo hacen sentados y una
          vez por turno: es una pantalla interna, no operativa. */}
      <div className="w-full max-w-sm rounded-interna border-borde-suave borde-interna bg-papel p-8">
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
            <p
              role="alert"
              className="rounded-interna border-error-texto borde-interna bg-error-suave px-3 py-2 text-sm text-error-texto"
            >
              {estado.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pendiente}
            className="min-h-[var(--alto-interna)] w-full rounded-interna bg-esmalte px-3 py-2 text-sm font-medium text-esmalte-texto transition hover:bg-esmalte-oscuro disabled:cursor-not-allowed disabled:bg-apagado disabled:text-crema"
          >
            {pendiente ? "Ingresando…" : "Ingresar"}
          </button>
        </form>
      </div>
    </main>
  );
}
