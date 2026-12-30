// Pantalla 2 — Terminal de Investigación (móvil con pestañas + escritorio 2 columnas)
import { el } from './dom.js';
import { getRank } from '../state/game-store.js';
import {
  createChipBank,
  createSymbolBar,
  insertTokenAtCursor,
  backspaceLastToken,
} from './chip-keyboard.js';
import { createResultsPanel } from './results-panel.js';

const TABS = [
  { id: 'case', label: 'CASO' },
  { id: 'tables', label: 'TABLAS' },
  { id: 'terminal', label: 'TERMINAL' },
];

function renderIntegrity(current) {
  const blocks = [];
  for (let i = 0; i < 3; i++) {
    const alive = i < current;
    blocks.push(
      el('span', {
        className: alive ? 'integrity-block' : 'integrity-block integrity-block--lost',
        'aria-hidden': 'true',
        text: alive ? '■' : '□',
      }),
    );
  }
  return el(
    'div',
    {
      className: 'hud-integrity',
      role: 'status',
      'aria-label': `Integridad: ${current} de 3`,
    },
    ...blocks,
  );
}

/**
 * Construye la vista completa de la Terminal de Investigación.
 */
export function createTerminalView({
  state,
  level,
  dispatch,
  onExecute,
  sqlDraft,
  onSqlChange,
  lastOutput,
  sheetOpen,
  onSheetToggle,
}) {
  const attempt = state.attempt;
  const diligence = level.diligences[attempt.diligenceIndex];
  const hintsCount = attempt.hintsUsed[attempt.diligenceIndex] || 0;
  const rank = getRank(state);
  const inputMode = state.prefs.inputMode;
  const activeTab = state.prefs.tab;
  const totalDiligences = level.diligences.length;

  // 1. HUD superior siempre visible
  const hintBtn = el('button', {
    type: 'button',
    className: 'hud-hint-btn',
    disabled: hintsCount >= 2,
    text: hintsCount >= 2 ? '[ ? 2/2 ]' : `[ ? PISTA ]`,
    'aria-label':
      hintsCount >= 2
        ? 'Ya usaste las 2 pistas de esta diligencia'
        : `Solicitar pista ${hintsCount + 1} de 2`,
    onClick: () => {
      dispatch({ type: 'USE_HINT' });
      if (window.innerWidth < 1024 && activeTab !== 'case') {
        dispatch({ type: 'SET_TAB', tab: 'case' });
      }
    },
  });

  const hud = el(
    'header',
    { className: 'hud-bar' },
    el(
      'div',
      { className: 'hud-inner' },
      el(
        'div',
        { className: 'hud-group' },
        el('button', {
          type: 'button',
          className: 'hud-back',
          'aria-label': 'Volver al mapa de expedientes',
          text: '←',
          onClick: () => dispatch({ type: 'GO_MAP' }),
        }),
        el('span', { className: 'hud-case', text: `#${level.id}` }),
        el('span', {
          className: 'hud-diligence',
          text: `D${attempt.diligenceIndex + 1}/${totalDiligences}`,
          'aria-label': `Diligencia ${attempt.diligenceIndex + 1} de ${totalDiligences}`,
        }),
        renderIntegrity(attempt.integrity),
      ),
      el(
        'div',
        { className: 'hud-group' },
        el('span', { className: 'badge badge--amber hud-rank', text: rank }),
        hintBtn,
      ),
    ),
  );

  // 2. Barra de pestañas móvil (< 1024px)
  const tabButtons = TABS.map((t) =>
    el('button', {
      type: 'button',
      id: `tab-${t.id}`,
      className: 'tab-btn',
      role: 'tab',
      'aria-selected': String(activeTab === t.id),
      'aria-controls': `panel-${t.id}`,
      tabindex: activeTab === t.id ? '0' : '-1',
      text: t.label,
      onClick: () => dispatch({ type: 'SET_TAB', tab: t.id }),
    }),
  );

  const tabBar = el(
    'nav',
    {
      className: 'tab-bar',
      role: 'tablist',
      'aria-label': 'Secciones del expediente',
      onKeyDown: (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const idx = TABS.findIndex((t) => t.id === activeTab);
        const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
        dispatch({ type: 'SET_TAB', tab: TABS[nextIdx].id });
      },
    },
    ...tabButtons,
  );

  // 3. Banner CASO COMPROMETIDO
  const compromisedBar = state.compromised
    ? el(
        'div',
        { className: 'compromised-bar', role: 'alert' },
        el('span', {
          className: 'compromised-text',
          text: '✕ CASO COMPROMETIDO — Integridad agotada. Volviste a la diligencia 1 con 3 bloques.',
        }),
        el('button', {
          type: 'button',
          className: 'btn-secondary',
          text: '[ ENTENDIDO ]',
          onClick: () => dispatch({ type: 'ACK_COMPROMISED' }),
        }),
      )
    : null;

  // 4. Editor SQL (compartido por BLOQUES y TECLADO)
  const textarea = el('textarea', {
    id: 'sql-editor',
    className: 'sql-editor',
    'aria-label': 'Editor de consulta SQL',
    placeholder: inputMode === 'blocks' ? 'Toca las fichas abajo para armar tu consulta…' : 'Escribe tu consulta SELECT…',
    autocapitalize: 'off',
    autocorrect: 'off',
    autocomplete: 'off',
    spellcheck: 'false',
    inputmode: inputMode === 'blocks' ? 'none' : 'text',
    onInput: () => onSqlChange(textarea.value),
  });
  textarea.value = sqlDraft;

  const insertToken = (tok, cursorOffset = 0) => {
    const next = insertTokenAtCursor(textarea, tok, cursorOffset);
    onSqlChange(next);
  };

  // 5. Panel CASO (objetivo + pistas progresivas)
  const unlockedHints = (diligence.hints || []).slice(0, hintsCount);
  const casePanel = el(
    'section',
    { id: 'panel-case', className: 'tab-panel', 'aria-labelledby': 'tab-case' },
    el(
      'article',
      { className: 'card' },
      el(
        'header',
        { className: 'card-header' },
        el('h1', { className: 'section-title', text: `OBJETIVO — DILIGENCIA ${attempt.diligenceIndex + 1}/${totalDiligences}` }),
        el('span', { className: 'mono-meta', text: `[${diligence.id}]` }),
      ),
      el('p', { className: 'body-sm', text: level.narrative.briefingEs }),
      el('p', { className: 'body-md', text: diligence.objectiveEs }),
    ),
    ...unlockedHints.map((h, i) =>
      el(
        'aside',
        { className: 'hint-card', role: 'note' },
        el('span', {
          className: 'hint-label',
          text: i === 0 ? '[ PISTA 1 // CONCEPTUAL ]' : '[ PISTA 2 // ESTRUCTURA ]',
        }),
        el('p', { className: i === 1 ? 'code-inline' : 'body-sm', text: h.textEs }),
      ),
    ),
  );

  // 6. Panel TABLAS (esquema clicable)
  const schemaCards = (level.database?.tables || []).map((table) => {
    let expanded = true;
    const colsWrap = el(
      'div',
      { className: 'schema-columns' },
      ...(table.columns || []).map((col) =>
        el(
          'div',
          { className: 'schema-col-row' },
          el('button', {
            type: 'button',
            className: 'schema-col-btn',
            text: `${col.name} (${col.type})`,
            title: 'Insertar columna en la consola',
            onClick: () => insertToken(col.name),
          }),
          el('span', {
            className: 'body-sm',
            text: col.money ? `${col.descriptionEs} (S/)` : col.descriptionEs,
          }),
        ),
      ),
    );
    const chevron = el('span', { 'aria-hidden': 'true', text: '▾' });
    const toggleBtn = el(
      'button',
      {
        type: 'button',
        className: 'schema-toggle',
        'aria-expanded': 'true',
        onClick: () => {
          expanded = !expanded;
          colsWrap.hidden = !expanded;
          toggleBtn.setAttribute('aria-expanded', String(expanded));
          chevron.textContent = expanded ? '▾' : '▸';
        },
      },
      el('span', { text: `TABLA: ${table.name}` }),
      chevron,
    );
    return el(
      'article',
      { className: 'schema-card' },
      toggleBtn,
      el('p', { className: 'body-sm schema-desc', text: table.descriptionEs }),
      colsWrap,
    );
  });

  const tablesPanel = el(
    'section',
    { id: 'panel-tables', className: 'tab-panel', 'aria-labelledby': 'tab-tables' },
    el('h2', { className: 'section-title section-title--muted', text: 'ESQUEMA DE BASE DE DATOS' }),
    ...schemaCards,
  );

  // 7. Resultados (hoja deslizable en móvil, en vivo en escritorio)
  let runBtn = null;
  const resultsPanel = createResultsPanel({
    level,
    onClose: () => {
      onSheetToggle(false);
      runBtn?.focus();
    },
  });
  resultsPanel.update(lastOutput);
  if (sheetOpen) resultsPanel.open();

  const triggerRun = () => {
    textarea.blur();
    onExecute(textarea.value);
  };

  // 8. Consola SQL + Entrada Híbrida
  const modeSwitch = el(
    'div',
    { className: 'mode-switch', role: 'group', 'aria-label': 'Modo de entrada SQL' },
    el('button', {
      type: 'button',
      className: 'mode-btn',
      'aria-pressed': String(inputMode === 'blocks'),
      text: '[ BLOQUES ]',
      onClick: () => dispatch({ type: 'SET_INPUT_MODE', mode: 'blocks' }),
    }),
    el('button', {
      type: 'button',
      className: 'mode-btn',
      'aria-pressed': String(inputMode === 'keyboard'),
      text: '[ TECLADO ]',
      onClick: () => dispatch({ type: 'SET_INPUT_MODE', mode: 'keyboard' }),
    }),
  );

  const chipBank = createChipBank({ level, diligence, onInsertToken: insertToken });
  const symbolBar = createSymbolBar({ textarea, onInsertToken: insertToken });

  chipBank.hidden = inputMode !== 'blocks';
  symbolBar.element.hidden = inputMode !== 'keyboard';

  const backspaceBtn = el('button', {
    type: 'button',
    className: 'btn-secondary',
    'aria-label': 'Borrar último bloque',
    text: '[ ⌫ ]',
    onClick: () => onSqlChange(backspaceLastToken(textarea)),
  });

  const clearBtn = el('button', {
    type: 'button',
    className: 'btn-secondary',
    text: '[ LIMPIAR ]',
    onClick: () => {
      textarea.value = '';
      onSqlChange('');
    },
  });

  runBtn = el('button', {
    type: 'button',
    className: 'btn-primary',
    dataset: { cta: 'run' },
    text: '[ ▶ EJECUTAR ]',
    onClick: triggerRun,
  });

  const terminalPanel = el(
    'section',
    { id: 'panel-terminal', className: 'tab-panel tab-panel--terminal', 'aria-labelledby': 'tab-terminal' },
    el(
      'div',
      { className: 'console-card console-top' },
      el(
        'div',
        { className: 'console-toolbar' },
        el('h2', { className: 'section-title', text: 'CONSOLA SQL' }),
        modeSwitch,
      ),
      textarea,
      el(
        'div',
        { className: 'terminal-dock' },
        chipBank,
        symbolBar.element,
        el('div', { className: 'action-row' }, backspaceBtn, clearBtn, runBtn),
      ),
    ),
  );

  const leftCol = el('div', { className: 'workbench-left' }, casePanel, tablesPanel);
  const rightCol = el('div', { className: 'workbench-right' }, terminalPanel, resultsPanel.element);
  const workbench = el('main', { className: 'workbench' }, leftCol, rightCol);

  // Sincronización responsiva de roles ARIA y visibilidad de pestañas
  const mq = window.matchMedia('(min-width: 1024px)');
  const syncResponsive = () => {
    const isDesktop = mq.matches;
    if (isDesktop) {
      casePanel.removeAttribute('role');
      tablesPanel.removeAttribute('role');
      terminalPanel.removeAttribute('role');
      casePanel.hidden = false;
      tablesPanel.hidden = false;
      terminalPanel.hidden = false;
      leftCol.hidden = false;
      rightCol.hidden = false;
    } else {
      casePanel.setAttribute('role', 'tabpanel');
      tablesPanel.setAttribute('role', 'tabpanel');
      terminalPanel.setAttribute('role', 'tabpanel');
      casePanel.hidden = activeTab !== 'case';
      tablesPanel.hidden = activeTab !== 'tables';
      terminalPanel.hidden = activeTab !== 'terminal';
      leftCol.hidden = activeTab === 'terminal';
      rightCol.hidden = activeTab !== 'terminal';
    }
  };
  syncResponsive();
  mq.addEventListener('change', syncResponsive);

  // Atajos de teclado globales (Ctrl/Cmd+Enter y Esc)
  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      triggerRun();
    } else if (e.key === 'Escape' && resultsPanel.isOpen()) {
      e.preventDefault();
      resultsPanel.close();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const root = el('div', { className: 'terminal-shell' }, hud, tabBar, compromisedBar, workbench);

  const cleanup = () => {
    mq.removeEventListener('change', syncResponsive);
    document.removeEventListener('keydown', onKeyDown);
    symbolBar.cleanup();
  };

  return { element: root, cleanup };
}
