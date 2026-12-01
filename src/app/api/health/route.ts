import { NextResponse } from "next/server";
import { APP_VERSION, COMMIT } from "@/lib/app-info";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Endpoint de salud para despliegue (Docker / balanceadores).
 * Solo expone versión, commit y marca de tiempo: sin variables de entorno,
 * rutas del servidor ni datos de capas.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      version: APP_VERSION,
      commit: COMMIT,
      timestamp: new Date().toISOString(),
    },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
