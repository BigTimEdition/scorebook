import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { db } from '../db/db';
import type { Game } from '../db/types';

/** Auto-save delay after the last edit (SPEC.md §2). */
const SAVE_DELAY_MS = 300;

// ---- Unsaved-change journal ----
// IndexedDB writes are asynchronous, so one started while the page is being
// torn down (app killed, tab reloaded) can be aborted. Every change is
// therefore also written synchronously to localStorage, and cleared once
// IndexedDB has it. On the next load a newer journal copy wins.

const JOURNAL_PREFIX = 'scorebook:unsaved-game:';

function journalWrite(game: Game) {
  try {
    localStorage.setItem(JOURNAL_PREFIX + game.id, JSON.stringify(game));
  } catch {
    // Storage full or blocked: IndexedDB still gets the change.
  }
}

function journalRead(id: string): Game | null {
  try {
    const raw = localStorage.getItem(JOURNAL_PREFIX + id);
    return raw ? (JSON.parse(raw) as Game) : null;
  } catch {
    return null;
  }
}

/** Remove the journal copy if IndexedDB now has this version or newer. */
function journalClear(id: string, savedUpdatedAt: number) {
  try {
    const journal = journalRead(id);
    if (!journal || journal.updatedAt <= savedUpdatedAt) {
      localStorage.removeItem(JOURNAL_PREFIX + id);
    }
  } catch {
    // ignore
  }
}

/**
 * Forget every journal copy. Used when a backup replaces all data, so an old
 * unsaved copy can't win over the restored game the next time it opens.
 */
export function discardUnsavedJournals() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(JOURNAL_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

/** Load a game, recovering any change that never reached IndexedDB. */
async function loadGame(id: string): Promise<Game | null> {
  const stored = await db.games.get(id);
  const journal = journalRead(id);
  if (!stored) {
    // Deleted elsewhere: don't resurrect it from the journal.
    if (journal) journalClear(id, Number.POSITIVE_INFINITY);
    return null;
  }
  if (journal && journal.updatedAt > stored.updatedAt) {
    await db.games.put(journal);
    journalClear(id, journal.updatedAt);
    return journal;
  }
  if (journal) journalClear(id, stored.updatedAt);
  return stored;
}

export interface UndoEntry {
  /** Toast text, e.g. "Round 3 · Bob: 45". */
  label: string;
  /** Turns the current game back into the state before the change. */
  revert: (game: Game) => Game;
}

export interface GameEditor {
  /** undefined while loading, null if the game doesn't exist. */
  game: Game | null | undefined;
  /** Always the latest game, for event handlers that run between renders. */
  gameRef: RefObject<Game | null | undefined>;
  /** Apply a change. It shows immediately and is saved within SAVE_DELAY_MS. */
  update: (change: (game: Game) => Game) => void;
  /** The change that the toast's Undo button would revert, if any. */
  undoEntry: UndoEntry | null;
  setUndo: (entry: UndoEntry | null) => void;
  undo: () => void;
  /** Write any pending change to IndexedDB now. */
  flush: () => void;
}

/**
 * Owns one game while a screen edits it.
 *
 * The screen's copy is the source of truth; edits render at once and are
 * written to IndexedDB after a short debounce. Pending writes are flushed
 * right away when the app is hidden or the screen unmounts, and every
 * change is journaled synchronously to localStorage until IndexedDB has
 * it, so closing the app mid-entry never loses a score.
 */
export function useGameEditor(gameId: string | undefined): GameEditor {
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const gameRef = useRef<Game | null | undefined>(undefined);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);
  // Kept in a ref as well so undo() never reverts twice (state updaters can
  // run twice in development, so the revert must not live inside one).
  const undoRef = useRef<UndoEntry | null>(null);

  const pending = useRef<Game | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const toSave = pending.current;
    if (!toSave) return;
    pending.current = null;
    db.games.put(toSave).then(
      () => journalClear(toSave.id, toSave.updatedAt),
      (error: unknown) => {
        // The journal copy stays, so the change is recovered on next load.
        console.error('Saving the game failed', error);
      },
    );
  }, []);

  const schedule = useCallback(
    (next: Game) => {
      journalWrite(next);
      pending.current = next;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush],
  );

  // Load (or reload when the id changes).
  useEffect(() => {
    let cancelled = false;
    gameRef.current = undefined;
    setGame(undefined);
    undoRef.current = null;
    setUndoEntry(null);
    if (!gameId) {
      gameRef.current = null;
      setGame(null);
      return;
    }
    loadGame(gameId).then(
      (loaded) => {
        if (cancelled) return;
        gameRef.current = loaded;
        setGame(loaded);
      },
      (error: unknown) => {
        console.error('Loading the game failed', error);
        if (!cancelled) {
          gameRef.current = null;
          setGame(null);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  // Save immediately when the app goes to the background or the screen closes.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  const update = useCallback(
    (change: (game: Game) => Game) => {
      const current = gameRef.current;
      if (!current) return;
      const changed = change(current);
      if (changed === current) return;
      const next = { ...changed, updatedAt: Date.now() };
      gameRef.current = next;
      setGame(next);
      schedule(next);
    },
    [schedule],
  );

  const setUndo = useCallback((entry: UndoEntry | null) => {
    undoRef.current = entry;
    setUndoEntry(entry);
  }, []);

  const undo = useCallback(() => {
    const entry = undoRef.current;
    if (!entry) return;
    setUndo(null);
    update(entry.revert);
  }, [setUndo, update]);

  return { game, gameRef, update, undoEntry, setUndo, undo, flush };
}
