---
trigger: always_on
description: Sistema visual SQL Noir 1988 (plano), criterios táctiles a 390px y expansión automática a escritorio.
---

# Regla: Sistema de diseño SQL Noir 1988

Fuente de verdad: `docs/stitch-reference/stitch_noir_sql_field_manual/stitch_noir_sql_field_manual/sql_noir_1988_design_system.md`.
Las pantallas `manual_de_campo_where/` y `terminal_detective_caso_activo/` (code.html + screen.png) son
**referencia visual**: no se copian. Usan Tailwind CDN, Google Fonts y Material Symbols, que están prohibidos aquí.
La carpeta `components/` que menciona el documento no existe; los componentes se derivan de los code.html.

## Tokens (`src/styles/tokens.css`, como CSS custom properties)
- Colores: `--bg #111315`, `--surface #1A1D21`, `--surface-alt #15181C`, `--surface-inset #0C0E10`,
  `--terminal-inset #0B0D0F`, `--surface-highlight #162A22`, `--border #2E343B`, `--primary #F2A93B`,
  `--on-primary #111315`, `--primary-muted #2A1800`, `--secondary #3DDC97`, `--error #E85D5D`,
  `--on-surface #E6E8EB`, `--on-surface-muted #8B949E`.
- Tipografía: IBM Plex Mono (HUD, títulos, SQL, tablas, botones) e Inter (solo textos de lección).
  Escala exacta del documento (headline-lg 22/28 … label-sm 12/15). Fuentes **locales** en `assets/fonts/`.
- Espaciado: rejilla de 4/8px (`xs 4, sm 8, md 12, lg 16, xl 24, 2xl 32`); padding horizontal de página: 16px.
- Radio universal de 2px. Bordes de `1px solid var(--border)`.
- Movimiento: cambios de estado en 80ms lineales; la tecla principal se desplaza `translate(1px,1px)` en 60ms al
  pulsarla. Con `prefers-reduced-motion` no hay transiciones.

## Prohibido
Degradados, glow, `blur`/`backdrop-filter`, transparencias decorativas, sombras suaves, `#000` como fondo
de página y radios mayores de 2px. La única sombra permitida es `2px 2px 0 #000` en el CTA principal.

## Semántica de color
Ámbar = encabezados, progreso, acción principal y keywords de cláusula. Menta = sintaxis SQL, filas que
coinciden y "consulta válida". Coral = Integridad perdida, errores y CASO COMPROMETIDO. El color nunca es la única señal:
siempre va acompañado de texto o un ícono (`√`, `✕`, `[ NOTA T-SQL ]`).

## Layout responsivo (automático, sin interruptor manual)
- **< 1024px (celular y tablet):** una columna con pestañas fijas `[ CASO | TABLAS | TERMINAL ]`.
  En TERMINAL: editor arriba, banco de fichas anclado abajo y `[ ▶ EJECUTAR ]` en la zona del pulgar.
  Al ejecutar se abre un panel de resultados deslizable desde abajo (se cierra con un gesto, `[ ✕ ]` o Esc).
- **≥ 1024px:** workbench de 2 columnas como en Stitch (izquierda: objetivo + esquema; derecha: consola +
  resultados en vivo), dentro de un contenedor centrado de 1280px como máximo.
- Se implementa mobile-first con `min-width` en media queries. Usa `dvh` y `env(safe-area-inset-*)`.
- Viewports de prueba obligatorios: **390×844, 768×1024, 1024×768, 1440×900**.

## Criterios táctiles (aceptación a 390px)
1. Objetivos táctiles de al menos **44×44px** y **8px** de separación entre fichas.
2. **Cero scroll horizontal del documento.** Las tablas de resultados anchas hacen scroll dentro de su propio
   contenedor; el editor hace wrap.
3. Banco de fichas y `[ ▶ EJECUTAR ]` dentro del **40% inferior** de la pantalla.
4. Ningún texto de lectura menor a **13px**. Las etiquetas de HUD pueden ser de 12px (label-sm).
5. Modo BLOQUES (por defecto en celular): las fichas se insertan en el cursor con espaciado automático,
   `[ ⌫ ]` borra la última ficha y `[ LIMPIAR ]` vacía la consulta. Las fichas de columnas y tablas se generan del esquema;
   los literales se ingresan con un mini-teclado numérico o con valores sugeridos.
6. Modo TECLADO (por defecto en escritorio): textarea con `autocapitalize="off" autocorrect="off"
   autocomplete="off" spellcheck="false"`. La barra de símbolos (`* = ' ' ; > < , ( ) COUNT() SUM()`) va pegada
   sobre el teclado del sistema usando `visualViewport`. Al ejecutar se hace blur (el teclado se oculta) y se abre el panel.
7. El HUD siempre muestra la Integridad (`■■■`), el rango y `[ ? PISTA ]` sin tapar el editor.

## Escritorio y accesibilidad
- `Ctrl/Cmd+Enter` ejecuta y `Esc` cierra el panel o la pista. Las fichas también funcionan con clic.
- Foco visible: `outline: 2px solid var(--primary)` con offset de 2px. Orden de tabulación lógico.
- Pestañas con `role="tablist"`/`aria-selected`; el resultado se anuncia con `aria-live="polite"`.
- Contraste AA para todo el texto (el gris `#8B949E` sobre `#111315` solo se usa en textos secundarios).
- Íconos como SVG en línea o glifos de texto; nada de fuentes de íconos remotas.
