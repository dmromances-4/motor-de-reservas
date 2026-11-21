/**
 * Historial deshacer/rehacer genérico e inmutable para el editor de plano.
 *
 * Los cambios "transitorios" (arrastrar, redimensionar, girar) actualizan el
 * estado en cada movimiento sin llenar el historial; al soltar se confirma
 * con `commit` y queda un único paso deshacible.
 */

export const HISTORY_LIMIT = 100;

export type History<T> = {
  past: T[];
  present: T;
  future: T[];
  /** Estado previo al cambio transitorio en curso (null si no hay). */
  pending: T | null;
};

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], pending: null };
}

export function applyChange<T>(
  history: History<T>,
  next: T,
  options: { transient?: boolean } = {},
): History<T> {
  if (next === history.present) return history;
  if (options.transient) {
    return {
      ...history,
      present: next,
      pending: history.pending ?? history.present,
    };
  }
  const base = history.pending ?? history.present;
  return {
    past: [...history.past, base].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
    pending: null,
  };
}

/** Cierra un cambio transitorio como un solo paso del historial. */
export function commit<T>(history: History<T>): History<T> {
  if (history.pending === null) return history;
  if (history.pending === history.present) {
    return { ...history, pending: null };
  }
  return {
    past: [...history.past, history.pending].slice(-HISTORY_LIMIT),
    present: history.present,
    future: [],
    pending: null,
  };
}

export function undo<T>(history: History<T>): History<T> {
  const settled = commit(history);
  if (settled.past.length === 0) return settled;
  const previous = settled.past[settled.past.length - 1];
  return {
    past: settled.past.slice(0, -1),
    present: previous,
    future: [settled.present, ...settled.future],
    pending: null,
  };
}

export function redo<T>(history: History<T>): History<T> {
  if (history.future.length === 0) return history;
  const [next, ...rest] = history.future;
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: rest,
    pending: null,
  };
}

export function canUndo<T>(history: History<T>): boolean {
  return history.past.length > 0 || (history.pending !== null && history.pending !== history.present);
}

export function canRedo<T>(history: History<T>): boolean {
  return history.future.length > 0;
}
