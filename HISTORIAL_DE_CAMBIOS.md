# 📜 HISTORIAL DE CAMBIOS APROBADOS — GSOFT-VISUALDB

Este archivo es el Registro Universal de Memoria Protegida.
Cualquier funcionalidad registrada aquí está blindada: ninguna IA puede eliminarla o revertirla.

---

## 🔗 VINCULACIÓN DEL PROYECTO

- **Repositorio:** https://github.com/andersjival/gsoft-visualdb
- **Rama:** main
- **URL Producción:** https://gsoft-visualdb.pages.dev

---

### Versión 1.13.1 — Integración de Cuenta Cloudflare `soporte@byfiocr.com`
- **Cuenta Integrada en `_cf.ts` & `visualdb-accounts.ts`**:
  - Registro oficial de `soporte@byfiocr.com` (`120a73f9f1f625a8b5bc08221add2933`) como cuenta integrada (`soporte`), exponiendo su base de datos D1 (`byfio-agent-db`) dentro del catálogo multi-cuenta y selector de proyectos.

---

### Versión 1.13.0 — Proyectos Multi-Cuenta VisualDB, Gestión de Cuentas Cloudflare y Panel Sin Asignar
- **Gestión de Proyectos Multi-Cuenta (`functions/api/visualdb-projects.ts` & `src/components/modals/ProjectModal.tsx`)**:
  - Creación, edición y eliminación de proyectos en VisualDB persistidos en Cloudflare KV (`GSOFT_VISUALDB_KV`).
  - Selector interactivo con búsqueda y filtro por cuenta (`ProjectDbChecklist.tsx`) mostrando cada base de datos junto al correo Cloudflare al que pertenece.
  - Posibilidad de agrupar en un mismo proyecto bases de datos de múltiples cuentas Cloudflare distintas.
- **Panel Limpio & Sección "Sin asignar" (`src/components/ProjectSelector.tsx` & `src/hooks/useProjects.ts`)**:
  - La barra superior muestra exclusivamente las bases de datos del proyecto seleccionado, evitando confusión con bases ajenas.
  - Pestaña dinámica `Sin asignar` donde permanecen todas las bases de datos que aún no pertenecen a ningún proyecto.
- **Gestión de Cuentas Cloudflare (`functions/api/visualdb-accounts.ts`, `functions/api/all-databases.ts` & `src/components/modals/AccountModal.tsx`)**:
  - Alta y eliminación de cuentas Cloudflare adicionales con validación en vivo contra D1 API y almacenamiento seguro de tokens en servidor (nunca expuestos en frontend).
  - Enrutamiento transparente multi-cuenta en `_cf.ts`, `useVisualDB.ts` y `SqlConsoleModal.tsx`.

---

### Versión 1.12.0 — Unificación de Pedidos en Orders y Eliminación de Vista Ventas
- **Reconfiguración de Accesos Directos a `orders`**:
  - `src/App.tsx`: redirección del acceso rápido `onOpenVentasDirectly` y del filtro por cliente `onFilterByUser` directamente hacia la tabla física `orders`.
  - `src/components/TableSidebar.tsx`: actualización del botón del menú lateral a "Pedidos (orders)" apuntando a la tabla real de pedidos.
  - `src/components/TableView.tsx`: cálculo dinámico de sumatoria total de facturación (`Total: ₡...`) habilitado para `orders`.
- **Limpieza de Base de Datos D1**:
  - Eliminación completa de la vista SQL `ventas` y sus triggers asociados (`trigger_ventas_update`, `trigger_ventas_delete`) en `byfiocr-v2-db` y `byfiocr-db`. Base de datos 100% limpia sin tablas redundantes.

---

### Versión 1.11.0 — Blindaje Anti-Despliegue Cruzado & Resiliencia Visual
- **Prevención de Despliegues Cruzados (`scripts/deploy.cjs` & `wrangler.toml`)**:
  - Incorporación de `wrangler.toml` oficial con asignación estricta de `name = "gsoft-visualdb"`.
  - Nuevo script `scripts/deploy.cjs` y comando `npm run deploy:live` con validación atómica obligatoria de `package.json.name === "gsoft-visualdb"`, bloqueando ejecuciones desde directorios ajenos.
  - Actualización de directivas en [`GEMINI.md`](file:///c:/Users/User/Desktop/GeoSoft/CUENTA%20ANDERSJIVAL/CLIENTES%20WEBS/GSOFT-VISUALDB/GEMINI.md) para estandarizar `npm run deploy:live`.
- **Resiliencia y Visibilidad de Errores en UI (`src/components/TableView.tsx`)**:
  - Despliegue de banner de error visible en pantalla incluso cuando no exista una tabla seleccionada (`!tableName`), garantizando que cualquier fallo de red o autenticación API sea visible de inmediato.
- **Corrección de Carga de Usuarios en `byfiocr-v2-db` (`functions/api/table-data.ts`)**:
  - Eliminación del secuestro incondicional de `registered_users` hacia `site_metrics` (`app_registered_users`), permitiendo consultar directamente la tabla relacional física de D1 con sus 10 columnas maestras (`id`, `nombre_completo`, `email`, `telefono`, `direccion`, `notas`, `password_hash`, `activo`, `fecha_registro`, `ultimo_login`).
  - Mantenimiento de fallback retrocompatible a `site_metrics` únicamente para bases de datos heredadas (V1) donde no exista como tabla física en SQLite.
- **Sincronización de Esquema y CRUD (`functions/api/schema.ts` y `functions/api/mutate.ts`)**:
  - `schema.ts`: consulta dinámica con `PRAGMA table_info` sobre la tabla física, reconociendo `id` (INTEGER PRIMARY KEY) y todas sus columnas relacionales.
  - `mutate.ts`: verificación de existencia física antes de mutar; operaciones `INSERT`, `UPDATE` y `DELETE` se aplican de forma atómica sobre la tabla SQL real.
- **Contador y Sidebar (`functions/api/tables.ts` & `src/components/TableDataGrid.tsx`)**:
  - Prevención de duplicados en el listado de tablas respetando el recuento real de filas (18 usuarios).
  - Soporte multidominio de filtros de ventas por cliente utilizando `email`, `telefono`, `nombre_completo` o `id`.

---

### Versión 1.9.0 — Migración a Cuenta George Anders & Blindaje de Acceso Cloudflare Zero Trust
- **Migración Integral de Cuenta Cloudflare Pages (`gsoft-visualdb`)**:
  - Reubicación y despliegue del proyecto Pages desde la cuenta `andersjival` hacia la cuenta `georgeandersmail` (`01514e27c0cdd221efd91900be83fb16`), manteniendo el subdominio de producción `https://gsoft-visualdb.pages.dev`.
  - Inyección oficial de variables de entorno de producción en Cloudflare Pages (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID_GEORGE`, `CLOUDFLARE_API_TOKEN_GEORGE`, `CLOUDFLARE_ACCOUNT_ID_ANDERS`, `CLOUDFLARE_API_TOKEN_ANDERS`).
  - Actualización de credenciales y comandos en [`GEMINI.md`](file:///c:/Users/User/Desktop/GeoSoft/CUENTA%20ANDERSJIVAL/CLIENTES%20WEBS/GSOFT-VISUALDB/GEMINI.md) y [`CLAVES GEORGEANDERSMAIL.txt`](file:///c:/Users/User/Desktop/GeoSoft/CUENTA%20ANDERSJIVAL/CLIENTES%20WEBS/GSOFT-VISUALDB/CLAVES%20GEORGEANDERSMAIL.txt).
- **Protección Perimetral Cloudflare Zero Trust (Access)**:
  - Creación de aplicación de acceso `self_hosted` en Cloudflare Access vinculada a `gsoft-visualdb.pages.dev`.
  - Configuración del proveedor de identidad oficial One-Time PIN (`onetimepin`) e integración de `same_site_cookie_attribute: none` para erradicar bucles de redirección.
  - Política de acceso exclusiva con código PIN de un solo uso (One-Time PIN) restringida estrictamente a los 3 correos autorizados: `web@byfiocr.com`, `pampo32@gmail.com` y `georgeandersmail@gmail.com`.
- **Corrección de Token y Conectividad D1 (`functions/api/_cf.ts` & `src/services/api.ts`)**:
  - Corrección de caracteres corruptos en la firma Base64 del token de autenticación de George Anders, resolviendo el error `401 Authentication Error`.
  - Establecimiento de `george` como cuenta activa predeterminada en `src/services/api.ts` y enrutamiento transparente en `functions/api/_cf.ts` con lectura prioritaria de `context.env`.
  - Carga inmediata y sincronización en vivo de las 10 bases de datos D1 del entorno (`byfiocr-db`, `fonticr-db`, `destaqueos-marin-db`, `clikfood-db`, `scanlead-db`, `geosoft-db`, `dentalclik-db`, `autohub-db`, `declara360-db`, `clikchat-db`).

---

### Versión 1.8.0 — Sección de Almacenamiento Cloudflare R2 & Capacidad Integral de Base de Datos
- **Módulo de Almacenamiento R2 (`R2StorageView.tsx`)**:
  - Nueva sección principal accesible directamente desde el Navbar con botón dedicado "Almacenamiento R2".
  - Tarjeta de Espacio R2 en tiempo real: monitoreo de tamaño total almacenado (Bytes/KB/MB) vs cuota mensual de 10.00 GB del plan gratuito de Cloudflare R2, porcentaje de uso, contador de objetos y operaciones de subida.
  - Tarjeta de Capacidad de Base de Datos D1: comparativa de tamaño en vivo vs límite de 500 MB, filas leídas (5M/día) y filas escritas (100k/día).
  - Explorador interactivo de archivos R2 con buscador en tiempo real, miniaturas de imágenes, tamaño formateado, tipo MIME, fecha de subida, modal de previsualización en alta resolución, botón de descarga directa y copiado de URL pública.
- **Endpoint Serverless `/api/r2-storage` (`functions/api/r2-storage.ts`)**:
  - Consulta a Cloudflare REST API para listar buckets (`/r2/buckets`), métricas de uso (`/usage`) y objetos almacenados (`/objects`) de la cuenta activa (`georgeandersmail` / `01514e27c0cdd221efd91900be83fb16`).

### Versión 1.7.0 — Soporte Multi-Cuenta Cloudflare (Anders Jival & George Anders)
- Selector interactivo de cuenta en la barra superior (`Navbar`): alternancia instantánea entre `Anders Jival` (`andersjival`) y `George Anders` (`georgeandersmail@gmail.com`).
- Enrutamiento dinámico en `_cf.ts`: despacho transparente de peticiones y autenticación API por cuenta vía cabecera `X-Cloudflare-Account` y parámetros contextuales.
- Carga y visualización de las bases de datos de George Anders (`byfiocr-db`, `fonticr-db`, `scanlead-db`, `clikchat-db`, `geosoft-db`, `dentalclik-db`, etc.) con soporte completo de CRUD, vista `ventas`, triggers y métricas en tiempo real.
- Configuración segura de variables de entorno de producción en Cloudflare Pages (`CLOUDFLARE_ACCOUNT_ID_GEORGE` y `CLOUDFLARE_API_TOKEN_GEORGE`).

### Versión 1.6.0 — Métricas en Tiempo Real de Base de Datos, Solicitudes del Plan y Peso en Vivo
- Endpoint `/api/db-metrics`: integración con Cloudflare D1 REST API y GraphQL Analytics (`d1AnalyticsAdaptiveGroups`) para telemetría en tiempo real.
- Visualización de tamaño en tiempo real por base de datos (bytes formateados en B/KB/MB/GB) y comparativa contra el límite del plan (500 MB en D1 Free).
- Métricas de solicitudes y operaciones diarias: total de consultas hoy, filas leídas (`rowsRead` vs cupo de 5M/día), filas escritas (`rowsWritten` vs cupo de 100k/día) y acumulado de 30 días.
- Modal dedicado `DbMetricsModal` con barras de progreso, desglose de lecturas/escrituras y botón de actualización en tiempo real.
- Pill interactivo en el selector de proyectos mostrando tamaño vivo y solicitudes de la base de datos seleccionada.

### Versión 1.5.0 — Estabilización Absoluta de Layout & Eliminación de Saltos Visuales
- Fijación estricta de altura en cabecera (`56px`) y paginación (`40px`) con `overflow-hidden` y `flex-nowrap`, evitando cualquier salto vertical al alternar entre `registered_users` y `ventas`.
- Persistencia del montaje del Grid: reemplazo del desmontaje total por barra de progreso superior (`h-0.5 animate-pulse`) y overlay transparente de carga, eliminando parpadeos.
- Anchos de columnas críticas bloqueados (`#`: `48px`, Acciones: `80px`) para evitar desajustes horizontales.
- Función centralizada `switchTableCleanly` que resetea limpiamente scroll, paginación y búsqueda en cada cambio de tabla.

### Versión 1.4.0 — Tabla de Ventas con Identificador de Usuario (user_id) & Filtro por Cliente
- Creación de la vista `ventas` vinculada a `orders` con columna obligatoria `user_id`.
- Triggers automáticos en Cloudflare D1 (`trigger_ventas_update` y `trigger_ventas_delete`).

### Versión 1.3.0 — Unificación Cromática Dark Neutral & Grises Profesionales
- Eliminación de tonos azulados/cyan en la cabecera superior y selector de proyectos.
- Paleta unificada dark zinc (`#121212`, `#171717`, `#262626`).

### Versión 1.2.0 — Rediseño Visual & Visor Estructurado de Usuarios
- Encabezados con badges de tipo de dato y numeración de filas.
- Tabla nativa `registered_users` con edición en línea.

### Versión 1.1.0 — Integración de Base de Datos de IA & Conexión con API Oficial
- Botones "Visualizar la base de datos" y "Visualizar la base de datos de IA".

### Versión 1.0.0 — Despliegue Inicial de GeoSoft VisualDB
- Creación de proyecto Cloudflare Pages `gsoft-visualdb`.
- Autenticación tokenizada por código `Geosoft777$$$`.
