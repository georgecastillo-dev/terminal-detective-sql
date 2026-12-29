# AGENTS.md — Terminal Detective: SQL Noir (v1.0)

PWA offline (HTML5 + CSS3 + JavaScript ES2023 puro + sql.js/WASM) para practicar a diario
la Sección 2 de SQL (SELECT & FROM, WHERE, ORDER BY, GROUP BY, caso integrador) en celular y laptop.
Alcance aprobado: `docs/PRD.md`. Si algo no está en el PRD, **no se construye**: pregunta.

## Principios innegociables (Manifiesto PMO)
1. **Primero la especificación, después el código.** PRD, contratos y reglas antes de código productivo.
2. **Pruebas, no promesas.** Una fase se cierra con `node --test` en verde, el validador de niveles en verde
   y una auditoría en el navegador a 390px y 1440px sin errores en consola.
3. **Capas estrictas** `UI → State → Engine` (ver `.agents/rules/architecture.md`).
4. **Cero dependencias en tiempo de ejecución** salvo `sql.js`. Sin frameworks, sin build obligatorio, sin CDNs.
5. **Una fase por hilo.** Gobernanza → Contenido/Contrato → Engine+State → UI → Niveles → Auditoría/PWA.

## Estructura del repositorio (la raíz se publica tal cual en GitHub Pages)
```
index.html              # Punto de entrada único (raíz = alcance del Service Worker)
manifest.json           # PWA standalone
sw.js                   # Service Worker cache-first (precarga WASM, fuentes, niveles)
src/
  engine/               # Lógica pura: sql-runner.js, query-validator.js, dialect-guard.js, error-translator.js
  state/                # game-store.js (estado, vidas, pistas, racha, rangos, persistencia)
  ui/                   # Vistas y componentes DOM (lesson-view, terminal-view, chip-keyboard...)
  styles/               # tokens.css (SQL Noir 1988) + layout.css (mobile-first)
  data/levels/          # 01-select-from.json … 05-caso-integrador.json
vendor/sql.js/          # sql-wasm.js + sql-wasm.wasm (copiados desde node_modules, versionados)
assets/fonts/           # IBM Plex Mono + Inter en woff2 (locales, nunca Google Fonts)
assets/icons/           # Íconos PWA y SVG en línea de la UI
scripts/                # validate-levels.mjs, copy-vendor.mjs
tests/                  # *.test.js con node:test (engine, state, levels)
docs/                   # PRD.md, level-schema.md, stitch-reference/ (solo referencia)
.agents/                # rules/, skills/, workflows/
```

## Reglas activas
| Archivo | Activación | Resumen |
|---|---|---|
| `.agents/rules/architecture.md` | siempre | Capas, contratos, prohibición de DOM en engine/state, offline |
| `.agents/rules/design-system.md` | siempre | Tokens 1988, estética plana, táctil 390px, escritorio desde 1024px |
| `.agents/rules/sql-safety.md` | según el caso | Solo SELECT, sandbox, compatibilidad T-SQL, validador, vidas |

## Skills (se cargan cuando se necesitan)
- `.agents/skills/sql-pedagogy-noir/` — Manual de Campo en español, keywords en inglés, casos noir. *(Fase 1)*
- `.agents/skills/mobile-touch-ux/` — ergonomía 390px, fichas, pestañas, teclado del sistema. *(Fase 1)*
- `.agents/skills/code-review-sql/` — revisión de niveles y consultas solución. *(Fase 1)*

## Contratos clave (congelados en el PRD; cambiarlos requiere aprobación)
- `runQuery(db, sql) → { ok, columns, rows, error?: { code, messageEs }, warnings[] }`
- `validate(result, diligence) → { verdict: 'correct'|'wrong'|'invalid', diagnosticsEs[] }`
- `store.dispatch(action)` / `store.subscribe(fn)`; el estado es serializable (JSON).
- Persistencia: una sola clave en `localStorage`: `td_sql_v1` (con `schemaVersion`).
- Contenido de los niveles: `docs/level-schema.md` (Fase 1). Los niveles son datos, no código.

## Reglas de juego (resumen; detalle en el PRD §5)
- Universo: una empresa ficticia (Grupo Meridiano S.A.C.), 1 tabla por expediente, montos en soles (`S/`).
- Cada expediente tiene 2 o 3 **diligencias** (consultas validadas en orden). Integridad: 3 por expediente, compartida.
- **Solo** una consulta que se ejecuta pero da un resultado incorrecto cuesta 1.
  Los errores de sintaxis, las sentencias bloqueadas y las violaciones de T-SQL no cuestan vida.
- Con 0 de Integridad: `CASO COMPROMETIDO` → vuelve a la diligencia 1 (consulta vacía, 3 vidas). Sin bloqueo.
- Pistas por diligencia: P1 conceptual y P2 estructural (`___`). Estrellas 3★/2★/1★ según la diligencia con más pistas.
- Rango por suma de las mejores estrellas: Aprendiz 0–5 · Detective Jr 6–10 · Inspector SQL 11–15.
- Racha: días calendario locales consecutivos con al menos un caso resuelto (repetir uno ya resuelto cuenta).
- Los casos se desbloquean en orden 01 → 05.

## Comandos
```
npm test                         # node --test tests/
node scripts/validate-levels.mjs # valida cada nivel JSON contra el contrato y sql.js
npm run dev                      # servidor estático local (sin build)
```
El workflow `/run-sql-suite` ejecuta ambos; el hook `pre-commit` también.

## Definición de terminado (cada fase)
- [ ] Pruebas y validador de niveles al 100% en verde (pega la salida como evidencia).
- [ ] `src/engine/` y `src/state/` sin `document`, `window` ni `localStorage` directo (lo revisa una prueba).
- [ ] Auditoría en el navegador a 390×844 y 1440×900: sin errores en consola y sin scroll horizontal.
- [ ] Ninguna petición de red a terceros (CDN, fuentes, analítica).
- [ ] Documentación actualizada si cambió un contrato.

## Prohibido
- Tailwind CDN, Google Fonts, Material Symbols remotos o cualquier recurso remoto (los HTML de Stitch los usan:
  **tradúcelos** a `tokens.css`, no los copies).
- Degradados, glow, blur, transparencias o sombras (salvo la sombra de tecla `2px 2px 0 #000` en el botón principal).
- Ejecutar SQL del jugador fuera del sandbox, o cualquier sentencia que no sea SELECT.
- `innerHTML` con datos del jugador o de los resultados (usa `textContent`).
- Fuera del alcance de v1.0: cuentas, backend, rankings globales, JOIN, subconsultas, funciones de ventana.

## Idioma y tono
UI y documentación en español neutro con tono noir ("pistas", "sospechoso", "expediente").
Keywords SQL en INGLÉS y MAYÚSCULAS. Las acciones van entre corchetes: `[ ▶ EJECUTAR QUERY ]`.
Código e identificadores en inglés; comentarios breves en español.
