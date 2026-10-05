import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const avisoTemporario = "https://github.com/advisories/GHSA-vfj7-8cjw-p6xm";
const venceEm = new Date("2026-11-05T00:00:00Z");
const cadeiaDoLint = new Set([
  "eslint-config-next", "@next/eslint-plugin-next", "fast-glob", "micromatch", "braces",
]);

export function avaliarAuditoria(relatorio, trava, hoje = new Date()) {
  if (!relatorio.vulnerabilities || relatorio.error || !trava.packages) {
    return ["Relatório de auditoria inválido."];
  }
  function excecaoPermitida(nome, visitados = new Set()) {
    const falha = relatorio.vulnerabilities[nome];
    if (!falha || visitados.has(nome) || !cadeiaDoLint.has(nome) || hoje >= venceEm) return false;
    if (!falha.nodes?.length || !falha.nodes.every(caminho => trava.packages[caminho]?.dev === true)) return false;
    const proximos = new Set([...visitados, nome]);
    return falha.via?.length > 0 && falha.via.every(causa => typeof causa === "string"
      ? excecaoPermitida(causa, proximos) : causa.url === avisoTemporario);
  }
  return Object.keys(relatorio.vulnerabilities).filter(nome => !excecaoPermitida(nome));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  if (!process.env.npm_execpath) throw new Error("Execute com npm run auditar:dependencias.");
  const resultado = spawnSync(process.execPath, [process.env.npm_execpath, "audit", "--json"], {
    encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
  });
  if (resultado.error || ![0, 1].includes(resultado.status)) throw new Error("Não foi possível consultar a auditoria npm.");
  const relatorio = JSON.parse(resultado.stdout);
  const bloqueios = avaliarAuditoria(relatorio, JSON.parse(readFileSync("package-lock.json", "utf8")));
  if (bloqueios.length) {
    console.error("Auditoria bloqueada:", bloqueios.join(", "));
    process.exitCode = 1;
  } else {
    console.log("Auditoria completa: nenhum alerta fora da exceção documentada.");
    if (Object.keys(relatorio.vulnerabilities).length) console.log(`Exceção apenas de desenvolvimento: ${avisoTemporario}, até 05/11/2026.`);
  }
}
