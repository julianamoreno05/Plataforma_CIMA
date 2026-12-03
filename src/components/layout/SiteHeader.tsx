"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MunicipioSelect } from "@/components/territory/MunicipioSelect";
import { useAuthHydrated } from "@/hooks/use-auth-hydrated";
import { useOnlineConnectionStatus } from "@/hooks/use-online-status";
import { purgeSensitiveLocalData } from "@/lib/sync-engine";
import { useAuthStore } from "@/store/auth-store";
import { roleLabel } from "@/types/auth";

function formatConnectionDate(iso: string | null): string {
  if (!iso) {
    return "Sin registro";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Sin registro";
  }
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const { online, lastConnection } = useOnlineConnectionStatus();
  const session = useAuthStore((state) => state.session);
  const logout = useAuthStore((state) => state.logout);

  async function handleLogout() {
    await purgeSensitiveLocalData(
      session
        ? { usuarioId: session.id, usuarioNombre: session.nombre }
        : { usuarioId: "visitante", usuarioNombre: "Visitante" },
    );
    await logout();
    router.push("/login");
  }

  return (
    <header className="border-b border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 md:px-6 xl:flex-nowrap">
        {/* Logo y estado de conexión */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 xl:flex-nowrap">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 no-underline">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-teal text-lg font-bold text-white"
              aria-hidden="true"
            >
              C
            </span>
            <span>
              <span className="block whitespace-nowrap text-[16px] font-bold leading-tight text-foreground">
                Plataforma CIMA
              </span>
              <span className="block whitespace-nowrap text-[12px] text-muted">Magdalena Caldense</span>
            </span>
          </Link>
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2"
          >
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${
                online
                  ? "bg-teal-soft text-teal-dark"
                  : "bg-amber-100 text-amber-950"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  online ? "bg-teal" : "bg-[#D97706]"
                }`}
                aria-hidden="true"
              />
              {online ? "En línea" : "Sin conexión"}
            </span>
            <span className="hidden whitespace-nowrap text-xs font-medium text-muted 2xl:inline">
              Última conexión: {formatConnectionDate(lastConnection)}
            </span>
          </div>
          <MunicipioSelect id="header-municipio-select" label="Municipio" compact />
        </div>

        {/* Nav */}
        <nav
          className="flex flex-wrap items-center gap-0.5 text-sm xl:flex-nowrap"
          aria-label="Principal"
        >
          <NavItem href="/" pathname={pathname}>Inicio</NavItem>
          <NavItem href="/mapa" pathname={pathname}>Mapa</NavItem>
          <NavItem href="/notas" pathname={pathname}>Mis notas</NavItem>
          <NavItem href="/glosario" pathname={pathname}>Glosario</NavItem>
          <NavItem href="/archivos" pathname={pathname}>Archivos</NavItem>
          <NavItem href="/acerca" pathname={pathname}>Acerca</NavItem>
          {hydrated && session?.role === "administrador" ? (
            <NavItem href="/admin" pathname={pathname}>Admin</NavItem>
          ) : null}
          {hydrated && !session ? (
            <>
              <NavItem href="/login" pathname={pathname}>Ingresar</NavItem>
              <NavItem href="/register" pathname={pathname}>Registro</NavItem>
            </>
          ) : null}
          {hydrated && session ? (
            <div className="ml-2 flex items-center gap-3 border-l border-line pl-4">
              <div className="text-right">
                <p className="max-w-40 truncate text-sm font-semibold">{session.nombre}</p>
                <p className="text-xs font-semibold text-teal">{roleLabel(session.role)}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[44px] items-center rounded-[10px] border border-line bg-white px-3 text-sm font-semibold text-foreground hover:bg-background"
              >
                Salir
              </button>
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}

function NavItem({
  href,
  pathname,
  children,
}: {
  href: string;
  pathname: string;
  children: string;
}) {
  const active = pathname === href;
  return (
    <Link
      href={href}
      className={`flex min-h-[44px] items-center whitespace-nowrap px-2.5 no-underline ${
        active
          ? "font-bold text-teal"
          : "font-semibold text-muted hover:text-teal"
      }`}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
