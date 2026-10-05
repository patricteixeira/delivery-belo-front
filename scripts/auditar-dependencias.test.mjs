import assert from "node:assert/strict";
import { test } from "node:test";
import { avaliarAuditoria } from "./auditar-dependencias.mjs";

const aviso = "https://github.com/advisories/GHSA-vfj7-8cjw-p6xm";
const relatorio = {
  vulnerabilities: {
    braces: { nodes: ["node_modules/braces"], via: [{ url: aviso }] },
    micromatch: { nodes: ["node_modules/micromatch"], via: ["braces"] },
  },
};
const trava = { packages: {
  "node_modules/braces": { dev: true },
  "node_modules/micromatch": { dev: true },
} };
const hoje = new Date("2026-10-05T12:00:00Z");

test("aceita apenas o aviso temporário em ferramentas de desenvolvimento", () => {
  assert.deepEqual(avaliarAuditoria(relatorio, trava, hoje), []);
});
test("não aceita o mesmo aviso em produção", () => {
  const producao = structuredClone(trava);
  producao.packages["node_modules/braces"].dev = false;
  assert.ok(avaliarAuditoria(relatorio, producao, hoje).length);
});
test("outro aviso na cadeia também bloqueia", () => {
  const outro = structuredClone(relatorio);
  outro.vulnerabilities.braces.via.push({ url: "https://github.com/advisories/GHSA-outro" });
  assert.ok(avaliarAuditoria(outro, trava, hoje).length);
});
test("exceção vence sem prorrogação silenciosa", () => {
  assert.ok(avaliarAuditoria(relatorio, trava, new Date("2026-11-05T00:00:00Z")).length);
});
test("relatório inválido ou dependência sem registro bloqueia", () => {
  assert.ok(avaliarAuditoria({}, trava, hoje).length);
  assert.ok(avaliarAuditoria(relatorio, { packages: {} }, hoje).length);
});
