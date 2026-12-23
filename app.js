// CONFIGURACIÓN Y ESTADO. El estado son las variables que la app "recuerda" mientras está abierta.
// Nombre del bucket (carpeta de Storage) donde van las fotos; se escribe una sola vez.
const FOTO_BUCKET = "recuerdos-fotos";
// Diccionario: traduce el valor guardado en la base (en_casa) al texto que se muestra.
const nombresCategoria = { comida: "Comida", en_casa: "Casa", salida: "Salida", sorpresa: "Sorpresa" };
// Copias en memoria de las tablas, para dibujar sin consultar la base a cada clic.
let planes = [];
let bitacora = [];
// Quién inició sesión (null = nadie).
let usuario = null;
// Filtro elegido en "Hoy" y último plan sorteado.
let categoriaActiva = "todos";
let planActual = null;
// Ids "en curso": dicen sobre qué registro actúa el formulario abierto. En planEditandoId, null = crear.
let planEditandoId = null;
let planCompletandoId = null;
let recuerdoEditandoId = null;

// Referencias al HTML: se buscan una vez y se reutilizan.
const modalPlan = document.getElementById("modal-plan");
const formularioPlan = document.getElementById("formulario-plan");
const modalCompletar = document.getElementById("modal-completar");
const formularioCompletar = document.getElementById("formulario-completar");
const modalRecuerdo = document.getElementById("modal-recuerdo");
const formularioRecuerdo = document.getElementById("formulario-recuerdo");
const modalFoto = document.getElementById("modal-foto");

// NAVEGACIÓN: oculta todas las secciones, muestra la pedida y marca su botón del menú.
function mostrarVista(nombre) {
    document.querySelectorAll(".app-vista").forEach((seccion) => seccion.classList.add("hidden"));
    document.getElementById(`vista-${nombre}`).classList.remove("hidden");
    document.querySelectorAll("nav [data-vista]").forEach((boton) => {
        if (boton.dataset.vista === nombre) boton.setAttribute("aria-current", "page");
        else boton.removeAttribute("aria-current");
    });
}

// Muestra un mensaje bajo el formulario de acceso.
function setEstadoLogin(mensaje) {
    document.getElementById("estado-login").textContent = mensaje;
}

// Un solo lugar para los errores: detalle en consola (para ti) y alerta (para quien usa la app).
function mostrarError(error, contexto) {
    console.error(contexto, error);
    window.alert(`${contexto}: ${error.message || error}`);
}

// LECTURA: trae todo de Supabase y vuelve a dibujar. La llaman todas las acciones que cambian datos.
async function cargarDatos() {
    // Promise.all lanza las dos consultas a la vez, así se espera solo la más lenta.
    // planes(...) trae de paso datos del plan relacionado con cada recuerdo (usa la clave foránea).
    const [planesResult, recuerdosResult] = await Promise.all([
        db.from("planes").select("*").order("created_at", { ascending: true }),
        db.from("recuerdos").select("*, planes(titulo, categoria)").order("fecha", { ascending: false }),
    ]);
    // Supabase no lanza excepciones por sí solo: devuelve { data, error }. Hay que revisar error.
    if (planesResult.error) throw planesResult.error;
    if (recuerdosResult.error) throw recuerdosResult.error;

    planes = planesResult.data || [];
    // El bucket es privado (se usan enlaces firmados): por cada foto se pide un enlace temporal de 3600 s.
    // ?. evita un fallo si no hay plan relacionado; 
    // 
    //  elige el primer título disponible.
    bitacora = await Promise.all((recuerdosResult.data || []).map(async (recuerdo) => {
        if (!recuerdo.foto_path) return { ...recuerdo, titulo: recuerdo.planes?.titulo || recuerdo.titulo || "Plan realizado", foto_url: "" };
        const { data, error } = await db.storage.from(FOTO_BUCKET).createSignedUrl(recuerdo.foto_path, 3600);
        if (error) {
            console.error("No se pudo obtener la foto del recuerdo", error);
            return { ...recuerdo, titulo: recuerdo.planes?.titulo || recuerdo.titulo || "Plan realizado", foto_url: "" };
        }
        return { ...recuerdo, titulo: recuerdo.planes?.titulo || recuerdo.titulo || "Plan realizado", foto_url: data.signedUrl };
    }));
    renderPendientes();
    renderBitacora();
}

// SESIÓN: guarda el usuario, cambia la pantalla de login por la app y carga los datos.
async function iniciarAplicacion(session) {
    usuario = session.user;
    document.getElementById("usuario-actual").textContent = usuario.email || "Sesión activa";
    document.getElementById("vista-auth").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");
    mostrarVista("hoy");
    try {
        await cargarDatos();
    } catch (error) {
        mostrarError(error, "No se pudieron cargar los datos");
    }
}

// Login. preventDefault evita que el formulario recargue la página.
// El botón se desactiva mientras espera, para no enviar dos veces.
document.getElementById("formulario-login").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const boton = formulario.querySelector('[type="submit"]');
    const datos = new FormData(formulario);
    boton.disabled = true;
    setEstadoLogin("Conectando...");
    const { data, error } = await db.auth.signInWithPassword({
        email: datos.get("email").trim(),
        password: datos.get("password"),
    });
    boton.disabled = false;
    if (error) {
        setEstadoLogin(error.message);
        return;
    }
    formulario.reset();
    setEstadoLogin("");
    await iniciarAplicacion(data.session);
});

// Cerrar sesión: avisa a Supabase, vacía los datos en memoria y vuelve al login.
document.getElementById("btn-cerrar-sesion").addEventListener("click", async () => {
    const { error } = await db.auth.signOut();
    if (error) {
        mostrarError(error, "No se pudo cerrar la sesión");
        return;
    }
    usuario = null;
    planes = [];
    bitacora = [];
    document.getElementById("app-shell").classList.add("hidden");
    document.getElementById("vista-auth").classList.remove("hidden");
});

// (Dentro de mostrarVista) aria-current marca la pestaña abierta; el CSS la pinta.
// Cada botón del menú abre la vista indicada en su atributo data-vista.
document.querySelectorAll("nav [data-vista]").forEach((boton) => {
    boton.addEventListener("click", () => mostrarVista(boton.dataset.vista));
});

// Planes no completados que cumplen la categoría elegida en "Hoy".
function planesFiltrados() {
    return planes.filter((plan) => !plan.completado &&
        (categoriaActiva === "todos" || plan.categoria === categoriaActiva));
}

// RENDER: convierte el arreglo de planes en tarjetas HTML.
function renderPendientes() {
    const contenedor = document.getElementById("lista-pendientes");
    const filtro = document.getElementById("filtro-pendientes").value;
    const pendientes = planes.filter((plan) => !plan.completado &&
        (filtro === "todos" || plan.categoria === filtro));
    // Se borra y se dibuja de nuevo: es simple y evita tarjetas duplicadas.
    contenedor.replaceChildren();
    if (pendientes.length === 0) {
        const vacio = document.createElement("p");
        vacio.textContent = "No hay planes pendientes en esta categoría.";
        contenedor.append(vacio);
        return;
    }
    // Se crean elementos con createElement y textContent: lo que escriba el usuario se muestra como texto,
    // nunca se ejecuta como HTML (protege contra inyección de código, XSS).
    pendientes.forEach((plan) => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "plan-card";
        const titulo = document.createElement("h3");
        titulo.textContent = plan.titulo;
        const detalle = document.createElement("p");
        detalle.textContent = nombresCategoria[plan.categoria];
        const acciones = document.createElement("div");
        acciones.className = "acciones-plan";
        const completar = document.createElement("button");
        completar.type = "button";
        completar.textContent = "¡Lo hacemos!";
        completar.className = "boton-principal";
        // Cada botón "recuerda" su propio plan gracias a la función que lo envuelve (closure).
        completar.addEventListener("click", () => abrirModalCompletar(plan));
        const editar = document.createElement("button");
        editar.type = "button";
        editar.textContent = "Editar";
        // Editar reutiliza el formulario de "nuevo plan": lo rellena y guarda el id.
        editar.addEventListener("click", () => {
            planEditandoId = plan.id;
            formularioPlan.elements.titulo.value = plan.titulo;
            formularioPlan.elements.categoria.value = plan.categoria;
            document.getElementById("titulo-modal").textContent = "Editar plan";
            modalPlan.classList.remove("hidden");
        });
        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.textContent = "Eliminar";
        eliminar.addEventListener("click", () => eliminarPlan(plan));
        acciones.append(completar, editar, eliminar);
        tarjeta.append(titulo, detalle, acciones);
        contenedor.append(tarjeta);
    });
}

// FILTROS. En Pendientes basta con volver a dibujar.
document.getElementById("filtro-pendientes").addEventListener("change", renderPendientes);
// En Hoy se guarda la categoría, se resalta el chip (el CSS mira bg-black) y se oculta el sorteo anterior.
document.querySelectorAll("#filtros button").forEach((chip) => {
    chip.addEventListener("click", () => {
        categoriaActiva = chip.dataset.categoria;
        document.querySelectorAll("#filtros button").forEach((otro) => {
            otro.classList.remove("bg-black", "text-white");
            otro.classList.add("bg-gray-200");
        });
        chip.classList.remove("bg-gray-200");
        chip.classList.add("bg-black", "text-white");
        document.getElementById("tarjeta").classList.add("hidden");
        document.getElementById("sin-planes").classList.add("hidden");
    });
});

// SORTEO: Math.random da un número de 0 a 1; por el largo y redondeado abajo es una posición válida.
function sortear() {
    const lista = planesFiltrados();
    const tarjeta = document.getElementById("tarjeta");
    const aviso = document.getElementById("sin-planes");
    if (lista.length === 0) {
        tarjeta.classList.add("hidden");
        aviso.classList.remove("hidden");
        return;
    }
    aviso.classList.add("hidden");
    planActual = lista[Math.floor(Math.random() * lista.length)];
    document.getElementById("tarjeta-categoria").textContent = nombresCategoria[planActual.categoria];
    document.getElementById("tarjeta-titulo").textContent = planActual.titulo;
    tarjeta.classList.remove("hidden");
    animarTarjeta();
}

// Sortea excluyendo el plan actual; si no queda otro, usa el sorteo normal.
function elegirOtro() {
    const lista = planesFiltrados().filter((plan) => plan.id !== planActual?.id);
    if (lista.length === 0) return sortear();
    planActual = lista[Math.floor(Math.random() * lista.length)];
    document.getElementById("tarjeta-categoria").textContent = nombresCategoria[planActual.categoria];
    document.getElementById("tarjeta-titulo").textContent = planActual.titulo;
    animarTarjeta();
}

// Reinicia la animación: quitar la clase, forzar al navegador a recalcular (offsetWidth) y ponerla otra vez.
function animarTarjeta() {
    const tarjeta = document.getElementById("tarjeta");
    tarjeta.classList.remove("aparecer");
    void tarjeta.offsetWidth;
    tarjeta.classList.add("aparecer");
}

document.getElementById("btn-sorteo").addEventListener("click", sortear);
document.getElementById("btn-otro").addEventListener("click", elegirOtro);

// CREAR Y EDITAR PLANES. El botón + abre el formulario vacío.
document.getElementById("btn-abrir-formulario").addEventListener("click", () => {
    planEditandoId = null;
    formularioPlan.reset();
    document.getElementById("titulo-modal").textContent = "Nuevo plan";
    modalPlan.classList.remove("hidden");
});

// Cierra y limpia, para que no queden datos de la vez anterior.
function cerrarFormularioPlan() {
    planEditandoId = null;
    formularioPlan.reset();
    modalPlan.classList.add("hidden");
}

document.getElementById("btn-cerrar-modal").addEventListener("click", cerrarFormularioPlan);
// Un mismo envío hace update (si hay id) o insert (si no). trim quita espacios sobrantes.
// try = intentar, catch = manejar el fallo, finally = reactivar el botón pase lo que pase.
formularioPlan.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const boton = formularioPlan.querySelector('[type="submit"]');
    const datos = Object.fromEntries(new FormData(formularioPlan));
    boton.disabled = true;
    try {
        const resultado = planEditandoId
            ? await db.from("planes").update({ titulo: datos.titulo.trim(), categoria: datos.categoria }).eq("id", planEditandoId)
            : await db.from("planes").insert({ titulo: datos.titulo.trim(), categoria: datos.categoria });
        if (resultado.error) throw resultado.error;
        cerrarFormularioPlan();
        await cargarDatos();
    } catch (error) {
        mostrarError(error, "No se pudo guardar el plan");
    } finally {
        boton.disabled = false;
    }
});

// BORRAR: confirma, anota las fotos relacionadas, borra el plan y luego los archivos.
// .eq("id", ...) limita la operación a esa fila.
async function eliminarPlan(plan) {
    if (!window.confirm(`¿Eliminar "${plan.titulo}"?`)) return;
    try {
        const { data: recuerdos, error: lecturaError } = await db.from("recuerdos").select("foto_path").eq("plan_id", plan.id);
        if (lecturaError) throw lecturaError;
        const { error } = await db.from("planes").delete().eq("id", plan.id);
        if (error) throw error;
        await borrarFotos((recuerdos || []).map((recuerdo) => recuerdo.foto_path).filter(Boolean));
        await cargarDatos();
    } catch (error) {
        mostrarError(error, "No se pudo eliminar el plan");
    }
}

// COMPLETAR: abre el formulario con la fecha local de hoy (formato AAAA-MM-DD, dos cifras con padStart).
function abrirModalCompletar(plan) {
    planCompletandoId = plan.id;
    formularioCompletar.reset();
    const hoy = new Date();
    formularioCompletar.elements.fecha.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    document.getElementById("titulo-completar").textContent = `¡${plan.titulo}!`;
    modalCompletar.classList.remove("hidden");
}

// FOTOS: reduce a máximo 1280 px y cerca de 0.45 MB en WebP, para ahorrar espacio y datos móviles.
async function comprimirImagen(archivo) {
    if (!archivo || archivo.size === 0) return null;
    if (typeof imageCompression !== "function") throw new Error("No cargó el compresor de imágenes. Revisa tu conexión.");
    return imageCompression(archivo, {
        maxSizeMB: 0.45,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
        fileType: "image/webp",
    });
}

// Sube a usuario/plan/nombre-aleatorio. Devuelve la ruta: en la tabla se guarda la ruta, no la imagen.
async function subirFoto(archivo, planId) {
    const comprimida = await comprimirImagen(archivo);
    if (!comprimida) return null;
    const ruta = `${usuario.id}/${planId}/${crypto.randomUUID()}.webp`;
    const { error } = await db.storage.from(FOTO_BUCKET).upload(ruta, comprimida, {
        contentType: "image/webp",
        cacheControl: "3600",
        upsert: false,
    });
    if (error) throw error;
    return ruta;
}

// Limpieza de archivos. Si falla solo se registra, porque los datos principales ya están bien.
async function borrarFotos(rutas) {
    if (rutas.length === 0) return;
    const { error } = await db.storage.from(FOTO_BUCKET).remove(rutas);
    if (error) console.error("No se pudieron borrar algunas fotos", error);
}

// Ocultar una ventana = ponerle la clase hidden.
function cerrarModal(modal) {
    modal.classList.add("hidden");
}

document.getElementById("btn-cerrar-completar").addEventListener("click", () => {
    planCompletandoId = null;
    formularioCompletar.reset();
    cerrarModal(modalCompletar);
});

// Tres pasos: subir foto, crear recuerdo y marcar el plan como completado.
// Si uno falla, el catch deshace los anteriores (una "compensación" manual).
formularioCompletar.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const plan = planes.find((item) => item.id === planCompletandoId);
    if (!plan) return;
    const boton = formularioCompletar.querySelector('[type="submit"]');
    boton.disabled = true;
    let fotoPath = null;
    let recuerdoId = null;
    try {
        const datos = new FormData(formularioCompletar);
        fotoPath = await subirFoto(datos.get("foto"), plan.id);
        const { data, error } = await db.from("recuerdos").insert({
            titulo: plan.titulo,
            categoria: plan.categoria,
            plan_id: plan.id,
            fecha: datos.get("fecha"),
            nota: datos.get("nota").trim(),
            foto_path: fotoPath,
        }).select("id").single();
        if (error) throw error;
        recuerdoId = data.id;
        const { error: completarError } = await db.from("planes").update({ completado: true }).eq("id", plan.id);
        if (completarError) throw completarError;
        planCompletandoId = null;
        formularioCompletar.reset();
        cerrarModal(modalCompletar);
        await cargarDatos();
    } catch (error) {
        if (recuerdoId) await db.from("recuerdos").delete().eq("id", recuerdoId);
        if (fotoPath) await borrarFotos([fotoPath]);
        mostrarError(error, "No se pudo guardar el recuerdo");
    } finally {
        boton.disabled = false;
    }
});

// EDITAR RECUERDO. Cancelar limpia y cierra.
document.getElementById("btn-cerrar-recuerdo").addEventListener("click", () => {
    recuerdoEditandoId = null;
    formularioRecuerdo.reset();
    cerrarModal(modalRecuerdo);
});

// Orden seguro: subir la foto nueva, actualizar la fila y solo entonces borrar la foto vieja.
formularioRecuerdo.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const recuerdo = bitacora.find((item) => item.id === recuerdoEditandoId);
    if (!recuerdo) return;
    const boton = formularioRecuerdo.querySelector('[type="submit"]');
    boton.disabled = true;
    let nuevaRuta = null;
    try {
        const datos = new FormData(formularioRecuerdo);
        const archivo = datos.get("foto");
        if (archivo?.size > 0) nuevaRuta = await subirFoto(archivo, recuerdo.plan_id || recuerdo.id);
        // Al editar, el respaldo anterior queda desactualizado: exportado vuelve a false.
        const cambios = { fecha: datos.get("fecha"), nota: datos.get("nota").trim(), exportado: false };
        if (nuevaRuta) cambios.foto_path = nuevaRuta;
        const { error } = await db.from("recuerdos").update(cambios).eq("id", recuerdo.id);
        if (error) throw error;
        if (nuevaRuta && recuerdo.foto_path) await borrarFotos([recuerdo.foto_path]);
        recuerdoEditandoId = null;
        cerrarModal(modalRecuerdo);
        await cargarDatos();
    } catch (error) {
        if (nuevaRuta) await borrarFotos([nuevaRuta]);
        mostrarError(error, "No se pudo actualizar el recuerdo");
    } finally {
        boton.disabled = false;
    }
});

// EXPORTAR UNO: genera el .zip y, solo si todo sale bien, marca la fila como exportada.
async function exportarRecuerdo(id) {
    // Consulta fresca: toma la nota y la foto actuales.
    const { data: r, error } = await db.from("recuerdos").select("*, planes(titulo)").eq("id", id).single();
    if (error) throw error;

    const titulo = r.planes?.titulo || r.titulo || "Plan realizado";
    const zip = new JSZip();
    zip.file("recuerdo.txt", `Título: ${titulo}\nFecha: ${r.fecha}\nNota: ${r.nota || ""}\n`);
    if (r.foto_path) {
        const foto = await db.storage.from(FOTO_BUCKET).download(r.foto_path);
        if (foto.error) throw foto.error; // sin la foto no hay respaldo válido
        zip.file("foto.webp", foto.data);
    }

    const blob = await zip.generateAsync({ type: "blob" });
    // Cambia por guiones los símbolos que un nombre de archivo podría no admitir.
    const nombre = titulo.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 50);
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `${r.fecha}_${nombre}.zip`;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);

    // Solo se llega aquí si nada falló antes. select("id") confirma que la fila cambió.
    const marca = await db.from("recuerdos").update({ exportado: true }).eq("id", id).select("id");
    if (marca.error) throw marca.error;
    if (marca.data.length === 0) throw new Error("Se descargó, pero no se pudo marcar como exportado.");
}

// LIMPIAR: confirma según el estado, borra la foto y después la fila.
async function limpiarRecuerdo(id) {
    // Se consulta de nuevo: tu pareja pudo editarlo y cambiar el estado.
    const { data: r, error } = await db.from("recuerdos").select("foto_path, exportado").eq("id", id).single();
    if (error) throw error;

    const mensaje = r.exportado
        ? "Este recuerdo ya figura como exportado. ¿Quieres borrarlo definitivamente?"
        : "Este recuerdo NO tiene respaldo registrado. Si lo borras, se perderá para siempre. ¿Borrar?";
    if (!window.confirm(mensaje)) return;

    if (r.foto_path) {
        const fotos = db.storage.from(FOTO_BUCKET);
        const borrado = await fotos.remove([r.foto_path]);
        if (borrado.error) throw borrado.error;
        // Si no borró nada, se comprueba que el archivo realmente ya no exista.
        if (borrado.data.length === 0) {
            const { data: existe } = await fotos.exists(r.foto_path);
            if (existe) throw new Error("No se pudo borrar la foto. Revisa las políticas.");
        }
    }

    // RLS puede bloquear sin dar error: por eso se cuenta lo borrado.
    const fila = await db.from("recuerdos").delete().eq("id", id).select("id");
    if (fila.error) throw fila.error;
    if (fila.data.length === 0) throw new Error("No se pudo borrar el registro. Revisa las políticas.");

    // La tarjeta se quita solo cuando ambas cosas salieron bien.
    bitacora = bitacora.filter((item) => item.id !== id);
    renderBitacora();
}

// Crea un botón que se desactiva mientras trabaja (evita doble toque) y muestra los errores.
function crearBotonRecuerdo(texto, accion) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = texto;
    boton.addEventListener("click", async () => {
        boton.disabled = true;
        try {
            await accion();
        } catch (error) {
            mostrarError(error, `Falló: ${texto}`);
        } finally {
            boton.disabled = false;
        }
    });
    return boton;
}

// RENDER de la bitácora: una tarjeta por recuerdo, con foto y nota solo si existen.
function renderBitacora() {
    const contenedor = document.getElementById("lista-bitacora");
    contenedor.replaceChildren();
    if (bitacora.length === 0) {
        const vacio = document.createElement("p");
        vacio.textContent = "Todavía no hay recuerdos. Completa un plan para empezar tu bitácora.";
        contenedor.append(vacio);
        return;
    }
    bitacora.forEach((recuerdo) => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "recuerdo-card";
        const cabecera = document.createElement("div");
        cabecera.className = "recuerdo-cabecera";
        const titulo = document.createElement("h3");
        titulo.textContent = recuerdo.titulo;
        const fecha = document.createElement("time");
        fecha.dateTime = recuerdo.fecha;
        fecha.textContent = new Date(`${recuerdo.fecha}T12:00:00`).toLocaleDateString("es", { year: "numeric", month: "long", day: "numeric" });
        cabecera.append(titulo, fecha);
        tarjeta.append(cabecera);
        if (recuerdo.foto_url) {
            const botonFoto = document.createElement("button");
            botonFoto.type = "button";
            botonFoto.className = "foto-recuerdo";
            botonFoto.setAttribute("aria-label", `Ampliar foto de ${recuerdo.titulo}`);
            const imagen = document.createElement("img");
            imagen.src = recuerdo.foto_url;
            imagen.alt = `Recuerdo de ${recuerdo.titulo}`;
            botonFoto.append(imagen);
            botonFoto.addEventListener("click", () => {
                document.getElementById("foto-ampliada").src = recuerdo.foto_url;
                document.getElementById("foto-ampliada").alt = `Foto de ${recuerdo.titulo}`;
                modalFoto.classList.remove("hidden");
            });
            tarjeta.append(botonFoto);
        }
        if (recuerdo.nota) {
            const nota = document.createElement("p");
            nota.className = "nota-recuerdo";
            nota.textContent = recuerdo.nota;
            tarjeta.append(nota);
        }
        const editar = document.createElement("button");
        editar.type = "button";
        editar.textContent = "Editar recuerdo";
        editar.addEventListener("click", () => {
            recuerdoEditandoId = recuerdo.id;
            formularioRecuerdo.reset();
            formularioRecuerdo.elements.fecha.value = recuerdo.fecha;
            formularioRecuerdo.elements.nota.value = recuerdo.nota;
            document.getElementById("titulo-recuerdo").textContent = `Editar: ${recuerdo.titulo}`;
            modalRecuerdo.classList.remove("hidden");
        });
        // Fila de acciones de cada recuerdo (reutiliza el estilo de los planes).
        const acciones = document.createElement("div");
        acciones.className = "acciones-plan";
        const limpiar = crearBotonRecuerdo("Limpiar recuerdo", () => limpiarRecuerdo(recuerdo.id));
        limpiar.classList.add("boton-limpiar");
        acciones.append(
            editar,
            crearBotonRecuerdo("Exportar recuerdo", () => exportarRecuerdo(recuerdo.id)),
            limpiar,
        );
        tarjeta.append(acciones);
        contenedor.append(tarjeta);
    });
}

// EXPORTAR: copia de seguridad en un .zip. Solo LEE; no modifica ni borra nada.
async function exportarRecuerdos() {
    // 1. Consulta fresca, para no depender de lo que haya en memoria.
    const { data, error } = await db.from("recuerdos").select("*, planes(titulo, categoria)").order("fecha", { ascending: true });
    if (error) throw error;
    if (data.length === 0) throw new Error("Todavía no hay recuerdos para exportar.");

    const zip = new JSZip();
    const recuerdos = [];
    let texto = "";

    // 2. Una foto a la vez: gasta menos memoria en el teléfono.
    for (const [indice, recuerdo] of data.entries()) {
        const titulo = recuerdo.planes?.titulo || recuerdo.titulo || "Plan realizado";
        let archivoFoto = null;
        if (recuerdo.foto_path) {
            const foto = await db.storage.from(FOTO_BUCKET).download(recuerdo.foto_path);
            // Si una foto falla, se cancela todo: mejor ningún respaldo que uno incompleto sin saberlo.
            if (foto.error) throw new Error(`No se pudo descargar la foto de "${titulo}"`);
            // El número evita que dos recuerdos del mismo día tengan el mismo nombre.
            archivoFoto = `fotos/${recuerdo.fecha}_${indice + 1}.webp`;
            zip.file(archivoFoto, foto.data);
        }
        recuerdos.push({ ...recuerdo, archivo_foto: archivoFoto });
        texto += `${recuerdo.fecha} - ${titulo}\n${recuerdo.nota || ""}\n${archivoFoto ? "Foto: " + archivoFoto : "Sin foto"}\n\n`;
    }

    // 3. El mismo contenido en dos formatos: uno para leer y otro (JSON) para programas.
    zip.file("recuerdos.txt", texto);
    zip.file("recuerdos.json", JSON.stringify(recuerdos, null, 2));

    // 4. Se genera el .zip y se descarga con un enlace temporal.
    const blob = await zip.generateAsync({ type: "blob" });
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `recuerdos_${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    // Se libera la memoria un rato después, cuando la descarga ya empezó.
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
}

// Botón: se desactiva mientras trabaja y avisa si algo falla.
document.getElementById("btn-exportar").addEventListener("click", async (evento) => {
    const boton = evento.currentTarget;
    boton.disabled = true;
    boton.textContent = "Preparando archivo...";
    try {
        await exportarRecuerdos();
    } catch (error) {
        mostrarError(error, "No se pudo exportar");
    } finally {
        boton.disabled = false;
        boton.textContent = "Exportar recuerdos";
    }
});

// VISOR: se cierra con la X o tocando el fondo (target es el fondo y no la imagen).
document.getElementById("btn-cerrar-foto").addEventListener("click", () => cerrarModal(modalFoto));
modalFoto.addEventListener("click", (evento) => {
    if (evento.target === modalFoto) cerrarModal(modalFoto);
});

// Al volver a la pestaña se recargan los datos, para ver lo que cambió tu pareja.
window.addEventListener("focus", () => {
    if (usuario) cargarDatos().catch((error) => mostrarError(error, "No se pudieron actualizar los datos"));
});

// ARRANQUE: si ya había una sesión guardada en el navegador, entra sin pedir contraseña.
db.auth.getSession().then(({ data, error }) => {
    if (error) {
        setEstadoLogin(error.message);
        return;
    }
    if (data.session) iniciarAplicacion(data.session);
});