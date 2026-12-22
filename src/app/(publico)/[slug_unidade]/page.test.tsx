import { render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import usuario from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import PaginaCardapio from "@/app/(publico)/[slug_unidade]/page";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { servidor } from "@/testes/msw/servidor";

const ORIGEM = "http://127.0.0.1:8000";
const CAMINHO_CLIENTE = `${ORIGEM}/api/unidades/bh/cliente/`;

const CARDAPIO = {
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
          chave_foto: "cardapio/espresso.webp",
          ordem: 1,
        },
        {
          id: 11,
          nome: "Coado",
          descricao: "Método coado do dia.",
          preco: "12.00",
          chave_foto: "",
          ordem: 2,
        },
      ],
    },
    {
      id: 2,
      nome: "Brunch",
      ordem: 2,
      produtos: [
        {
          id: 20,
          nome: "Bowl",
          descricao: "Bowl montado pelo cliente.",
          preco: "24.00",
          chave_foto: "",
          ordem: 1,
        },
      ],
    },
  ],
};

const EXPEDIENTE_PUBLICO = Array.from({ length: 7 }, (_, dia_semana) => ({
  dia_semana,
  abre: "08:00",
  fecha: "22:00",
}));

const INFORMACOES = {
  nome: "Belô Café Savassi",
  slug: "bh",
  endereco: {},
  horarios_funcionamento: EXPEDIENTE_PUBLICO,
  aberto_agora: true,
  atendimento: {
    aceita_retirada: true,
    aceita_entrega: true,
    tempo_estimado_retirada_min: 15,
    tempo_estimado_entrega_min: 45,
  },
  frete: { modo: "gratis", valor: "0.00", faixas: [] },
};

function prepararBackend(
  cardapio: typeof CARDAPIO = CARDAPIO,
  abertoAgora = true,
) {
  window.history.replaceState(null, "", "/bh");
  servidor.use(
    http.get(`${ORIGEM}/api/unidades/bh/cardapio/`, () => HttpResponse.json(cardapio)),
    http.get(`${ORIGEM}/api/unidades/bh/informacoes/`, () =>
      HttpResponse.json({ ...INFORMACOES, aberto_agora: abertoAgora }),
    ),
    http.get(CAMINHO_CLIENTE, () => HttpResponse.json({ cliente: null })),
  );
}

async function renderizarCardapio(slug = "bh") {
  const elemento = await PaginaCardapio({
    params: Promise.resolve({ slug_unidade: slug }),
  });

  return render(<ProvedorCarrinho slugUnidade={slug}>{elemento}</ProvedorCarrinho>);
}

describe("cardápio público da unidade", () => {
  it("apresenta o cardápio e identifica a casa em que o pedido será feito", async () => {
    prepararBackend();
    await renderizarCardapio();

    expect(
      screen.getByRole("heading", { name: "Cardápio.", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Belô Café Savassi")).toBeInTheDocument();
    expect(screen.getByRole("link", {name:"Receber ofertas da Belô"})).toHaveAttribute("href","/bh/novidades");
  });

  it("abre o cardápio e reconhece quem já tem cadastro neste dispositivo", async () => {
    prepararBackend();
    servidor.use(http.get(CAMINHO_CLIENTE, () => HttpResponse.json({ cliente: {
      nome: "Maria Antônia", telefone: "+5531999990000", endereco: {}, tipo_entrega: "retirada",
    } })));

    await renderizarCardapio();

    expect(screen.getByRole("heading", { name: "Espresso" })).toBeInTheDocument();
    expect(await screen.findByText("Olá, Maria.")).toBeInTheDocument();
    expect(screen.queryByText(/Antônia|31999990000/)).toBeNull();
  });

  it("leva os itens de um pedido anterior ao carrinho e informa os itens removidos", async () => {
    localStorage.clear();
    prepararBackend();
    servidor.use(http.get(CAMINHO_CLIENTE, () => HttpResponse.json({ cliente: {
      nome: "Maria Antônia", telefone: "+5531999990000", endereco: {}, tipo_entrega: "retirada",
      pedidos_recentes: [{
        id: 51, numero: "BH-004", criado_em: "2026-12-09T13:00:00Z",
        itens: [
          { produto_id: 10, nome: "Espresso", preco: "8.50", quantidade: 2, observacao: "", adicionais: [] },
          { produto_id: null, nome: "Bolo do dia", preco: "18.00", quantidade: 1, observacao: "", adicionais: [] },
        ],
      }],
    } })));
    await renderizarCardapio();
    const recentes = await screen.findByRole("region", { name: "Últimos pedidos" });
    expect(within(recentes).getByText(/2× Espresso/)).toBeVisible();
    await usuario.click(within(recentes).getByRole("button", { name: /pedir de novo/i }));
    expect(await screen.findByRole("link", { name: /ver o pedido.*2 itens/i })).toHaveAttribute("href", "/bh/carrinho");
    expect(within(recentes).getByRole("status")).toHaveTextContent("Bolo do dia ficou fora do carrinho");
  });

  it("usa o link pessoal ali mesmo, tira o segredo da URL e só então consulta o cadastro", async () => {
    prepararBackend();
    const codigo = "a".repeat(43);
    window.history.replaceState(null, "", `/bh?origem=mensagem#cliente=${codigo}`);
    document.cookie = "csrftoken=csrf-teste; path=/";
    const acessos: string[] = [];
    servidor.use(
      http.post(`${CAMINHO_CLIENTE}entrar/`, async ({ request }) => {
        expect(window.location.hash).toBe("");
        expect(await request.json()).toEqual({ codigo });
        acessos.push("entrar");
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(CAMINHO_CLIENTE, () => {
        acessos.push("consultar");
        return HttpResponse.json({ cliente: {
          nome: "Joana", telefone: "+5531999990000", endereco: {}, tipo_entrega: "retirada",
        } });
      }),
    );

    await renderizarCardapio();

    expect(await screen.findByText("Olá, Joana.")).toBeInTheDocument();
    expect(acessos).toEqual(["entrar", "consultar"]);
    expect(window.location.pathname + window.location.search).toBe("/bh?origem=mensagem");
  });

  it("mantém o cardápio aberto quando o link pessoal já foi usado", async () => {
    prepararBackend();
    window.history.replaceState(null, "", `/bh#cliente=${"b".repeat(43)}`);
    document.cookie = "csrftoken=csrf-teste; path=/";
    servidor.use(http.post(`${CAMINHO_CLIENTE}entrar/`, () => HttpResponse.json({}, { status: 404 })));

    await renderizarCardapio();

    expect(await screen.findByText(/continue pelo cardápio/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Espresso" })).toBeInTheDocument();
    expect(window.location.hash).toBe("");
  });

  it("preserva o cadastro do navegador quando o link pessoal expira", async () => {
    prepararBackend();
    window.history.replaceState(null, "", `/bh#cliente=${"c".repeat(43)}`);
    document.cookie = "csrftoken=csrf-teste; path=/";
    servidor.use(
      http.post(`${CAMINHO_CLIENTE}entrar/`, () => HttpResponse.json({}, { status: 404 })),
      http.get(CAMINHO_CLIENTE, () => HttpResponse.json({ cliente: {
        nome: "Cecília", telefone: "+5531999990000", endereco: {}, tipo_entrega: "retirada",
      } })),
    );

    await renderizarCardapio();

    expect(await screen.findByText("Olá, Cecília.")).toBeInTheDocument();
    expect(screen.queryByText(/continue pelo cardápio/i)).toBeNull();
  });

  it("apresenta as categorias na ordem editorial", async () => {
    prepararBackend();
    await renderizarCardapio();

    const titulos = screen
      .getAllByRole("heading", { level: 2 })
      .map((titulo) => titulo.textContent);

    expect(titulos).toEqual(["Cafés", "Brunch"]);
  });

  it("apresenta os produtos com preço formatado", async () => {
    prepararBackend();
    await renderizarCardapio();

    expect(screen.getByRole("heading", { name: "Espresso" })).toBeInTheDocument();

    const item = screen.getByRole("article", { name: "Espresso" });

    expect(item.textContent).toContain("8,50");
  });

  it("liga cada produto ao seu detalhe", async () => {
    prepararBackend();
    await renderizarCardapio();

    const item = screen.getByRole("article", { name: "Espresso" });

    expect(within(item).getByRole("link")).toHaveAttribute("href", "/bh/produto/10");
  });

  it("informa os tempos estimados da unidade", async () => {
    prepararBackend();
    await renderizarCardapio();

    const estimativas = screen.getByTestId("estimativas");

    expect(within(estimativas).getAllByRole("term").map((termo) => termo.textContent))
      .toEqual(["Retirada", "Entrega"]);
    expect(within(estimativas).getAllByRole("definition").map((definicao) => definicao.textContent))
      .toEqual(["Cerca de 15 minutos", "Cerca de 45 minutos"]);
  });

  it("reserva o espaço da foto sem renderizar imagem enquanto não há storage", async () => {
    prepararBackend();
    await renderizarCardapio();

    const item = screen.getByRole("article", { name: "Espresso" });

    expect(within(item).getByTestId("slot-foto")).toBeInTheDocument();
    expect(within(item).queryByRole("img")).not.toBeInTheDocument();
  });

  it("mostra vazio legítimo quando a unidade não tem cardápio publicável", async () => {
    prepararBackend({ unidade: { nome: "Belô Café Savassi", slug: "bh" }, categorias: [] });
    await renderizarCardapio();

    expect(screen.getByText(/nenhum item disponível/i)).toBeInTheDocument();
  });

  it("mostra o expediente completo quando fechada e não carrega os produtos", async () => {
    prepararBackend(CARDAPIO, false);
    const consultarProdutos = vi.fn(() => HttpResponse.json(CARDAPIO));
    servidor.use(http.get(`${ORIGEM}/api/unidades/bh/cardapio/`, consultarProdutos));
    await renderizarCardapio();

    expect(screen.getByRole("heading", { name: "Estamos fechados agora." })).toBeVisible();
    const horarios = screen.getByRole("list", { name: "Horários de funcionamento" });
    expect(within(horarios).getAllByRole("listitem")).toHaveLength(7);
    expect(within(horarios).getByText("Domingo")).toBeVisible();
    const foto = screen.getByRole("img", { name: "Xícara de café e bolinho servidos no Belô." });
    expect(foto).toHaveAttribute("src", "/cardapio/identidade/cafe-e-bolo.webp");
    expect(horarios.compareDocumentPosition(foto) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Espresso" })).toBeNull();
    expect(consultarProdutos).not.toHaveBeenCalled();
  });

  it("informa pausa manual durante o expediente no link do WhatsApp", async () => {
    prepararBackend(CARDAPIO, false);
    servidor.use(http.get(`${ORIGEM}/api/unidades/bh/informacoes/`, () =>
      HttpResponse.json({ ...INFORMACOES, aberto_agora: false, estado_cardapio: "pausado" }),
    ));
    window.history.replaceState(null, "", `/bh#cliente=${"a".repeat(43)}`);
    await renderizarCardapio();

    expect(screen.getByRole("heading", { level: 1, name: "Em manutenção!" })).toBeVisible();
    expect(screen.getByText("Voltamos em breve.", { exact: true })).toBeVisible();
    expect(screen.queryByText(/assim que a equipe reativar/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Espresso" })).toBeNull();
  });

  it("não avisa nada quando a casa está aberta", async () => {
    prepararBackend();
    await renderizarCardapio();

    expect(screen.queryByText(/Fechada agora/)).toBeNull();
  });

  it("não oferece nenhum caminho de finalização", async () => {
    prepararBackend();
    await renderizarCardapio();

    expect(screen.queryByRole("button", { name: /finalizar/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /pagamento/i })).toBeNull();
  });
});
