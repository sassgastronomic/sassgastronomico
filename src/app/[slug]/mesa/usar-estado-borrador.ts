"use client";

import { useEffect, useState } from "react";

import {
  INTERVALO_CONSULTA_MS,
  urlEstadoBorrador,
  type BorradorConsultado,
} from "@/lib/qr-mesa/estado";

/**
 * Le pregunta al servidor si el mozo ya escaneó el código, mientras el
 * cliente tiene la pantalla del QR a la vista.
 *
 * **Por qué consultar y no Realtime.** El cliente es anónimo y Realtime
 * aplica RLS: un anónimo no recibe ningún cambio de `borradores_pedido`.
 * Abrírselo implicaría políticas para `anon` sobre borradores ajenos, que
 * es justo lo que no tiene que pasar, y además cada pantalla abierta es una
 * conexión de Realtime, y las del plan están contadas para las pantallas
 * del local. Es la misma decisión —y por los mismos motivos— que ya estaba
 * tomada para el seguimiento del pedido; ver "Trampa conocida: Realtime se
 * suscribe como anónimo" y la nota de `actualizar-seguimiento.tsx`.
 *
 * Solo consulta con la pantalla a la vista, y al volver a ella consulta en
 * el momento: el caso real es el cliente que bloquea el celular mientras
 * espera al mozo y lo desbloquea cuando lo ve venir.
 *
 * **Se detiene sola al llegar a un estado terminal.** Un borrador usado no
 * vuelve a estar vigente, así que una vez que la respuesta dice `usado` no
 * hay nada más que preguntar.
 *
 * Devuelve `null` mientras no sepa nada: la pantalla se queda con lo que
 * tiene guardado en el celular en vez de inventar un estado. Un error de
 * red tampoco cambia nada — se vuelve a preguntar en cinco segundos.
 */
export function useEstadoBorrador(
  codigo: string | null,
): BorradorConsultado | null {
  const [estado, setEstado] = useState<BorradorConsultado | null>(null);

  // Si cambia el código (el cliente armó el pedido de nuevo), lo que se
  // sabía del anterior no vale. Es el patrón de estado derivado de props
  // que ya usan `useRestante` y el carrito.
  const [codigoPrevio, setCodigoPrevio] = useState(codigo);
  if (codigoPrevio !== codigo) {
    setCodigoPrevio(codigo);
    setEstado(null);
  }

  const terminado = estado?.estado === "usado";

  useEffect(() => {
    if (codigo === null || terminado) return;

    // `AbortController` por consulta: al desmontar (o al cambiar el
    // código) se corta la que esté en vuelo, así una respuesta vieja no
    // pisa el estado de un código nuevo.
    const controlador = new AbortController();
    let vivo = true;

    async function consultar() {
      if (document.visibilityState !== "visible") return;
      try {
        const respuesta = await fetch(urlEstadoBorrador(codigo!), {
          signal: controlador.signal,
          cache: "no-store",
        });
        if (!respuesta.ok || !vivo) return;
        const dato: unknown = await respuesta.json();
        if (!vivo) return;
        setEstado(interpretar(dato));
      } catch {
        // Sin conexión, o la consulta cancelada al desmontar: se vuelve a
        // preguntar en el próximo intervalo.
      }
    }

    function alVolverALaPantalla() {
      void consultar();
    }

    void consultar();
    const intervalo = setInterval(() => void consultar(), INTERVALO_CONSULTA_MS);
    document.addEventListener("visibilitychange", alVolverALaPantalla);

    return () => {
      vivo = false;
      controlador.abort();
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolverALaPantalla);
    };
  }, [codigo, terminado]);

  return estado;
}

/**
 * La respuesta viene de la red, así que se la mira antes de creerle —
 * mismo criterio que `interpretarBorrador` en ../almacen-local.ts.
 */
function interpretar(dato: unknown): BorradorConsultado | null {
  if (typeof dato !== "object" || dato === null) return null;
  const estado: unknown = Reflect.get(dato, "estado");
  if (estado !== "vigente" && estado !== "usado" && estado !== "vencido") {
    return null;
  }
  const usadoEn: unknown = Reflect.get(dato, "usadoEn");
  const mesaNombre: unknown = Reflect.get(dato, "mesaNombre");
  const pedidoNumero: unknown = Reflect.get(dato, "pedidoNumero");
  return {
    estado,
    usadoEn: typeof usadoEn === "string" ? usadoEn : null,
    mesaNombre: typeof mesaNombre === "string" ? mesaNombre : null,
    pedidoNumero: typeof pedidoNumero === "number" ? pedidoNumero : null,
  };
}
