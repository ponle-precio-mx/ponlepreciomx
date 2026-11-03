# ProNSer — frontend

Interfaz en español construida con Next.js 15. La API Express está en `../backend`; el frontend consulta esa API mediante `BACKEND_URL` y redirige `/api/*` hacia ella.

## Ejecutar localmente

La API debe estar ejecutándose en `http://localhost:4000` con su base de datos configurada. Crea `frontend/.env.local` con:

```dotenv
BACKEND_URL=http://localhost:4000
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Desde `frontend/`, instala dependencias y arranca Next.js:

```powershell
npm.cmd install
npm.cmd run dev
```

Abre `http://localhost:3000`. Para comprobar la versión de producción usa `npm.cmd run build`; `npm.cmd test` ejecuta las pruebas de paginación del feed.

## Rutas principales

- `/`: anuncios y categorías de artículos; carrusel promocional debajo de la barra de categorías.
- `/services`: el mismo carrusel debajo de la navbar y un directorio sin imágenes con 31 especialidades más `Otros`. Las tarjetas abren `/services?category=...`, con la lista de proveedores y su panel de detalle. Las búsquedas `?q=...` abren resultados directamente.
- `/services/manage`: editor para un proveedor con perfil asignado; la publicación requiere aprobación para aparecer en el directorio.
- `/listings/new`, `/listings/manage`, `/listings/[id]/edit`: creación y gestión de anuncios.
- `/admin`: gestión de clientes y autorizaciones; exige una sesión administrativa vigente.

Las especialidades están definidas en `lib/serviceCategories.ts` a partir de `Los 30 servicios más solicitados en Sonora y México.docx` (el documento contiene 31 especialidades nombradas y `Otros`). Los tres banners actuales se editan en `components/PromoCarousel.tsx`; no existe aún un gestor de campañas publicitarias.

Consulta `../docs/architecture.md` para el flujo completo y `../docs/progress.md` para el registro de cambios. No guardes credenciales del backend en variables `NEXT_PUBLIC_*`.
