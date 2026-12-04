import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Caminho absoluto (independe de onde o "node" foi executado).
// Pode ser trocado via variável de ambiente (usado nos testes).
const DB_FILE = process.env.DB_FILE || path.resolve(__dirname, "../../academia.json");

const BANCO_VAZIO = { proximoId: 1, clientes: [] };

const garantirArquivo = () => {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(BANCO_VAZIO, null, 2));
  }
};

export const lerBanco = () => {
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

export const salvarBanco = (dados) => {
  // escrita atômica: grava em arquivo temporário e renomeia
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2));
  fs.renameSync(tmp, DB_FILE);
};
