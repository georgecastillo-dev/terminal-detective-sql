# Terminal Detective: SQL Noir (v1.0)

PWA **100% offline** para practicar SQL todos los días desde el celular (con el pulgar) o desde la laptop (con teclado), resolviendo expedientes detectivescos con **SQL real** ejecutado en tu dispositivo mediante `sql.js` (SQLite compilado a WebAssembly).

---

## ¿De qué trata?

Un faltante en la caja chica de **Grupo Meridiano S.A.C.** (distribuidora ficticia en Lima, montos en soles `S/`) te lleva por **5 expedientes secuenciales** que cubren toda la **Sección 2 de SQL** con compatibilidad estricta SQLite ↔ SQL Server (T-SQL):

| # | Expediente | Cláusulas clave | Tabla |
|---|---|---|---|
| 01 | Nómina bajo sospecha | `SELECT`, `FROM`, `*`, `AS` | `empleados` |
| 02 | Movimientos fuera de rango | `WHERE`, `AND`, `IN`, `BETWEEN`, `IS NULL` | `transacciones` |
| 03 | Rastreo por jerarquía | `ORDER BY`, `ASC`, `DESC` | `proveedores` |
| 04 | Consolidado de gastos | `GROUP BY`, `COUNT`, `SUM`, `AVG`, `MIN`, `MAX` | `gastos` |
| 05 | Caso integrador | `DISTINCT`, `LIKE`, `GROUP BY`, `HAVING`, `ORDER BY` | `pagos_caja_chica` |

### Características principales
- **Manual de Campo integrado:** explicación en español, anatomía de sintaxis (keywords SQL en inglés), tabla de evidencia resaltada y `[ NOTA T-SQL ]`.
- **Entrada híbrida:** modo **BLOQUES** (fichas táctiles de 44×44px por defecto en móvil) y modo **TECLADO** (textarea sin autocorrección + barra de símbolos SQL por defecto en escritorio).
- **Layout responsivo automático:** pestañas `[ CASO | TABLAS | TERMINAL ]` con panel deslizable en `< 1024px` y workbench de 2 columnas en `≥ 1024px`.
- **Motor SQL seguro y compatible con T-SQL:** solo permite sentencias `SELECT`/`WITH`, recrea la base limpia en cada intento, bloquea `GROUP BY` ambiguos incompatibles con SQL Server y traduce errores al español.
- **100% offline y privado:** sin cuentas, sin backend, sin CDNs ni analítica; tu progreso (estrellas, rangos y racha diaria) se guarda localmente en `localStorage` (`td_sql_v1`).

---

## Cómo instalar como PWA (uso offline)

Una vez abierta la URL publicada en GitHub Pages (o en un servidor HTTPS/localhost), visita la app una vez con conexión para que el Service Worker precachee el motor WASM y los 5 expedientes. Después funciona incluso en **modo avión**.

### iPhone / iPad (Safari iOS 16+)
1. Abre la aplicación en **Safari**.
2. Pulsa el botón **Compartir** (ícono de cuadrado con flecha hacia arriba).
3. Selecciona **Agregar a pantalla de inicio** (*Add to Home Screen*).
4. Confirma con **Agregar**. La app se abrirá a pantalla completa (`standalone`) con el ícono de **SQL Noir**.

### Android (Chrome 110+)
1. Abre la aplicación en **Google Chrome**.
2. Toca el menú **⋮** en la esquina superior derecha.
3. Selecciona **Instalar aplicación** o **Agregar a la pantalla principal**.
4. Confirma la instalación.

### PC / Laptop (Chrome o Edge)
1. Abre la aplicación en **Chrome** o **Microsoft Edge**.
2. Haz clic en el ícono de **Instalar** ubicado al extremo derecho de la barra de direcciones (o menú **⋮ → Guardar y compartir → Instalar página como aplicación**).
3. Confirma con **Instalar** para abrirla en su propia ventana dedicada.

---

## Desarrollo local y `/run-sql-suite`

No requiere build ni empaquetador (HTML5 + CSS3 + ES2023 puro).

### Servidor local
```bash
npm run dev
# Disponible en http://127.0.0.1:4173
```

### Ejecutar `/run-sql-suite`
El flujo `/run-sql-suite` verifica todas las pruebas unitarias, la separación de arquitectura (`UI → State → Engine`) y la validez de los 5 expedientes JSON ejecutando sus consultas en `sql.js`:

```bash
npm test
npm run validate
```

Equivalente directo con Node:
```bash
node --test tests/*.test.js
node scripts/validate-levels.mjs
```

---

## Guía breve: cómo agregar nuevos expedientes (ej. Sección 3: `JOIN`)

Los expedientes son **datos declarativos** (JSON), no código. Para añadir un expediente nuevo (por ejemplo `06-inner-join.json` de la Sección 3):

1. **Crea el JSON del expediente** en `src/data/levels/06-inner-join.json` siguiendo el contrato de [`docs/level-schema.md`](docs/level-schema.md):
   - Define `id` (`"06"`), `order` (`6`), `slug`, `titleEs`, `clauseFocus`, `narrative` y `manual` (con `syntax`, `evidence` y `tsqlNote`).
   - En `database`, declara las tablas (`tables`), `ddl` y `dml` usando tipos compatibles con SQL Server (`INTEGER`, `REAL`, `VARCHAR(n)` — nunca `TEXT`) y fechas ISO `YYYY-MM-DD`.
   - En `diligences`, define 2 o 3 diligencias con `objectiveEs`, `requiredClauses`, `suggestedChips`, 2 `hints` (`conceptual` y `structural`), `expectedQuery` (ANSI compatible con T-SQL) y `requireOrder`.
2. **Registra el expediente en el cargador** agregando `'./src/data/levels/06-inner-join.json'` al arreglo `LEVEL_FILES` en [`src/main.js`](src/main.js).
3. **Agrégalo a la precarga offline** añadiendo la misma ruta a `PRECACHE_ASSETS` en [`sw.js`](sw.js) y actualiza `CACHE_NAME` (por ejemplo, incrementa la fecha/versión) para que los dispositivos instalados renueven su caché.
4. **Valida el nuevo expediente** ejecutando `/run-sql-suite`:
   ```bash
   npm test
   npm run validate
   ```
   El validador comprobará automáticamente el esquema, ejecutará cada `expectedQuery` en `sql.js`, verificará la compatibilidad T-SQL y validará que todas las fichas y pistas referencien columnas existentes.
