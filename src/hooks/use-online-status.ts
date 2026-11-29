"use client";

import { useEffect, useState } from "react";

const LAST_SYNC_KEY = "cima:last-sync";
const LAST_SYNC_EVENT = "cima:last-sync-updated";

export function recordLastSyncNow(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  const iso = new Date().toISOString();
  try {
    window.localStorage.setItem(LAST_SYNC_KEY, iso);
    window.dispatchEvent(new CustomEvent(LAST_SYNC_EVENT, { detail: iso }));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
  return iso;
}

function readStoredLastSync(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(LAST_SYNC_KEY);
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

export function useOnlineSyncStatus(): {
  online: boolean;
  lastSync: string | null;
} {
  const online = useOnlineStatus();
  const [lastSync, setLastSync] = useState<string | null>(null);

  useEffect(() => {
    const existing = readStoredLastSync();
    if (navigator.onLine) {
      const updated = recordLastSyncNow();
      setLastSync(updated ?? existing);
    } else {
      setLastSync(existing);
    }

    function handleOnline() {
      const updated = recordLastSyncNow();
      if (updated) {
        setLastSync(updated);
      }
    }

    function handleSyncUpdated(event: Event) {
      const customEvent = event as CustomEvent<string>;
      if (typeof customEvent.detail === "string") {
        setLastSync(customEvent.detail);
      }
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener(LAST_SYNC_EVENT, handleSyncUpdated);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener(LAST_SYNC_EVENT, handleSyncUpdated);
    };
  }, []);

  return { online, lastSync };
}
