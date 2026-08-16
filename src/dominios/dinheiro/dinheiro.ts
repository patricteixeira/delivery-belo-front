// Dinheiro atravessa a fronteira HTTP como string decimal de duas casas.
// Toda aritmética acontece em inteiros de centavos: somar preço com ponto
// flutuante é bug, não atalho.

const PADRAO_DECIMAL = /^-?\d+(\.\d{1,2})?$/;

const formatadorReais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function paraCentavos(valorDecimal: string): number {
  const valor = valorDecimal.trim();

  if (!PADRAO_DECIMAL.test(valor)) {
    throw new Error(`Valor monetário inválido: "${valorDecimal}".`);
  }

  const negativo = valor.startsWith("-");
  const [inteiro = "0", fracao = ""] = valor.replace("-", "").split(".");
  const centavos = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));

  return negativo ? -centavos : centavos;
}

export function deCentavos(centavos: number): string {
  const negativo = centavos < 0;
  const absoluto = Math.abs(Math.trunc(centavos));
  const inteiro = Math.trunc(absoluto / 100);
  const fracao = String(absoluto % 100).padStart(2, "0");

  return `${negativo ? "-" : ""}${inteiro}.${fracao}`;
}

// A divisão por 100 acontece só aqui, na borda de apresentação, depois de toda
// a aritmética já ter sido feita em inteiros.
export function formatarReais(centavos: number): string {
  return formatadorReais.format(centavos / 100);
}
