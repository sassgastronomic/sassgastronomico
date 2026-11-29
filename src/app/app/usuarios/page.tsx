import Link from "next/link";
import { redirect } from "next/navigation";

import { Boton } from "@/components/boton";
import { CajaDeEstado } from "@/components/caja-de-estado";
import { Pastilla } from "@/components/pastilla";
import { Tarjeta } from "@/components/tarjeta";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { RolMiembro } from "@/types/database";

import { desactivarUsuario } from "./acciones-listado";

type SectorAsignado = { id: string; nombre: string };

type UsuarioListado = {
  id: string;
  nombre: string;
  // Email real si es dueño; nombre de usuario si no (nunca el email interno
  // — ver docs/SCHEMA.md, "Identificación del personal").
  identificador: string | null;
  rol: RolMiembro;
  activo: boolean;
  esDuenio: boolean;
  sectores: SectorAsignado[];
};

type ResultadoUsuarios =
  | { usuarios: UsuarioListado[]; ocupados: number; error: null }
  | { usuarios: null; ocupados: null; error: string };

const ETIQUETA_ROL: Record<RolMiembro, string> = {
  duenio: "Dueño",
  mostrador: "Mostrador",
  mozo: "Mozo",
  sector: "Sector",
};

/**
 * Personal del comercio más, de una consulta aparte (`usuarios_ocupados`
 * por RPC, fuente de verdad: es un solo comercio, sin costo de N+1), cuántos
 * ocupan el límite de usuarios — no es lo mismo que "activos" a secas, ver
 * src/lib/miembros/plan.ts.
 *
 * `miembro_sectores(sectores(...))` viene embebido en la misma consulta
 * (mismo mecanismo que `obtenerContextoComercio`): solo importa para
 * miembros con rol `sector`, se ignora para el resto.
 */
async function obtenerUsuarios(comercioId: string): Promise<ResultadoUsuarios> {
  const supabase = await crearClienteServidor();

  const { data: miembros, error: errorMiembros } = await supabase
    .from("miembros")
    .select(
      "id, rol, activo, perfiles(nombre, email, usuario), miembro_sectores(sectores(id, nombre))",
    )
    .eq("comercio_id", comercioId)
    .order("creado_en", { ascending: true });

  if (errorMiembros || !miembros) {
    return {
      usuarios: null,
      ocupados: null,
      error: "No se pudo cargar el personal. Probá de nuevo en un momento.",
    };
  }

  const { data: ocupados, error: errorOcupados } = await supabase.rpc(
    "usuarios_ocupados",
    { p_comercio: comercioId },
  );

  if (errorOcupados || ocupados === null) {
    return {
      usuarios: null,
      ocupados: null,
      error: "No se pudo cargar el personal. Probá de nuevo en un momento.",
    };
  }

  const usuarios: UsuarioListado[] = miembros
    .filter((miembro) => miembro.perfiles !== null)
    .map((miembro) => ({
      id: miembro.id,
      nombre: miembro.perfiles!.nombre,
      identificador:
        miembro.rol === "duenio"
          ? miembro.perfiles!.email
          : miembro.perfiles!.usuario,
      rol: miembro.rol,
      activo: miembro.activo,
      esDuenio: miembro.rol === "duenio",
      sectores: miembro.miembro_sectores
        .map((asignacion) => asignacion.sectores)
        .filter((sector): sector is SectorAsignado => sector !== null),
    }))
    // El dueño primero, después el resto en el orden en que ya vinieron
    // (creado_en asc). Array.prototype.sort es estable, así que esto no
    // reordena nada más que eso.
    .sort((a, b) => Number(b.esDuenio) - Number(a.esDuenio));

  return { usuarios, ocupados, error: null };
}

/**
 * Densidad interna (sección 2 del doc): borde de 1px `borde-suave`, radio
 * 2px, **sin sombra**, `hover:` con transición, texto de 13px y nunca Anton
 * ni mayúsculas. Es lo opuesto a la chapa de las otras dos audiencias: acá
 * el dueño está sentado frente a una compu mirando una tabla, no de pie con
 * las manos ocupadas.
 *
 * Esta pantalla se migró en el paso 2, cuando todavía no existían ni los
 * tokens de alto ni `estilos-interna.ts`, así que tenía tres constantes
 * propias — y una de ellas, el alto clickeable, era `min-h-[36px]` escrito a
 * mano con un comentario que avisaba que el token no existía. El token
 * `--alto-interna` apareció en el paso 3 y las tres cadenas están en
 * `@/components/estilos-interna`, así que acá no queda ninguna.
 */

export default async function PaginaUsuarios() {
  // Autorización propia, sin depender del menú: solo dueño.
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio") {
    redirect("/app");
  }

  const resultado = await obtenerUsuarios(contexto.comercio.id);

  if (resultado.error !== null) {
    return (
      <div className="space-y-6">
        <h1 className="text-lg font-extrabold">Usuarios</h1>
        <CajaDeEstado tono="error" densidad="interna">
          {resultado.error}
        </CajaDeEstado>
      </div>
    );
  }

  const { usuarios, ocupados } = resultado;
  const limite = contexto.comercio.limite_usuarios;
  const enElLimite = ocupados >= limite;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold">Usuarios</h1>
          <p className="mt-1 text-sm text-tinta-suave">
            {ocupados} de {limite} usuarios
          </p>
        </div>

        {enElLimite ? (
          /* Deshabilitado: fondo `apagado` con texto `crema`, nunca
             opacidad. Sobre un botón oscuro la opacidad deja un contraste
             flojo, y hoy conviven cuatro opacidades distintas sin criterio
             (sección 4.2 del doc). */
          <div className="text-right">
            {/* Un `<button disabled>` de verdad y no un `<span>` con pinta
                de deshabilitado: el Tab lo saltea, y el fondo `apagado` con
                texto `crema` sale del propio `disabled:` de `Boton`. */}
            <Boton densidad="interna" type="button" disabled>
              Crear usuario
            </Boton>
            <p className="mt-1 max-w-xs text-xs text-aviso-texto">
              Llegaste al límite de tu plan: desactivá a alguien o pedí una
              ampliación.
            </p>
          </div>
        ) : (
          /* Primario de la interna: esmalte, y **sin sombra dura** — esa es
             la única diferencia con el primario de las otras dos
             densidades. */
          <Boton href="/app/usuarios/nuevo" densidad="interna">
            Crear usuario
          </Boton>
        )}
      </div>

      {usuarios.length === 0 && (
        <CajaDeEstado tono="vacio" densidad="interna">
          Todavía no hay personal cargado.
        </CajaDeEstado>
      )}

      {usuarios.length > 0 && (
        <Tarjeta densidad="interna" relleno="sin" className="overflow-x-auto">
          <table className="min-w-full divide-y divide-borde-suave text-sm">
            <thead className="bg-crema">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Nombre
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Usuario / Email
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Rol
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Sectores
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-left font-medium text-tinta-suave"
                >
                  Estado
                </th>
                <th scope="col" className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-suave">
              {usuarios.map((usuario) => {
                const hrefEditar = `/app/usuarios/${usuario.id}`;
                return (
                  <tr key={usuario.id} className="transition-colors hover:bg-crema">
                    <td className="p-0">
                      {usuario.esDuenio ? (
                        <div className="px-4 py-3">
                          <p className="font-medium">
                            {usuario.nombre}
                          </p>
                        </div>
                      ) : (
                        <Link
                          href={hrefEditar}
                          className="block px-4 py-3 font-medium transition-colors hover:text-esmalte"
                        >
                          {usuario.nombre}
                        </Link>
                      )}
                    </td>
                    <td className="p-0">
                      <span className="block px-4 py-3 text-tinta-suave">
                        {usuario.identificador ?? "—"}
                      </span>
                    </td>
                    <td className="p-0">
                      <span className="block px-4 py-3">
                        {usuario.esDuenio ? (
                          /* Era indigo, que muere con el sistema. Es un dato
                             informativo, así que va con el par suave de
                             `atencion`. */
                          <Pastilla tono="atencion" densidad="interna">
                            Dueño
                          </Pastilla>
                        ) : (
                          ETIQUETA_ROL[usuario.rol]
                        )}
                      </span>
                    </td>
                    <td className="p-0">
                      <span className="block px-4 py-3 text-tinta-suave">
                        {usuario.rol === "sector"
                          ? (usuario.sectores.map((s) => s.nombre).join(", ") ||
                            "—")
                          : "—"}
                      </span>
                    </td>
                    <td className="p-0">
                      <span className="block px-4 py-3">
                        <Pastilla
                          tono={usuario.activo ? "exito" : "neutro"}
                          densidad="interna"
                        >
                          {usuario.activo ? "Activo" : "Inactivo"}
                        </Pastilla>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!usuario.esDuenio && (
                        <div className="flex justify-end gap-2">
                          {/* Secundario de la interna: papel con borde
                              suave, radio 2px, sin sombra, y el `hover:`
                              con transición que la diferencia de las
                              pantallas de dedo. */}
                          <Boton href={hrefEditar} densidad="interna" variante="secundario">
                            Editar
                          </Boton>
                          {usuario.activo && (
                            <form
                              action={desactivarUsuario.bind(null, usuario.id)}
                            >
                              <Boton densidad="interna" variante="secundario" type="submit">
                                Desactivar
                              </Boton>
                            </form>
                          )}
                        </div>
                      )}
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
