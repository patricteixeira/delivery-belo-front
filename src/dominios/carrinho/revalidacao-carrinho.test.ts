import { describe, expect, it } from "vitest";

import type { CardapioPublico, GrupoAdicionalPublico } from "@/dominios/cardapio-publico/tipos";
import { conferirLinhas } from "@/dominios/carrinho/revalidacao-carrinho";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

const CARDAPIO: CardapioPublico = {
  unidade: { nome: "Belô Café Savassi", slug: "bh" },
  categorias: [
    {
      id: 1,
      nome: "Cafés",
      ordem: 1,
      produtos: [
        {
          id: 10,
          nome: "Espresso",
          descricao: "Café espresso.",
          preco: "8.50",
          chave_foto: "",
          ordem: 1,
        },
      ],
    },
  ],
};

function linha(sobrescritas: Partial<LinhaCarrinho> = {}): LinhaCarrinho {
  return {
    linha_id: "10||",
    produto_id: 10,
    quantidade: 1,
    adicionais_ids: [],
    observacao: "",
    exibicao: { nome: "Espresso", preco: "8.50", adicionais: [] },
    ...sobrescritas,
  };
}

describe("revalidação do carrinho", () => {
  const grupos: GrupoAdicionalPublico[] = [{
    id: 1, nome: "Dose", minimo_selecoes: 1, maximo_selecoes: 1,
    adicionais: [{ id: 31, nome: "Extra", acrescimo_preco: "5.00" }],
  }];
  function comOpcoes(opcoes = grupos): CardapioPublico {
    return { ...CARDAPIO, categorias: CARDAPIO.categorias.map(categoria => ({
      ...categoria, produtos: categoria.produtos.map(produto => ({ ...produto, grupos_adicionais: opcoes })),
    })) };
  }

  it("detecta mudança no preço do adicional e informa a montagem inteira", () => {
    const selecionada = linha({ adicionais_ids: [31], exibicao: {
      nome: "Espresso", preco: "8.50", adicionais: [{ id: 31, nome: "Extra", acrescimo_preco: "4.00" }],
    } });
    const [resultado] = conferirLinhas([selecionada], comOpcoes());
    expect(resultado?.divergencias).toContain("preco_alterado");
    expect(resultado?.precoAtual).toBe("13.50");
    expect(selecionada.exibicao.adicionais[0]?.acrescimo_preco).toBe("4.00");
  });

  it("detecta adicional removido mesmo quando o produto continua disponível", () => {
    const [resultado] = conferirLinhas([linha({ adicionais_ids: [99] })], comOpcoes());
    expect(resultado?.divergencias).toContain("adicional_indisponivel");
  });

  it("detecta exigência de opção obrigatória criada depois da inclusão", () => {
    const [resultado] = conferirLinhas([linha()], comOpcoes());
    expect(resultado?.divergencias).toContain("selecao_invalida");
  });

  it("detecta seleção acima do máximo atual", () => {
    const [resultado] = conferirLinhas([linha({ adicionais_ids: [31, 32] })], comOpcoes([
      { ...grupos[0]!, adicionais: [...grupos[0]!.adicionais, { id: 32, nome: "Leite", acrescimo_preco: "0.00" }] },
    ]));
    expect(resultado?.divergencias).toContain("selecao_invalida");
  });
  it("não aponta divergência quando a linha continua íntegra", () => {
    const [conferida] = conferirLinhas([linha()], CARDAPIO);

    expect(conferida?.divergencias).toEqual([]);
    expect(conferida?.precoAtual).toBe("8.50");
  });

  it("aponta produto que saiu do cardápio público", () => {
    const [conferida] = conferirLinhas([linha({ produto_id: 99 })], CARDAPIO);

    expect(conferida?.divergencias).toContain("produto_indisponivel");
  });

  it("aponta preço alterado e informa o valor atual", () => {
    const [conferida] = conferirLinhas(
      [linha({ exibicao: { nome: "Espresso", preco: "7.00", adicionais: [] } })],
      CARDAPIO,
    );

    expect(conferida?.divergencias).toContain("preco_alterado");
    expect(conferida?.precoAtual).toBe("8.50");
  });

  it("aponta adicional indisponível quando o produto sumiu", () => {
    const [conferida] = conferirLinhas(
      [
        linha({
          produto_id: 99,
          adicionais_ids: [31],
          exibicao: {
            nome: "Espresso",
            preco: "8.50",
            adicionais: [{ id: 31, nome: "Dose extra", acrescimo_preco: "4.00" }],
          },
        }),
      ],
      CARDAPIO,
    );

    expect(conferida?.divergencias).toContain("adicional_indisponivel");
  });

  it("confere todas as linhas recebidas", () => {
    expect(conferirLinhas([linha(), linha({ produto_id: 99 })], CARDAPIO)).toHaveLength(
      2,
    );
  });

  it("devolve lista vazia para carrinho vazio", () => {
    expect(conferirLinhas([], CARDAPIO)).toEqual([]);
  });
});
