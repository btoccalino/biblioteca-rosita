# Biblioteca de Rosita

Catálogo público de consulta de una biblioteca familiar, con búsqueda, selección local y localizador de estantes. No requiere una cuenta, servidor ni instalación para los visitantes.

## Ejecutar localmente

Desde la raíz, iniciar `python -m http.server 8000` y abrir `http://localhost:8000`. No abrir index.html directamente desde el sistema de archivos porque el catálogo se carga por HTTP.

## Publicación en GitHub Pages

En Settings > Pages, elegir **Deploy from a branch**, la rama principal y **/ (root)**. El sitio utiliza exclusivamente archivos estáticos y rutas relativas; no requiere variables de entorno ni GitHub Actions.

## Datos

`data/catalogo.json` contiene una exportación pública del catálogo fotografiado. Son 602 registros físicos (incluidas colecciones y 11 registros por identificar). Las fichas agrupan títulos y autores coincidentes, pero conservan sus ubicaciones individuales. La cantidad de ejemplares de algunas colecciones es desconocida.

Campos permitidos por registro: `id`, `title`, `author`, `library`, `shelf`, `sector`, `category`, `genre`, `description`, `confidence`, `copies`, `order`. No se publican el score privado, estado de lectura, notas personales, referencias a fotos ni enlaces al documento maestro. Mantener estos datos en la planilla privada y actualizar solamente el JSON público. Las sinopsis incompletas se muestran como pendientes; no se inventan tramas ni portadas de ediciones. El orden relativo es orientativo.

Las bibliotecas se numeran de arriba hacia abajo: A tiene 6 estantes, B y C tienen 5. Los sectores de izquierda, centro y derecha se orientan mirando el mueble desde el frente. Si una fila abarca más de un sector, el mapa resalta todas las posibilidades. Los lomos dibujados son representaciones esquemáticas, no posiciones individuales verificadas.

## Selección

Se guarda en localStorage de cada navegador, incluye la elección del ejemplar cuando hay varias ubicaciones y una marca de encontrado. No es un sistema de préstamos ni reserva compartida: no garantiza disponibilidad.

## Mantenimiento

- `index.html`: estructura y navegación accesible.
- `assets/site.css`: diseño editorial y responsive.
- `assets/app.js`: búsqueda, filtros, agrupamiento, paginación, carrito, mapa y fichas.
- `data/catalogo.json`: catálogo público.
- `scripts/check-catalog.cjs`: controles de formato y privacidad.

Ejecutar `node scripts/check-catalog.cjs` antes de publicar una actualización.
