"use client";

import { useEffect } from "react";
import { recordLastConnectionNow } from "@/hooks/use-online-status";
import { syncOutbox } from "@/lib/sync-engine";

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    // Al recuperar conexión, enviar automáticamente el outbox por lotes
    function handleOnline() {
      recordLastConnectionNow();
      void syncOutbox();
    }

    window.addEventListener("online", handleOnline);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then(() => {
          if (navigator.onLine) {
            recordLastConnectionNow();
          }
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return null;
}
