---
name: shalom-offline-sync
description: Protege los datos locales y diseña sincronización de SHALOM en modo avión, actualización de catálogo, respaldo, restauración, migraciones y borradores offline hacia Admin.
---

# Offline, sincronización y recuperación

## Invariantes
- Una actualización, reinstalación parcial, cambio de formato o fallo de red no debe borrar silenciosamente cantos descargados, misas, repertorios, popurrís, me gusta, indicaciones personales o borradores. La desinstalación completa puede eliminar almacenamiento local; explica límites de recuperación y ofrece exportación cuando sea posible.
- Los datos personales/locales y el catálogo público tienen ciclos de vida distintos. Identifica sus almacenes, versiones, propietarios y permisos. No borres almacenamiento para resolver un fallo sin respaldo y autorización.
- SHALOM Offline debe permitir preparar borradores donde no hay red y enviarlos a Admin cuando se recupere conectividad, sin publicar automáticamente ni duplicar registros.

## Flujo
1. Inspecciona persistencia, esquema, service worker/caché si aplica, migraciones, colas y contratos actuales. Reproduce el error con datos de prueba.
2. Diseña migraciones versionadas y repetibles con respaldo verificable, validación antes del cambio y recuperación ante interrupciones. Evita mezclar caché descartable con datos del usuario.
3. Para sincronizar, prefiere cambios incrementales cuando sean seguros, identificadores estables, operaciones idempotentes, reintentos acotados y detección de conflictos. No confíes solo en la hora del dispositivo. No sustituyas cambios locales sin resolución explícita o una política aprobada.
4. Protege integridad y privacidad en exportación/importación y códigos para compartir: valida formato, tamaño, versión y permisos; nunca ejecutes contenido importado como código.
5. Estima impacto en transferencia, consultas y almacenamiento antes de proponer escala de 50,000 usuarios. Offline reduce ciertas solicitudes, no garantiza consumo gratuito o capacidad ilimitada. Valida con mediciones y escenarios.

## Pruebas obligatorias según alcance
Modo avión y reinicio; actualización de app con datos; restauración; conexión intermitente; operaciones duplicadas; conflicto de edición; fallo a mitad de migración; eliminación intencional; separación entre usuarios y cierre de sesión. Si no hay dispositivo o datos de prueba, declara qué no se verificó.

## Entrega
Incluye estrategia de recuperación, matriz online/offline, impacto en consumo, pruebas realizadas y riesgos pendientes. No uses información real sensible en fixtures o logs.
