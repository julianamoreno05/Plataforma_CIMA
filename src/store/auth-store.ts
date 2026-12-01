import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { StateStorage } from "zustand/middleware";
import {
  normalizeLegacyRole,
  type PlatformUser,
  type Role,
  type SessionUser,
} from "@/types/auth";

/**
 * Store de sesión del cliente (cacheado para soporte offline).
 * La autoridad real de autenticación y autorización vive en el servidor
 * mediante la cookie JWT httpOnly (/api/auth/login, /api/auth/me, /api/auth/logout).
 */

export const DEMO_EMAILS = {
  admin: "admin@cima.local",
  lider: "lider@cima.local",
  pending: ["demo1@cima.local", "demo2@cima.local"],
} as const;

export interface RegisterInput {
  nombre: string;
  email: string;
  password: string;
  municipio?: string;
  organizacion?: string;
}

export type RegisterResult = { ok: true } | { ok: false; reason: "duplicate" };

export type LoginResult =
  | { ok: true; role: Role }
  | { ok: false; reason: "invalid" | "rate_limited" | "network"; message?: string };

interface AuthState {
  users: PlatformUser[];
  session: SessionUser | null;
  register: (input: RegisterInput) => RegisterResult;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  approveUser: (userId: string, role: Role) => boolean;
}

const seedUsers: PlatformUser[] = [
  {
    id: "usr-admin",
    nombre: "Administración CIMA",
    email: DEMO_EMAILS.admin,
    password: "",
    status: "activo",
    role: "administrador",
    createdAt: "2026-10-01T12:00:00.000Z",
  },
  {
    id: "usr-lider",
    nombre: "Líder Productor Demo",
    email: DEMO_EMAILS.lider,
    password: "",
    status: "activo",
    role: "lider_productor",
    createdAt: "2026-10-05T10:00:00.000Z",
  },
  {
    id: "usr-demo-1",
    nombre: "Usuario Demo 1",
    email: DEMO_EMAILS.pending[0],
    password: "",
    status: "pendiente",
    role: null,
    createdAt: "2026-10-20T15:30:00.000Z",
  },
  {
    id: "usr-demo-2",
    nombre: "Usuario Demo 2",
    email: DEMO_EMAILS.pending[1],
    password: "",
    status: "pendiente",
    role: null,
    createdAt: "2026-10-27T09:10:00.000Z",
  },
];

const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      users: seedUsers,
      session: null,
      register: (input) => {
        const email = normalizeEmail(input.email);
        const exists = get().users.some((user) => user.email === email);
        if (exists) {
          return { ok: false, reason: "duplicate" };
        }

        const user: PlatformUser = {
          id: crypto.randomUUID(),
          nombre: input.nombre.trim(),
          email,
          password: "",
          municipio: input.municipio?.trim() || "Samaná",
          organizacion: input.organizacion?.trim() || "Comunidad local",
          status: "pendiente",
          role: null,
          createdAt: new Date().toISOString(),
        };

        set({ users: [user, ...get().users] });
        return { ok: true };
      },
      login: async (email, password) => {
        try {
          const loginRes = await fetch("/api/auth/login", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: normalizeEmail(email), password }),
          });

          if (!loginRes.ok) {
            const errBody = (await loginRes.json().catch(() => ({}))) as { error?: string };
            return {
              ok: false,
              reason: loginRes.status === 429 ? "rate_limited" : "invalid",
              message: errBody.error ?? "Correo o contraseña incorrectos.",
            };
          }

          const meRes = await fetch("/api/auth/me", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          });

          if (!meRes.ok) {
            return {
              ok: false,
              reason: "invalid",
              message: "No se pudo verificar la sesión en el servidor.",
            };
          }

          const me = (await meRes.json()) as {
            sub: string;
            rol: Role;
            organizacion: string;
            nombre?: string;
            email?: string;
          };

          const normalizedRole = normalizeLegacyRole(me.rol) ?? me.rol;

          set({
            session: {
              id: me.sub,
              nombre: me.nombre || me.email || me.sub,
              email: me.email || normalizeEmail(email),
              role: normalizedRole,
              organizacion: me.organizacion,
              ambienteAutorizado: normalizedRole === "administrador",
            },
          });

          return { ok: true, role: normalizedRole };
        } catch {
          return {
            ok: false,
            reason: "network",
            message: "No se pudo conectar con el servidor de autenticación.",
          };
        }
      },
      logout: async () => {
        try {
          await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin",
          });
        } catch {
          // Si no hay red al cerrar sesión, igual limpiamos el estado local
        }
        set({ session: null });
      },
      approveUser: (userId, role) => {
        const current = get().users.find((user) => user.id === userId);
        if (!current || current.status !== "pendiente") {
          return false;
        }

        set({
          users: get().users.map((user) =>
            user.id === userId ? { ...user, status: "activo", role } : user,
          ),
        });
        return true;
      },
    }),
    {
      name: "cima-auth",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? serverStorage : localStorage,
      ),
      partialize: (state) => ({
        users: state.users,
        session: state.session,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        state.users = state.users.map((u) => ({
          ...u,
          password: "",
          role: normalizeLegacyRole(u.role as string | null),
        }));
        if (state.session) {
          const normalized = normalizeLegacyRole(state.session.role as string);
          if (normalized) {
            state.session = {
              ...state.session,
              role: normalized,
              ambienteAutorizado: normalized === "administrador",
            };
          } else {
            state.session = null;
          }
        }
      },
    },
  ),
);
