/**
 * El estado de un borrador de QR de mesa, tal como lo ve el cliente que
 * tiene el código en la pantalla.
 *
 * Es lo que falta para cerrar el circuito: el cliente arma el pedido desde
 * la mesa, confirma, le aparece el QR… y ahí se queda mirando el celular
 * sin saber si el mozo lo tomó. Esta es la pieza que se lo dice.
 */

export type EstadoBorrador = "vigente" | "usado" | "vencido";

export type BorradorConsultado = {
  estado: EstadoBorrador;
  /** Cuándo se cargó, en ISO. Solo cuando `estado` es `usado`. */
  usadoEn: string | null;
  /** La mesa donde entró. Solo cuando `estado` es `usado`. */
  mesaNombre: string | null;
  /** El número de ronda. Solo cuando `estado` es `usado`. */
  pedidoNumero: number | null;
};

/**
 * Cada cuánto se vuelve a preguntar mientras la pantalla del QR está a la
 * vista.
 *
 * Cinco segundos, y más seguido que los diez del seguimiento del pedido
 * (`actualizar-seguimiento.tsx`) a propósito: allá el cliente está en su
 * casa esperando que le cocinen, acá está sentado en la mesa mirando cómo
 * el mozo apunta el celular a su pantalla. Es el momento de mayor
 * incertidumbre del circuito y dura pocos minutos, así que la consulta se
 * paga bien.
 *
 * Es una lectura de una fila por índice único, sin sesión y sin cookies.
 */
export const INTERVALO_CONSULTA_MS = 5000;

/** La dirección de la consulta. El código va en la URL, no en el cuerpo. */
export function urlEstadoBorrador(codigo: string): string {
  return `/api/qr-mesa/${encodeURIComponent(codigo)}/estado`;
}
