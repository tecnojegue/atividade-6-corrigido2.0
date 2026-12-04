import { precoPorDias } from "../config/planos.js";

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
export const validarCliente = (body, { parcial = false } = {}) => {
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
