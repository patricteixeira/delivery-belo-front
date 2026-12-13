import { fireEvent, render, screen } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MontagemProduto } from "@/dominios/cardapio-publico/montagem-produto";
import type { ProdutoDetalhePublico } from "@/dominios/cardapio-publico/tipos";
import { ProvedorCarrinho, useCarrinho } from "@/dominios/carrinho/provedor-carrinho";

const BOWL: ProdutoDetalhePublico = {
  id: 20,
  nome: "Bowl",
  descricao: "Bowl montado pelo cliente.",
  preco: "24.00",
  chave_foto: "",
  categoria: { id: 2, nome: "Brunch" },
  grupos_adicionais: [
    {
      id: 5,
      nome: "Escolha uma proteína",
      minimo_selecoes: 1,
      maximo_selecoes: 1,
      adicionais: [
        { id: 31, nome: "Frango", acrescimo_preco: "8.00" },
        { id: 32, nome: "Tofu", acrescimo_preco: "7.00" },
      ],
    },
  ],
};

const ESPRESSO: ProdutoDetalhePublico = {
  id: 10,
  nome: "Espresso",
  descricao: "Café espresso.",
  preco: "8.50",
  chave_foto: "",
  categoria: { id: 1, nome: "Cafés" },
  grupos_adicionais: [],
};

function Resumo() {
  const { quantidadeTotal, subtotalEmCentavos } = useCarrinho();

  return <p>{`itens: ${quantidadeTotal} subtotal: ${subtotalEmCentavos}`}</p>;
}

function renderizar(produto: ProdutoDetalhePublico) {
  return render(
    <ProvedorCarrinho slugUnidade="bh">
      <MontagemProduto produto={produto} abertoAgora />
      <Resumo />
    </ProvedorCarrinho>,
  );
}

describe("montagem do produto com a casa fechada", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("impede adicionar e explica a razão em texto", () => {
    render(
      <ProvedorCarrinho slugUnidade="bh">
        <MontagemProduto produto={ESPRESSO} abertoAgora={false} />
        <Resumo />
      </ProvedorCarrinho>,
    );

    expect(screen.getByRole("button", { name: /adicionar/i })).toBeDisabled();
    expect(screen.getByText(/fechada agora e não aceita novos itens/i)).toBeInTheDocument();
  });

  it("mantém o bloqueio mesmo com os grupos obrigatórios satisfeitos", async () => {
    render(
      <ProvedorCarrinho slugUnidade="bh">
        <MontagemProduto produto={BOWL} abertoAgora={false} />
        <Resumo />
      </ProvedorCarrinho>,
    );

    await usuario.click(screen.getByRole("checkbox", { name: /Frango/ }));

    expect(screen.getByRole("button", { name: /adicionar/i })).toBeDisabled();
  });
});

describe("montagem do produto", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("bloqueia a primeira inclusão até restaurar o carrinho do navegador", () => {
    const pagina = new DOMParser().parseFromString(renderToStaticMarkup(
      <ProvedorCarrinho slugUnidade="bh">
        <MontagemProduto produto={ESPRESSO} abertoAgora />
      </ProvedorCarrinho>,
    ), "text/html");
    const adicionar = pagina.querySelector<HTMLButtonElement>(".publico-adicionar");
    expect(adicionar?.disabled).toBe(true);

    renderizar(ESPRESSO);
    expect(screen.getByRole("button", { name: /adicionar ao pedido/i })).toBeEnabled();
  });

  it("mostra adicionais sem preço como opções bloqueadas e mantém a compra do item", async () => {
    renderizar({
      ...BOWL,
      nome: "Açaí Belô",
      preco: "34.00",
      grupos_adicionais: [],
      grupos_com_preco_pendente: [
        { id: 7, nome: "Adicionais do açaí", adicionais: [{ id: 80, nome: "Paçoca" }] },
      ],
    });

    const opcao = screen.getByRole("checkbox", { name: /Paçoca/ });
    expect(opcao).toBeDisabled();
    expect(screen.getByText("Preço a definir")).toBeVisible();
    await usuario.click(opcao);
    expect(opcao).not.toBeChecked();
    await usuario.click(screen.getByRole("button", { name: /Adicionar.*34,00/ }));
    expect(screen.getByText("itens: 1 subtotal: 3400")).toBeVisible();
  });

  it("exibe a foto de cada produto do combo nas opções que o cliente pode escolher", async () => {
    const chaveUai = `envios/bh/${"a".repeat(32)}.webp`;
    const chaveCoadinho = `envios/bh/${"b".repeat(32)}.webp`;
    renderizar({
      ...BOWL, nome: "Uai só + Coadinho", eh_combo: true,
      grupos_adicionais: [{
        id: 5, nome: "Itens do combo", minimo_selecoes: 2, maximo_selecoes: 2,
        adicionais: [
          { id: 31, nome: "Uai só", acrescimo_preco: "0.00", chave_foto: chaveUai },
          { id: 32, nome: "Coadinho", acrescimo_preco: "0.00", chave_foto: chaveCoadinho },
        ],
      }],
    });

    expect(screen.getByAltText("Uai só")).toHaveAttribute("src", `http://127.0.0.1:8000/api/unidades/bh/fotos/${"a".repeat(32)}.webp`);
    expect(screen.getByAltText("Coadinho")).toHaveAttribute("src", `http://127.0.0.1:8000/api/unidades/bh/fotos/${"b".repeat(32)}.webp`);
    await usuario.click(screen.getByRole("checkbox", { name: /Coadinho/ }));
    expect(screen.getByRole("checkbox", { name: /Coadinho/ })).toBeChecked();
  });

  it("soma os preços avulsos, mostra o desconto e coloca o valor calculado no carrinho", async () => {
    renderizar({
      ...BOWL, preco: "0.00", percentual_desconto_combo: 30,
      grupos_adicionais: [{
        id: 5, nome: "Escolha os cafés", minimo_selecoes: 0, maximo_selecoes: 2,
        adicionais: [
          { id: 31, nome: "Espresso", acrescimo_preco: "0.00", preco_avulso: "8.50" },
          { id: 32, nome: "Coado", acrescimo_preco: "0.00", preco_avulso: "11.50" },
        ],
      }],
    });
    expect(screen.getByRole("button", { name: /adicionar/iu })).toBeDisabled();
    await usuario.click(screen.getByRole("checkbox", { name: /espresso/i }));
    await usuario.click(screen.getByRole("checkbox", { name: /coado/i }));
    expect(screen.getByText(/itens avulsos.*20,00.*no combo.*14,00/i)).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: /adicionar.*14,00/i }));
    expect(screen.getByText("itens: 1 subtotal: 1400")).toBeInTheDocument();
  });

  it("edita a montagem inicial sem adicionar outra linha", async () => {
    const confirmar = vi.fn();
    render(<ProvedorCarrinho slugUnidade="bh">
      <MontagemProduto produto={BOWL} abertoAgora
        itemInicial={{ produto_id: 20, quantidade: 2, adicionais_ids: [32], observacao: "sem sal", exibicao: { nome: "Bowl", preco: "24.00", adicionais: [] } }}
        aoConfirmar={confirmar} rotuloConfirmacao="Salvar alterações" />
      <Resumo />
    </ProvedorCarrinho>);
    expect(screen.getByRole("checkbox", { name: /Tofu/ })).toBeChecked();
    expect(screen.getByRole("spinbutton")).toHaveValue(2);
    expect(screen.getByRole("textbox")).toHaveValue("sem sal");
    await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    expect(confirmar).toHaveBeenCalledWith(expect.objectContaining({ quantidade: 2, adicionais_ids: [32], observacao: "sem sal" }));
    expect(screen.getByText("itens: 0 subtotal: 0")).toBeVisible();
  });

  it.each([0, 1.5, 32768])("impede quantidade inválida %s antes da confirmação", (quantidade) => {
    renderizar(ESPRESSO);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: quantidade } });
    expect(screen.getByRole("button", { name: /Adicionar/ })).toBeDisabled();
    expect(screen.getByText(/quantidade inteira/i)).toBeVisible();
  });

  it("limita a observação ao tamanho aceito no pedido", () => {
    renderizar(ESPRESSO);
    expect(screen.getByRole("textbox")).toHaveAttribute("maxlength", "2000");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "a".repeat(2001) } });
    expect(screen.getByRole("button", { name: /Adicionar/ })).toBeDisabled();
  });

  it("exige opções para base zero e cobra a montagem escolhida", async () => {
    renderizar({ ...BOWL, preco: "0.00", preco_minimo: "7.00" });
    expect(screen.getByRole("button", { name: /Escolha as opções/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /0,00/ })).toBeNull();
    await usuario.click(screen.getByRole("checkbox", { name: /Frango/ }));
    const adicionar = screen.getByRole("button", { name: /Adicionar ao pedido/ });
    expect(adicionar).toHaveTextContent("8,00");
    await usuario.click(adicionar);
    expect(screen.getByText("itens: 1 subtotal: 800")).toBeVisible();
  });

  it("impede adicionar enquanto o grupo obrigatório não está satisfeito", () => {
    renderizar(BOWL);

    expect(screen.getByRole("button", { name: /adicionar/i })).toBeDisabled();
    expect(screen.getByText(/selecione 1 opção/i)).toBeInTheDocument();
  });

  it("libera e adiciona depois da escolha obrigatória", async () => {
    renderizar(BOWL);

    await usuario.click(screen.getByRole("checkbox", { name: /Frango/ }));
    await usuario.click(screen.getByRole("button", { name: /adicionar/i }));

    expect(screen.getByText("itens: 1 subtotal: 3200")).toBeInTheDocument();
  });

  it("adiciona produto sem grupos direto", async () => {
    renderizar(ESPRESSO);

    await usuario.click(screen.getByRole("button", { name: /adicionar/i }));

    expect(screen.getByText("itens: 1 subtotal: 850")).toBeInTheDocument();
  });

  it("respeita a quantidade escolhida", async () => {
    renderizar(ESPRESSO);

    const quantidade = screen.getByRole("spinbutton", { name: /quantidade/i });
    await usuario.clear(quantidade);
    await usuario.type(quantidade, "3");
    await usuario.click(screen.getByRole("button", { name: /adicionar/i }));

    expect(screen.getByText("itens: 3 subtotal: 2550")).toBeInTheDocument();
  });

  it("guarda a observação do item", async () => {
    renderizar(ESPRESSO);

    await usuario.type(
      screen.getByRole("textbox", { name: /observação/i }),
      "sem açúcar",
    );
    await usuario.click(screen.getByRole("button", { name: /adicionar/i }));

    expect(localStorage.getItem("belocafe.carrinho.bh")).toContain("sem açúcar");
  });

  it("mostra o total da escolha corrente antes de adicionar", async () => {
    renderizar(BOWL);

    await usuario.click(screen.getByRole("checkbox", { name: /Frango/ }));

    expect(screen.getByRole("button", { name: /adicionar/i }).textContent).toContain(
      "32,00",
    );
  });

  it("reinicia a montagem depois de adicionar", async () => {
    renderizar(BOWL);

    await usuario.click(screen.getByRole("checkbox", { name: /Frango/ }));
    await usuario.click(screen.getByRole("button", { name: /adicionar/i }));

    expect(screen.getByRole("checkbox", { name: /Frango/ })).not.toBeChecked();
    expect(screen.getByRole("button", { name: /adicionar/i })).toBeDisabled();
  });
});
