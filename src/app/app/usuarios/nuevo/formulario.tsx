"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { GrupoOpciones, Opcion } from "@/components/opcion";
import { Tarjeta } from "@/components/tarjeta";
import type { RolAsignable } from "@/lib/usuarios/validacion";

import {
  crearUsuario,
  type CampoNuevoUsuario,
  type EstadoNuevoUsuario,
} from "./actions";

type SectorOpcion = { id: string; nombre: string };

const ESTADO_INICIAL: EstadoNuevoUsuario = {};

// La etiqueta y el campo los pone `Campo` (src/components/campo.tsx): acá
// estaban las copias 1 y 2 de las 16 de `ESTILO_LABEL` y `ESTILO_INPUT_BASE`,
// más dos funciones que armaban el borde de error a mano. En el paso 6 se fue
// también el `ESTILO_LABEL` que sobrevivía para los dos `<p>` con pinta de
// etiqueta: ahora son `<legend>` de verdad, dentro de `GrupoOpciones`.
const ETIQUETA_ROL: Record<RolAsignable, string> = {
  mostrador: "Mostrador",
  mozo: "Mozo",
  sector: "Sector",
};

// Sugerencia a partir del nombre de la persona y el slug del comercio (ej.
// "Juan Pérez" en bar-demo -> juan.bardemo). Solo un punto de partida: el
// campo queda editable, y el servidor es quien valida de verdad.
function normalizarParaUsuario(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // saca acentos (á -> a)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function sugerirUsuario(nombre: string, comercioSlug: string): string {
  const primerNombre = normalizarParaUsuario(nombre.trim().split(/\s+/)[0] ?? "");
  const comercio = normalizarParaUsuario(comercioSlug);
  const partes = [primerNombre, comercio].filter((parte) => parte.length > 0);
  return partes.join(".").slice(0, 30);
}

export function FormularioNuevoUsuario({
  sectores,
  permiteMozo,
  comercioSlug,
}: {
  sectores: SectorOpcion[];
  permiteMozo: boolean;
  comercioSlug: string;
}) {
  const [estado, accion, pendiente] = useActionState(crearUsuario, ESTADO_INICIAL);

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");
  const [usuario, setUsuario] = useState(estado.valores?.usuario ?? "");
  // Mismo mecanismo que el slug en /admin/comercios/nuevo: arranca
  // autogenerado a partir del nombre, y una vez que el dueño pide editarlo
  // queda habilitado el resto de la sesión del formulario.
  const [usuarioHabilitado, setUsuarioHabilitado] = useState(false);
  const [autogenerarUsuario, setAutogenerarUsuario] = useState(true);
  const [modoPassword, setModoPassword] = useState(
    estado.valores?.modoPassword ?? "generar",
  );
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState<string>(estado.valores?.rol ?? "mostrador");
  const [sectorIds, setSectorIds] = useState<string[]>(
    estado.valores?.sectorIds ?? [],
  );

  const refNombre = useRef<HTMLInputElement>(null);
  const refUsuario = useRef<HTMLInputElement>(null);
  const refPassword = useRef<HTMLInputElement>(null);
  const refRol = useRef<HTMLSelectElement>(null);
  const refSectores = useRef<HTMLFieldSetElement>(null);

  // Número de intento, para remontar el `<select>` de rol en cada envío.
  // `useActionState` devuelve un `estado` nuevo por intento, así que alcanza
  // con contar cuántas veces cambió — es el patrón de estado derivado de
  // props que ya usa src/app/[slug]/carta/usar-carrito.ts. No va en la
  // Server Action porque es un dato de presentación, no del dominio.
  //
  // Por qué hace falta: ver el comentario del `<select>` más abajo, y
  // "Trampa conocida: el reset del formulario" en docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const usuarioEditable = usuarioHabilitado || estado.campo === "usuario";

  useEffect(() => {
    if (!estado.campo) return;
    if (estado.campo === "sectores") {
      refSectores.current?.focus();
      return;
    }
    const refs: Record<
      Exclude<CampoNuevoUsuario, "sectores">,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      usuario: refUsuario,
      password: refPassword,
      rol: refRol,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  useEffect(() => {
    if (usuarioHabilitado) {
      refUsuario.current?.focus();
    }
  }, [usuarioHabilitado]);

  function alCambiarNombre(valor: string) {
    setNombre(valor);
    if (autogenerarUsuario) {
      setUsuario(sugerirUsuario(valor, comercioSlug));
    }
  }

  function alCambiarUsuario(valor: string) {
    setUsuarioHabilitado(true);
    setAutogenerarUsuario(false);
    setUsuario(valor);
  }

  function habilitarUsuario() {
    setUsuarioHabilitado(true);
    setAutogenerarUsuario(false);
  }

  function volverAGenerarUsuario() {
    setAutogenerarUsuario(true);
    setUsuario(sugerirUsuario(nombre, comercioSlug));
  }

  function usarSugerencia(sugerencia: string) {
    setUsuarioHabilitado(true);
    setAutogenerarUsuario(false);
    setUsuario(sugerencia);
  }

  function alternarSector(sectorId: string, marcado: boolean) {
    setSectorIds((actuales) =>
      marcado ? [...actuales, sectorId] : actuales.filter((id) => id !== sectorId),
    );
  }

  // Ya se creó y la contraseña la generó el sistema: se muestra una sola
  // vez acá, no hay redirect automático (ver ./actions.ts). Reemplaza al
  // formulario entero: no tiene sentido dejarlo para "crear otro" por
  // error de doble clic.
  if (estado.creado) {
    return (
      <Tarjeta densidad="interna" className="max-w-xl space-y-4">
        <p className="text-lg font-extrabold">Usuario creado</p>
        {/* Era esta misma caja escrita a mano. El barrido no la
            encontraba porque ya usaba los tokens correctos: lo que
            duplicaba era la **forma** —radio, borde, par suave del
            semantico y relleno—, o sea exactamente lo que `CajaDeEstado`
            decide una sola vez. */}
        <CajaDeEstado tono="aviso" densidad="interna">
          <p className="mb-1">
            Usuario:{" "}
            <span className="font-codigo font-medium">
              {estado.creado.usuario}
            </span>
          </p>
          <p>
            Contraseña:{" "}
            <span className="font-codigo text-campo tracking-wide select-all">
              {estado.creado.passwordGenerada}
            </span>
          </p>
          <p className="mt-2 text-xs">
            Copiala ahora y pasásela al empleado: no se vuelve a mostrar.
          </p>
        </CajaDeEstado>
        <Boton href="/app/usuarios" densidad="interna">
          Volver al listado
        </Boton>
      </Tarjeta>
    );
  }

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
        onChange={(evento) => alCambiarNombre(evento.target.value)}
        error={estado.campo === "nombre" ? estado.error : undefined}
      />

      <div>
        {/* El input visible puede estar disabled, y un input disabled no
            viaja en el FormData nativo. El valor real siempre se manda por
            este campo oculto, ligado al mismo estado. */}
        <input type="hidden" name="usuario" value={usuario} />
        <Campo
          densidad="interna"
          ref={refUsuario}
          id="usuario"
          etiqueta="Nombre de usuario"
          disabled={!usuarioEditable}
          value={usuario}
          onChange={(evento) => alCambiarUsuario(evento.target.value)}
          error={estado.campo === "usuario" ? estado.error : undefined}
          ayuda={
            estado.campo === "usuario"
              ? undefined
              : "Con esto entra al sistema, sin email. Solo minúsculas, números, puntos y guiones bajos. No se puede cambiar después."
          }
          accionEtiqueta={
            !usuarioEditable ? (
              <Boton
                densidad="interna"
                variante="texto"
                type="button"
                onClick={habilitarUsuario}
              >
                Editar
              </Boton>
            ) : (
              <Boton
                densidad="interna"
                variante="texto"
                type="button"
                onClick={volverAGenerarUsuario}
              >
                Volver a generar
              </Boton>
            )
          }
        />
        {estado.campo === "usuario" && estado.sugerenciaUsuario && (
          <Boton
            densidad="interna"
            variante="texto"
            type="button"
            onClick={() => usarSugerencia(estado.sugerenciaUsuario!)}
          >
            Usar &quot;{estado.sugerenciaUsuario}&quot; en su lugar
          </Boton>
        )}
      </div>

      {/* Los radios y los checkboxes van con `defaultChecked` y no con
          `checked`, y eso es todo lo que hace falta: la guarda de React es
          `null == checked`, así que un campo sin controlar recibe
          `defaultChecked` en **cada** render y el `form.reset()` de cada
          envío lo devuelve al valor que el estado tiene ahora. Un campo
          controlado no lo recibe nunca y vuelve al que pintó el servidor.
          Ninguno de los dos necesita remontarse, al revés del `<select>`. */}
      <div>
        <GrupoOpciones
          densidad="interna"
          etiqueta="Contraseña"
          className="flex flex-col gap-1"
        >
          <Opcion
            tipo="radio"
            densidad="interna"
            name="modo_password"
            value="generar"
            defaultChecked={modoPassword === "generar"}
            onChange={() => setModoPassword("generar")}
          >
            Generarla automáticamente
          </Opcion>
          <Opcion
            tipo="radio"
            densidad="interna"
            name="modo_password"
            value="manual"
            defaultChecked={modoPassword === "manual"}
            onChange={() => setModoPassword("manual")}
          >
            Escribirla yo
          </Opcion>
        </GrupoOpciones>

        {/* La aclaración queda afuera del `<fieldset>`: no es la etiqueta
            del grupo ni de una opción, es la consecuencia de lo elegido, y
            el bloque cambia entero según el modo. */}
        {modoPassword === "generar" ? (
          <p className="mt-1 text-xs text-tinta-suave">
            Se muestra una sola vez después de crear el usuario.
          </p>
        ) : (
          <Campo
            densidad="interna"
            className="mt-2"
            ref={refPassword}
            id="password"
            name="password"
            etiqueta="Contraseña"
            etiquetaOculta
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(evento) => setPassword(evento.target.value)}
            error={estado.campo === "password" ? estado.error : undefined}
            ayuda={
              estado.campo === "password" ? undefined : "Al menos 6 caracteres."
            }
          />
        )}
      </div>

      <div>
        {/* Sin controlar (`defaultValue`, no `value`) y **con `key`**, que es
            el único campo del formulario que necesita las dos cosas.

            React pide un `form.reset()` en cada envío de un `<form
            action={...}>`, antes incluso de correr la acción, y el reset
            devuelve cada campo a su atributo por defecto. Para un `<select>`
            React no mantiene ese atributo al día en ningún caso:
            `updateOptions` solo escribe `defaultSelected` cuando el select va
            sin controlar, y solo al montar. Así que controlado vuelve al valor
            que pintó el servidor, y sin controlar vuelve al `defaultValue` del
            montaje — ninguno de los dos es lo que la persona eligió.

            De ahí el `key`: al cambiar el intento el select se remonta con el
            valor que devolvió la acción, que es lo que se había elegido. Va
            sobre el select solo y no sobre el formulario, para no remontar los
            campos de texto, que no lo necesitan (de esos React sí mantiene
            `defaultValue` al día) y perderían el foco y el cursor.

            El `onChange` alimenta el estado que decide si se muestran los
            sectores; el valor que viaja lo lee el `FormData` del DOM.

            Ver "Trampa conocida: el reset del formulario" en
            docs/ARQUITECTURA.md. */}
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
      </div>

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
              No hay sectores activos para asignar.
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
                </Opcion>
              ))}
            </div>
          )}
        </GrupoOpciones>
      )}

      {estado.error && !estado.campo && (
        <CajaDeEstado tono="error" densidad="interna">
          {estado.error}
        </CajaDeEstado>
      )}

      <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
        {pendiente ? "Creando…" : "Crear usuario"}
      </Boton>
    </Tarjeta>
  );
}
