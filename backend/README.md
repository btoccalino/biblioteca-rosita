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

## Acceso por perfiles y PIN
Aplicar `profile-access.sql` al proyecto dedicado y desplegar `functions/rosita-profiles/index.ts` con verificación JWT de plataforma desactivada: el propio servidor valida cada acción y solo él usa el service role. La lista pública expone únicamente nombre o apodo, identificador y si existe PIN; nunca el correo ni los hashes. El alta abierta y los préstamos activos compartidos son una decisión del propietario, comunicada en el alta. Las lecturas, favoritos, géneros y listas conservan su aislamiento por RLS.
Los perfiles nuevos reciben una cuenta Auth interna aleatoria, sin que la persona deba proporcionar correo. El PIN se guarda como HMAC con pepper privado más bcrypt y no como contraseña de Auth. Las cinco equivocaciones en 24 horas bloquean el perfil durante 24 horas; las altas tienen un máximo global de 25 por día. No hay recuperación automática de PIN para perfiles nuevos. Un administrador puede ayudar a recuperar el perfil tras verificar la identidad real de la persona.
Los usuarios anteriores pueden iniciar sesión una última vez con su acceso original y configurar el PIN desde Cuenta; no se altera su UUID ni se renumeran préstamos o lecturas. La opción de acceso anterior se mantiene para recuperar cuentas preexistentes. No publicar claves secretas o hashes. Las altas abiertas no verifican parentesco ni impiden que terceros creen perfiles y registren préstamos falsos.

### Valoraciones
`ratings.sql` agrega `rosita_ratings`, con una valoración de 1 a 5 estrellas por perfil y título. RLS restringe todas las operaciones al perfil autenticado habilitado. Las valoraciones no cambian el estado de lectura ni los préstamos y son un insumo para las recomendaciones determinísticas del navegador.

El endpoint de perfiles acepta únicamente los orígenes HTTPS exactos de la biblioteca: loslibrosderosita.com.ar, www.loslibrosderosita.com.ar y btoccalino.github.io. Si cambia el dominio, actualizar la lista de orígenes y volver a desplegar la función. No permitir HTTP ni comodines.
