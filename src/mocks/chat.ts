import type { HistorialChat } from "@/types";

export const historialSimulado: HistorialChat = {
  id: "historial-cima-v2",
  mensajes: [
    {
      id: "msg-bienvenida-asistente",
      rol: "assistant",
      textoTecnico:
        "Asistente territorial listo. Todas las respuestas se sustentan únicamente en fragmentos verificados del corpus CIMA y citan sus fuentes.",
      textoCotidiano:
        "Hola. Puedo responder preguntas sobre el municipio seleccionado usando únicamente las fuentes verificadas del corpus CIMA. Si no hay soporte suficiente, te lo indicaré sin inventar datos.",
      fuentes: [],
      incertidumbre: "Baja",
      confianza: "Alta",
      estadoSincronizacion: "synced",
    },
  ],
};
