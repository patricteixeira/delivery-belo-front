"use client";

import { useState } from "react";

import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { montarChaveLinha, quantidadeValida } from "@/dominios/carrinho/reducer-carrinho";
import type { AdicionalExibicao } from "@/dominios/carrinho/tipos";
import type { PedidoRecente } from "./api-cliente";

const formatarData = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const listarNomes = new Intl.ListFormat("pt-BR");

export function PedidosRecentes({ pedidos, abertoAgora }: {
  pedidos: PedidoRecente[];
  abertoAgora: boolean;
}) {
  const { adicionar, linhas } = useCarrinho();
  const [aviso, definirAviso] = useState("");

  function pedirDeNovo(pedido: PedidoRecente) {
    const quantidades = new Map(linhas.map((linha) => [linha.linha_id, linha.quantidade]));
    const ignorados: string[] = [];
    let adicionou = false;

    for (const item of pedido.itens) {
      const adicionais = item.adicionais.filter(
        (adicional): adicional is AdicionalExibicao => adicional.id !== null,
      );
      if (item.produto_id === null || adicionais.length !== item.adicionais.length) {
        ignorados.push(item.nome);
        continue;
      }
      const adicionaisIds = adicionais.map((adicional) => adicional.id);
      const chave = montarChaveLinha(item.produto_id, adicionaisIds, item.observacao);
      const quantidade = (quantidades.get(chave) ?? 0) + item.quantidade;
      if (!quantidadeValida(quantidade)) {
        ignorados.push(item.nome);
        continue;
      }

      adicionar({
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        adicionais_ids: adicionaisIds,
        observacao: item.observacao,
        exibicao: { nome: item.nome, preco: item.preco, adicionais },
      });
      quantidades.set(chave, quantidade);
      adicionou = true;
    }

    const partes = [];
    if (adicionou) partes.push("Itens adicionados. Confira os preços e a disponibilidade no carrinho.");
    if (ignorados.length) {
      const nomes = listarNomes.format(ignorados);
      partes.push(`${nomes} ${ignorados.length === 1 ? "ficou" : "ficaram"} fora do carrinho.`);
    }
    definirAviso(partes.join(" "));
  }

  return (
    <section className="publico-pedidos-recentes" aria-labelledby="titulo-pedidos-recentes">
      <h2 className="publico-categoria" id="titulo-pedidos-recentes">Últimos pedidos</h2>
      <ul>
        {pedidos.map((pedido) => (
          <li key={pedido.id}>
            <div>
              <strong>{pedido.numero} · <time dateTime={pedido.criado_em}>{formatarData.format(new Date(pedido.criado_em))}</time></strong>
              <p>{pedido.itens.map((item) => `${item.quantidade}× ${item.nome}`).join(", ")}</p>
            </div>
            <button type="button" data-acao-visita="repetir" className="publico-adicionar" disabled={!abertoAgora}
              aria-label={`Pedir de novo o pedido ${pedido.numero}`}
              onClick={() => pedirDeNovo(pedido)}>
              Pedir de novo
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{aviso}</p>
    </section>
  );
}
