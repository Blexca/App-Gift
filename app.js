const planes = [
    {titulo:"Cocinar Camarones apanados", categoria:"Casa"},
    {titulo:"Cocinar Encebollado", categoria:"Casa"},
    {titulo:"Cocinar Pasta desde cero", categoria:"Casa"},
    {titulo:"Comer en el portal", categoria:"Comida"},
    {titulo:"Comer Encebollado", categoria:"Comida"},
    {titulo:"Comer Chaulafan", categoria:"Comida"},
    {titulo:"Ir a una piscina", categoria:"Salida"},
    {titulo:"Ir a ver una pelicula", categoria:"Salida"},
    {titulo:"Ir a comprar ropa", categoria:"Salida"},
    {titulo:"Spa en casa", categoria:"Sorpresa"},
    {titulo:"Día de manualidades", categoria:"Sorpresa"},
    {titulo:"Día de peliculas", categoria:"Sorpresa"},
];
let categoriaActiva = "todos";
let planActual = null;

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

