// Entrada híbrida: Banco de fichas táctiles (BLOQUES) + barra de símbolos (TECLADO)
import { el } from './dom.js';

const NO_SPACE_BEFORE = new Set([',', ')', ';']);
const NO_SPACE_AFTER = new Set(['(']);

const SYMBOL_KEYS = [
  { label: '*', insert: '*' },
  { label: '=', insert: '=' },
  { label: '<>', insert: '<>' },
  { label: "' '", insert: "''", cursorOffset: -1 },
  { label: ';', insert: ';' },
  { label: '>', insert: '>' },
  { label: '<', insert: '<' },
  { label: ',', insert: ',' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: 'COUNT()', insert: 'COUNT()', cursorOffset: -1 },
  { label: 'SUM()', insert: 'SUM()', cursorOffset: -1 },
];

/**
 * Inserta un token en la posición actual del cursor con espaciado SQL inteligente.
 */
export function insertTokenAtCursor(textarea, token, cursorOffset = 0) {
  const val = textarea.value;
  const start = textarea.selectionStart ?? val.length;
  const end = textarea.selectionEnd ?? val.length;

  const before = val.slice(0, start);
  const after = val.slice(end);

  const prevChar = before.slice(-1);
  const nextChar = after.slice(0, 1);

  const needSpaceBefore =
    before.length > 0 &&
    !/\s/.test(prevChar) &&
    !NO_SPACE_AFTER.has(prevChar) &&
    !NO_SPACE_BEFORE.has(token);

  const needSpaceAfter =
    after.length > 0 &&
    !/\s/.test(nextChar) &&
    !NO_SPACE_BEFORE.has(nextChar) &&
    !NO_SPACE_AFTER.has(token);

  const prefix = needSpaceBefore ? ' ' : '';
  const suffix = needSpaceAfter ? ' ' : '';
  const nextVal = `${before}${prefix}${token}${suffix}${after}`;
  const nextPos = before.length + prefix.length + token.length + cursorOffset;

  textarea.value = nextVal;
  if (typeof textarea.setSelectionRange === 'function') {
    textarea.setSelectionRange(nextPos, nextPos);
  }
  return nextVal;
}

/**
 * Borra el último token anterior al cursor (para [ ⌫ ] en modo BLOQUES).
 */
export function backspaceLastToken(textarea) {
  const val = textarea.value;
  const start = textarea.selectionStart ?? val.length;
  const end = textarea.selectionEnd ?? val.length;

  if (start !== end) {
    const nextVal = val.slice(0, start) + val.slice(end);
    textarea.value = nextVal;
    textarea.setSelectionRange(start, start);
    return nextVal;
  }

  const before = val.slice(0, start);
  const after = val.slice(end);
  const trimmed = before.replace(/\s+$/, '');
  const updatedBefore = trimmed.replace(/('(?:''|[^'])*'|\w+|\S)$/, '').replace(/\s+$/, '');
  const nextVal = updatedBefore + (updatedBefore && after && !/^\s/.test(after) ? ' ' : '') + after;
  const nextPos = updatedBefore.length;

  textarea.value = nextVal;
  if (typeof textarea.setSelectionRange === 'function') {
    textarea.setSelectionRange(nextPos, nextPos);
  }
  return nextVal;
}

function createNumericPad(onCommit, onClose) {
  let buffer = '';
  const display = el('span', { text: '0' });

  const updateDisplay = () => {
    display.textContent = buffer || '0';
  };

  const keys = ['7', '8', '9', '⌫', '4', '5', '6', '.', '1', '2', '3', '0'];
  const grid = el(
    'div',
    { className: 'numpad-grid' },
    ...keys.map((k) =>
      el('button', {
        type: 'button',
        className: 'chip',
        text: k,
        onClick: () => {
          if (k === '⌫') {
            buffer = buffer.slice(0, -1);
          } else if (k === '.' && buffer.includes('.')) {
            return;
          } else {
            buffer += k;
          }
          updateDisplay();
        },
      }),
    ),
  );

  return el(
    'div',
    { className: 'numpad', role: 'group', 'aria-label': 'Mini-teclado numérico' },
    el(
      'div',
      { className: 'numpad-display' },
      display,
      el(
        'div',
        { className: 'hud-group' },
        el('button', {
          type: 'button',
          className: 'btn-ghost',
          text: '[ ✕ ]',
          onClick: onClose,
        }),
        el('button', {
          type: 'button',
          className: 'btn-primary',
          text: '[ OK ]',
          onClick: () => {
            if (buffer) onCommit(buffer);
            onClose();
          },
        }),
      ),
    ),
    grid,
  );
}

/**
 * Construye el banco de fichas SQL (4 grupos etiquetados + mini-teclado numérico [ 123 ]).
 */
export function createChipBank({ level, diligence, onInsertToken }) {
  const chips = diligence.suggestedChips || {};
  const tables = level.database?.tables || [];
  const schemaTokens = tables.flatMap((t) => [t.name, ...(t.columns || []).map((c) => c.name)]);
  const valueTokens = [...(chips.literals || []), ...(chips.aliases || [])];

  const container = el('div', { className: 'chip-bank', role: 'region', 'aria-label': 'Banco de fichas SQL' });
  let numpadNode = null;

  const toggleNumpad = () => {
    if (numpadNode) {
      numpadNode.remove();
      numpadNode = null;
      return;
    }
    numpadNode = createNumericPad(
      (num) => onInsertToken(num),
      () => {
        if (numpadNode) {
          numpadNode.remove();
          numpadNode = null;
        }
      },
    );
    container.prepend(numpadNode);
  };

  const renderGroup = (label, items, chipClass, extraButton = null) => {
    if (items.length === 0 && !extraButton) return null;
    return el(
      'div',
      { className: 'chip-group' },
      el('span', { className: 'chip-group-label', text: label }),
      el(
        'div',
        { className: 'chip-row' },
        ...items.map((tok) =>
          el('button', {
            type: 'button',
            className: `chip ${chipClass}`,
            text: tok,
            onClick: () => onInsertToken(tok),
          }),
        ),
        extraButton,
      ),
    );
  };

  const numpadBtn = el('button', {
    type: 'button',
    className: 'chip chip--value',
    text: '[ 123 ]',
    'aria-label': 'Abrir mini-teclado numérico',
    onClick: toggleNumpad,
  });

  const groups = [
    renderGroup('CLÁUSULAS', chips.keywords || [], 'chip--keyword'),
    renderGroup('TABLAS Y COLUMNAS', schemaTokens, 'chip--schema'),
    renderGroup('OPERADORES', chips.operators || [], 'chip--operator'),
    renderGroup('VALORES', valueTokens, 'chip--value', numpadBtn),
  ].filter(Boolean);

  groups.forEach((g) => container.appendChild(g));
  return container;
}

/**
 * Construye la barra fija de símbolos para modo TECLADO con soporte visualViewport.
 */
export function createSymbolBar({ textarea, onInsertToken }) {
  const bar = el(
    'div',
    { className: 'symbol-bar', role: 'toolbar', 'aria-label': 'Símbolos SQL frecuentes' },
    ...SYMBOL_KEYS.map((item) =>
      el('button', {
        type: 'button',
        className: 'symbol-key',
        text: item.label,
        onMouseDown: (e) => e.preventDefault(), // Mantiene foco en textarea
        onClick: () => onInsertToken(item.insert, item.cursorOffset || 0),
      }),
    ),
  );

  const syncViewport = () => {
    const vv = window.visualViewport;
    if (!vv || window.innerWidth >= 1024) {
      bar.classList.remove('symbol-bar--floating');
      bar.style.transform = '';
      return;
    }
    const offset = window.innerHeight - vv.height - vv.offsetTop;
    const isFocused = document.activeElement === textarea;
    if (offset > 60 && isFocused) {
      bar.classList.add('symbol-bar--floating');
      bar.style.transform = `translateY(${-Math.max(0, Math.round(offset))}px)`;
    } else {
      bar.classList.remove('symbol-bar--floating');
      bar.style.transform = '';
    }
  };

  window.visualViewport?.addEventListener('resize', syncViewport);
  window.visualViewport?.addEventListener('scroll', syncViewport);
  textarea.addEventListener('focus', syncViewport);
  textarea.addEventListener('blur', syncViewport);

  const cleanup = () => {
    window.visualViewport?.removeEventListener('resize', syncViewport);
    window.visualViewport?.removeEventListener('scroll', syncViewport);
    textarea.removeEventListener('focus', syncViewport);
    textarea.removeEventListener('blur', syncViewport);
  };

  return { element: bar, cleanup };
}
