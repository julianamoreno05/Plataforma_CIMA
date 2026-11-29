"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { findMunicipio } from "@/data/territorios";
import { useSpeechInput, useSpeechOutput } from "@/hooks/use-speech";
import { getAuditDb } from "@/lib/audit-db";
import { loadHistorialLocal, saveHistorial } from "@/lib/historial-db";
import { getNotesDb } from "@/lib/notes-db";
import { historialSimulado } from "@/mocks/chat";
import { consultarAsistenteTerritorial } from "@/services/ragService";
import { useAssistantPanel } from "@/store/assistant-panel";
import { useAuthStore } from "@/store/auth-store";
import { useTerritoryStore } from "@/store/territory-store";
import type { HistorialChat, IncertidumbreChat, MensajeChat } from "@/types";
import type { MunicipioId } from "@/types/map";

const QUICK_PROMPTS: Record<MunicipioId, string[]> = {
  samana: [
    "¿Qué alerta hay en la vía a Florencia?",
    "¿Cuál es el estado de cobertura vegetal en Samaná?",
    "¿Qué rutas de semillas hay en Berlín?",
  ],
  norcasia: [
    "¿Qué alerta hay en Norcasia sobre el río La Miel?",
    "¿Cómo está la biodiversidad en Norcasia?",
  ],
  victoria: [
    "¿Qué cambios de cobertura reportan en Victoria?",
    "¿Qué es CacaoSmart?",
  ],
  ladorada: [
    "¿Qué alertas climáticas hay en La Dorada?",
    "¿Cómo ayuda GanaderíaRegenerativa IA?",
  ],
};

const uncertaintyClass: Record<IncertidumbreChat, string> = {
  Baja: "bg-teal-soft text-teal-dark",
  Media: "bg-amber-100 text-amber-900",
  Alta: "bg-red-50 text-red-800",
};

export function ChatAssistant() {
  const open = useAssistantPanel((state) => state.open);
  const closePanel = useAssistantPanel((state) => state.closePanel);
  const municipio = useTerritoryStore((state) => state.municipio);
  const session = useAuthStore((state) => state.session);
  const territorio = findMunicipio(municipio);

  const [modoTecnico, setModoTecnico] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeChat[]>(historialSimulado.mensajes);
  const [guardadoLocal, setGuardadoLocal] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [contactoAbierto, setContactoAbierto] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const hydrated = useRef(false);

  const {
    listening,
    supported: micSupported,
    error: micError,
    toggleListening,
  } = useSpeechInput(setDraft);
  const { speakingId, supported: speakerSupported, speak: speakText } = useSpeechOutput();

  useEffect(() => {
    let active = true;
    loadHistorialLocal()
      .then((historial) => {
        if (!active) return;
        hydrated.current = true;
        setMensajes(historial.mensajes);
        setGuardadoLocal(true);
      })
      .catch(() => {
        if (!active) return;
        hydrated.current = true;
        setGuardadoLocal(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const historial: HistorialChat = { id: historialSimulado.id, mensajes };
    void saveHistorial(historial)
      .then(() => setGuardadoLocal(true))
      .catch(() => setGuardadoLocal(false));
  }, [mensajes]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [mensajes, pending, open]);

  useEffect(() => {
    if (!contactoAbierto) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setContactoAbierto(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [contactoAbierto]);

  function textoVisible(mensaje: MensajeChat): string {
    if (mensaje.rol === "user") return mensaje.textoCotidiano;
    return modoTecnico ? mensaje.textoTecnico : mensaje.textoCotidiano;
  }

  async function enviar(texto: string) {
    const trimmed = texto.trim();
    if (!trimmed || pending) return;

    const estado = navigator.onLine ? "synced" : "pending";
    const pregunta: MensajeChat = {
      id: crypto.randomUUID(),
      rol: "user",
      textoTecnico: trimmed,
      textoCotidiano: trimmed,
      fuentes: [],
      incertidumbre: "Baja",
      estadoSincronizacion: estado,
    };

    setDraft("");
    setPending(true);
    setMensajes((current) => [...current, pregunta]);

    try {
      const result = await consultarAsistenteTerritorial(
        trimmed,
        municipio,
        session?.role ?? null,
      );

      const respuesta: MensajeChat = {
        id: crypto.randomUUID(),
        rol: "assistant",
        textoTecnico: result.textoTecnico,
        textoCotidiano: result.textoCotidiano,
        fuentes: result.fuentes,
        incertidumbre: result.incertidumbre,
        estadoSincronizacion: estado,
      };
      setMensajes((current) => [...current, respuesta]);

      // Registrar en auditoría local (especialmente abstenciones para Admin)
      void getAuditDb()
        .entries.add({
          pregunta: trimmed,
          municipio,
          abstencion: result.abstencion,
          incertidumbre: result.incertidumbre,
          fuentes: result.fuentes,
          createdAt: new Date().toISOString(),
        })
        .catch(() => undefined);
    } finally {
      setPending(false);
    }
  }

  async function guardarComoNota(mensaje: MensajeChat) {
    try {
      await getNotesDb().notes.add({
        clientId: crypto.randomUUID(),
        municipio,
        titulo: `Respuesta del asistente (${territorio.nombre})`,
        contenido: textoVisible(mensaje),
        categoria: "respuesta",
        visibilidad: "privada",
        consentimiento: true,
        autor: session?.nombre ?? "Visitante local",
        fuente: mensaje.fuentes.join(" · ") || "Asistente CIMA",
        syncStatus: navigator.onLine ? "synced" : "pending",
        createdAt: new Date().toISOString(),
      });
      setSavedNoticeId(mensaje.id);
      window.setTimeout(() => setSavedNoticeId(null), 2500);
    } catch {
      // ignore storage error
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void enviar(draft);
  }

  return (
    <aside
      inert={!open}
      aria-hidden={!open}
      id="asistente-c1"
      aria-label="Asistente conversacional"
      className={`fixed top-16 right-0 z-40 flex h-[calc(100vh-4rem)] w-full max-w-[400px] flex-col border-l border-line bg-surface shadow-xl transition-transform duration-300 ${
        open ? "translate-x-0" : "pointer-events-none translate-x-full"
      }`}
    >
      <header className="border-b border-line px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal">
              C1 · C3 · {territorio.nombre}
            </p>
            <h2 className="text-lg font-semibold">Asistente territorial</h2>
          </div>
          <button
            type="button"
            onClick={closePanel}
            aria-label="Cerrar asistente"
            className="flex h-9 w-9 items-center justify-center rounded-md text-lg leading-none text-muted hover:bg-background hover:text-foreground"
          >
            ×
          </button>
        </div>

        <p className="mt-2.5 text-xs font-semibold text-muted" id="modo-lenguaje">
          Modo de explicación
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={modoTecnico}
          aria-labelledby="modo-lenguaje"
          onClick={() => setModoTecnico((value) => !value)}
          className="mt-1.5 grid h-11 w-full grid-cols-2 rounded-full bg-background p-1 text-xs font-semibold"
        >
          <span
            className={`flex items-center justify-center rounded-full ${
              modoTecnico ? "text-muted" : "bg-teal text-white"
            }`}
          >
            Lenguaje Cotidiano
          </span>
          <span
            className={`flex items-center justify-center rounded-full ${
              modoTecnico ? "bg-teal text-white" : "text-muted"
            }`}
          >
            Lenguaje Técnico
          </span>
        </button>

        <div className="mt-2 flex items-center justify-between text-xs">
          {guardadoLocal ? (
            <span className="font-semibold text-teal">Historial guardado offline</span>
          ) : (
            <span className="text-muted">Historial local</span>
          )}
          <Link href="/glosario" className="font-semibold text-teal hover:underline">
            Abrir glosario
          </Link>
        </div>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {mensajes.map((mensaje) => (
          <article
            key={mensaje.id}
            className={`rounded-lg px-3 py-3 text-sm leading-6 ${
              mensaje.rol === "user"
                ? "ml-6 bg-teal-soft"
                : "mr-2 border border-line bg-background"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="whitespace-pre-line">{textoVisible(mensaje)}</p>
              <button
                type="button"
                onClick={() => speakText(mensaje.id, textoVisible(mensaje))}
                disabled={!speakerSupported}
                aria-pressed={speakingId === mensaje.id}
                aria-label={speakingId === mensaje.id ? "Detener lectura" : "Leer mensaje"}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line ${
                  speakingId === mensaje.id
                    ? "bg-teal text-white"
                    : "bg-surface text-foreground hover:bg-background"
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <SpeakerIcon />
              </button>
            </div>

            {mensaje.rol === "assistant" ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    uncertaintyClass[mensaje.incertidumbre]
                  }`}
                >
                  Incertidumbre {mensaje.incertidumbre}
                </span>
                <button
                  type="button"
                  onClick={() => void guardarComoNota(mensaje)}
                  className="rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-teal hover:bg-teal-soft"
                >
                  {savedNoticeId === mensaje.id ? "Guardada en Mis notas ✓" : "Guardar nota"}
                </button>
              </div>
            ) : null}

            {mensaje.rol === "assistant" && mensaje.fuentes.length > 0 ? (
              <ul className="mt-2 list-disc pl-4 text-xs text-muted">
                {mensaje.fuentes.map((fuente) => (
                  <li key={fuente}>{fuente}</li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}

        {pending ? (
          <p className="text-xs font-medium text-muted">Consultando corpus de {territorio.nombre}…</p>
        ) : null}
      </div>

      {/* Sugerencias rápidas */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-line bg-background px-4 py-2">
        {QUICK_PROMPTS[municipio].map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => void enviar(prompt)}
            className="shrink-0 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-foreground hover:border-teal hover:text-teal"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="relative space-y-2.5 border-t border-line px-4 py-3">
        <label htmlFor="chat-c1-draft" className="sr-only">
          Mensaje
        </label>
        <textarea
          id="chat-c1-draft"
          value={draft}
          rows={2}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void enviar(draft);
            }
          }}
          placeholder={`Pregunta sobre ${territorio.nombre}…`}
          className="w-full resize-none rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleListening}
            disabled={!micSupported}
            aria-pressed={listening}
            title={micSupported ? "Dictar en español" : "Dictado no disponible en este navegador"}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-md border border-line ${
              listening ? "bg-teal text-white" : "bg-surface text-foreground hover:bg-background"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <span className="sr-only">{listening ? "Detener dictado" : "Activar micrófono"}</span>
            <MicIcon />
          </button>
          <Button type="submit" className="flex-1" disabled={pending || draft.trim().length === 0}>
            Enviar
          </Button>
        </div>
        {listening ? <p className="text-xs text-teal">Escuchando en español…</p> : null}
        {micError ? <p className="text-xs text-red-700">{micError}</p> : null}
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => setContactoAbierto(true)}
        >
          Contactar a un experto
        </Button>

        {contactoAbierto ? (
          <div
            className="absolute inset-x-4 bottom-4 z-10 rounded-lg border border-line bg-surface p-4 shadow-lg"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contacto-experto-titulo"
          >
            <h3 id="contacto-experto-titulo" className="text-base font-semibold">
              Contactar a un experto
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Tu consulta será escalada al equipo territorial de {territorio.nombre} ({territorio.organizaciones.join(", ")}).
            </p>
            <Button className="mt-4 w-full" onClick={() => setContactoAbierto(false)}>
              Entendido
            </Button>
          </div>
        ) : null}
      </form>
    </aside>
  );
}

function MicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M6 11a6 6 0 0 0 12 0M12 17v4" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 10h3l5-4v12l-5-4H4v-4Z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 9a4 4 0 0 1 0 6M18.5 7a7 7 0 0 1 0 10" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
