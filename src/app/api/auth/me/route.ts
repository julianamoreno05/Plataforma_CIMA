import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSessionFromRequest(request);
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
