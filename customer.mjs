import { products } from "./config.mjs";

function normalize(value) {
  return value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ");
}

export function checkCoverage(neighborhood, areas) {
  const name = normalize(neighborhood);
  if (name.length < 2) return "invalid";
  if (areas === null) return "pending";
  return areas.some((area) => normalize(area) === name) ? "covered" : "outside";
}

export function prepareMessage({ product, neighborhood }) {
  const item = Object.hasOwn(products, product) ? products[product] : "";
  const area = neighborhood?.trim().replace(/\s+/g, " ");
  const request = item
    ? `Gostaria de consultar o preço e a disponibilidade de ${item.toLowerCase()}.`
    : "Gostaria de consultar os produtos e as condições de entrega.";
  return ["Olá, Binho Gás e Água!", request, ...(area ? [`Meu bairro é ${area}.`] : [])].join("\n");
}

export function whatsAppUrl(number, message) {
  const digits = number.replace(/[+()\s-]/g, "");
  if (!/^55[1-9]\d{9,10}$/.test(digits)) return null;
  const url = new URL(`https://wa.me/${digits}`);
  url.searchParams.set("text", message);
  return url.href;
}
