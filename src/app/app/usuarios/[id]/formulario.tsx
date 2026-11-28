"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { GrupoOpciones, Opcion } from "@/components/opcion";
import { Tarjeta } from "@/components/tarjeta";
import type { RolAsignable } from "@/lib/usuarios/validacion";

import {
  actualizarUsuario,
  resetearPassword,
  type CampoEditarUsuario,
  type EstadoEditarUsuario,
  type EstadoResetearPassword,
} from "./actions";

type MiembroEditable = {
  id: string;
  rol: RolAsignable;
  activo: boolean;
  nombre: string;
  usuario: string | null;
};

type SectorOpcion = { id: string; nombre: string; activo: boolean };

const ESTADO_INICIAL: EstadoEditarUsuario = {};
const ESTADO_INICIAL_PASSWORD: EstadoResetearPassword = {};

const ETIQUETA_ROL: Record<RolAsignable, string> = {
  mostrador: "Mostrador",
  mozo: "Mozo",
  sector: "Sector",
};

export function FormularioEditarUsuario({
  miembro,
  sectores,
  sectorIdsAsignados,
  permiteMozo,
}: {
  miembro: MiembroEditable;
  sectores: SectorOpcion[];
  sectorIdsAsignados: string[];
  permiteMozo: boolean;
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarUsuario,
    ESTADO_INICIAL,
  );
  const [estadoPassword, accionPassword, pendientePassword] = useActionState(
    resetearPassword,
    ESTADO_INICIAL_PASSWORD,
  );

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? miembro.nombre);
  const [rol, setRol] = useState<string>(estado.valores?.rol ?? miembro.rol);
  const [sectorIds, setSectorIds] = useState<string[]>(
    estado.valores?.sectorIds ?? sectorIdsAsignados,
  );
  const [activo, setActivo] = useState(
    estado.valores?.activo ?? String(miembro.activo),
  );
  const [modoPasswordReset, setModoPasswordReset] = useState("generar");
  const [passwordReset, setPasswordReset] = useState("");

  // Remonte de los dos `<select>` en cada envío — ver "Trampa conocida: el
  // reset del formulario" en docs/ARQUITECTURA.md.
  //
  // Un solo contador para los dos, y solo para el formulario de arriba: el de
  // la contraseña no tiene ningún select, y sus radios y su campo de texto
  // sobreviven el reset por su cuenta. Como cuenta cambios de `estado` y no de
  // `estadoPassword`, resetear una contraseña no remonta nada del otro
  // formulario — React pide el reset de un formulario a la vez, el que se
  // envió.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refRol = useRef<HTMLSelectElement>(null);
  const refSectores = useRef<HTMLFieldSetElement>(null);
  const refActivo = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    if (estado.campo === "sectores") {
      refSectores.current?.focus();
      return;
    }
    const refs: Record<
      Exclude<CampoEditarUsuario, "sectores">,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      rol: refRol,
      activo: refActivo,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  function alternarSector(sectorId: string, marcado: boolean) {
    setSectorIds((actuales) =>
      marcado ? [...actuales, sectorId] : actuales.filter((id) => id !== sectorId),
    );
  }

  return (
    <div className="max-w-xl space-y-6">
      <Tarjeta
      as="form"
      densidad="interna"
      action={accion}
      className="space-y-4"
    >
        <input type="hidden" name="id" value={miembro.id} />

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

        {/* No es un campo: el nombre de usuario no se puede cambiar. Va como
            par nombre/valor y no como etiqueta, porque una etiqueta sin
            control al que apuntar es una etiqueta que miente. */}
        <dl>
          <dt className="text-sm font-medium text-tinta">Nombre de usuario</dt>
          <dd className="mt-0.5 text-sm text-tinta-suave">
            <span className="font-codigo">{miembro.usuario ?? "—"}</span> (no se
            puede cambiar una vez creado)
          </dd>
        </dl>

        <Campo
          as="select"
          densidad="interna"
          key={`rol-${intento}`}
          ref={refRol}
          id="rol"
          name="rol"
          etiqueta="Rol"
          defaultValue={estado.valores?.rol ?? rol}
          onChange={(evento) => setRol(evento.target.value)}
          error={estado.campo === "rol" ? estado.error : undefined}
        >
          {(Object.keys(ETIQUETA_ROL) as RolAsignable[]).map((valor) => (
            <option
              key={valor}
              value={valor}
              disabled={valor === "mozo" && !permiteMozo}
            >
              {ETIQUETA_ROL[valor]}
              {valor === "mozo" && !permiteMozo
                ? " (necesita plan salón o completo)"
                : ""}
            </option>
          ))}
        </Campo>

        {rol === "sector" && (
          <GrupoOpciones
            densidad="interna"
            etiqueta="Sectores"
            // El foco del error aterriza en el grupo y no en el primer
            // checkbox: el mensaje habla de la elección entera ("elegí al
            // menos uno"), no de una opción suelta.
            ref={refSectores}
            tabIndex={-1}
            error={estado.campo === "sectores" ? estado.error : undefined}
          >
            {sectores.length === 0 ? (
              <p className="mt-1 text-sm text-tinta-suave">
                No hay sectores cargados.
              </p>
            ) : (
              <div className="mt-1 space-y-1 rounded-interna border-borde-suave borde-interna p-3">
                {sectores.map((sector) => (
                  <Opcion
                    key={sector.id}
                    tipo="checkbox"
                    densidad="interna"
                    name="sector_id"
                    value={sector.id}
                    defaultChecked={sectorIds.includes(sector.id)}
                    onChange={(evento) =>
                      alternarSector(sector.id, evento.target.checked)
                    }
                  >
                    {sector.nombre}
                    {!sector.activo && " (inactivo)"}
                  </Opcion>
                ))}
              </div>
            )}
          </GrupoOpciones>
        )}

        <Campo
          as="select"
          densidad="interna"
          key={`activo-${intento}`}
          ref={refActivo}
          id="activo"
          name="activo"
          etiqueta="Estado"
          defaultValue={estado.valores?.activo ?? activo}
          onChange={(evento) => setActivo(evento.target.value)}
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

      <Tarjeta
        as="form"
        densidad="interna"
        action={accionPassword}
        className="space-y-3"
      >
        <input type="hidden" name="id" value={miembro.id} />

        {/* La `<legend>` hace de título de la tarjeta y de etiqueta del grupo
            a la vez: son la misma palabra, así que un `<p>` aparte arriba
            sería la misma etiqueta escrita dos veces. Los avisos van adentro
            del `<fieldset>` porque hablan de la contraseña, igual que las
            opciones.

            El selector queda siempre visible, no solo antes del primer
            reseteo: si desapareciera después de generar/actualizar, un
            segundo reseteo en la misma carga de página se quedaría sin
            `modo_password` que mandar. */}
        <GrupoOpciones densidad="interna" etiqueta="Contraseña">
          {estadoPassword.passwordGenerada && (
            <div className="mt-2 rounded-interna border-aviso-texto borde-interna bg-aviso-suave px-4 py-3 text-sm text-aviso-texto">
              <p className="mb-1 font-medium">Nueva contraseña generada</p>
              <p className="font-codigo text-campo tracking-wide select-all">
                {estadoPassword.passwordGenerada}
              </p>
              <p className="mt-2 text-xs">
                Copiala ahora: no se vuelve a mostrar.
              </p>
            </div>
          )}
          {estadoPassword.actualizada && (
            <p className="mt-2 rounded-interna border-exito-texto borde-interna bg-exito-suave px-4 py-3 text-sm text-exito-texto">
              Contraseña actualizada.
            </p>
          )}

          <div className="mt-2 flex flex-col gap-1">
            <Opcion
              tipo="radio"
              densidad="interna"
              name="modo_password"
              value="generar"
              defaultChecked={modoPasswordReset === "generar"}
              onChange={() => setModoPasswordReset("generar")}
            >
              Generarla automáticamente
            </Opcion>
            <Opcion
              tipo="radio"
              densidad="interna"
              name="modo_password"
              value="manual"
              defaultChecked={modoPasswordReset === "manual"}
              onChange={() => setModoPasswordReset("manual")}
            >
              Escribirla yo
            </Opcion>
          </div>
        </GrupoOpciones>

        {modoPasswordReset === "generar" ? (
          <p className="text-xs text-tinta-suave">
            Se muestra una sola vez después de resetear.
          </p>
        ) : (
          <Campo
            densidad="interna"
            id="password_reset"
            name="password"
            etiqueta="Contraseña nueva"
            etiquetaOculta
            type="password"
            required
            minLength={6}
            value={passwordReset}
            onChange={(evento) => setPasswordReset(evento.target.value)}
            error={
              estadoPassword.campo === "password"
                ? estadoPassword.error
                : undefined
            }
            ayuda={
              estadoPassword.campo === "password"
                ? undefined
                : "Al menos 6 caracteres."
            }
          />
        )}

        {estadoPassword.error && !estadoPassword.campo && (
          <CajaDeEstado tono="error" densidad="interna">
            {estadoPassword.error}
          </CajaDeEstado>
        )}

        {/* El secundario, un escalón por debajo de "Guardar cambios":
            resetear la contraseña es la acción menor de la pantalla. */}
        <Boton
          densidad="interna"
          variante="secundario"
          type="submit"
          cargando={pendientePassword}
        >
          {pendientePassword ? "Guardando…" : "Resetear contraseña"}
        </Boton>
      </Tarjeta>
    </div>
  );
}
