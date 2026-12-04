// Tabela de preços: mensalidade conforme a quantidade de dias de treino por semana.
// >>> Para mudar os valores, edite apenas este arquivo. <<<
export const PLANOS = {
  1: 79.9,
  2: 99.9,
  3: 119.9,
  4: 139.9,
  5: 159.9,
  6: 169.9,
  7: 179.9,
};

export const precoPorDias = (qtdDias) => PLANOS[qtdDias];
