import { shop } from "./config.mjs";
import { checkCoverage, prepareMessage, whatsAppUrl } from "./customer.mjs";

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
  const state = checkCoverage(neighborhood.value, shop.neighborhoods);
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

for (const element of document.querySelectorAll("[data-product]")) {
  element.addEventListener("click", () => {
    contactProduct.value = element.dataset.product;
    clearMessage();
  });
}

contact.addEventListener("input", clearMessage);
contact.addEventListener("submit", (event) => {
  event.preventDefault();
  prepared.value = prepareMessage(Object.fromEntries(new FormData(contact)));
  const href = whatsAppUrl(shop.whatsapp, prepared.value);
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
