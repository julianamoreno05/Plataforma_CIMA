"use client";

import { useEffect } from "react";
import { recordLastConnectionNow } from "@/hooks/use-online-status";

export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      return;
    }
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then(() => {
        if (navigator.onLine) {
          recordLastConnectionNow();
        }
      })
      .catch(() => undefined);
  }, []);

  return null;
}
