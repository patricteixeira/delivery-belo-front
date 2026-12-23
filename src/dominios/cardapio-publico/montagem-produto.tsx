"use client";

import { useId, useMemo, useState } from "react";

import { pendenciasDaSelecao } from "@/dominios/cardapio-publico/regras-selecao";
import { precoComDescontoPercentual, precoDosItensAvulsos } from "@/dominios/cardapio-publico/preco-combo";
import { SelecaoAdicionais } from "@/dominios/cardapio-publico/selecao-adicionais";
import type { ProdutoDetalhePublico } from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { quantidadeValida, QUANTIDADE_MAXIMA } from "@/dominios/carrinho/reducer-carrinho";
import type { ItemParaAdicionar } from "@/dominios/carrinho/tipos";
import { deCentavos, formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

interface PropriedadesMontagemProduto {
  produto: ProdutoDetalhePublico;
  abertoAgora: boolean;
  itemInicial?: ItemParaAdicionar;
  aoConfirmar?: (item: ItemParaAdicionar) => void;
  rotuloConfirmacao?: string;
  conferindo?: boolean;
}

export function MontagemProduto({
  produto,
  abertoAgora,
  itemInicial,
  aoConfirmar,
  rotuloConfirmacao = "Adicionar ao pedido",
  conferindo = false,
}: PropriedadesMontagemProduto) {
  const { adicionar, restaurado } = useCarrinho();
  const [selecionados, definirSelecionados] = useState<number[]>(() =>
    (itemInicial?.adicionais_ids ?? []).filter((id) =>
      produto.grupos_adicionais.some((grupo) => grupo.adicionais.some((adicional) => adicional.id === id)),
    ),
  );
  const [quantidade, definirQuantidade] = useState(itemInicial?.quantidade ?? 1);
  const [observacao, definirObservacao] = useState(itemInicial?.observacao ?? "");
  const identificadorQuantidade = useId();
  const identificadorObservacao = useId();

  const adicionaisEscolhidos = useMemo(
    () =>
      produto.grupos_adicionais
        .flatMap((grupo) => grupo.adicionais)
        .filter((adicional) => selecionados.includes(adicional.id)),
    [produto.grupos_adicionais, selecionados],
  );

  const pendencias = pendenciasDaSelecao(produto.grupos_adicionais, selecionados);
  const percentual = produto.percentual_desconto_combo;
  if (percentual && !adicionaisEscolhidos.some((opcao) => opcao.preco_avulso !== undefined)) {
    pendencias.push("Escolha ao menos um produto para o combo.");
  }
  if (!quantidadeValida(quantidade)) pendencias.push(`Informe uma quantidade inteira entre 1 e ${QUANTIDADE_MAXIMA}.`);
  if (observacao.length > 2000) pendencias.push("A observação deve ter no máximo 2000 caracteres.");

  // Casa fechada bloqueia sozinha: não adianta listar o que falta escolher se nada
  // pode ser adicionado agora.
  const impedimentos = abertoAgora
    ? pendencias
    : ["Esta casa está fechada agora e não aceita novos itens."];

  const avulso = precoDosItensAvulsos(adicionaisEscolhidos);
  const precoBase = percentual ? precoComDescontoPercentual(avulso, percentual) : paraCentavos(produto.preco);
  const totalEmCentavos =
    (precoBase +
      adicionaisEscolhidos.reduce(
        (soma, adicional) => soma + paraCentavos(adicional.acrescimo_preco),
        0,
      )) *
    (quantidadeValida(quantidade) ? quantidade : 1);

  function alternar(adicionalId: number) {
    definirSelecionados((atuais) =>
      atuais.includes(adicionalId)
        ? atuais.filter((id) => id !== adicionalId)
        : [...atuais, adicionalId],
    );
  }

  function confirmar() {
    if (!restaurado || conferindo || produto.venda_avulsa === false || impedimentos.length > 0) return;
    (aoConfirmar ?? adicionar)({
      produto_id: produto.id,
      quantidade,
      adicionais_ids: selecionados,
      observacao,
      exibicao: {
        nome: produto.nome,
        preco: percentual ? deCentavos(precoBase) : produto.preco,
        adicionais: adicionaisEscolhidos.map((adicional) => ({
          id: adicional.id,
          nome: adicional.nome,
          acrescimo_preco: adicional.acrescimo_preco,
        })),
      },
    });

    if (aoConfirmar) return;
    definirSelecionados([]);
    definirQuantidade(1);
    definirObservacao("");
  }

  if (produto.venda_avulsa === false) {
    return <p className="publico-nota">{produto.informacoes?.observacao_venda || "Sem opção disponível"}</p>;
  }

  return (
    <fieldset className="publico-montagem" disabled={conferindo}>
      {percentual ? <p className="publico-nota">{percentual}% de desconto sobre o preço avulso dos itens escolhidos.</p> : null}
      {produto.grupos_adicionais.length || produto.grupos_com_preco_pendente?.length ? (
        <SelecaoAdicionais
          grupos={produto.grupos_adicionais}
          gruposComPrecoPendente={produto.grupos_com_preco_pendente}
          selecionados={selecionados}
          aoAlternar={alternar}
          mostrarPrecosAvulsos={Boolean(percentual)}
        />
      ) : null}

      <div className="publico-montagem-campos">
        <div className="publico-campo-quantidade">
          <label htmlFor={identificadorQuantidade}>Quantidade</label>
          <input
            data-acao-visita="quantidade" id={identificadorQuantidade}
            min={1}
            max={QUANTIDADE_MAXIMA}
            step={1}
            onChange={(evento) => definirQuantidade(Number(evento.target.value))}
            type="number"
            value={quantidade}
          />
        </div>

        <div className="publico-campo-observacao">
          <label htmlFor={identificadorObservacao}>Observação</label>
          <textarea
            id={identificadorObservacao}
            maxLength={2000}
            onChange={(evento) => definirObservacao(evento.target.value)}
            placeholder="Sem açúcar, ponto da carne, alergias…"
            value={observacao}
          />
        </div>
      </div>

      {percentual && avulso > 0 ? (
        <p className="publico-nota">Itens avulsos {formatarReais(avulso)} · No combo {formatarReais(precoBase)}</p>
      ) : null}

      {/* `role="status"` fica no invólucro: aplicado ao <ul>, ele substituiria o
          papel implícito de lista e deixaria os <li> sem contêiner para leitores
          de tela. */}
      <div role="status">
        {impedimentos.length > 0 ? (
          <ul className="publico-pendencias">
            {impedimentos.map((impedimento) => (
              <li key={impedimento}>{impedimento}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <button
        data-acao-visita={aoConfirmar ? "salvar" : "incluir"}
        className="publico-adicionar"
        disabled={!restaurado || impedimentos.length > 0}
        onClick={confirmar}
        type="button"
      >
        {conferindo ? "Conferindo…" : rotuloConfirmacao} · {totalEmCentavos === 0 && pendencias.length > 0 ? "Escolha as opções" : formatarReais(totalEmCentavos)}
      </button>
    </fieldset>
  );
}
