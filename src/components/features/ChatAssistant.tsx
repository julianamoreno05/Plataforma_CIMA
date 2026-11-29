"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { findMunicipio } from "@/data/municipios";
import { useSpeechInput, useSpeechOutput } from "@/hooks/use-speech";
import { getAuditDb } from "@/lib/audit-db";
import { loadHistorialLocal, saveHistorial } from "@/lib/historial-db";
import { getNotesDb } from "@/lib/notes-db";
import { historialSimulado } from "@/mocks/chat";
import { consultarAsistente } from "@/services/ragService";
import { useAssistantPanel } from "@/store/assistant-panel";
import { useAuthStore } from "@/store/auth-store";
import { useTerritorioStore } from "@/store/territorio-store";
import type { HistorialChat, MensajeChat } from "@/types";
import type { ConfianzaNivel, RespuestaAnexoB } from "@/types/chat";
import type { MunicipioId } from "@/types/map";

const QUICK_PROMPTS: Record<MunicipioId, string[]> = {
  samana: [
    "¿Qué dice la propuesta sobre el PNN Selva de Florencia?",
    "¿Qué resolución tienen Sentinel-2 y Planet NICFI?",
    "¿Qué metadatos tiene la capa de cobertura?",
  ],
  norcasia: [
    "¿Qué presión ambiental se reporta en Norcasia?",
    "¿Qué resolución tiene CHIRPS y GPM IMERG?",
  ],
  victoria: [
    "¿Qué dinámica de uso del suelo hay en Victoria?",
    "¿Cuántos registros tiene el inventario biológico?",
  ],
  "la-dorada": [
    "¿Qué datos hay de temperatura y suelos en La Dorada?",
    "¿Cuántas aves y especies hay en el inventario biológico?",
  ],
};

const confidenceClass: Record<ConfianzaNivel, string> = {
  Alta: "bg-teal-soft text-teal-dark",
  Media: "bg-amber-100 text-amber-950",
  Baja: "bg-red-50 text-red-900",
};

function formatAnexoBForSpeech(anexo: RespuestaAnexoB, modoTecnico: boolean): string {
  const parts = [anexo.resumen];
  if (modoTecnico) {
    parts.push(`Territorio y periodo: ${anexo.territorioYPeriodo}.`);
    parts.push(`Interpretación: ${anexo.interpretacion}`);
    parts.push(`Limitaciones: ${anexo.incertidumbreYLimitaciones}`);
  } else {
    parts.push(anexo.interpretacion);
  }
  parts.push(`Acción sugerida: ${anexo.accionSugerida}`);
  return parts.join(" ");
}

export function ChatAssistant() {
  const open = useAssistantPanel((state) => state.open);
  const closePanel = useAssistantPanel((state) => state.closePanel);
  const municipio = useTerritorioStore((state) => state.municipio);
  const periodo = useTerritorioStore((state) => state.periodo);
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
    if (mensaje.anexoB) {
      return formatAnexoBForSpeech(mensaje.anexoB, modoTecnico);
    }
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
      const result = await consultarAsistente(trimmed, {
        municipioId: municipio,
        rol: session?.role ?? "visitante",
        periodo,
      });

      const fuentesTexto = result.evidencia.map(
        (e) => `[${e.id}] ${e.fuente} (${e.fecha}, v${e.version})`,
      );

      const respuesta: MensajeChat = {
        id: crypto.randomUUID(),
        rol: "assistant",
        textoTecnico: formatAnexoBForSpeech(result, true),
        textoCotidiano: formatAnexoBForSpeech(result, false),
        fuentes: fuentesTexto,
        incertidumbre: result.incertidumbre,
        confianza: result.confianza,
        anexoB: result,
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
          fuentes: fuentesTexto,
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
      className={`fixed top-16 right-0 z-40 flex h-[calc(100vh-4rem)] w-full max-w-[420px] flex-col border-l border-line bg-surface shadow-xl transition-transform duration-300 ${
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
            className="flex h-11 w-11 items-center justify-center rounded-md text-lg leading-none text-muted hover:bg-background hover:text-foreground"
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
            Detalle Técnico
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
        {mensajes.map((mensaje) => {
          const anexo = mensaje.anexoB;
          const confianza: ConfianzaNivel =
            mensaje.confianza ??
            (mensaje.incertidumbre === "Baja"
              ? "Alta"
              : mensaje.incertidumbre === "Media"
                ? "Media"
                : "Baja");

          return (
            <article
              key={mensaje.id}
              className={`rounded-lg px-3 py-3 text-sm leading-6 ${
                mensaje.rol === "user"
                  ? "ml-6 bg-teal-soft"
                  : "mr-1 border border-line bg-background"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                {anexo ? (
                  <div className="min-w-0 flex-1 space-y-2.5">
                    {/* Badges de estado */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${confidenceClass[anexo.confianza]}`}
                      >
                        Confianza {anexo.confianza}
                      </span>
                      {anexo.abstencion ? (
                        <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                          Abstención
                        </span>
                      ) : null}
                      {anexo.coberturaMinima ? (
                        <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                          Cobertura mínima
                        </span>
                      ) : null}
                    </div>

                    {/* Resumen */}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-teal">
                        Resumen
                      </p>
                      <p className="mt-0.5 text-sm leading-5 text-foreground">{anexo.resumen}</p>
                    </div>

                    {/* Territorio y periodo */}
                    <p className="text-xs text-muted">
                      <span className="font-semibold text-foreground">Territorio y periodo: </span>
                      {anexo.territorioYPeriodo}
                    </p>

                    {/* Evidencia */}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                        Evidencia ({anexo.evidencia.length})
                      </p>
                      {anexo.evidencia.length > 0 ? (
                        <ul className="mt-1 space-y-1 text-xs text-muted">
                          {anexo.evidencia.map((item) => (
                            <li
                              key={item.id}
                              className="rounded-md border border-line bg-white px-2.5 py-1.5"
                            >
                              <span className="font-mono text-[11px] font-semibold text-teal">
                                [{item.id}]
                              </span>{" "}
                              <span className="font-semibold text-foreground">{item.titulo}</span>
                              <span className="block text-[11px] text-muted">
                                {item.fuente} · {item.fecha} · v{item.version} · {item.nivel}
                                {item.demo ? " · Datos de demostración" : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-0.5 text-xs text-muted">
                          Sin fuentes verificadas sobre el umbral mínimo.
                        </p>
                      )}
                    </div>

                    {/* Interpretación */}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                        Interpretación
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-foreground">
                        {anexo.interpretacion}
                      </p>
                    </div>

                    {/* Incertidumbre y limitaciones */}
                    <div className="rounded-md bg-amber-50/80 px-2.5 py-2 text-xs leading-5 text-amber-950">
                      <p className="text-[11px] font-bold uppercase tracking-wide">
                        Incertidumbre y limitaciones
                      </p>
                      <p className="mt-0.5">{anexo.incertidumbreYLimitaciones}</p>
                    </div>

                    {/* Acción sugerida */}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                        Acción sugerida
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-foreground">
                        {anexo.accionSugerida}
                      </p>
                    </div>

                    {/* Protección */}
                    {modoTecnico || anexo.abstencion ? (
                      <p className="border-t border-line pt-2 text-[11px] leading-4 text-muted">
                        <span className="font-semibold text-foreground">Protección: </span>
                        {anexo.proteccion}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="whitespace-pre-line">{textoVisible(mensaje)}</p>
                )}

                <button
                  type="button"
                  onClick={() => speakText(mensaje.id, textoVisible(mensaje))}
                  disabled={!speakerSupported}
                  aria-pressed={speakingId === mensaje.id}
                  aria-label={speakingId === mensaje.id ? "Detener lectura" : "Leer mensaje"}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line ${
                    speakingId === mensaje.id
                      ? "bg-teal text-white"
                      : "bg-surface text-foreground hover:bg-background"
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <SpeakerIcon />
                </button>
              </div>

              {mensaje.rol === "assistant" ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                  {!anexo ? (
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${confidenceClass[confianza]}`}
                    >
                      Confianza {confianza}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted">{anexo.proteccion}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => void guardarComoNota(mensaje)}
                    className="min-h-[36px] rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-teal hover:bg-teal-soft"
                  >
                    {savedNoticeId === mensaje.id ? "Guardada en Mis notas ✓" : "Guardar nota"}
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}

        {pending ? (
          <p className="text-xs font-medium text-muted">
            Consultando corpus verificado de {territorio.nombre}…
          </p>
        ) : null}
      </div>

      {/* Sugerencias rápidas */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-line bg-background px-4 py-2">
        {QUICK_PROMPTS[municipio].map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => void enviar(prompt)}
            className="min-h-[36px] shrink-0 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-foreground hover:border-teal hover:text-teal"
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
