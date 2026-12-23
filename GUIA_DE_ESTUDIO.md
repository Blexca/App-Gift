# Guia de estudio de App-Gift

Esta guia esta pensada para entender el proyecto, no solo para poder repetir sus pasos. El mejor ritmo es seguir un recorrido de datos: primero entender que muestra la pagina, despues que evento ocurre, que cambia en memoria y finalmente que queda guardado en Supabase.

## Mapa del proyecto

- `index.html`: estructura de la pagina. Los `id` identifican elementos que JavaScript encuentra con `getElementById`; los atributos `name` permiten que `FormData` lea entradas.
- `app.js`: comportamiento del navegador. Escucha eventos, valida el flujo, consulta Supabase y construye las tarjetas.
- `supabase.js`: URL, clave publica y cliente compartido de Supabase.
- `estilos.css`: apariencia, colores, distribucion, estados ocultos y adaptacion a pantallas pequenas. No contiene logica de datos.
- Supabase: servicio externo con autenticacion, tablas y archivos. No esta incluido como codigo SQL dentro del repositorio.

## Antes de leer el codigo

En esta app hay tres lugares distintos para los datos:

1. El HTML contiene campos y contenedores vacios.
2. Las variables `planes` y `bitacora` mantienen en memoria los datos cargados para pintar la pantalla.
3. Supabase es el almacenamiento persistente compartido entre dispositivos.

JavaScript no guarda automaticamente los cambios de una variable en la base. Cada accion que debe persistir necesita una llamada explicita a `db.from(...).insert/update/delete(...)` o a Storage.

## Recorrido recomendado

### 1. HTML y DOM

Empieza en `index.html` y localiza `formulario-login`, `lista-pendientes`, `formulario-plan`, `formulario-completar` y `lista-bitacora`.

Para cada elemento pregunta:

- ¿Quien lo muestra u oculta?
- ¿Que funcion registra su evento?
- ¿Que datos necesita y de donde salen?

Los `id` son el contrato entre el HTML y JavaScript. Si cambias un id en uno, busca el mismo nombre en el otro: una referencia que no coincida produce `null` y puede detener el script.

### 2. Estado y funciones de interfaz

En `app.js`, sigue las variables superiores: `planes`, `bitacora`, `usuario` y los identificadores de edicion/completado. Son el estado temporal de la vista. No son la base de datos.

Despues sigue:

- `mostrarVista`: cambia la seccion activa.
- `renderPendientes` y `renderBitacora`: convierten datos en elementos DOM.
- `sortear` y `elegirOtro`: filtran y eligen un plan al azar.

Una funcion `render...` no deberia decidir que se guarda; su trabajo principal es reflejar el estado actual en pantalla. El evento o funcion de guardado modifica Supabase y despues llama a `cargarDatos` para volver a sincronizar la interfaz.

### 3. Sesion y permisos

`supabase.js` crea `db`, el cliente que los demas scripts usan. En `index.html` los scripts con `defer` estan en orden: primero el SDK, luego el cliente y finalmente la app.

En `app.js` estudia el flujo `formulario-login` -> `signInWithPassword` -> `iniciarAplicacion` -> `cargarDatos`. Al abrir la pagina, `getSession` intenta recuperar la sesion que Supabase guardo previamente.

La clave `publishable`/`anon` es publica por diseno en una app web. No concede por si sola permiso para saltarse las politicas. La seguridad depende de RLS y de las politicas de Storage. Una clave `service_role` si es secreta y nunca debe ponerse en JavaScript del navegador.

### 4. Modelo de datos

El proyecto usa dos tablas y un bucket:

- `planes`: titulo, categoria, estado completado y datos de propietario.
- `recuerdos`: fecha, nota, titulo/categoria historicos, referencia opcional al plan y ruta de foto.
- `recuerdos-fotos`: los archivos WebP comprimidos.

`foto_path` es una ruta del objeto, no el contenido de la foto. La relacion `recuerdos.plan_id` -> `planes.id` permite cargar el plan asociado. Cuando se elimina un plan, la FK configurada con `ON DELETE SET NULL` conserva el recuerdo sin mantener una referencia rota.

RLS significa Row Level Security. Las politicas filtran filas segun la sesion, normalmente comparando `user_id` con `auth.uid()`. Los permisos SQL (`GRANT`) y RLS son controles diferentes: el rol necesita permiso para consultar la tabla y la politica determina que filas puede tocar.

### 5. CRUD de planes

Sigue el formulario `formulario-plan`:

1. `FormData` recoge los campos por `name`.
2. `planEditandoId` decide si es una creacion (`insert`) o una edicion (`update`).
3. Si Supabase devuelve `error`, se muestra el problema.
4. Si la operacion funciona, se cierra el modal y se llama a `cargarDatos`.

El borrado confirma la accion, obtiene las rutas de fotos vinculadas, borra la fila y luego intenta retirar archivos de Storage.

### 6. Completar un plan y subir una foto

Este flujo es una secuencia de pasos en dos servicios distintos:

1. `abrirModalCompletar` recuerda el plan seleccionado y propone la fecha local.
2. `comprimirImagen` reduce dimensiones y peso, y pide salida WebP. `maxSizeMB` es un objetivo, no una garantia exacta.
3. `subirFoto` guarda el archivo en una carpeta con el id del usuario y devuelve su ruta.
4. Se inserta una fila en `recuerdos` con esa ruta y la informacion del plan.
5. Se actualiza `planes.completado`.
6. Se recargan los datos para actualizar las dos vistas.

La base de datos y Storage son servicios separados, por lo que estos pasos no forman una transaccion atomica. El codigo intenta compensar errores borrando el recuerdo o la foto que ya se alcanzo a guardar. Si el navegador se cierra en medio del proceso, puede quedar un archivo sin referencia; es un concepto comun al coordinar servicios diferentes.

### 7. Mostrar y editar recuerdos

`cargarDatos` consulta recuerdos y obtiene una URL firmada para cada foto privada. La URL permite mostrar la imagen sin hacer publico el bucket y expira despues de una hora. Al volver a enfocar la pagina se recargan los datos para solicitar URLs nuevas.

Al editar, fecha y nota se actualizan en la tabla. Si se eligio una nueva foto, se sube primero, se cambia `foto_path` y luego se intenta borrar el objeto anterior. Esta secuencia evita perder la foto anterior antes de que la nueva se haya guardado correctamente.

## Por que estas herramientas

- **HTML, CSS y JavaScript sin framework:** el proyecto es pequeno y permite ver directamente el ciclo DOM -> evento -> datos -> render.
- **Supabase:** ofrece PostgreSQL, autenticacion, API y almacenamiento de objetos en un servicio integrado; evita construir un servidor propio para este proyecto.
- **RLS:** hace que la base aplique restricciones por usuario, aunque alguien manipule JavaScript desde el navegador.
- **Storage privado y URLs firmadas:** los archivos no tienen que ser publicos para mostrarse a usuarios con sesion.
- **WebP y compresion en el navegador:** reduce la transferencia antes de subir. El navegador hace trabajo adicional y la calidad/tamano finales dependen de la foto original.
- **`textContent` al mostrar datos:** interpreta el titulo como texto, no como HTML ejecutable; es una opcion mas segura para contenido ingresado por usuarios.

## Plan de aprendizaje

### Sesion 1: sigue un evento

Elige el boton `¿Que hacemos hoy?`. Dibuja en papel: evento -> funcion -> lista filtrada -> indice aleatorio -> tarjeta DOM. Explica por que `Math.random()` devuelve un valor entre 0 y 1 y como se convierte en indice.

### Sesion 2: sigue una escritura

Traza crear un plan desde el submit hasta la consulta `insert`, y luego hasta la tarjeta nueva. Repite con editar. Antes de pedir ayuda, predice que pasaria si `insert` devuelve un error.

### Sesion 3: sigue una foto

Traza el archivo desde `input type=file`, pasa por compresion, upload, guardado de `foto_path`, URL firmada y elemento `img`. Identifica que parte es navegador, que parte es Storage y que parte es PostgreSQL.

### Sesion 4: seguridad

En Supabase revisa RLS y las politicas reales para `planes`, `recuerdos` y `storage.objects`. Comprueba con dos usuarios distintos que cada uno solo puede consultar sus filas. No pruebes seguridad quitando RLS en un proyecto con datos reales.

### Sesion 5: cambia una cosa pequena

Agrega una validacion de titulo vacio o un estado de carga. Primero escribe el comportamiento esperado, luego implementalo y prueba: entrada valida, entrada invalida, error de red y reintento.

## Preguntas para aprender con IA

Cuando pidas ayuda, intenta este formato:

1. "Este es el comportamiento que espero..."
2. "Creo que ocurre en esta funcion porque..."
3. "Este es el resultado/error observado..."
4. "Explicame dos causas posibles y como distinguirlas; no edites aun."
5. Despues de decidir, pide un cambio pequeno y una prueba que pueda fallar si la hipotesis es incorrecta.

Pide que la respuesta diferencie hechos observados, suposiciones y riesgos. Despues explica con tus palabras el cambio antes de aplicarlo: esa es una buena prueba de comprension.

## Depuracion practica

- **La app no inicia:** mira la primera excepcion roja de la consola; errores posteriores pueden ser consecuencias.
- **HTTP 401:** sesion ausente, expirada o token no valido.
- **HTTP 403:** revisa permisos SQL, RLS y politica del bucket; son controles separados.
- **HTTP 404 de PostgREST:** comprueba nombre de tabla, columna y esquema.
- **Foto no aparece:** revisa que exista el objeto, que `foto_path` coincida y que la URL firmada no haya expirado.
- **Consulta devuelve `data: []`:** no necesariamente es error; puede que no haya filas visibles para ese usuario.

## Limites de esta guia

La revision del repositorio no puede comprobar la configuracion viva de Supabase. Verifica en el dashboard que las tablas tengan las columnas esperadas, RLS activa y politicas correctas; comprueba tambien que `recuerdos-fotos` sea privado y tenga sus politicas. El proyecto no incluye una suite automatizada de pruebas, asi que cada cambio necesita validacion manual en navegador y, cuando corresponda, en dos dispositivos.
