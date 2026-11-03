# Panel administrativo — operación y activación

Estado al 2026-10-03: el usuario autorizó expresamente las migraciones `0009` y `0010`, y quedaron aplicadas a la base configurada. Se comprobó que el historial de Drizzle pasó de 9 a 11 entradas, existen las tablas y la función de limpieza, y `vehicles`/`real-estate` tienen `free_limit = 0`. La cuenta activa `juangarcia@prueba.com` recibió rol `admin` mediante bootstrap, con una entrada de auditoría y revocación de sus sesiones anteriores. Debe iniciar sesión nuevamente.

Antes de migrar, la revisión automática había rechazado el cambio por afectar reglas y visibilidad globales sin autorización explícita; el usuario la proporcionó después. La comprobación previa halló cero anuncios de vehículos/inmuebles. La base conserva dos perfiles de servicios previos; sus anuncios necesitan el nuevo flujo de autorización para aparecer públicamente.

## Reglas confirmadas

- Artículos generales: gratuitos, ilimitados, sin permiso administrativo.
- Todo vehículo, incluida moto, cuatrimoto, tractor, camión y embarcación: categoría `vehicles`, autorización requerida. Bienes raíces de venta o renta: `real-estate`, autorización requerida. Todos los servicios requieren perfil asignado y publicación aprobada.
- Se autoriza cada anuncio individualmente o se concede una cantidad por categoría con vencimiento. Las autorizaciones individuales no consumen ese cupo. Reducirlo por debajo de los anuncios activos vinculados se rechaza.
- Al vencer, el anuncio desaparece de consultas públicas inmediatamente. Se conserva durante siete días de 24 horas. Una renovación en ese plazo recupera automáticamente los anuncios activos retenidos; vendidos o retirados voluntariamente conservan su estado.
- Después de la gracia se elimina únicamente la publicación pagada. Se conservan la cuenta y el perfil del negocio; el proveedor deberá capturar un anuncio nuevo y obtener autorización. Un anuncio nunca aprobado, sin fecha de vencimiento, no se elimina por este proceso.
- La clasificación depende de la categoría seleccionada: no hay un clasificador automático que detecte vehículos o inmuebles publicados erróneamente como artículos generales.

## Comandos de activación ejecutados

Se ejecutaron desde `backend/` con Node disponible en PATH:

```powershell
npm.cmd run build
npm.cmd run db:migrate
npm.cmd run admin:bootstrap -- --email juangarcia@prueba.com
npm.cmd run start
```

Las migraciones conservaron cuentas y perfiles. Los anuncios pagados existentes sin aprobación quedan ocultos hasta autorizarlos; no había anuncios de vehículos ni inmuebles en la comprobación previa. Coordinar el despliegue del API/UI actual: el backend publicado previamente puede devolver un error al intentar crear anuncios pagados bajo la nueva restricción SQL.

El bootstrap valida que la cuenta exista y esté activa, asigna el rol y registra auditoría. Revoca sus sesiones previas incrementando la versión de sesión: se debe iniciar sesión otra vez para ver `Administración`. No hay asignación de roles mediante registro público ni mediante el panel.

El API y frontend locales se iniciaron con el esquema nuevo (ambos responden HTTP 200). `/api/services` devuelve una lista pública vacía hasta que se creen y aprueben publicaciones para los dos perfiles anteriores. Se ejecutaron cinco regresiones de integración contra ambos servidores y la base configurada: sesión/revocación, artículos gratuitos/concurrencia, cuenta inactiva, feed paginado y editor de anuncios con imagen temporal en R2. Pasaron y sus fixtures se limpiaron. Falta abrir `/admin` con la sesión nueva del administrador, revisar la UI en un navegador conectado y publicar la versión actual de API/UI.

## Uso del panel

Buscar o registrar al cliente. Registrar una cuenta no envía correo automáticamente; el botón de enlace de contraseña es una acción explícita y utiliza la recuperación existente. El panel permite aprobar/renovar anuncios, asignar cupos por categoría, pausar accesos y asignar un único perfil de servicios. Cada autorización requiere vencimiento futuro y nota; importe MXN y referencia son registros manuales, sin cobro ni verificación bancaria automática. El historial conserva las últimas 30 acciones por cliente; la búsqueda muestra hasta 30 cuentas y las colas hasta 50 anuncios de cada tipo.

El directorio público `/services` presenta las 31 especialidades nombradas en `Los 30 servicios más solicitados en Sonora y México.docx` más `Otros`. Al asignar un perfil de negocio, usar el nombre de una especialidad del catálogo para que aparezca bajo esa tarjeta; las categorías personalizadas se muestran en `Otros` cuando la publicación está activa. El editor del proveedor ofrece los nombres del catálogo como sugerencias.

Los endpoints administrativos exigen sesión activa y rol actual leído de la base. Las mutaciones exigen JSON y validan el origen contra `FRONTEND_URL`; configurar el dominio exacto en despliegue. Expiración y capacidad se vuelven a comprobar en servicios/SQL; el propietario no puede asignarse permisos con PATCH.

## Limpieza y pruebas

La API ejecuta limpieza al iniciar y cada 60 segundos mientras permanece encendida. Si el host duerme, programar externamente este comando con acceso al entorno del backend:

```powershell
npm.cmd run publications:expire
```

Las consultas ocultan anuncios vencidos y excluyen anuncios fuera de gracia aunque la limpieza física espere a la siguiente ejecución. No se eliminan automáticamente archivos R2: puede haber referencias compartidas con perfiles.

Verificación sin tocar la base configurada ni enviar correos:

```powershell
npm.cmd run test:isolated
node --test dist/tests/*.test.js
```

La primera orden compila y ejecuta PostgreSQL en memoria con las migraciones y rutas reales. Se verificaron 8 pruebas aisladas y 18 unitarias. El runner `tsx` presenta una limitación de consulta del usuario Windows en este entorno; los tests compilados funcionan. En `frontend/`, `npm.cmd test` verifica 5 casos de paginación y `npm.cmd run build` incluye comprobación de tipos/lint. Las pruebas aisladas no sustituyen la verificación de bloqueos entre múltiples procesos en Neon ni la revisión visual en un navegador conectado.
