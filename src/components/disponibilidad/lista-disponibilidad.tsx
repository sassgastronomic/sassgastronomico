"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";

import { CajaDeEstado } from "@/components/caja-de-estado";
import { Campo } from "@/components/campo";
import { Palanca } from "@/components/interruptor";
import { cambiarDisponibilidad } from "@/lib/disponibilidad/actions";
import type {
  ProductoDisponibilidad,
  SectorDisponibilidad,
} from "@/lib/disponibilidad/disponibilidad";

// Con menos productos que esto, el buscador sobra: la lista entra entera.
const MINIMO_PARA_BUSCAR = 10;

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Disponibilidad durante la jornada: un interruptor por producto para
 * marcarlo sin stock o disponible. Marcar y listo, sin confirmaciones: un
 * toque se deshace con otro. El cambio se ve al instante (optimista) y, si
 * la base lo rechaza, el interruptor vuelve y se avisa.
 *
 * Arriba, lo que está sin stock ahora (para reactivarlo rápido si
 * reponen); abajo, todo, por sector (si hay más de uno a la vista) y
 * categoría, en el orden de la carta. Pensada para celular y tablet: cada
 * fila entera es el interruptor, con letra y blanco de toque grandes.
 */
export function ListaDisponibilidad({
  sectores,
  mostrarSectores,
  vacio,
}: {
  sectores: SectorDisponibilidad[];
  // El mostrador ve todos los sectores; la pantalla de un sector, solo el
  // suyo (sin título de sector).
  mostrarSectores: boolean;
  vacio: string;
}) {
  const router = useRouter();
  const [, iniciarTransicion] = useTransition();
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Lo tocado que todavía no confirmó el servidor (id → sin stock). Al
  // terminar la acción se descarta: para entonces la pantalla ya viene
  // actualizada (la acción llama a refresh()).
  const [cambios, agregarCambio] = useOptimistic<
    Record<string, boolean>,
    { id: string; sinStock: boolean }
  >({}, (actuales, cambio) => ({ ...actuales, [cambio.id]: cambio.sinStock }));

  useEffect(() => {
    if (!error) return;
    const temporizador = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(temporizador);
  }, [error]);

  function sinStock(producto: ProductoDisponibilidad): boolean {
    return cambios[producto.id] ?? producto.sinStock;
  }

  function alternar(producto: ProductoDisponibilidad) {
    const siguiente = !sinStock(producto);
    setError(null);
    iniciarTransicion(async () => {
      agregarCambio({ id: producto.id, sinStock: siguiente });
      const resultado = await cambiarDisponibilidad(producto.id, siguiente);
      if (!resultado.ok) {
        setError(`${producto.nombre}: ${resultado.error}`);
        // Puede que otro lo haya cambiado mientras tanto: el estado real.
        router.refresh();
      }
    });
  }

  const todos = sectores.flatMap((sector) =>
    sector.categorias.flatMap((categoria) =>
      categoria.productos.map((producto) => ({ producto, categoria, sector })),
    ),
  );
  const agotados = todos.filter(({ producto }) => sinStock(producto));

  if (todos.length === 0) {
    return (
      <CajaDeEstado tono="vacio" densidad="operativa">
        {vacio}
      </CajaDeEstado>
    );
  }

  const filtro = normalizar(busqueda);
  const coincide = (texto: string) => normalizar(texto).includes(filtro);
  const sectoresVisibles = sectores
    .map((sector) => ({
      ...sector,
      categorias: sector.categorias
        .map((categoria) => ({
          ...categoria,
          productos:
            !filtro || coincide(categoria.nombre)
              ? categoria.productos
              : categoria.productos.filter((producto) => coincide(producto.nombre)),
        }))
        .filter((categoria) => categoria.productos.length > 0),
    }))
    .filter((sector) => sector.categorias.length > 0);

  return (
    <div className="space-y-6">
      {error && (
        <CajaDeEstado tono="error" densidad="operativa">
          {error}
        </CajaDeEstado>
      )}

      <CajaDeEstado
        tono={agotados.length > 0 ? "error" : "exito"}
        densidad="operativa"
        titulo={
          agotados.length > 0
            ? `Sin stock ahora · ${agotados.length}`
            : "Todo disponible"
        }
      >
        {agotados.length > 0 ? (
          <>
            No se pueden pedir. Si reponen, tocalos para que vuelvan a la
            carta.
            <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
              {agotados.map(({ producto, categoria, sector }) => (
                <li key={producto.id}>
                  <FilaProducto
                    nombre={producto.nombre}
                    detalle={
                      mostrarSectores
                        ? `${categoria.nombre} · ${sector.nombre}`
                        : categoria.nombre
                    }
                    sinStock
                    onAlternar={() => alternar(producto)}
                  />
                </li>
              ))}
            </ul>
          </>
        ) : (
          "No hay nada marcado sin stock."
        )}
      </CajaDeEstado>

      <p className="text-base font-bold text-tinta-suave">
        Tocá un producto para marcarlo sin stock: deja de poder pedirse
        enseguida, en el salón y en la página del local. Al cerrar la caja
        vuelve todo a estar disponible.
      </p>

      {todos.length >= MINIMO_PARA_BUSCAR && (
        <Campo
          id="buscar-producto"
          densidad="operativa"
          etiqueta="Buscar producto"
          etiquetaOculta
          type="search"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar producto o categoría…"
          autoComplete="off"
        />
      )}

      {sectoresVisibles.length === 0 ? (
        <p className="py-10 text-center text-base font-bold text-tinta-suave">
          No hay productos que coincidan con “{busqueda.trim()}”.
        </p>
      ) : (
        sectoresVisibles.map((sector) => (
          <section key={sector.id} aria-label={sector.nombre} className="space-y-5">
            {mostrarSectores && (
              <h2 className="borde-b-operativa border-borde-suave pb-2 font-display text-xl uppercase">
                {sector.nombre}
              </h2>
            )}
            {sector.categorias.map((categoria) => (
              <div key={categoria.id} className="space-y-2">
                <h3 className="text-sm font-bold tracking-wide text-tinta-suave uppercase">
                  {categoria.nombre}
                </h3>
                <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {categoria.productos.map((producto) => (
                    <li key={producto.id}>
                      <FilaProducto
                        nombre={producto.nombre}
                        detalle={null}
                        sinStock={sinStock(producto)}
                        onAlternar={() => alternar(producto)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}

// La fila entera es el interruptor: se acierta con el dedo aunque se toque
// el nombre.
function FilaProducto({
  nombre,
  detalle,
  sinStock,
  onAlternar,
}: {
  nombre: string;
  detalle: string | null;
  sinStock: boolean;
  onAlternar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!sinStock}
      onClick={onAlternar}
      // El borde semántico es la excepción de la sección 3: una fila sin
      // stock se tiene que poder barrer con la vista en una lista larga, y
      // acá el borde es lo único que ocupa todo el alto de la fila.
      className={`flex min-h-[var(--alto-operativa)] w-full items-center justify-between gap-3 rounded-chapa borde-operativa bg-papel px-4 py-3 text-left transition active:bg-crema ${
        sinStock ? "border-error-texto" : "border-tinta"
      }`}
    >
      <span className="min-w-0">
        <span
          className={`block text-base leading-snug font-bold ${
            sinStock ? "text-tinta-suave line-through decoration-2" : "text-tinta"
          }`}
        >
          {nombre}
        </span>
        {detalle && (
          <span className="block text-sm text-tinta-suave">{detalle}</span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-3">
        {/* La palabra, y no solo el color ni solo la palanca: es la regla 2
            de la sección 8. */}
        <span
          className={`text-base font-bold ${
            sinStock ? "text-error-texto" : "text-exito-texto"
          }`}
        >
          {sinStock ? "Sin stock" : "Hay"}
        </span>
        <Palanca prendido={!sinStock} densidad="operativa" tono="exito" />
      </span>
    </button>
  );
}
