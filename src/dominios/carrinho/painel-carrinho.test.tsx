import { render, screen } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CardapioPublico } from "@/dominios/cardapio-publico/tipos";
import { gravarCarrinhoArmazenado } from "@/dominios/carrinho/armazenamento-carrinho";
import { PainelCarrinho } from "@/dominios/carrinho/painel-carrinho";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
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

const ESPRESSO: LinhaCarrinho = {
  linha_id: "10||",
  produto_id: 10,
  quantidade: 2,
  adicionais_ids: [],
  observacao: "",
  exibicao: { nome: "Espresso", preco: "8.50", adicionais: [] },
};

function renderizar(linhas: LinhaCarrinho[], pagbankReal = false) {
  gravarCarrinhoArmazenado("bh", linhas);

  return render(
    <ProvedorCarrinho slugUnidade="bh">
      <PainelCarrinho cardapio={CARDAPIO} abertoAgora pagbankReal={pagbankReal} />
    </ProvedorCarrinho>,
  );
}

describe("painel do carrinho", () => {
  it("exibe a finalização em produção quando a unidade aceita PagBank real", () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "producao");
    try {
      renderizar([ESPRESSO], true);
      expect(screen.getByRole("link", { name: "Finalizar pedido" })).toHaveAttribute("href", "/bh/finalizar");
    } finally { vi.unstubAllEnvs(); }
  });
  it("abre a finalização de BH na homologação somente com carrinho conferido", () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "homologacao");
    try {
      renderizar([ESPRESSO]);
      expect(screen.getByRole("link", { name: "Finalizar pedido" })).toHaveAttribute("href", "/bh/finalizar");
    } finally { vi.unstubAllEnvs(); }
  });
  beforeEach(() => {
    localStorage.clear();
  });

  it("mostra vazio legítimo com caminho de volta", () => {
    renderizar([]);

    expect(screen.getByText(/carrinho está vazio/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /cardápio/i })).toHaveAttribute(
      "href",
      "/bh",
    );
  });

  it("lista as linhas com subtotal", () => {
    renderizar([ESPRESSO]);

    expect(screen.getByRole("heading", { name: "Espresso" })).toBeInTheDocument();
    expect(screen.getByTestId("subtotal").textContent).toContain("17,00");
  });

  it("aumenta a quantidade", async () => {
    renderizar([ESPRESSO]);

    await usuario.click(screen.getByRole("button", { name: /aumentar/i }));

    expect(screen.getByTestId("subtotal").textContent).toContain("25,50");
  });

  it("diminui a quantidade", async () => {
    renderizar([ESPRESSO]);

    await usuario.click(screen.getByRole("button", { name: /diminuir/i }));

    expect(screen.getByTestId("subtotal").textContent).toContain("8,50");
  });

  it("remove a linha", async () => {
    renderizar([ESPRESSO]);

    await usuario.click(screen.getByRole("button", { name: /remover/i }));

    expect(screen.getByText(/carrinho está vazio/i)).toBeInTheDocument();
  });

  it("sinaliza produto indisponível e não o soma ao subtotal", () => {
    renderizar([{ ...ESPRESSO, produto_id: 99, linha_id: "99||" }]);

    expect(screen.getByText(/não está mais disponível/i)).toBeInTheDocument();
    expect(screen.getByTestId("subtotal").textContent).toContain("0,00");
  });

  it("sinaliza preço alterado mostrando o valor atual", () => {
    renderizar([
      { ...ESPRESSO, exibicao: { nome: "Espresso", preco: "7.00", adicionais: [] } },
    ]);

    expect(screen.getByText(/preço mudou/i)).toBeInTheDocument();
    expect(screen.getByText(/8,50/)).toBeInTheDocument();
  });

  it("mostra os adicionais e a observação da linha", () => {
    renderizar([
      {
        ...ESPRESSO,
        linha_id: "10|31|sem açúcar",
        adicionais_ids: [31],
        observacao: "sem açúcar",
        exibicao: {
          nome: "Espresso",
          preco: "8.50",
          adicionais: [{ id: 31, nome: "Dose extra", acrescimo_preco: "4.00" }],
        },
      },
    ]);

    expect(screen.getByText(/Dose extra/)).toBeInTheDocument();
    expect(screen.getByText(/sem açúcar/)).toBeInTheDocument();
  });

  it("não apresenta nenhum caminho de finalização", () => {
    renderizar([ESPRESSO]);

    expect(screen.queryByRole("button", { name: /finalizar/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /checkout|pagamento/i })).toBeNull();
  });
});
