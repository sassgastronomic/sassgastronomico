import type { BorradorConsultado } from "@/lib/qr-mesa/estado";
import { esCodigoBorrador, normalizarCodigoBorrador } from "@/lib/qr-mesa/codigo";
import { crearClientePublico } from "@/lib/supabase/publico";

/**
 * GET /api/qr-mesa/{codigo}/estado → { estado, usadoEn, mesaNombre, pedidoNumero }
 *
 * La consulta el cliente que está mirando su código, para enterarse de que
 * el mozo lo escaneó sin tener que recargar. Ver `estado_borrador_qr` en
 * supabase/migrations/20261203142514_estado_borrador_qr_para_el_cliente.sql.
 *
 * **Sin caché, al revés que /api/landing/{slug}/estado.** Aquella responde
 * lo mismo para todo el que pregunta por un local, así que la guarda el
 * CDN; ésta es de un código y de un instante: cachearla treinta segundos
 * sería justo el retraso que esto vino a sacar.
 *
 * Tampoco pasa por el proxy (ver src/proxy.ts), y el motivo acá no es el
 * caché sino el costo: es una consulta cada cinco segundos de un cliente
 * **anónimo**, y el proxy intentaría refrescar una sesión que no existe
 * contra Supabase en cada una.
 *
 * Un código que no existe se contesta igual que uno vencido: la pantalla
 * del cliente ya sabe qué tenía guardado, y así esto no sirve para
 * averiguar qué códigos existen.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/qr-mesa/[codigo]/estado">,
) {
  const { codigo } = await params;
  const normalizado = normalizarCodigoBorrador(codigo);

  // El formato se chequea antes de ir a la base: un link mal copiado no
  // tiene por qué costar una consulta. Mismo criterio que la pantalla del
  // mozo.
  if (!esCodigoBorrador(normalizado)) {
    return responder(null);
  }

  const supabase = crearClientePublico();
  const { data, error } = await supabase.rpc("estado_borrador_qr", {
    p_codigo: normalizado,
  });

  // Un error no se inventa como estado: la pantalla se queda con lo que
  // tenía y vuelve a preguntar en cinco segundos.
  if (error) {
    return Response.json(
      { error: "No se pudo consultar el código" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return responder(
    data === null
      ? null
      : {
          estado: data.estado,
          usadoEn: data.usado_en,
          mesaNombre: data.mesa_nombre,
          pedidoNumero: data.pedido_numero,
        },
  );
}

function responder(estado: BorradorConsultado | null) {
  return Response.json(estado, {
    headers: { "Cache-Control": "no-store" },
  });
}
