---
trigger: always_on
description: Arquitectura en capas UI → State → Engine, contratos, estructura offline y pruebas para Terminal Detective.
---

# Regla: Arquitectura

## Capas y dirección de dependencias
```
src/ui/  ──►  src/state/  ──►  src/engine/  ──►  vendor/sql.js
   ▲              │
   └── subscribe ─┘
```
- **engine/** (puro): ejecuta SQL en sql.js, revisa dialecto y seguridad, compara resultados y traduce errores.
  No importa nada de `state/` ni de `ui/`. No usa `document`, `window`, `localStorage`, `fetch` ni timers.
  Recibe la fábrica `SQL` (sql.js ya inicializado) por inyección; así se puede probar en Node.
- **state/** (puro): `game-store.js` con `dispatch(action)`, `getState()`, `subscribe(fn)`.
  Reducer puro + efectos aislados. La persistencia se inyecta como un adaptador `{ load(), save(json) }`
  (en el navegador envuelve `localStorage`; en las pruebas es un mock en memoria). El reloj también se inyecta
  (`now()`) para probar la racha diaria.
- **ui/**: único lugar con DOM. Renderiza a partir del estado y despacha acciones. No ejecuta SQL directamente
  ni modifica el estado por fuera del store.
- **Composición** en `src/main.js`: carga sql.js/WASM, crea el store, monta las vistas y registra `sw.js`.

## Contratos (congelados; cambiarlos requiere actualizar el PRD y las pruebas)
- `createDatabase(SQL, level) → db` — DDL/DML del nivel en una base nueva en memoria.
- `runQuery(db, sql) → { ok, columns: string[], rows: any[][], error?: { code, messageEs }, warnings: string[] }`
  - `error.code` ∈ `BLOCKED_STATEMENT | MULTI_STATEMENT | SYNTAX | NO_SUCH_COLUMN | NO_SUCH_TABLE | TSQL_INCOMPATIBLE | EMPTY | UNKNOWN`
- `validate(result, diligence) → { verdict: 'correct'|'wrong'|'invalid', diagnosticsEs: string[] }`
  (`diligence` = `{ expectedResult, requiredClauses, requireOrder, orderBy }` de una diligencia del nivel)
- Acciones mínimas del store: `OPEN_CASE, START_INVESTIGATION, SET_INPUT_MODE, SET_TAB, SUBMIT_RESULT,
  USE_HINT, RESET_CASE, ACK_COMPROMISED`. `SUBMIT_RESULT` con `correct` avanza a la siguiente diligencia o cierra
  el expediente.
- Estado serializable (JSON). Clave única `td_sql_v1` con `schemaVersion`; si la versión no coincide, se migra
  o se reinicia sin romper la app.

## Ciclo de vida de la base
- Una base por intento: antes de cada ejecución se crea una base limpia desde el nivel y se cierra después
  (`db.close()`). El jugador nunca ve los cambios de un intento anterior.
- La inicialización de sql.js ocurre una sola vez por sesión. Su WASM se carga desde `vendor/sql.js/` con
  `locateFile` relativo (nunca desde un CDN).

## Offline y PWA
- `index.html`, `sw.js` y `manifest.json` viven en la **raíz** (el alcance del Service Worker debe cubrir la app).
- Todas las rutas son relativas (`./`), para que funcione en el subpath de GitHub Pages.
- Precarga en `sw.js`: HTML, CSS, JS, `vendor/sql.js/*`, `assets/fonts/*`, íconos y `src/data/levels/*.json`.
  Estrategia cache-first con caché versionada (`td-sql-v1-<hash|fecha>`) y limpieza de cachés viejas al activar.
- Ninguna petición a terceros en tiempo de ejecución.

## Pruebas (node:test, sin dependencias de prueba extra)
- `tests/engine.test.js`: SELECT válido, bloqueo de sentencias, varias sentencias, traducción de errores,
  la guardia de GROUP BY de T-SQL, el validador con `requireOrder` true/false, columnas en otro orden y tolerancia numérica.
- `tests/state.test.js`: vidas, CASO COMPROMETIDO, pistas → estrellas, rango, racha con reloj inyectado,
  desbloqueo secuencial, persistencia y migración.
- `tests/architecture.test.js`: un análisis estático que falla si `src/engine/**` o `src/state/**` contienen
  `document`, `window`, `localStorage`, `navigator` o importan algo de `src/ui/`.
- `scripts/validate-levels.mjs`: contrato JSON y, por cada nivel, que `expectedQuery` se ejecute, devuelva al
  menos una fila, sea compatible con T-SQL y que las pistas/fichas solo mencionen columnas existentes.

## Estilo de código
- Módulos ES (`type: module`), funciones pequeñas y puras, sin clases salvo que sean necesarias.
- Sin `innerHTML` con datos dinámicos; construir nodos con `textContent`.
- Archivos de menos de ~300 líneas; si crecen, se dividen por responsabilidad.
