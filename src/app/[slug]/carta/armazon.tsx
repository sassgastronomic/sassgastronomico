"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { IconoTilde } from "@/components/iconos";
import { Solapa } from "@/components/solapa";

import { TarjetaProducto } from "./piezas";
import type { Carrito } from "./usar-carrito";
import { comportamientoScroll, idSeccion } from "./vistas";

/**
 * El cuerpo de las pantallas de carta del cliente: título, la barra de
 * categorías, las secciones con sus productos, el pie y el cartelito de
 * aviso. Lo comparten la landing de take away (`/{slug}`) y el pedido por
 * QR de mesa (`/{slug}/mesa`).
 *
 * Se explora por categorías —todas a la vista, una debajo de otra, con una
 * barra para saltar entre ellas— y no con un buscador: el cliente no
 * conoce la carta y quiere ver qué hay. Un producto se toca entero (no un
 * "+" chiquito) y se personaliza en una hoja de pantalla completa.
 *
 * Lo que cambia entre las dos pantallas entra por props: el subtítulo, los
 * avisos de arriba (`encabezado`), el pie de la carta y la barra de abajo.
 * Las hojas (producto, pedido, QR) las monta cada pantalla aparte, no
 * esto.
 */
export function ArmazonCarta({
  titulo,
  subtitulo,
  encabezado,
  carrito,
  tomandoPedidos,
  hojaAbierta,
  pieCarta,
  barraInferior,
  onElegirProducto,
}: {
  titulo: string;
  subtitulo: string;
  /** Avisos arriba, debajo del subtítulo (caja cerrada, pedido reciente…). */
  encabezado?: ReactNode;
  carrito: Carrito;
  tomandoPedidos: boolean;
  /** Con una hoja abierta, el cartelito no se muestra: taparía la hoja. */
  hojaAbierta: boolean;
  pieCarta: ReactNode;
  barraInferior: ReactNode;
  onElegirProducto: (productoId: string) => void;
}) {
  const { categoriasVistas, unidadesPorProducto, textoAviso } = carrito;

  const [categoriaActiva, setCategoriaActiva] = useState<string | null>(
    categoriasVistas[0]?.id ?? null,
  );
  const refBarraCategorias = useRef<HTMLDivElement>(null);

  // La categoría que está pasando por arriba de la pantalla se marca en la
  // barra, para que el cliente sepa dónde está.
  useEffect(() => {
    const visibles = new Set<string>();
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          const id = entrada.target.getAttribute("data-categoria");
          if (!id) continue;
          if (entrada.isIntersecting) visibles.add(id);
          else visibles.delete(id);
        }
        const primera = categoriasVistas.find((categoria) =>
          visibles.has(categoria.id),
        );
        if (primera) setCategoriaActiva(primera.id);
      },
      { rootMargin: "-96px 0px -55% 0px" },
    );
    for (const categoria of categoriasVistas) {
      const seccion = document.getElementById(idSeccion(categoria.id));
      if (seccion) observador.observe(seccion);
    }
    return () => observador.disconnect();
  }, [categoriasVistas]);

  // Que la solapa activa no quede escondida fuera de la barra. Se la busca
  // por `aria-current`, que es lo que `Solapa` le pone a la elegida: antes
  // había un `data-pastilla` puesto a mano para esto, y el atributo que ya
  // dice "ésta es la actual" alcanza.
  useEffect(() => {
    const barra = refBarraCategorias.current;
    if (!barra || !categoriaActiva) return;
    const solapa = barra.querySelector("[aria-current]");
    if (!(solapa instanceof HTMLElement)) return;
    barra.scrollTo({
      left: solapa.offsetLeft - barra.clientWidth / 2 + solapa.clientWidth / 2,
      behavior: comportamientoScroll(),
    });
  }, [categoriaActiva]);

  function irACategoria(categoriaId: string) {
    setCategoriaActiva(categoriaId);
    document
      .getElementById(idSeccion(categoriaId))
      ?.scrollIntoView({ behavior: comportamientoScroll(), block: "start" });
  }

  return (
    <div className="min-h-dvh flex-1 bg-crema text-tinta scheme-light">
      {/* El encabezado es la única superficie de papel de la pantalla, con su
          borde de abajo en tinta: es la chapa del nombre del local. */}
      <header className="borde-b-cliente border-tinta bg-papel">
        <div className="mx-auto max-w-2xl px-4 pt-10 pb-6">
          <h1 className="font-display text-display-lg text-balance uppercase">
            {titulo}
          </h1>
          <p className="mt-2 text-base text-pretty text-tinta-suave">
            {subtitulo}
          </p>
          {encabezado}
        </div>
      </header>

      {categoriasVistas.length > 1 && (
        <nav
          aria-label="Categorías de la carta"
          // Sin `backdrop-blur` ni fondo translúcido: el velo es la única
          // transparencia que el sistema admite (sección 3), y todo lo demás
          // es color plano. Papel opaco con su borde de abajo.
          className="sticky top-0 z-30 borde-b-cliente border-tinta bg-papel"
        >
          <div
            ref={refBarraCategorias}
            className="relative mx-auto flex max-w-2xl gap-2 overflow-x-auto px-4 py-3 scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            {/* La cuarta forma de `Solapa`: estado de navegación dentro de
                la misma página, sin panel que cambie. */}
            {categoriasVistas.map((categoria) => (
              <Solapa
                key={categoria.id}
                densidad="cliente"
                elegida={categoria.id === categoriaActiva}
                onElegir={() => irACategoria(categoria.id)}
                className="shrink-0"
              >
                {categoria.nombre}
              </Solapa>
            ))}
          </div>
        </nav>
      )}

      <main className="mx-auto max-w-2xl px-4 pt-6 pb-40">
        {categoriasVistas.map((categoria) => (
          <section
            key={categoria.id}
            id={idSeccion(categoria.id)}
            data-categoria={categoria.id}
            aria-labelledby={`titulo-${idSeccion(categoria.id)}`}
            className="scroll-mt-20 pb-8"
          >
            <h2
              id={`titulo-${idSeccion(categoria.id)}`}
              className="mb-3 font-display text-display-sm uppercase"
            >
              {categoria.nombre}
            </h2>
            <ul className="space-y-3">
              {categoria.productos.map((producto) => (
                <li key={producto.id}>
                  <TarjetaProducto
                    producto={producto}
                    enElPedido={unidadesPorProducto.get(producto.id) ?? 0}
                    soloVer={!tomandoPedidos}
                    onElegir={() => onElegirProducto(producto.id)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}

        <footer className="space-y-4 pt-2 text-center text-sm text-tinta-suave">
          {pieCarta}
        </footer>
      </main>

      {barraInferior}

      {/* Lo lee un lector de pantalla; el cartel de abajo es para la vista. */}
      <p aria-live="polite" className="sr-only">
        {textoAviso}
      </p>
      {textoAviso && !hojaAbierta && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
          {/* Verde de éxito sólido, con su texto claro y el tilde. La sombra
              dura y el borde porque es una chapa que flota sobre la carta. */}
          <p className="flex items-center gap-2 rounded-chapa borde-cliente border-tinta bg-exito-solido px-5 py-2.5 text-base font-bold text-exito-texto-solido shadow-chapa">
            <IconoTilde densidad="cliente" className="h-5 w-5" />
            {textoAviso}
          </p>
        </div>
      )}
    </div>
  );
}

/** El cartel fijo de abajo cuando el local no está tomando pedidos. */
export function CartelNoTomaPedidos({ texto }: { texto: string }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <p className="mx-auto max-w-2xl rounded-chapa borde-cliente border-tinta bg-apagado px-5 py-3.5 text-center text-base font-bold text-crema shadow-chapa">
        {texto}
      </p>
    </div>
  );
}
