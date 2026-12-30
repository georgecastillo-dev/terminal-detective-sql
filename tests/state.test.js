import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGameStore,
  createKeyValueAdapter,
  STORAGE_KEY,
  SCHEMA_VERSION,
  totalStars,
  getRank,
  isUnlocked,
} from '../src/state/game-store.js';

const mkLevels = (counts = [2, 3, 2, 3, 3]) =>
  counts.map((n, i) => ({
    id: String(i + 1).padStart(2, '0'),
    order: i + 1,
    diligences: Array.from({ length: n }, (_, k) => ({ id: `${String(i + 1).padStart(2, '0')}-D${k + 1}` })),
  }));

function memoryKV(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, v),
  };
}

function setup({ levels = mkLevels(), kv = memoryKV(), date = new Date(2026, 11, 29, 10) } = {}) {
  const clock = { date };
  const store = createGameStore({
    levels,
    storage: createKeyValueAdapter(kv),
    now: () => clock.date,
  });
  return { store, kv, clock, levels };
}

const act = (store, type, payload = {}) => store.dispatch({ type, ...payload });
const start = (store, caseId) => {
  act(store, 'OPEN_CASE', { caseId });
  act(store, 'START_INVESTIGATION');
};
const correct = (store) => act(store, 'SUBMIT_RESULT', { verdict: 'correct' });
const wrong = (store) => act(store, 'SUBMIT_RESULT', { verdict: 'wrong' });
const closeCase = (store, caseId, n) => {
  start(store, caseId);
  for (let i = 0; i < n; i++) correct(store);
};

describe('flujo de pantallas', () => {
  test('estado inicial: mapa, sin intento, todo sin resolver', () => {
    const { store } = setup();
    const s = store.getState();
    assert.equal(s.schemaVersion, SCHEMA_VERSION);
    assert.equal(s.screen, 'map');
    assert.equal(s.attempt, null);
    assert.equal(totalStars(s), 0);
    assert.equal(getRank(s), 'Aprendiz');
  });

  test('map → lesson → terminal', () => {
    const { store } = setup();
    act(store, 'OPEN_CASE', { caseId: '01' });
    assert.equal(store.getState().screen, 'lesson');
    assert.equal(store.getState().currentCaseId, '01');
    act(store, 'START_INVESTIGATION');
    const s = store.getState();
    assert.equal(s.screen, 'terminal');
    assert.equal(s.attempt.integrity, 3);
    assert.equal(s.attempt.diligenceIndex, 0);
    assert.deepEqual(s.attempt.hintsUsed, [0, 0]);
  });

  test('desbloqueo secuencial: un caso bloqueado no se abre', () => {
    const { store } = setup();
    assert.equal(isUnlocked(store.getState(), '01'), true);
    assert.equal(isUnlocked(store.getState(), '02'), false);
    act(store, 'OPEN_CASE', { caseId: '02' });
    assert.equal(store.getState().screen, 'map');
    closeCase(store, '01', 2);
    assert.equal(isUnlocked(store.getState(), '02'), true);
  });

  test('el manual se puede saltar solo después de verlo una vez', () => {
    const { store } = setup();
    act(store, 'OPEN_CASE', { caseId: '01' });
    assert.equal(store.getState().canSkipManual, false);
    act(store, 'START_INVESTIGATION');
    for (let i = 0; i < 2; i++) correct(store);
    act(store, 'OPEN_CASE', { caseId: '01' });
    assert.equal(store.getState().canSkipManual, true);
  });

  test('preferencias: modo de entrada y pestaña', () => {
    const { store } = setup();
    act(store, 'SET_INPUT_MODE', { mode: 'keyboard' });
    act(store, 'SET_TAB', { tab: 'tables' });
    assert.equal(store.getState().prefs.inputMode, 'keyboard');
    assert.equal(store.getState().prefs.tab, 'tables');
    act(store, 'SET_INPUT_MODE', { mode: 'inexistente' });
    assert.equal(store.getState().prefs.inputMode, 'keyboard');
  });

  test('subscribe notifica y se puede cancelar', () => {
    const { store } = setup();
    let calls = 0;
    const off = store.subscribe(() => calls++);
    act(store, 'OPEN_CASE', { caseId: '01' });
    assert.equal(calls, 1);
    off();
    act(store, 'START_INVESTIGATION');
    assert.equal(calls, 1);
  });

  test('GO_MAP vuelve al mapa y DISMISS_LAST_CLOSED limpia el banner', () => {
    const { store } = setup();
    start(store, '01');
    act(store, 'GO_MAP');
    assert.equal(store.getState().screen, 'map');
    closeCase(store, '01', 2);
    assert.equal(store.getState().lastClosed.caseId, '01');
    act(store, 'DISMISS_LAST_CLOSED');
    assert.equal(store.getState().lastClosed, null);
  });
});

describe('diligencias e Integridad', () => {
  test('correct avanza a la siguiente diligencia y cierra la última', () => {
    const { store } = setup();
    start(store, '01');
    correct(store);
    assert.equal(store.getState().attempt.diligenceIndex, 1);
    assert.equal(store.getState().screen, 'terminal');
    correct(store);
    const s = store.getState();
    assert.equal(s.screen, 'map');
    assert.equal(s.progress['01'].solved, true);
    assert.equal(s.lastClosed.caseId, '01');
    assert.equal(s.lastClosed.stars, 3);
  });

  test('invalid no cuesta vida', () => {
    const { store } = setup();
    start(store, '01');
    act(store, 'SUBMIT_RESULT', { verdict: 'invalid' });
    assert.equal(store.getState().attempt.integrity, 3);
  });

  test('wrong resta 1 y la Integridad se comparte entre diligencias', () => {
    const { store } = setup();
    start(store, '01');
    wrong(store);
    correct(store);
    wrong(store);
    assert.equal(store.getState().attempt.integrity, 1);
    assert.equal(store.getState().attempt.diligenceIndex, 1);
  });

  test('con 0 de Integridad vuelve a la diligencia 1: 3 vidas y pistas reiniciadas', () => {
    const { store } = setup();
    start(store, '02'.replace('02', '01'));
    correct(store); // D1 ok
    act(store, 'USE_HINT');
    wrong(store);
    wrong(store);
    wrong(store);
    const s = store.getState();
    assert.equal(s.attempt.diligenceIndex, 0);
    assert.equal(s.attempt.integrity, 3);
    assert.deepEqual(s.attempt.hintsUsed, [0, 0]);
    assert.equal(s.compromised, true);
    assert.equal(s.screen, 'terminal');
    act(store, 'ACK_COMPROMISED');
    assert.equal(store.getState().compromised, false);
  });

  test('SUBMIT_RESULT se ignora fuera de la terminal', () => {
    const { store } = setup();
    const before = JSON.stringify(store.getState());
    wrong(store);
    assert.equal(JSON.stringify(store.getState()), before);
  });

  test('RESET_CASE reinicia el intento actual', () => {
    const { store } = setup();
    start(store, '01');
    correct(store);
    wrong(store);
    act(store, 'RESET_CASE');
    const a = store.getState().attempt;
    assert.equal(a.diligenceIndex, 0);
    assert.equal(a.integrity, 3);
    assert.deepEqual(a.hintsUsed, [0, 0]);
  });
});

describe('pistas, estrellas y rango', () => {
  test('máximo 2 pistas por diligencia', () => {
    const { store } = setup();
    start(store, '01');
    for (let i = 0; i < 5; i++) act(store, 'USE_HINT');
    assert.deepEqual(store.getState().attempt.hintsUsed, [2, 0]);
  });

  test('estrellas = según la diligencia con más pistas (0→3, 1→2, 2→1)', () => {
    for (const [hints, stars] of [
      [[0, 0], 3],
      [[1, 0], 2],
      [[0, 1], 2],
      [[1, 2], 1],
      [[2, 2], 1],
    ]) {
      const { store } = setup();
      start(store, '01');
      for (let d = 0; d < 2; d++) {
        for (let h = 0; h < hints[d]; h++) act(store, 'USE_HINT');
        correct(store);
      }
      assert.equal(store.getState().progress['01'].bestStars, stars, JSON.stringify(hints));
    }
  });

  test('se guarda la mejor puntuación al repetir', () => {
    const { store } = setup();
    start(store, '01');
    act(store, 'USE_HINT');
    act(store, 'USE_HINT');
    correct(store);
    correct(store);
    assert.equal(store.getState().progress['01'].bestStars, 1);
    closeCase(store, '01', 2);
    assert.equal(store.getState().progress['01'].bestStars, 3);
    start(store, '01');
    act(store, 'USE_HINT');
    correct(store);
    correct(store);
    assert.equal(store.getState().progress['01'].bestStars, 3);
  });

  test('máximo 15★ con 5 casos perfectos → Inspector SQL', () => {
    const { store } = setup();
    ['01', '02', '03', '04', '05'].forEach((id, i) => closeCase(store, id, mkLevels()[i].diligences.length));
    const s = store.getState();
    assert.equal(totalStars(s), 15);
    assert.equal(getRank(s), 'Inspector SQL');
  });

  test('rangos por suma de estrellas', () => {
    const rank = (n) => getRank({ progress: { '01': { bestStars: n } } });
    assert.equal(rank(0), 'Aprendiz');
    assert.equal(rank(5), 'Aprendiz');
    assert.equal(rank(6), 'Detective Jr');
    assert.equal(rank(10), 'Detective Jr');
    assert.equal(rank(11), 'Inspector SQL');
    assert.equal(rank(15), 'Inspector SQL');
  });
});

describe('racha diaria (reloj inyectado)', () => {
  test('días consecutivos suman; el mismo día no; saltar un día reinicia', () => {
    const { store, clock } = setup();
    closeCase(store, '01', 2);
    assert.equal(store.getState().streak.count, 1);
    closeCase(store, '01', 2); // repetir el mismo día
    assert.equal(store.getState().streak.count, 1);
    clock.date = new Date(2026, 11, 30, 8);
    closeCase(store, '01', 2); // repetir cuenta
    assert.equal(store.getState().streak.count, 2);
    clock.date = new Date(2026, 11, 31, 23, 50);
    closeCase(store, '02', 3);
    assert.equal(store.getState().streak.count, 3);
    clock.date = new Date(2027, 0, 2, 9); // saltó el 1 de enero
    closeCase(store, '03', 2);
    assert.equal(store.getState().streak.count, 1);
  });
});

describe('persistencia td_sql_v1', () => {
  test('guarda en la clave td_sql_v1 con schemaVersion', () => {
    const { store, kv } = setup();
    act(store, 'OPEN_CASE', { caseId: '01' });
    assert.equal(STORAGE_KEY, 'td_sql_v1');
    const saved = JSON.parse(kv.getItem('td_sql_v1'));
    assert.equal(saved.schemaVersion, SCHEMA_VERSION);
    assert.equal(saved.currentCaseId, '01');
  });

  test('restaura progreso, preferencias e intento en curso', () => {
    const a = setup();
    closeCase(a.store, '01', 2);
    act(a.store, 'SET_INPUT_MODE', { mode: 'keyboard' });
    start(a.store, '02');
    correct(a.store);
    act(a.store, 'USE_HINT');
    wrong(a.store);
    const b = setup({ kv: a.kv });
    const s = b.store.getState();
    assert.equal(s.progress['01'].solved, true);
    assert.equal(s.prefs.inputMode, 'keyboard');
    assert.equal(s.screen, 'terminal');
    assert.equal(s.attempt.diligenceIndex, 1);
    assert.equal(s.attempt.integrity, 2);
    assert.deepEqual(s.attempt.hintsUsed, [0, 1, 0]);
  });

  test('schemaVersion distinto o JSON corrupto → estado limpio sin romper', () => {
    const old = memoryKV({ td_sql_v1: JSON.stringify({ schemaVersion: 0, screen: 'terminal' }) });
    assert.equal(setup({ kv: old }).store.getState().screen, 'map');
    const bad = memoryKV({ td_sql_v1: '{no es json' });
    assert.equal(setup({ kv: bad }).store.getState().screen, 'map');
  });

  test('intento guardado incompatible con el nivel se descarta', () => {
    const a = setup();
    start(a.store, '01');
    const b = setup({ kv: a.kv, levels: mkLevels([3, 3, 2, 3, 3]) });
    assert.equal(b.store.getState().attempt.hintsUsed.length, 3);
  });

  test('el estado es serializable a JSON', () => {
    const { store } = setup();
    start(store, '01');
    const s = store.getState();
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  });
});
