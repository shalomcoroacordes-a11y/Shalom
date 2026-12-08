---
name: shalom-release-manager
description: Gestiona versiones y compilaciones de SHALOM con GitHub, workflows, ramas, APK de prueba, publicación oficial y recuperación; úsala para comprobar el estado o preparar releases.
---

# Gestión de versiones y publicación

## Fuente de verdad
- Verifica repositorio autorizado `shalomcoroacordes-a11y/Shalom`, ramas, commits, tags, workflows y artefactos vigentes. No uses como vigente un número histórico. No toques el proyecto JHD por asociación.
- Identifica versionName/versionCode u otros manifiestos reales de Pública y Admin, y versiones separadas cuando aplique. No reutilices identidad de versión de un artefacto distinto ni confundas web con APK.

## Flujo de entrega
1. Determina si se solicita estado, compilación de prueba o publicación oficial. Una solicitud de prueba no autoriza publicación oficial; respeta la autorización concreta. Parte de la oficial verificada o explica una base diferente.
2. Conserva cambios previos. Verifica diff, manifiestos, compatibilidad de datos y pruebas relevantes. Usa workflows existentes y permisos mínimos; evita ejecuciones periódicas cada hora o gastos no aprobados.
3. Prepara rama/PR y cambios de versión según convención real. Ejecuta workflow si está disponible y autorizado. Comprueba run ID, commit, resultado y artefacto generado. No marques éxito si está pendiente, falló o no hay acceso.
4. Entrega APK de prueba con enlace directo verificado y plataforma claramente identificada, si existe; informa requisitos de autenticación, expiración y checksum cuando estén disponibles. No inventes links ni prometas descarga sin GitHub si el alojamiento no la admite. No compartas claves de firma.
5. Antes de promover oficial, exige aprobación aplicable y evidencia de QA; si existen regresiones de datos, seguridad o arranque, detén promoción. Conserva posibilidad de rollback o recuperación compatible con migraciones.

## Entrega
Por plataforma: versión, rama, commit, workflow/run, estado, pruebas, artefacto y enlace verificable; pendientes y pasos que debe ejecutar el usuario si falta capacidad. No prometas un APK futuro ni trabajo autónomo sin un mecanismo de ejecución autorizado y realmente disponible.
