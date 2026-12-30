# Contrato de niveles — `src/data/levels/*.json`

| Campo | Valor |
|---|---|
| Estado | **CONGELADO — Fase 1** (2026-12-29) |
| Versión del formato | `levelSchemaVersion: 1` |
| Lo consumen | `src/main.js` (carga), `src/engine/` (`createDatabase`, `runQuery`, `validate`), `src/state/`, `src/ui/`, `scripts/validate-levels.mjs`, `sw.js` (precarga) |
| Redacción del contenido | `.agents/skills/sql-pedagogy-noir/SKILL.md` |

Cambiar este contrato requiere aprobación, actualizar el PRD si afecta reglas de negocio, subir
`levelSchemaVersion` y adaptar las pruebas y `validate-levels.mjs`. **Los niveles son datos, no código.**

## 1. Archivos
- Un archivo por expediente, UTF-8, sin BOM: `01-select-from.json`, `02-where.json`, `03-order-by.json`,
  `04-group-by.json`, `05-caso-integrador.json`.
- El prefijo numérico del archivo es igual a `id` y define `order`. La app conoce la lista de archivos por una
  constante en `src/main.js` (la misma que precarga `sw.js`); no hay índice JSON aparte.

## 2. Estructura general
```text
Level
├── levelSchemaVersion   1
├── id, order, slug, titleEs, clauseFocus[], estimatedMinutes
├── narrative            { briefingEs, closingEs }
├── manual               { refCode, titleEs, conceptEs, syntax, evidence, tsqlNote? }
├── database             { tables[], ddl[], dml[] }
└── diligences[2..3]     { id, objectiveEs, requiredClauses[], suggestedChips, hints[2], expectedQuery,
                           requireOrder, orderBy[] }
```
No se permiten campos adicionales en ningún nivel del objeto (el validador los rechaza).

## 3. Campos

### 3.1 Metadatos
| Campo | Tipo | Oblig. | Restricciones |
|---|---|---|---|
| `levelSchemaVersion` | integer | sí | `1` |
| `id` | string | sí | `"01"`…`"05"`; igual al prefijo del archivo |
| `order` | integer | sí | 1–5; igual a `Number(id)`. Define el desbloqueo secuencial |
| `slug` | string | sí | kebab-case ASCII; igual al resto del nombre del archivo (`select-from`) |
| `titleEs` | string | sí | 4–60 caracteres. Título del expediente ("Nómina bajo sospecha") |
| `clauseFocus` | string[] | sí | 1–4 valores del vocabulario de §4. Se muestra en el mapa |
| `estimatedMinutes` | integer | sí | 5–10 |
| `narrative.briefingEs` | string | sí | 1–3 frases; abre el expediente en el mapa y en la pestaña CASO |
| `narrative.closingEs` | string | sí | 1–3 frases; se muestra en CASO CERRADO (en el #05 revela al culpable) |

### 3.2 `manual` — Manual de Campo
| Campo | Tipo | Oblig. | Restricciones |
|---|---|---|---|
| `refCode` | string | sí | `"REF-01"`…`"REF-05"` |
| `titleEs` | string | sí | ≤ 60 caracteres |
| `conceptEs` | string | sí | 1–2 frases, ≤ 280 caracteres |
| `syntax.query` | string | sí | Consulta de ejemplo; mismas restricciones de dialecto que `expectedQuery` (§5). Saltos de línea con `\n` |
| `syntax.anatomy` | `{ keyword, functionEs }[]` | sí | 2–4 entradas; `keyword` del vocabulario de §4 y presente en `syntax.query` |
| `evidence.captionEs` | string | sí | Título de la tabla ("Resultado en evidencia") |
| `evidence.columns` | `{ name, type }[]` | sí | 2–4 columnas; `type` ∈ `"number" \| "text" \| "money"` (solo afecta el formato de la UI) |
| `evidence.rows` | `{ values, match? }[]` | sí | 3–6 filas; `values.length` = número de columnas; `match: true` marca `√ COINCIDE` |
| `evidence.highlightColumns` | string[] | no | Columnas resaltadas (lecciones de `SELECT`). Debe haber al menos una fila con `match` o una columna resaltada |
| `tsqlNote` | string | no | ≤ 2 frases. Se muestra como `[ NOTA T-SQL ]` |

Las tablas de evidencia son ilustrativas (no se ejecutan); deben coincidir con lo que haría `syntax.query`.

### 3.3 `database` — DDL/DML SQLite (compatible con SQL Server)
| Campo | Tipo | Oblig. | Restricciones |
|---|---|---|---|
| `tables` | `Table[]` | sí | Exactamente 1 tabla principal (sin JOIN en v1.0) |
| `tables[].name` | string | sí | `snake_case` ASCII en minúsculas |
| `tables[].descriptionEs` | string | sí | 1 frase para la pestaña TABLAS |
| `tables[].columns` | `{ name, type, descriptionEs, money? }[]` | sí | En el mismo orden que el `CREATE TABLE`. `type` = tipo declarado tal cual en el DDL |
| `ddl` | string[] | sí | Solo `CREATE TABLE`, una sentencia por elemento |
| `dml` | string[] | sí | Solo `INSERT INTO t (cols…) VALUES (…), (…)`; una sentencia por elemento; ≤ 1000 filas por sentencia |

**Tipos permitidos en el DDL** (funcionan igual en SQLite y SQL Server):

| Uso | Tipo declarado | Notas |
|---|---|---|
| Identificadores y cantidades enteras | `INTEGER` | `PRIMARY KEY` permitido |
| Textos | `VARCHAR(n)` | Afinidad TEXT en SQLite. **`TEXT` está prohibido**: en SQL Server no admite `=`, `ORDER BY` ni `GROUP BY` |
| Fechas | `VARCHAR(10)` | ISO `YYYY-MM-DD` |
| Montos en soles | `REAL` | 2 decimales; `money: true` en `tables[].columns` para mostrar `S/` en TABLAS |

`NOT NULL` y `PRIMARY KEY` están permitidos; nada más (sin `DEFAULT`, `CHECK`, `AUTOINCREMENT`, índices ni vistas).
Se permiten `NULL` en columnas sin `NOT NULL` cuando la diligencia los enseña (`IS NULL`).

### 3.4 `diligences` — 2 o 3, en orden
| Campo | Tipo | Oblig. | Restricciones |
|---|---|---|---|
| `id` | string | sí | `"<id>-D<n>"` con n = 1, 2, 3 consecutivos (`"02-D3"`) |
| `objectiveEs` | string | sí | ≤ 300 caracteres; nombra columnas, literales, unicidad y orden (skill §5) |
| `requiredClauses` | string[] | sí | ≥ 1 valor del vocabulario de §4; todos presentes en `expectedQuery` |
| `suggestedChips.keywords` | string[] | sí | Valores del vocabulario de §4 (cláusulas, operadores lógicos, agregados) |
| `suggestedChips.operators` | string[] | sí | Subconjunto de `* , ( ) = <> < > <= >= % _` (puede ser `[]`) |
| `suggestedChips.literals` | string[] | sí | Literales tal como se insertan: `'Finanzas'`, `5000`, `'%caja%'` (puede ser `[]`) |
| `suggestedChips.aliases` | string[] | sí | Identificadores para `AS` que no están en el esquema (`empleado`); puede ser `[]` |
| `hints` | `Hint[2]` | sí | Exactamente 2, en orden: `{ "type": "conceptual", "textEs" }`, `{ "type": "structural", "textEs" }` |
| `expectedQuery` | string | sí | Consulta solución (§5) |
| `requireOrder` | boolean | sí | `true` si el orden de filas se valida |
| `orderBy` | `{ column, direction }[]` | sí | `[]` si `requireOrder: false`; ≥ 1 si `true`. `column` = nombre de una columna **en la salida de `expectedQuery`** (alias incluido); `direction` ∈ `"ASC" \| "DESC"`; mismas columnas y en el mismo orden que el `ORDER BY` de `expectedQuery` |

Las fichas de tablas y columnas **no** se declaran: la UI las genera desde `database.tables`. Los números se pueden
escribir con el mini-teclado, aunque se recomienda incluirlos en `literals` como valores sugeridos.

## 4. Vocabulario de cláusulas
Valores válidos en `clauseFocus`, `requiredClauses`, `manual.syntax.anatomy[].keyword` y `suggestedChips.keywords`:

```text
SELECT  *  AS  DISTINCT  FROM  WHERE  AND  OR  NOT  IN  BETWEEN  LIKE  IS NULL  IS NOT NULL
ORDER BY  ASC  DESC  GROUP BY  HAVING  COUNT  SUM  AVG  MIN  MAX
```
Detección (validador del juego y de niveles): léxica, sin distinguir mayúsculas, fuera de strings y comentarios;
las de varias palabras aceptan cualquier espacio intermedio; `COUNT`…`MAX` exigen `(` a continuación; `IS NULL` no
se cumple con `IS NOT NULL`; `*` cuenta como `SELECT *` o `COUNT(*)`.

## 5. Reglas de `expectedQuery` (y de `manual.syntax.query`)
- Una sola sentencia `SELECT`, `;` final opcional, ≤ 2.000 caracteres, sobre la tabla del expediente.
- Solo cláusulas de §4. Prohibido: `LIMIT`, `TOP`, `||`, `[col]`, `N'..'`, comillas dobles, `JOIN`, subconsultas,
  funciones de ventana, funciones exclusivas de un motor, alias en `WHERE`/`GROUP BY`/`HAVING`.
- Toda columna no agregada del `SELECT` está en `GROUP BY`; `AVG` solo sobre columnas `REAL`.
- Devuelve al menos 1 fila. Las columnas de `ORDER BY` están en el `SELECT`.
- Debe ejecutarse sin cambios en SQL Server (evidencia en el README, PRD §10).

## 6. Del JSON al validador
`validate(result, diligence)` (contrato en `architecture.md`) recibe un objeto construido en tiempo de ejecución:
```js
const db = createDatabase(SQL, level);                     // ddl + dml en una base limpia
const expectedResult = runQuery(db, diligence.expectedQuery); db.close();
validate(playerResult, {
  expectedResult,                                          // NO se guarda en el JSON
  requiredClauses: diligence.requiredClauses,
  requireOrder: diligence.requireOrder,
  orderBy: diligence.orderBy                               // columnas de la salida esperada
});
```
El validador ubica cada `orderBy[].column` en la salida esperada y, por el emparejamiento por contenido, en la del
jugador; los empates en esas columnas no penalizan.

## 7. Reglas que verifica `scripts/validate-levels.mjs`
**Forma**
1. JSON válido con exactamente los campos de §3 y sus tipos; sin campos extra.
2. `id`, `order` y `slug` coinciden con el nombre del archivo; ids de diligencias consecutivos.
3. 2–3 diligencias; exactamente 2 pistas (conceptual, estructural); la estructural contiene 1–3 `___`.

**Base de datos**
4. `ddl` y `dml` se ejecutan sin error en sql.js; solo `CREATE TABLE` / `INSERT`.
5. `database.tables` coincide con `PRAGMA table_info` (nombres, orden y tipos declarados); ningún tipo `TEXT`.
6. Ninguna columna de texto tiene valores que difieran solo por mayúsculas.

**Consultas**
7. Cada `expectedQuery` y `manual.syntax.query` pasa el `dialect-guard` y la lista de prohibidos de §5, y
   `expectedQuery` devuelve ≥ 1 fila.
8. `requiredClauses` ⊆ cláusulas detectadas en `expectedQuery`; `AVG` solo sobre columnas `REAL`.
9. Si `requireOrder`: `orderBy` no vacío, cada `column` existe en la salida y coincide con el `ORDER BY` de la consulta.
   Si no: `orderBy` es `[]`.
10. Patrones `LIKE` sin tildes.

**Pistas y fichas**
11. Pistas y fichas solo mencionan columnas y tablas existentes (los identificadores fuera de keywords y literales
    deben estar en el esquema o en `aliases`).
12. **Esqueleto consistente:** reemplazando cada `___` de la P2 por "cualquier texto no vacío", la P2 coincide con
    `expectedQuery` (comparación sin distinguir espacios ni el `;` final).
13. **Resoluble en BLOQUES:** cada token de `expectedQuery` (excepto el `;` final) está cubierto por
    `suggestedChips` (keywords, operators, literals, aliases), por el nombre de la tabla o de una columna, o es un
    número (mini-teclado).

## 8. Ejemplo completo (expediente 01, contenido provisional hasta la Fase 4)
```json
{
  "levelSchemaVersion": 1,
  "id": "01",
  "order": 1,
  "slug": "select-from",
  "titleEs": "Nómina bajo sospecha",
  "clauseFocus": ["SELECT", "FROM", "AS"],
  "estimatedMinutes": 6,
  "narrative": {
    "briefingEs": "Falta dinero en la caja chica de Grupo Meridiano S.A.C. La gerencia te entrega la nómina completa. Empieza por conocer a cada persona.",
    "closingEs": "La nómina está en tus manos. Dos nombres de Finanzas tienen acceso directo a la caja chica. El rastro sigue en las transacciones."
  },
  "manual": {
    "refCode": "REF-01",
    "titleEs": "Leyendo el expediente con SELECT y FROM",
    "conceptEs": "Usa SELECT para elegir qué columnas ver y FROM para indicar de qué tabla salen. Pide solo lo que necesitas: el resto es ruido.",
    "syntax": {
      "query": "SELECT nombre, cargo\nFROM empleados;",
      "anatomy": [
        { "keyword": "SELECT", "functionEs": "Elige las columnas que quieres ver" },
        { "keyword": "FROM", "functionEs": "Indica la tabla de origen" }
      ]
    },
    "evidence": {
      "captionEs": "Resultado en evidencia",
      "columns": [
        { "name": "nombre", "type": "text" },
        { "name": "departamento", "type": "text" },
        { "name": "cargo", "type": "text" }
      ],
      "rows": [
        { "values": ["Carmen Salgado", "Finanzas", "Jefa de Finanzas"] },
        { "values": ["Jorge Vargas", "Finanzas", "Cajero"] },
        { "values": ["Rosa Quispe", "Compras", "Analista de compras"] }
      ],
      "highlightColumns": ["nombre", "cargo"]
    }
  },
  "database": {
    "tables": [
      {
        "name": "empleados",
        "descriptionEs": "Nómina vigente de Grupo Meridiano S.A.C.",
        "columns": [
          { "name": "id", "type": "INTEGER", "descriptionEs": "Código del empleado" },
          { "name": "nombre", "type": "VARCHAR(60)", "descriptionEs": "Nombre completo" },
          { "name": "departamento", "type": "VARCHAR(30)", "descriptionEs": "Área donde trabaja" },
          { "name": "cargo", "type": "VARCHAR(40)", "descriptionEs": "Puesto" },
          { "name": "fecha_ingreso", "type": "VARCHAR(10)", "descriptionEs": "Fecha de ingreso (AAAA-MM-DD)" },
          { "name": "sueldo", "type": "REAL", "descriptionEs": "Sueldo mensual en soles", "money": true }
        ]
      }
    ],
    "ddl": [
      "CREATE TABLE empleados (id INTEGER PRIMARY KEY, nombre VARCHAR(60) NOT NULL, departamento VARCHAR(30) NOT NULL, cargo VARCHAR(40) NOT NULL, fecha_ingreso VARCHAR(10) NOT NULL, sueldo REAL NOT NULL)"
    ],
    "dml": [
      "INSERT INTO empleados (id, nombre, departamento, cargo, fecha_ingreso, sueldo) VALUES (1, 'Elena Rojas', 'Gerencia', 'Gerente general', '2015-02-02', 18500.00), (2, 'Carmen Salgado', 'Finanzas', 'Jefa de Finanzas', '2019-03-11', 9800.00), (3, 'Jorge Vargas', 'Finanzas', 'Cajero', '2023-08-21', 3200.00), (4, 'Luis Navarro', 'Contabilidad', 'Contador', '2018-06-04', 6400.00), (5, 'Rosa Quispe', 'Compras', 'Analista de compras', '2021-01-18', 4700.00), (6, 'Marco Paredes', 'Ventas', 'Supervisor de ventas', '2020-10-05', 5900.00), (7, 'Diego Torres', 'Transporte', 'Coordinador de reparto', '2022-04-25', 4100.00), (8, 'Ana Mendoza', 'Personal', 'Jefa de Personal', '2017-09-13', 7600.00)"
    ]
  },
  "diligences": [
    {
      "id": "01-D1",
      "objectiveEs": "Antes de sospechar de alguien, revisa la nómina completa. Muestra todas las columnas de la tabla empleados.",
      "requiredClauses": ["SELECT", "*", "FROM"],
      "suggestedChips": { "keywords": ["SELECT", "FROM"], "operators": ["*"], "literals": [], "aliases": [] },
      "hints": [
        { "type": "conceptual", "textEs": "SELECT elige columnas y FROM dice de qué tabla. El asterisco significa todas las columnas." },
        { "type": "structural", "textEs": "SELECT ___ FROM ___;" }
      ],
      "expectedQuery": "SELECT * FROM empleados;",
      "requireOrder": false,
      "orderBy": []
    },
    {
      "id": "01-D2",
      "objectiveEs": "La gerencia quiere una lista limpia. Muestra solo nombre y cargo de cada empleado, y renombra nombre como empleado.",
      "requiredClauses": ["SELECT", "AS", "FROM"],
      "suggestedChips": { "keywords": ["SELECT", "AS", "FROM"], "operators": [","], "literals": [], "aliases": ["empleado"] },
      "hints": [
        { "type": "conceptual", "textEs": "Lista las columnas separadas por comas y usa AS para darle otro nombre a una columna en el resultado." },
        { "type": "structural", "textEs": "SELECT nombre AS ___, ___ FROM empleados;" }
      ],
      "expectedQuery": "SELECT nombre AS empleado, cargo FROM empleados;",
      "requireOrder": false,
      "orderBy": []
    }
  ]
}
```

Ejemplo de diligencia con orden estricto (fragmento, expediente 03):
```json
{
  "expectedQuery": "SELECT nombre, monto_total FROM proveedores WHERE rubro = 'Transporte' ORDER BY monto_total DESC, nombre ASC;",
  "requireOrder": true,
  "orderBy": [
    { "column": "monto_total", "direction": "DESC" },
    { "column": "nombre", "direction": "ASC" }
  ]
}
```
