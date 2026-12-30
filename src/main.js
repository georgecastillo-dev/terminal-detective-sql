// Raíz de composición: inicializa sql.js local, conecta State ↔ Engine ↔ UI
import { createDatabase, runQuery } from './engine/sql-runner.js';
import { validate } from './engine/query-validator.js';
import { createGameStore, createKeyValueAdapter, STORAGE_KEY } from './state/game-store.js';
import { renderMapView } from './ui/map-view.js';
import { renderLessonView } from './ui/lesson-view.js';
import { createTerminalView } from './ui/terminal-view.js';
import { el } from './ui/dom.js';

const LEVEL_FILES = [
  './src/data/levels/01-select-from.json',
  './src/data/levels/02-where.json',
  './src/data/levels/03-order-by.json',
  './src/data/levels/04-group-by.json',
  './src/data/levels/05-caso-integrador.json',
];

async function loadLevels() {
  return Promise.all(
    LEVEL_FILES.map(async (path) => {
      const res = await fetch(path);
      if (!res.ok) {
        throw new Error(`No se pudo cargar el expediente ${path} (HTTP ${res.status})`);
      }
      return res.json();
    }),
  );
}

async function initSqlEngine() {
  if (typeof window.initSqlJs !== 'function') {
    throw new Error('No se pudo cargar vendor/sql.js/sql-wasm.js');
  }
  return window.initSqlJs({
    locateFile: (file) => `./vendor/sql.js/${file}`,
  });
}

async function bootstrap() {
  const mount = document.getElementById('app');
  if (!mount) return;

  try {
    const [SQL, levels] = await Promise.all([initSqlEngine(), loadLevels()]);
    const hadSavedState = window.localStorage.getItem(STORAGE_KEY) !== null;
    const store = createGameStore({
      levels,
      storage: createKeyValueAdapter(window.localStorage),
    });

    // Solo en la primera visita: modo de entrada automático por viewport
    if (!hadSavedState) {
      const defaultMode = window.matchMedia('(min-width: 1024px)').matches ? 'keyboard' : 'blocks';
      store.dispatch({ type: 'SET_INPUT_MODE', mode: defaultMode });
    }

    // Estado efímero de sesión UI (borrador SQL y última salida)
    let sqlDraft = '';
    let lastOutput = null;
    let sheetOpen = false;
    let lastAttemptKey = '';
    let activeCleanup = null;

    const dispatch = (action) => {
      if (action.type === 'START_INVESTIGATION' || action.type === 'RESET_CASE' || action.type === 'GO_MAP') {
        sqlDraft = '';
        lastOutput = null;
        sheetOpen = false;
      }
      store.dispatch(action);
    };

    const executeQuery = (sql) => {
      const state = store.getState();
      if (state.screen !== 'terminal' || !state.attempt) return;
      const level = levels.find((l) => l.id === state.attempt.caseId);
      if (!level) return;
      const diligence = level.diligences[state.attempt.diligenceIndex];
      if (!diligence) return;

      // Base limpia por intento (regla architecture.md)
      const db = createDatabase(SQL, level);
      let playerResult;
      let expectedResult;
      try {
        playerResult = runQuery(db, sql);
        expectedResult = runQuery(db, diligence.expectedQuery);
      } finally {
        db.close();
      }

      const validation = validate(playerResult, {
        expectedResult,
        requiredClauses: diligence.requiredClauses,
        requireOrder: diligence.requireOrder,
        orderBy: diligence.orderBy,
      });

      const isLastDiligence = state.attempt.diligenceIndex + 1 >= level.diligences.length;
      const progressionNote =
        validation.verdict === 'correct'
          ? isLastDiligence
            ? 'Expediente cerrado.'
            : `Diligencia superada. Avanzando a D${state.attempt.diligenceIndex + 2}/${level.diligences.length}.`
          : null;

      lastOutput = { queryResult: playerResult, validation, progressionNote };
      sheetOpen = window.innerWidth < 1024;

      if (validation.verdict === 'correct') {
        sqlDraft = '';
      }

      const prevState = store.getState();
      const nextState = store.dispatch({ type: 'SUBMIT_RESULT', verdict: validation.verdict });

      if (nextState.compromised) {
        sqlDraft = '';
      }

      // Si el store no cambió de referencia (ej. verdict === 'invalid'), re-renderizar para mostrar el diagnóstico
      if (nextState === prevState) {
        render(nextState);
      }
    };

    const render = (state) => {
      if (activeCleanup) {
        activeCleanup();
        activeCleanup = null;
      }

      const attemptKey = state.attempt ? `${state.attempt.caseId}:${state.attempt.diligenceIndex}` : '';
      if (attemptKey !== lastAttemptKey) {
        lastAttemptKey = attemptKey;
      }

      mount.textContent = '';

      if (state.screen === 'lesson') {
        const level = levels.find((l) => l.id === state.currentCaseId) || levels[0];
        mount.appendChild(renderLessonView({ state, level, dispatch }));
        return;
      }

      if (state.screen === 'terminal' && state.attempt) {
        const level = levels.find((l) => l.id === state.attempt.caseId) || levels[0];
        const view = createTerminalView({
          state,
          level,
          dispatch,
          onExecute: executeQuery,
          sqlDraft,
          onSqlChange: (val) => {
            sqlDraft = val;
          },
          lastOutput,
          sheetOpen,
          onSheetToggle: (isOpen) => {
            sheetOpen = isOpen;
          },
        });
        activeCleanup = view.cleanup;
        mount.appendChild(view.element);
        return;
      }

      mount.appendChild(renderMapView({ state, levels, dispatch }));
    };

    store.subscribe(render);
    render(store.getState());
  } catch (err) {
    mount.textContent = '';
    mount.appendChild(
      el(
        'div',
        { className: 'boot-screen', role: 'alert' },
        el('p', { className: 'boot-title', text: 'ERROR DE INICIALIZACIÓN' }),
        el('p', { className: 'boot-sub', text: err?.message || String(err) }),
      ),
    );
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Fallo silencioso en entornos sin soporte SW; la app sigue operando
    });
  });
}

registerServiceWorker();
bootstrap();
