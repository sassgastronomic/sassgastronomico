"use client";

import { useState, useTransition } from "react";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Hoja } from "@/components/hoja";
import { Tarjeta } from "@/components/tarjeta";

/**
 * El bloque de borrado real de las pantallas de edición de mesa y de zona.
 *
 * Existe porque el borrado es la **excepción** a la regla de oro 2 del
 * proyecto ("no se borra, se desactiva") y por lo tanto tiene que leerse
 * como algo distinto de desactivar, que vive adentro del formulario de
 * arriba como un `<select>` de estado más. De ahí las tres cosas que hace
 * este bloque y que el formulario no:
 *
 * 1. Va en su propia tarjeta, separada de la de guardar.
 * 2. Explica en una línea la diferencia entre desactivar y borrar, porque
 *    es la pregunta que el dueño se va a hacer parado frente a los dos.
 * 3. Pide confirmación en una `Hoja` antes de hacer nada, y el botón que
 *    confirma es la variante `peligro`.
 *
 * Cuando no se puede borrar, el botón queda deshabilitado **y** se dice por
 * qué: esconderlo dejaría al dueño buscando una opción que existe pero no
 * le aplica hoy.
 *
 * La regla de verdad no está acá: la impone `borrar_mesa` / `borrar_zona` en
 * la base (ver supabase/migrations/). Lo de esta pantalla es solo no
 * ofrecer un botón que va a fallar.
 */
export function BloqueDeBorrado({
  titulo,
  diferencia,
  etiquetaBoton,
  tituloConfirmacion,
  advertencia,
  bloqueo,
  onBorrar,
}: {
  /** El encabezado del bloque: "Borrar la mesa". */
  titulo: string;
  /** Una línea que contrasta desactivar con borrar. */
  diferencia: string;
  /** El texto del botón: "Borrar la mesa". */
  etiquetaBoton: string;
  /** El título de la hoja de confirmación, en pregunta. */
  tituloConfirmacion: string;
  /** Lo que se pierde, dentro de la hoja. */
  advertencia: string;
  /** Si no se puede borrar, el motivo. `null` cuando sí se puede. */
  bloqueo: string | null;
  /** La Server Action, ya atada al id. Redirige si sale bien. */
  onBorrar: () => Promise<{ error: string }>;
}) {
  const [abierta, setAbierta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  function confirmar() {
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await onBorrar();
      // Si salió bien no se llega acá: la acción redirige al listado.
      setAbierta(false);
      setError(resultado.error);
    });
  }

  return (
    <Tarjeta densidad="interna" className="max-w-xl space-y-3">
      <h2 className="text-sm font-bold text-tinta">{titulo}</h2>
      <p className="text-sm text-tinta-suave">{diferencia}</p>

      {bloqueo !== null && (
        <CajaDeEstado tono="aviso" densidad="interna">
          {bloqueo}
        </CajaDeEstado>
      )}

      {error !== null && (
        <CajaDeEstado tono="error" densidad="interna">
          {error}
        </CajaDeEstado>
      )}

      <Boton
        densidad="interna"
        variante="peligro"
        type="button"
        disabled={bloqueo !== null}
        onClick={() => setAbierta(true)}
      >
        {etiquetaBoton}
      </Boton>

      {abierta && (
        <Hoja
          densidad="interna"
          titulo={tituloConfirmacion}
          onCerrar={() => setAbierta(false)}
        >
          <p className="text-sm text-tinta">{advertencia}</p>
          <p className="mt-2 text-sm text-tinta-suave">
            Esto no se puede deshacer.
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Boton
              densidad="interna"
              variante="secundario"
              type="button"
              onClick={() => setAbierta(false)}
            >
              Cancelar
            </Boton>
            <Boton
              densidad="interna"
              variante="peligro"
              type="button"
              cargando={pendiente}
              onClick={confirmar}
            >
              {pendiente ? "Borrando…" : etiquetaBoton}
            </Boton>
          </div>
        </Hoja>
      )}
    </Tarjeta>
  );
}
