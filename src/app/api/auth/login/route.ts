import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import {
  AuthConfigError,
  buildSessionCookieHeader,
  clearFailedLogins,
  getAuthSecretKey,
  getClientIp,
  isRateLimited,
  loadDemoUsers,
  recordFailedLogin,
  signSessionToken,
} from "@/lib/auth-server";

export const dynamic = "force-dynamic";

const GENERIC_ERROR = "Correo o contraseña incorrectos.";
const SERVER_CONFIG_ERROR = "Configuración del servidor incompleta";

export async function POST(request: Request) {
  try {
    getAuthSecretKey();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error("[CIMA AUTH]", error.message);
      return NextResponse.json(
        { error: SERVER_CONFIG_ERROR },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw error;
  }

  const ip = getClientIp(request);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Demasiados intentos fallidos. Intenta nuevamente en un minuto." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Solicitud inválida." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    recordFailedLogin(ip);
    return NextResponse.json(
      { error: GENERIC_ERROR },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const users = await loadDemoUsers();
  const user = users.find((item) => item.email.toLowerCase() === email);

  if (!user || user.status !== "activo" || !user.rol) {
    recordFailedLogin(ip);
    return NextResponse.json(
      { error: GENERIC_ERROR },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    recordFailedLogin(ip);
    return NextResponse.json(
      { error: GENERIC_ERROR },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  clearFailedLogins(ip);

  const token = await signSessionToken({
    sub: user.id,
    rol: user.rol,
    organizacion: user.organizacion,
    nombre: user.nombre,
    email: user.email,
  });

  return NextResponse.json(
    {
      ok: true,
      rol: user.rol,
      organizacion: user.organizacion,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Set-Cookie": buildSessionCookieHeader(token, request),
      },
    },
  );
}
