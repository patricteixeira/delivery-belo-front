import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ListaCardapio } from "@/dominios/cardapio-publico/lista-cardapio";
import { InformacoesProduto } from "@/dominios/cardapio-publico/apresentacao-produto";
import { MontagemProduto } from "@/dominios/cardapio-publico/montagem-produto";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { conferirLinhas } from "@/dominios/carrinho/revalidacao-carrinho";
import { sugerirComplementos } from "@/dominios/carrinho/sugerir-complementos";
import { CARDAPIO_SUGESTOES, linhaDoProduto } from "@/testes/fixtures/sugestoes";

describe("apresentação fiel do cardápio", () => {
  it("mostra o menor preço da montagem em vez de anunciar um bowl grátis", () => {
    const produto = { id: 20, nome: "Bowl", descricao: "", preco: "0.00", preco_minimo: "63.00", chave_foto: "", ordem: 1 };
    render(<ListaCardapio slugUnidade="bh" categorias={[{ id: 1, nome: "Bowls", ordem: 1, produtos: [produto] }]} />);
    expect(screen.getByText(/A partir de/)).toHaveTextContent("63,00");
    expect(screen.queryByText(/R\$\s*0,00/)).toBeNull();
  });

  it("identifica um componente do executivo sem oferecer montagem avulsa", () => {
    const produto = { id: 1, nome: "Entrada", descricao: "", preco: "0.00", preco_minimo: null, venda_avulsa: false, informacoes: { observacao_venda: "Incluído no almoço executivo" }, chave_foto: "", ordem: 1 };
    render(<ListaCardapio slugUnidade="bh" categorias={[{ id: 1, nome: "Entrada", ordem: 1, produtos: [produto] }]} />);
    expect(screen.getByText("Incluído no almoço executivo")).toBeVisible();
    expect(screen.queryByRole("link", { name: /Montar/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Ver Entrada" })).toBeVisible();
  });

  it("bloqueia a inclusão pelo detalhe mesmo com a casa aberta", () => {
    const produto = { id: 1, nome: "Espumante", descricao: "", preco: "163.00", preco_minimo: null, venda_avulsa: false, informacoes: { observacao_venda: "Sem opção disponível" }, chave_foto: "", categoria: { id: 1, nome: "Espumantes" }, grupos_adicionais: [] };
    render(<ProvedorCarrinho slugUnidade="bh"><MontagemProduto produto={produto} abertoAgora /></ProvedorCarrinho>);
    expect(screen.queryByRole("button", { name: /Adicionar ao pedido/ })).toBeNull();
    expect(screen.getByText("Sem opção disponível")).toBeVisible();
  });

  it("revalida linhas antigas que deixaram de permitir venda avulsa", () => {
    const cardapio = structuredClone(CARDAPIO_SUGESTOES);
    Object.assign(cardapio.categorias[0]!.produtos[0]!, { venda_avulsa: false });
    expect(conferirLinhas([linhaDoProduto(1)], cardapio)[0]!.divergencias).toContain("produto_indisponivel");
  });

  it("não recomenda produto informativo mesmo que mantenha preço histórico", () => {
    const cardapio = structuredClone(CARDAPIO_SUGESTOES);
    const coca = cardapio.categorias[1]!.produtos[0]!;
    Object.assign(coca, { venda_avulsa: false });
    expect(sugerirComplementos(cardapio, [linhaDoProduto(1)], "bh").map(p=>p.id)).not.toContain(coca.id);
  });

  it("identifica volume e seção na listagem", () => {
    const produto = { id: 10, nome: "Espresso", descricao: "Café", preco: "10.00", chave_foto: "", ordem: 1, informacoes: { volume: "80ml", secao: "Cafés e bebidas" } };
    render(<ListaCardapio slugUnidade="bh" categorias={[{ id: 1, nome: "Cafés", ordem: 1, produtos: [produto] }]} />);
    expect(within(screen.getByRole("article", { name: "Espresso" })).getByText("80ml")).toBeVisible();
    expect(screen.getByText("Cafés e bebidas")).toBeVisible();
  });
  it("apresenta a ficha do vinho com rótulos legíveis", () => {
    render(<InformacoesProduto informacoes={{ volume: "750ml", pais: "Chile", uvas: "Sauvignon Blanc", teor_alcoolico: "13%", campo_desconhecido: "interno" }} />);
    for (const texto of ["Volume", "750ml", "País", "Chile", "Uvas", "Sauvignon Blanc", "Teor alcoólico", "13%"]) {
      expect(screen.getByText(texto)).toBeVisible();
    }
    expect(screen.queryByText("interno")).toBeNull();
  });
});
