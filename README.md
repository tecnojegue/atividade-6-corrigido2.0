# Academia API

API REST em **Express 5** (arquitetura monolítica, sem autenticação) para gerenciar clientes de uma academia.
Persistência em arquivo JSON (`academia.json`).

## Como rodar
```bash
npm install
npm start        # depois abra http://localhost:3000 no navegador
npm test         # testes automatizados (node:test, sem dependências extras)
```
A **interface web** é servida pelo próprio Express em `http://localhost:3000`.
Não abra o `index.html` direto da pasta nem pelo explorador de arquivos: o servidor precisa estar rodando (`npm start`).

## Estrutura
```
server.js                  # sobe o servidor
public/                    # interface web (index.html, style.css, app.js)
src/app.js                 # middlewares e rotas
src/routes/                # definição das rotas
src/controllers/           # regras de cada endpoint
src/validators/            # validação do corpo da requisição
src/middlewares/           # validação de :id, 404 e tratamento de erros
src/config/planos.js         # tabela de preços por dias de treino
src/database/db.js         # leitura/escrita do JSON
tests/                     # testes
```

## Recurso `cliente`
| Campo | Tipo | Regra |
|---|---|---|
| nome | string | obrigatório, 3–100 caracteres |
| mensalidade | number | **calculada pelo servidor** a partir da quantidade de `diasTreino` (valor enviado é ignorado) |
| diasTreino | string[] | obrigatório, dias da semana válidos, sem repetição |
| horario | string | obrigatório, formato `HH:MM` |
| treinos | string[] | obrigatório, textos não vazios |
| personalTrainer | string | opcional |

## Rotas
| Método | Rota | Descrição | Status |
|---|---|---|---|
| GET | `/planos` | Tabela de preços (dias por semana → mensalidade) | 200 |
| GET | `/clientes` | Lista (filtros: `?nome=`, `?personalTrainer=`, `?dia=`) | 200 |
| GET | `/clientes/:id` | Busca um | 200 / 400 / 404 |
| POST | `/clientes` | Cria | 201 / 400 |
| PUT | `/clientes/:id` | Substitui (todos os campos) | 200 / 400 / 404 |
| PATCH | `/clientes/:id` | Atualiza parcialmente | 200 / 400 / 404 |
| DELETE | `/clientes/:id` | Remove | 204 / 400 / 404 |

### Planos (mensalidade por dias de treino)
| Dias/semana | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Mensalidade | R$ 79,90 | R$ 99,90 | R$ 119,90 | R$ 139,90 | R$ 159,90 | R$ 169,90 | R$ 179,90 |

Para alterar os valores, edite `src/config/planos.js`.

Erros retornam JSON: `{ "erro": "mensagem", "erros": ["..."] }`.

### Exemplo
```bash
curl -X POST localhost:3000/clientes -H "Content-Type: application/json" -d '{
  "nome":"Maria Silva","diasTreino":["segunda","quarta"],
  "horario":"18:30","treinos":["Peito","Costas"],"personalTrainer":"João"}'
```
