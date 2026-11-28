"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { GrupoOpciones, Opcion } from "@/components/opcion";
import { Tarjeta } from "@/components/tarjeta";

import {
  crearMesa,
  crearMesasEnLote,
  type CampoNuevaMesa,
  type CampoNuevasMesasLote,
  type EstadoNuevaMesa,
  type EstadoNuevasMesasLote,
} from "./actions";

type ZonaOpcion = { id: string; nombre: string };

const ESTADO_INICIAL: EstadoNuevaMesa = {};
const ESTADO_INICIAL_LOTE: EstadoNuevasMesasLote = {};

/**
 * Dos formularios independientes (uno por modo), cada uno con su propio
 * useActionState — mismo mecanismo que la contraseña generar/manual en
 * /app/usuarios. Solo se muestra uno a la vez; el otro no llega a montarse,
 * así que nunca se manda por accidente el que no corresponde. La zona
 * elegida se comparte entre los dos modos (mismo estado, un `<select>`
 * distinto en cada `<form>` porque tiene que viajar en el que se envía).
 */
export function FormularioNuevaMesa({ zonas }: { zonas: ZonaOpcion[] }) {
  const [modo, setModo] = useState<"varias" | "una">("varias");

  const [estado, accion, pendiente] = useActionState(crearMesa, ESTADO_INICIAL);
  const [estadoLote, accionLote, pendienteLote] = useActionState(
    crearMesasEnLote,
    ESTADO_INICIAL_LOTE,
  );

  const [nombre, setNombre] = useState(estado.valores?.nombre ?? "");
  const [zonaId, setZonaId] = useState(
    estado.valores?.zonaId ?? estadoLote.valores?.zonaId ?? zonas[0]?.id ?? "",
  );
  const [prefijo, setPrefijo] = useState(estadoLote.valores?.prefijo ?? "Mesa");
  const [desde, setDesde] = useState(estadoLote.valores?.desde ?? "1");
  const [hasta, setHasta] = useState(estadoLote.valores?.hasta ?? "");

  // **Dos** contadores de intento, uno por formulario: cada uno tiene su
  // propio `useActionState`, así que un envío del lote no tiene por qué
  // remontar el select del otro modo (que además no está montado). Ver
  // "Trampa conocida: el reset del formulario" en docs/ARQUITECTURA.md.
  const [intentoLote, setIntentoLote] = useState(0);
  const [estadoLotePrevio, setEstadoLotePrevio] = useState(estadoLote);
  if (estadoLotePrevio !== estadoLote) {
    setEstadoLotePrevio(estadoLote);
    setIntentoLote((numero) => numero + 1);
  }

  const [intentoUna, setIntentoUna] = useState(0);
  const [estadoPrevio, setEstadoPrevio] = useState(estado);
  if (estadoPrevio !== estado) {
    setEstadoPrevio(estado);
    setIntentoUna((numero) => numero + 1);
  }

  const refNombre = useRef<HTMLInputElement>(null);
  const refZona = useRef<HTMLSelectElement>(null);
  const refPrefijo = useRef<HTMLInputElement>(null);
  const refDesde = useRef<HTMLInputElement>(null);
  const refHasta = useRef<HTMLInputElement>(null);
  const refZonaLote = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!estado.campo) return;
    const refs: Record<
      CampoNuevaMesa,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      nombre: refNombre,
      zona: refZona,
    };
    refs[estado.campo].current?.focus();
  }, [estado]);

  useEffect(() => {
    if (!estadoLote.campo) return;
    const refs: Record<
      CampoNuevasMesasLote,
      React.RefObject<HTMLInputElement | HTMLSelectElement | null>
    > = {
      prefijo: refPrefijo,
      desde: refDesde,
      hasta: refHasta,
      zona: refZonaLote,
    };
    refs[estadoLote.campo].current?.focus();
  }, [estadoLote]);

  // Solo para el texto de ayuda ("se van a crear N mesas"), no para
  // validar: eso lo hace siempre el servidor.
  const cantidad = (() => {
    const numDesde = Number(desde);
    const numHasta = Number(hasta);
    if (!Number.isInteger(numDesde) || !Number.isInteger(numHasta)) return null;
    if (numHasta < numDesde) return null;
    return numHasta - numDesde + 1;
  })();

  return (
    <div className="max-w-xl space-y-4">
      {/* Estos dos radios quedan **afuera** de los dos `<form>`: eligen qué
          formulario se muestra, no viajan en ninguno. Por eso van
          controlados con `checked` y no con `defaultChecked` — no hay reset
          que los toque, y acá controlarlos es lo correcto. El `name` los
          agrupa para que las flechas del teclado los recorran. */}
      <GrupoOpciones
        densidad="interna"
        etiqueta="Qué querés crear"
        className="flex flex-col gap-1"
      >
        <Opcion
          tipo="radio"
          densidad="interna"
          name="modo_alta"
          checked={modo === "varias"}
          onChange={() => setModo("varias")}
        >
          Varias mesas numeradas
        </Opcion>
        <Opcion
          tipo="radio"
          densidad="interna"
          name="modo_alta"
          checked={modo === "una"}
          onChange={() => setModo("una")}
        >
          Una mesa
        </Opcion>
      </GrupoOpciones>

      {modo === "varias" ? (
        <Tarjeta
      as="form"
      densidad="interna"
      action={accionLote}
      className="space-y-4"
    >
          <Campo
            as="select"
            densidad="interna"
            key={`zona-lote-${intentoLote}`}
            ref={refZonaLote}
            id="zona_id_lote"
            name="zona_id"
            etiqueta="Zona"
            defaultValue={zonaId}
            onChange={(evento) => setZonaId(evento.target.value)}
            error={estadoLote.campo === "zona" ? estadoLote.error : undefined}
          >
            {zonas.map((zona) => (
              <option key={zona.id} value={zona.id}>
                {zona.nombre}
              </option>
            ))}
          </Campo>

          <Campo
            densidad="interna"
            ref={refPrefijo}
            id="prefijo"
            name="prefijo"
            etiqueta="Prefijo"
            required
            value={prefijo}
            onChange={(evento) => setPrefijo(evento.target.value)}
            error={estadoLote.campo === "prefijo" ? estadoLote.error : undefined}
            ayuda={
              estadoLote.campo === "prefijo"
                ? undefined
                : 'Ej: "Mesa" genera Mesa 1, Mesa 2, Mesa 3…'
            }
          />

          <div className="grid grid-cols-2 gap-4">
            <Campo
              densidad="interna"
              ref={refDesde}
              id="desde"
              name="desde"
              etiqueta="Desde el número"
              type="number"
              min={1}
              required
              value={desde}
              onChange={(evento) => setDesde(evento.target.value)}
              error={estadoLote.campo === "desde" ? estadoLote.error : undefined}
            />
            <Campo
              densidad="interna"
              ref={refHasta}
              id="hasta"
              name="hasta"
              etiqueta="Hasta el número"
              type="number"
              min={1}
              required
              value={hasta}
              onChange={(evento) => setHasta(evento.target.value)}
              error={estadoLote.campo === "hasta" ? estadoLote.error : undefined}
            />
          </div>

          {cantidad !== null && (
            <p className="text-xs text-tinta-suave">
              Se {cantidad === 1 ? "va" : "van"} a crear {cantidad}{" "}
              {cantidad === 1 ? "mesa" : "mesas"}: {prefijo.trim() || "…"}{" "}
              {desde}
              {cantidad > 1 ? ` a ${prefijo.trim() || "…"} ${hasta}` : ""}.
            </p>
          )}

          {estadoLote.error && !estadoLote.campo && (
            <CajaDeEstado tono="error" densidad="interna">
              {estadoLote.error}
            </CajaDeEstado>
          )}

          <Boton densidad="interna" ancho="lleno" type="submit" cargando={pendienteLote}>
            {pendienteLote ? "Creando…" : "Crear mesas"}
          </Boton>
        </Tarjeta>
      ) : (
        <Tarjeta
      as="form"
      densidad="interna"
      action={accion}
      className="space-y-4"
    >
          <Campo
            as="select"
            densidad="interna"
            key={`zona-una-${intentoUna}`}
            ref={refZona}
            id="zona_id"
            name="zona_id"
            etiqueta="Zona"
            defaultValue={zonaId}
            onChange={(evento) => setZonaId(evento.target.value)}
            error={estado.campo === "zona" ? estado.error : undefined}
          >
            {zonas.map((zona) => (
              <option key={zona.id} value={zona.id}>
                {zona.nombre}
              </option>
            ))}
          </Campo>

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
            {pendiente ? "Creando…" : "Crear mesa"}
          </Boton>
        </Tarjeta>
      )}
    </div>
  );
}
