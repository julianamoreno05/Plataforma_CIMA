"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { GlossaryText } from "@/components/glossary/GlossaryText";
import { Button } from "@/components/ui/Button";
import { findMunicipio } from "@/data/municipios";
import { useSpeechInput, useSpeechOutput } from "@/hooks/use-speech";
import { getAuditDb } from "@/lib/audit-db";
import { loadHistorialLocal, saveHistorial } from "@/lib/historial-db";
import {
  crearRegistroConsulta,
  registrarConsultaObservabilidad,
} from "@/lib/observabilidad";
import { saveRespuestaParaDespues, syncOutbox } from "@/lib/sync-engine";
import { traducirRespuestaAnexoB } from "@/lib/traductor";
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
  const [modosPorMensaje, setModosPorMensaje] = useState<Record<string, "cotidiano" | "tecnico">>({});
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

  function esModoTecnico(mensajeId: string): boolean {
    const override = modosPorMensaje[mensajeId];
    if (override) {
      return override === "tecnico";
    }
    return modoTecnico;
  }

  function textoVisible(mensaje: MensajeChat): string {
    if (mensaje.rol === "user") return mensaje.textoCotidiano;
    const tecnico = esModoTecnico(mensaje.id);
    if (mensaje.anexoB) {
      if (tecnico) {
        return formatAnexoBForSpeech(mensaje.anexoB, true);
      }
      return traducirRespuestaAnexoB(mensaje.anexoB).textoCompleto;
    }
    return tecnico ? mensaje.textoTecnico : mensaje.textoCotidiano;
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
      const ambienteAutorizado =
        session?.role === "administrador" && Boolean(session.ambienteAutorizado ?? true);
      const effectiveRol = session?.role ?? "visitante";

      const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
      const result = await consultarAsistente(trimmed, {
        municipioId: municipio,
        rol: effectiveRol,
        ambienteAutorizado,
        periodo,
      });
      const elapsedMs =
        (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;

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
      // Registrar observabilidad en Dexie v3 (saneado, sin contenido restringido y tolerante a fallos)
      const consultaRecord = crearRegistroConsulta({
        pregunta: trimmed,
        municipioId: municipio,
        rol: effectiveRol,
        respuesta: result,
        tiempoMs: elapsedMs,
      });
      await registrarConsultaObservabilidad(consultaRecord);

      setMensajes((current) => [...current, respuesta]);

      // Registrar en auditoría local (especialmente abstenciones para Admin)
      void getAuditDb()
        .entries.add({
          pregunta: consultaRecord.pregunta,
          municipio,
          abstencion: result.abstencion,
          incertidumbre: result.incertidumbre,
          fuentes: result.evidencia
            .filter((e) => e.nivel !== "restringido")
            .map((e) => `[${e.id}] ${e.fuente} (${e.fecha}, v${e.version})`),
          createdAt: consultaRecord.fecha,
        })
        .catch(() => undefined);
    } finally {
      setPending(false);
    }
  }

  async function guardarParaDespues(mensaje: MensajeChat) {
    try {
      const claseDato = mensaje.anexoB?.evidencia.some((e) => e.nivel === "restringido")
        ? "restringido"
        : mensaje.anexoB?.evidencia.some((e) => e.nivel === "comunitario")
          ? "comunitario"
          : "abierto";

      const actor = {
        usuarioId: session?.id ?? "visitante",
        usuarioNombre: session?.nombre ?? "Visitante local",
      };

      await saveRespuestaParaDespues({
        municipio,
        titulo: `Respuesta del asistente (${territorio.nombre})`,
        contenido: textoVisible(mensaje),
        fuente: mensaje.fuentes.join(" · ") || "Asistente CIMA",
        claseDato,
        actor,
      });

      if (navigator.onLine) {
        void syncOutbox({ actor });
      }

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
          const tecnicoActivo = esModoTecnico(mensaje.id);
          const traduccion = anexo && !tecnicoActivo ? traducirRespuestaAnexoB(anexo) : null;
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
              {/* Interruptor individual Técnico / Cotidiano en cada respuesta del asistente */}
              {mensaje.rol === "assistant" ? (
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                  <div
                    role="group"
                    aria-label="Nivel de lenguaje de esta respuesta"
                    className="inline-flex rounded-full border border-line bg-white p-0.5 text-[11px] font-bold"
                  >
                    <button
                      type="button"
                      aria-pressed={!tecnicoActivo}
                      onClick={() =>
                        setModosPorMensaje((prev) => ({ ...prev, [mensaje.id]: "cotidiano" }))
                      }
                      className={`min-h-[32px] rounded-full px-2.5 ${
                        !tecnicoActivo ? "bg-teal text-white" : "text-muted hover:text-foreground"
                      }`}
                    >
                      Cotidiano
                    </button>
                    <button
                      type="button"
                      aria-pressed={tecnicoActivo}
                      onClick={() =>
                        setModosPorMensaje((prev) => ({ ...prev, [mensaje.id]: "tecnico" }))
                      }
                      className={`min-h-[32px] rounded-full px-2.5 ${
                        tecnicoActivo ? "bg-teal text-white" : "text-muted hover:text-foreground"
                      }`}
                    >
                      Técnico
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${confidenceClass[anexo?.confianza ?? confianza]}`}
                    >
                      Confianza {anexo?.confianza ?? confianza}
                    </span>
                    {anexo?.abstencion ? (
                      <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                        Abstención
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex items-start justify-between gap-2">
                {anexo && traduccion ? (
                  <div className="min-w-0 flex-1 space-y-2.5">
                    {anexo.coberturaMinima ? (
                      <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                        Datos de demostración: cobertura mínima
                      </span>
                    ) : null}

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-teal">
                        Explicación cotidiana (toca o pasa sobre términos subrayados)
                      </p>
                      <p className="mt-1 text-sm leading-6 text-foreground">
                        <GlossaryText text={traduccion.textoPrincipal} />
                      </p>
                    </div>

                    <div className="rounded-md border border-line bg-white px-2.5 py-2 text-xs leading-5 text-muted">
                      <p>
                        <strong className="text-foreground">Periodo:</strong>{" "}
                        {traduccion.detallesTecnicosPreservados.periodo} ·{" "}
                        <strong className="text-foreground">Unidad:</strong>{" "}
                        {traduccion.detallesTecnicosPreservados.unidad}
                      </p>
                      <p className="mt-0.5">
                        <strong className="text-foreground">Escala:</strong>{" "}
                        <GlossaryText text={traduccion.detallesTecnicosPreservados.escala} /> ·{" "}
                        <strong className="text-foreground">Incertidumbre:</strong>{" "}
                        <GlossaryText text={traduccion.detallesTecnicosPreservados.incertidumbre} />
                      </p>
                    </div>

                    {anexo.evidencia.length > 0 ? (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                          Fuentes verificadas ({anexo.evidencia.length})
                        </p>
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
                                {item.fuente} · {item.fecha}
                                {item.demo ? " · Datos de demostración" : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div className="rounded-md bg-amber-50/80 px-2.5 py-2 text-xs leading-5 text-amber-950">
                      <p>
                        <strong>Limitaciones: </strong>
                        <GlossaryText text={traduccion.detallesTecnicosPreservados.limitaciones} />
                      </p>
                      <p className="mt-1 font-semibold">
                        <GlossaryText text={traduccion.noUsarPara} />
                      </p>
                    </div>

                    <p className="text-xs leading-5 text-foreground">
                      <strong>Orientación sugerida (no es una orden): </strong>
                      <GlossaryText text={traduccion.recomendacion} />
                    </p>
                  </div>
                ) : anexo ? (
                  <div className="min-w-0 flex-1 space-y-2.5">
                    {anexo.coberturaMinima ? (
                      <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                        Datos de demostración: cobertura mínima
                      </span>
                    ) : null}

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
                  </div>
                ) : (
                  <p className="whitespace-pre-line">
                    {mensaje.rol === "assistant" && !tecnicoActivo ? (
                      <GlossaryText text={textoVisible(mensaje)} />
                    ) : (
                      textoVisible(mensaje)
                    )}
                  </p>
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
                  <span className="text-[11px] text-muted">
                    {anexo ? anexo.proteccion : "Corpus verificado CIMA"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void guardarParaDespues(mensaje)}
                    className="min-h-[36px] rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-teal hover:bg-teal-soft"
                  >
                    {savedNoticeId === mensaje.id
                      ? "Guardada para después ✓"
                      : "Guardar para después"}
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
