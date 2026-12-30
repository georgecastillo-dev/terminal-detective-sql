---
name: sql-pedagogy-noir
description: Estándar para redactar el Manual de Campo, los expedientes y las diligencias de Terminal Detective (español neutro con tono noir, keywords SQL en inglés, universo Grupo Meridiano S.A.C., notas de compatibilidad SQLite↔SQL Server). Úsala al crear, editar o revisar cualquier archivo de src/data/levels/ o cualquier texto pedagógico de la app.
---

# Skill: Pedagogía SQL Noir

Contrato técnico de los niveles: `docs/level-schema.md`. Política de dialecto y validador:
`.agents/rules/sql-safety.md`. Esta skill define **cómo se escribe** el contenido; no repite el contrato.

## 1. Voz y tono
- Español neutro, frases cortas (≤ 20 palabras), voz activa, segunda persona del singular: "Filtra…", "Encuentra…".
- Tono noir corporativo: sobrio, seco, con tensión, nunca caricaturesco. Una metáfora por párrafo como máximo.
- La explicación técnica manda sobre la ambientación: si una frase noir confunde el concepto, se elimina.
- Sin regionalismos fuertes, jerga ni humor que distraiga. Sin anglicismos evitables ("output" → "resultado").

**Glosario fijo** (usar siempre el mismo término):

| Término | Significado en la app |
|---|---|
| expediente | un nivel (01–05) |
| diligencia | una consulta validada dentro del expediente (2–3 por expediente) |
| Manual de Campo | lección previa al expediente |
| evidencia | filas o datos de una tabla |
| ruido | filas que sobran y hay que descartar |
| pista | ayuda P1 (conceptual) o P2 (estructural) |
| sospechoso | persona del elenco bajo investigación |
| Integridad | vidas del expediente (`■■■`) |
| CASO CERRADO / CASO COMPROMETIDO | expediente resuelto / Integridad en 0 |

## 2. Keywords, identificadores y formato
- Keywords SQL **siempre en inglés y MAYÚSCULAS**, dentro de `código` en Markdown y en fuente mono en la UI:
  "Usa `WHERE` para descartar ruido". Nunca se traducen ("DONDE", "SELECCIONAR" están prohibidos).
- Tablas y columnas en español, `snake_case`, minúsculas, **sin tildes ni ñ** (`anio`, `fecha_ingreso`, `monto`).
- Los textos de los datos (nombres, departamentos) pueden llevar mayúscula inicial; ver §7 sobre tildes.
- Las acciones de la UI van entre corchetes y en mayúsculas: `[ INICIAR INVESTIGACIÓN → ]`, `[ ▶ EJECUTAR QUERY ]`.
- Los montos se muestran en la UI como `S/ 1,250.00` y se guardan como `REAL` (`1250.00`). En los textos de
  objetivos se escriben igual que en la UI: "mayores a S/ 5,000.00".
- Fechas en ISO `YYYY-MM-DD` en datos, consultas y textos.

## 3. Universo: Grupo Meridiano S.A.C.
Distribuidora mayorista ficticia con sede en Lima. Hilo conductor: **un faltante en la caja chica** que obliga al
detective a revisar cinco áreas, una por expediente, hasta revelar al culpable en el #05.

| # | Área | Tabla | Pregunta narrativa |
|---|---|---|---|
| 01 | Personal | `empleados` | ¿Quién trabaja aquí y quién tiene acceso a la caja chica? |
| 02 | Finanzas | `transacciones` | ¿Qué movimientos son anómalos? |
| 03 | Compras | `proveedores` | ¿Qué proveedores concentran los montos más altos? |
| 04 | Contabilidad | `gastos` | ¿Qué área gasta más de lo normal? |
| 05 | Caja chica | `pagos_caja_chica` | ¿Quién retiró de más? (revela al culpable) |

**Elenco canónico** (ficticio; el nombre se escribe exactamente igual en todas las tablas, sin tildes, para que
`=`, `LIKE` y `ORDER BY` den el mismo resultado en SQLite y SQL Server):

| Nombre | Departamento | Rol narrativo |
|---|---|---|
| Carmen Salgado | Finanzas | Jefa de Finanzas, firma los reembolsos |
| Luis Navarro | Contabilidad | Contador, cuadra la caja chica |
| Rosa Quispe | Compras | Analista de compras |
| Marco Paredes | Ventas | Supervisor de ventas, viaja mucho |
| Elena Rojas | Gerencia | Gerente general, encarga la investigación |
| Diego Torres | Transporte | Coordinador de reparto |
| Ana Mendoza | Personal | Jefa de Personal |
| Jorge Vargas | Finanzas | Cajero, custodia la caja chica |

- **Departamentos válidos:** `Gerencia`, `Finanzas`, `Contabilidad`, `Compras`, `Ventas`, `Personal`, `Transporte`.
- Se pueden añadir personajes secundarios con nombres ficticios sin tildes. Prohibido usar empresas reales o
  personas públicas.
- **El culpable se decide en la Fase 4** y solo se revela en `narrative.closingEs` del #05. Las diligencias de
  01–04 deben dejar sospechas verificables en los datos (sin necesidad de JOIN: el mismo nombre en varias tablas).

## 4. Manual de Campo (lección previa)
Plantilla obligatoria, en este orden; lectura de **2 minutos o menos**:

1. **Título** (`manual.titleEs`): verbo + concepto. "Filtrando pistas con WHERE".
2. **Concepto clave** (`manual.conceptEs`): 1–2 frases. Qué hace la cláusula y para qué sirve al detective.
3. **Anatomía de la sintaxis** (`manual.syntax`): una consulta corta (3–4 líneas) y de 2 a 4 entradas
   `KEYWORD → función` en español: `WHERE → Filtra filas según una condición`.
4. **Tabla de evidencia** (`manual.evidence`): 3–6 filas inventadas pero coherentes con el universo. Se marcan
   las filas que coinciden (`match: true` → la UI muestra `√ COINCIDE`) o las columnas elegidas
   (`highlightColumns`, para SELECT). Debe ser exactamente el resultado de aplicar la consulta de la anatomía.
5. **`[ NOTA T-SQL ]`** (`manual.tsqlNote`, opcional): solo si la cláusula se comporta distinto en SQL Server
   (ver §7). Máximo 2 frases.

Ejemplo de concepto: "Usa `WHERE` para quedarte solo con las filas que cumplen una condición. Todo lo demás es ruido."

## 5. Expedientes y diligencias
- **2 o 3 diligencias** por expediente, en orden de dificultad. Duración total del expediente: 5–10 minutos.
- **Un concepto nuevo por diligencia.** D1 aplica la cláusula foco en su forma mínima; D2 agrega una variante;
  D3 (si existe) combina lo anterior. Solo se usan cláusulas ya vistas en este expediente o en los anteriores.
- Cada diligencia avanza la historia: el objetivo empieza con una línea de contexto y termina con la orden.
- **Objetivos inequívocos.** El validador compara por contenido, así que el objetivo debe decir:
  - exactamente qué columnas se piden y en qué orden se listan (aunque el orden de columnas no se valide);
  - si se esperan filas únicas (`DISTINCT`);
  - el criterio de orden completo cuando `requireOrder: true` ("de mayor a menor monto; si empatan, por nombre");
  - los valores literales exactos que hay que usar (`'Finanzas'`, `5000`).
- Si se pide un alias (`AS`), el objetivo lo nombra literalmente: "renombra `nombre` como `empleado`".
- Columnas del `ORDER BY` siempre presentes en el `SELECT` (lo exige el contrato de `orderBy`).

| Bien | Mal |
|---|---|
| "Muestra `nombre` y `monto` de las transacciones de `'Compras'` mayores a S/ 5,000.00." | "Busca las transacciones grandes de Compras." |
| "Ordénalas de mayor a menor `monto`." | "Ordénalas bien." |

## 6. Pistas
- **P1 conceptual** (`type: "conceptual"`): qué cláusula usar y por qué, en 1–2 frases. Sin escribir la consulta.
  "Necesitas descartar filas: eso lo hace `WHERE`. Combina dos condiciones con `AND`."
- **P2 estructural** (`type: "structural"`): la consulta solución con 1 a 3 huecos `___`. Nunca la respuesta
  completa. Al rellenar los huecos debe resultar `expectedQuery` (lo verifica el validador de niveles).
  "`SELECT nombre, monto FROM transacciones WHERE departamento = 'Compras' AND ___ > ___`"
- Las pistas solo mencionan columnas y tablas que existen en el expediente.

## 7. Compatibilidad SQLite vs. SQL Server (notas para `[ NOTA T-SQL ]`)
SQLite ejecuta; el curso enseña SQL Server. Todo el contenido usa el subconjunto común (sql-safety §2).

| Tema | Comportamiento | Regla de contenido | Texto sugerido para `[ NOTA T-SQL ]` |
|---|---|---|---|
| `AVG` | En SQL Server, `AVG` sobre `INT` trunca (`AVG` de 1 y 2 = 1) | `AVG` solo sobre columnas `REAL` | "En SQL Server, `AVG` sobre enteros trunca el resultado. Aquí los montos son decimales." |
| Alias en `WHERE`/`GROUP BY`/`HAVING` | SQLite los acepta; SQL Server no (el alias nace después) | Repetir la expresión, nunca el alias | "En SQL Server no puedes usar el alias en `WHERE`: repite la columna o la expresión." |
| `LIMIT` vs. `TOP` | SQLite usa `LIMIT n` al final; SQL Server usa `SELECT TOP n` | **Ninguno** en consultas, pistas ni fichas | (Manual de ORDER BY) "Para quedarte con las primeras filas, SQL Server usa `TOP` y otros motores `LIMIT`. En estos expedientes no los necesitas." |
| GROUP BY suelto | SQLite acepta columnas sin agregar fuera del `GROUP BY` | Toda columna no agregada va en `GROUP BY` | "En SQL Server, toda columna del `SELECT` debe estar en `GROUP BY` o dentro de un agregado." |
| Comillas | SQLite acepta `"texto"`; SQL Server lo interpreta como identificador | Solo comillas simples | "En SQL Server los textos van entre comillas simples." |
| Mayúsculas en `=`/`LIKE` | SQLite: `=` distingue mayúsculas, `LIKE` no (ASCII). SQL Server (CI): ninguno distingue | Sin valores que difieran solo por mayúsculas; patrones `LIKE` sin tildes | — |
| Orden de textos | Las colaciones difieren con tildes y mayúsculas | Ordenar solo por textos con capitalización uniforme y sin tildes | — |
| `NULL` en `ORDER BY` | Ambos ponen `NULL` primero en `ASC` | Se permite, pero el objetivo lo menciona | — |
| Tipos | `TEXT` de SQL Server no admite `=` ni `ORDER BY` | DDL con `INTEGER`, `VARCHAR(n)` y `REAL` | — |
| Otros prohibidos | `||`, `[col]`, `N'..'`, funciones exclusivas | No usar | — |

**Recomendación para la Fase 2 (no es contrato todavía):** si el jugador escribe `LIMIT`, aceptar la ejecución con un
warning sin costo y `[ NOTA T-SQL ]` ("En SQL Server se usa `TOP`"); si escribe `TOP` (error de sintaxis en SQLite),
traducir el error a "Esta terminal usa SQLite: `TOP` no existe aquí. En estos expedientes no lo necesitas." Requiere
aprobación y actualizar `sql-safety.md` antes de implementarlo.

## 8. Checklist de revisión de un expediente
- [ ] Manual con las 5 partes en orden, lectura ≤ 2 min, evidencia coherente con la consulta de la anatomía.
- [ ] 2–3 diligencias, un concepto nuevo por diligencia, solo cláusulas de la Sección 2 ya vistas.
- [ ] Cada objetivo nombra columnas, literales, unicidad y orden; nada queda a interpretación.
- [ ] P1 sin código; P2 con 1–3 `___` y consistente con `expectedQuery`.
- [ ] Keywords en inglés y mayúsculas; identificadores en español sin tildes; montos `S/` con 2 decimales.
- [ ] Solo personajes del elenco o secundarios ficticios; nombres idénticos entre tablas.
- [ ] Sin tokens prohibidos (§7); `AVG` solo sobre `REAL`; `ORDER BY` sobre columnas seleccionadas.
- [ ] `node scripts/validate-levels.mjs` en verde.
