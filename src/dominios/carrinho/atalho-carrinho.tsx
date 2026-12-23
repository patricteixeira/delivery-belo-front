"use client";

import Link from "next/link";

import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { formatarReais } from "@/dominios/dinheiro/dinheiro";

/**
 * Some por completo com o carrinho vazio: um atalho permanente e inerte seria ruído
 * numa tela que é, antes de tudo, leitura de cardápio.
 */
export function AtalhoCarrinho() {
  const { slugUnidade, quantidadeTotal, subtotalEmCentavos } = useCarrinho();

  if (quantidadeTotal === 0) {
    return null;
  }

  return (
    <Link data-acao-visita="abrir_sacola" className="publico-atalho-carrinho" href={`/${slugUnidade}/carrinho`}>
      Ver o pedido · {quantidadeTotal} {quantidadeTotal === 1 ? "item" : "itens"} ·{" "}
      {formatarReais(subtotalEmCentavos)}
      <span className="publico-seta" aria-hidden="true">→</span>
    </Link>
  );
}
