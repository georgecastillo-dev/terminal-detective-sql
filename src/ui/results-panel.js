// Panel de resultados: hoja inferior opaca deslizable (< 1024px) y panel en vivo (≥ 1024px)
import { el, formatCell } from './dom.js';

const MAX_RENDERED_ROWS = 500;

function buildMoneyColumnSet(level) {
  const moneyCols = new Set();
  for (const table of level.database?.tables || []) {
    for (const col of table.columns || []) {
      if (col.money) moneyCols.add(col.name.toLowerCase());
    }
  }
  return moneyCols;
}

function renderResultTable(columns, rows, moneyCols) {
  const displayRows = rows.slice(0, MAX_RENDERED_ROWS);
  const colMeta = columns.map((name, idx) => {
    const isMoney = moneyCols.has(name.toLowerCase());
    const firstVal = displayRows.find((r) => r[idx] !== null && r[idx] !== undefined)?.[idx];
    const isNum = isMoney || typeof firstVal === 'number';
    return { name, isMoney, isNum };
  });

  const thead = el(
    'thead',
    null,
    el(
      'tr',
      null,
      ...colMeta.map((c) =>
        el('th', { scope: 'col', className: c.isNum ? 'cell-num' : '', text: c.name }),
      ),
    ),
  );

  const tbody = el(
    'tbody',
    null,
    ...displayRows.map((row) =>
      el(
        'tr',
        null,
        ...colMeta.map((c, idx) =>
          el('td', {
            className: c.isMoney ? 'cell-money' : c.isNum ? 'cell-num' : '',
            text: formatCell(row[idx], c.isMoney),
          }),
        ),
      ),
    ),
  );

  const note =
    rows.length > MAX_RENDERED_ROWS
      ? el('p', {
          className: 'mono-meta',
          text: `Mostrando ${MAX_RENDERED_ROWS} de ${rows.length} filas.`,
        })
      : null;

  return el(
    'div',
    null,
    el('div', { className: 'table-scroll' }, el('table', { className: 'data-table' }, thead, tbody)),
    note,
  );
}

/**
 * Crea el panel de resultados con soporte de arrastre táctil en móvil.
 */
export function createResultsPanel({ level, onClose }) {
  const moneyCols = buildMoneyColumnSet(level);
  let openState = false;

  const titleEl = el('h2', {
    className: 'results-title',
    tabindex: '-1',
    text: 'RESULTADO DE CONSULTA',
  });

  const closeBtn = el('button', {
    type: 'button',
    className: 'btn-ghost results-close-btn',
    'aria-label': 'Cerrar panel de resultados',
    text: '[ ✕ ]',
    onClick: () => close(),
  });

  const header = el('header', { className: 'results-header' }, titleEl, closeBtn);
  const body = el('div', { className: 'results-body' });

  const sheet = el(
    'section',
    { className: 'results-sheet', 'aria-label': 'Resultados de la consulta SQL' },
    header,
    body,
  );

  // Arrastre táctil en la cabecera (< 1024px)
  let dragStartY = null;
  let dragDelta = 0;

  header.addEventListener('pointerdown', (e) => {
    if (window.innerWidth >= 1024 || e.target === closeBtn) return;
    dragStartY = e.clientY;
    dragDelta = 0;
    header.setPointerCapture?.(e.pointerId);
    sheet.style.transition = 'none';
  });

  header.addEventListener('pointermove', (e) => {
    if (dragStartY === null) return;
    dragDelta = Math.max(0, e.clientY - dragStartY);
    sheet.style.transform = `translateY(${dragDelta}px)`;
  });

  const endDrag = () => {
    if (dragStartY === null) return;
    sheet.style.transition = '';
    sheet.style.transform = '';
    const threshold = Math.min(80, sheet.offsetHeight * 0.25);
    dragStartY = null;
    if (dragDelta > threshold) {
      close();
    }
    dragDelta = 0;
  };

  header.addEventListener('pointerup', endDrag);
  header.addEventListener('pointercancel', endDrag);

  function open() {
    openState = true;
    sheet.classList.add('is-open');
    if (window.innerWidth < 1024) {
      titleEl.focus();
    }
  }

  function close() {
    openState = false;
    sheet.classList.remove('is-open');
    onClose?.();
  }

  function update(payload) {
    body.textContent = '';

    if (!payload) {
      titleEl.textContent = 'RESULTADO DE CONSULTA';
      body.appendChild(
        el('div', {
          className: 'results-empty',
          text: 'Ejecuta una consulta SELECT para ver la evidencia aquí.',
        }),
      );
      return;
    }

    const { queryResult, validation, progressionNote } = payload;
    const rowCount = queryResult?.ok ? queryResult.rows.length : 0;
    titleEl.textContent = queryResult?.ok
      ? `RESULTADO — ${rowCount} ${rowCount === 1 ? 'FILA' : 'FILAS'}`
      : 'RESULTADO — CONSULTA DETENIDA';

    // Veredicto con glifo + texto + aria-live="polite"
    const verdict = validation?.verdict || 'invalid';
    const verdictMeta =
      verdict === 'correct'
        ? { cls: 'verdict-box--correct', head: '√ CONSULTA CORRECTA' }
        : verdict === 'wrong'
          ? { cls: 'verdict-box--wrong', head: '✕ RESULTADO INCORRECTO — −1 INTEGRIDAD' }
          : { cls: 'verdict-box--invalid', head: '✕ CONSULTA INVÁLIDA (SIN COSTO DE INTEGRIDAD)' };

    const diags = validation?.diagnosticsEs || [];
    const verdictBox = el(
      'div',
      { className: `verdict-box ${verdictMeta.cls}`, role: 'status', 'aria-live': 'polite' },
      el('div', { className: 'verdict-head', text: verdictMeta.head }),
      progressionNote ? el('p', { className: 'body-sm', text: progressionNote }) : null,
      diags.length > 0
        ? el('ul', { className: 'diag-list' }, ...diags.map((d) => el('li', { text: d })))
        : null,
    );
    body.appendChild(verdictBox);

    // Advertencias [ NOTA T-SQL ]
    for (const w of queryResult?.warnings || []) {
      body.appendChild(
        el(
          'div',
          { className: 'warning-box', role: 'note' },
          el('span', { className: 'warning-tag', text: '[ NOTA T-SQL ]' }),
          w,
        ),
      );
    }

    // Tabla de filas si la consulta se ejecutó
    if (queryResult?.ok) {
      if (queryResult.columns.length === 0 || queryResult.rows.length === 0) {
        body.appendChild(
          el('div', {
            className: 'results-empty',
            text: 'La consulta se ejecutó sin errores pero devolvió 0 filas.',
          }),
        );
      } else {
        body.appendChild(renderResultTable(queryResult.columns, queryResult.rows, moneyCols));
      }
    }
  }

  update(null);

  return {
    element: sheet,
    update,
    open,
    close,
    isOpen: () => openState,
  };
}
