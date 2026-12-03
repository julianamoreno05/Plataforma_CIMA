"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { findMunicipio } from "@/data/municipios";
import { useOnlineStatus } from "@/hooks/use-online-status";
import type { NoteCategory, NoteVisibility } from "@/lib/notes-db";
import { saveNotaLocal, syncOutbox } from "@/lib/sync-engine";
import { useAuthStore } from "@/store/auth-store";
import type { MunicipioId } from "@/types/map";

interface MapNoteModalProps {
  municipio: MunicipioId;
  selectedPoint?: { lng: number; lat: number } | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function MapNoteModal({
  municipio,
  selectedPoint = null,
  onClose,
  onSaved,
}: MapNoteModalProps) {
  const online = useOnlineStatus();
  const session = useAuthStore((state) => state.session);
  const territorio = findMunicipio(municipio);

  const [titulo, setTitulo] = useState("");
  const [contenido, setContenido] = useState("");
  const [categoria, setCategoria] = useState<NoteCategory>("ambiental");
  const [visibilidad, setVisibilidad] = useState<NoteVisibility>(
    session ? "organizacion" : "publica",
  );
  const [consentimiento, setConsentimiento] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!titulo.trim() || !contenido.trim()) {
      setError("Escribe un título y una observación territorial.");
      return;
    }
    if (!consentimiento) {
      setError("Debes confirmar el consentimiento informado comunitario antes de guardar.");
      return;
    }

    setSaving(true);
    try {
      const actor = {
        usuarioId: session?.id ?? "visitante",
        usuarioNombre: session?.nombre ?? "Visitante local",
      };

      const coordenadasTexto = selectedPoint
        ? `${selectedPoint.lat.toFixed(5)}, ${selectedPoint.lng.toFixed(5)}`
        : `${territorio.centro[1].toFixed(5)}, ${territorio.centro[0].toFixed(5)}`;

      await saveNotaLocal({
        municipio,
        titulo: titulo.trim(),
        contenido: contenido.trim(),
        categoria: categoria === "respuesta" ? "ambiental" : categoria,
        visibilidad,
        coordenadas: coordenadasTexto,
        actor,
      });

      if (online) {
        const summary = await syncOutbox({ actor });
        onSaved(
          summary.synced > 0
            ? "Nota guardada localmente y sincronizada (v1)."
            : "Nota guardada localmente en cola de sincronización.",
        );
      } else {
        onSaved("Nota guardada sin conexión. Quedó en el outbox para sincronizar.");
      }
      onClose();
    } catch {
      setError("No se pudo guardar la nota en el almacenamiento local.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nota-modal-titulo"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[1.5px] text-teal">
              Anotación territorial · {territorio.nombre}
            </p>
            <h2 id="nota-modal-titulo" className="mt-1 text-xl font-bold">
              Registrar observación en mapa
            </h2>
            <p data-testid="nota-coordenadas" className="mt-1 text-xs font-medium text-muted">
              {selectedPoint
                ? `Punto seleccionado: ${selectedPoint.lat.toFixed(5)}, ${selectedPoint.lng.toFixed(5)}`
                : `Ubicación por defecto (centro): ${territorio.centro[1].toFixed(5)}, ${territorio.centro[0].toFixed(5)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario de nota"
            className="flex h-9 w-9 items-center justify-center rounded-md text-lg text-muted hover:bg-background"
          >
            ×
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="nota-titulo" className="block text-sm font-semibold">
              Título corto
            </label>
            <input
              id="nota-titulo"
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej. Nacimiento de agua en vereda El Porvenir"
              className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#7B8794] px-3 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="nota-categoria" className="block text-sm font-semibold">
                Categoría
              </label>
              <select
                id="nota-categoria"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as NoteCategory)}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#7B8794] bg-white px-3 text-sm outline-none focus:border-teal"
              >
                <option value="ambiental">Ambiental / Cobertura</option>
                <option value="productiva">Productiva / Cultivo</option>
                <option value="biocultural">Saber biocultural</option>
                <option value="alerta">Alerta en campo</option>
              </select>
            </div>
            <div>
              <label htmlFor="nota-visibilidad" className="block text-sm font-semibold">
                Visibilidad (Soberanía)
              </label>
              <select
                id="nota-visibilidad"
                value={visibilidad}
                onChange={(e) => setVisibilidad(e.target.value as NoteVisibility)}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#7B8794] bg-white px-3 text-sm outline-none focus:border-teal"
              >
                <option value="privada">Solo yo (Privada)</option>
                <option value="organizacion">Mi organización</option>
                <option value="publica">Abierta al territorio</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="nota-contenido" className="block text-sm font-semibold">
              Observación o evidencia
            </label>
            <textarea
              id="nota-contenido"
              rows={3}
              value={contenido}
              onChange={(e) => setContenido(e.target.value)}
              placeholder="Describe lo observado en campo, especie o cambio detectado…"
              className="mt-1 w-full rounded-[10px] border border-[#7B8794] p-3 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-line bg-background p-3 text-xs leading-5">
            <input
              type="checkbox"
              checked={consentimiento}
              onChange={(e) => setConsentimiento(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-teal"
            />
            <span>
              Confirmo que cuento con autorización comunitaria para registrar este dato y entiendo su nivel de visibilidad.
            </span>
          </label>

          {error ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Guardando…" : online ? "Guardar nota" : "Guardar sin conexión"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
