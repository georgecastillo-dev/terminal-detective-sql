# Manifiesto de Ingeniería Agéntica
**Estándar Operativo de Planificación y Ejecución · PMO**  
**Origen:** Hito #1 (*GEMER Quant Calc*) · **Autor:** George Castillo · **Versión:** 1.0

---

## Propósito de este Documento
Cada proyecto tiene un dominio, un lenguaje y un alcance distintos. Sin embargo, la forma en que pensamos, dirigimos agentes de inteligencia artificial y garantizamos calidad **no cambia**.

Este manifiesto funciona como la **directriz base** para iniciar, planificar, construir y cerrar cualquier proyecto de software. Los agentes de IA amplifican la ingeniería y la dirección de proyectos; nunca las reemplazan.

---

## Los 7 Principios Rectores

### 1. Especificar antes de programar (*Spec-First, Code-Second*)
Ningún agente improvisa arquitectura ni reglas de negocio. Antes de escribir la primera línea de código productivo, se definen y aprueban los planos mínimos:
* **Alcance y requisitos (`PRD.md`):** Qué entra en la versión actual y qué queda fuera.
* **Memoria base (`AGENTS.md`):** Reglas breves (idealmente $< 150$ líneas) siempre activas con la estructura del proyecto y restricciones innegociables.
* **Conocimiento especializado bajo demanda (`SKILL.md`):** Fórmulas, normativas o reglas del dominio encapsuladas para cargarse solo cuando se necesitan.

### 2. Evidencia verificable sobre confianza ciega
Un entregable nunca se aprueba porque un agente afirme que "ya está listo". Todo hito exige pruebas objetivas:
* Pruebas automatizadas en verde para la lógica crítica.
* Auditoría real en el entorno de destino (navegador, escritorio o dispositivo móvil).
* Verificación de que no existan errores en consola ni regresiones en funciones previas.

### 3. Arquitectura limpia y cero deuda técnica
Construimos software pensado para mantenerse y escalar, no parches temporales:
* **Separación estricta de capas:** Desacoplar la lógica de negocio/cálculo, la gestión de estado y la interfaz de usuario (`UI → State → Engine` o equivalente según el stack).
* **Contratos claros:** Congelar entradas y salidas entre capas antes de construir en paralelo.
* **Dependencias justificadas:** Preferir estándares nativos y evitar librerías pesadas o externas innecesarias que agreguen fragilidad.

### 4. Precisión y diseño al servicio del usuario
La estética sirve a la claridad operativa:
* Interfaces sobrias, rápidas y libres de ruido visual o adornos sin función.
* Respeto estricto por la precisión, formatos y reglas propias del dominio del usuario.
* Accesibilidad, respuesta clara y adaptación real a los dispositivos donde se usará la herramienta.

### 5. Disciplina operativa y control de alcance
El orden del entorno refleja el orden del producto:
* **Entorno local limpio:** Trabajar en rutas locales dedicadas (fuera de carpetas sincronizadas que bloqueen archivos).
* **Fases atómicas e hilos frescos:** Dividir el desarrollo en etapas claras (Gobernanza → Núcleo → Estado → Interfaz → Auditoría) abriendo conversaciones limpias por fase para mantener alta precisión de los agentes.
* **Fronteras de alcance:** Cerrar un hito al 100 % antes de abrir el siguiente alcance (ej. separar desarrollo de despliegue o fases secundarias).

### 6. La gestión del conocimiento es parte del producto
El código que nadie entiende es un pasivo. Todo proyecto concluido incluye:
* Documentación clara para quien **usa** la herramienta.
* Documentación técnica concisa para quien la **mantiene** o la **replica**.
* Registro de lecciones aprendidas para mejorar el siguiente proyecto.

### 7. Identidad propia y ética profesional
* Toda solución se publica con identidad propia desde la versión 1.0, respetando estrictamente la propiedad intelectual y marcas de terceros.
* Protección permanente de credenciales, datos sensibles y privacidad de clientes o usuarios.

---

## Resumen de Valores Operativos

| Valoramos más… | …sobre… |
| :--- | :--- |
| **Reglas y planos aprobados** | Prompts improvisados |
| **Pruebas automáticas y auditoría real** | Confianza ciega en la salida del agente |
| **Arquitectura modular y limpia** | Código monolítico difícil de mantener |
| **Hitos cerrados con documentación** | Prototipos eternos sin cierre |
| **Simplicidad funcional y precisión** | Interfaces recargadas de adornos |

---

## Checklist Rápido de Aplicación (Para Cada Nuevo Proyecto)

### Antes de escribir código (Fase de Planificación)
- [ ] Carpeta local limpia creada y repositorio inicializado.
- [ ] `PRD.md` con alcance de v1.0 y exclusiones explícitas aprobado.
- [ ] `AGENTS.md` ligero configurado con la arquitectura de capas.
- [ ] Reglas (`.agents/rules/`) y habilidades (`.agents/skills/`) del dominio definidas.

### Durante la construcción (Fase de Ejecución)
- [ ] Trabajo dividido en fases con planes previos (`/plan`) e hilos limpios por etapa.
- [ ] Lógica central aislada de la interfaz y validada con pruebas unitarias.
- [ ] Cero dependencias innecesarias y cumplimiento de identidad propia.

### Antes de dar por cerrado el hito (Fase de Cierre)
- [ ] Suite de pruebas al 100 % en verde.
- [ ] Auditoría funcional y visual en entorno real (escritorio y móvil, si aplica).
- [ ] Manual de uso y cierre documentado sin deuda técnica pendiente.