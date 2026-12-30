// Traduce mensajes de error de SQLite a español neutro con tono noir

/**
 * Convierte un mensaje de error crudo de SQLite en { code, messageEs }.
 * @param {string} rawMessage
 * @returns {{ code: string, messageEs: string }}
 */
export function translateError(rawMessage) {
  const msg = String(rawMessage || '').trim();

  let match = msg.match(/no such column:\s*(.+)/i);
  if (match) {
    const col = match[1].trim();
    return {
      code: 'NO_SUCH_COLUMN',
      messageEs: `La columna ${col} no aparece en el expediente. Revisa la pestaña TABLAS.`,
    };
  }

  match = msg.match(/no such table:\s*(.+)/i);
  if (match) {
    const table = match[1].trim();
    return {
      code: 'NO_SUCH_TABLE',
      messageEs: `La tabla ${table} no existe en este expediente. Revisa la pestaña TABLAS.`,
    };
  }

  match = msg.match(/near\s+"([^"]+)":\s*syntax error/i);
  if (match) {
    const token = match[1];
    return {
      code: 'SYNTAX',
      messageEs: `Error de sintaxis cerca de "${token}". Revisa las palabras clave y la puntuación.`,
    };
  }

  if (/incomplete input/i.test(msg)) {
    return {
      code: 'SYNTAX',
      messageEs: 'La consulta está incompleta. Revisa que no falte una tabla, columna o paréntesis.',
    };
  }

  if (/misuse of aggregate/i.test(msg)) {
    return {
      code: 'SYNTAX',
      messageEs: 'Uso incorrecto de una función de agregado. Usa HAVING en lugar de WHERE para filtrar agregados.',
    };
  }

  match = msg.match(/ambiguous column name:\s*(.+)/i);
  if (match) {
    const col = match[1].trim();
    return {
      code: 'SYNTAX',
      messageEs: `La columna ${col} es ambigua. Especifica su nombre sin duplicados.`,
    };
  }

  match = msg.match(/unrecognized token:\s*(.+)/i);
  if (match) {
    return {
      code: 'SYNTAX',
      messageEs: `Símbolo no reconocido (${match[1].trim()}). Revisa comillas y caracteres.`,
    };
  }

  return {
    code: 'UNKNOWN',
    messageEs: `No se pudo ejecutar la consulta. Revisa la sintaxis e inténtalo de nuevo.\n[ DETALLE TÉCNICO ] ${msg}`,
  };
}
