import { catalog, catalogApi, catalogGroups, shop } from "./config.mjs";
import { checkCoverage, prepareMessage, whatsAppUrl } from "./customer.mjs";
import { updateCommerce } from "./commerce.mjs";

const byId = (id) => document.getElementById(id);
const coverage = byId("coverage-form");
const neighborhood = byId("delivery-area");
const coverageResult = byId("coverage-result");
const contact = byId("contact-form");
const contactResult = byId("contact-result");
const contactProduct = byId("contact-product");
const contactArea = byId("contact-area");
const prepared = byId("prepared-message");
const contactOutput = byId("contact-output");
const whatsapp = byId("send-whatsapp");
const productList = byId("product-list");
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
let products = catalog;
let areas = shop.neighborhoods;
let channel = shop.whatsapp;
let loadingCatalog = false;
let liveCatalog = false;

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function renderCatalog() {
  const selection = contactProduct.value;
  contactProduct.replaceChildren(new Option("Consulta geral", ""));
  const sections = catalogGroups.flatMap((group, index) => {
    const items = products.filter((item) => item.group === group);
    if (!items.length) return [];
    const section = node("section", "", "catalog-group");
    const options = document.createElement("optgroup");
    options.label = group;
    const list = node("ul", "", "catalog-list");
    for (const item of items) {
      const row = node("li");
      const price = liveCatalog && item.cents != null ? money.format(item.cents / 100) : "Preço sob consulta";
      const availability = !liveCatalog ? "Disponibilidade sob consulta" :
        item.availability === "sold_out" ? "Sem estoque" :
        item.availability === "unpriced" ? "Preço sob consulta" : "Disponível";
      const link = node("a", "Consultar", "button button-small button-outline");
      link.href = "#atendimento";
      link.dataset.product = item.id;
      link.setAttribute("aria-label", `Consultar ${item.name}`);
      row.append(node("strong", item.name), node("p", item.size),
        node("p", price === availability ? availability : `${price} · ${availability}`, "catalog-status"), link);
      list.append(row);
      options.append(new Option(item.name, item.id));
    }
    contactProduct.append(options);
    section.append(node("div", "", `catalog-image product-image ${index ? "product-water" : "product-gas"}`),
      node("h3", group), list);
    return [section];
  });
  productList.replaceChildren(...(sections.length ? sections : [node("p", "Nenhum produto disponível no catálogo.")]));
  contactProduct.value = products.some((item) => item.id === selection) ? selection : "";
  if (selection && !contactProduct.value) clearMessage();
}

async function refreshCatalog() {
  if (!catalogApi || loadingCatalog || document.hidden) return;
  loadingCatalog = true;
  try {
    const response = await fetch(catalogApi, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error("Catálogo indisponível.");
    const result = await response.json();
    if (!Array.isArray(result.products)) throw new Error("Catálogo inválido.");
    const changed = !liveCatalog || JSON.stringify(result.products) !== JSON.stringify(products);
    products = result.products;
    areas = result.neighborhoods ?? shop.neighborhoods;
    channel = result.whatsapp || shop.whatsapp;
    liveCatalog = true;
    updateCommerce(result);
    if (changed) renderCatalog();
    if (whatsAppUrl(channel, "")) byId("channel-status").textContent = "Prepare a mensagem e envie pelo WhatsApp oficial da loja.";
  } catch {
    if (liveCatalog) {
      liveCatalog = false;
      renderCatalog();
    }
  } finally {
    loadingCatalog = false;
  }
}

function notice(target, text = "", kind = "") {
  target.textContent = text;
  target.hidden = !text;
  target.dataset.kind = kind;
}

if (shop.address) byId("shop-address").textContent = shop.address;
if (shop.hours) byId("shop-hours").textContent = shop.hours;
if (whatsAppUrl(shop.whatsapp, "")) byId("channel-status").textContent = "Prepare a mensagem e envie pelo WhatsApp oficial da loja.";
if (shop.partners.length) {
  const partners = byId("partners");
  for (const name of shop.partners) {
    const entry = document.createElement("li");
    entry.textContent = name;
    partners.append(entry);
  }
  partners.hidden = false;
  byId("partner-status").hidden = true;
}

const results = {
  invalid: "Informe um nome de bairro válido.",
  pending: "A área de entrega ainda está a confirmar. Você pode incluir o bairro na mensagem para a loja.",
  covered: "Este bairro está na área de entrega. Confirme prazo e condições com a loja.",
  outside: "Este bairro não está na área de entrega cadastrada.",
};
coverage.addEventListener("submit", (event) => {
  event.preventDefault();
  const state = checkCoverage(neighborhood.value, areas);
  notice(coverageResult, results[state], state === "invalid" ? "error" : "");
  if (state !== "invalid") {
    contactArea.value = neighborhood.value.trim();
    clearMessage();
  }
});
neighborhood.addEventListener("input", () => notice(coverageResult));

function clearMessage() {
  contactOutput.hidden = true;
  whatsapp.hidden = true;
  whatsapp.removeAttribute("href");
  notice(contactResult);
}

productList.addEventListener("click", (event) => {
  const product = event.target.closest("[data-product]");
  if (!product) return;
  contactProduct.value = product.dataset.product;
  clearMessage();
});

contact.addEventListener("input", clearMessage);
contact.addEventListener("submit", (event) => {
  event.preventDefault();
  prepared.value = prepareMessage(Object.fromEntries(new FormData(contact)));
  const href = whatsAppUrl(channel, prepared.value);
  if (href) whatsapp.href = href;
  whatsapp.hidden = !href;
  contactOutput.hidden = false;
  notice(contactResult, "Mensagem pronta para copiar.");
});

byId("copy-message").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(prepared.value);
    notice(contactResult, "Mensagem copiada.");
  } catch {
    prepared.focus();
    prepared.select();
    notice(contactResult, "Mensagem selecionada. Use o comando de copiar do seu aparelho.");
  }
});

renderCatalog();
void refreshCatalog();
document.addEventListener("visibilitychange", refreshCatalog);
setInterval(refreshCatalog, 30000);
