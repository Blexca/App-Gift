const STORAGE_KEY = "app-gift-datos";
const planesIniciales = [
    {id: crypto.randomUUID(), titulo:"Cocinar Camarones apanados", categoria:"en_casa", costo:"$$", completado:false},
    {id: crypto.randomUUID(), titulo:"Cocinar Encebollado", categoria:"en_casa", costo:"$", completado:false},
    {id: crypto.randomUUID(), titulo:"Cocinar Pasta desde cero", categoria:"en_casa", costo:"$", completado:false},
    {id: crypto.randomUUID(), titulo:"Comer en el portal", categoria:"comida", costo:"$", completado:true},
    {id: crypto.randomUUID(), titulo:"Comer Encebollado", categoria:"comida", costo:"$", completado:false},
    {id: crypto.randomUUID(), titulo:"Comer Chaulafan", categoria:"comida", costo:"$$", completado:false},
    {id: crypto.randomUUID(), titulo:"Ir a una piscina", categoria:"salida", costo:"$$", completado:false},
    {id: crypto.randomUUID(), titulo:"Spa en casa", categoria:"sorpresa", costo:"$", completado:false},
    {id: crypto.randomUUID(), titulo:"Cocinar Patacones con queso y café", categoria:"en_casa", costo:"$", completado:false},
    {id: crypto.randomUUID(), titulo:"Comer Bolón de chicharrón", categoria:"comida", costo:"$", completado:false},
    {id: crypto.randomUUID(), titulo:"Comer Hornado en el mercado", categoria:"comida", costo:"$$", completado:false},
    {id: crypto.randomUUID(), titulo:"Caminar por el Parque Metropolitano", categoria:"salida", costo:"$", completado:false},
    {id: crypto.randomUUID(), titulo:"Ir al cine y pedir canguil", categoria:"salida", costo:"$$", completado:false},
    {id: crypto.randomUUID(), titulo:"Noche de películas con snacks", categoria:"sorpresa", costo:"$", completado:false},
];
const datosGuardados = (() => {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
        return {};
    }
})();
const planes = Array.isArray(datosGuardados.planes) ? datosGuardados.planes : planesIniciales;
const bitacora = Array.isArray(datosGuardados.bitacora) ? datosGuardados.bitacora : [];
let categoriaActiva = "todos";
let planActual = null;
let planEditandoId = null;
let planCompletandoId = null;
let recuerdoEditandoId = null;
function guardarDatos() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ planes, bitacora }));
}
function mostrarVista(nombre) { 
    const secciones = document.querySelectorAll("section"); //Aqui utilizo un QuerySelectorAll para seleccionar todas las secciones de la pagina y guardarlas en una variable llamada secciones
    secciones.forEach ((seccion) => { //Aqui utilizo un forEach para recorrer todas las secciones y ocultarlas
        seccion.classList.add("hidden"); //Aqui utilizo un classList para agregar la clase hidden a cada seccio. El hidden es una clase que oculta el elemento en la pagina
    });
    const activa = document.getElementById("vista-" + nombre); //Aqui utilizo un getElementById para seleccionar la seccion que quiero mostrar y guardarla en una variable llamada activa. El id de cada seccion es "vista-" + el nombre de la vista
    activa.classList.remove("hidden"); //Aqui utilizo un classList para quitar la clase hidden a la seccion que quiero mostrar
}    
const botones = document.querySelectorAll("nav button"); //Aqui utilizo un QuerySelectorAll para seleccionar todos los botones del nav y guardarlos en una variable llamada botones
botones.forEach((boton) => { //Aqui utilizo un forEach para recorrer todos los botones y agregarles un evento click
    boton.addEventListener("click", () => { //Aqui utilizo un addEventListener para agregar un evento click a cada boton. Cuando se haga click en un boton, se ejecutara la funcion mostrarVista con el nombre de la vista que quiero mostrar
        mostrarVista(boton.dataset.vista);  //Aqui utilizo un dataset para obtener el valor del atributo data-vista del boton que se hizo click y pasarlo como parametro a la funcion mostrarVista
    });
});
mostrarVista("hoy"); //Aqui llamo a la funcion mostrarVista con el parametro "hoy" para que se muestre la vista de hoy al cargar la pagina
function planesFiltrados() {
  return planes.filter((plan) =>
    !plan.completado &&
    (categoriaActiva === "todos" || plan.categoria === categoriaActiva)
  );
}
function renderPendientes(){
    const contenedor = document.getElementById("lista-pendientes");
    const filtro = document.getElementById("filtro-pendientes").value;
    const pendientes = planes.filter((plan) =>
        !plan.completado && (filtro === "todos" || plan.categoria === filtro)
    );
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
        tarjeta.dataset.id = plan.id;
        const titulo = document.createElement("h3");
        titulo.textContent = plan.titulo;
        const detalle = document.createElement("p");
        detalle.textContent = 
            `${nombresCategoria[plan.categoria]} · Costo: ${plan.costo}`;
        const botonEditar = document.createElement("button")
        botonEditar.type = "button";
        botonEditar.textContent = "Editar";
        botonEditar.dataset.accion = "editar";
        botonEditar.addEventListener("click", () => {
            planEditandoId = plan.id;
            document.getElementById("titulo-plan").value = plan.titulo;
            document.getElementById("categoria-plan").value = plan.categoria;
            document.getElementById("costo-plan").value = plan.costo;
            document.getElementById("titulo-modal").textContent = "Editar plan";
            document.getElementById("modal-plan").classList.remove("hidden");
        });
        const botonEliminar = document.createElement("button");
        botonEliminar.type = "button";
        botonEliminar.textContent = "Eliminar";
        botonEliminar.dataset.accion = "eliminar";
        botonEliminar.addEventListener("click", () => {
            const confirmar = window.confirm(`¿Eliminar "${plan.titulo}"?`);
            if (!confirmar) {
                return;
            }
            const indicePlan = planes.findIndex(
                (planEnArreglo) => planEnArreglo.id === plan.id
            );
            if (indicePlan === -1) {
                throw new Error("No se encuentra el plan que se quiere eliminar");
            };
            planes.splice(indicePlan, 1);
            if (planActual !== null && planActual.id === plan.id) {
                planActual = null;
            };
            guardarDatos();
            renderPendientes();
        });
        const botonCompletar = document.createElement("button");
        botonCompletar.type = "button";
        botonCompletar.textContent = "¡Lo hacemos!";
        botonCompletar.className = "boton-principal";
        botonCompletar.addEventListener("click", () => abrirModalCompletar(plan));
        const acciones = document.createElement("div");
        acciones.className = "acciones-plan";
        acciones.append(botonCompletar, botonEditar, botonEliminar);
        tarjeta.append(titulo, detalle, acciones);
        contenedor.append(tarjeta);   
    });
}
document.getElementById("filtro-pendientes").addEventListener("change", renderPendientes);
const chips = document.querySelectorAll("#filtros button");
chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    categoriaActiva = chip.dataset.categoria;
    planActual = null;
    chips.forEach((otro) => {
      otro.classList.remove("bg-black", "text-white");
      otro.classList.add("bg-gray-200");
    });
    chip.classList.remove("bg-gray-200");
    chip.classList.add("bg-black", "text-white");
    document.getElementById("tarjeta").classList.add("hidden");
    document.getElementById("sin-planes").classList.add("hidden");
  });
});
const nombresCategoria = {
    comida: "Comida",
    en_casa: "Casa",
    salida: "Salida",
    sorpresa: "Sorpresa",
};
function sortear(){
    const lista = planesFiltrados();
    const tarjeta = document.getElementById("tarjeta");
    const aviso = document.getElementById("sin-planes");
    if (lista.length === 0){
        tarjeta.classList.add("hidden");   
        aviso.classList.remove("hidden");
        return;
    };
    aviso.classList.add("hidden");
    const indice = Math.floor(Math.random() * lista.length);
    planActual = lista[indice];
    document.getElementById("tarjeta-categoria").textContent = nombresCategoria[planActual.categoria];
    document.getElementById("tarjeta-titulo").textContent = planActual.titulo;
    tarjeta.classList.remove("hidden");
    animarTarjeta();
}
document.getElementById("btn-sorteo").addEventListener("click", sortear);
function elegirOtro(){
    const lista = planesFiltrados().filter((plan) => plan !== planActual);
    if(lista.length === 0 ){
        sortear();
        return;
    }
    const indice = Math.floor(Math.random() * lista.length);
    planActual = lista[indice];
    document.getElementById("tarjeta-categoria").textContent = nombresCategoria[planActual.categoria];
    document.getElementById("tarjeta-titulo").textContent = planActual.titulo;
    animarTarjeta();
}
document.getElementById("btn-otro").addEventListener("click", elegirOtro);
function animarTarjeta(){
    const tarjeta = document.getElementById("tarjeta");
    tarjeta.classList.remove("aparecer");
    void tarjeta.offsetWidth;
    tarjeta.classList.add("aparecer");
}
renderPendientes();
const modalPlan = document.getElementById("modal-plan");
const botonAbrirFormulario = document.getElementById("btn-abrir-formulario");
const formularioPlan  = document.getElementById("formulario-plan");
const botonCerrarModal = document.getElementById("btn-cerrar-modal");
botonAbrirFormulario.addEventListener("click", () => {
    planEditandoId = null;
    formularioPlan.reset();
    document.getElementById("titulo-modal").textContent = "Nuevo plan";
    modalPlan.classList.remove("hidden");
});
botonCerrarModal.addEventListener("click", () => {
    planEditandoId = null;
    formularioPlan.reset();
    document.getElementById("titulo-modal").textContent = "Nuevo plan";
    modalPlan.classList.add("hidden");
});
formularioPlan.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const datosFormulario = Object.fromEntries(
        new FormData(formularioPlan)
    );
    if (planEditandoId !== null) {
        const planAEditar = planes.find((plan) => plan.id === planEditandoId)
        if (!planAEditar){
            throw new Error("No se encuentra el plan que se quiere editar");
        }
        planAEditar.titulo = datosFormulario.titulo;
        planAEditar.categoria = datosFormulario.categoria;
        planAEditar.costo = datosFormulario.costo;
    } 
    else {
        const nuevoPlan = {
            id: crypto.randomUUID(),
            titulo: datosFormulario.titulo,
            categoria: datosFormulario.categoria,
            costo: datosFormulario.costo,
            completado: false,
        };
        planes.push(nuevoPlan)
    }
    planEditandoId = null;
    guardarDatos();
    renderPendientes();
    formularioPlan.reset();
    modalPlan.classList.add("hidden");
});

const modalCompletar = document.getElementById("modal-completar");
const formularioCompletar = document.getElementById("formulario-completar");
const modalRecuerdo = document.getElementById("modal-recuerdo");
const formularioRecuerdo = document.getElementById("formulario-recuerdo");
const modalFoto = document.getElementById("modal-foto");

function abrirModalCompletar(plan) {
    planCompletandoId = plan.id;
    formularioCompletar.reset();
    const hoy = new Date();
    formularioCompletar.elements.fecha.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    document.getElementById("titulo-completar").textContent = `¡${plan.titulo}!`;
    modalCompletar.classList.remove("hidden");
}

function leerImagenComoDataURL(archivo) {
    return new Promise((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(lector.result);
        lector.onerror = () => reject(new Error("No se pudo leer la imagen."));
        lector.readAsDataURL(archivo);
    });
}

async function comprimirImagen(archivo) {
    if (!archivo || archivo.size === 0) return "";
    if (typeof imageCompression !== "function") {
        throw new Error("No se pudo cargar el compresor de imágenes. Revisa tu conexión e inténtalo otra vez.");
    }
    const imagenComprimida = await imageCompression(archivo, {
        maxSizeMB: 0.7,
        maxWidthOrHeight: 1600,
        useWebWorker: true,
    });
    return leerImagenComoDataURL(imagenComprimida);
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
    const botonGuardar = formularioCompletar.querySelector('[type="submit"]');
    botonGuardar.disabled = true;
    try {
        const datos = new FormData(formularioCompletar);
        const foto = await comprimirImagen(datos.get("foto"));
        bitacora.unshift({
            id: crypto.randomUUID(),
            planId: plan.id,
            titulo: plan.titulo,
            categoria: plan.categoria,
            fecha: datos.get("fecha"),
            nota: datos.get("nota").trim(),
            foto,
        });
        plan.completado = true;
        guardarDatos();
        planCompletandoId = null;
        cerrarModal(modalCompletar);
        formularioCompletar.reset();
        renderPendientes();
        renderBitacora();
    } catch (error) {
        window.alert(error.message || "No se pudo guardar el recuerdo.");
    } finally {
        botonGuardar.disabled = false;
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
    const botonGuardar = formularioRecuerdo.querySelector('[type="submit"]');
    botonGuardar.disabled = true;
    try {
        const datos = new FormData(formularioRecuerdo);
        const archivo = datos.get("foto");
        recuerdo.fecha = datos.get("fecha");
        recuerdo.nota = datos.get("nota").trim();
        if (archivo.size > 0) recuerdo.foto = await comprimirImagen(archivo);
        guardarDatos();
        recuerdoEditandoId = null;
        cerrarModal(modalRecuerdo);
        renderBitacora();
    } catch (error) {
        window.alert(error.message || "No se pudo actualizar el recuerdo.");
    } finally {
        botonGuardar.disabled = false;
    }
});

function renderBitacora() {
    const contenedor = document.getElementById("lista-bitacora");
    contenedor.replaceChildren();
    const ordenados = [...bitacora].sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (ordenados.length === 0) {
        const vacio = document.createElement("p");
        vacio.textContent = "Todavía no hay recuerdos. Completa un plan para empezar tu bitácora.";
        contenedor.append(vacio);
        return;
    }
    ordenados.forEach((recuerdo) => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "recuerdo-card";
        const cabecera = document.createElement("div");
        cabecera.className = "recuerdo-cabecera";
        const titulo = document.createElement("h3");
        titulo.textContent = recuerdo.titulo;
        const fecha = document.createElement("time");
        fecha.dateTime = recuerdo.fecha;
        fecha.textContent = new Date(`${recuerdo.fecha}T12:00:00`).toLocaleDateString("es", {
            year: "numeric", month: "long", day: "numeric",
        });
        cabecera.append(titulo, fecha);
        tarjeta.append(cabecera);
        if (recuerdo.foto) {
            const botonFoto = document.createElement("button");
            botonFoto.type = "button";
            botonFoto.className = "foto-recuerdo";
            botonFoto.setAttribute("aria-label", `Ampliar foto de ${recuerdo.titulo}`);
            const imagen = document.createElement("img");
            imagen.src = recuerdo.foto;
            imagen.alt = `Recuerdo de ${recuerdo.titulo}`;
            botonFoto.append(imagen);
            botonFoto.addEventListener("click", () => {
                document.getElementById("foto-ampliada").src = recuerdo.foto;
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

renderBitacora();