## Gatito Polarizado — Panel de gestión de citas

Recrear el dashboard de la imagen como una app funcional con persistencia en Lovable Cloud.

### Diseño visual (fiel a la referencia)
- Tema oscuro (fondo negro puro), acento verde neón (#00FF88 aprox), estilo "racing/automotive".
- Tipografía display bold e itálica para el título (estilo "GATITO POLARIZADO").
- Tarjetas de estadísticas con iconos circulares con borde de color según estado (verde, cian, naranja).
- Tabla con bordes verde neón sutiles, filas con hover, badges de estado coloreados (Programada azul, Completada verde, En búsqueda cyan, Pendiente/Pagado naranja/verde).
- Botones de acción por fila: editar (verde), WhatsApp (cyan), eliminar (rojo).
- Detalles decorativos: trazos de pincel verde en esquinas.

### Funcionalidad
1. **Autenticación** — email/password + Google. Ruta `/auth`, dashboard bajo `_authenticated/`.
2. **CRUD de citas** en `citas` table:
   - Campos: responsable, nombre, estado (programada/completada/en_busqueda/cancelada), dni, contraseña (cifrada visual), pago (pendiente/pagado), fechas (texto libre estilo "Hasta el lunes 13"), notas.
3. **Dashboard** (`/`):
   - 4 tarjetas de estadísticas (Total, Completadas, En búsqueda, Pendientes) con % del total.
   - Filtros: búsqueda por texto, estado, pago, responsable + botón "Limpiar filtros".
   - Tabla completa con todas las columnas.
   - Botón "+ Nueva cita" abre un dialog con formulario.
   - Acciones por fila: editar (dialog prellenado), abrir WhatsApp (link `wa.me`), eliminar (confirmación).
   - Toggle mostrar/ocultar contraseña + copiar al portapapeles.
4. **Persistencia** — todas las citas en Supabase con RLS por `user_id` (cada usuario ve solo las suyas).

### Detalles técnicos
- Tabla `citas` con enum `estado_cita` y `estado_pago`, RLS `auth.uid() = user_id`, grants a `authenticated`.
- Server functions con `requireSupabaseAuth` para list/create/update/delete.
- TanStack Query con `useSuspenseQuery` en loader del dashboard bajo `_authenticated`.
- Diseño en `src/styles.css` con tokens semánticos (verde neón, cyan, naranja, rojo) — sin colores hardcoded en componentes.

### Fuera de alcance (v1)
- Sin roles/admin (cada usuario gestiona sus propias citas).
- Sin envío real de mensajes WhatsApp (solo abrir el chat).
- Sin cifrado real de la contraseña (solo ocultar visualmente — es contraseña del cliente, no de login).