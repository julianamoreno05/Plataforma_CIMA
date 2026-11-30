import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ARCHIVOS: Record<string, string> = {
  samana: "restringido-samana.geojson",
};

/**
 * Capa restringida: ya no es un archivo estático público.
 * Solo se entrega con rol administrador en ambiente autorizado.
 * NOTA (maqueta): la sesión es simulada en el cliente, por lo que estas cabeceras
 * muestran el punto de control; en producción deben validarse contra una sesión real.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ municipio: string }> },
) {
  const { municipio } = await params;
  const rol = request.headers.get("x-cima-rol");
  const ambiente = request.headers.get("x-cima-ambiente");

  if (rol !== "administrador" || ambiente !== "autorizado") {
    return NextResponse.json(
      { error: "Acceso denegado: capa restringida (administrador en ambiente autorizado)." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const archivo = ARCHIVOS[municipio];
  if (!archivo) {
    return NextResponse.json({ error: "Sin capa restringida para este municipio." }, { status: 404 });
  }

  const contenido = await readFile(path.join(process.cwd(), "src", "server-data", archivo), "utf8");
  return new NextResponse(contenido, {
    status: 200,
    headers: { "Content-Type": "application/geo+json", "Cache-Control": "no-store" },
  });
}
