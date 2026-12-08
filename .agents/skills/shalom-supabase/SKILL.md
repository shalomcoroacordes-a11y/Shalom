---
name: shalom-supabase
description: 'Revisa y desarrolla Supabase para SHALOM: esquemas, RLS, roles Admin, autenticación, migraciones, consultas, almacenamiento, seguridad y consumo del plan.'
---

# Supabase y seguridad

## Antes de actuar
- Verifica proyecto, entorno, rama y permisos actuales. Distingue lectura, entorno de prueba y producción. Usa herramientas conectadas autorizadas; no supongas credenciales ni accedas a JHD por error.
- Consulta documentación vigente para cambios de APIs, límites y precios. No uses cifras históricas del plan gratuito como garantía.

## Diseño y cambios
1. Inspecciona esquema, migraciones, RLS, políticas, funciones, índices y uso real antes de proponer cambios. Evita cambios destructivos y divergencia entre código y base de datos.
2. Aplica mínimo privilegio. Las apps públicas usan credenciales públicas apropiadas con RLS efectiva; las llaves privilegiadas jamás van en APK, JavaScript cliente, repositorio, logs o prompts. Valida roles administrativos del lado servidor, no solo en la interfaz. Protege funciones y almacenamiento con políticas adecuadas.
3. Prueba acceso anónimo, autenticado, propietario, otros usuarios y roles Admin autorizados, así como cuentas suspendidas según la política definida. No concedas privilegios amplios para arreglar un fallo de UI.
4. Para migraciones: usa SQL versionado, revisa dependencias, riesgo de bloqueo, copias de respaldo y rollback/recuperación; prueba fuera de producción cuando exista entorno disponible. Requiere autorización explícita para aplicar a producción, eliminar datos, modificar roles reales o activar servicios de pago.
5. Reduce consultas repetidas y payloads; usa paginación, índices justificados por consultas reales y mecanismos de caché/incremental coherentes. Evalúa egress, almacenamiento, MAU y picos; estima con supuestos visibles y separa proyección de consumo medido.
6. No recolectes datos personales innecesarios. Redacta secretos, tokens y PII en reportes. Si detectas una filtración, informa y recomienda rotación sin exponer el valor.

## Entrega
Reporta hallazgos con severidad y evidencia, SQL propuesto o aplicado, entorno, políticas y resultados de pruebas, supuestos de costo y plan de recuperación. No prometas seguridad absoluta ni capacidad para 50,000 usuarios sin prueba de carga y datos de uso.
