# PRD — Terminal Detective: SQL Noir (v1.0)

| Campo | Valor |
|---|---|
| Estado | **APROBADO — Fase 0 cerrada** (2026-12-29) |
| Responsable | George Castillo (PM & Tech Lead) |
| Insumos | `docs/Plan_Direccion_Terminal_Detective_SQL.pdf`, `docs/manifiesto_ingenieria_agentica_pmo.md`, `docs/stitch-reference/…/sql_noir_1988_design_system.md`, sesión `/grill-me` (3 rondas) |

## 1. Problema y objetivo
El curso de SQL (Udemy, SQL Server) no tiene subtítulos en español y practicar requiere encender la laptop.
**Objetivo:** una PWA instalable y 100% offline que convierte la Sección 2 en 5 expedientes detectivescos de
5 a 10 minutos, jugables con el pulgar en el celular y con teclado en la laptop, que ejecutan SQL real.

**Métricas de éxito de v1.0**
- El usuario resuelve los 5 expedientes en un celular real en modo avión.
- La sesión diaria (Manual + expediente) dura 10 minutos o menos.
- Todas las consultas solución se pueden copiar a SSMS y funcionan sin cambios (compatibilidad T-SQL).
- El Checklist de Cierre PMO (§10) se cumple al 100%.

## 2. Usuario
Un solo usuario hispanohablante que aprende SQL. Usa un iPhone/Android (390px) a diario y una laptop (1440px)
de forma ocasional. No hay cuentas ni otros usuarios.

## 3. Alcance v1.0
### Incluido
1. **Pantalla 0 — Mapa de expedientes:** los 5 casos con su estado, mejores estrellas, rango y racha.
2. **Pantalla 1 — Manual de Campo:** concepto en español, anatomía de la sintaxis (keyword en inglés → función),
   mini tabla de evidencia con las filas que coinciden resaltadas, `[ NOTA T-SQL ]` cuando aplique y
   `[ INICIAR INVESTIGACIÓN → ]`. Es obligatorio la primera vez; en las repeticiones se ofrece `[ SALTAR MANUAL ]`.
3. **Pantalla 2 — Terminal de Investigación:** HUD (expediente, diligencia `2/3`, Integridad, rango,
   `[ ? PISTA ]`), objetivo, esquema, consola y resultados. Layout automático (ver §6).
4. **Entrada híbrida:** modo BLOQUES (fichas) y modo TECLADO (textarea + barra de símbolos) con un selector
   `[ BLOQUES | TECLADO ]`. El modo elegido se recuerda.
5. **Motor SQL real** (sql.js/WASM en memoria) con sandbox, guardia de dialecto T-SQL y traducción de errores.
6. **Validador pedagógico** por resultados (§5.3).
7. **Progresión:** Integridad, diligencias, 2 pistas progresivas por diligencia, estrellas, rangos, racha diaria
   y desbloqueo secuencial.
8. **5 expedientes** con 2 o 3 diligencias cada uno sobre una sola empresa ficticia (§5.5).
9. **PWA:** manifest standalone, Service Worker cache-first, instalable en iOS, Android y escritorio.
10. **Calidad:** pruebas `node:test`, `validate-levels.mjs`, hook `pre-commit`, workflow `/run-sql-suite`.
11. **Despliegue:** GitHub Pages (Fase 5) y README con guía de uso e instalación.

### Cláusulas y operadores cubiertos (Sección 2)
`SELECT`, `*`, `AS`, `DISTINCT`, `FROM`, `WHERE` (`= <> < > <= >=`, `AND`, `OR`, `NOT`, `IN`, `BETWEEN`,
`LIKE` con `%` y `_`, `IS NULL`/`IS NOT NULL`), `ORDER BY` (`ASC`/`DESC`, varias columnas), `GROUP BY`,
`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `HAVING`.

### Excluido (explícito)
Cuentas o sincronización en la nube, backend o bases remotas, rankings globales, `JOIN`, subconsultas,
funciones de ventana, editor de niveles en la UI, sonido, i18n a otros idiomas, analítica y tema claro.
→ Se evalúa en el Hito v1.1 (Sección 3: JOIN) después de auditar la v1.0.

## 4. Flujo principal
```mermaid
flowchart LR
  A["Mapa de expedientes"] --> B["Manual de Campo"]
  B -->|"INICIAR INVESTIGACIÓN"| C["Terminal: diligencia N"]
  C -->|"EJECUTAR"| D{"Veredicto"}
  D -->|"invalid"| C
  D -->|"wrong (-1 Integridad)"| E{"Integridad = 0?"}
  E -->|"no"| C
  E -->|"sí"| F["CASO COMPROMETIDO: vuelve a la diligencia 1"] --> C
  D -->|"correct"| H{"¿Última diligencia?"}
  H -->|"no: N+1"| C
  H -->|"sí"| G["CASO CERRADO: estrellas, rango, racha"] --> A
```

## 5. Reglas de negocio
### 5.1 Compatibilidad SQLite ↔ SQL Server
| Decisión | Detalle |
|---|---|
| Política | Subconjunto ANSI común en todo el contenido; `[ NOTA T-SQL ]` cuando haya diferencias |
| GROUP BY suelto | Si SQLite lo acepta pero T-SQL falla → `invalid` (`TSQL_INCOMPATIBLE`), sin costo de vida |
| Comillas dobles en textos | Se permiten, con un warning sin costo ("En SQL Server usa comillas simples") |
| Alias en WHERE/GROUP BY/HAVING | SQLite los acepta y T-SQL no: warning sin costo con `[ NOTA T-SQL ]` |
| Mayúsculas/minúsculas | Los datos se diseñan para que `=` y `LIKE` den el mismo resultado en ambos motores (sin diferencias solo de mayúsculas, sin tildes en los patrones `LIKE`) |
| `AVG` | Solo sobre columnas `REAL` (en SQL Server, `AVG` sobre `INT` trunca el resultado) |
| Prohibido en el contenido | `LIMIT`, `TOP`, `||`, `[col]`, `N'..'`, funciones exclusivas de un motor, alias en WHERE/GROUP BY/HAVING |
| Tipos | Montos `REAL` en soles (se comparan con 2 decimales), textos `VARCHAR(n)` y fechas `VARCHAR(10)` ISO `YYYY-MM-DD` (afinidad TEXT en SQLite; el tipo `TEXT` se prohíbe porque en SQL Server no admite `=`, `ORDER BY` ni `GROUP BY`). Ver `docs/level-schema.md` |

### 5.2 Seguridad
Se acepta una sola sentencia `SELECT`/`WITH`. Todo lo demás se rechaza sin costo. La base se recrea limpia en
cada intento. Detalle en `.agents/rules/sql-safety.md`.

### 5.3 Validación (por diligencia)
1. Error o guardia → `invalid` (sin costo). 2. Falta una `requiredClauses` de la diligencia → `invalid` (sin costo).
3. Comparación contra el `expectedQuery` de la diligencia: las columnas se emparejan por contenido (sin importar orden ni alias), las filas
como multiconjunto (los duplicados cuentan, así que `DISTINCT` importa) y el orden solo si `requireOrder: true`. Los números se comparan con una tolerancia de 0.005.
4. Si coincide → `correct`; si no → `wrong` (−1 Integridad) con diagnóstico gratuito (columnas, filas u orden).

### 5.4 Integridad, diligencias, pistas y progresión
| Regla | Valor |
|---|---|
| Diligencias | 2 o 3 por expediente, en orden; cada una con su objetivo, `expectedQuery` y 2 pistas |
| Integridad | 3 por expediente, compartida entre sus diligencias (`■■■` en coral al perderla) |
| Qué resta | Solo `wrong` (se ejecuta pero el resultado es incorrecto) |
| Integridad 0 | `CASO COMPROMETIDO`: vuelve a la diligencia 1 con consulta vacía, 3 vidas y pistas bloqueadas; sin espera |
| Pista 1 | Conceptual: qué cláusula usar y por qué |
| Pista 2 | Estructural: esqueleto con `___` (requiere la P1) |
| Estrellas | Las fija la diligencia en la que más pistas se usaron: 0 = 3★, 1 = 2★, 2 = 1★. Se guarda la mejor por expediente |
| Rangos | Suma de las mejores estrellas (máximo 15): Aprendiz 0–5 · Detective Jr 6–10 · Inspector SQL 11–15 |
| Racha | +1 por día calendario local con ≥1 expediente cerrado (las repeticiones cuentan); saltarse un día la reinicia |
| Desbloqueo | Secuencial 01 → 05; los expedientes cerrados se pueden repetir |
| Persistencia | `localStorage['td_sql_v1']` (progreso, preferencias y el intento en curso, incluida la diligencia actual) con `schemaVersion` |

### 5.5 Universo narrativo y mapa de expedientes
**Empresa ficticia única:** *Grupo Meridiano S.A.C.*, una distribuidora en Lima. Investigación continua: un
faltante en la caja chica lleva al detective por Personal, Finanzas, Compras y Contabilidad hasta el culpable.
Cada expediente usa **1 tabla principal limpia** (sin JOIN). Todos los montos van en soles (`S/`, 2 decimales).

| # | Expediente (cláusula foco) | Tabla | Diligencias (orientativas; se cierran en Fase 1/4) | Orden |
|---|---|---|---|---|
| 01 | SELECT & FROM | `empleados` | D1 `SELECT *` · D2 columnas específicas con `AS` | No |
| 02 | WHERE | `transacciones` | D1 comparación + `AND` · D2 `IN`/`OR` · D3 `BETWEEN` + `IS NULL` | No |
| 03 | ORDER BY | `proveedores` | D1 `ORDER BY … DESC` · D2 `WHERE` + orden por 2 columnas | Sí |
| 04 | GROUP BY | `gastos` | D1 `COUNT` por grupo · D2 `SUM` por grupo · D3 `AVG`/`MIN`/`MAX` | D3 opcional |
| 05 | Caso integrador | `pagos_caja_chica` | D1 `DISTINCT` · D2 `LIKE` + `WHERE` + `ORDER BY` · D3 `GROUP BY` + `HAVING` + `ORDER BY` (revela al culpable) | Sí |

Prioridad si un nivel se sobrecarga: se conservan SELECT/FROM, WHERE, ORDER BY y GROUP BY (COUNT/SUM), y
`HAVING`/`DISTINCT`/`LIKE` se quedan como refuerzo en el #05. Un mismo personaje ficticio puede aparecer en varias tablas
(con el mismo nombre escrito igual) para dar continuidad sin JOIN.

## 6. Experiencia táctil y escritorio — criterios de aceptación
**A 390×844 (celular):**
- [ ] Objetivos táctiles de al menos 44×44px y 8px de separación entre fichas.
- [ ] Cero scroll horizontal del documento (las tablas anchas hacen scroll dentro de su contenedor).
- [ ] Banco de fichas y `[ ▶ EJECUTAR ]` en el 40% inferior de la pantalla.
- [ ] Textos de lectura de 13px o más (las etiquetas de HUD pueden ser de 12px).
- [ ] Pestañas `[ CASO | TABLAS | TERMINAL ]`; los resultados se abren en un panel deslizable al ejecutar.
- [ ] BLOQUES por defecto: inserción en el cursor, espaciado automático, `[ ⌫ ]`, `[ LIMPIAR ]`, fichas de
      columnas y tablas generadas del esquema, mini-teclado numérico y valores sugeridos.
- [ ] TECLADO: sin autocorrección ni mayúscula inicial; la barra de símbolos va pegada sobre el teclado del sistema
      (`visualViewport`); al ejecutar se oculta el teclado y se abre el panel.
- [ ] Verificado con el subagente browser **y** en un celular físico (instalado como PWA, en modo avión).

**Puntos de quiebre:** menos de 1024px = pestañas (celular y tablet); desde 1024px = 2 columnas como en Stitch,
con un contenedor de 1280px como máximo. Viewports de prueba: 390, 768, 1024 y 1440px.

**A 1440×900 (escritorio):**
- [ ] Workbench de 2 columnas sin pestañas; resultados en vivo debajo de la consola.
- [ ] TECLADO por defecto; `Ctrl/Cmd+Enter` ejecuta y `Esc` cierra el panel o la pista.
- [ ] Foco visible en ámbar, navegación completa con teclado, `prefers-reduced-motion` respetado.

**Todos los viewports:** cero errores en consola, cero peticiones a terceros y contraste AA.

## 7. Arquitectura (resumen)
Zero-framework con capas `UI → State → Engine`; las únicas dependencias en tiempo de ejecución son `sql.js`, las
fuentes y el WASM locales. `index.html`, `sw.js` y `manifest.json` van en la raíz del repositorio (alcance del SW y
GitHub Pages). Niveles en `src/data/levels/*.json`. Detalle y contratos en `AGENTS.md` y
`.agents/rules/architecture.md`.

> **Desviaciones del PMP aprobadas:** se eliminan `public/` y `reference/stitch/`. Las referencias de
> Stitch siguen en `docs/stitch-reference/` y los niveles en `src/data/levels/` (no en `src/content/levels/`). Los
> expedientes tienen diligencias y el contrato del validador opera por diligencia.

## 8. Requisitos no funcionales
| Área | Criterio |
|---|---|
| Rendimiento | Primera carga en línea de 3 s o menos en 4G; carga offline de 1.5 s o menos; ejecución + validación de 100 ms o menos por consulta |
| Peso | El total precargado (sin contar el WASM, ~1 MB) pesa 400 KB o menos |
| Offline | Las funciones completas operan en modo avión después de la primera visita |
| Compatibilidad | Safari iOS 16+, Chrome Android 110+, Chrome/Edge/Firefox de escritorio actuales |
| Accesibilidad | WCAG 2.1 AA en contraste, foco, roles ARIA en las pestañas y `aria-live` en los resultados |
| Privacidad | Sin telemetría; todo el estado es local; datos 100% ficticios |

## 9. Plan de fases (resumen; detalle en el PMP)
0 Gobernanza ✅ → 1 Skills + `docs/level-schema.md` (con diligencias) → 2 Engine + State con TDD → 3 UI →
4 Contenido de los 5 expedientes + hook → 5 Auditoría E2E, PWA y despliegue. Un hilo nuevo por fase.

## 10. Checklist de cierre (Hito v1.0)
- [ ] `src/engine/` y `src/state/` sin DOM (lo revisa `tests/architecture.test.js`).
- [ ] `/run-sql-suite` al 100% en verde y hook `pre-commit` activo.
- [ ] Capturas en 390, 768, 1024 y 1440px sin errores en consola ni scroll horizontal.
- [ ] PWA instalada en un celular real y probada en modo avión ejecutando consultas.
- [ ] Todas las `expectedQuery` ejecutadas en SSMS sin cambios (evidencia en el README).
- [ ] README y lecciones aprendidas documentados.

## 11. Riesgos
| Riesgo | Impacto | Mitigación |
|---|---|---|
| Divergencia SQLite/T-SQL | Alto | Subconjunto ANSI, guardia de GROUP BY, `AVG` solo sobre REAL, prueba en SSMS de cada solución |
| Caché WASM en iOS offline | Alto | WASM local en `vendor/`, precarga explícita, prueba real en modo avión |
| Expedientes demasiado largos para 10 minutos | Medio | Máximo 3 diligencias; prioridad de recorte definida en §5.5 |
| El teclado del sistema tapa la UI | Medio | `visualViewport`, BLOQUES por defecto en celular |
| Falsos positivos o negativos del validador | Medio | Comparación por contenido con pruebas para cada caso borde |

## 12. Decisiones cerradas en `/grill-me`
1. **Alcance:** el núcleo de la Sección 2 listado en §3. HAVING/DISTINCT/LIKE se concentran en el #05.
2. **Universo:** una empresa ficticia (Grupo Meridiano S.A.C.) con 1 tabla principal por expediente y sin JOIN.
3. **Moneda:** soles (`S/`) con 2 decimales.
4. **Diligencias:** 2 o 3 por expediente; Integridad compartida; las estrellas las fija la diligencia con más pistas usadas.
5. Validador por contenido de columnas; una violación de T-SQL no cuesta vida; `[ SALTAR MANUAL ]` en las repeticiones;
   mapa de expedientes como pantalla inicial.

Sin preguntas abiertas. Cualquier cambio de alcance requiere actualizar este PRD.
