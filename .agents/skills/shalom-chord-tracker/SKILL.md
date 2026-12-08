---
name: shalom-chord-tracker
description: Diseña y desarrolla el futuro Chord Tracker de SHALOM para extraer acordes, letra, tempo y secciones de audio autorizado, corregir resultados y exportar borradores hacia Admin.
---

# Chord Tracker y reconocimiento musical

## Objetivo
Generar borradores editables que minimicen corrección manual, con funcionamiento offline cuando sea viable y un flujo Android nativo previsto. No prometer precisión perfecta. Verifica si el repositorio independiente y los contratos de integración existen; no asumas que ya están implementados.

## Flujo técnico
1. Define entrada (archivo autorizado o grabación), formatos, duración, recursos y permisos de micrófono/archivos. No descargues contenido protegido evadiendo restricciones; procesa material que el usuario tenga derecho a utilizar.
2. Evalúa por separado detección de acordes, tonalidad, tempo/compás, reconocimiento de letra y alineación temporal. Compara enfoques locales con opciones remotas solo si la privacidad, licencias y costos lo permiten. No envíes audio a terceros sin autorización.
3. Representa resultados con intervalos temporales, etiquetas, alternativas y confianza calibrada cuando haya evidencia. Marca zonas ambiguas, silencios, música sin letra y acordes fuera del vocabulario; no inventes letra o notas para llenar huecos.
4. Alinea acordes con letras/sílabas de manera editable; conserva acordes instrumentales y posteriores a la última letra. Exporta al contrato real del motor musical. Permite revisar y corregir resultados sin volver a procesar todo.
5. Guarda borradores localmente y ofrece envío a Admin/Web Admin tras validar formato, autenticación y duplicados. No publiques al catálogo oficial sin revisión y autorización. Conserva procedencia y estado del borrador.
6. Evalúa con audios autorizados y referencias anotadas: precisión de acordes por duración, error de letra, alineación, tempo, latencia, RAM, batería y porcentaje de edición manual. Desglosa por instrumento, ruido y mezcla. Establece metas medibles con el usuario; nunca inventes resultados o porcentajes.

## Entrega
Indica arquitectura propuesta o implementada, modelos y licencias verificadas, compatibilidad offline real, límites de dispositivos, métricas medidas, ejemplo de borrador y pruebas de integración. Separa prototipo de versión funcional.
