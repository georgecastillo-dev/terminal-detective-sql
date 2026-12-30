// Máquina de estados pura para Terminal Detective (sin DOM ni persistencia acoplada)

export const STORAGE_KEY = 'td_sql_v1';
export const SCHEMA_VERSION = 1;

const MAX_INTEGRITY = 3;
const MAX_HINTS_PER_DILIGENCE = 2;
const VALID_INPUT_MODES = new Set(['blocks', 'keyboard']);
const VALID_TABS = new Set(['case', 'tables', 'terminal']);

/**
 * Envuelve un almacén clave-valor (p. ej. el del navegador o un mock en memoria).
 * @param {{ getItem(k: string): string|null, setItem(k: string, v: string): void }} kv
 */
export function createKeyValueAdapter(kv) {
  return {
    load() {
      try {
        const raw = kv?.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    save(state) {
      try {
        kv?.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignora errores de cuota o modo privado
      }
    },
  };
}

/**
 * Suma de las mejores estrellas obtenidas en todos los expedientes.
 */
export function totalStars(state) {
  const progress = state?.progress || {};
  return Object.values(progress).reduce((sum, entry) => sum + (entry?.bestStars || 0), 0);
}

/**
 * Calcula el rango según la suma de mejores estrellas (0–5, 6–10, 11–15).
 */
export function getRank(state) {
  const stars = totalStars(state);
  if (stars >= 11) return 'Inspector SQL';
  if (stars >= 6) return 'Detective Jr';
  return 'Aprendiz';
}

/**
 * Indica si un expediente está desbloqueado (secuencial 01 → 05).
 */
export function isUnlocked(state, caseId) {
  const num = Number(caseId);
  if (!Number.isFinite(num) || num <= 1) return num === 1;
  const prevId = String(num - 1).padStart(2, '0');
  return Boolean(state?.progress?.[prevId]?.solved);
}

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function updateStreak(streak, nowDate) {
  const today = formatLocalDate(nowDate);
  if (streak.lastSolvedDate === today) {
    return streak;
  }
  const prev = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - 1);
  const yesterday = formatLocalDate(prev);
  const count = streak.lastSolvedDate === yesterday ? streak.count + 1 : 1;
  return { count, lastSolvedDate: today };
}

function createFreshAttempt(caseId, diligenceCount) {
  return {
    caseId,
    diligenceIndex: 0,
    integrity: MAX_INTEGRITY,
    hintsUsed: Array(diligenceCount).fill(0),
  };
}

function createInitialState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    screen: 'map',
    currentCaseId: null,
    canSkipManual: false,
    compromised: false,
    lastClosed: null,
    attempt: null,
    progress: {},
    streak: { count: 0, lastSolvedDate: null },
    prefs: { inputMode: 'blocks', tab: 'case' },
  };
}

function hydrateState(loaded, levelMap) {
  if (!loaded || typeof loaded !== 'object' || loaded.schemaVersion !== SCHEMA_VERSION) {
    return createInitialState();
  }

  const base = createInitialState();
  const state = {
    ...base,
    screen: ['map', 'lesson', 'terminal'].includes(loaded.screen) ? loaded.screen : 'map',
    currentCaseId: typeof loaded.currentCaseId === 'string' ? loaded.currentCaseId : null,
    canSkipManual: Boolean(loaded.canSkipManual),
    compromised: Boolean(loaded.compromised),
    lastClosed: loaded.lastClosed && typeof loaded.lastClosed === 'object' ? loaded.lastClosed : null,
    progress: loaded.progress && typeof loaded.progress === 'object' ? loaded.progress : {},
    streak:
      loaded.streak && typeof loaded.streak === 'object'
        ? {
            count: Number(loaded.streak.count) || 0,
            lastSolvedDate: typeof loaded.streak.lastSolvedDate === 'string' ? loaded.streak.lastSolvedDate : null,
          }
        : base.streak,
    prefs: {
      inputMode: VALID_INPUT_MODES.has(loaded.prefs?.inputMode) ? loaded.prefs.inputMode : 'blocks',
      tab: VALID_TABS.has(loaded.prefs?.tab) ? loaded.prefs.tab : 'case',
    },
    attempt: null,
  };

  // Validar intento en curso contra la definición actual del nivel
  if (loaded.attempt && typeof loaded.attempt === 'object') {
    const lvl = levelMap.get(loaded.attempt.caseId);
    if (!lvl) {
      state.screen = 'map';
      state.currentCaseId = null;
    } else {
      const count = lvl.diligences.length;
      const savedHints = Array.isArray(loaded.attempt.hintsUsed) ? loaded.attempt.hintsUsed : null;
      const validIndex =
        Number.isInteger(loaded.attempt.diligenceIndex) &&
        loaded.attempt.diligenceIndex >= 0 &&
        loaded.attempt.diligenceIndex < count;
      const validIntegrity =
        Number.isInteger(loaded.attempt.integrity) &&
        loaded.attempt.integrity >= 1 &&
        loaded.attempt.integrity <= MAX_INTEGRITY;

      if (savedHints && savedHints.length === count && validIndex && validIntegrity) {
        state.attempt = {
          caseId: lvl.id,
          diligenceIndex: loaded.attempt.diligenceIndex,
          integrity: loaded.attempt.integrity,
          hintsUsed: savedHints.map((n) => Math.max(0, Math.min(MAX_HINTS_PER_DILIGENCE, Number(n) || 0))),
        };
      } else {
        // El nivel cambió: reiniciar el intento limpio para el nuevo esquema de diligencias
        state.attempt = createFreshAttempt(lvl.id, count);
      }
    }
  } else if (state.screen === 'terminal') {
    state.screen = 'map';
  }

  return state;
}

function reduce(state, action, levelMap, now) {
  if (!action || typeof action.type !== 'string') return state;

  switch (action.type) {
    case 'OPEN_CASE': {
      const lvl = levelMap.get(action.caseId);
      if (!lvl || !isUnlocked(state, lvl.id)) return state;
      const entry = state.progress[lvl.id];
      const canSkipManual = Boolean(entry?.manualSeen || entry?.solved);
      return {
        ...state,
        screen: 'lesson',
        currentCaseId: lvl.id,
        canSkipManual,
        compromised: false,
      };
    }

    case 'START_INVESTIGATION': {
      const lvl = levelMap.get(state.currentCaseId);
      if (!lvl) return state;
      const prevEntry = state.progress[lvl.id] || { solved: false, bestStars: 0, manualSeen: false };
      return {
        ...state,
        screen: 'terminal',
        compromised: false,
        attempt: createFreshAttempt(lvl.id, lvl.diligences.length),
        progress: {
          ...state.progress,
          [lvl.id]: { ...prevEntry, manualSeen: true },
        },
      };
    }

    case 'SET_INPUT_MODE': {
      if (!VALID_INPUT_MODES.has(action.mode)) return state;
      return { ...state, prefs: { ...state.prefs, inputMode: action.mode } };
    }

    case 'SET_TAB': {
      if (!VALID_TABS.has(action.tab)) return state;
      return { ...state, prefs: { ...state.prefs, tab: action.tab } };
    }

    case 'USE_HINT': {
      if (state.screen !== 'terminal' || !state.attempt) return state;
      const idx = state.attempt.diligenceIndex;
      const current = state.attempt.hintsUsed[idx] || 0;
      if (current >= MAX_HINTS_PER_DILIGENCE) return state;
      const hintsUsed = state.attempt.hintsUsed.slice();
      hintsUsed[idx] = current + 1;
      return { ...state, attempt: { ...state.attempt, hintsUsed } };
    }

    case 'SUBMIT_RESULT': {
      if (state.screen !== 'terminal' || !state.attempt) return state;
      const lvl = levelMap.get(state.attempt.caseId);
      if (!lvl) return state;

      if (action.verdict === 'invalid') return state;

      if (action.verdict === 'wrong') {
        const nextIntegrity = state.attempt.integrity - 1;
        if (nextIntegrity <= 0) {
          return {
            ...state,
            compromised: true,
            attempt: createFreshAttempt(lvl.id, lvl.diligences.length),
          };
        }
        return {
          ...state,
          attempt: { ...state.attempt, integrity: nextIntegrity },
        };
      }

      if (action.verdict === 'correct') {
        const nextIdx = state.attempt.diligenceIndex + 1;
        if (nextIdx < lvl.diligences.length) {
          return {
            ...state,
            attempt: { ...state.attempt, diligenceIndex: nextIdx },
          };
        }

        // Última diligencia: cerrar expediente
        const maxHints = Math.max(0, ...state.attempt.hintsUsed);
        const stars = Math.max(1, 3 - maxHints);
        const prev = state.progress[lvl.id] || { solved: false, bestStars: 0, manualSeen: true };
        const nextProgress = {
          ...state.progress,
          [lvl.id]: {
            solved: true,
            bestStars: Math.max(prev.bestStars || 0, stars),
            manualSeen: true,
          },
        };
        const nextStreak = updateStreak(state.streak, now());
        const nextState = {
          ...state,
          screen: 'map',
          attempt: null,
          compromised: false,
          progress: nextProgress,
          streak: nextStreak,
          lastClosed: { caseId: lvl.id, stars, rank: '' },
        };
        nextState.lastClosed.rank = getRank(nextState);
        return nextState;
      }

      return state;
    }

    case 'ACK_COMPROMISED': {
      if (!state.compromised) return state;
      return { ...state, compromised: false };
    }

    case 'RESET_CASE': {
      if (!state.attempt) return state;
      const lvl = levelMap.get(state.attempt.caseId);
      if (!lvl) return state;
      return {
        ...state,
        compromised: false,
        attempt: createFreshAttempt(lvl.id, lvl.diligences.length),
      };
    }

    case 'GO_MAP': {
      if (state.screen === 'map') return state;
      return {
        ...state,
        screen: 'map',
        compromised: false,
      };
    }

    case 'DISMISS_LAST_CLOSED': {
      if (!state.lastClosed) return state;
      return { ...state, lastClosed: null };
    }

    default:
      return state;
  }
}

/**
 * Crea el store de juego con persistencia y reloj inyectables.
 * @param {{ levels: Array, storage?: { load(): any, save(s: any): void }, now?: () => Date }} options
 */
export function createGameStore({ levels = [], storage = null, now = () => new Date() } = {}) {
  const levelMap = new Map(levels.map((l) => [l.id, l]));
  const listeners = new Set();
  let state = hydrateState(storage?.load(), levelMap);

  return {
    getState() {
      return state;
    },
    dispatch(action) {
      const next = reduce(state, action, levelMap, now);
      if (next !== state) {
        state = next;
        storage?.save(state);
        for (const fn of listeners) fn(state);
      }
      return state;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
