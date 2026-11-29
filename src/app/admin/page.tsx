import Link from "next/link";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Tarjeta } from "@/components/tarjeta";
import {
  type IntensidadPastilla,
  Pastilla,
  type TonoPastilla,
} from "@/components/pastilla";
import { formatearFecha } from "@/lib/fechas";
import { contarUsuariosOcupados } from "@/lib/miembros/plan";
import { crearClienteServidor } from "@/lib/supabase/server";
import type {
  Database,
  EstadoComercio,
  PlanComercio,
  RolMiembro,
} from "@/types/database";

type Duenio = {
  nombre: string;
  email: string | null;
};

type ComercioListado = Pick<
  Database["public"]["Tables"]["comercios"]["Row"],
  | "id"
  | "nombre"
  | "slug"
  | "plan"
  | "estado"
  | "limite_usuarios"
  | "creado_en"
  | "zona_horaria"
> & {
  usuariosOcupados: number;
  duenio: Duenio | null;
};

type ResultadoComercios =
  | { comercios: ComercioListado[]; error: null }
  | { comercios: null; error: string };

const ETIQUETA_PLAN: Record<PlanComercio, string> = {
  take_away: "Take away",
  salon: "Salón",
  completo: "Completo",
};

/**
 * El plan no es un estado, es una categoría con orden: take away ⊂ salón ⊂
 * completo. Antes eran tres matices distintos (azul, violeta, índigo) y eso
 * no entra en el sistema: los semánticos son cuatro y ninguno significa
 * "plan" (docs/DISENO.md, sección 3).
 *
 * En vez de aplanar los tres a gris —que haría ilegible de un vistazo una
 * tabla de comercios, que es para lo que existe esta pantalla— se usa **un
 * solo tono en tres intensidades**: neutro, suave y sólido. Un plan es una
 * escalera, así que se dibuja como una escalera. El tono es `atencion`, el
 * mismo que ya marca al dueño en el listado de usuarios, porque es el único
 * de los cuatro que no quiere decir "algo salió bien o mal".
 */
const PASTILLA_PLAN: Record<
  PlanComercio,
  { tono: TonoPastilla; intensidad: IntensidadPastilla }
> = {
  take_away: { tono: "neutro", intensidad: "suave" },
  salon: { tono: "atencion", intensidad: "suave" },
  completo: { tono: "atencion", intensidad: "solido" },
};

const ETIQUETA_ESTADO: Record<EstadoComercio, string> = {
  activo: "Activo",
  suspendido: "Suspendido",
};

// El estado sí es un estado, así que acá los semánticos van derecho: el par
// suave de `exito` y el de `error`, igual que en el listado de usuarios.
const PASTILLA_ESTADO: Record<EstadoComercio, TonoPastilla> = {
  activo: "exito",
  suspendido: "error",
};

/**
 * Trae todos los comercios (la policy `comercios_admin` los deja ver
 * completos solo a `es_admin()`) más, de una sola consulta a `miembros`,
 * cuántos ocupan el límite de usuarios de cada uno y los datos del dueño.
 *
 * Esa consulta a `miembros` embebe el perfil por la FK `perfil_id` (misma
 * relación declarada en `Relationships` en src/types/database.ts), así que
 * es una sola ida a la base con un join — nada de una consulta por fila
 * para el dueño. Los datos de `perfiles` ya son legibles por un admin vía
 * RLS (`perfiles_propio`: "id = auth.uid() or es_admin()"), no hace falta
 * la service_role key para esto.
 *
 * El conteo usa `contarUsuariosOcupados` (src/lib/miembros/plan.ts), el
 * mismo criterio que la función SQL `usuarios_ocupados` y que el trigger
 * `validar_limite_usuarios`: activos y con un rol que el plan actual
 * permite (ej. `mozo` no cuenta en plan `take_away`). Se replica acá en vez
 * de llamar a la función por RPC una vez por comercio para no convertir
 * este listado en una consulta N+1 — ya se tiene todo lo necesario (rol,
 * activo, plan) en las dos consultas de arriba.
 */
async function obtenerComercios(): Promise<ResultadoComercios> {
  const supabase = await crearClienteServidor();

  const { data: comercios, error: errorComercios } = await supabase
    .from("comercios")
    .select(
      "id, nombre, slug, plan, estado, limite_usuarios, creado_en, zona_horaria",
    )
    .order("creado_en", { ascending: false });

  if (errorComercios || !comercios) {
    return {
      comercios: null,
      error: "No se pudieron cargar los comercios. Probá de nuevo en un momento.",
    };
  }

  const { data: miembros, error: errorMiembros } = await supabase
    .from("miembros")
    .select("comercio_id, rol, activo, perfiles(nombre, email)")
    .order("creado_en", { ascending: true });

  if (errorMiembros) {
    return {
      comercios: null,
      error: "No se pudieron cargar los comercios. Probá de nuevo en un momento.",
    };
  }

  const miembrosPorComercio = new Map<
    string,
    { activo: boolean; rol: RolMiembro }[]
  >();
  const duenioPorComercio = new Map<string, Duenio>();

  for (const miembro of miembros) {
    const lista = miembrosPorComercio.get(miembro.comercio_id) ?? [];
    lista.push({ activo: miembro.activo, rol: miembro.rol });
    miembrosPorComercio.set(miembro.comercio_id, lista);

    // El dueño se identifica por rol, no por estar activo: aunque se lo
    // desactive, sigue siendo el titular del comercio. Ordenado por
    // creado_en asc arriba, así que si llegara a haber más de uno (no
    // debería: hay un índice único parcial sobre miembros(comercio_id)
    // where rol = 'duenio') nos quedamos con el primero.
    if (
      miembro.rol === "duenio" &&
      miembro.perfiles &&
      !duenioPorComercio.has(miembro.comercio_id)
    ) {
      duenioPorComercio.set(miembro.comercio_id, {
        nombre: miembro.perfiles.nombre,
        email: miembro.perfiles.email,
      });
    }
  }

  return {
    comercios: comercios.map((comercio) => ({
      ...comercio,
      usuariosOcupados: contarUsuariosOcupados(
        miembrosPorComercio.get(comercio.id) ?? [],
        comercio.plan,
      ),
      duenio: duenioPorComercio.get(comercio.id) ?? null,
    })),
    error: null,
  };
}

export default async function PaginaAdmin() {
  const resultado = await obtenerComercios();

  // Guard clause en vez de desestructurar `{ comercios, error }` juntos:
  // desestructurar rompe la correlación del union discriminado y TypeScript
  // ya no puede probar que `comercios` es no-nulo cuando `error` es null.
  // Comparación explícita con `null` (no truthy): `error` es `string`, no
  // un literal, y TypeScript no puede descartar un `""` falsy que igual
  // correspondería a la rama con error.
  if (resultado.error !== null) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-extrabold">Comercios</h1>
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      </div>
    );
  }

  const { comercios } = resultado;

  return (
    <div className="space-y-6">
      <h1 className="text-lg font-extrabold">Comercios</h1>

      {comercios.length === 0 && (
        <CajaDeEstado
          tono="vacio"
          densidad="interna"
          accion={
            <Boton href="/admin/comercios/nuevo" densidad="interna">
              Crear comercio
            </Boton>
          }
        >
          Todavía no hay comercios cargados.
        </CajaDeEstado>
      )}

      {comercios.length > 0 && (
        <Tarjeta densidad="interna" relleno="sin" className="overflow-x-auto">
          <table className="min-w-full divide-y divide-borde-suave text-sm">
            <thead className="bg-crema">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Comercio
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Plan
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Estado
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Usuarios
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Creado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-suave">
              {comercios.map((comercio) => {
                const hrefEditar = `/admin/comercios/${comercio.id}`;
                return (
                  <tr
                    key={comercio.id}
                    className="transition-colors hover:bg-crema"
                  >
                    <td className="p-0">
                      <Link href={hrefEditar} className="block px-4 py-3">
                        <p className="font-medium text-tinta">
                          {comercio.nombre}
                        </p>
                        <p className="font-codigo text-xs text-tinta-suave">
                          /{comercio.slug}
                        </p>
                        {comercio.duenio ? (
                          <p className="text-xs text-tinta-suave">
                            {comercio.duenio.email ?? comercio.duenio.nombre}
                          </p>
                        ) : (
                          <Pastilla tono="aviso" densidad="interna" className="mt-0.5">
                            Sin dueño asignado
                          </Pastilla>
                        )}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={hrefEditar} className="block px-4 py-3">
                        <Pastilla
                          densidad="interna"
                          {...PASTILLA_PLAN[comercio.plan]}
                        >
                          {ETIQUETA_PLAN[comercio.plan]}
                        </Pastilla>
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link href={hrefEditar} className="block px-4 py-3">
                        <Pastilla
                          tono={PASTILLA_ESTADO[comercio.estado]}
                          densidad="interna"
                        >
                          {ETIQUETA_ESTADO[comercio.estado]}
                        </Pastilla>
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta"
                      >
                        {comercio.usuariosOcupados} / {comercio.limite_usuarios}
                      </Link>
                    </td>
                    <td className="p-0">
                      <Link
                        href={hrefEditar}
                        className="block px-4 py-3 text-tinta-suave"
                      >
                        {formatearFecha(
                          comercio.creado_en,
                          comercio.zona_horaria,
                        )}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Tarjeta>
      )}
    </div>
  );
}
