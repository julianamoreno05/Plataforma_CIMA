import { EstadoSistema } from "@/components/layout/EstadoSistema";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      <EstadoSistema />
    </div>
  );
}
