---
description: Ejecuta la suite de pruebas de Terminal Detective (engine, state, arquitectura)
---

# /run-sql-suite

1. Ejecuta las pruebas:
```
node --test tests/*.test.js
```
2. Si existe `scripts/validate-levels.mjs`, ejecútalo también:
```
node scripts/validate-levels.mjs
```
3. Pega la salida como evidencia. Corrige cualquier fallo antes de cerrar la fase.
