# SHALOM — reglas permanentes de ingeniería

Estas reglas se aplican a todo el repositorio, web pública, Admin, Studio, mobile y admin-mobile. Leer docs/ARQUITECTURA.md, docs/CONVENCIONES.md y docs/PLAN-REORGANIZACION.md antes de cambios estructurales.

## Antes de editar
- Identifica la implementación propietaria del comportamiento, sus consumidores, pruebas, orden de carga HTML y contratos de datos. No asumas que un archivo llamado fix, legacy o v2 está inactivo.
- Localiza la causa raíz; reproduce el fallo con una prueba cuando sea posible.
- Conserva el diseño y las funcionalidades aprobadas. No cambies otras áreas sin necesidad.

## Al modificar
- Corrige la implementación propietaria. No envuelvas funciones existentes, reasignes globals ni uses observadores del DOM para corregir una salida que controla el propio proyecto cuando puedas modificar el origen.
- No añadas archivos fix, patch, hotfix, workaround, polish, v2/v3 ni copias de implementación para ocultar un defecto. Un adaptador de compatibilidad, migración o módulo con responsabilidad distinta puede ser válido; documenta su motivo, consumidores y criterio de retirada si es temporal.
- Mantén una responsabilidad principal por módulo; nombres funcionales, dependencias explícitas, lógica musical pura compartida solo cuando sea compatible con ambos entornos. Evita abstracciones especulativas.
- Retira el código sustituido únicamente tras comprobar consumidores, rutas dinámicas, caché, pruebas y compatibilidad. Nunca elimines datos ni historial para limpiar código.
- CSS: modifica el selector/componente propietario en lugar de añadir una regla de sobreescritura al final; documenta excepciones legítimas de la cascada.
- Conserva rutas públicas, accesibilidad, almacenamiento offline, respaldos y compatibilidad de actualizaciones. No cambies esquema, permisos o datos de producción como parte de una refactorización sin plan y respaldo aprobados.
- No modificar Juntos Hacia Dios ni incluir credenciales privadas.

## Antes de integrar
- Ejecuta pruebas existentes y nuevas de comportamiento; verifica sintaxis, dependencias, navegador y flujos nativos relevantes. No sustituir pruebas de comportamiento por solo comprobar texto.
- Trabaja cambios estructurales en rama y PR. Describe causa, implementación original modificada, código retirado, compatibilidad, pruebas y pendientes.
- Si un control falla, resuelve el origen; no desactives pruebas ni escondas fallos para obtener un verde. No afirmar que el APK o la publicación están listos sin confirmación.
- Si no se puede verificar una modificación, conservar la rama sin integrar y explicar el bloqueo. La regla de nombres es una barrera mínima, no demuestra por sí sola calidad.

## Herramientas
Revisar las herramientas de auditoría existentes en scripts/ y las pruebas de .github/workflows/. Incorporar analizadores externos de manera gradual con versiones fijadas y configuración adecuada a JavaScript clásico y Expo. Nunca borrar automáticamente candidatos de código no utilizado.

## Trabajo por bloques integrales
- Agrupa cambios relacionados por responsabilidad y contrato de datos. Planifica el bloque y sus pruebas antes de editar; no crear una rama por cada ajuste menor.
- Ejecuta primero las pruebas específicas y de sintaxis; las validaciones completas de web, Admin, Android y actualización siguen siendo obligatorias según los archivos afectados antes de integrar.
- No modifiques una rama que está compilando salvo que exista un fallo reproducido. Mientras tanto, revisa módulos independientes sin duplicar el trabajo ni abrir ramas superpuestas. Un resultado de CI pertenece al commit probado, no a futuras modificaciones.
- Las cachés solo aceleran descargas; nunca sustituyen instalación, pruebas, verificación de firma, arranque o actualización. No almacenar APK, secretos ni datos de usuarios en cachés.
- Antes de fusionar, verifica el estado de main, conflictos y las consecuencias de los workflows de publicación automática. No iniciar publicación oficial como parte de una prueba. La APK oficial requiere ejecución manual desde main y confirmación explícita; un push no debe publicar APK. Ver docs/DESARROLLO.md.

- Los lockfiles de Pública y Admin deben permanecer versionados. Para instalar, usar npm ci; para cambiar dependencias, actualizar manifiesto y lockfile juntos y verificar Expo y todas las pruebas aplicables.

## Base oficial obligatoria (Pública, Admin, Studio y web)
- Antes de editar, consulta las releases oficiales de Pública y Admin por separado: ignora borradores y prereleases, resuelve el tag al SHA real y consulta el último despliegue exitoso de GitHub Pages en main. Comprueba que las tres referencias oficiales sean ancestros de la base. No elegir main solo por ser la rama predeterminada. Si falla, detener y reconciliar la rama sin eliminar funciones ni datos.
- Ejecuta `node scripts/release-base-guard.cjs --ref origin/main` tras `git fetch origin --prune`. Si main está atrasada o diverge, no crear ramas desde ella. Integra desde la release más reciente que incluya las tres líneas oficiales y conserva los cambios exclusivos de main mediante revisión. Ejecuta el mismo control en la rama candidata antes de editar, compilar o fusionar.
- Mantén manifiestos y locks coherentes; para publicar incrementa versión y versionCode respecto de la release real. El guard exige el SHA completo autorizado y no permite reutilizar una versión publicada. No cambiar etiquetas oficiales ni reemplazar APK existentes.
- Ejecuta las regresiones completas de funciones aprobadas y los ensayos de actualización del candidato exacto. Nunca presentar una APK de ensayo como oficial. Si main o la release cambiaron desde la aprobación, repite la comprobación y las pruebas. No publicar automáticamente.

## Skills especializadas de SHALOM

Las habilidades del proyecto residen en `.agents/skills/<nombre>/SKILL.md`. Son complementarias a estas reglas permanentes; ninguna Skill permite ignorar los controles de base oficial, seguridad, pruebas, aprobación visual o publicación definidos arriba.

Antes de resolver una consulta técnica o iniciar un cambio, identifica las Skills pertinentes y lee sus archivos completos en la rama de trabajo. No es necesario cargar todas si no corresponden al alcance. Si el entorno no las descubre automáticamente, consulta las rutas manualmente. Para consultas de estado utiliza evidencia actual del repositorio.

| Skill | Cuándo consultarla |
| --- | --- |
| [shalom-architect](.agents/skills/shalom-architect/SKILL.md) | Arquitectura, implementación, refactorización y contratos multiplataforma. |
| [shalom-ux-ui](.agents/skills/shalom-ux-ui/SKILL.md) | Diseño, navegación, lector, editor, accesibilidad e interfaz. |
| [shalom-music-engine](.agents/skills/shalom-music-engine/SKILL.md) | Acordes, anclajes, transposición, capo, tonalidad, rasgueos y secciones. |
| [shalom-offline-sync](.agents/skills/shalom-offline-sync/SKILL.md) | Persistencia, sincronización, respaldo, migraciones y recuperación. |
| [shalom-supabase](.agents/skills/shalom-supabase/SKILL.md) | Base de datos, autenticación, RLS, rendimiento y costos. |
| [shalom-qa-auditor](.agents/skills/shalom-qa-auditor/SKILL.md) | Corrección de errores, auditorías, pruebas y regresiones. |
| [shalom-release-manager](.agents/skills/shalom-release-manager/SKILL.md) | Versiones, workflows, compilaciones, APK y publicación. |
| [shalom-chord-tracker](.agents/skills/shalom-chord-tracker/SKILL.md) | Reconocimiento musical y contrato de borradores hacia Admin. |

Combina las habilidades cuando la tarea afecte varias áreas; en cualquier cambio funcional utiliza QA y en entregas de APK añade Release Manager. Informa las Skills utilizadas, pruebas reales y pendientes. Las instrucciones de un repositorio no se cargan necesariamente en chats externos: allí se deben consultar explícitamente. El repositorio separado de Chord Tracker conserva su propio alcance y no se modifica por asociación.

## Base oficial exclusiva — decisión del propietario (2026-12-08)

- Referencias de arranque verificadas: Pública `android-v0.4.34` (1488db5406e746c78461896bfd17f0d8736ea777; versionCode 57), Admin `admin-v0.1.13` (ec12da6b933aa9264658ae7662062509a80a96a9; versionCode 14) y web pública + web Admin, último despliegue exitoso de Pages `5d12201152b34152a0df58e43fe7939c37501aff` (run 46954640283).
- El código oficial de las tres referencias es la única base funcional de trabajo. La release Pública indicada contiene las tres. Las Skills y documentación de ingeniería no son cambios funcionales.
- Estas referencias son el punto de partida, no un bloqueo permanente de versión. Cuando haya una publicación oficial posterior, actualizar el punto de partida previa verificación de sus SHAs y del despliegue real. Antes de cada trabajo, aplicar el guard existente; no usar una rama experimental por ser reciente.
- No recuperar ni mezclar código de ramas antiguas, previews o propuestas abandonadas sin nueva autorización explícita y revisión de compatibilidad. Cerrar PR obsoletos conservando el historial; no borrar tags, APK oficiales, datos, backups, secretos, ni historial necesario para recuperación o reproducibilidad.
- Mantener el código web publicado sin cambios funcionales durante la consolidación. No publicar APK como efecto secundario; no alterar las dos APK oficiales ni sus versiones. Las versiones futuras deben partir de la base consolidada y contar con pruebas y autorización de publicación.
