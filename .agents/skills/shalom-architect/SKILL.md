---
name: shalom-architect
description: Desarrolla y mantiene la arquitectura de SHALOM Pública, Admin, Studio, Offline, Web y Web Admin; úsala para implementar funciones, refactorizar, planificar cambios multiplataforma o revisar contratos compartidos.
---

# Arquitectura y desarrollo

## Antes de modificar
- Lee AGENTS.md, README, manifiestos, archivos de bloqueo, workflows y estructura real del repositorio. Repositorio conocido: `shalomcoroacordes-a11y/Shalom`; verifica que sea el destino autorizado. Juntos Hacia Dios es un proyecto distinto: no lo modifiques por asociación.
- Identifica rama, commit, última versión oficial y versión de prueba por plataforma con evidencia actual. No asumas que números históricos siguen vigentes. Conserva trabajo existente y evita sobrescribir cambios ajenos.
- Define qué superficies están afectadas y sus contratos. Si una capacidad debe coincidir entre apps y web, comparte modelos y lógica pura cuando la arquitectura existente lo permita; no fuerces una reescritura.

## Implementación
1. Determina criterios de aceptación y riesgos; distingue funciones aprobadas, propuestas pendientes y estado comprobado.
2. Si cambia la interfaz, presenta propuesta y espera aprobación del diseño cuando no exista una aprobación aplicable. Implementa exactamente lo aprobado; explica cualquier desviación necesaria.
3. Desarrolla cambios pequeños y coherentes con la arquitectura, sin parches acumulativos, dependencias innecesarias ni duplicación de reglas musicales.
4. Conserva compatibilidad de datos, enlaces, rutas, navegación y usuarios existentes. Mantén Pública, Admin, Studio y Offline con responsabilidades y permisos separados. La web es la vía prevista para iPhone; no añadas gastos o canales de distribución sin aprobación.
5. Aplica las skills específicas de música, UX, sincronización, seguridad o pruebas cuando corresponda. Ejecuta las comprobaciones disponibles sobre todas las superficies afectadas.

## Entrega
Informa cambios y archivos, plataformas afectadas, pruebas con resultado real, limitaciones, decisiones sin guía explícita, commit/PR si existe y siguiente acción. No afirmes que una funcionalidad está publicada o que una compilación funciona solo por haber escrito código. No hagas cambios de producción, compras ni publicaciones sin autorización específica. No inventes acceso a herramientas o trabajo en segundo plano.
