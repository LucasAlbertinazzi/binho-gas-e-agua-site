import { catalogApi } from "./config.mjs";

const byId = (id) => document.getElementById(id);
const modal = byId("commerce");
const screen = byId("commerce-screen");
const message = byId("commerce-error");
const closeModal = byId("close-commerce");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const cash = (cents) => currency.format(cents / 100);
let catalog;
let session = sessionStorage.getItem("binho-member") ?? "";
let busy = false;
let draft;
let quantities = {};

async function api(path, { data, auth = "", method = data ? "POST" : "GET" } = {}) {
  const url = new URL(catalogApi, location.href);
  url.pathname = url.pathname.replace(/catalog$/, path);
  const response = await fetch(url, {
    method, cache: "no-store", signal: AbortSignal.timeout(12000),
    headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...(data ? { "Content-Type": "application/json" } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error ?? "Não foi possível concluir."), { status: response.status });
  return result;
}

function element(tag, text = "", props = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return Object.assign(node, props);
}
function alert(text = "", error = false) {
  message.textContent = text;
  message.hidden = !text;
  message.dataset.kind = error ? "error" : "";
}
function show(title, ...content) {
  byId("commerce-title").textContent = title;
  screen.replaceChildren(...content);
  alert();
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function button(text, action, secondary = false) {
  const item = element("button", text, { type: action ? "button" : "submit",
    className: "button" + (secondary ? " button-outline" : "") });
  if (action) item.addEventListener("click", run(action));
  return item;
}
function run(action) {
  return async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    alert();
    const control = event.submitter ?? (event.currentTarget.tagName === "BUTTON" ? event.currentTarget : null);
    if (control) control.disabled = true;
    closeModal.disabled = true;
    try { await action(); }
    catch (error) {
      if (!modal.open) show("Pedidos e fidelidade");
      alert(error.status ? error.message : "Falha de conexão. Tente novamente.", true);
    } finally {
      busy = false;
      closeModal.disabled = false;
      if (control) control.disabled = false;
    }
  };
}
function formFor(submit, ...children) {
  const form = element("form", "", { className: "commerce-form" });
  form.append(...children);
  form.addEventListener("submit", run(() => submit(Object.fromEntries(new FormData(form)))));
  return form;
}
function field(name, label, options = {}) {
  const wrapper = element("label", label);
  wrapper.append(element("input", "", { name, ...options }));
  return wrapper;
}
function select(name, label, options) {
  const wrapper = element("label", label);
  const input = element("select", "", { name, required: true });
  for (const [value, text] of options) input.add(new Option(text, value));
  wrapper.append(input);
  return wrapper;
}

async function member() {
  if (!session) return null;
  try { return await api("loyalty", { auth: session }); }
  catch (error) {
    if (error.status !== 401) throw error;
    session = "";
    sessionStorage.removeItem("binho-member");
    return null;
  }
}
async function showLoyalty(register = false) {
  const profile = await member();
  const intro = element("p", "Entre para acumular unidades nas compras entregues e acessar descontos exclusivos. Você pode fazer pedidos sem conta.");
  if (profile) {
    show("Minha fidelidade", element("p", profile.name),
      ...profile.rules.map((offer) => element("p", `${offer.name}: ${offer.units}/${offer.target} unidades pagas · ${offer.reward} grátis por resgate${offer.units >= offer.target ? " · Resgate disponível" : ""}`)),
      ...profile.coupons.map((offer) => element("p", `Cupom ${offer.code} · ${offer.kind === "percent" ? offer.value + "%" : cash(offer.value)} de desconto · mínimo ${cash(offer.minimum)}`)),
      ...(profile.rules.length || profile.coupons.length ? [] : [element("p", "Nenhum benefício disponível no momento.")]),
      ...(catalog.orderingAvailable ? [button("Fazer pedido", startOrder)] : []),
      button("Sair da conta", async () => {
        await api("loyalty/logout", { data: {}, auth: session });
        sessionStorage.removeItem("binho-member");
        session = "";
        await showLoyalty();
      }, true));
    return;
  }
  show(register ? "Criar conta de fidelidade" : "Fidelidade", intro,
    ...(catalog.loyaltyRules ?? []).map((offer) => element("p", `${offer.name}: a cada ${offer.target} comprados, ganhe ${offer.reward}.`)),
    formFor(async (data) => {
      const result = await api(register ? "loyalty/register" : "loyalty/login", { data });
      session = result.token;
      sessionStorage.setItem("binho-member", session);
      await showLoyalty();
    }, ...(register ? [field("name", "Nome", { required: true, minLength: 2, maxLength: 70, autocomplete: "name" })] : []),
    field("email", "E-mail", { type: "email", required: true, maxLength: 120, autocomplete: "username" }),
    field("password", "Senha", { type: "password", required: true, minLength: register ? 8 : 1, maxLength: 128, autocomplete: register ? "new-password" : "current-password" }),
    button(register ? "Criar conta" : "Entrar")),
    button(register ? "Já tenho conta" : "Criar conta", () => showLoyalty(!register), true),
    ...(catalog.orderingAvailable ? [button("Continuar para o pedido", startOrder, true)] : []));
}

const deliveryFields = [
  ["name", "Nome", 2, 70, "name"], ["address", "Endereço e número", 5, 150, "street-address"],
  ["neighborhood", "Bairro", 2, 80, "off"], ["city", "Cidade e UF", 3, 80, "address-level2"],
  ["phone", "Telefone com DDD (opcional)", 0, 22, "tel"],
];
const randomKey = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => n.toString(16).padStart(2, "0")).join("");
async function startOrder() {
  if (draft?.uncertain) { showReview(draft.quote); return; }
  const profile = await member();
  const prior = draft?.data ?? {};
  const items = element("fieldset");
  items.append(element("legend", "Produtos"));
  for (const product of catalog.products.filter(({ maxQuantity }) => maxQuantity > 0)) {
    const label = field(product.id, `${product.name} · ${cash(product.cents)}`, {
      type: "number", min: "0", max: String(product.maxQuantity), step: "1", inputMode: "numeric",
      value: String(Math.min(product.maxQuantity, quantities[product.id] ?? 0)),
    });
    label.className = "commerce-product";
    items.append(label);
  }
  const rewards = profile?.rules.filter((offer) => offer.units >= offer.target) ?? [];
  const benefitFields = profile ? [
    select("coupon", "Cupom exclusivo", [["none", "Sem cupom"], ...profile.coupons.map((offer) => [offer.code, offer.code])]),
    ...(rewards.length ? [
      select("reward", "Recompensa", [["none", "Sem resgate"], ...rewards.map((offer) => [offer.product, `${offer.reward} grátis · ${offer.name}`])]),
      element("p", "Para resgatar, inclua no pedido a quantidade grátis indicada."),
    ] : []),
  ] : [];
  const form = formFor(async (raw) => {
    quantities = Object.fromEntries(catalog.products.flatMap(({ id }) => Number(raw[id]) > 0 ? [[id, Number(raw[id])]] : []));
    const data = Object.fromEntries(deliveryFields.map(([name]) => [name, raw[name]]));
    Object.assign(data, { quantities, payment: raw.payment, source: "Site" });
    if (profile && raw.coupon !== "none") data.coupon = raw.coupon;
    if (profile && raw.reward && raw.reward !== "none") data.reward = raw.reward;
    const quote = await api("quote", { data, auth: profile ? session : "" });
    draft = { data, auth: profile ? session : "", requestKey: randomKey(), access: randomKey(), quote };
    showReview(quote);
  }, items, ...deliveryFields.map(([name, label, minLength, maxLength, autocomplete]) =>
    field(name, label, { minLength, maxLength, autocomplete, required: minLength > 0, type: name === "phone" ? "tel" : "text",
      value: prior[name] ?? (name === "name" ? profile?.name ?? "" : "") })),
  select("payment", "Pagamento na entrega", [["", "Selecione"], ...catalog.payments.map((method) => [method, method])]),
  ...benefitFields, button("Revisar pedido"));
  if (prior.payment) form.elements.payment.value = prior.payment;
  if (form.elements.coupon && prior.coupon) form.elements.coupon.value = prior.coupon;
  if (form.elements.reward && prior.reward) form.elements.reward.value = prior.reward;
  show("Fazer pedido", element("p", profile ? `Pedido de ${profile.name} com fidelidade.` : "Preencha apenas os dados para a entrega. Cadastro opcional."),
    ...(!profile ? [button("Entrar na fidelidade", () => showLoyalty(), true)] : []), form);
}

function showReview(quote) {
  const confirm = button("Confirmar pedido", async () => {
    const { data, auth, requestKey, access } = draft;
    let result;
    try {
      result = await api("orders", { data: { ...data, requestKey, access, expectedTotal: draft.quote.total }, auth });
    } catch (error) {
      if (error.status === 409) {
        draft.quote = await api("quote", { data, auth });
        draft.uncertain = false;
        showReview(draft.quote);
        alert("O pedido mudou. Confira o novo valor antes de confirmar.");
        return;
      }
      if (!error.status || error.status >= 500) {
        draft.uncertain = true;
        showReview(quote);
        alert("A confirmação pode ter sido enviada. Tente confirmar novamente com o mesmo código.", true);
        return;
      }
      throw error;
    }
    sessionStorage.setItem("binho-last-order", access);
    draft = null;
    quantities = {};
    show("Pedido recebido", element("p", `Pedido #${result.id} · ${result.status}`), element("p", "Guarde o código para acompanhar seu pedido."),
      element("output", access), button("Acompanhar pedido", trackOrder));
  });
  show("Revisar pedido",
    ...quote.items.map((item) => element("p", `${item.quantity} × ${item.name}${item.freeQuantity ? ` · ${item.freeQuantity} grátis` : ""} · ${cash(item.subtotal)}`)),
    ...(quote.coupon ? [element("p", `Cupom ${quote.coupon.code}: −${cash(quote.coupon.discount)}`)] : []),
    element("strong", `Total: ${cash(quote.total)}`),
    element("p", `${quote.address}, ${quote.neighborhood}, ${quote.city} · ${quote.payment}`),
    ...(draft.uncertain ? [element("output", draft.access)] : []),
    confirm, ...(!draft.uncertain ? [button("Editar pedido", startOrder, true)] : []));
}

function trackOrder() {
  show("Acompanhar pedido", formFor(async ({ access }) => {
    const order = await api("order", { auth: access.trim() });
    const status = order.fulfillment === "retirada" ? (order.status === "Entregue" ? "Retirado" :
      order.status === "Recebido" ? "Aguardando retirada" : order.status) : order.status;
    show("Acompanhar pedido", element("p", `Pedido #${order.id} · ${status}`),
      element("p", `Total: ${cash(order.total)}`), button("Consultar outro código", trackOrder, true));
  }, field("access", "Código de acompanhamento", {
    required: true, minLength: 24, maxLength: 96, value: sessionStorage.getItem("binho-last-order") ?? "",
  }), button("Consultar pedido")));
}

export function updateCommerce(result) {
  catalog = result;
  document.querySelectorAll("[data-open-order]").forEach((item) => { item.hidden = !result.orderingAvailable; });
  byId("open-loyalty").hidden = false;
  byId("open-tracking").hidden = false;
  if (result.orderingAvailable) byId("ordering-faq").textContent =
    "Sim. Escolha os produtos, informe o endereço e confirme o pagamento na entrega. A conta é opcional para participar da fidelidade.";
}

modal.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
document.querySelectorAll("[data-open-order]").forEach((item) => item.addEventListener("click", run(startOrder)));
byId("open-loyalty").addEventListener("click", run(() => showLoyalty()));
byId("open-tracking").addEventListener("click", trackOrder);
