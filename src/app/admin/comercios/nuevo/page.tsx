"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";

import {
  crearComercio,
  type CampoNuevoComercio,
  type EstadoNuevoComercio,
} from "./actions";

const ESTADO_INICIAL: EstadoNuevoComercio = {};

// El título de cada sección del formulario. Es una `<legend>` de un
// `<fieldset>` que agrupa campos, no opciones, así que no es `GrupoOpciones`:
// ese componente existe para radios y checkboxes y usarlo acá sería mentir
// sobre lo que agrupa. Son tres clases de token, no una cadena compuesta.
const LEYENDA = "text-sm font-bold text-tinta";

function generarSlug(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // saca acentos (á -> a)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function PaginaNuevoComercio() {
  const [estado, accion, pendiente] = useActionState(
    crearComercio,
    ESTADO_INICIAL,
  );

  // Todos los campos son controlados (salvo la contraseña, a propósito):
  // así, si la Server Action devuelve un error, lo que el usuario ya había
  // escrito no desaparece. `estado.valores` solo hace falta para el primer
  // render posterior a un submit sin JS (progressive enhancement); en el
  // resto de los casos el propio estado de React ya conserva lo tipeado.
  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");
  const [slug, setSlug] = useState(estado.valores?.slug ?? "");
  // El slug arranca deshabilitado y autogenerado a partir del nombre. Una
  // vez que el usuario pide editarlo, queda habilitado el resto de la
  // sesión del formulario (no se vuelve a deshabilitar solo).
  const [slugHabilitado, setSlugHabilitado] = useState(false);
  const [autogenerarSlug, setAutogenerarSlug] = useState(true);
  const [plan, setPlan] = useState(estado.valores?.plan ?? "take_away");
  const [limiteUsuarios, setLimiteUsuarios] = useState(
    estado.valores?.limiteUsuarios ?? "10",
  );
  const [duenioNombre, setDuenioNombre] = useState(
    estado.valores?.duenioNombre ?? "",
  );
  const [duenioEmail, setDuenioEmail] = useState(
    estado.valores?.duenioEmail ?? "",
  );

  // Remonte del `<select>` de plan en cada envío — ver "Trampa conocida: el
  // reset del formulario" en docs/ARQUITECTURA.md. Los campos de texto no lo
  // necesitan: de esos React sí mantiene al día el atributo por defecto.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refSlug = useRef<HTMLInputElement>(null);
  const refPlan = useRef<HTMLSelectElement>(null);
  const refLimite = useRef<HTMLInputElement>(null);
  const refDuenioNombre = useRef<HTMLInputElement>(null);
  const refDuenioEmail = useRef<HTMLInputElement>(null);
  const refDuenioPassword = useRef<HTMLInputElement>(null);

  // Si el servidor devuelve un error de slug, el campo tiene que quedar
  // editable para poder corregirlo, así haya estado deshabilitado o no.
  // Se deriva en el render (no con un setState dentro de un efecto: React
  // desaconseja eso porque encadena renders de más) — apenas cambia
  // `estado`, este valor ya sale bien en el mismo render, sin esperar un
  // ciclo extra.
  const slugEditable = slugHabilitado || estado.campo === "slug";

  // Foco al campo que causó el error. Depende de `estado` completo (no de
  // `estado.campo`) para que también dispare si dos envíos seguidos fallan
  // por el mismo campo. Para el caso de "slug", `slugEditable` ya deja el
  // input habilitado en este mismo render, así que el foco entra bien.
  useEffect(() => {
    if (!estado.campo) return;

    const refs: Record<
      CampoNuevoComercio,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      slug: refSlug,
      plan: refPlan,
      limite_usuarios: refLimite,
      duenio_nombre: refDuenioNombre,
      duenio_email: refDuenioEmail,
      duenio_password: refDuenioPassword,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  // Foco al habilitar el slug a mano con el botón "Editar slug" (evento
  // real de usuario, no efecto reaccionando a un fetch: acá sí corresponde
  // el setState de abajo, en el handler del click).
  useEffect(() => {
    if (slugHabilitado) {
      refSlug.current?.focus();
    }
  }, [slugHabilitado]);

  function alCambiarNombre(valor: string) {
    setNombre(valor);
    // Autogenerar el slug a partir del nombre, salvo que el admin ya haya
    // pedido editarlo a mano. Esto sigue aplicando aunque el campo esté
    // deshabilitado: se ve el valor generado actualizarse en vivo.
    if (autogenerarSlug) {
      setSlug(generarSlug(valor));
    }
  }

  function alCambiarSlug(valor: string) {
    // Si llegó acá es porque el campo está editable (deshabilitado no
    // dispara onChange) — lo dejamos habilitado en firme por si el usuario
    // llegó a este estado por un error de servidor en vez de por el botón.
    setSlugHabilitado(true);
    setAutogenerarSlug(false);
    setSlug(valor);
  }

  function habilitarSlug() {
    setSlugHabilitado(true);
    setAutogenerarSlug(false);
  }

  function volverAGenerarSlug() {
    setAutogenerarSlug(true);
    setSlug(generarSlug(nombre));
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin"
        className="text-sm text-tinta-suave transition-colors hover:text-esmalte"
      >
        ← Comercios
      </Link>

      <h1 className="text-lg font-extrabold">Crear comercio</h1>

      <Tarjeta
      as="form"
      densidad="interna"
      action={accion}
      className="max-w-xl space-y-6"
    >
        <fieldset className="space-y-4">
          <legend className={LEYENDA}>Comercio</legend>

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
            {/* El input visible puede estar disabled, y un input disabled
                no viaja en el FormData nativo. El valor real siempre se
                manda por este campo oculto, ligado al mismo estado. */}
            <input type="hidden" name="slug" value={slug} />
            <Campo
              densidad="interna"
              ref={refSlug}
              id="slug"
              etiqueta={`Slug (/${slug || "..."})`}
              required
              pattern="[a-z0-9-]+"
              disabled={!slugEditable}
              value={slug}
              onChange={(evento) => alCambiarSlug(evento.target.value)}
              error={estado.campo === "slug" ? estado.error : undefined}
              ayuda={
                estado.campo === "slug"
                  ? undefined
                  : "Solo minúsculas, números y guiones. Se genera solo a partir del nombre; “Editar slug” lo desbloquea para corregirlo a mano."
              }
              accionEtiqueta={
                !slugEditable ? (
                  <Boton
                    densidad="interna"
                    variante="texto"
                    type="button"
                    onClick={habilitarSlug}
                  >
                    Editar slug
                  </Boton>
                ) : (
                  <Boton
                    densidad="interna"
                    variante="texto"
                    type="button"
                    onClick={volverAGenerarSlug}
                  >
                    Volver a generar
                  </Boton>
                )
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Campo
              as="select"
              densidad="interna"
              key={`plan-${intento}`}
              ref={refPlan}
              id="plan"
              name="plan"
              etiqueta="Plan"
              defaultValue={estado.valores?.plan ?? plan}
              onChange={(evento) => setPlan(evento.target.value)}
              error={estado.campo === "plan" ? estado.error : undefined}
            >
              <option value="take_away">Take away</option>
              <option value="salon">Salón</option>
              <option value="completo">Completo</option>
            </Campo>

            <Campo
              densidad="interna"
              ref={refLimite}
              id="limite_usuarios"
              name="limite_usuarios"
              etiqueta="Límite de usuarios"
              type="number"
              min={1}
              required
              value={limiteUsuarios}
              onChange={(evento) => setLimiteUsuarios(evento.target.value)}
              error={
                estado.campo === "limite_usuarios" ? estado.error : undefined
              }
            />
          </div>
        </fieldset>

        <fieldset className="space-y-4 borde-t-interna border-borde-suave pt-4">
          <legend className={LEYENDA}>Dueño</legend>

          <Campo
            densidad="interna"
            ref={refDuenioNombre}
            id="duenio_nombre"
            name="duenio_nombre"
            etiqueta="Nombre"
            required
            value={duenioNombre}
            onChange={(evento) => setDuenioNombre(evento.target.value)}
            error={estado.campo === "duenio_nombre" ? estado.error : undefined}
          />

          <Campo
            densidad="interna"
            ref={refDuenioEmail}
            id="duenio_email"
            name="duenio_email"
            etiqueta="Email"
            type="email"
            required
            value={duenioEmail}
            onChange={(evento) => setDuenioEmail(evento.target.value)}
            error={estado.campo === "duenio_email" ? estado.error : undefined}
          />

          {/* El único campo sin controlar del formulario, a propósito: una
              contraseña no vuelve del servidor, así que el aviso de abajo
              avisa que hay que cargarla de nuevo. Va como segunda línea de
              la ayuda, que es `ReactNode` justamente para esto. */}
          <Campo
            densidad="interna"
            ref={refDuenioPassword}
            id="duenio_password"
            name="duenio_password"
            etiqueta="Contraseña"
            type="password"
            required
            minLength={8}
            error={
              estado.campo === "duenio_password" ? estado.error : undefined
            }
            ayuda={
              <>
                Al menos 8 caracteres. El email queda confirmado
                automáticamente.
                {estado.error && (
                  <span className="block text-aviso-texto">
                    Por seguridad no se guardó lo que habías escrito acá:
                    volvé a cargarla.
                  </span>
                )}
              </>
            }
          />
        </fieldset>

        {estado.error && !estado.campo && (
          <CajaDeEstado tono="error" densidad="interna">
            {estado.error}
          </CajaDeEstado>
        )}

        <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendiente}>
          {pendiente ? "Creando…" : "Crear comercio"}
        </Boton>
      </Tarjeta>
    </div>
  );
}
