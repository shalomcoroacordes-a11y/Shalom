# SHALOM en pruebas

Las APK de Pública 0.5.0 y Admin 0.2.0 tienen identificadores Android terminados en `.preview`. Conservan las instalaciones y los datos oficiales. Los datos personales de la app oficial se mantienen separados. La versión de práctica de Admin usa un catálogo local y no necesita credenciales. No hay cambios de esquema ni permisos.

## Android

1. En Pública abre **Misa de práctica** y pulsa **Interpretar**. Cambia entre Voz, Guitarra, Teclado, Bajo y Percusión. Cambia de sección, avanza y vuelve a abrir la misa para comprobar la reanudación. El pulso de percusión es visual.
2. Importa dos veces el mismo código en **Recibir código** y confirma que no se duplica. Con una revisión diferente comprueba la comparación antes de elegir actualizar o guardar una copia.
3. En Admin pulsa **Entrar a la práctica** y **Comparar conflictos**. El primer ejemplo incluye cambios de letra y tonalidad. Elige los valores que quieras conservar y revisa el resultado en el editor. **Aplicar en la práctica** solo modifica el catálogo local. Comprueba por separado el guardado de un borrador incompleto.

## Web

Las pruebas se realizan en una copia de desarrollo con datos de muestra. La web publicada sigue sin cambios.

1. Abre Inicio y enfoca el buscador durante la carga. Debe compartir las cinco consultas del catálogo, más una de recomendaciones. Comprueba la búsqueda por artista y categoría.
2. Abre un canto. **Tono y opciones** muestra los controles secundarios. Comprueba el cambio de tono, la lectura inmersiva y la vuelta al modo normal.
3. Descarga el catálogo en Offline en un origen seguro con trabajador de servicio activo. Desconecta la red y abre un enlace a un repertorio publicado y descargado. Comprueba el orden, los pasos anterior y siguiente, los avisos si falta contenido y el regreso al listado.
4. En Admin modifica una letra sin publicarla. Abre otro canto, vuelve al primero y recarga la misma pestaña. El borrador conserva la revisión original para detectar conflictos. Se descarta al cancelar con confirmación, al publicar esa revisión sin más cambios o al cerrar la sesión. No se promete recuperación al cerrar la pestaña. Sin almacenamiento de sesión se avisa y la copia queda en memoria.
5. En Mantenimiento verifica un canto con acordes entre paréntesis, uno con acordes sobre la letra y uno sin acordes. Solo el último debe aparecer en la revisión de acordes.
