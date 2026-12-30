// Pantalla 1 — Manual de Campo (lección previa al expediente)
import { el, formatCell, renderSqlCode } from './dom.js';

function renderEvidenceTable(evidence) {
  const cols = evidence.columns || [];
  const rows = evidence.rows || [];
  const hlCols = new Set(evidence.highlightColumns || []);
  const hasMatchFlag = rows.some((r) => typeof r.match === 'boolean');
  const matchCount = rows.filter((r) => r.match === true).length;

  const headerCells = cols.map((c) => {
    const cls = [
      c.type === 'number' || c.type === 'money' ? 'cell-num' : '',
      hlCols.has(c.name) ? 'col-highlight' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return el('th', { scope: 'col', className: cls, text: c.name });
  });

  if (hasMatchFlag) {
    headerCells.push(el('th', { scope: 'col', className: 'cell-num', text: 'estado' }));
  }

  const bodyRows = rows.map((row) => {
    const trClass = hasMatchFlag ? (row.match ? 'row-match' : 'row-discard') : '';
    const tds = (row.values || []).map((val, idx) => {
      const col = cols[idx] || { name: '', type: 'text' };
      const isMoney = col.type === 'money';
      const isNum = col.type === 'number';
      const cls = [
        isMoney ? 'cell-money' : isNum ? 'cell-num' : '',
        hlCols.has(col.name) ? 'col-highlight' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return el('td', { className: cls, text: formatCell(val, isMoney) });
    });

    if (hasMatchFlag) {
      tds.push(
        el('td', {
          className: 'cell-num',
          text: row.match ? '√ COINCIDE' : 'DESCARTADO',
        }),
      );
    }

    return el('tr', { className: trClass }, ...tds);
  });

  const metaText = hasMatchFlag
    ? `${matchCount} ${matchCount === 1 ? 'COINCIDENCIA' : 'COINCIDENCIAS'}`
    : `${hlCols.size} ${hlCols.size === 1 ? 'COLUMNA' : 'COLUMNAS'} EN FOCO`;

  return el(
    'section',
    { className: 'card' },
    el(
      'header',
      { className: 'card-header' },
      el('h2', { className: 'section-title section-title--muted', text: evidence.captionEs || 'RESULTADO EN EVIDENCIA' }),
      el('span', { className: 'mono-meta', text: metaText }),
    ),
    el(
      'div',
      { className: 'table-scroll' },
      el(
        'table',
        { className: 'data-table' },
        el('thead', null, el('tr', null, ...headerCells)),
        el('tbody', null, ...bodyRows),
      ),
    ),
  );
}

/**
 * Renderiza el Manual de Campo de un expediente.
 */
export function renderLessonView({ state, level, dispatch }) {
  const { manual } = level;

  const header = el(
    'header',
    { className: 'page-header' },
    el(
      'div',
      { className: 'page-header-inner' },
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
        el('span', {
          className: 'badge',
          text: `EXPEDIENTE #${level.id} // ${manual.refCode}`,
        }),
      ),
      state.canSkipManual
        ? el('button', {
            type: 'button',
            className: 'btn-ghost',
            text: '[ SALTAR MANUAL ]',
            onClick: () => dispatch({ type: 'START_INVESTIGATION' }),
          })
        : null,
    ),
  );

  const hero = el(
    'section',
    { className: 'lesson-hero' },
    el('span', { className: 'badge badge--amber', text: 'MANUAL DE CAMPO — LECCIÓN PREVIA' }),
    el('h1', { className: 'headline-lg', text: manual.titleEs }),
  );

  const conceptCard = el(
    'article',
    { className: 'card' },
    el(
      'header',
      { className: 'card-header' },
      el('h2', { className: 'section-title', text: 'CONCEPTO CLAVE' }),
      el('span', { className: 'mono-meta', text: `[${manual.refCode}]` }),
    ),
    el('p', { className: 'body-md', text: manual.conceptEs }),
  );

  const syntaxCard = el(
    'article',
    { className: 'card' },
    el(
      'header',
      { className: 'card-header' },
      el('h2', { className: 'section-title section-title--muted', text: 'ANATOMÍA DE SINTAXIS' }),
      el('span', { className: 'mono-meta', text: 'SQL // 1988' }),
    ),
    el('div', { className: 'code-inset' }, el('pre', null, el('code', null, renderSqlCode(manual.syntax.query)))),
    el(
      'div',
      { className: 'anatomy-list' },
      ...(manual.syntax.anatomy || []).map((item) =>
        el(
          'span',
          { className: 'anatomy-tag' },
          el('span', { className: 'sql-kw', text: item.keyword }),
          ` → ${item.functionEs}`,
        ),
      ),
    ),
  );

  const evidenceSection = renderEvidenceTable(manual.evidence);

  const tsqlNote = manual.tsqlNote
    ? el(
        'aside',
        { className: 'tsql-note', role: 'note' },
        el('span', { className: 'tsql-note-label', text: '[ NOTA T-SQL ]' }),
        el('p', { className: 'body-sm', text: manual.tsqlNote }),
      )
    : null;

  const footer = el(
    'footer',
    { className: 'sticky-footer' },
    el(
      'div',
      { className: 'sticky-footer-inner' },
      el('button', {
        type: 'button',
        className: 'btn-primary',
        text: '[ INICIAR INVESTIGACIÓN → ]',
        onClick: () => dispatch({ type: 'START_INVESTIGATION' }),
      }),
    ),
  );

  return el(
    'div',
    { className: 'page-shell' },
    header,
    el('main', { className: 'page-main' }, hero, conceptCard, syntaxCard, evidenceSection, tsqlNote),
    footer,
  );
}
