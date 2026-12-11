// =============================================================
// Academia API - arquitetura MONOLÍTICA (tudo em um único arquivo)
// API REST em Express 5, sem autenticação, CRUD de clientes.
// Persistência em arquivo JSON (academia.json).
//
// Seções deste arquivo:
//   1. Configuração (planos e preços)
//   2. Banco de dados (leitura/escrita do JSON)
//   3. Validação do corpo da requisição
//   4. Middlewares (validação de :id, 404 e tratamento de erros)
//   5. Controllers (regras de cada endpoint)
//   6. Aplicação Express e rotas
//   7. Início do servidor
// =============================================================
import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// =============================================================
// 1. CONFIGURAÇÃO: planos
// =============================================================
// Tabela de preços: mensalidade conforme a quantidade de dias de treino por semana.
// >>> Para mudar os valores, edite apenas este bloco. <<<
const PLANOS = {
  1: 79.9,
  2: 99.9,
  3: 119.9,
  4: 139.9,
  5: 159.9,
  6: 169.9,
  7: 179.9,
};

const precoPorDias = (qtdDias) => PLANOS[qtdDias];

// =============================================================
// 2. BANCO DE DADOS (arquivo JSON)
// =============================================================
// Caminho absoluto (independe de onde o "node" foi executado).
// Pode ser trocado via variável de ambiente (usado nos testes).
const DB_FILE = process.env.DB_FILE || path.resolve(__dirname, "academia.json");

const BANCO_VAZIO = { proximoId: 1, clientes: [] };

const garantirArquivo = () => {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(BANCO_VAZIO, null, 2));
  }
};

const lerBanco = () => {
  garantirArquivo();
  try {
    const dados = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
    if (!Array.isArray(dados.clientes)) dados.clientes = [];
    if (!Number.isInteger(dados.proximoId)) {
      dados.proximoId = dados.clientes.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    }
    return dados;
  } catch {
    // arquivo corrompido: recomeça vazio em vez de derrubar a API
    return structuredClone(BANCO_VAZIO);
  }
};

const salvarBanco = (dados) => {
  // escrita atômica: grava em arquivo temporário e renomeia
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2));
  fs.renameSync(tmp, DB_FILE);
};

// =============================================================
// 3. VALIDAÇÃO DO CORPO DA REQUISIÇÃO
// =============================================================
const DIAS_VALIDOS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const REGEX_HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;

const normalizarDia = (d) =>
  d.trim().toLowerCase().replace("terca", "terça").replace("sabado", "sábado")
    .replace(/-feira$/, "");

const textoValido = (v) => typeof v === "string" && v.trim().length > 0;

/**
 * Valida o corpo de criação/atualização completa.
 * Retorna { erros: [...] } ou { dados: {...limpos} }.
 */
const validarCliente = (body, { parcial = false } = {}) => {
  const erros = [];
  const dados = {};

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { erros: ["O corpo da requisição deve ser um objeto JSON."] };
  }

  const tem = (campo) => body[campo] !== undefined;
  const exigir = (campo) => !parcial || tem(campo);

  if (exigir("nome")) {
    if (!textoValido(body.nome) || body.nome.trim().length < 3) {
      erros.push("O campo 'nome' é obrigatório e deve ter pelo menos 3 caracteres.");
    } else if (body.nome.trim().length > 100) {
      erros.push("O campo 'nome' deve ter no máximo 100 caracteres.");
    } else dados.nome = body.nome.trim();
  }

  // A mensalidade NÃO é enviada pelo cliente: é calculada pela quantidade de dias de treino.

  if (exigir("diasTreino")) {
    const d = body.diasTreino;
    if (!Array.isArray(d) || d.length === 0) {
      erros.push("O campo 'diasTreino' deve ser uma lista com pelo menos um dia.");
    } else if (!d.every((x) => typeof x === "string" && DIAS_VALIDOS.includes(normalizarDia(x)))) {
      erros.push(`Cada item de 'diasTreino' deve ser um dia da semana válido (${DIAS_VALIDOS.join(", ")}).`);
    } else {
      const normalizados = d.map(normalizarDia);
      if (new Set(normalizados).size !== normalizados.length) {
        erros.push("O campo 'diasTreino' não pode ter dias repetidos.");
      } else {
        dados.diasTreino = normalizados;
        dados.mensalidade = precoPorDias(normalizados.length);
      }
    }
  }

  if (exigir("horario")) {
    if (!textoValido(body.horario) || !REGEX_HORARIO.test(body.horario.trim())) {
      erros.push("O campo 'horario' é obrigatório e deve estar no formato HH:MM (ex.: 18:30).");
    } else dados.horario = body.horario.trim();
  }

  if (exigir("treinos")) {
    const t = body.treinos;
    if (!Array.isArray(t) || t.length === 0) {
      erros.push("O campo 'treinos' deve ser uma lista com pelo menos um treino.");
    } else if (!t.every(textoValido)) {
      erros.push("Cada item de 'treinos' deve ser um texto não vazio.");
    } else dados.treinos = t.map((x) => x.trim());
  }

  if (tem("personalTrainer")) {
    const p = body.personalTrainer;
    if (p === null || p === "") dados.personalTrainer = null;
    else if (typeof p !== "string") erros.push("O campo 'personalTrainer' deve ser um texto.");
    else dados.personalTrainer = p.trim() || null;
  } else if (!parcial) {
    dados.personalTrainer = null;
  }

  if (parcial && erros.length === 0 && Object.keys(dados).length === 0) {
    erros.push("Informe ao menos um campo para atualizar.");
  }

  return erros.length ? { erros } : { dados };
};

// =============================================================
// 4. MIDDLEWARES
// =============================================================
const rotaNaoEncontrada = (req, res) =>
  res.status(404).json({ erro: `Rota ${req.method} ${req.originalUrl} não encontrada.` });

// eslint-disable-next-line no-unused-vars
const tratadorDeErros = (err, req, res, next) => {
  if (err.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({ erro: "JSON inválido no corpo da requisição." });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ erro: "Corpo da requisição grande demais." });
  }
  console.error(err);
  return res.status(500).json({ erro: "Erro interno no servidor." });
};

// Valida o parâmetro :id (inteiro positivo) antes de chegar ao controller
const validarId = (req, res, next) => {
  if (!/^\d+$/.test(req.params.id) || Number(req.params.id) < 1) {
    return res.status(400).json({ erro: "ID inválido. Use um número inteiro positivo." });
  }
  req.id = Number(req.params.id);
  next();
};

// =============================================================
// 5. CONTROLLERS
// =============================================================
const responderErros = (res, erros) =>
  res.status(400).json({ erro: erros[0], erros });

const listar = (req, res) => {
  const { nome, personalTrainer, dia } = req.query;
  let clientes = lerBanco().clientes;

  if (typeof nome === "string" && nome.trim()) {
    clientes = clientes.filter((c) => c.nome.toLowerCase().includes(nome.trim().toLowerCase()));
  }
  if (typeof personalTrainer === "string" && personalTrainer.trim()) {
    clientes = clientes.filter((c) =>
      (c.personalTrainer || "").toLowerCase().includes(personalTrainer.trim().toLowerCase()));
  }
  if (typeof dia === "string" && dia.trim()) {
    clientes = clientes.filter((c) => c.diasTreino.includes(dia.trim().toLowerCase()));
  }
  return res.status(200).json(clientes);
};

const buscarPorId = (req, res) => {
  const cliente = lerBanco().clientes.find((c) => c.id === req.id);
  if (!cliente) return res.status(404).json({ erro: "Cliente não encontrado." });
  return res.status(200).json(cliente);
};

const criar = (req, res) => {
  const { erros, dados } = validarCliente(req.body);
  if (erros) return responderErros(res, erros);

  const banco = lerBanco();
  const novoCliente = { id: banco.proximoId++, ...dados };
  banco.clientes.push(novoCliente);
  salvarBanco(banco);

  return res.status(201).location(`/clientes/${novoCliente.id}`).json(novoCliente);
};

// PUT: substitui o recurso inteiro (todos os campos obrigatórios)
const atualizar = (req, res) => {
  const banco = lerBanco();
  const index = banco.clientes.findIndex((c) => c.id === req.id);
  if (index === -1) return res.status(404).json({ erro: "Cliente não encontrado." });

  const { erros, dados } = validarCliente(req.body);
  if (erros) return responderErros(res, erros);

  banco.clientes[index] = { id: req.id, ...dados };
  salvarBanco(banco);
  return res.status(200).json(banco.clientes[index]);
};

// PATCH: atualização parcial
const atualizarParcial = (req, res) => {
  const banco = lerBanco();
  const index = banco.clientes.findIndex((c) => c.id === req.id);
  if (index === -1) return res.status(404).json({ erro: "Cliente não encontrado." });

  const { erros, dados } = validarCliente(req.body, { parcial: true });
  if (erros) return responderErros(res, erros);

  banco.clientes[index] = { ...banco.clientes[index], ...dados, id: req.id };
  salvarBanco(banco);
  return res.status(200).json(banco.clientes[index]);
};

const remover = (req, res) => {
  const banco = lerBanco();
  const index = banco.clientes.findIndex((c) => c.id === req.id);
  if (index === -1) return res.status(404).json({ erro: "Cliente não encontrado." });

  banco.clientes.splice(index, 1);
  salvarBanco(banco);
  return res.status(204).send();
};

// =============================================================
// 6. APLICAÇÃO EXPRESS E ROTAS
// =============================================================
const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Interface web (front-end) servida pelo próprio Express
app.use(express.static(path.resolve(__dirname, "public")));

// Lista os planos: [{ diasPorSemana: 1, mensalidade: 79.9 }, ...]
app.get("/planos", (req, res) =>
  res.status(200).json(Object.entries(PLANOS).map(([dias, mensalidade]) => ({ diasPorSemana: Number(dias), mensalidade }))));

// CRUD de clientes
app.get("/clientes", listar);
app.post("/clientes", criar);
app.get("/clientes/:id", validarId, buscarPorId);
app.put("/clientes/:id", validarId, atualizar);
app.patch("/clientes/:id", validarId, atualizarParcial);
app.delete("/clientes/:id", validarId, remover);

app.use(rotaNaoEncontrada);
app.use(tratadorDeErros);

// =============================================================
// 7. INICIA O SERVIDOR
// =============================================================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`);
});
