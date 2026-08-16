import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

/**
 * O carrinho guarda identificadores, quantidades, adicionais e observação de item.
 * Nunca guarda dado pessoal: nome, telefone e endereço do checkout permanecem
 * exclusivamente em memória, conforme a política de segurança do frontend.
 */

const VERSAO_ATUAL = 1;

export function chaveArmazenamentoCarrinho(slugUnidade: string): string {
  return `belocafe.carrinho.${slugUnidade}`;
}

function ehAdicionalValido(valor: unknown): boolean {
  if (!valor || typeof valor !== "object") {
    return false;
  }

  const adicional = valor as Record<string, unknown>;

  return (
    typeof adicional.id === "number" &&
    typeof adicional.nome === "string" &&
    typeof adicional.acrescimo_preco === "string"
  );
}

function ehLinhaValida(valor: unknown): valor is LinhaCarrinho {
  if (!valor || typeof valor !== "object") {
    return false;
  }

  const linha = valor as Record<string, unknown>;
  const exibicao = linha.exibicao as Record<string, unknown> | undefined;

  return (
    typeof linha.linha_id === "string" &&
    typeof linha.produto_id === "number" &&
    typeof linha.quantidade === "number" &&
    linha.quantidade > 0 &&
    Array.isArray(linha.adicionais_ids) &&
    linha.adicionais_ids.every((id) => typeof id === "number") &&
    typeof linha.observacao === "string" &&
    Boolean(exibicao) &&
    typeof exibicao?.nome === "string" &&
    typeof exibicao?.preco === "string" &&
    Array.isArray(exibicao?.adicionais) &&
    (exibicao.adicionais as unknown[]).every(ehAdicionalValido)
  );
}

function obterDeposito(deposito?: Storage): Storage | undefined {
  if (deposito) {
    return deposito;
  }

  return typeof window === "undefined" ? undefined : window.localStorage;
}

export function lerCarrinhoArmazenado(
  slugUnidade: string,
  deposito?: Storage,
): LinhaCarrinho[] {
  const alvo = obterDeposito(deposito);

  if (!alvo) {
    return [];
  }

  try {
    const bruto = alvo.getItem(chaveArmazenamentoCarrinho(slugUnidade));

    if (!bruto) {
      return [];
    }

    const conteudo = JSON.parse(bruto) as { versao?: number; linhas?: unknown };

    if (conteudo.versao !== VERSAO_ATUAL || !Array.isArray(conteudo.linhas)) {
      return [];
    }

    // Formato parcialmente inválido é descartado por inteiro: meio carrinho é
    // pior do que carrinho vazio, porque a pessoa não percebe o que sumiu.
    return conteudo.linhas.every(ehLinhaValida)
      ? (conteudo.linhas as LinhaCarrinho[])
      : [];
  } catch {
    return [];
  }
}

export function gravarCarrinhoArmazenado(
  slugUnidade: string,
  linhas: LinhaCarrinho[],
  deposito?: Storage,
): void {
  const alvo = obterDeposito(deposito);

  if (!alvo) {
    return;
  }

  try {
    alvo.setItem(
      chaveArmazenamentoCarrinho(slugUnidade),
      JSON.stringify({ versao: VERSAO_ATUAL, linhas }),
    );
  } catch {
    // Armazenamento indisponível ou cheio: o carrinho segue apenas em memória.
  }
}
