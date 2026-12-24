# Biblioteca de Rosita

Catálogo público de consulta de una biblioteca familiar, con búsqueda, selección local y localizador de estantes. No requiere una cuenta, servidor ni instalación para los visitantes.

## Ejecutar localmente

Desde la raíz, iniciar `python -m http.server 8000` y abrir `http://localhost:8000`. No abrir index.html directamente desde el sistema de archivos porque el catálogo se carga por HTTP.

## Publicación en GitHub Pages

En Settings > Pages, elegir **Deploy from a branch**, la rama principal y **/ (root)**. El sitio utiliza exclusivamente archivos estáticos y rutas relativas; no requiere variables de entorno ni GitHub Actions.

## Datos

`data/catalogo.json` contiene una exportación pública del catálogo fotografiado. Son 602 registros físicos (incluidas colecciones y 11 registros por identificar). Las fichas agrupan títulos y autores coincidentes, pero conservan sus ubicaciones individuales. La cantidad de ejemplares de algunas colecciones es desconocida.

Campos permitidos por registro: `id`, `title`, `author`, `library`, `shelf`, `sector`, `category`, `genre`, `description`, `confidence`, `copies`, `order`. No se publican el score privado, estado de lectura, notas personales, referencias a fotos ni enlaces al documento maestro. Mantener estos datos en la planilla privada y actualizar solamente el JSON público. Las sinopsis incompletas se muestran como pendientes; no se inventan tramas ni portadas de ediciones. El orden relativo es orientativo.

Las bibliotecas se numeran de arriba hacia abajo: A tiene 6 estantes y está entre las dos habitaciones; B y C tienen 5 y están en el living. Los sectores de izquierda, centro y derecha se orientan mirando el mueble desde el frente. Si una fila abarca más de un sector, el mapa resalta todas las posibilidades. Los lomos dibujados son representaciones esquemáticas, no posiciones individuales verificadas.

## Selección

Se guarda en localStorage de cada navegador, incluye la elección del ejemplar cuando hay varias ubicaciones y una marca de encontrado. La selección local no reserva libros. El módulo de Familia se conecta con un proyecto Supabase dedicado. Solo los familiares autorizados pueden acceder a los préstamos y a su historial personal. Ver `backend/README.md`. No publicar credenciales secretas ni datos familiares en GitHub.

## Mantenimiento

- `index.html`: estructura y navegación accesible.
- `assets/site.css`: diseño editorial y responsive.
- `data/longitudes.json`: rangos orientativos (breve hasta 150 páginas, media 151–350, extensa más de 350); no equivalen al número de páginas de una edición física. Las obras sin datos suficientes quedan sin estimar.
- `assets/icons.js` y `assets/bibliotecas.svg`: iconografía y dibujos esquemáticos originales.
- `assets/mark.svg` y `assets/favicon.svg`: flor blanca original, inspirada en la flor de casa de Rosita; especie no confirmada.
- `assets/family.js`: registro privado de préstamos y lecturas, deshabilitado sin configuración y política de miembros.
- `assets/app.js`: búsqueda, filtros, agrupamiento, paginación, carrito, mapa y fichas.
- `data/catalogo.json`: catálogo público.
- `scripts/check-catalog.cjs`: controles de formato y privacidad.

Ejecutar `node scripts/check-catalog.cjs` y `node scripts/check-ui.cjs` antes de publicar una actualización. Abrir `scripts/qa-responsive.html` desde el servidor local para comprobar el ancho y el reflujo con texto ampliado al 200 % (simulación de tamaño raíz, no una prueba de Safari nativo).
