const FOTO_BUCKET = "recuerdos-fotos";
const nombresCategoria = { comida: "Comida", en_casa: "Casa", salida: "Salida", sorpresa: "Sorpresa" };
let planes = [];
let bitacora = [];
let usuario = null;
let categoriaActiva = "todos";
let planActual = null;
let planEditandoId = null;
let planCompletandoId = null;
let recuerdoEditandoId = null;

const modalPlan = document.getElementById("modal-plan");
const formularioPlan = document.getElementById("formulario-plan");
const modalCompletar = document.getElementById("modal-completar");
const formularioCompletar = document.getElementById("formulario-completar");
const modalRecuerdo = document.getElementById("modal-recuerdo");
const formularioRecuerdo = document.getElementById("formulario-recuerdo");
const modalFoto = document.getElementById("modal-foto");

function mostrarVista(nombre) {
    document.querySelectorAll(".app-vista").forEach((seccion) => seccion.classList.add("hidden"));
    document.getElementById(`vista-${nombre}`).classList.remove("hidden");
}

function setEstadoLogin(mensaje) {
    document.getElementById("estado-login").textContent = mensaje;
}

function mostrarError(error, contexto) {
    console.error(contexto, error);
    window.alert(`${contexto}: ${error.message || error}`);
}

async function cargarDatos() {
    const [planesResult, recuerdosResult] = await Promise.all([
        db.from("planes").select("*").order("created_at", { ascending: true }),
        db.from("recuerdos").select("*, planes(titulo, categoria)").order("fecha", { ascending: false }),
    ]);
    if (planesResult.error) throw planesResult.error;
    if (recuerdosResult.error) throw recuerdosResult.error;

    planes = planesResult.data || [];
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

document.querySelectorAll("nav [data-vista]").forEach((boton) => {
    boton.addEventListener("click", () => mostrarVista(boton.dataset.vista));
});

function planesFiltrados() {
    return planes.filter((plan) => !plan.completado &&
        (categoriaActiva === "todos" || plan.categoria === categoriaActiva));
}

function renderPendientes() {
    const contenedor = document.getElementById("lista-pendientes");
    const filtro = document.getElementById("filtro-pendientes").value;
    const pendientes = planes.filter((plan) => !plan.completado &&
        (filtro === "todos" || plan.categoria === filtro));
    contenedor.replaceChildren();
    if (pendientes.length === 0) {
        const vacio = document.createElement("p");
        vacio.textContent = "No hay planes pendientes en esta categoría.";
        contenedor.append(vacio);
        return;
    }
    pendientes.forEach((plan) => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "plan-card";
        const titulo = document.createElement("h3");
        titulo.textContent = plan.titulo;
        const detalle = document.createElement("p");
        detalle.textContent = `${nombresCategoria[plan.categoria]} · Costo: ${plan.costo}`;
        const acciones = document.createElement("div");
        acciones.className = "acciones-plan";
        const completar = document.createElement("button");
        completar.type = "button";
        completar.textContent = "¡Lo hacemos!";
        completar.className = "boton-principal";
        completar.addEventListener("click", () => abrirModalCompletar(plan));
        const editar = document.createElement("button");
        editar.type = "button";
        editar.textContent = "Editar";
        editar.addEventListener("click", () => {
            planEditandoId = plan.id;
            formularioPlan.elements.titulo.value = plan.titulo;
            formularioPlan.elements.categoria.value = plan.categoria;
            formularioPlan.elements.costo.value = plan.costo;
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

document.getElementById("filtro-pendientes").addEventListener("change", renderPendientes);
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

function elegirOtro() {
    const lista = planesFiltrados().filter((plan) => plan.id !== planActual?.id);
    if (lista.length === 0) return sortear();
    planActual = lista[Math.floor(Math.random() * lista.length)];
    document.getElementById("tarjeta-categoria").textContent = nombresCategoria[planActual.categoria];
    document.getElementById("tarjeta-titulo").textContent = planActual.titulo;
    animarTarjeta();
}

function animarTarjeta() {
    const tarjeta = document.getElementById("tarjeta");
    tarjeta.classList.remove("aparecer");
    void tarjeta.offsetWidth;
    tarjeta.classList.add("aparecer");
}

document.getElementById("btn-sorteo").addEventListener("click", sortear);
document.getElementById("btn-otro").addEventListener("click", elegirOtro);

document.getElementById("btn-abrir-formulario").addEventListener("click", () => {
    planEditandoId = null;
    formularioPlan.reset();
    document.getElementById("titulo-modal").textContent = "Nuevo plan";
    modalPlan.classList.remove("hidden");
});

function cerrarFormularioPlan() {
    planEditandoId = null;
    formularioPlan.reset();
    modalPlan.classList.add("hidden");
}

document.getElementById("btn-cerrar-modal").addEventListener("click", cerrarFormularioPlan);
formularioPlan.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const boton = formularioPlan.querySelector('[type="submit"]');
    const datos = Object.fromEntries(new FormData(formularioPlan));
    boton.disabled = true;
    try {
        const resultado = planEditandoId
            ? await db.from("planes").update({ titulo: datos.titulo.trim(), categoria: datos.categoria, costo: datos.costo }).eq("id", planEditandoId)
            : await db.from("planes").insert({ titulo: datos.titulo.trim(), categoria: datos.categoria, costo: datos.costo });
        if (resultado.error) throw resultado.error;
        cerrarFormularioPlan();
        await cargarDatos();
    } catch (error) {
        mostrarError(error, "No se pudo guardar el plan");
    } finally {
        boton.disabled = false;
    }
});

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

function abrirModalCompletar(plan) {
    planCompletandoId = plan.id;
    formularioCompletar.reset();
    const hoy = new Date();
    formularioCompletar.elements.fecha.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    document.getElementById("titulo-completar").textContent = `¡${plan.titulo}!`;
    modalCompletar.classList.remove("hidden");
}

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

async function borrarFotos(rutas) {
    if (rutas.length === 0) return;
    const { error } = await db.storage.from(FOTO_BUCKET).remove(rutas);
    if (error) console.error("No se pudieron borrar algunas fotos", error);
}

function cerrarModal(modal) {
    modal.classList.add("hidden");
}

document.getElementById("btn-cerrar-completar").addEventListener("click", () => {
    planCompletandoId = null;
    formularioCompletar.reset();
    cerrarModal(modalCompletar);
});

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

document.getElementById("btn-cerrar-recuerdo").addEventListener("click", () => {
    recuerdoEditandoId = null;
    formularioRecuerdo.reset();
    cerrarModal(modalRecuerdo);
});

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
        const cambios = { fecha: datos.get("fecha"), nota: datos.get("nota").trim() };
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
        tarjeta.append(editar);
        contenedor.append(tarjeta);
    });
}

document.getElementById("btn-cerrar-foto").addEventListener("click", () => cerrarModal(modalFoto));
modalFoto.addEventListener("click", (evento) => {
    if (evento.target === modalFoto) cerrarModal(modalFoto);
});

window.addEventListener("focus", () => {
    if (usuario) cargarDatos().catch((error) => mostrarError(error, "No se pudieron actualizar los datos"));
});

db.auth.getSession().then(({ data, error }) => {
    if (error) {
        setEstadoLogin(error.message);
        return;
    }
    if (data.session) iniciarAplicacion(data.session);
});