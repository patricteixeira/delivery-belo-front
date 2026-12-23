"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import type {
  CardapioPublico,
  ProdutoDetalhePublico,
} from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { SugestoesCarrinho } from "@/dominios/carrinho/sugestoes-carrinho";
import { EdicaoItem } from "@/dominios/carrinho/edicao-item";
import { QUANTIDADE_MAXIMA, subtotalDaLinhaEmCentavos } from "@/dominios/carrinho/reducer-carrinho";
import {
  conferirLinhas,
  type Divergencia,
} from "@/dominios/carrinho/revalidacao-carrinho";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

const AVISOS: Record<Divergencia, string> = {
  produto_indisponivel: "Este item não está mais disponível nesta casa.",
  adicional_indisponivel: "Um adicional deste item não está mais disponível.",
  preco_alterado: "O preço mudou desde que você adicionou este item.",
  selecao_invalida: "As opções deste item mudaram. Edite para conferir sua escolha.",
};

interface PropriedadesPainelCarrinho {
  cardapio: CardapioPublico;
  abertoAgora: boolean;
  pagbankReal?: boolean;
}

export function PainelCarrinho({ cardapio, abertoAgora, pagbankReal = false }: PropriedadesPainelCarrinho) {
  const { slugUnidade, linhas, alterarQuantidade, remover } = useCarrinho();
  const ambiente = process.env.NEXT_PUBLIC_AMBIENTE;
  const checkoutDisponivel = slugUnidade === "bh" && (
    ambiente === "homologacao" || (ambiente === "producao" && pagbankReal)
  );
  const [linhaEmEdicao, definirLinhaEmEdicao] = useState<string | null>(null);
  const [mensagem, definirMensagem] = useState("");
  const botaoEdicao = useRef<HTMLButtonElement | null>(null);
  const aviso = useRef<HTMLParagraphElement>(null);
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

  function conferirProduto(produto: ProdutoDetalhePublico) {
    definirConferencias((anteriores) => ({
      origem: cardapio,
      produtos: { ...(anteriores.origem === cardapio ? anteriores.produtos : {}), [produto.id]: produto },
    }));
  }

  if (conferidas.length === 0) {
    return (
      <div className="publico-vazio">
        <p>Seu carrinho está vazio.</p>
        <Link data-acao-visita="voltar" href={`/${slugUnidade}`}>Voltar ao cardápio</Link>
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
      <p role="status" ref={aviso} tabIndex={-1}>{mensagem}</p>
      <ul className="publico-linhas">
        {conferidas.map(({ linha, divergencias, precoAtual }) => (
          <li key={linha.linha_id} className="publico-linha" data-produto-visita={linha.produto_id}>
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
                data-acao-visita="diminuir" aria-label={`Diminuir quantidade de ${linha.exibicao.nome}`}
                disabled={linhaEmEdicao !== null}
                onClick={() => alterarQuantidade(linha.linha_id, linha.quantidade - 1)}
                type="button"
              >
                −
              </button>
              <span aria-live="polite">{linha.quantidade}</span>
              <button
                data-acao-visita="aumentar" aria-label={`Aumentar quantidade de ${linha.exibicao.nome}`}
                disabled={linhaEmEdicao !== null || linha.quantidade >= QUANTIDADE_MAXIMA}
                onClick={() => alterarQuantidade(linha.linha_id, linha.quantidade + 1)}
                type="button"
              >
                +
              </button>
              <button
                data-acao-visita="remover" aria-label={`Remover ${linha.exibicao.nome}`}
                disabled={linhaEmEdicao !== null}
                onClick={() => remover(linha.linha_id)}
                type="button"
              >
                Remover
              </button>
              {slugUnidade === "bh" ? <button type="button" data-acao-visita="editar" aria-label={`Editar ${linha.exibicao.nome}`}
                disabled={linhaEmEdicao !== null || !abertoAgora}
                onClick={(evento) => {
                  botaoEdicao.current = evento.currentTarget;
                  definirMensagem(""); definirLinhaEmEdicao(linha.linha_id);
                }}>Editar</button> : null}
            </div>

            <p className="publico-linha-valor">
              {formatarReais(subtotalDaLinhaEmCentavos(linha))}
            </p>
            {linhaEmEdicao === linha.linha_id ? <EdicaoItem linha={linha}
              aoCancelar={() => {
                definirLinhaEmEdicao(null);
                // O botão volta a ficar habilitado após o React aplicar a atualização.
                requestAnimationFrame(() => botaoEdicao.current?.focus({ preventScroll: true }));
              }}
              aoSalvar={(produto) => {
                conferirProduto(produto);
                definirLinhaEmEdicao(null);
                definirMensagem("Item atualizado no carrinho.");
                aviso.current?.focus({ preventScroll: true });
              }} /> : null}
          </li>
        ))}
      </ul>

      {abertoAgora && slugUnidade === "bh" && linhaEmEdicao === null ? (
        <SugestoesCarrinho
          key={slugUnidade}
          cardapio={cardapioConferido}
          aoConferirProduto={conferirProduto}
        />
      ) : null}

      <p className="publico-subtotal" data-testid="subtotal">
        <span>Subtotal</span>
        <strong>{formatarReais(subtotal)}</strong>
      </p>

      {checkoutDisponivel ? (
        abertoAgora && linhaEmEdicao === null && conferidas.every((linha) => linha.divergencias.length === 0) ? (
          <Link className="publico-entrar" data-acao-visita="finalizar" href="/bh/finalizar">Finalizar pedido</Link>
        ) : <p className="publico-nota">Confira os itens e o funcionamento da casa para finalizar.</p>
      ) : <p className="publico-nota">
        Retirada ou entrega, frete e prazo são definidos na finalização, que ainda não
        está disponível.
      </p>}
    </div>
  );
}
