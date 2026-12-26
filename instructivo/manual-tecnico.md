# Manual Técnico — LINKSSMA V3 (Portal de Gestión Documental)

> Documento base de detalle técnico y de administración. Sirve como insumo para redactar el instructivo comercial final (con capturas de pantalla, branding y lenguaje de venta). No está pensado para el usuario final, sino para quien instala, administra o vende el producto.

**Versión del producto analizada:** LINKSSMA V3 (rama `main`)
**Cliente de referencia actual:** AESA — "Portal de Gestión Documental" (SSMA)
**Fecha de este relevamiento:** 2026-07-18

---

## Tabla de contenidos

1. [Qué es el producto](#1-qué-es-el-producto)
2. [Arquitectura general](#2-arquitectura-general)
3. [Estructura de archivos](#3-estructura-de-archivos)
4. [El "panel de administración": Google Sheets](#4-el-panel-de-administración-google-sheets)
5. [Guía de administración de contenido](#5-guía-de-administración-de-contenido)
6. [Funcionalidades para el usuario final](#6-funcionalidades-para-el-usuario-final)
7. [Instalación y ejecución local](#7-instalación-y-ejecución-local)
8. [Despliegue en producción](#8-despliegue-en-producción)
9. [Variables de entorno](#9-variables-de-entorno)
10. [Cómo clonar el producto para un nuevo cliente (white-label)](#10-cómo-clonar-el-producto-para-un-nuevo-cliente-white-label)
11. [PWA — instalación en el dispositivo del usuario](#11-pwa--instalación-en-el-dispositivo-del-usuario)
12. [Rendimiento y caché](#12-rendimiento-y-caché)
13. [Seguridad](#13-seguridad)
14. [Mantenimiento y solución de problemas](#14-mantenimiento-y-solución-de-problemas)
15. [Limitaciones conocidas / roadmap sugerido](#15-limitaciones-conocidas--roadmap-sugerido)
16. [Checklist de capturas sugeridas para el instructivo comercial](#16-checklist-de-capturas-sugeridas-para-el-instructivo-comercial)

---

## 1. Qué es el producto

LINKSSMA V3 es una **aplicación web tipo portal documental**, instalable como **PWA** (Progressive Web App), pensada para que una empresa publique y organice documentos, comunicados, capacitaciones y accesos rápidos a sistemas externos, sin necesidad de que el usuario final instale nada ni de que exista un backend tradicional con base de datos.

Lo particular del producto (y su principal ventaja de venta) es que **toda la administración del contenido se hace desde una planilla de Google Sheets**, sin tocar código ni contratar hosting de base de datos. Cualquier persona que sepa usar Excel/Sheets puede:

- Publicar o dar de baja documentos.
- Crear categorías nuevas.
- Subir comunicados destacados (carrusel).
- Agregar accesos directos a sistemas externos.
- Revisar el feedback/ideas que dejan los usuarios.

El caso de uso original es un **portal de Seguridad y Salud en el Trabajo (SSMA)** para una empresa minera/industrial (AESA), pero el diseño es genérico: sirve para cualquier organización que necesite un repositorio documental categorizado con buscador (RRHH, calidad, compliance, manuales internos, etc.).

---

## 2. Arquitectura general

```
┌─────────────────────┐        ┌──────────────────────────┐        ┌───────────────────────┐
│   Navegador/PWA      │  HTTP  │   Vercel (Hosting +       │  HTTP  │  Google Apps Script    │
│  index.html + app.js │ ─────▶ │   Serverless Functions)   │ ─────▶ │  (Code.gs, Web App)    │
│  (frontend estático)  │◀───── │   /api/data, /api/directos│◀────── │  lee/escribe            │
└─────────────────────┘        │   /api/feedback           │        └──────────┬────────────┘
                                └──────────────────────────┘                    │
                                                                                 ▼
                                                                     ┌───────────────────────┐
                                                                     │   Google Sheets         │
                                                                     │  (base de datos real)   │
                                                                     │  DB_DOCUMENTOS          │
                                                                     │  DIRECTOS               │
                                                                     │  FEEDBACK               │
                                                                     └───────────────────────┘
```

**Capas:**

1. **Frontend estático** (`public/index.html`, `public/app.js`, Tailwind vía CDN, Material Icons, Google Fonts). No hay build step ni framework (React/Vue) — es HTML + JS vanilla. Esto simplifica el mantenimiento y el despliegue.
2. **Backend "puente" en Vercel** (`api/*.js`): tres funciones serverless que solo reenvían la petición a Google Apps Script y cachean la respuesta. No tienen lógica de negocio ni acceden directo a Sheets.
3. **Backend real / motor de datos: Google Apps Script** (`Code.gs`), publicado como *Web App*. Es el único que habla con la planilla de Google Sheets. Expone tres acciones vía `doGet(e)`:
   - `?action=getData` → documentos activos.
   - `?action=getDirectos` → accesos directos.
   - `?action=saveFeedback&comentario=...` → guarda una sugerencia.
4. **Base de datos: Google Sheets**, identificada por `SPREADSHEET_ID` (hardcodeado en `Code.gs`, línea 2).

**Por qué esta arquitectura es un argumento de venta:**
- Costo de hosting prácticamente $0 (Vercel plan free + Google Sheets/Apps Script gratis).
- No requiere servidor de base de datos ni backend a medida.
- El cliente administra su contenido con una herramienta que ya conoce (Sheets).
- Se despliega en minutos y escala razonablemente bien gracias a la caché en dos niveles (ver [sección 12](#12-rendimiento-y-caché)).

---

## 3. Estructura de archivos

```
LINKSSMA V3_VERCEL/
├── api/                        # Funciones serverless de Vercel (Node.js)
│   ├── data.js                 # GET /api/data      → proxy a Apps Script action=getData
│   ├── directos.js             # GET /api/directos   → proxy a Apps Script action=getDirectos
│   └── feedback.js             # POST /api/feedback  → proxy a Apps Script action=saveFeedback
├── public/                     # ← CARPETA REALMENTE SERVIDA EN PRODUCCIÓN (ver nota)
│   ├── index.html               # Interfaz principal (HTML + Tailwind CDN)
│   ├── app.js                   # Toda la lógica de la SPA (render, modales, búsqueda, PWA, etc.)
│   ├── manifest.json             # Configuración PWA (nombre, íconos, colores)
│   ├── sw.js                     # Service worker (caché offline de estáticos)
│   └── LOGO.png                  # Ícono de la app / PWA
├── Code.gs                      # Backend real: Google Apps Script (se pega en el editor de Apps Script)
├── dev-server.js                # Servidor Node local que emula el entorno de Vercel (estáticos + /api)
├── vercel.json                  # Config de despliegue (outputDirectory: "public")
├── manifest.json / index.html / app.js / sw.js / LOGO.png  # copias en la raíz (LEGACY, ver nota)
├── package.json                  # Script "dev" únicamente, sin dependencias npm
├── .env.example                  # Plantilla de variables de entorno
└── README.md                     # Guía rápida original del proyecto
```

> ⚠️ **Nota importante — archivos duplicados en la raíz.**
> Existen dos copias de `index.html`, `app.js`, `manifest.json`, `sw.js` y `LOGO.png`: una en la **raíz** del repo y otra en **`public/`**. `vercel.json` define `"outputDirectory": "public"`, y `dev-server.js` sirve primero desde `public/` — es decir, **la copia real y vigente es la de `public/`**. Las copias de la raíz están desactualizadas (por ejemplo, no tienen el banner de instalación PWA ni el modal de accesos directos a pantalla completa) y deberían eliminarse o mantenerse sincronizadas manualmente para evitar confusión al editar. **Toda edición de contenido/código debe hacerse en `public/`.**

---

## 4. El "panel de administración": Google Sheets

No existe un panel de administración web tradicional (login, formularios, etc.). **La planilla de Google Sheets ES el panel de administración.** El spreadsheet se identifica por `SPREADSHEET_ID` en `Code.gs`:

```js
var SPREADSHEET_ID = '1-Yi2nfl7wI_OORzTpdrMCMdjXvrYVPQ_aVaVdMTaGlM';
```

Debe contener (al menos) estas hojas:

### 4.1 Hoja `DB_DOCUMENTOS` (obligatoria)

Es el catálogo de todo el contenido del portal: documentos, comunicados y capacitaciones. La fila 1 debe ser el encabezado; los datos empiezan en la fila 2. **El orden de las columnas es fijo** (se lee por índice, no por nombre de encabezado):

| Col. | Índice | Campo               | Tipo / formato                              | Descripción |
|------|--------|----------------------|----------------------------------------------|-------------|
| A    | 0      | `ID`                 | Texto/número libre                            | Identificador único de la fila. |
| B    | 1      | `TITULO`             | Texto                                          | Título mostrado en tarjetas, modal y carrusel. |
| C    | 2      | `DESCRIPCION_CORTA`  | Texto                                          | Bajada breve (tarjetas, buscador y subtítulo del modal). |
| D    | 3      | `DESCRIPCION_LARGA`  | Texto / **HTML permitido**                     | Contenido del detalle. Si está vacío, se usa `DESCRIPCION_CORTA`. Admite HTML (ver formato especial de la categoría `PAC` en 5.3). |
| E    | 4      | `CATEGORIA`          | Texto                                          | Define bajo qué botón aparece el documento. Ver categorías especiales (`Comunicado`, `PAC`) en la sección 5. |
| F    | 5      | `FECHA`               | Fecha (celda tipo fecha)                       | Se muestra formateada en el modal de detalle. |
| G    | 6      | `LINK_FOTO`           | URL                                             | Imagen de portada. Admite enlaces de Google Drive (se convierte automáticamente a URL directa). Si está vacío, se usa una imagen de reemplazo (fallback). |
| H    | 7      | `LINK_INFORMACION`    | URL                                             | Enlace principal del documento. Según el formato, la app decide cómo mostrarlo (ver 5.4). |
| I    | 8      | `ORDEN`               | Número                                          | Orden de aparición dentro de su categoría (y dentro del carrusel si es `Comunicado`). Menor = primero. |
| J    | 9      | `ESTADO`              | Texto: `activo` / cualquier otro valor          | **Solo las filas con `ESTADO = "activo"` (sin distinguir mayúsculas) se muestran en la app.** Cualquier otro valor (`inactivo`, `borrador`, vacío, etc.) las oculta sin necesidad de borrar la fila. |

**Cómo dar de baja un documento sin eliminarlo:** cambiar la columna J (`ESTADO`) a cualquier valor distinto de `activo` (por ejemplo `inactivo`). Vuelve a aparecer con solo escribir `activo` de nuevo (sujeto a la caché, ver sección 12).

### 4.2 Hoja `DIRECTOS` (opcional)

Alimenta la fila de **"Accesos Directos"** (los círculos rojos deslizables debajo del carrusel de comunicados). Encabezado en fila 1, datos desde fila 2:

| Col. | Índice | Campo    | Descripción |
|------|--------|----------|-------------|
| A    | 0      | `ID`     | Identificador. Filas sin `ID` **o** sin `Link` se descartan. |
| B    | 1      | `Orden`  | Número. Define el orden de izquierda a derecha. |
| C    | 2      | `Link`   | URL que se abre dentro del modal de pantalla completa (iframe). |
| D    | 3      | `Titulo` | Texto corto mostrado debajo del ícono circular. |

Nota especial: si el `Titulo` contiene la palabra **"intervenciones"** (sin importar mayúsculas), el ícono se resalta con un anillo rojo animado (pulso) para llamar la atención — es un comportamiento hardcodeado pensado para accesos críticos/urgentes.

### 4.3 Hoja `FEEDBACK` (autogenerada)

No hace falta crearla manualmente: la crea `Code.gs` automáticamente la primera vez que alguien envía un comentario desde el botón **"Buzón de Mejoras"**. Columnas: `ID`, `Comentario`, `Fecha`. Sirve como buzón de sugerencias de los usuarios — se revisa manualmente abriendo la hoja.

### 4.4 Publicación del Apps Script como Web App

Para que las hojas queden expuestas a la app web:

1. Abrir el spreadsheet → **Extensiones → Apps Script**.
2. Pegar/mantener el contenido de `Code.gs`.
3. Verificar que `SPREADSHEET_ID` apunte al spreadsheet correcto (por defecto usa `SpreadsheetApp.openById`, así que puede vivir en un archivo de script separado del propio spreadsheet).
4. **Implementar → Nueva implementación → Tipo: Aplicación web.**
5. Configurar:
   - **Ejecutar como:** *Yo (tu cuenta)* — para que use los permisos del dueño de la planilla, no del usuario que visita la app.
   - **Quién tiene acceso:** *Cualquier usuario* — necesario para que Vercel pueda llamarlo sin autenticación.
6. Copiar la URL `.../exec` generada → es el valor de `APPS_SCRIPT_URL`.
7. **Cada vez que se modifica `Code.gs` hay que crear una *nueva implementación*** (o "Gestionar implementaciones" → editar) para que los cambios de código tomen efecto; guardar el archivo no alcanza.

---

## 5. Guía de administración de contenido

Esta sección es la que más se traducirá al instructivo comercial "con capturas", ya que es lo que va a usar el cliente día a día.

### 5.1 Agregar un documento nuevo

1. Abrir la hoja `DB_DOCUMENTOS`.
2. Agregar una fila nueva al final con: `ID`, `TITULO`, `DESCRIPCION_CORTA`, `DESCRIPCION_LARGA`, `CATEGORIA`, `FECHA`, `LINK_FOTO`, `LINK_INFORMACION`, `ORDEN`, `ESTADO = activo`.
3. Esperar hasta 5 minutos (caché) o forzar el refresco (ver sección 12) para verlo reflejado.

### 5.2 Crear una categoría nueva

No requiere tocar código: **cualquier texto que se escriba en la columna `CATEGORIA`** genera automáticamente un botón nuevo en el dashboard, con el conteo de ítems. Si el nombre de la categoría no está en el mapa de íconos predefinido, se usa un ícono de carpeta genérico por defecto.

Íconos predefinidos actualmente (`public/app.js`, objeto `CATEGORY_ICONS`):

| Categoría      | Ícono (Material Icons) |
|----------------|--------------------------|
| `PETS`         | `description`             |
| `Estándares`   | `rule`                    |
| `IPERC`        | `warning_amber`           |
| `Capacitación` | `school`                  |
| `Examen`       | `quiz`                    |
| `Otros`        | `folder`                  |
| *(cualquier otra)* | `folder` (por defecto) |

> Para asignar un ícono distinto a una categoría nueva es la única parte de este flujo que sí requiere tocar código: agregar la entrada correspondiente en `CATEGORY_ICONS` dentro de `public/app.js`.

### 5.3 Categorías con comportamiento especial

- **`Comunicado`**: no aparece como botón de categoría. En cambio, todos los documentos con esta categoría alimentan el **carrusel destacado** (hero) en la parte superior del portal, ordenados por `ORDEN`, con cambio automático cada 5 segundos y swipe táctil.
- **`PAC`** (Programa Anual de Capacitaciones, en el caso de AESA — el nombre de categoría es libre pero el comportamiento se activa exactamente con el texto `PAC`): la `DESCRIPCION_LARGA` debe contener una **tabla HTML** (`<table>...</table>`) con 4 columnas por fila:
  1. Columna 0: nombre de la capacitación/documento (texto).
  2. Columna 1: enlace para **"Rendir"** (examen).
  3. Columna 2: enlace para **"Ver"** (presentación).
  4. Columna 3: enlace para **"Ver"** (video).

  Cada celda de enlace puede contener un `<a href="...">` o simplemente el texto de la URL — la app lo detecta con una expresión regular. Si una celda está vacía, se muestra "Sin enlace" en gris. La app transforma automáticamente la tabla cruda en botones de colores (azul = examen, verde = presentación, ámbar = video) y agrega un botón fijo "Ver Cronograma PAC" que abre el enlace externo configurado en `index.html` (`#openPacExternalBtn`, dentro de `#pacExternalModal`).

  Los enlaces de esta tabla se abren en un **modal interno con iframe** (o reproductor de video si el enlace apunta a un archivo `.mp4/.webm/.ogg/.m4v/.mov` directo), sin sacar al usuario de la app.

### 5.4 Cómo se interpreta el campo `LINK_INFORMACION`

La app detecta automáticamente el tipo de enlace y decide cómo mostrarlo dentro del modal de detalle (`public/app.js`, función `openModal`):

| Tipo de enlace detectado | Patrón | Resultado en el modal |
|---|---|---|
| YouTube | `youtube.com/watch?v=`, `youtube.com/embed/`, `youtu.be/`, `/shorts/` | Reproductor embebido (`youtube-nocookie.com`). |
| Google Drive | `drive.google.com/file/d/...`, `open?id=...`, `uc?id=...` | Vista previa embebida de Drive (`/preview`). |
| Video directo | Termina en `.mp4`, `.webm`, `.ogg`, `.m4v`, `.mov` | Reproductor HTML5 nativo. |
| Cualquier otra URL | — | Se muestra la imagen de portada (`LINK_FOTO`) + botón **"Ver más"** que abre el enlace en una pestaña nueva. |
| Vacío o `#` | — | Solo se muestra la imagen, sin botón de enlace. |

### 5.5 Cómo cargar imágenes (`LINK_FOTO`)

Se recomienda usar **Google Drive**: subir la imagen, compartirla como "Cualquier usuario con el enlace" y pegar el link de Drive tal cual (`.../file/d/ID/view...` o `?id=ID`) — la función `getDirectImageUrl` en `app.js` extrae el ID y arma automáticamente la URL de visualización directa (`drive.google.com/uc?export=view&id=...`). También acepta URLs de imagen directas de cualquier otro origen. Si el campo está vacío, se usa una imagen de reemplazo (constante `FALLBACK_IMAGE` en `app.js`) para que la tarjeta nunca se vea rota.

### 5.6 Accesos directos (círculos rojos deslizables)

Se administran 100% desde la hoja `DIRECTOS` (ver 4.2). No requieren código nuevo salvo el caso especial de "intervenciones" ya descrito. El último círculo de la fila ("Buzón Mejoras") es fijo, viene con la plantilla y no se administra desde la hoja — abre el modal de feedback.

### 5.7 Botón de emergencia

El botón rojo de "warning" en el header abre un modal con una imagen (flujograma de emergencia). La URL de esa imagen está **hardcodeada** en `app.js` (constante `EMERGENCY_IMAGE_URL`), no en la planilla. Para cambiarla hay que editar el código y volver a desplegar.

### 5.8 Buzón de mejoras / feedback

Botón con ícono de bombilla. Permite a cualquier usuario enviar una sugerencia de texto libre (mínimo 5 caracteres). Se guarda automáticamente en la hoja `FEEDBACK` vía `POST /api/feedback` → Apps Script. No requiere moderación ni aprobación; queda visible para el administrador en la planilla.

---

## 6. Funcionalidades para el usuario final

Resumen de lo que ve/usa la persona que consume el portal (útil como checklist de features para el material de venta):

- **Splash/loading screen** con mensajes de estado mientras carga (timeout de 30s con mensaje de error si la conexión falla).
- **Carrusel de comunicados destacados** (categoría `Comunicado`), con indicadores, autoplay cada 5s y swipe táctil.
- **Accesos Directos**: fila horizontal deslizable de atajos a sistemas/enlaces externos, abiertos en modal de pantalla completa con barra superior fija y botón de volver (comportamiento tipo app nativa, pensado para mobile).
- **Dashboard por categorías**: grilla de tarjetas con conteo de documentos por categoría, orden alfabético, con efecto de "linterna" (spotlight que sigue el cursor/dedo) y auto-ajuste de tamaño de fuente en títulos largos.
- **Buscador instantáneo**: overlay de pantalla completa, con debounce de 350ms, resalta (`<mark>`) el término buscado en título y descripción, busca sobre todo el catálogo (todas las categorías a la vez).
- **Carga incremental ("Cargar más")**: paginación de 12 ítems por tanda dentro de cada categoría, en vez de cargar todo de una vez.
- **Modal de detalle de documento**: imagen o embed (YouTube/Drive/video) según corresponda, descripción corta y larga, fecha, botón de enlace externo si aplica, y navegación con flechas ← → entre documentos de la misma categoría sin cerrar el modal.
- **Zoom de imagen**: modal dedicado con zoom por rueda del mouse, pinch-to-zoom táctil y arrastre (pan) cuando hay zoom aplicado.
- **Botón de emergencia**: siempre visible en el header, accesible en un toque.
- **Buzón de mejoras**: formulario de feedback con estados de envío (cargando/éxito/error) vía notificaciones tipo "toast".
- **Instalación como PWA**: banner propio de instalación (además del prompt nativo del navegador) y modo standalone (sin barra de direcciones) una vez instalada. Ver sección 11.
- **Diseño responsive**: mobile-first (grilla de 2 columnas en mobile) con ajustes para tablet/desktop.
- **Estado vacío**: pantalla dedicada si el backend no devuelve documentos.
- **Manejo de errores global**: cualquier error de JS visible se muestra como notificación no bloqueante en pantalla (útil para soporte remoto).

---

## 7. Instalación y ejecución local

### Requisitos
- Node.js (cualquier versión moderna con soporte de `fetch` global — Node 18+).
- Sin dependencias npm de terceros (`package.json` no declara ninguna): el servidor de desarrollo (`dev-server.js`) usa solo módulos nativos de Node (`http`, `fs`, `path`, `url`).

### Pasos

```bash
npm install     # no hay dependencias reales, pero deja package-lock.json consistente
npm run dev      # ejecuta dev-server.js
```

Abrir `http://localhost:3000`.

`dev-server.js` **emula el comportamiento de Vercel en local**:
- Sirve los estáticos desde `public/` (con fallback a la raíz del proyecto y luego a `public/index.html` como SPA fallback).
- Enruta cualquier request a `/api/*` ejecutando el archivo `api/<nombre>.js` correspondiente, simulando el objeto `res` de Vercel (`status()`, `json()`, `setHeader()`, `end()`).
- Recarga el handler de la API en cada request (`delete require.cache[...]`) para reflejar cambios sin reiniciar el servidor.
- Carga variables desde `.env.local` automáticamente (parser simple línea por línea, sin librería `dotenv`).

### Cambiar el puerto

```powershell
$env:PORT = 4000
npm run dev
```

o definiendo `PORT` en `.env.local`.

### Requisito para que la API funcione en local

`.env.local` debe tener `APPS_SCRIPT_URL` apuntando a una implementación real de Apps Script (ver sección 4.4); si no, `/api/data` devolverá error 500 porque `process.env.APPS_SCRIPT_URL` es `undefined`.

---

## 8. Despliegue en producción

Plataforma objetivo: **Vercel**.

1. Conectar el repositorio de Git a un proyecto de Vercel.
2. Vercel detecta `vercel.json`:
   ```json
   {
     "version": 2,
     "outputDirectory": "public",
     "functions": { "api/*.js": { "maxDuration": 15 } }
   }
   ```
   Esto le dice a Vercel que sirva `public/` como sitio estático y despliegue cada archivo de `api/` como función serverless independiente (Node.js), con un timeout máximo de 15 segundos.
3. Configurar la variable de entorno `APPS_SCRIPT_URL` en el dashboard de Vercel (Project Settings → Environment Variables) — **no se sube por `.env.local`**, ese archivo está en `.gitignore`.
4. Build command: no requiere build real; `npm install` es suficiente (no hay paso de compilación, es HTML/JS estático).
5. Desplegar y verificar:
   - Que `/` cargue el portal.
   - Que `/api/data` devuelva JSON con documentos.
   - Que `/manifest.json`, `/sw.js` y `/LOGO.png` respondan 200 (necesarios para PWA).
6. `.vercelignore` controla qué archivos no se suben al build de Vercel (revisar su contenido si algo no aparece como se espera).

**Dominios personalizados:** se gestionan 100% desde el dashboard de Vercel (fuera del alcance de este repo).

---

## 9. Variables de entorno

| Variable | Dónde se define | Obligatoria | Descripción |
|---|---|---|---|
| `APPS_SCRIPT_URL` | `.env.local` (dev) / Vercel Project Settings (prod) | Sí | URL `.../exec` de la implementación del Web App de Apps Script. Sin ella, las 3 rutas `/api/*` fallan. |
| `PORT` | `.env.local` (dev) | No (default `3000`) | Puerto del servidor local `dev-server.js`. No aplica en producción (Vercel gestiona el puerto). |

No hay claves de API, tokens ni secretos adicionales: la seguridad de acceso a los datos recae en la configuración de "Ejecutar como / Acceso" del propio Apps Script (ver sección 13).

---

## 10. Cómo clonar el producto para un nuevo cliente (white-label)

Como el objetivo declarado es **vender este software a más de un cliente**, este es el checklist de "productización" para replicar el portal con otra marca sin reescribir lógica:

1. **Google Sheets**: crear un spreadsheet nuevo para el cliente con las hojas `DB_DOCUMENTOS` y `DIRECTOS` (mismas columnas, sección 4).
2. **Apps Script**: crear un proyecto de Apps Script nuevo (o reutilizar `Code.gs`), actualizar `SPREADSHEET_ID` con el ID del nuevo spreadsheet, publicar como Web App (sección 4.4) y obtener la nueva URL `.../exec`.
3. **Repositorio/proyecto Vercel**: duplicar el proyecto (o crear uno nuevo apuntando al mismo repo con distinta variable de entorno) y setear `APPS_SCRIPT_URL` con la URL del paso 2.
4. **Branding a reemplazar** (todo dentro de `public/`):
   - `LOGO.png` — ícono PWA y favicon.
   - `manifest.json` — `name`, `short_name`, `description`, `background_color`, `theme_color`.
   - `index.html`:
     - `<title>`, meta `theme-color`, `apple-mobile-web-app-title`.
     - Paleta de colores en el bloque `tailwind.config` (`aesa-blue`, `aesa-red`, `aesa-dark`, `aesa-gray`, `aesa-text`, `aesa-accent`).
     - Logo del header (actualmente una URL externa hardcodeada a `aesa.com.pe`, no un archivo local — **cambiar por el logo del cliente nuevo**).
     - Imagen de fondo del `body` (URL de Google Drive hardcodeada en el CSS inline).
     - Texto del banner de instalación PWA ("Gestión Documental", dominio de ejemplo).
     - URL del `EMERGENCY_IMAGE_URL` en `app.js` si el cliente usa el botón de emergencia.
   - `app.js`: revisar `CATEGORY_ICONS` y `FALLBACK_IMAGE` si las categorías del nuevo cliente son distintas.
5. **Dominio**: asignar el dominio o subdominio del cliente en Vercel.
6. **Carga inicial de contenido**: poblar `DB_DOCUMENTOS` con al menos un documento por categoría para evitar el estado vacío.

> Este flujo confirma que el producto está diseñado en la práctica como una **plantilla multi-tenant manual** (un despliegue + un spreadsheet + un Apps Script por cliente), no como un SaaS multi-cliente sobre una sola instancia. Es un dato relevante para el pricing/modelo de venta: cada cliente nuevo implica repetir estos pasos, no simplemente crear una cuenta.

---

## 11. PWA — instalación en el dispositivo del usuario

- `manifest.json` define nombre, ícono (`LOGO.png` en 192x192 y 512x512, mismo archivo para ambos tamaños), `display: standalone`, orientación `portrait` y colores de tema/fondo.
- `sw.js` (service worker) cachea únicamente los estáticos (`/`, `/index.html`, `/app.js`, `/LOGO.png`, `/manifest.json`) bajo la caché `aesa-portal-v1`; **las llamadas a `/api/*` nunca se cachean por el service worker** (siempre van a red), y se auto-purgan versiones de caché anteriores al activar un nuevo SW.
- Además del prompt nativo del navegador, la app tiene un **banner propio de instalación** (`#pwaInstallBanner` en `index.html` + lógica en la parte final de `app.js`):
  - Escucha el evento `beforeinstallprompt`, lo intercepta y muestra un banner personalizado en la parte superior con botón "Instalar" y botón de cerrar (✕).
  - Si el usuario cierra el banner, se guarda en `sessionStorage` (`pwa-dismissed`) para no volver a mostrarlo en esa sesión.
  - El banner se oculta automáticamente si la PWA ya fue instalada (evento `appinstalled`).
- Compatibilidad: el evento `beforeinstallprompt` es soportado por navegadores basados en Chromium (Chrome/Edge/Android). En iOS/Safari no existe ese evento, por lo que la instalación debe explicarse manualmente al usuario (Compartir → "Agregar a inicio") — punto a cubrir en el instructivo visual.

---

## 12. Rendimiento y caché

Hay **dos niveles de caché independientes**, importantes para explicar por qué un cambio en la planilla puede tardar en verse reflejado:

1. **Caché de Apps Script (`CacheService`)**, dentro de `Code.gs`, función `getActiveData()`:
   - Guarda el resultado ya procesado de `DB_DOCUMENTOS` bajo la clave `DB_DOCUMENTOS_CACHE` por **300 segundos (5 minutos)**.
   - Si el JSON resultante supera ~100 KB (límite de `CacheService`), no se guarda en caché (se registra un warning en logs, pero no rompe la app).
   - `getDirectosData()` (hoja `DIRECTOS`) **no usa esta caché** — siempre lee en vivo del spreadsheet.
2. **Caché HTTP en las funciones de Vercel** (`api/data.js`, `api/directos.js`), vía header `Cache-Control`:
   - `/api/data`: `s-maxage=300, stale-while-revalidate` (5 minutos).
   - `/api/directos`: `s-maxage=60, stale-while-revalidate` (1 minuto).
   - `/api/feedback` no tiene caché (es un `POST`).

**Implicancia práctica para el administrador:** después de editar `DB_DOCUMENTOS`, el cambio puede tardar hasta ~5 minutos en verse en el portal (por la suma de ambas capas de caché). Los accesos directos (`DIRECTOS`) se actualizan más rápido (hasta 1 minuto por la caché de Vercel, sin caché adicional del lado de Apps Script).

**Manejo de fallas:** si `SpreadsheetApp.openById` falla (ID incorrecto, permisos revocados, etc.), `getActiveData()` **no rompe la app**: devuelve un array con un documento "dummy" (`ID: "DUMMY"`, título "ERROR DE ACCESO AL SHEET") para que el frontend siempre tenga algo que renderizar en vez de quedar en blanco.

---

## 13. Seguridad

- **Sanitización básica de HTML** (`sanitizeHTML` en `app.js`): al renderizar `DESCRIPCION_LARGA`, se eliminan tags `<script>`, atributos `on*=` (`onclick`, `onerror`, etc.) y se neutraliza `javascript:` en URLs. Es una sanitización simple por expresiones regulares, **no equivalente a una librería robusta tipo DOMPurify** — suficiente para contenido cargado por editores de confianza (el propio cliente vía Sheets), pero no pensada para contenido de terceros no confiables.
- **Validación de feedback**: el backend (`api/feedback.js` y `Code.gs`) exige `comentario` como string de al menos 5 caracteres; no hay límite superior de longitud explícito ni rate-limiting.
- **Sin autenticación de usuarios finales**: el portal es público para quien tenga la URL (no hay login). El control de acceso, si se necesita, debería resolverse a nivel de red/dominio (ej. Vercel Password Protection en planes pagos, VPN corporativa, etc.) — **no está implementado en el código**.
- **Exposición del Apps Script**: al configurarse como "Cualquier usuario" puede acceder, la URL `.../exec` es de facto pública. No expone credenciales, pero sí las acciones `getData`/`getDirectos`/`saveFeedback`. No hay autenticación por token entre Vercel y Apps Script.
- **`SPREADSHEET_ID` hardcodeado** en el código fuente de `Code.gs` (no es secreto per se, pero al vivir en el editor de Apps Script no queda expuesto en el bundle del frontend).
- **CORS/Frames**: `Code.gs` fija `setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)` para su propio HTML de fallback (no aplica al flujo normal de la SPA, que consume JSON).

---

## 14. Mantenimiento y solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| El portal queda cargando y luego dice "Tiempo de espera agotado" | `/api/data` no responde en 30s, o `APPS_SCRIPT_URL` mal configurada | Revisar variable de entorno en Vercel; probar la URL `.../exec?action=getData` directamente en el navegador. |
| Aparece un documento con título "ERROR DE ACCESO AL SHEET" | Apps Script no puede abrir el spreadsheet (ID incorrecto o permisos) | Verificar `SPREADSHEET_ID` en `Code.gs` y que la cuenta que "ejecuta como" tenga acceso al spreadsheet. |
| Cambié la planilla y no veo el cambio | Caché de 5 minutos (Apps Script + Vercel) | Esperar hasta 5 minutos, o reducir/quitar temporalmente los valores de caché para pruebas. |
| Cambié `Code.gs` y no se refleja | No se creó una nueva implementación del Web App | En Apps Script: Implementar → Gestionar implementaciones → editar/nueva versión. |
| Un documento no aparece pese a estar bien cargado | Columna `ESTADO` (J) no dice exactamente algo que normalice a `"activo"` | Revisar espacios extra o mayúsculas raras (el código hace `trim().toLowerCase()`, así que "Activo " funciona, pero cualquier otra palabra no). |
| Las categorías no muestran el ícono esperado | Nombre de categoría no está en `CATEGORY_ICONS` | Agregar la entrada en `public/app.js` o aceptar el ícono de carpeta por defecto. |
| La tabla PAC no genera botones | La celda no es realmente un `<table>` HTML válido, o el índice de columnas no coincide (0=título, 1=examen, 2=presentación, 3=video) | Revisar el HTML pegado en `DESCRIPCION_LARGA`; debe tener exactamente esa estructura de columnas. |
| El banner de instalación PWA no aparece | Navegador no soporta `beforeinstallprompt` (Safari/iOS), la PWA ya está instalada, o el usuario ya lo cerró en esta sesión (`sessionStorage`) | Verificar navegador; en iOS explicar instalación manual. |
| Cambié `index.html`/`app.js` en la raíz y no pasa nada en producción | Producción sirve desde `public/`, no desde la raíz (ver sección 3) | Editar siempre en `public/`. |

---

## 15. Limitaciones conocidas / roadmap sugerido

Para tener expectativas claras de cara a una venta (qué se puede prometer y qué no, salvo desarrollo adicional):

- No hay panel de administración web con login: la edición es 100% vía Google Sheets. Es una ventaja de simplicidad, pero también un límite si el cliente pide roles de usuario, edición asistida o validaciones de formulario al cargar contenido.
- No hay analítica/estadísticas de uso incorporada (qué documentos se ven más, quién entra, etc.).
- No hay buscador por categoría/filtros avanzados, solo búsqueda de texto libre en título/descripción corta.
- El feedback no tiene bandeja de respuesta ni notificaciones — solo queda como fila en una hoja de cálculo.
- El ícono de manifest usa la misma imagen para 192x192 y 512x512 (no hay una versión de alta resolución dedicada).
- La sanitización de HTML es básica (ver sección 13); si en el futuro se permite que usuarios no confiables carguen `DESCRIPCION_LARGA`, habría que reforzarla.
- Multi-cliente = multi-despliegue manual (sección 10); no existe hoy un modelo SaaS de "una instancia, muchos clientes/tenants".

---

## 16. Checklist de capturas sugeridas para el instructivo comercial

Lista de pantallas/flujos a capturar cuando se arme el instructivo visual final (para venta/onboarding):

**Vista del usuario final (mobile y desktop):**
- [ ] Pantalla de carga inicial.
- [ ] Carrusel de comunicados en el home.
- [ ] Fila de Accesos Directos y su modal de pantalla completa.
- [ ] Dashboard de categorías (grilla de botones).
- [ ] Listado de tarjetas dentro de una categoría + botón "Cargar más".
- [ ] Buscador abierto con resultados resaltados.
- [ ] Modal de detalle de documento: caso con imagen, caso con video de YouTube embebido, caso con PDF/Drive embebido.
- [ ] Vista especial de la categoría `PAC` con la tabla de botones (Rendir/Ver/Ver).
- [ ] Modal de zoom de imagen (con gesto de pellizco en mobile).
- [ ] Modal de botón de emergencia.
- [ ] Modal/formulario del Buzón de Mejoras + toast de confirmación.
- [ ] Banner de instalación PWA + app instalada en modo standalone (ícono en escritorio/celular).

**Vista de administración (Google Sheets):**
- [ ] Hoja `DB_DOCUMENTOS` con columnas explicadas (capturar con datos de ejemplo, no reales del cliente).
- [ ] Hoja `DIRECTOS`.
- [ ] Hoja `FEEDBACK` con sugerencias recibidas.
- [ ] Editor de Apps Script y pantalla de "Nueva implementación" (Web App).
- [ ] Dashboard de Vercel con el proyecto desplegado y variables de entorno.

**Diagramas:**
- [ ] Diagrama de arquitectura simplificado (versión gráfica del de la sección 2), sin jerga técnica, para el pitch comercial.
