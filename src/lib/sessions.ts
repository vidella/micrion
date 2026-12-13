import { useSyncExternalStore } from "react";

/** Recent analysis sessions: real summaries of analyses run in this browser, kept in localStorage (never uploaded). */
export type SessionHit = { organism: string; evidence: string; uniqueReads: number; ambiguousReads: number };

export type SessionRecord = {
  id: string;
  at: string;
  fileName: string;
  kind: "observed" | "simulated";
  format: string;
  records: number;
  totalBases: number;
  screened: number;
  matchedPercent: number;
  referencesUsed: number;
  hits: SessionHit[];
};

const KEY = "micrion-sessions-v1";
const MAX = 10;
const listeners = new Set<() => void>();
let cache: SessionRecord[] | null = null;

function load(): SessionRecord[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as SessionRecord[]) : [];
    cache = Array.isArray(parsed) ? parsed.slice(0, MAX) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function commit(next: SessionRecord[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: sessions then live only until reload */
  }
  listeners.forEach((listener) => listener());
}

export function addSession(record: Omit<SessionRecord, "id" | "at">) {
  commit([{ ...record, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString() }, ...load()].slice(0, MAX));
}

export function clearSessions() {
  commit([]);
}

export function useSessions() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load,
    load,
  );
}
