---
name: mobile-touch-ux
description: Ergonomía mobile-first (390px) y escritorio (≥ 1024px) de Terminal Detective con la estética plana SQL Noir 1988 — fichas SQL táctiles de 44px, pestañas [ CASO | TABLAS | TERMINAL ], panel deslizable de resultados, modo TECLADO con visualViewport y workbench de 2 columnas. Úsala al construir, estilizar o auditar cualquier vista de src/ui/ o archivo de src/styles/.
---

# Skill: UX táctil mobile-first

Fuentes de verdad: `.agents/rules/design-system.md` (tokens y prohibiciones) y PRD §6 (criterios de aceptación).
Esta skill explica **cómo** cumplirlos. Si hay conflicto, mandan la regla y el PRD.

## 1. Viewports y puntos de quiebre
| Viewport | Layout | Entrada por defecto |
|---|---|---|
| 390×844 (base) | 1 columna + pestañas | BLOQUES |
| 768×1024 | 1 columna fluida + pestañas | BLOQUES |
| 1024×768 | 2 columnas | TECLADO |
| 1440×900 | 2 columnas en contenedor de 1280px | TECLADO |

- CSS mobile-first: estilos base para 390px y **una sola** media query estructural `@media (min-width: 1024px)`.
- Alturas con `dvh` (nunca `100vh` solo); márgenes con `env(safe-area-inset-top|bottom|left|right)` sumados al
  padding de página de 16px. `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- El modo de entrada por defecto se elige con `matchMedia('(min-width: 1024px)')` **solo si no hay preferencia
  guardada**; después manda la preferencia (`SET_INPUT_MODE`).

## 2. Anatomía a 390px
```text
┌──────────────────────────────┐ ← safe-area-top
│ HUD  #02 · 2/3 · ■■□ · JR [?]│ 48px, fijo
├──────────────────────────────┤
│ [ CASO | TABLAS | TERMINAL ] │ 44px, fijo
├──────────────────────────────┤
│ panel activo (scroll propio) │
│  TERMINAL: editor (wrap)     │ 60% superior
│ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │ ← 0.6 × altura
│  banco de fichas             │ 40% inferior:
│  [ ⌫ ] [ LIMPIAR ]           │ zona del pulgar
│  [ ▶ EJECUTAR QUERY ]        │
└──────────────────────────────┘ ← safe-area-bottom
```
- **HUD** siempre visible: expediente, diligencia `N/M`, Integridad `■■■` (perdida en coral **y** con `□`), rango y
  `[ ? PISTA ]` (≥ 44×44). Nunca tapa el editor.
- **Pestañas:** `role="tablist"`; cada botón `role="tab"`, `aria-selected`, `aria-controls`; paneles `role="tabpanel"`.
  Flechas ←/→ mueven entre pestañas; solo la activa tiene `tabindex="0"`. Activa = fondo `--primary`, texto
  `--on-primary` (inversión plana, sin subrayado animado). El cambio de pestaña conserva el texto del editor.
- **CASO:** objetivo de la diligencia y pistas desbloqueadas. **TABLAS:** esquema (tabla, columnas, tipos,
  descripción). **TERMINAL:** editor, fichas y ejecución.
- El editor hace wrap (`white-space: pre-wrap; overflow-wrap: anywhere`): nunca scroll horizontal.

## 3. Fichas SQL (modo BLOQUES)
**Medidas:** `min-height: 44px; min-width: 44px; padding: 0 12px; gap: 8px` (horizontal y vertical); fuente
IBM Plex Mono `label-lg` (13px/700); borde `1px solid var(--border)`; radio 2px; fondo `--surface`.

**Grupos** (cada uno con su etiqueta `label-sm` para que el color no sea la única señal):

| Grupo | Origen | Texto | Color del texto |
|---|---|---|---|
| CLÁUSULAS | `suggestedChips.keywords` | `SELECT`, `ORDER BY`, `COUNT` | `--primary` |
| TABLAS Y COLUMNAS | generadas de `database.tables` | `empleados`, `sueldo` | `--secondary` |
| OPERADORES | `suggestedChips.operators` | `=`, `>`, `,`, `*`, `(`, `)` | `--on-surface` |
| VALORES | `literals`, `aliases` + `[ 123 ]` | `'Finanzas'`, `5000`, `empleado` | `--on-surface` |

**Comportamiento:**
- Tocar una ficha inserta su texto **en la posición del cursor** con espaciado automático (un espacio antes y
  después, sin espacio antes de `,` `)` ni después de `(`). El cursor queda tras la ficha.
- `[ ⌫ ]` borra la última ficha insertada (o el token anterior al cursor). `[ LIMPIAR ]` vacía la consulta.
- `[ 123 ]` abre un mini-teclado numérico propio (dígitos, `.`, `⌫`, `[ OK ]`) dentro de la zona inferior, sin abrir
  el teclado del sistema (el editor en BLOQUES usa `inputmode="none"`).
- Pulsado: inversión de colores en 80ms lineales; sin ripple, sin escala, sin sombra.
- El banco hace **wrap** con scroll vertical interno (`max-height: min(30dvh, 260px); overflow-y: auto`), nunca scroll
  horizontal. `[ ⌫ ]`, `[ LIMPIAR ]` y `[ ▶ EJECUTAR ]` quedan fuera del área con scroll, siempre visibles.

## 4. Modo TECLADO
- `<textarea autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" inputmode="text">`, fuente
  `code-md`, ≥ 16px en iOS para evitar el zoom automático (usar 16px en el textarea aunque el resto sea 13px).
- **Barra de símbolos** (`* = ' ' ; > < , ( ) COUNT() SUM()`), cada tecla ≥ 44×44, pegada sobre el teclado del sistema:
  ```js
  // se recalcula en visualViewport 'resize' y 'scroll'
  const offset = innerHeight - vv.height - vv.offsetTop;
  bar.style.transform = `translateY(${-Math.max(0, offset)}px)`;
  ```
  Con el teclado cerrado la barra no se muestra (`offset` ≈ 0 y el textarea sin foco).
- Al ejecutar: `textarea.blur()` (oculta el teclado) y luego se abre el panel de resultados.
- `[ BLOQUES | TECLADO ]` es un control segmentado con `aria-pressed`; el texto escrito se conserva al cambiar.

## 5. Panel deslizable de resultados (< 1024px)
- Hoja inferior **opaca** (`--surface`) con `border-top: 1px solid var(--primary)`. **Sin scrim** translúcido ni
  sombra (prohibidos); el contenido de atrás simplemente queda tapado.
- Altura: hasta `70dvh` + safe-area-bottom. Entra con `transform: translateY` en 80ms lineales (sin transición con
  `prefers-reduced-motion`).
- **Cabecera arrastrable** de 44px: `RESULTADO — 3 FILAS` + `[ ✕ ]`. `touch-action: none` solo en la cabecera.
  Cierra si se arrastra hacia abajo más de 80px o un 25% de la altura; si no, vuelve a su sitio.
- Cierre también con `[ ✕ ]` y `Esc`. Al abrir, el foco va al título del panel; al cerrar, vuelve a `[ ▶ EJECUTAR ]`.
- Contenido: veredicto con glifo y texto (`√ CONSULTA CORRECTA` menta, `✕ RESULTADO INCORRECTO −1 INTEGRIDAD` coral,
  `[ NOTA T-SQL ]` ámbar), diagnósticos y la tabla. La región del veredicto tiene `aria-live="polite"`.
- **Tabla:** contenedor con `overflow-x: auto` (único scroll horizontal permitido), encabezado `position: sticky`,
  celdas `code-sm`, números alineados a la derecha, montos `S/ 1,250.00`, máximo 500 filas renderizadas.

## 6. Escritorio (≥ 1024px)
```css
@media (min-width: 1024px) {
  .workbench { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
               gap: 24px; max-width: 1280px; margin-inline: auto; }
}
```
- Izquierda: objetivo + esquema (TABLAS). Derecha: consola + resultados **en vivo debajo** (sin hoja deslizable).
- Las pestañas se ocultan **y** se quitan sus roles ARIA; los paneles pasan a ser `<section>` con encabezado.
- TECLADO por defecto. `Ctrl/Cmd+Enter` ejecuta; `Esc` cierra la pista abierta. Las fichas siguen funcionando con clic.
- Foco visible en todo elemento interactivo: `outline: 2px solid var(--primary); outline-offset: 2px`.

## 7. Estética 1988 aplicada al tacto
- Superficies planas, borde 1px `--border`, radio 2px en todo (fichas, hoja, pestañas, tablas).
- **Única sombra:** `box-shadow: 2px 2px 0 #000` en el CTA principal (`[ ▶ EJECUTAR QUERY ]`,
  `[ INICIAR INVESTIGACIÓN → ]`); al pulsar `transform: translate(1px,1px)` y sombra `1px 1px 0 #000` en 60ms.
- Prohibido: degradados, glow, `blur`/`backdrop-filter`, `opacity` decorativa, sombras suaves, `#000` de fondo,
  radios > 2px, íconos de fuentes remotas (usar glifos `√ ✕ ▶ ⌫ ?` o SVG en línea).
- `@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }`.
- Textos de lectura ≥ 13px; solo las etiquetas de HUD usan 12px (`label-sm`).

## 8. Protocolo de auditoría (4 viewports)
Ejecutar en el navegador a 390×844, 768×1024, 1024×768 y 1440×900 (pestaña TERMINAL con el panel cerrado y abierto):
```js
(() => {
  const H = innerHeight, issues = [];
  if (document.documentElement.scrollWidth > innerWidth) issues.push('scroll horizontal del documento');
  document.querySelectorAll('button, [role="tab"], .chip, textarea').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width && (r.width < 44 || r.height < 44)) issues.push(`objetivo < 44px: ${el.textContent.trim()}`);
  });
  if (innerWidth < 1024) document.querySelectorAll('.chip, [data-cta="run"]').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.height && r.top < H * 0.6) issues.push(`fuera del 40% inferior: ${el.textContent.trim()}`);
  });
  document.querySelectorAll('body *').forEach(el => {
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (el.childElementCount === 0 && el.textContent.trim() && fs < 12) issues.push(`texto < 12px: ${el.textContent.trim()}`);
  });
  return issues;
})();
```
Además: consola sin errores, pestaña de red sin peticiones a otros orígenes, contraste AA, navegación completa con
teclado a 1440px y prueba final en un celular físico instalado como PWA en modo avión.

## Antipatrones
- Fichas en una fila con scroll horizontal · CTA arriba de la pantalla · hoja con fondo semitransparente ·
  `100vh` sin `dvh` · abrir el teclado del sistema en modo BLOQUES · ocultar la Integridad al abrir el panel ·
  usar solo color para el veredicto · `innerHTML` con datos de resultados.
