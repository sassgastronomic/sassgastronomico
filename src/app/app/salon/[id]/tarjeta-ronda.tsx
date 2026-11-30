"use client";

import { useEffect, useRef, useState } from "react";

import { CajaDeEstado } from "@/components/caja-de-estado";
import { IconoTilde } from "@/components/iconos";
import { Tarjeta } from "@/components/tarjeta";

/**
 * Una ronda en la lista de la mesa, y el destaque de la que se acaba de
 * cargar.
 *
 * El problema que resuelve: el mozo confirma el pedido desde la hoja del
 * carrito, que es una capa a pantalla completa. Al cerrarse lo dejaba
 * parado en la lista de productos, con el buscador arriba — o sea, en la
 * misma pantalla de antes, sin ninguna señal de que el pedido entró. Y la
 * lista de rondas está más abajo, fuera de la vista.
 *
 * Así que la ronda nueva se viene a buscar sola: se trae al centro de la
 * pantalla y se anuncia con una caja de éxito. La prueba de que el pedido
 * entró es la ronda **renderizada por el servidor**, no un cartel del
 * cliente diciendo que salió bien.
 *
 * Cuál es la nueva lo decide la página, con el número que viaja en
 * `?cargada=` (ver ./carga-pedido.tsx): mismo mecanismo de query param que
 * ya usa /app/salon para sus avisos.
 *
 * **El destaque cambió de forma en el paso 10, y por una razón del sistema
 * y no de gusto.** Antes era el fondo entero de la tarjeta en verde claro,
 * con el borde subido a 4px. Eso hoy no se puede escribir: la superficie de
 * `Tarjeta` trae su `bg-papel`, y agregarle un `bg-exito-suave` por
 * `className` deja dos clases de fondo sobre el mismo elemento, donde cuál
 * gana lo decide el orden en que Tailwind las genera y no el orden del
 * `className` — es la trampa que este sistema vino a sacar. El borde, por su
 * lado, ya no distingue nada: la densidad operativa le pone 2px de tinta a
 * cualquier tarjeta, así que el 4px era para separarse de un 1px que ya no
 * existe.
 *
 * La caja de éxito dice lo mismo con más fuerza y sin pisar nada: ocupa el
 * ancho, lleva la palabra y el tilde, y el color va donde el sistema ya
 * tiene un lugar para el color.
 */

/**
 * Cuánto dura el destaque. Suficiente para que el mozo lo vea incluso si
 * levantó la vista un segundo, y lo bastante corto para que no quede
 * mintiendo: la pantalla se vuelve a dibujar sola cuando cocina mueve algo
 * (ver ../actualizar-en-vivo.tsx), y una ronda de hace veinte minutos
 * marcada como "recién cargada" sería peor que no marcar nada.
 */
const DESTAQUE_MS = 15_000;

export function TarjetaRonda({
  destacada,
  children,
}: {
  destacada: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [resaltada, setResaltada] = useState(destacada);

  useEffect(() => {
    if (!destacada) return;

    // Scrollear acá y no desde quien confirma: este efecto corre cuando la
    // tarjeta ya existe en el DOM, así que no hay nada que esperar ni
    // ningún temporizador que adivinar. Es también el único caso que
    // funciona con la primera ronda de la mesa, cuando la lista todavía no
    // estaba dibujada.
    ref.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "center",
    });

    const temporizador = setTimeout(() => setResaltada(false), DESTAQUE_MS);
    return () => clearTimeout(temporizador);
  }, [destacada]);

  return (
    <Tarjeta ref={ref} densidad="operativa" as="article">
      {resaltada && (
        // `role="status"` en un envoltorio y no en la caja: `CajaDeEstado`
        // se guarda su `role` para el tono `error`, que es el único que
        // puede interrumpir lo que un lector de pantalla está leyendo.
        // Mismo patrón que el cierre de caja del mostrador.
        <div role="status" className="mb-3">
          <CajaDeEstado
            tono="exito"
            densidad="operativa"
            icono={<IconoTilde densidad="operativa" />}
          >
            Cargada
          </CajaDeEstado>
        </div>
      )}
      {children}
    </Tarjeta>
  );
}
