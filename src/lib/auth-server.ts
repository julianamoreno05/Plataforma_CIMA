import { readFile } from "node:fs/promises";
import path from "node:path";
import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@/types/auth";

export const AUTH_COOKIE_NAME = "cima_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 horas

const VALID_ROLES = new Set<Role>(["lider_productor", "organizacion", "administrador"]);
const DEMO_FALLBACK_SECRET = "cima-demo-secret-solo-desarrollo-cambiar-en-produccion-2026";
const MIN_PRODUCTION_SECRET_LENGTH = 32;

export const AUTH_CONFIG_ERROR_MESSAGE =
  "AUTH_SECRET es obligatorio en producción (mínimo 32 caracteres)";

export class AuthConfigError extends Error {
  constructor(message = AUTH_CONFIG_ERROR_MESSAGE) {
    super(message);
    this.name = "AuthConfigError";
  }
}

let secretWarned = false;

export interface AuthTokenPayload {
  sub: string;
  rol: Role;
  organizacion: string;
  nombre?: string;
  email?: string;
}

export interface VerifiedSession {
  sub: string;
  rol: Role;
  organizacion: string;
  nombre: string;
  email: string;
}

export interface DemoUserRecord {
  id: string;
  nombre: string;
  email: string;
  rol: Role | null;
  organizacion: string;
  status: "activo" | "pendiente";
  passwordHash: string;
}

export function getAuthSecretKey(): Uint8Array {
  const configured = process.env.AUTH_SECRET?.trim();

  if (process.env.NODE_ENV === "production") {
    if (!configured || configured.length < MIN_PRODUCTION_SECRET_LENGTH) {
      throw new AuthConfigError();
    }
    return new TextEncoder().encode(configured);
  }

  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }

  if (!secretWarned) {
    secretWarned = true;
    console.warn(
      "[CIMA AUTH] AUTH_SECRET no definido; usando secreto fijo de demostración para desarrollo/pruebas.",
    );
  }

  return new TextEncoder().encode(DEMO_FALLBACK_SECRET);
}

export async function signSessionToken(
  payload: AuthTokenPayload,
  expiresIn: string | number = "8h",
): Promise<string> {
  if (!VALID_ROLES.has(payload.rol)) {
    throw new Error(`Rol inválido para JWT: ${String(payload.rol)}`);
  }

  return new SignJWT({
    rol: payload.rol,
    organizacion: payload.organizacion,
    nombre: payload.nombre ?? payload.sub,
    email: payload.email ?? "",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getAuthSecretKey());
}

export async function verifySessionToken(token: string): Promise<VerifiedSession | null> {
  // Validar configuración del secreto antes de verificar para no ocultar AuthConfigError
  const secretKey = getAuthSecretKey();

  if (!token || typeof token !== "string") {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
    const rol = payload.rol;
    const organizacion =
      typeof payload.organizacion === "string" ? payload.organizacion : "";
    const nombre = typeof payload.nombre === "string" ? payload.nombre : sub;
    const email = typeof payload.email === "string" ? payload.email : "";

    if (!sub || typeof rol !== "string" || !VALID_ROLES.has(rol as Role)) {
      return null;
    }

    return {
      sub,
      rol: rol as Role,
      organizacion,
      nombre,
      email,
    };
  } catch {
    return null;
  }
}

export function extractCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getSessionFromRequest(request: Request): Promise<VerifiedSession | null> {
  // Verificar disponibilidad del secreto aunque la solicitud no traiga cookie
  getAuthSecretKey();

  const token = extractCookie(request.headers.get("cookie"), AUTH_COOKIE_NAME);
  if (!token) {
    return null;
  }
  return verifySessionToken(token);
}

function shouldUseSecureCookie(request?: Request): boolean {
  if (process.env.NODE_ENV !== "production") {
    return false;
  }
  if (!request) {
    return false;
  }
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) {
    return proto.split(",")[0].trim() === "https";
  }
  return request.url.startsWith("https://");
}

export function buildSessionCookieHeader(token: string, request?: Request): string {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (shouldUseSecureCookie(request)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildClearCookieHeader(request?: Request): string {
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (shouldUseSecureCookie(request)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

// Límite simple de intentos fallidos de login por IP en memoria: 5 por minuto
const RATE_LIMIT_MAX_FAILED = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;

interface RateLimitBucket {
  failedTimestamps: number[];
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __cimaLoginRateLimit?: Map<string, RateLimitBucket>;
};

function getRateLimitMap(): Map<string, RateLimitBucket> {
  if (!globalForRateLimit.__cimaLoginRateLimit) {
    globalForRateLimit.__cimaLoginRateLimit = new Map();
  }
  return globalForRateLimit.__cimaLoginRateLimit;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export function isRateLimited(ip: string, now = Date.now()): boolean {
  const map = getRateLimitMap();
  const bucket = map.get(ip);
  if (!bucket) return false;
  bucket.failedTimestamps = bucket.failedTimestamps.filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  return bucket.failedTimestamps.length >= RATE_LIMIT_MAX_FAILED;
}

export function recordFailedLogin(ip: string, now = Date.now()): void {
  const map = getRateLimitMap();
  const bucket = map.get(ip) ?? { failedTimestamps: [] };
  bucket.failedTimestamps = bucket.failedTimestamps.filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  bucket.failedTimestamps.push(now);
  map.set(ip, bucket);
}

export function clearFailedLogins(ip: string): void {
  getRateLimitMap().delete(ip);
}

export function resetAllLoginRateLimits(): void {
  getRateLimitMap().clear();
}

export async function loadDemoUsers(): Promise<DemoUserRecord[]> {
  const filePath = path.join(process.cwd(), "src", "server-data", "usuarios-demo.json");
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw) as DemoUserRecord[];
}
