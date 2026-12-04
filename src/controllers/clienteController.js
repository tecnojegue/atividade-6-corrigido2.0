import { lerBanco, salvarBanco } from "../database/db.js";
import { validarCliente } from "../validators/clienteValidator.js";

const responderErros = (res, erros) =>
  res.status(400).json({ erro: erros[0], erros });

export const listar = (req, res) => {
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

export const buscarPorId = (req, res) => {
  const cliente = lerBanco().clientes.find((c) => c.id === req.id);
  if (!cliente) return res.status(404).json({ erro: "Cliente não encontrado." });
  return res.status(200).json(cliente);
};

export const criar = (req, res) => {
  const { erros, dados } = validarCliente(req.body);
  if (erros) return responderErros(res, erros);

  const banco = lerBanco();
  const novoCliente = { id: banco.proximoId++, ...dados };
  banco.clientes.push(novoCliente);
  salvarBanco(banco);

  return res.status(201).location(`/clientes/${novoCliente.id}`).json(novoCliente);
};

// PUT: substitui o recurso inteiro (todos os campos obrigatórios)
export const atualizar = (req, res) => {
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
export const atualizarParcial = (req, res) => {
  const banco = lerBanco();
  const index = banco.clientes.findIndex((c) => c.id === req.id);
  if (index === -1) return res.status(404).json({ erro: "Cliente não encontrado." });

  const { erros, dados } = validarCliente(req.body, { parcial: true });
  if (erros) return responderErros(res, erros);

  banco.clientes[index] = { ...banco.clientes[index], ...dados, id: req.id };
  salvarBanco(banco);
  return res.status(200).json(banco.clientes[index]);
};

export const remover = (req, res) => {
  const banco = lerBanco();
  const index = banco.clientes.findIndex((c) => c.id === req.id);
  if (index === -1) return res.status(404).json({ erro: "Cliente não encontrado." });

  banco.clientes.splice(index, 1);
  salvarBanco(banco);
  return res.status(204).send();
};
