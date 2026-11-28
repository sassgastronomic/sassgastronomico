"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Tarjeta } from "@/components/tarjeta";
import { normalizarWhatsapp, validarWhatsapp } from "@/lib/comercios/validacion";
import type { Database } from "@/types/database";

import {
  actualizarComercio,
  type CampoEditarComercio,
  type EstadoEditarComercio,
} from "./actions";

type ComercioEditable = Pick<
  Database["public"]["Tables"]["comercios"]["Row"],
  "id" | "nombre" | "plan" | "estado" | "limite_usuarios" | "whatsapp"
>;

const ESTADO_INICIAL: EstadoEditarComercio = {};

export function FormularioEditarComercio({
  comercio,
}: {
  comercio: ComercioEditable;
}) {
  const [estado, accion, pendiente] = useActionState(
    actualizarComercio,
    ESTADO_INICIAL,
  );

  // Campos de texto controlados: si la Server Action devuelve un error, lo
  // que el admin ya había cambiado no se pierde. Los dos `<select>` van sin
  // controlar y con `key`, que es otra historia — ver el comentario del
  // contador de intento más abajo.
  const [nombre, setNombre] = useState(
    estado.valores?.nombre ?? comercio.nombre,
  );
  const [plan, setPlan] = useState(estado.valores?.plan ?? comercio.plan);
  const [estadoComercio, setEstadoComercio] = useState(
    estado.valores?.estado ?? comercio.estado,
  );
  const [limiteUsuarios, setLimiteUsuarios] = useState(
    estado.valores?.limiteUsuarios ?? String(comercio.limite_usuarios),
  );
  const [whatsapp, setWhatsapp] = useState(
    estado.valores?.whatsapp ?? comercio.whatsapp ?? "",
  );
  // Para el link de prueba: solo si lo escrito ya es un número válido.
  const whatsappNormalizado = normalizarWhatsapp(whatsapp);
  const whatsappProbable =
    whatsappNormalizado !== "" && validarWhatsapp(whatsappNormalizado) === null;

  // Un solo contador para los dos `<select>`: los dos viajan en el mismo
  // formulario, así que un envío los resetea a los dos y los dos tienen que
  // remontarse juntos. Ver "Trampa conocida: el reset del formulario" en
  // docs/ARQUITECTURA.md.
  const [intento, setIntento] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntento((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refPlan = useRef<HTMLSelectElement>(null);
  const refEstado = useRef<HTMLSelectElement>(null);
  const refLimite = useRef<HTMLInputElement>(null);
  const refWhatsapp = useRef<HTMLInputElement>(null);

  // Foco al campo que causó el error. Depende de `estado` completo (no de
  // `estado.campo`) para que también dispare si dos envíos seguidos fallan
  // por el mismo campo.
  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoEditarComercio,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      plan: refPlan,
      estado: refEstado,
      limite_usuarios: refLimite,
      whatsapp: refWhatsapp,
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
      <input type="hidden" name="id" value={comercio.id} />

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
          as="select"
          densidad="interna"
          key={`estado-${intento}`}
          ref={refEstado}
          id="estado"
          name="estado"
          etiqueta="Estado"
          defaultValue={estado.valores?.estado ?? estadoComercio}
          onChange={(evento) => setEstadoComercio(evento.target.value)}
          error={estado.campo === "estado" ? estado.error : undefined}
        >
          <option value="activo">Activo</option>
          <option value="suspendido">Suspendido</option>
        </Campo>
      </div>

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
        error={estado.campo === "limite_usuarios" ? estado.error : undefined}
      />

      <Campo
        densidad="interna"
        ref={refWhatsapp}
        id="whatsapp"
        name="whatsapp"
        etiqueta="WhatsApp del local (opcional)"
        type="tel"
        inputMode="tel"
        placeholder="54 9 11 2233-4455"
        value={whatsapp}
        onChange={(evento) => setWhatsapp(evento.target.value)}
        error={estado.campo === "whatsapp" ? estado.error : undefined}
        ayuda={
          estado.campo === "whatsapp" ? undefined : (
            <>
              Con código de país, sin el 0 ni el 15. Para un celular de
              Argentina: 54 9 + característica + número. Es a donde el cliente
              de la landing le avisa su pedido; vacío, no se le ofrece.
              {whatsappProbable && (
                <>
                  {" "}
                  <a
                    href={`https://wa.me/${whatsappNormalizado}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-esmalte underline underline-offset-2 transition-colors hover:text-esmalte-oscuro"
                  >
                    Probar el número
                  </a>
                </>
              )}
            </>
          )
        }
      />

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
