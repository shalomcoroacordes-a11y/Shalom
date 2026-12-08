---
name: shalom-music-engine
description: 'Implementa y valida el modelo musical compartido de SHALOM: anclaje letra-acorde, nomenclaturas, capo, tonalidad, transposición, versiones, secciones, rasgueos y repertorios.'
---

# Motor musical

## Contrato fundamental
- Inspecciona el formato real almacenado y sus consumidores antes de modificarlo. Usa una representación canónica compatible entre Admin, Web Admin, Pública, Web, Studio y Offline; la sintaxis `mi(A)rame` es una forma de edición aprobada, no necesariamente el formato persistente actual.
- Mantén acordes asociados a posiciones estables de letras/sílabas o a posiciones explícitas sin letra (incluido después de la última letra). No uses espacios visuales como única fuente de verdad. Define unidades de posición y tratamiento de Unicode, líneas vacías y saltos; prueba round-trip de edición, serialización y renderizado.
- No alteres letra, estructura, posiciones ni altura de línea al transponer, cambiar nomenclatura o fuente. Considera acordes múltiples, accidentales, slash chords, extensiones y acordes no reconocidos; conserva originales en casos ambiguos.

## Tonalidad y capo
- Distingue tonalidad sonora, tonalidad de digitación y referencia para grados. Inglés, español y números romanos son presentaciones del mismo modelo, no cambios destructivos de contenido. Calcula grados respecto a una tonalidad explícita; si se transportan tanto acorde como referencia el grado se mantiene (ejemplo: G–D en G = I–V). No impongas una convención de capo/romanos diferente a la aprobada sin explicar y comprobar.
- Valida capo por canto y por colección; muestra sin capo cuando corresponda. Mantén comportamiento coherente en misas, repertorios y popurrís. No inventes tonalidades desconocidas.
- Versiones musicales deben ser buscables y seleccionables como cantos normales, con su propio contenido, artista, enlaces y tono según modelo real; no sobrescribas la versión original.

## Interpretación y editor
- Secciones, patrones de rasgueo, compás, tempo, pulsos, indicaciones personales/públicas y transiciones tienen alcance explícito; editar una misa no debe cambiar involuntariamente el canto maestro.
- Mantén separadas propuestas pendientes (afinador, grados, tablaturas, detector, separación de voces, etc.) de funciones realmente implementadas.

## Verificación
Prueba casos musicales conocidos, round-trip entre editores, capo 0 y positivo, mayor/menor, sostenidos/bemoles, slash, acordes posteriores a letra, edición y guardado, importación offline, zoom y versión de impresión. Reporta casos no soportados sin ocultarlos. Entrega muestras de entrada/salida y diferencias por plataforma.
