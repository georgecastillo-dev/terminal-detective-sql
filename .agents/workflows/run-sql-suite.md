---
description: Ejecuta la suite de pruebas y validación de niveles de Terminal Detective (engine, state, arquitectura y expedientes JSON)
---

# /run-sql-suite

1. Ejecuta las pruebas unitarias y de arquitectura:
```
node --test tests/*.test.js
```
2. Ejecuta el validador de los 5 expedientes (13 reglas de `docs/level-schema.md` + ejecución real en `sql.js`):
```
node scripts/validate-levels.mjs
```
3. Pega la salida completa de ambos comandos como evidencia. Corrige cualquier fallo antes de cerrar la fase o hacer commit.
