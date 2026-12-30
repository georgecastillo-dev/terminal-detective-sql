// Helpers seguros de DOM (siempre textContent, nunca innerHTML con datos dinámicos)

/**
 * Crea un nodo DOM con atributos, eventos y descendientes seguros.
 * @param {string} tag
 * @param {Record<string, any>} [attrs]
 * @param {...any} children
 */
export function el(tag, attrs = null, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'className') {
        node.className = value;
      } else if (key === 'text') {
        node.textContent = String(value);
      } else if (key === 'dataset' && typeof value === 'object') {
        for (const [dk, dv] of Object.entries(value)) {
          if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
        }
      } else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (value === true) {
        node.setAttribute(key, '');
      } else {
        node.setAttribute(key, String(value));
      }
    }
  }

  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      node.appendChild(child);
    }
  }
  return node;
}

/**
 * Formatea un monto en soles peruanos con 2 decimales (S/ 1,250.00).
 */
export function formatMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? 'NULL');
  return `S/ ${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Formatea una celda de tabla según su tipo o valor.
 */
export function formatCell(value, isMoney = false) {
  if (value === null || value === undefined) return 'NULL';
  if (isMoney && typeof value === 'number') return formatMoney(value);
  return String(value);
}

const CLAUSE_WORDS = new Set(['SELECT', 'FROM', 'AS', 'DISTINCT']);
const FOCUS_WORDS = new Set([
  'WHERE', 'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE', 'IS', 'NULL',
  'ORDER', 'BY', 'ASC', 'DESC', 'GROUP', 'HAVING',
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
]);

/**
 * Convierte código SQL en un fragmento DOM con resaltado léxico seguro.
 * @param {string} sql
 */
export function renderSqlCode(sql) {
  const frag = document.createDocumentFragment();
  const re = /('(?:''|[^'])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  let last = 0;
  let match;

  while ((match = re.exec(sql)) !== null) {
    if (match.index > last) {
      frag.appendChild(document.createTextNode(sql.slice(last, match.index)));
    }
    const token = match[0];
    const upper = token.toUpperCase();
    if (token.startsWith("'")) {
      frag.appendChild(el('span', { className: 'sql-str', text: token }));
    } else if (/^\d/.test(token)) {
      frag.appendChild(el('span', { className: 'sql-num', text: token }));
    } else if (CLAUSE_WORDS.has(upper)) {
      frag.appendChild(el('span', { className: 'sql-clause', text: token }));
    } else if (FOCUS_WORDS.has(upper)) {
      frag.appendChild(el('span', { className: 'sql-kw', text: token }));
    } else {
      frag.appendChild(document.createTextNode(token));
    }
    last = re.lastIndex;
  }

  if (last < sql.length) {
    frag.appendChild(document.createTextNode(sql.slice(last)));
  }
  return frag;
}
