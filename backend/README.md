# Registro familiar privado
No ejecutar sobre la infraestructura de otra organización. Requiere un proyecto Supabase dedicado, idealmente gratuito.
1. Aplicar `family.sql` y `seed_catalog.sql` a un proyecto nuevo. Revisar políticas y probar accesos con dos usuarios y un tercero no autorizado; nunca habilitar lectura anónima.
2. Crear una cuenta de Auth por familiar (creación controlada, no activar registro abierto). Usar el panel de administración de Auth o invitación con correo y SMTP configurado. En Authentication > Sign In / Providers, desactivar el registro de usuarios nuevos; la autorización por membresía se aplica aunque el registro de Auth esté habilitado.
3. Agregar la UUID del usuario autorizado y su nombre de pila a `public.rosita_members` a través del administrador de base de datos. No se deben poner nombres o correos reales en este repositorio. Sin esta fila, una cuenta de Auth no puede leer ni escribir datos privados.
4. Configurar la URL y la clave **publishable** en `assets/family-config.js`. Nunca usar la clave secreta. El botón Familia aparecerá automáticamente.
5. Probar con dos cuentas: préstamos actuales visibles para miembros autorizados, unicidad por ejemplar, devolución por titular, historial propio, lecturas editables solo por su titular, denegación anónima y al usuario autenticado no miembro.
6. Ante cambios del catálogo, ejecutar `node scripts/build-family-seed.cjs` y aplicar el seed. No renumerar IDs existentes. Las colecciones, títulos no identificados y cantidades desconocidas no son prestables hasta individualizar los ejemplares.
No hay alta pública ni usuarios de demostración. El flujo de acceso es correo y contraseña; el administrador debe gestionar altas y recuperación de contraseña.

## Biblioteca personal
Aplicar `personal-library.sql` después de `family.sql`. Agrega favoritos, géneros, listas privadas y sus libros, con RLS por miembro propietario y una clave foránea compuesta para impedir añadir registros a listas ajenas. Los préstamos y lecturas existentes no se modifican. El registro por lote usa una sola inserción atómica de varios ejemplares y las restricciones de unicidad ya existentes.
