export const rotaNaoEncontrada = (req, res) =>
  res.status(404).json({ erro: `Rota ${req.method} ${req.originalUrl} não encontrada.` });

// eslint-disable-next-line no-unused-vars
export const tratadorDeErros = (err, req, res, next) => {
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
export const validarId = (req, res, next) => {
  if (!/^\d+$/.test(req.params.id) || Number(req.params.id) < 1) {
    return res.status(400).json({ erro: "ID inválido. Use um número inteiro positivo." });
  }
  req.id = Number(req.params.id);
  next();
};
