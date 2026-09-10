"use client";

import { useId, useMemo, useState } from "react";

import { pendenciasDaSelecao } from "@/dominios/cardapio-publico/regras-selecao";
import { SelecaoAdicionais } from "@/dominios/cardapio-publico/selecao-adicionais";
import type { ProdutoDetalhePublico } from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

interface PropriedadesMontagemProduto {
  produto: ProdutoDetalhePublico;
  abertoAgora: boolean;
}

export function MontagemProduto({
  produto,
  abertoAgora,
}: PropriedadesMontagemProduto) {
  const { adicionar } = useCarrinho();
  const [selecionados, definirSelecionados] = useState<number[]>([]);
  const [quantidade, definirQuantidade] = useState(1);
  const [observacao, definirObservacao] = useState("");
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

  // Casa fechada bloqueia sozinha: não adianta listar o que falta escolher se nada
  // pode ser adicionado agora.
  const impedimentos = abertoAgora
    ? pendencias
    : ["Esta casa está fechada agora e não aceita novos itens."];

  const totalEmCentavos =
    (paraCentavos(produto.preco) +
      adicionaisEscolhidos.reduce(
        (soma, adicional) => soma + paraCentavos(adicional.acrescimo_preco),
        0,
      )) *
    Math.max(quantidade, 1);

  function alternar(adicionalId: number) {
    definirSelecionados((atuais) =>
      atuais.includes(adicionalId)
        ? atuais.filter((id) => id !== adicionalId)
        : [...atuais, adicionalId],
    );
  }

  function confirmar() {
    if (produto.venda_avulsa === false || impedimentos.length > 0) return;
    adicionar({
      produto_id: produto.id,
      quantidade: Math.max(quantidade, 1),
      adicionais_ids: selecionados,
      observacao,
      exibicao: {
        nome: produto.nome,
        preco: produto.preco,
        adicionais: adicionaisEscolhidos.map((adicional) => ({
          id: adicional.id,
          nome: adicional.nome,
          acrescimo_preco: adicional.acrescimo_preco,
        })),
      },
    });

    definirSelecionados([]);
    definirQuantidade(1);
    definirObservacao("");
  }

  if (produto.venda_avulsa === false) {
    return <p className="publico-nota">{produto.informacoes?.observacao_venda || "Sem opção disponível"}</p>;
  }

  return (
    <div className="publico-montagem">
      {produto.grupos_adicionais.length > 0 ? (
        <SelecaoAdicionais
          grupos={produto.grupos_adicionais}
          selecionados={selecionados}
          aoAlternar={alternar}
        />
      ) : null}

      <div className="publico-montagem-campos">
        <label htmlFor={identificadorQuantidade}>Quantidade</label>
        <input
          id={identificadorQuantidade}
          min={1}
          onChange={(evento) => definirQuantidade(Number(evento.target.value))}
          type="number"
          value={quantidade}
        />

        <label htmlFor={identificadorObservacao}>Observação</label>
        <textarea
          id={identificadorObservacao}
          onChange={(evento) => definirObservacao(evento.target.value)}
          placeholder="Sem açúcar, ponto da carne, alergias…"
          value={observacao}
        />
      </div>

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
        className="publico-adicionar"
        disabled={impedimentos.length > 0}
        onClick={confirmar}
        type="button"
      >
        Adicionar ao pedido · {totalEmCentavos === 0 && pendencias.length > 0 ? "Escolha as opções" : formatarReais(totalEmCentavos)}
      </button>
    </div>
  );
}
