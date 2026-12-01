import { NextResponse } from "next/server";
import { AuthConfigError, getSessionFromRequest, type VerifiedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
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
      { error: "No autenticado." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      sub: session.sub,
      rol: session.rol,
      organizacion: session.organizacion,
      nombre: session.nombre,
      email: session.email,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
