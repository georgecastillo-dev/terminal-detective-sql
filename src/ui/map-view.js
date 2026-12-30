// Pantalla 0 — Mapa de expedientes
import { el } from './dom.js';
import { totalStars, getRank, isUnlocked } from '../state/game-store.js';

function renderStars(count) {
  const filled = '★'.repeat(count);
  const empty = '☆'.repeat(Math.max(0, 3 - count));
  return el('span', {
    className: count > 0 ? 'stars-display' : 'stars-display stars-display--empty',
    'aria-label': `${count} de 3 estrellas`,
    text: `${filled}${empty}`,
  });
}

/**
 * Renderiza la pantalla inicial del Mapa de Expedientes.
 */
export function renderMapView({ state, levels, dispatch }) {
  const stars = totalStars(state);
  const rank = getRank(state);
  const streakCount = state.streak?.count || 0;
  const maxStars = levels.length * 3;

  const header = el(
    'header',
    { className: 'page-header' },
    el(
      'div',
      { className: 'page-header-inner' },
      el(
        'div',
        { className: 'map-brand' },
        el('span', { className: 'status-dot', role: 'status', 'aria-label': 'Terminal lista' }),
        el('span', { className: 'brand-label', text: 'TERMINAL_DETECTIVE v1.0' }),
      ),
      el('span', { className: 'badge badge--amber', text: rank }),
    ),
  );

  const stats = el(
    'section',
    { className: 'map-stats', 'aria-label': 'Progreso del detective' },
    el(
      'div',
      { className: 'stat-box' },
      el('span', { className: 'stat-label', text: 'Rango' }),
      el('span', { className: 'stat-value stat-value--amber', text: rank }),
    ),
    el(
      'div',
      { className: 'stat-box' },
      el('span', { className: 'stat-label', text: 'Estrellas' }),
      el('span', { className: 'stat-value', text: `${stars} / ${maxStars} ★` }),
    ),
    el(
      'div',
      { className: 'stat-box' },
      el('span', { className: 'stat-label', text: 'Racha diaria' }),
      el('span', {
        className: 'stat-value stat-value--mint',
        text: `${streakCount} ${streakCount === 1 ? 'día' : 'días'}`,
      }),
    ),
  );

  let closedBanner = null;
  if (state.lastClosed) {
    const closedLevel = levels.find((l) => l.id === state.lastClosed.caseId);
    closedBanner = el(
      'section',
      { className: 'closed-banner', role: 'status', 'aria-live': 'polite' },
      el(
        'div',
        { className: 'closed-banner-head' },
        el('span', {
          className: 'badge badge--mint',
          text: `√ CASO #${state.lastClosed.caseId} CERRADO`,
        }),
        el('button', {
          type: 'button',
          className: 'btn-ghost',
          'aria-label': 'Cerrar aviso de caso cerrado',
          text: '[ ✕ ]',
          onClick: () => dispatch({ type: 'DISMISS_LAST_CLOSED' }),
        }),
      ),
      closedLevel?.narrative?.closingEs
        ? el('p', { className: 'body-md', text: closedLevel.narrative.closingEs })
        : null,
      el('p', {
        className: 'mono-meta',
        text: `Calificación: ${state.lastClosed.stars}★ · Rango actual: ${state.lastClosed.rank}`,
      }),
    );
  }

  const intro = el(
    'section',
    { className: 'lesson-hero' },
    el('span', { className: 'badge badge--muted', text: 'GRUPO MERIDIANO S.A.C. // SECCIÓN 02' }),
    el('h1', { className: 'headline-lg', text: 'Mapa de Expedientes' }),
    el('p', {
      className: 'body-sm',
      text: 'Resuelve los 5 casos en orden ejecutando consultas SQL reales. Cada expediente toma entre 5 y 10 minutos.',
    }),
  );

  const cards = levels.map((lvl) => {
    const unlocked = isUnlocked(state, lvl.id);
    const prog = state.progress?.[lvl.id] || { solved: false, bestStars: 0 };
    const statusBadge = prog.solved
      ? el('span', { className: 'badge badge--mint', text: '√ RESUELTO' })
      : unlocked
        ? el('span', { className: 'badge badge--amber', text: '● DISPONIBLE' })
        : el('span', { className: 'badge badge--muted', text: '■ BLOQUEADO' });

    const ctaLabel = prog.solved
      ? '[ REPETIR CASO → ]'
      : unlocked
        ? '[ ABRIR EXPEDIENTE → ]'
        : '[ BLOQUEADO ]';

    return el(
      'article',
      { className: unlocked ? 'case-card' : 'case-card case-card--locked' },
      el(
        'div',
        { className: 'case-card-top' },
        el('span', { className: 'mono-meta', text: `EXPEDIENTE #${lvl.id} · ${lvl.estimatedMinutes} MIN` }),
        statusBadge,
      ),
      el('h2', { className: 'headline-md', text: lvl.titleEs }),
      el('p', { className: 'body-sm', text: lvl.narrative?.briefingEs || '' }),
      el(
        'div',
        { className: 'case-clauses' },
        ...(lvl.clauseFocus || []).map((c) => el('span', { className: 'badge', text: c })),
      ),
      el(
        'div',
        { className: 'case-card-foot' },
        renderStars(prog.bestStars || 0),
        el('button', {
          type: 'button',
          className: unlocked ? 'btn-primary' : 'btn-secondary',
          disabled: !unlocked,
          text: ctaLabel,
          onClick: () => dispatch({ type: 'OPEN_CASE', caseId: lvl.id }),
        }),
      ),
    );
  });

  return el(
    'div',
    { className: 'page-shell' },
    header,
    el('main', { className: 'page-main' }, intro, stats, closedBanner, el('section', { className: 'case-list' }, ...cards)),
  );
}
