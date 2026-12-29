---
name: "SQL Noir 1988"
description: "1988 Noir Microcomputer meets modern Swiss modular UI for a detective SQL learning web app."
---

## Overview

SQL Noir 1988 pairs the utilitarian precision of a late-1980s CRT investigative terminal with the clean structural clarity of modern Swiss modular grids. Designed for Spanish-speaking learners solving SQL mysteries, the interface feels tactile, focused, and distraction-free—like an authentic field manual on a monochrome phosphor workstation.

**Do's and Don'ts:**
- **DO** use strictly flat surfaces, 1px solid borders (`#2E343B`), and sharp `2px` corner radii.
- **DO** apply the hard `2px 2px 0px #000000` retro keycap shadow exclusively to primary tactile CTA buttons.
- **DON'T** use gradients, glassmorphism, backdrop blurs, or neon glow/blur effects anywhere.
- **DON'T** use pure `#000000` as a page background; keep `#111315` as the CRT charcoal canvas.

## Colors

The palette is strictly dark-mode, anchored in Deep CRT Charcoal (`#111315`) and Matte Dark Slate (`#1A1D21`). Phosphor Amber (`#F2A93B`) drives headers, active progress states, and primary actions, while Terminal Mint (`#3DDC97`) highlights SQL syntax and matching evidence rows.

```yaml
colors:
  background: "#111315"
  surface: "#1A1D21"
  surface-alt: "#15181C"
  surface-inset: "#0C0E10"
  terminal-inset: "#0B0D0F"
  surface-highlight: "#162A22"
  border: "#2E343B"
  primary: "#F2A93B"
  on-primary: "#111315"
  primary-muted: "#2A1800"
  secondary: "#3DDC97"
  on-secondary: "#111315"
  error: "#E85D5D"
  on-surface: "#E6E8EB"
  on-surface-muted: "#8B949E"
  shadow-hard: "#000000"
```

## Typography

A dual-font system separates technical structure from instructional reading. **IBM Plex Mono** handles all headers, section badges, SQL code blocks, table data, and action buttons. **Inter** is reserved for Spanish lesson explanations to ensure comfortable mobile reading.

```yaml
typography:
  headline-lg:
    fontFamily: "IBM Plex Mono"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "IBM Plex Mono"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: -0.1px
  title-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.6px
  body-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  code-md:
    fontFamily: "IBM Plex Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 21px
    letterSpacing: 0px
  code-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "IBM Plex Mono"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.6px
  label-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 15px
    letterSpacing: 0.7px
```

## Layout & Spacing

Mobile-first single-column modular layout targeting a `390px` viewport, scaling cleanly within a centered container on wider viewports. Built on a strict 4px/8px grid with 16px outer horizontal padding and 16px vertical rhythm between cards.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  page-x: 16px
```

## Elevation & Depth

Strictly flat architecture. Visual hierarchy relies on crisp `1px solid #2E343B` borders and deliberate surface contrast (`#111315` background, `#1A1D21` cards, `#0C0E10` code inset). No drop shadows, no blur, and no translucency are permitted—except for the hard `2px 2px 0px #000000` tactile keycap offset shadow on primary buttons.

## Shapes

Sharp, mechanical geometry with a universal `2px` border-radius across cards, badges, code insets, table containers, and buttons.

```yaml
rounded:
  none: 0px
  sm: 2px
  DEFAULT: 2px
  md: 2px
```

## Motion & Micro-interaction

Mechanical, immediate feedback inspired by 1988 hardware switches. Interactive states transition crisply without spring or bounce. Primary keycap buttons translate `1px, 1px` on active press to simulate physical key travel.

```yaml
motion:
  state-change:
    duration: 80ms
    delay: 0ms
    timingFunction: linear
  keycap-press:
    duration: 60ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

Written in natural, concise Spanish with a sharp noir-detective tone ("pistas", "sospechoso", "transacciones", "ruido"). Technical SQL keywords remain in uppercase English (`SELECT`, `FROM`, `WHERE`) while explanations and callouts use clear, direct Spanish sentences. Primary actions use bracketed monospace verb phrases (`[ INICIAR INVESTIGACIÓN → ]`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
