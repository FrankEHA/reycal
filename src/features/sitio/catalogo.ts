// Contenido ilustrativo del inicio; imágenes y precios temporales del brief.
export const prendas = [
  {
    slug: "buzo-deportivo-escolar",
    categoria: "buzos",
    name: "Buzo deportivo escolar",
    detail: "Bordado de logo",
    price: 85,
    image: "buzo-escolar.jpg",
    groups: ["Colegios"],
    badge: "Más pedido",
  },
  {
    slug: "casaca-cortaviento",
    categoria: "casacas",
    name: "Casaca cortaviento",
    detail: "Estampado",
    price: 70,
    image: "casaca-cortaviento.jpg",
    groups: ["Colegios", "Equipos"],
  },
  {
    slug: "polo-dry-fit-sublimado",
    categoria: "polos",
    name: "Polo dry-fit sublimado",
    detail: "Sublimación total",
    price: 25,
    image: "polo-deportivo.jpg",
    groups: ["Equipos"],
    badge: "Personalizable",
  },
  {
    slug: "conjunto-de-futbol",
    categoria: "conjuntos",
    name: "Conjunto de fútbol",
    detail: "Nombre y número",
    price: 45,
    image: "conjunto-futbol.jpg",
    groups: ["Equipos"],
  },
  {
    slug: "camiseta-personalizada",
    categoria: "camisetas",
    name: "Camiseta con nombre y número",
    detail: "Sublimación",
    price: 30,
    image: "camiseta-futbol.jpg",
    groups: ["Equipos"],
  },
  {
    slug: "polo-pique-con-logo",
    categoria: "polos",
    name: "Polo piqué con logo",
    detail: "Bordado",
    price: 35,
    image: "polo-pique.jpg",
    groups: ["Colegios"],
  },
  {
    slug: "short-deportivo",
    categoria: "shorts",
    name: "Short deportivo",
    detail: "Estampado",
    price: 20,
    image: "short-deportivo.jpg",
    groups: ["Colegios", "Equipos"],
  },
  {
    slug: "terno-a-la-medida",
    categoria: "a-la-medida",
    name: "Terno a la medida",
    detail: "Tomamos tus medidas",
    price: 350,
    image: "terno.jpg",
    groups: ["Colegios"],
  },
];

// Filtros de la página de resultados; "uniformes" agrupa lo pensado para colegios.
export const filtrosCategoria = [
  { name: "Todas", slug: "" },
  { name: "Buzos", slug: "buzos" },
  { name: "Casacas", slug: "casacas" },
  { name: "Polos", slug: "polos" },
  { name: "Conjuntos", slug: "conjuntos" },
  { name: "Camisetas", slug: "camisetas" },
  { name: "Shorts", slug: "shorts" },
  { name: "Uniformes escolares", slug: "uniformes" },
  { name: "A la medida", slug: "a-la-medida" },
];

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function buscarPrendas(buscar = "", categoria = "") {
  const terminos = normalizar(buscar).split(/\s+/).filter(Boolean);
  return prendas.filter((prenda) => {
    const enCategoria =
      !categoria ||
      prenda.categoria === categoria ||
      (categoria === "uniformes" && prenda.groups.includes("Colegios"));
    const texto = normalizar(
      `${prenda.name} ${prenda.detail} ${prenda.categoria} ${prenda.groups.join(" ")}`,
    );
    return enCategoria && terminos.every((termino) => texto.includes(termino));
  });
}

export const categorias = [
  { name: "Buzos", slug: "buzos", image: "buzo-escolar.jpg" },
  { name: "Casacas", slug: "casacas", image: "casaca-cortaviento.jpg" },
  { name: "Polos", slug: "polos", image: "polo-deportivo.jpg" },
  { name: "Conjuntos", slug: "conjuntos", image: "conjunto-futbol.jpg" },
  { name: "Camisetas", slug: "camisetas", image: "camiseta-futbol.jpg" },
  { name: "Shorts", slug: "shorts", image: "short-deportivo.jpg" },
  { name: "Bordado", slug: "bordado", image: "bordado.jpg" },
  { name: "Sublimación", slug: "sublimacion", image: "polo-deportivo.jpg" },
];
