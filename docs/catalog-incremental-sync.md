# Sincronización incremental (propuesta 12)

Base oficial: 94de7de2585c2188083e0fce7068903440f9b04e (Pública 0.4.29 / Admin 0.1.10).

## Primera fase
Núcleo puro de aplicación de cambios y pruebas; aún no está conectado a ninguna aplicación ni a producción. No modificar el editor musical ni las preferencias personales. El cursor es un decimal de 64 bits representado como texto, nunca Number de JavaScript.

## Contrato
El servidor entrega una ventana fija desde la revisión local hasta un límite confirmado. Cada página contiene from, through, next, complete, changes. Cambios ordenados estrictamente, con revisión, tabla, id, operation (upsert/delete), row (registro completo o null). Una página intermedia avanza al último cambio; una página final avanza al límite confirmado. Pueden existir huecos por filtros de alcance. Nunca confirmar el cursor si no se recibió la ventana completa. Cada alcance tiene su propia instantánea y cursor.

## Servidor pendiente
Registrar altas, cambios y bajas de todas las tablas del catálogo público, incluidos cambios de publicación y vigencia de Studio. Garantizar orden de confirmación de transacciones, no confiar en timestamps del teléfono ni secuencias asignadas antes de commit sin control de concurrencia. Revisar RLS y permisos: medleys/repertoires sólo publicados; Studio sólo cuando song_revision coincide con songs.updated_at; no exponer borradores, mensajes, roles ni datos privados. Los cambios de canciones pueden invalidar Studio incluso sin editar su tabla. Probar concurrencia, cascadas, restauración, retención de historial y reinicio de cursor; no desplegar SQL sin prueba local. El bootstrap debe vincular la instantánea completa a una revisión consistente; una revisión vencida o restauración de base requiere nueva instantánea.

## Integración pendiente
Pública Android y web Offline primero: guardar catálogo y cursor atómicamente en SQLite y respaldo/IndexedDB; preservar preferencias y datos personales en su almacenamiento separado; proyectar los acompañamientos crudos a las canciones con la validación de vigencia existente. Respetar Wi-Fi, actualización manual y recuperación completa. No borrar la copia anterior al fallar. Serializar descargas y evitar que una copia obsoleta sobrescriba otra. Admin requiere un alcance autenticado separado con control de roles; no reutilizar la bitácora pública para borradores y mensajes. No publicar sin pruebas de migración, regresiones y autorización.
