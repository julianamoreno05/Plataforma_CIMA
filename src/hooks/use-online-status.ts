"use client";

import { useEffect, useState } from "react";

const LAST_CONNECTION_KEY = "cima:last-connection";
const LAST_CONNECTION_EVENT = "cima:last-connection-updated";

export function recordLastConnectionNow(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  const iso = new Date().toISOString();
  try {
    window.localStorage.setItem(LAST_CONNECTION_KEY, iso);
    window.dispatchEvent(new CustomEvent(LAST_CONNECTION_EVENT, { detail: iso }));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
  return iso;
}

function readStoredLastConnection(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(LAST_CONNECTION_KEY);
  } catch {
    return null;
  }
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    function update() {
      setOnline(navigator.onLine);
    }

    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return online;
}

export function useOnlineConnectionStatus(): {
  online: boolean;
  lastConnection: string | null;
} {
  const online = useOnlineStatus();
  const [lastConnection, setLastConnection] = useState<string | null>(null);

  useEffect(() => {
    const existing = readStoredLastConnection();
    if (navigator.onLine) {
      const updated = recordLastConnectionNow();
      setLastConnection(updated ?? existing);
    } else {
      setLastConnection(existing);
    }

    function handleOnline() {
      const updated = recordLastConnectionNow();
      if (updated) {
        setLastConnection(updated);
      }
    }

    function handleConnectionUpdated(event: Event) {
      const customEvent = event as CustomEvent<string>;
      if (typeof customEvent.detail === "string") {
        setLastConnection(customEvent.detail);
      }
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener(LAST_CONNECTION_EVENT, handleConnectionUpdated);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener(LAST_CONNECTION_EVENT, handleConnectionUpdated);
    };
  }, []);

  return { online, lastConnection };
}
