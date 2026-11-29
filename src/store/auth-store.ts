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
 * Sesión y directorio de la maqueta.
 * Las credenciales viven en localStorage solo para simular el flujo.
 */

export const DEMO_ADMIN = {
  nombre: "Administración CIMA",
  email: "admin@cima.local",
  password: "admin123",
} as const;

export const DEMO_LIDER = {
  nombre: "Líder Productor Demo",
  email: "lider@cima.local",
  password: "cima123",
} as const;

export const DEMO_PENDING_USERS = [
  { nombre: "Usuario Demo 1", email: "demo1@cima.local" },
  { nombre: "Usuario Demo 2", email: "demo2@cima.local" },
] as const;

export const DEMO_PENDING_PASSWORD = "cima123";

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
  | { ok: false; reason: "invalid" | "pending" };

interface AuthState {
  users: PlatformUser[];
  session: SessionUser | null;
  register: (input: RegisterInput) => RegisterResult;
  login: (email: string, password: string) => LoginResult;
  logout: () => void;
  approveUser: (userId: string, role: Role) => boolean;
}

const seedUsers: PlatformUser[] = [
  {
    id: "usr-admin",
    nombre: DEMO_ADMIN.nombre,
    email: DEMO_ADMIN.email,
    password: DEMO_ADMIN.password,
    status: "activo",
    role: "administrador",
    createdAt: "2026-10-01T12:00:00.000Z",
  },
  {
    id: "usr-lider",
    nombre: DEMO_LIDER.nombre,
    email: DEMO_LIDER.email,
    password: DEMO_LIDER.password,
    status: "activo",
    role: "lider_productor",
    createdAt: "2026-10-05T10:00:00.000Z",
  },
  {
    id: "usr-demo-1",
    nombre: DEMO_PENDING_USERS[0].nombre,
    email: DEMO_PENDING_USERS[0].email,
    password: DEMO_PENDING_PASSWORD,
    status: "pendiente",
    role: null,
    createdAt: "2026-10-20T15:30:00.000Z",
  },
  {
    id: "usr-demo-2",
    nombre: DEMO_PENDING_USERS[1].nombre,
    email: DEMO_PENDING_USERS[1].email,
    password: DEMO_PENDING_PASSWORD,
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
          password: input.password,
          municipio: input.municipio?.trim() || "Samaná",
          organizacion: input.organizacion?.trim() || "Comunidad local",
          status: "pendiente",
          role: null,
          createdAt: new Date().toISOString(),
        };

        set({ users: [user, ...get().users] });
        return { ok: true };
      },
      login: (email, password) => {
        const user = get().users.find(
          (item) => item.email === normalizeEmail(email) && item.password === password,
        );

        if (!user) {
          return { ok: false, reason: "invalid" };
        }

        if (user.status !== "activo" || user.role === null) {
          return { ok: false, reason: "pending" };
        }

        const normalizedRole = normalizeLegacyRole(user.role) ?? user.role;

        set({
          session: {
            id: user.id,
            nombre: user.nombre,
            email: user.email,
            role: normalizedRole,
            ambienteAutorizado: normalizedRole === "administrador",
          },
        });

        return { ok: true, role: normalizedRole };
      },
      logout: () => set({ session: null }),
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
        // Migrar roles legacy ("admin", "lider", "investigador") al esquema canónico
        state.users = state.users.map((u) => ({
          ...u,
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
