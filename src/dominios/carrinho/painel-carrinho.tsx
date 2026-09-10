"use client";

import Link from "next/link";
import { useState } from "react";

import type {
  CardapioPublico,
  ProdutoDetalhePublico,
} from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { SugestoesCarrinho } from "@/dominios/carrinho/sugestoes-carrinho";
import { subtotalDaLinhaEmCentavos } from "@/dominios/carrinho/reducer-carrinho";
import {
  conferirLinhas,
  type Divergencia,
} from "@/dominios/carrinho/revalidacao-carrinho";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

const AVISOS: Record<Divergencia, string> = {
  produto_indisponivel: "Este item não está mais disponível nesta casa.",
  adicional_indisponivel: "Um adicional deste item não está mais disponível.",
  preco_alterado: "O preço mudou desde que você adicionou este item.",
};

interface PropriedadesPainelCarrinho {
  cardapio: CardapioPublico;
  abertoAgora: boolean;
}

export function PainelCarrinho({ cardapio, abertoAgora }: PropriedadesPainelCarrinho) {
  const { slugUnidade, linhas, alterarQuantidade, remover } = useCarrinho();
  const [conferencias, definirConferencias] = useState<{
    origem: CardapioPublico;
    produtos: Record<number, ProdutoDetalhePublico>;
  }>({ origem: cardapio, produtos: {} });
  const consultados = conferencias.origem === cardapio ? conferencias.produtos : {};
  const cardapioConferido: CardapioPublico = {
    ...cardapio,
    categorias: cardapio.categorias.map((categoria) => ({
      ...categoria,
      produtos: categoria.produtos.map((produto) => ({ ...produto, ...consultados[produto.id] })),
    })),
  };
  const conferidas = conferirLinhas(linhas, cardapioConferido);

  if (conferidas.length === 0) {
    return (
      <div className="publico-vazio">
        <p>Seu carrinho está vazio.</p>
        <Link href={`/${slugUnidade}`}>Voltar ao cardápio</Link>
      </div>
    );
  }

  // Linha com divergência não entra no subtotal: somá-la como se estivesse íntegra
  // mostraria um valor que o servidor não confirmaria.
  const subtotal = conferidas
    .filter((conferida) => conferida.divergencias.length === 0)
    .reduce((soma, conferida) => soma + subtotalDaLinhaEmCentavos(conferida.linha), 0);

  return (
    <div className="publico-carrinho">
      <ul className="publico-linhas">
        {conferidas.map(({ linha, divergencias, precoAtual }) => (
          <li key={linha.linha_id} className="publico-linha">
            <div>
              <h2>{linha.exibicao.nome}</h2>

              {linha.exibicao.adicionais.length > 0 ? (
                <p className="publico-linha-adicionais">
                  {linha.exibicao.adicionais
                    .map((adicional) => adicional.nome)
                    .join(", ")}
                </p>
              ) : null}

              {linha.observacao ? (
                <p className="publico-linha-observacao">{linha.observacao}</p>
              ) : null}

              {divergencias.map((divergencia) => (
                <p key={divergencia} className="publico-divergencia" role="status">
                  {AVISOS[divergencia]}
                  {divergencia === "preco_alterado"
                    ? ` Agora custa ${formatarReais(paraCentavos(precoAtual))}.`
                    : ""}
                </p>
              ))}
            </div>

            <div className="publico-linha-controles">
              <button
                aria-label={`Diminuir quantidade de ${linha.exibicao.nome}`}
                onClick={() => alterarQuantidade(linha.linha_id, linha.quantidade - 1)}
                type="button"
              >
                −
              </button>
              <span aria-live="polite">{linha.quantidade}</span>
              <button
                aria-label={`Aumentar quantidade de ${linha.exibicao.nome}`}
                onClick={() => alterarQuantidade(linha.linha_id, linha.quantidade + 1)}
                type="button"
              >
                +
              </button>
              <button
                aria-label={`Remover ${linha.exibicao.nome}`}
                onClick={() => remover(linha.linha_id)}
                type="button"
              >
                Remover
              </button>
            </div>

            <p className="publico-linha-valor">
              {formatarReais(subtotalDaLinhaEmCentavos(linha))}
            </p>
          </li>
        ))}
      </ul>

      {abertoAgora && slugUnidade === "bh" ? (
        <SugestoesCarrinho
          key={slugUnidade}
          cardapio={cardapioConferido}
          aoConferirProduto={(produto) => definirConferencias((anteriores) => ({
            origem: cardapio,
            produtos: {
              ...(anteriores.origem === cardapio ? anteriores.produtos : {}),
              [produto.id]: produto,
            },
          }))}
        />
      ) : null}

      <p className="publico-subtotal" data-testid="subtotal">
        <span>Subtotal</span>
        <strong>{formatarReais(subtotal)}</strong>
      </p>

      <p className="publico-nota">
        Retirada ou entrega, frete e prazo são definidos na finalização, que ainda não
        está disponível.
      </p>
    </div>
  );
}
