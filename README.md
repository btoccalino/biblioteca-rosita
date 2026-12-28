# Biblioteca de Rosita

Catálogo público de consulta de una biblioteca familiar, con búsqueda, selección local y localizador de estantes. No requiere una cuenta, servidor ni instalación para los visitantes.

## Ejecutar localmente

Desde la raíz, iniciar `python -m http.server 8000` y abrir `http://localhost:8000`. No abrir index.html directamente desde el sistema de archivos porque el catálogo se carga por HTTP.

## Publicación en GitHub Pages

En Settings > Pages, elegir **Deploy from a branch**, la rama principal y **/ (root)**. El sitio utiliza exclusivamente archivos estáticos y rutas relativas; no requiere variables de entorno ni GitHub Actions.

## Datos

`data/catalogo.json` contiene una exportación pública del catálogo fotografiado y de los ejemplares incorporados posteriormente. Son 639 registros físicos (incluidas colecciones y 15 registros por identificar). Las fichas agrupan títulos y autores coincidentes, pero conservan sus ubicaciones individuales. La cantidad de ejemplares de algunas colecciones es desconocida. Los 26 nuevos ejemplares sin estante confirmado usan el código P y estante 0; no forman parte de una cuarta biblioteca.

Campos permitidos por registro: `id`, `title`, `author`, `library`, `shelf`, `sector`, `category`, `genre`, `description`, `confidence`, `copies`, `order`. No se publican el score privado, estado de lectura, notas personales, referencias a fotos ni enlaces al documento maestro. Mantener estos datos en la planilla privada y actualizar solamente el JSON público. Las descripciones ampliadas se cargan desde data/descripciones.json: 364 fichas con sinopsis específicas y 228 con información orientativa cuando falta una identificación o sinopsis segura. Las notas orientativas no pretenden describir una trama confirmada, y no se inventan portadas de ediciones. El orden relativo es orientativo.

Las bibliotecas se numeran de arriba hacia abajo: A tiene 6 estantes y está entre las dos habitaciones; B y C tienen 5 y están en el living: B es el mueble clásico de la izquierda, C el mueble de la derecha (Allende, Bonelli, Galeano y Grisham). Los IDs son históricos e inmutables: tras corregir las letras de los muebles, el prefijo del ID no necesariamente coincide con la biblioteca; usar siempre el campo `library` para ubicar un libro. Los sectores de izquierda, centro y derecha se orientan mirando el mueble desde el frente. Si una fila abarca más de un sector, el mapa resalta todas las posibilidades. Los lomos dibujados son representaciones esquemáticas, no posiciones individuales verificadas.

## Para pedir y mi biblioteca

Se guarda en localStorage de cada navegador, incluye la elección del ejemplar cuando hay varias ubicaciones y una marca de encontrado. «Para pedir» no reserva libros ni registra préstamos: después de localizar los ejemplares, se pueden seleccionar varios y confirmar un único préstamo por lote. El módulo de Familia se conecta con un proyecto Supabase dedicado. El estado de disponibilidad es público; el nombre de quien tiene cada ejemplar aparece en el catálogo, las fichas, el mapa y las listas después de iniciar sesión. El historial personal sigue siendo privado. Cada cuenta posee favoritos, géneros preferidos, historial de lectura (incluido «Leyendo») y listas propias, además de agrupaciones automáticas por género. Las recomendaciones se calculan en el navegador a partir de estos datos, excluyen títulos ya leídos o prestados al lector y priorizan libros disponibles. Ver `backend/README.md`. No publicar credenciales secretas ni datos familiares en GitHub.

## Mantenimiento

- `index.html`: estructura y navegación accesible.
- `assets/site.css`: diseño editorial y responsive.
- `data/longitudes.json`: rangos orientativos (breve hasta 150 páginas, media 151–350, extensa más de 350); no equivalen al número de páginas de una edición física. Las obras sin datos suficientes quedan sin estimar.
- `assets/icons.js` y `assets/bibliotecas.svg`: iconografía y dibujos esquemáticos originales.
- `assets/mark.svg` y `assets/favicon.svg`: flor blanca original, inspirada en la flor de casa de Rosita; especie no confirmada.
- `assets/family.js`: registro privado de préstamos y lecturas, deshabilitado sin configuración y política de miembros.
- `assets/app.js`: búsqueda, filtros, agrupamiento, paginación, carrito, mapa y fichas.
- `data/catalogo.json`: catálogo público.
- `data/descripciones.json`: descripciones ampliadas y clasificación de certeza por ficha.
- `assets/recommendations.js`: recomendaciones locales personalizadas, sin servicios externos.
- `scripts/check-catalog.cjs`: controles de formato y privacidad.

Ejecutar `node scripts/check-catalog.cjs` `node scripts/check-ui.cjs` y `node scripts/check-personal.cjs` antes de publicar una actualización. Abrir `scripts/qa-responsive.html` desde el servidor local para comprobar el ancho y el reflujo con texto ampliado al 200 % (simulación de tamaño raíz, no una prueba de Safari nativo).

La prueba de integración `node scripts/check-browser.cjs` requiere Playwright y Chromium instalados. Usa respuestas sintéticas, nunca la cuenta familiar real.

## Rincón de Rosita y perfiles
El acceso familiar ofrece un selector de nombres o apodos, alta abierta con consentimiento y PIN de cuatro números. Los perfiles existentes pueden activar un PIN sin perder su historial. Ver `backend/README.md` para conocer el modelo de seguridad y las limitaciones del alta abierta.

`data/rosita.json` distingue recomendaciones y notas reales de Rosita (listas inicialmente vacías, solo completar con aportes reales y permiso de publicación) de propuestas editoriales provisionales. Las notas editoriales se identifican como tales en las fichas. La carta privada no se publica ni se reproduce. La iconografía compartida se comprueba con `node scripts/check-profiles.cjs`.

El título del catálogo escribe cuatro palabras en un ciclo continuo mientras el catálogo está visible. Respeta la preferencia de movimiento reducido. Las notas personales usan Caveat (licencia OFL adjunta). Solo se muestran notas de Rosita cuando hay aportes reales en `data/rosita.json`.
