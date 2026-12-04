"use strict";

// Se a página for aberta fora do Express (ex.: Live Server na porta 5500), aponta para a API na 3000
const foraDoExpress = location.protocol === "file:" || /^55\d\d$/.test(location.port); // ex.: Live Server
const API = foraDoExpress ? "http://localhost:3000" : "";

const DIAS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const ABREV = { segunda: "Seg", terça: "Ter", quarta: "Qua", quinta: "Qui", sexta: "Sex", sábado: "Sáb", domingo: "Dom" };
const DIA_HOJE = DIAS[(new Date().getDay() + 6) % 7];

const $ = (id) => document.getElementById(id);
const brl = (n) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

let clientes = [];
let editId = null;
let delId = null;
let diasSel = new Set();
let treinos = [];
let planos = {}; // { qtdDias: preço }, vem da API (GET /planos)

/* ---------- elementos ---------- */
function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f != null) e.append(f);
  return e;
}

function toast(msg, ruim = false) {
  const t = el("div", { class: "toast" + (ruim ? " bad" : "") }, msg);
  $("toasts").append(t);
  setTimeout(() => t.remove(), 3500);
}

/* ---------- API ---------- */
async function api(metodo, url, corpo) {
  let r;
  try {
    r = await fetch(API + url, {
      method: metodo,
      headers: corpo ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    $("offline").hidden = false;
    throw { rede: true, erros: ["API fora do ar."] };
  }
  $("offline").hidden = true;
  if (r.status === 204) return null;
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw { status: r.status, erros: dados.erros || [dados.erro || "Erro inesperado."] };
  return dados;
}

async function carregarPlanos() {
  try {
    const lista = await api("GET", "/planos");
    planos = Object.fromEntries(lista.map((p) => [p.diasPorSemana, p.mensalidade]));
  } catch { /* o aviso de API offline já é exibido */ }
}

function atualizarPlano() {
  const n = diasSel.size;
  const preco = planos[n];
  $("plano-valor").textContent = preco ? brl(preco) : "–";
  $("plano-desc").textContent = n ? `${n} ${n === 1 ? "dia" : "dias"} por semana` : "Marque os dias de treino";
}

async function carregar() {
  if (!Object.keys(planos).length) await carregarPlanos();
  $("rows").replaceChildren(...[1, 2, 3].map(() => el("div", { class: "skel" })));
  try {
    clientes = await api("GET", "/clientes");
  } catch {
    clientes = [];
  }
  atualizarPersonais();
  desenhar();
}

/* ---------- lista ---------- */
function atualizarPersonais() {
  const sel = $("f-pt");
  const atual = sel.value;
  const nomes = [...new Set(clientes.map((c) => c.personalTrainer).filter(Boolean))].sort();
  sel.replaceChildren(el("option", { value: "" }, "Todos os personais"), ...nomes.map((n) => el("option", { value: n }, n)));
  sel.value = nomes.includes(atual) ? atual : "";
}

function filtrados() {
  const nome = $("f-nome").value.trim().toLowerCase();
  const dia = $("f-dia").value;
  const pt = $("f-pt").value;
  return clientes.filter((c) =>
    (!nome || c.nome.toLowerCase().includes(nome)) &&
    (!dia || c.diasTreino.includes(dia)) &&
    (!pt || c.personalTrainer === pt));
}

const iniciais = (n) => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

function desenhar() {
  const total = clientes.length;
  const receita = clientes.reduce((s, c) => s + c.mensalidade, 0);
  $("s-total").textContent = total;
  $("s-receita").textContent = brl(receita);
  $("s-ticket").textContent = total ? brl(receita / total) : brl(0);
  const hoje = clientes.filter((c) => c.diasTreino.includes(DIA_HOJE)).length;
  $("s-hoje").textContent = hoje;
  $("s-hoje-l").textContent = `treinam hoje (${ABREV[DIA_HOJE].toLowerCase()})`;

  const lista = filtrados().sort((a, b) => a.horario.localeCompare(b.horario) || a.nome.localeCompare(b.nome));
  $("rows").replaceChildren(...lista.map(linha));

  const vazio = $("empty");
  vazio.hidden = lista.length > 0;
  if (!lista.length) {
    vazio.replaceChildren(
      el("b", {}, total ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"),
      total ? "Ajuste os filtros para ver mais resultados." : "Clique em “Novo cliente” para cadastrar o primeiro.");
  }
}

function linha(c) {
  return el("article", { class: "row" },
    el("div", { class: "who" },
      el("span", { class: "av", "aria-hidden": "true" }, iniciais(c.nome)),
      el("div", { style: "min-width:0" },
        el("b", { title: c.nome }, c.nome),
        el("small", {}, c.personalTrainer ? `Personal: ${c.personalTrainer}` : "Sem personal"))),
    el("div", { class: "week", role: "img", "aria-label": "Dias de treino: " + c.diasTreino.join(", ") },
      DIAS.map((d) => el("i", { class: (c.diasTreino.includes(d) ? "on " : "") + (d === DIA_HOJE ? "today" : ""), title: d }, ABREV[d]))),
    el("div", { class: "hora" }, c.horario),
    el("div", { class: "chips" }, c.treinos.map((t) => el("span", { class: "chip" }, t))),
    el("div", { class: "preco" }, brl(c.mensalidade)),
    el("div", { class: "acts" },
      el("button", { class: "ic", onclick: () => abrirForm(c), "aria-label": `Editar ${c.nome}` }, "Editar"),
      el("button", { class: "ic del", onclick: () => abrirExcluir(c), "aria-label": `Excluir ${c.nome}` }, "Excluir")));
}

["f-nome", "f-dia", "f-pt"].forEach((id) => $(id).addEventListener("input", desenhar));

/* ---------- formulário ---------- */
function desenharDias() {
  $("days").replaceChildren(...DIAS.map((d) => el("button", {
    type: "button", class: "day", "aria-pressed": String(diasSel.has(d)),
    onclick: () => { diasSel.has(d) ? diasSel.delete(d) : diasSel.add(d); desenharDias(); },
  }, ABREV[d])));
  atualizarPlano();
}

function desenharTags() {
  const entrada = $("treino-in");
  $("tags").replaceChildren(
    ...treinos.map((t, i) => el("span", { class: "tag" }, t,
      el("button", { type: "button", "aria-label": `Remover ${t}`, onclick: () => { treinos.splice(i, 1); desenharTags(); $("treino-in").focus(); } }, "×"))),
    entrada);
}

function addTreino() {
  const v = $("treino-in").value.replace(/,/g, "").trim();
  if (v && !treinos.some((t) => t.toLowerCase() === v.toLowerCase())) treinos.push(v);
  $("treino-in").value = "";
  desenharTags();
  $("treino-in").focus();
}

$("treino-in").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTreino(); }
  else if (e.key === "Backspace" && !e.target.value && treinos.length) { treinos.pop(); desenharTags(); $("treino-in").focus(); }
});
$("treino-in").addEventListener("blur", () => { if ($("treino-in").value.trim()) addTreino(); });

function limparErros() {
  document.querySelectorAll("[data-err]").forEach((e) => (e.textContent = ""));
  document.querySelectorAll(".invalid").forEach((e) => e.classList.remove("invalid"));
  $("form-err").hidden = true;
}

function abrirForm(c = null) {
  editId = c ? c.id : null;
  $("form-titulo").textContent = c ? "Editar cliente" : "Novo cliente";
  $("nome").value = c?.nome ?? "";
  $("horario").value = c?.horario ?? "";
  $("personalTrainer").value = c?.personalTrainer ?? "";
  diasSel = new Set(c?.diasTreino ?? []);
  treinos = [...(c?.treinos ?? [])];
  $("treino-in").value = "";
  limparErros();
  desenharDias();
  desenharTags();
  $("dlg-form").showModal();
  $("nome").focus();
}

// Mapeia cada mensagem de erro para o campo certo
const ROTULOS = { nome: "nome", mensalidade: "mensalidade", diasTreino: "dias de treino", horario: "horário", treinos: "treinos", personalTrainer: "personal trainer" };
const CAMPOS = ["nome", "diasTreino", "horario", "treinos", "personalTrainer"];
function mostrarErros(erros) {
  let geral = [];
  for (const msg of erros) {
    const campo = CAMPOS.find((k) => msg.includes(`'${k}'`));
    const alvo = campo && document.querySelector(`[data-err="${campo}"]`);
    if (alvo) {
      alvo.textContent = msg.replace(/O campo '([^']+)'/, (_, k) => "O campo " + (ROTULOS[k] || k));
      const input = $(campo === "diasTreino" ? "days" : campo === "treinos" ? "tags" : campo);
      input?.classList.add("invalid");
    } else geral.push(msg);
  }
  if (geral.length) { $("form-err").textContent = geral.join(" "); $("form-err").hidden = false; }
}

function validarLocal(d) {
  const e = [];
  if (d.nome.length < 3) e.push("O campo 'nome' é obrigatório e deve ter pelo menos 3 caracteres.");
  if (!d.horario) e.push("O campo 'horario' é obrigatório e deve estar no formato HH:MM.");
  if (!d.diasTreino.length) e.push("O campo 'diasTreino' deve ter pelo menos um dia.");
  if (!d.treinos.length) e.push("O campo 'treinos' deve ter pelo menos um treino.");
  return e;
}

$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if ($("treino-in").value.trim()) addTreino();
  limparErros();

  const dados = {
    nome: $("nome").value.trim(),
    diasTreino: DIAS.filter((d) => diasSel.has(d)),
    horario: $("horario").value,
    treinos,
    personalTrainer: $("personalTrainer").value.trim() || null,
  };

  const locais = validarLocal(dados);
  if (locais.length) return mostrarErros(locais);

  $("salvar").disabled = true;
  try {
    if (editId) await api("PUT", `/clientes/${editId}`, dados);
    else await api("POST", "/clientes", dados);
    $("dlg-form").close();
    toast(editId ? "Cliente atualizado." : "Cliente cadastrado.");
    await carregar();
  } catch (e) {
    if (e.rede) toast("API fora do ar.", true);
    else if (e.status === 404) { $("dlg-form").close(); toast("Esse cliente não existe mais.", true); await carregar(); }
    else mostrarErros(e.erros);
  } finally {
    $("salvar").disabled = false;
  }
});

/* ---------- exclusão ---------- */
function abrirExcluir(c) {
  delId = c.id;
  $("del-msg").textContent = `“${c.nome}” será removido permanentemente. Essa ação não pode ser desfeita.`;
  $("dlg-del").showModal();
}

$("del-ok").addEventListener("click", async () => {
  try {
    await api("DELETE", `/clientes/${delId}`);
    toast("Cliente excluído.");
  } catch (e) {
    toast(e.status === 404 ? "Esse cliente já havia sido removido." : "Não foi possível excluir.", true);
  }
  $("dlg-del").close();
  await carregar();
});

/* ---------- geral ---------- */
$("novo").addEventListener("click", () => abrirForm());
$("retry").addEventListener("click", carregar);
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));

carregar();
