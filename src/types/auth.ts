export const ROLE_OPTIONS = [
  { value: "lider_productor", label: "Líder / Productor" },
  { value: "organizacion", label: "Organización" },
  { value: "administrador", label: "Administrador" },
] as const;

export type Role = (typeof ROLE_OPTIONS)[number]["value"];

export type RolUsuario = Role | "visitante";

export type AccountStatus = "pendiente" | "activo";

export interface PlatformUser {
  id: string;
  nombre: string;
  email: string;
  password: string;
  municipio?: string;
  organizacion?: string;
  status: AccountStatus;
  role: Role | null;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  nombre: string;
  email: string;
  role: Role;
  organizacion?: string;
  ambienteAutorizado?: boolean;
}

export function normalizeLegacyRole(raw: string | null | undefined): Role | null {
  if (!raw) return null;
  if (raw === "admin" || raw === "administrador") return "administrador";
  if (raw === "lider" || raw === "lider_productor") return "lider_productor";
  if (raw === "investigador" || raw === "organizacion") return "organizacion";
  return null;
}

export function roleLabel(role: RolUsuario | null | undefined): string {
  if (!role || role === "visitante") {
    return "Visitante (sin sesión)";
  }
  const match = ROLE_OPTIONS.find((option) => option.value === role);
  return match ? match.label : role;
}
