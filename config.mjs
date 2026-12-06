export const shop = Object.freeze({
  address: "",
  hours: "",
  whatsapp: "",
  neighborhoods: null,
  partners: [],
});

export const catalogGroups = ["Gás e acessórios", "Água mineral"];
export const catalog = [
  { id: "gas", name: "Gás P13", size: "13 kg", group: catalogGroups[0] },
  { id: "regulador", name: "Regulador de gás", size: "Unidade", group: catalogGroups[0] },
  { id: "mangueira", name: "Mangueira de gás", size: "Por metro", group: catalogGroups[0] },
  { id: "abracadeira", name: "Abraçadeira", size: "Unidade", group: catalogGroups[0] },
  { id: "kit", name: "Kit instalação", size: "Regulador + mangueira + abraçadeiras", group: catalogGroups[0] },
  { id: "agua", name: "Galão de água 20 L", size: "20 L", group: catalogGroups[1] },
  { id: "galao-10", name: "Galão de água 10 L", size: "10 L", group: catalogGroups[1] },
  { id: "agua-5", name: "Água descartável 5 L", size: "5 L", group: catalogGroups[1] },
  { id: "agua-15", name: "Água descartável 1,5 L", size: "1,5 L", group: catalogGroups[1] },
  { id: "fardo-500-sem", name: "Fardo de água 500 ml sem gás", size: "Fardo", group: catalogGroups[1] },
  { id: "fardo-500-com", name: "Fardo de água 500 ml com gás", size: "Fardo", group: catalogGroups[1] },
  { id: "fardo-15", name: "Fardo de água 1,5 L", size: "Fardo", group: catalogGroups[1] },
  { id: "copos-200", name: "Caixa de copos de água 200 ml", size: "Caixa", group: catalogGroups[1] },
];

// Hospedagem estática pode definir uma origem HTTPS da API em produção.
export const catalogApi = "";
