---
trigger: model_decision
description: Aplicar al tocar src/engine/, src/state/, src/data/levels/, scripts/validate-levels.mjs o cualquier ejecución, validación o redacción de SQL (sandbox, compatibilidad SQLite↔SQL Server, validador, vidas y pistas).
---

# Regla: Seguridad SQL, compatibilidad T-SQL y validación

## 1. Sandbox
- El SQL del jugador solo se ejecuta en una instancia de sql.js **en memoria**, recreada para cada intento.
- Se acepta **una sola sentencia** que empiece por `SELECT` o `WITH`, después de quitar los comentarios
  (`--`, `/* */`) y los espacios. Un `;` final opcional está permitido.
- Se rechazan **sin costo de vida** (`BLOCKED_STATEMENT` / `MULTI_STATEMENT`): `INSERT, UPDATE, DELETE,
  DROP, ALTER, CREATE, REPLACE, TRUNCATE, PRAGMA, ATTACH, DETACH, VACUUM, REINDEX, BEGIN, COMMIT`,
  cualquier sentencia adicional y las funciones `load_extension`/`readfile`/`writefile`.
- El análisis es léxico y conoce los strings (un `';'` dentro de comillas no cuenta como separador).
  Hay un límite de 2.000 caracteres por consulta y de 500 filas renderizadas (el validador usa todas).

## 2. Política de dialecto (SQLite ejecuta; el curso enseña SQL Server)
- **Subconjunto ANSI común.** Todo nivel (DDL, datos, `expectedQuery`, pistas, fichas) usa solo sintaxis
  que funciona igual en SQLite y en SQL Server. Prohibido en el contenido: `LIMIT`, `TOP`, `||`, corchetes
  `[col]`, `N'..'`, comillas dobles para textos, funciones exclusivas de un motor y alias de columna usados en
  `WHERE`/`GROUP BY`/`HAVING`.
- `AVG` solo sobre columnas `REAL` (en SQL Server, `AVG` sobre `INT` trunca el resultado).
- Si una cláusula enseñada se comporta distinto, el Manual de Campo agrega un bloque breve `[ NOTA T-SQL ]`.
- **Guardia de GROUP BY (`dialect-guard.js`):** si el SELECT tiene columnas sin agregar que no están en el
  `GROUP BY` (o mezcla agregados con columnas sueltas sin `GROUP BY`), el veredicto es `invalid` con
  `TSQL_INCOMPATIBLE` aunque SQLite lo ejecute. **No cuesta vida.** Mensaje: "En SQL Server esto falla:
  toda columna del SELECT debe estar en GROUP BY o dentro de una función de agregado."
- **Comillas dobles** alrededor de un texto: se permiten, pero generan un warning sin costo: "En SQL Server usa
  comillas simples para textos".
- **Alias en `WHERE`/`GROUP BY`/`HAVING`** (SQLite los acepta, T-SQL no): warning sin costo con `[ NOTA T-SQL ]`.
- **Mayúsculas/minúsculas:** los datos se diseñan para que `=` y `LIKE` den el mismo resultado en ambos motores
  (no hay valores que difieran solo por mayúsculas ni tildes en los patrones `LIKE`). El validador de niveles lo verifica.
- Los decimales se guardan como `REAL` y se redondean a 2 decimales al comparar y mostrar. Los textos se declaran
  `VARCHAR(n)` y las fechas `VARCHAR(10)` en ISO `YYYY-MM-DD` (nunca `TEXT`: en SQL Server no admite `=` ni
  `ORDER BY`). Contrato completo en `docs/level-schema.md`.

## 3. Validador pedagógico (`query-validator.js`)
Se valida **por diligencia** (cada expediente tiene 2 o 3). Orden de evaluación:
1. Error de ejecución o de guardia → `invalid` (sin costo) + mensaje traducido.
2. Cláusulas requeridas por el nivel (`requiredClauses`, p. ej. `["WHERE"]`): si falta alguna → `invalid`
   (sin costo) con una pista de la cláusula que falta.
3. Comparación de resultados contra `expectedQuery`, ejecutada en la misma base limpia:
   - **Columnas:** misma cantidad; se emparejan por **contenido** (en cualquier orden). Los nombres y alias no importan.
   - **Filas:** mismo multiconjunto. Si `requireOrder: true`, mismo orden en las columnas de ordenamiento
     declaradas en `orderBy` del nivel (los empates no penalizan).
   - **Valores:** los números se comparan con una tolerancia de 0.005; los textos, exactos.
4. Si todo coincide → `correct`. Si no → `wrong` (**cuesta 1 de Integridad**) con diagnósticos gratuitos:
   "Esperaba N columnas", "Hay X filas de más/de menos", "Las filas son correctas pero el orden no".

## 4. Traducción de errores (`error-translator.js`)
Cada mensaje de SQLite se convierte a español con tono noir y una acción concreta. Mínimo:
`no such column: X` → "La columna X no aparece en el expediente. Revisa la pestaña TABLAS." ·
`no such table` · `near "X": syntax error` · `incomplete input` · `misuse of aggregate` ·
`ambiguous column name` · consulta vacía. Mensaje desconocido → texto genérico + el mensaje original
plegado en "[ DETALLE TÉCNICO ]".

## 5. Vidas, pistas y progresión (lo implementa `state/`, no `engine/`)
- 3 de Integridad por expediente, compartida entre sus diligencias. Solo `wrong` resta. Con 0 → `CASO COMPROMETIDO`:
  vuelve a la diligencia 1 con la consulta vacía, 3 vidas y las pistas otra vez bloqueadas. No hay bloqueo por tiempo.
- Por diligencia: Pista 1 = conceptual (qué cláusula y por qué). Pista 2 = esqueleto con `___`, solo después de la P1.
  Las pistas no cuestan vida. Estrellas del expediente = las de la diligencia con más pistas usadas
  (0 → 3★, 1 → 2★, 2 → 1★). Se guarda la mejor.
- Rango = suma de las mejores estrellas: 0–5 Aprendiz, 6–10 Detective Jr, 11–15 Inspector SQL.
- Racha: +1 por cada día calendario local con al menos un caso resuelto (repetir uno ya resuelto cuenta).
  Saltarse un día la reinicia.
- Desbloqueo secuencial 01 → 05. El progreso del intento en curso (vidas y pistas usadas) persiste al recargar.

## 6. Contenido de los niveles
- Solo cláusulas de la Sección 2 (lista en el PRD §3). Fuera de alcance: `JOIN`, subconsultas, funciones de ventana.
- Una empresa ficticia (Grupo Meridiano S.A.C.), 1 tabla principal por expediente, montos `REAL` en soles (`S/`).
- Cada nivel debe pasar `scripts/validate-levels.mjs` antes de hacer commit (lo exige el hook `pre-commit`).
- Los datos son ficticios. No usar nombres reales de empresas ni personas públicas.
