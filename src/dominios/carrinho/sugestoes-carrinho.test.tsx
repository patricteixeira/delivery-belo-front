import { act, render, screen, within } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { gravarCarrinhoArmazenado } from "@/dominios/carrinho/armazenamento-carrinho";
import { PainelCarrinho } from "@/dominios/carrinho/painel-carrinho";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { CARDAPIO_SUGESTOES, linhaDoProduto } from "@/testes/fixtures/sugestoes";
import { servidor } from "@/testes/msw/servidor";
import { catalogoBH } from "@/testes/fixtures/catalogo-bh";

const ORIGEM = "http://127.0.0.1:8000/api/unidades/bh";
const COCA = { ...CARDAPIO_SUGESTOES.categorias[1]!.produtos[0]!, categoria: { id: 2, nome: "Softs / Cervejas" }, grupos_adicionais: [] };

function renderizar(abertoAgora = true, ids = [1]) {
  gravarCarrinhoArmazenado("bh", ids.map(linhaDoProduto));
  return render(<ProvedorCarrinho slugUnidade="bh"><PainelCarrinho cardapio={CARDAPIO_SUGESTOES} abertoAgora={abertoAgora} /></ProvedorCarrinho>);
}

function sugestoes() { return screen.getByRole("region", { name: "Adicionar mais alguma coisa?" }); }

describe("sugestões no carrinho", () => {
  beforeEach(() => {
    localStorage.clear();
    servidor.use(
      http.get(`${ORIGEM}/produtos/2/`, () => HttpResponse.json(COCA)),
      http.get(`${ORIGEM}/informacoes/`, () => HttpResponse.json({ slug: "bh", aberto_agora: true })),
    );
  });

  it("mostra três produtos com preço e escolha explícita, sem alegar histórico de compra", () => {
    renderizar();
    expect(within(sugestoes()).getAllByRole("article")).toHaveLength(3);
    expect(within(sugestoes()).getByRole("link", { name: "Suco de laranja" })).toHaveAttribute("href", "/bh/produto/6");
    expect(within(sugestoes()).getByText(/16,00/)).toBeInTheDocument();
    expect(screen.queryByText(/quem pediu|costuma pedir/i)).toBeNull();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
  });
  it("adiciona uma unidade após consultar o produto e a casa, atualiza total e sugestões", async () => {
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText("Adicionado ao pedido: Coca Cola.")).toBeInTheDocument();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("85,00");
    expect(within(sugestoes()).queryByRole("button", { name: "Adicionar Coca Cola" })).toBeNull();
    expect(within(sugestoes()).getByRole("status")).toHaveFocus();
  });
  it("não sugere para carrinho vazio ou casa já fechada", () => {
    const primeira = renderizar(true, []);
    expect(screen.queryByRole("region", { name: /Adicionar mais/ })).toBeNull();
    primeira.unmount();
    renderizar(false);
    expect(screen.queryByRole("region", { name: /Adicionar mais/ })).toBeNull();
  });
  it("impede inclusão se a casa fechar depois de abrir o carrinho", async () => {
    servidor.use(http.get(`${ORIGEM}/informacoes/`, () => HttpResponse.json({ slug: "bh", aberto_agora: false })));
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText(/casa fechou/i)).toBeInTheDocument();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
    expect(screen.queryByRole("button", { name: "Adicionar Suco de laranja" })).toBeDisabled();
  });
  it("preserva o pedido em falha de rede e permite tentar novamente", async () => {
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, () => HttpResponse.error()));
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText(/não foi possível conferir/i)).toBeInTheDocument();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
    expect(screen.getByRole("button", { name: "Adicionar Coca Cola" })).toBeEnabled();
  });
  it("não adiciona produto que ficou indisponível", async () => {
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, () => new HttpResponse(null, { status: 404 })));
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText(/não está mais disponível/i)).toBeInTheDocument();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
  });
  it("mostra o preço alterado e só inclui após novo clique", async () => {
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, () => HttpResponse.json({ ...COCA, preco: "11.00" })));
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText(/preço mudou/i)).toHaveTextContent("11,00");
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText("Adicionado ao pedido: Coca Cola.")).toBeInTheDocument();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("87,00");
  });
  it("encaminha produto com opções para montagem, sem escolher pelo cliente", async () => {
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, () => HttpResponse.json({ ...COCA, grupos_adicionais: [{ id: 1, nome: "Tamanho", minimo_selecoes: 1, maximo_selecoes: 1, adicionais: [{ id: 1, nome: "Lata", acrescimo_preco: "0.00" }] }] })));
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByRole("link", { name: "Escolher opções de Coca Cola" })).toHaveAttribute("href", "/bh/produto/2");
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
  });
  it("bloqueia cliques repetidos durante a consulta", async () => {
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, async () => { await delay(100); return HttpResponse.json(COCA); }));
    renderizar();
    await usuario.dblClick(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText("Adicionado ao pedido: Coca Cola.")).toBeInTheDocument();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("85,00");
  });
  it("consulta produto e expediente sem reutilizar cache HTTP", async () => {
    const caches: RequestCache[] = [];
    servidor.use(
      http.get(`${ORIGEM}/produtos/2/`, ({ request }) => { caches.push(request.cache); return HttpResponse.json(COCA); }),
      http.get(`${ORIGEM}/informacoes/`, ({ request }) => { caches.push(request.cache); return HttpResponse.json({ slug: "bh", aberto_agora: true }); }),
    );
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    await screen.findByText("Adicionado ao pedido: Coca Cola.");
    expect(caches).toEqual(["no-store", "no-store"]);
  });
  it("abandona a leitura anterior quando recebe um novo catálogo do servidor", async () => {
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, () => HttpResponse.json({ ...COCA, preco: "11.00" })));
    const tela = renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    await screen.findByText(/preço mudou/i);
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    await screen.findByText("Adicionado ao pedido: Coca Cola.");
    const novo = structuredClone(CARDAPIO_SUGESTOES);
    novo.categorias[1]!.produtos[0]!.preco = "12.00";
    tela.rerender(<ProvedorCarrinho slugUnidade="bh"><PainelCarrinho cardapio={novo} abertoAgora /></ProvedorCarrinho>);
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
    expect(screen.getByText(/Agora custa/)).toHaveTextContent("12,00");
  });
  it("preserva o pedido quando a consulta atual desautoriza venda avulsa", async () => {
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, () => HttpResponse.json({ ...COCA, venda_avulsa: false, preco_minimo: null })));
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    expect(await screen.findByText(/não está mais disponível para venda avulsa/i)).toBeInTheDocument();
    expect(screen.getByTestId("subtotal")).toHaveTextContent("76,00");
    expect(screen.queryByRole("button", { name: "Adicionar Coca Cola" })).toBeNull();
  });

  it.each(catalogoBH.cardapio.categorias.flatMap((categoria) => categoria.produtos))(
    "exibe três ofertas na tela quando o pedido contém $nome",
    (produto) => {
      gravarCarrinhoArmazenado("bh", [{
        linha_id: `${produto.id}||`, produto_id: produto.id, quantidade: 1,
        adicionais_ids: [], observacao: "",
        exibicao: { nome: produto.nome, preco: produto.preco, adicionais: [] },
      }]);
      render(<ProvedorCarrinho slugUnidade="bh"><PainelCarrinho cardapio={catalogoBH.cardapio} abertoAgora /></ProvedorCarrinho>);
      const ofertas = within(sugestoes()).getAllByRole("article");
      expect(ofertas).toHaveLength(3);
      expect(within(sugestoes()).queryByRole("link", { name: produto.nome })).toBeNull();
      expect(within(sugestoes()).getAllByRole("button", { name: /^Adicionar / })).toHaveLength(3);
    },
  );
  it("mantém as sugestões desativadas em SP durante a implantação exclusiva de BH", () => {
    const cardapio = structuredClone(CARDAPIO_SUGESTOES);
    cardapio.unidade.slug = "sp";
    gravarCarrinhoArmazenado("sp", [linhaDoProduto(1)]);
    render(<ProvedorCarrinho slugUnidade="sp"><PainelCarrinho cardapio={cardapio} abertoAgora /></ProvedorCarrinho>);
    expect(screen.getByText("Galinhada Belô")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Adicionar mais alguma coisa?" })).toBeNull();
  });
  it("não repõe itens se o carrinho for esvaziado durante a consulta", async () => {
    let liberar!: () => void;
    const respostaPendente = new Promise<void>((resolver) => { liberar = resolver; });
    servidor.use(http.get(`${ORIGEM}/produtos/2/`, async () => {
      await respostaPendente;
      return HttpResponse.json(COCA);
    }));
    renderizar();
    await usuario.click(screen.getByRole("button", { name: "Adicionar Coca Cola" }));
    await usuario.click(screen.getByRole("button", { name: "Remover Galinhada Belô" }));
    await act(async () => { liberar(); await respostaPendente; });
    expect(screen.getByText("Seu carrinho está vazio.")).toBeInTheDocument();
    expect(screen.queryByText(/Adicionado ao pedido/)).toBeNull();
  });
});
