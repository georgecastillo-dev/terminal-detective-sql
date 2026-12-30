// Expedientes provisionales para Fase 3 (reemplazados automáticamente por src/data/levels/*.json en Fase 4)

export const PROVISIONAL_LEVELS = [
  {
    levelSchemaVersion: 1,
    id: '01',
    order: 1,
    slug: 'select-from',
    titleEs: 'Nómina bajo sospecha',
    clauseFocus: ['SELECT', 'FROM', 'AS'],
    estimatedMinutes: 6,
    narrative: {
      briefingEs:
        'Falta dinero en la caja chica de Grupo Meridiano S.A.C. La gerencia te entrega la nómina completa. Empieza por conocer a cada persona.',
      closingEs:
        'La nómina está en tus manos. Dos nombres de Finanzas tienen acceso directo a la caja chica. El rastro sigue en las transacciones.',
    },
    manual: {
      refCode: 'REF-01',
      titleEs: 'Leyendo el expediente con SELECT y FROM',
      conceptEs:
        'Usa SELECT para elegir qué columnas ver y FROM para indicar de qué tabla salen. Pide solo lo que necesitas: el resto es ruido.',
      syntax: {
        query: 'SELECT nombre, cargo\nFROM empleados;',
        anatomy: [
          { keyword: 'SELECT', functionEs: 'Elige las columnas que quieres ver' },
          { keyword: 'FROM', functionEs: 'Indica la tabla de origen' },
        ],
      },
      evidence: {
        captionEs: 'Resultado en evidencia',
        columns: [
          { name: 'nombre', type: 'text' },
          { name: 'departamento', type: 'text' },
          { name: 'cargo', type: 'text' },
        ],
        rows: [
          { values: ['Carmen Salgado', 'Finanzas', 'Jefa de Finanzas'] },
          { values: ['Jorge Vargas', 'Finanzas', 'Cajero'] },
          { values: ['Rosa Quispe', 'Compras', 'Analista de compras'] },
        ],
        highlightColumns: ['nombre', 'cargo'],
      },
      tsqlNote: 'En SQL Server y SQLite, SELECT y FROM funcionan igual. Usa siempre comillas simples para textos.',
    },
    database: {
      tables: [
        {
          name: 'empleados',
          descriptionEs: 'Nómina vigente de Grupo Meridiano S.A.C.',
          columns: [
            { name: 'id', type: 'INTEGER', descriptionEs: 'Código del empleado' },
            { name: 'nombre', type: 'VARCHAR(60)', descriptionEs: 'Nombre completo' },
            { name: 'departamento', type: 'VARCHAR(30)', descriptionEs: 'Área donde trabaja' },
            { name: 'cargo', type: 'VARCHAR(40)', descriptionEs: 'Puesto' },
            { name: 'fecha_ingreso', type: 'VARCHAR(10)', descriptionEs: 'Fecha de ingreso (AAAA-MM-DD)' },
            { name: 'sueldo', type: 'REAL', descriptionEs: 'Sueldo mensual en soles', money: true },
          ],
        },
      ],
      ddl: [
        'CREATE TABLE empleados (id INTEGER PRIMARY KEY, nombre VARCHAR(60) NOT NULL, departamento VARCHAR(30) NOT NULL, cargo VARCHAR(40) NOT NULL, fecha_ingreso VARCHAR(10) NOT NULL, sueldo REAL NOT NULL)',
      ],
      dml: [
        "INSERT INTO empleados (id, nombre, departamento, cargo, fecha_ingreso, sueldo) VALUES (1, 'Elena Rojas', 'Gerencia', 'Gerente general', '2015-02-02', 18500.00), (2, 'Carmen Salgado', 'Finanzas', 'Jefa de Finanzas', '2019-03-11', 9800.00), (3, 'Jorge Vargas', 'Finanzas', 'Cajero', '2023-08-21', 3200.00), (4, 'Luis Navarro', 'Contabilidad', 'Contador', '2018-06-04', 6400.00), (5, 'Rosa Quispe', 'Compras', 'Analista de compras', '2021-01-18', 4700.00), (6, 'Marco Paredes', 'Ventas', 'Supervisor de ventas', '2020-10-05', 5900.00), (7, 'Diego Torres', 'Transporte', 'Coordinador de reparto', '2022-04-25', 4100.00), (8, 'Ana Mendoza', 'Personal', 'Jefa de Personal', '2017-09-13', 7600.00)",
      ],
    },
    diligences: [
      {
        id: '01-D1',
        objectiveEs:
          'Antes de sospechar de alguien, revisa la nómina completa. Muestra todas las columnas de la tabla empleados.',
        requiredClauses: ['SELECT', '*', 'FROM'],
        suggestedChips: { keywords: ['SELECT', 'FROM'], operators: ['*'], literals: [], aliases: [] },
        hints: [
          {
            type: 'conceptual',
            textEs: 'SELECT elige columnas y FROM dice de qué tabla. El asterisco significa todas las columnas.',
          },
          { type: 'structural', textEs: 'SELECT ___ FROM ___;' },
        ],
        expectedQuery: 'SELECT * FROM empleados;',
        requireOrder: false,
        orderBy: [],
      },
      {
        id: '01-D2',
        objectiveEs:
          'La gerencia quiere una lista limpia. Muestra solo nombre y cargo de cada empleado, y renombra nombre como empleado.',
        requiredClauses: ['SELECT', 'AS', 'FROM'],
        suggestedChips: { keywords: ['SELECT', 'AS', 'FROM'], operators: [','], literals: [], aliases: ['empleado'] },
        hints: [
          {
            type: 'conceptual',
            textEs: 'Lista las columnas separadas por comas y usa AS para darle otro nombre a una columna en el resultado.',
          },
          { type: 'structural', textEs: 'SELECT nombre AS ___, ___ FROM empleados;' },
        ],
        expectedQuery: 'SELECT nombre AS empleado, cargo FROM empleados;',
        requireOrder: false,
        orderBy: [],
      },
    ],
  },
  {
    levelSchemaVersion: 1,
    id: '02',
    order: 2,
    slug: 'where',
    titleEs: 'Movimientos fuera de regla',
    clauseFocus: ['WHERE', 'AND', 'IN', 'BETWEEN'],
    estimatedMinutes: 8,
    narrative: {
      briefingEs: 'Las transacciones de caja chica esconden retiros elevados. Filtra los registros clave con WHERE.',
      closingEs: 'Los retiros sospechosos están aislados. El siguiente rastro apunta a los proveedores.',
    },
    manual: {
      refCode: 'REF-02',
      titleEs: 'Filtrando pistas con WHERE',
      conceptEs: 'Usa WHERE para quedarte solo con las filas que cumplen una condición y descartar el ruido.',
      syntax: {
        query: "SELECT responsable, monto\nFROM transacciones\nWHERE monto > 5000;",
        anatomy: [
          { keyword: 'SELECT', functionEs: 'Elige columnas' },
          { keyword: 'FROM', functionEs: 'Indica la tabla' },
          { keyword: 'WHERE', functionEs: 'Filtra filas según condición' },
        ],
      },
      evidence: {
        captionEs: 'Resultado en evidencia',
        columns: [
          { name: 'responsable', type: 'text' },
          { name: 'monto', type: 'money' },
        ],
        rows: [
          { values: ['Luis Navarro', 1250], match: false },
          { values: ['Jorge Vargas', 8400], match: true },
          { values: ['Carmen Salgado', 3900], match: false },
        ],
      },
      tsqlNote: 'En SQL Server no uses un alias definido en SELECT dentro de la cláusula WHERE.',
    },
    database: {
      tables: [
        {
          name: 'transacciones',
          descriptionEs: 'Retiros y egresos registrados en caja chica (provisional).',
          columns: [
            { name: 'id', type: 'INTEGER', descriptionEs: 'Código de movimiento' },
            { name: 'responsable', type: 'VARCHAR(60)', descriptionEs: 'Persona que autorizó o retiró' },
            { name: 'monto', type: 'REAL', descriptionEs: 'Importe en soles', money: true },
          ],
        },
      ],
      ddl: ['CREATE TABLE transacciones (id INTEGER PRIMARY KEY, responsable VARCHAR(60) NOT NULL, monto REAL NOT NULL)'],
      dml: ["INSERT INTO transacciones (id, responsable, monto) VALUES (1, 'Luis Navarro', 1250.00), (2, 'Jorge Vargas', 8400.00), (3, 'Carmen Salgado', 3900.00)"],
    },
    diligences: [
      {
        id: '02-D1',
        objectiveEs: 'Muestra responsable y monto de las transacciones con monto mayor a 5000.',
        requiredClauses: ['SELECT', 'FROM', 'WHERE'],
        suggestedChips: { keywords: ['SELECT', 'FROM', 'WHERE'], operators: [',', '>'], literals: ['5000'], aliases: [] },
        hints: [
          { type: 'conceptual', textEs: 'Agrega WHERE después de FROM para filtrar montos mayores a 5000.' },
          { type: 'structural', textEs: 'SELECT responsable, monto FROM transacciones WHERE ___ > ___;' },
        ],
        expectedQuery: 'SELECT responsable, monto FROM transacciones WHERE monto > 5000;',
        requireOrder: false,
        orderBy: [],
      },
    ],
  },
  {
    levelSchemaVersion: 1,
    id: '03',
    order: 3,
    slug: 'order-by',
    titleEs: 'Proveedores en la mira',
    clauseFocus: ['ORDER BY', 'DESC', 'ASC'],
    estimatedMinutes: 7,
    narrative: {
      briefingEs: 'Ordena los contratos de proveedores por monto y nombre para detectar facturación atípica.',
      closingEs: 'Los proveedores prioritarios quedaron ordenados.',
    },
    manual: {
      refCode: 'REF-03',
      titleEs: 'Ordenando evidencia con ORDER BY',
      conceptEs: 'ORDER BY organiza los resultados de menor a mayor (ASC) o de mayor a menor (DESC).',
      syntax: {
        query: 'SELECT nombre, monto_total\nFROM proveedores\nORDER BY monto_total DESC;',
        anatomy: [
          { keyword: 'ORDER BY', functionEs: 'Ordena las filas del resultado' },
          { keyword: 'DESC', functionEs: 'De mayor a menor' },
        ],
      },
      evidence: {
        captionEs: 'Resultado en evidencia',
        columns: [
          { name: 'nombre', type: 'text' },
          { name: 'monto_total', type: 'money' },
        ],
        rows: [
          { values: ['Logística Sur S.A.C.', 14200], match: true },
          { values: ['Transportes Lima', 6800], match: true },
        ],
      },
    },
    database: {
      tables: [
        {
          name: 'proveedores',
          descriptionEs: 'Directorio de proveedores (provisional).',
          columns: [
            { name: 'id', type: 'INTEGER', descriptionEs: 'Código' },
            { name: 'nombre', type: 'VARCHAR(60)', descriptionEs: 'Razón social' },
            { name: 'monto_total', type: 'REAL', descriptionEs: 'Facturación acumulada', money: true },
          ],
        },
      ],
      ddl: ['CREATE TABLE proveedores (id INTEGER PRIMARY KEY, nombre VARCHAR(60) NOT NULL, monto_total REAL NOT NULL)'],
      dml: ["INSERT INTO proveedores (id, nombre, monto_total) VALUES (1, 'Transportes Lima', 6800.00), (2, 'Logística Sur S.A.C.', 14200.00)"],
    },
    diligences: [
      {
        id: '03-D1',
        objectiveEs: 'Muestra nombre y monto_total de proveedores ordenados por monto_total de mayor a menor.',
        requiredClauses: ['SELECT', 'FROM', 'ORDER BY', 'DESC'],
        suggestedChips: { keywords: ['SELECT', 'FROM', 'ORDER BY', 'DESC'], operators: [','], literals: [], aliases: [] },
        hints: [
          { type: 'conceptual', textEs: 'Usa ORDER BY al final de la consulta con DESC.' },
          { type: 'structural', textEs: 'SELECT nombre, monto_total FROM proveedores ORDER BY ___ DESC;' },
        ],
        expectedQuery: 'SELECT nombre, monto_total FROM proveedores ORDER BY monto_total DESC;',
        requireOrder: true,
        orderBy: [{ column: 'monto_total', direction: 'DESC' }],
      },
    ],
  },
  {
    levelSchemaVersion: 1,
    id: '04',
    order: 4,
    slug: 'group-by',
    titleEs: 'Auditoría por departamento',
    clauseFocus: ['GROUP BY', 'COUNT', 'SUM', 'AVG'],
    estimatedMinutes: 8,
    narrative: {
      briefingEs: 'Resume los gastos por área usando funciones agregadas para ubicar el desvío presupuestal.',
      closingEs: 'El área con exceso de gasto quedó identificada.',
    },
    manual: {
      refCode: 'REF-04',
      titleEs: 'Resumiendo pistas con GROUP BY',
      conceptEs: 'GROUP BY agrupa filas por una columna para contar o sumar cada grupo.',
      syntax: {
        query: 'SELECT departamento, COUNT(*) AS total\nFROM gastos\nGROUP BY departamento;',
        anatomy: [
          { keyword: 'COUNT', functionEs: 'Cuenta registros por grupo' },
          { keyword: 'GROUP BY', functionEs: 'Agrupa filas con el mismo valor' },
        ],
      },
      evidence: {
        captionEs: 'Resultado en evidencia',
        columns: [
          { name: 'departamento', type: 'text' },
          { name: 'total', type: 'number' },
        ],
        rows: [
          { values: ['Finanzas', 4], match: true },
          { values: ['Compras', 2], match: true },
        ],
      },
    },
    database: {
      tables: [
        {
          name: 'gastos',
          descriptionEs: 'Gastos registrados por departamento (provisional).',
          columns: [
            { name: 'id', type: 'INTEGER', descriptionEs: 'Código' },
            { name: 'departamento', type: 'VARCHAR(30)', descriptionEs: 'Área' },
            { name: 'monto', type: 'REAL', descriptionEs: 'Importe en soles', money: true },
          ],
        },
      ],
      ddl: ['CREATE TABLE gastos (id INTEGER PRIMARY KEY, departamento VARCHAR(30) NOT NULL, monto REAL NOT NULL)'],
      dml: ["INSERT INTO gastos (id, departamento, monto) VALUES (1, 'Finanzas', 3200.00), (2, 'Finanzas', 4500.00), (3, 'Compras', 1200.00)"],
    },
    diligences: [
      {
        id: '04-D1',
        objectiveEs: 'Cuenta cuántos gastos tiene cada departamento.',
        requiredClauses: ['SELECT', 'COUNT', 'FROM', 'GROUP BY'],
        suggestedChips: { keywords: ['SELECT', 'COUNT', 'FROM', 'GROUP BY'], operators: ['(', '*', ')', ','], literals: [], aliases: [] },
        hints: [
          { type: 'conceptual', textEs: 'Agrupa por departamento y cuenta con COUNT(*).' },
          { type: 'structural', textEs: 'SELECT departamento, COUNT(*) FROM gastos GROUP BY ___;' },
        ],
        expectedQuery: 'SELECT departamento, COUNT(*) FROM gastos GROUP BY departamento;',
        requireOrder: false,
        orderBy: [],
      },
    ],
  },
  {
    levelSchemaVersion: 1,
    id: '05',
    order: 5,
    slug: 'caso-integrador',
    titleEs: 'El cierre de caja chica',
    clauseFocus: ['DISTINCT', 'LIKE', 'HAVING', 'ORDER BY'],
    estimatedMinutes: 10,
    narrative: {
      briefingEs: 'Caso integrador: cruza patrones, filtra grupos con HAVING y señala al responsable final.',
      closingEs: 'Expediente cerrado. El responsable del desvío fue entregado a auditoría.',
    },
    manual: {
      refCode: 'REF-05',
      titleEs: 'Integrando cláusulas con HAVING y LIKE',
      conceptEs: 'Combina WHERE, GROUP BY, HAVING y ORDER BY en una sola pesquisa completa.',
      syntax: {
        query: 'SELECT responsable, SUM(monto) AS total\nFROM pagos_caja_chica\nGROUP BY responsable\nHAVING SUM(monto) > 5000;',
        anatomy: [
          { keyword: 'HAVING', functionEs: 'Filtra grupos ya resumidos' },
          { keyword: 'SUM', functionEs: 'Suma los montos de cada grupo' },
        ],
      },
      evidence: {
        captionEs: 'Resultado en evidencia',
        columns: [
          { name: 'responsable', type: 'text' },
          { name: 'total', type: 'money' },
        ],
        rows: [{ values: ['Jorge Vargas', 9600], match: true }],
      },
    },
    database: {
      tables: [
        {
          name: 'pagos_caja_chica',
          descriptionEs: 'Pagos finales de caja chica (provisional).',
          columns: [
            { name: 'id', type: 'INTEGER', descriptionEs: 'Código' },
            { name: 'responsable', type: 'VARCHAR(60)', descriptionEs: 'Responsable' },
            { name: 'monto', type: 'REAL', descriptionEs: 'Monto en soles', money: true },
          ],
        },
      ],
      ddl: ['CREATE TABLE pagos_caja_chica (id INTEGER PRIMARY KEY, responsable VARCHAR(60) NOT NULL, monto REAL NOT NULL)'],
      dml: ["INSERT INTO pagos_caja_chica (id, responsable, monto) VALUES (1, 'Jorge Vargas', 5100.00), (2, 'Jorge Vargas', 4500.00)"],
    },
    diligences: [
      {
        id: '05-D1',
        objectiveEs: 'Muestra los responsables distintos de pagos_caja_chica.',
        requiredClauses: ['SELECT', 'DISTINCT', 'FROM'],
        suggestedChips: { keywords: ['SELECT', 'DISTINCT', 'FROM'], operators: [], literals: [], aliases: [] },
        hints: [
          { type: 'conceptual', textEs: 'Usa DISTINCT después de SELECT para evitar nombres repetidos.' },
          { type: 'structural', textEs: 'SELECT DISTINCT ___ FROM pagos_caja_chica;' },
        ],
        expectedQuery: 'SELECT DISTINCT responsable FROM pagos_caja_chica;',
        requireOrder: false,
        orderBy: [],
      },
    ],
  },
];
