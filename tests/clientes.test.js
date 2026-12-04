import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import os from "os";
import path from "path";
import fs from "fs";

process.env.DB_FILE = path.join(os.tmpdir(), `academia-test-${process.pid}.json`);
const { default: app } = await import("../src/app.js");

let server, base;
before(() => new Promise((ok) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; ok(); }); }));
after(() => { server.close(); fs.rmSync(process.env.DB_FILE, { force: true }); });

const req = (method, url, body) =>
  fetch(base + url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });

const valido = { nome: "Maria Silva", diasTreino: ["segunda", "quarta"], horario: "18:30", treinos: ["Peito", "Costas"], personalTrainer: "João" };

test("POST cria cliente (201)", async () => {
  const r = await req("POST", "/clientes", valido);
  assert.equal(r.status, 201);
  const c = await r.json();
  assert.equal(c.id, 1);
  assert.equal(c.mensalidade, 99.9); // 2 dias/semana
  assert.equal(r.headers.get("location"), "/clientes/1");
});

test("POST sem corpo -> 400 (e não 500)", async () => {
  const r = await fetch(base + "/clientes", { method: "POST" });
  assert.equal(r.status, 400);
});

test("POST JSON quebrado -> 400", async () => {
  assert.equal((await req("POST", "/clientes", "{ruim")).status, 400);
});

test("POST campos inválidos -> 400", async () => {
  for (const mudanca of [{ nome: "  " }, { diasTreino: [] },
    { diasTreino: ["foo"] }, { horario: "25:00" }, { treinos: [1] }, { personalTrainer: 5 }]) {
    const r = await req("POST", "/clientes", { ...valido, ...mudanca });
    assert.equal(r.status, 400, JSON.stringify(mudanca));
    assert.ok((await r.json()).erro);
  }
});

test("GET lista e busca por id", async () => {
  assert.equal((await (await req("GET", "/clientes")).json()).length, 1);
  assert.equal((await req("GET", "/clientes/1")).status, 200);
  assert.equal((await req("GET", "/clientes/999")).status, 404);
  assert.equal((await req("GET", "/clientes/abc")).status, 400);
  assert.equal((await req("GET", "/clientes/1.5")).status, 400);
  assert.equal((await req("GET", "/clientes/0")).status, 400);
});

test("mensalidade vem do plano, mesmo que o cliente envie outro valor", async () => {
  const r = await req("POST", "/clientes", { ...valido, mensalidade: 1 });
  assert.equal((await r.json()).mensalidade, 99.9);
  await req("DELETE", "/clientes/2");
});

test("GET /planos lista a tabela de preços", async () => {
  const planos = await (await req("GET", "/planos")).json();
  assert.equal(planos.length, 7);
  assert.deepEqual(planos[0], { diasPorSemana: 1, mensalidade: 79.9 });
});

test("GET com filtros", async () => {
  assert.equal((await (await req("GET", "/clientes?nome=mari")).json()).length, 1);
  assert.equal((await (await req("GET", "/clientes?nome=zzz")).json()).length, 0);
});

test("PUT substitui; exige todos os campos", async () => {
  const r = await req("PUT", "/clientes/1", { ...valido, nome: "Maria Souza" });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).nome, "Maria Souza");
  assert.equal((await req("PUT", "/clientes/1", { nome: "Só nome" })).status, 400);
  assert.equal((await req("PUT", "/clientes/999", valido)).status, 404);
});

test("PATCH atualiza parcialmente", async () => {
  const r = await req("PATCH", "/clientes/1", { diasTreino: ["segunda", "terça", "quarta", "quinta"] });
  assert.equal(r.status, 200);
  const c = await r.json();
  assert.equal(c.mensalidade, 139.9); // recalculada: 4 dias
  assert.equal(c.nome, "Maria Souza");
  assert.equal((await req("PATCH", "/clientes/1", {})).status, 400);
  assert.equal((await req("PATCH", "/clientes/1", { diasTreino: [] })).status, 400);
});

test("DELETE remove (204) e depois 404", async () => {
  assert.equal((await req("DELETE", "/clientes/1")).status, 204);
  assert.equal((await req("DELETE", "/clientes/1")).status, 404);
  assert.equal((await req("GET", "/clientes/1")).status, 404);
});

test("rota inexistente -> 404 JSON", async () => {
  const r = await req("GET", "/nada");
  assert.equal(r.status, 404);
  assert.ok((await r.json()).erro);
});
