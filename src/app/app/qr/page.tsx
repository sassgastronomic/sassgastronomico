import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { Campo } from "@/components/campo";
import { IconoVolver } from "@/components/iconos";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteSalon } from "@/lib/mesas/validacion";
import { LARGO_CODIGO_BORRADOR } from "@/lib/qr-mesa/codigo";

import { buscarBorrador } from "./actions";

/**
 * El código del cliente, tipeado a mano.
 *
 * El camino normal es escanear el QR con la cámara del celular, que lleva
 * directo a /app/qr/[codigo]. Esta pantalla es para cuando eso no sale:
 * pantalla rota, poca luz, el cliente con el brillo al mínimo. La pantalla
 * del cliente ya le muestra el código en letras grandes justo para esto
 * ("si la cámara no lo lee, decile este código"), así que tiene que haber
 * dónde escribirlo.
 *
 * Se llega desde el menú, o desde el detalle de una mesa — y en ese caso
 * la mesa viaja en `?mesa=` y queda preelegida del otro lado.
 */
export default async function PaginaQr({
  searchParams,
}: PageProps<"/app/qr">) {
  // Autorización propia, sin depender del menú: dueño o mozo, con plan que
  // incluya salón. Mismo criterio que /app/salon.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio" && contexto.rol !== "mozo") {
    redirect("/app");
  }
  if (!planPermiteSalon(contexto.comercio.plan)) {
    redirect("/app");
  }

  const parametros = await searchParams;
  const mesaId = typeof parametros.mesa === "string" ? parametros.mesa : null;
  const errorFormato = parametros.error === "formato";

  return (
    <div className="max-w-md space-y-6 pb-8">
      <Boton
        href={mesaId ? `/app/salon/${mesaId}` : "/app/salon"}
        densidad="operativa"
        variante="texto"
        icono={<IconoVolver densidad="operativa" />}
      >
        {mesaId ? "Volver a la mesa" : "Mesas"}
      </Boton>

      <div>
        <h1 className="font-display text-display-sm uppercase">
          Escribir el código del cliente
        </h1>
        <p className="mt-2 text-base text-tinta-suave">
          Lo tiene en su pantalla, abajo del QR. Son{" "}
          {LARGO_CODIGO_BORRADOR} letras y números. Si la cámara lo lee, no
          hace falta escribir nada: el QR te trae directo.
        </p>
      </div>

      <Tarjeta
        densidad="operativa"
        as="form"
        action={buscarBorrador.bind(null, mesaId)}
        className="space-y-4"
      >
        {/* El error del formato va en el `error` de `Campo` y no en una
            caja aparte: así pinta el borde del campo, se anuncia con
            `role="alert"` y queda colgado del `aria-describedby` del
            control, que es lo que hace que un lector de pantalla lo lea al
            llegar al campo y no cinco elementos antes. */}
        <Campo
          as="input"
          id="codigo"
          etiqueta="Código"
          densidad="operativa"
          type="text"
          name="codigo"
          required
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={LARGO_CODIGO_BORRADOR}
          placeholder="A1BCD2EF"
          error={
            errorFormato
              ? `Ese código no tiene el formato correcto. Son ${LARGO_CODIGO_BORRADOR} letras y números, sin las letras I, L, O ni U.`
              : undefined
          }
          // La monoespaciada del sistema y mayúsculas: el código tiene ocho
          // caracteres que se leen uno por uno contra la pantalla del
          // cliente, en un alfabeto que excluye I, L, O y U justamente para
          // que no se confundan con 1 y 0 — y eso solo se ve si los
          // caracteres tienen todos el mismo ancho. El campo acepta
          // minúsculas igual: el servidor las pasa a mayúscula.
          //
          // El tamaño no se toca: antes era un `text-3xl` de 30px, fuera de
          // la escala, y ahora es el `text-campo` de la densidad como
          // cualquier otro campo del producto (regla 4 de la sección 8).
          claseControl="text-center font-codigo tracking-widest uppercase tabular-nums"
        />

        <Boton densidad="operativa" ancho="lleno" type="submit">
          Ver el pedido
        </Boton>
      </Tarjeta>
    </div>
  );
}
