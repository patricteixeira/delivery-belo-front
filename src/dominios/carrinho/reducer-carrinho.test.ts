import { describe, expect, it } from "vitest";

import {
  montarChaveLinha,
  reducerCarrinho,
  subtotalDaLinhaEmCentavos,
} from "@/dominios/carrinho/reducer-carrinho";
import type { EstadoCarrinho, ItemParaAdicionar } from "@/dominios/carrinho/tipos";

const VAZIO: EstadoCarrinho = { linhas: [], unidade_restaurada: "bh" };

function itemEspresso(sobrescritas: Partial<ItemParaAdicionar> = {}): ItemParaAdicionar {
  return {
    produto_id: 10,
    quantidade: 1,
    adicionais_ids: [],
    observacao: "",
    exibicao: { nome: "Espresso", preco: "8.50", adicionais: [] },
    ...sobrescritas,
  };
}

describe("reducer do carrinho", () => {
  it("substitui uma montagem sem duplicar e conserva as outras linhas", () => {
    let estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso({ observacao: "antiga" }) });
    estado = reducerCarrinho(estado, { tipo: "adicionar", item: itemEspresso({ produto_id: 20 }) });
    const alterado = reducerCarrinho(estado, { tipo: "substituir", linha_id: "10||antiga",
      item: itemEspresso({ quantidade: 3, observacao: "nova", adicionais_ids: [31] }),
    });
    expect(alterado.linhas).toHaveLength(2);
    expect(alterado.linhas[0]).toMatchObject({ linha_id: "10|31|nova", quantidade: 3 });
    expect(alterado.linhas[1]).toEqual(estado.linhas[1]);
  });

  it("soma quantidades quando a edição coincide com outra montagem", () => {
    let estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso({ quantidade: 2 }) });
    estado = reducerCarrinho(estado, { tipo: "adicionar", item: itemEspresso({ observacao: "outra" }) });
    const alterado = reducerCarrinho(estado, { tipo: "substituir", linha_id: "10||outra", item: itemEspresso({ quantidade: 3 }) });
    expect(alterado.linhas).toHaveLength(1);
    expect(alterado.linhas[0]?.quantidade).toBe(5);
  });

  it("não recria uma linha removida durante a edição", () => {
    expect(reducerCarrinho(VAZIO, { tipo: "substituir", linha_id: "10||", item: itemEspresso() })).toEqual(VAZIO);
  });

  it.each([1.5, NaN, Infinity, 32768])("recusa quantidade inválida %s", quantidade => {
    expect(reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso({ quantidade }) })).toEqual(VAZIO);
  });
  it("adiciona uma linha nova", () => {
    const estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso() });

    expect(estado.linhas).toHaveLength(1);
    expect(estado.linhas[0]?.produto_id).toBe(10);
    expect(estado.linhas[0]?.quantidade).toBe(1);
  });

  it("soma a quantidade quando produto, adicionais e observação coincidem", () => {
    const primeiro = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso() });
    const segundo = reducerCarrinho(primeiro, {
      tipo: "adicionar",
      item: itemEspresso({ quantidade: 2 }),
    });

    expect(segundo.linhas).toHaveLength(1);
    expect(segundo.linhas[0]?.quantidade).toBe(3);
  });

  it("cria linhas distintas para o mesmo produto com adicionais diferentes", () => {
    const primeiro = reducerCarrinho(VAZIO, {
      tipo: "adicionar",
      item: itemEspresso({ adicionais_ids: [31] }),
    });
    const segundo = reducerCarrinho(primeiro, {
      tipo: "adicionar",
      item: itemEspresso({ adicionais_ids: [32] }),
    });

    expect(segundo.linhas).toHaveLength(2);
  });

  it("cria linhas distintas para observações diferentes", () => {
    const primeiro = reducerCarrinho(VAZIO, {
      tipo: "adicionar",
      item: itemEspresso({ observacao: "sem açúcar" }),
    });
    const segundo = reducerCarrinho(primeiro, {
      tipo: "adicionar",
      item: itemEspresso({ observacao: "" }),
    });

    expect(segundo.linhas).toHaveLength(2);
  });

  it("trata a ordem dos adicionais como irrelevante para a identidade", () => {
    expect(montarChaveLinha(10, [31, 32], "")).toBe(montarChaveLinha(10, [32, 31], ""));
  });

  it("altera a quantidade de uma linha", () => {
    const estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso() });
    const alterado = reducerCarrinho(estado, {
      tipo: "alterar_quantidade",
      linha_id: estado.linhas[0]?.linha_id ?? "",
      quantidade: 4,
    });

    expect(alterado.linhas[0]?.quantidade).toBe(4);
  });

  it("remove a linha quando a quantidade chega a zero", () => {
    const estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso() });
    const alterado = reducerCarrinho(estado, {
      tipo: "alterar_quantidade",
      linha_id: estado.linhas[0]?.linha_id ?? "",
      quantidade: 0,
    });

    expect(alterado.linhas).toHaveLength(0);
  });

  it("remove uma linha explicitamente", () => {
    const estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso() });
    const alterado = reducerCarrinho(estado, {
      tipo: "remover",
      linha_id: estado.linhas[0]?.linha_id ?? "",
    });

    expect(alterado.linhas).toHaveLength(0);
  });

  it("preserva a unidade restaurada nas demais acoes", () => {
    const estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso() });

    expect(estado.unidade_restaurada).toBe("bh");
    expect(reducerCarrinho(estado, { tipo: "limpar" }).unidade_restaurada).toBe("bh");
  });

  it("restaura e limpa", () => {
    const estado = reducerCarrinho(VAZIO, { tipo: "adicionar", item: itemEspresso() });

    expect(reducerCarrinho(estado, { tipo: "limpar" }).linhas).toHaveLength(0);

    const restaurado = reducerCarrinho(
      { linhas: [], unidade_restaurada: null },
      { tipo: "restaurar", slug_unidade: "bh", linhas: estado.linhas },
    );

    expect(restaurado.linhas).toHaveLength(1);
    expect(restaurado.unidade_restaurada).toBe("bh");
  });

  it("calcula o subtotal da linha somando acréscimos em centavos", () => {
    const estado = reducerCarrinho(VAZIO, {
      tipo: "adicionar",
      item: itemEspresso({
        quantidade: 3,
        adicionais_ids: [31],
        exibicao: {
          nome: "Espresso",
          preco: "8.50",
          adicionais: [{ id: 31, nome: "Dose extra", acrescimo_preco: "0.10" }],
        },
      }),
    });
    const linha = estado.linhas[0];

    expect(linha).toBeDefined();
    expect(subtotalDaLinhaEmCentavos(linha!)).toBe(2580);
  });
});
