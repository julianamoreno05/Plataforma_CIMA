import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { AuthConfigError, getSessionFromRequest, type VerifiedSession } from "@/lib/auth-server";
import { puede } from "@/lib/permisos";

export const dynamic = "force-dynamic";

const ARCHIVOS: Record<string, string> = {
  samana: "restringido-samana.geojson",
};

/**
 * Capa restringida: el servidor decide autorización exclusivamente a partir
 * de la cookie JWT verificada (nunca cabeceras enviadas por el cliente).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ municipio: string }> },
) {
  let session: VerifiedSession | null;
  try {
    session = await getSessionFromRequest(request);
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error("[CIMA AUTH]", error.message);
      return NextResponse.json(
        { error: "Configuración del servidor incompleta" },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw error;
  }
  if (!session) {
    return NextResponse.json(
      { error: "No autenticado: inicia sesión para consultar esta capa." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const autorizado = puede(session.rol, "descargar", "restringido", {
    ambienteAutorizado: session.rol === "administrador",
  });
  if (!autorizado) {
    return NextResponse.json(
      { error: "Acceso denegado: capa restringida para tu rol." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { municipio } = await params;
  const archivo = ARCHIVOS[municipio];
  if (!archivo) {
    return NextResponse.json(
      { error: "Sin capa restringida para este municipio." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const contenido = await readFile(path.join(process.cwd(), "src", "server-data", archivo), "utf8");
  return new NextResponse(contenido, {
    status: 200,
    headers: { "Content-Type": "application/geo+json", "Cache-Control": "no-store" },
  });
}
