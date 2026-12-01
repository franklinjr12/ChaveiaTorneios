import { useEffect, useState, useSyncExternalStore } from 'react';
import { initialRoot, STATE_VERSION, viewOf, writeBack } from './logic/state';
import type { AppState, RootState } from './logic/types';

const KEY = 'chaveia-torneios-demo';
const CHANNEL = 'chaveia-torneios-sync';

type Listener = () => void;
const listeners = new Set<Listener>();

function load(): RootState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as RootState;
      if (s && s.version === STATE_VERSION) return s;
    }
  } catch {
    /* estado corrompido: recomeça */
  }
  return initialRoot();
}

let state: RootState = load();

export const sync = {
  mode: (typeof BroadcastChannel !== 'undefined' ? 'BroadcastChannel' : 'storage') as 'BroadcastChannel' | 'storage',
  lastSync: Date.now(),
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  pending: false, // alteração local ainda não persistida (ex.: storage cheio / offline)
};

const bc: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;

function emit() {
  listeners.forEach((l) => l());
}

function persist(): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function reloadFromStorage() {
  const next = load();
  if (next.rev !== state.rev) {
    state = next;
    sync.lastSync = Date.now();
    emit();
  }
}

if (bc) bc.onmessage = () => reloadFromStorage();
if (typeof window !== 'undefined') {
  // fallback para navegadores sem BroadcastChannel (e redundância)
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) reloadFromStorage();
  });
  const net = () => {
    sync.online = navigator.onLine;
    if (sync.online && sync.pending) {
      sync.pending = !persist();
      bc?.postMessage({ rev: state.rev });
    }
    emit();
  };
  window.addEventListener('online', net);
  window.addEventListener('offline', net);
}

export function getState() {
  return state;
}

/** Aplica uma mutação sobre uma cópia do estado raiz, persiste e avisa as outras abas. */
export function update(fn: (draft: RootState) => void) {
  const draft = structuredClone(state);
  fn(draft);
  draft.rev = state.rev + 1;
  state = draft;
  const ok = persist();
  sync.pending = !ok;
  sync.lastSync = Date.now();
  bc?.postMessage({ rev: state.rev });
  emit();
}

/** Aplica uma mutação sobre a visão de UM torneio (as ações de logic/state.ts). */
export function updateT(tid: string, fn: (draft: AppState) => void) {
  update((r) => {
    const v = viewOf(r, tid);
    fn(v);
    writeBack(r, v);
  });
}

export function resetAll(next: RootState) {
  state = { ...next, rev: state.rev + 1 };
  persist();
  bc?.postMessage({ rev: state.rev });
  emit();
}

export function subscribe(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useRootState(): RootState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/** Re-renderiza periodicamente (relógio da TV, relógio simulado em execução). */
export function useTick(ms = 1000) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

/** Preferências locais da aba (não sincronizadas). */
export function useLocalPref<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem('pref:' + key);
      return raw != null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  return [
    v,
    (nv: T) => {
      setV(nv);
      try {
        localStorage.setItem('pref:' + key, JSON.stringify(nv));
      } catch {
        /* ignora */
      }
    },
  ];
}
