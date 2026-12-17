import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { GestaoCardapio } from "@/dominios/cardapio/gestao-cardapio";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";

const substitutos = vi.hoisted(() => ({ substituirRota: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: substitutos.substituirRota }),
}));

const origemApi = "http://127.0.0.1:8000";

const cardapio = {
  unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
  categorias: [
    {
      id: 1,
      nome: "Cafés",
      ordem: 1,
      ativo: true,
      produtos: [
        {
          id: 10,
          categoria_id: 1,
          nome: "Espresso",
          descricao: "Café curto.",
          preco: "8.50",
          chave_foto: "cafes/espresso.webp",
          ordem: 1,
          ativo: true,
          disponivel: true,
          grupos_adicionais: [
            {
              id: 20,
              produto_id: 10,
              nome: "Complementos",
              minimo_selecoes: 0,
              maximo_selecoes: 2,
              adicionais: [
                {
                  id: 30,
                  grupo_id: 20,
                  nome: "Canela",
                  acrescimo_preco: "1.00",
                  disponivel: false,
                },
                {
                  id: 31,
                  grupo_id: 20,
                  nome: "Leite",
                  acrescimo_preco: "2.00",
                  disponivel: true,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 2,
      nome: "Arquivo",
      ordem: 2,
      ativo: false,
      produtos: [
        {
          id: 11,
          categoria_id: 2,
          nome: "Coado antigo",
          descricao: "Fora de linha.",
          preco: "9.00",
          chave_foto: "",
          ordem: 1,
          ativo: false,
          disponivel: false,
          grupos_adicionais: [],
        },
      ],
    },
  ],
};

function renderizarGestao(papel: PapelUnidade = "gerente_unidade") {
  return render(
    <QueryClientProvider client={criarClienteConsultas()}>
      <ProvedorUnidadeAtual
        unidade={{ id: 1, nome: "Belô Café BH", slug: "bh", papel }}
      >
        <GestaoCardapio />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>,
  );
}

describe("gestão administrativa do cardápio", () => {
  it("mostra no combo as fotos dos itens vinculados, inclusive de outra categoria", async () => {
    const chaveUai = `envios/bh/${"a".repeat(32)}.webp`;
    const chaveCoadinho = `envios/bh/${"b".repeat(32)}.webp`;
    const uai = { ...cardapio.categorias[0]!.produtos[0]!, nome: "Uai só", chave_foto: chaveUai };
    const coadinho = { ...cardapio.categorias[1]!.produtos[0]!, nome: "Coadinho", chave_foto: chaveCoadinho };
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json({
        ...cardapio,
        categorias: [
          { ...cardapio.categorias[0], produtos: [uai] },
          { ...cardapio.categorias[1], produtos: [coadinho] },
          { id: 3, nome: "Combos", ordem: 3, ativo: true, produtos: [{
            ...uai, id: 12, categoria_id: 3, nome: "Uai só + Coadinho", eh_combo: true,
            grupos_adicionais: [{
              id: 90, produto_id: 12, nome: "Itens do combo", minimo_selecoes: 2, maximo_selecoes: 2,
              adicionais: [uai, coadinho].map((produto) => ({
                id: produto.id + 100, grupo_id: 90, nome: produto.nome,
                produto_componente_id: produto.id, acrescimo_preco: "0.00", disponivel: true,
              })),
            }],
          }] },
        ],
      })),
    );
    renderizarGestao();
    const grupoCombo = (await screen.findByRole("heading", { name: "Itens do combo" })).closest("section")!;
    expect(within(grupoCombo).getByAltText("Uai só")).toHaveAttribute("src", `${origemApi}/api/unidades/bh/fotos/${"a".repeat(32)}.webp`);
    expect(within(grupoCombo).getByAltText("Coadinho")).toHaveAttribute("src", `${origemApi}/api/unidades/bh/fotos/${"b".repeat(32)}.webp`);
  });

  it("duplica um produto em outra categoria com o nome escolhido e a opção de combo", async () => {
    let registro: unknown;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json(cardapio)),
      http.post(`${origemApi}/api/administracao/unidades/bh/produtos/10/duplicar/`, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json({ id: 99, nome: "Espresso + Coado" }, { status: 201 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Duplicar Espresso" }));
    const editor = within(screen.getByRole("dialog", { name: "Duplicar produto" }));
    await userEvent.clear(editor.getByLabelText("Nome da cópia"));
    await userEvent.type(editor.getByLabelText("Nome da cópia"), "Espresso + Coado");
    await userEvent.selectOptions(editor.getByLabelText("Categoria de destino"), "2");
    await userEvent.click(editor.getByRole("checkbox", { name: /duplicar como combo/i }));
    await userEvent.click(editor.getByRole("button", { name: "Criar cópia" }));
    expect(await screen.findByText("Cópia criada")).toBeInTheDocument();
    expect(registro).toEqual({ nome: "Espresso + Coado", categoria_id: 2, como_combo: true });
  });

  it("busca por parte do nome e monta o combo com produtos de várias categorias", async () => {
    const base = cardapio.categorias[0]!.produtos[0]!;
    const paes = [
      { ...base, id: 14, nome: "Pão de queijo", categoria_id: 2 },
      { ...base, id: 15, nome: "Mini PÃO", categoria_id: 2 },
      { ...base, id: 16, nome: "Combo pão", categoria_id: 2, eh_combo: true },
      { ...base, id: 17, nome: "Pastel", categoria_id: 2 },
    ];
    let registro: unknown;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json({
        ...cardapio, categorias: [cardapio.categorias[0], { ...cardapio.categorias[1], ativo: true, nome: "Lanches", produtos: paes }],
      })),
      http.post(`${origemApi}/api/administracao/unidades/bh/produtos/`, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json({ id: 98 }, { status: 201 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Novo combo" }));
    const janela = within(screen.getByRole("dialog"));
    const busca = janela.getByRole("combobox", { name: "Nome do produto" });
    await userEvent.type(busca, "pã");
    expect(janela.getAllByRole("option", { name: /pão/i })).toHaveLength(2);
    expect(janela.queryByRole("option", { name: /Pastel/ })).toBeNull();
    await userEvent.click(janela.getByRole("option", { name: /Pão de queijo/ }));
    expect(janela.queryByRole("combobox", { name: "Nome do produto" })).toBeNull();
    await userEvent.click(janela.getByRole("button", { name: "Adicionar outro produto" }));
    await userEvent.type(janela.getByRole("combobox", { name: "Nome do produto" }), "pa");
    expect(janela.getByRole("option", { name: /Mini PÃO/ })).toBeVisible();
    expect(janela.getByRole("option", { name: /Pastel/ })).toBeVisible();
    expect(janela.queryByRole("option", { name: /Pão de queijo/ })).toBeNull();
    await userEvent.keyboard("{ArrowDown}{ArrowUp}{Enter}");
    await userEvent.click(janela.getByRole("button", { name: "Remover Mini PÃO" }));
    await userEvent.click(janela.getByRole("button", { name: "Adicionar outro produto" }));
    await userEvent.type(janela.getByRole("combobox", { name: "Nome do produto" }), "press");
    await userEvent.keyboard("{Enter}");
    const nome = janela.getByLabelText("Nome do combo");
    expect(nome).toHaveValue("Pão de queijo + Espresso");
    await userEvent.clear(nome);
    await userEvent.type(nome, "Café da manhã");
    await userEvent.selectOptions(janela.getByLabelText("Cálculo do preço do combo"), "percentual");
    await userEvent.type(janela.getByLabelText("Desconto sobre os itens (%)"), "30");
    expect(janela.getByText(/R\$ 17,00.*R\$ 11,90/)).toBeVisible();
    await userEvent.selectOptions(janela.getByLabelText("Cálculo do preço do combo"), "fixo");
    await userEvent.type(janela.getByLabelText("Preço total do combo"), "15,00");
    await userEvent.click(janela.getByRole("button", { name: "Criar combo" }));
    expect(await screen.findByText("Combo criado")).toBeInTheDocument();
    expect(registro).toMatchObject({
      nome: "Café da manhã", preco: "15.00", eh_combo: true, produtos_combo_ids: [14, 10],
    });
  });

  it("lista os produtos pela categoria e permite buscar dentro dela", async () => {
    const [cafes, arquivo] = cardapio.categorias;
    const espresso = cafes!.produtos[0]!;
    const lanches = { ...arquivo, nome: "Lanches", ativo: true,
      produtos: [{ ...espresso, id: 18, nome: "Pão de queijo" }, { ...espresso, id: 19, nome: "Sanduíche" }] };
    servidor.use(http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () =>
      HttpResponse.json({ ...cardapio, categorias: [cafes, lanches] })));
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Novo combo" }));
    const janela = within(screen.getByRole("dialog"));
    await userEvent.selectOptions(janela.getByLabelText("Filtrar produtos por categoria"), "2");
    const resultados = within(janela.getByRole("listbox", { name: "Produtos encontrados" }));
    expect(resultados.getAllByRole("option")).toHaveLength(2);
    await userEvent.type(janela.getByRole("combobox", { name: "Nome do produto" }), "pã");
    expect(resultados.getAllByRole("option")).toHaveLength(1);
    await userEvent.click(resultados.getByRole("option", { name: /Pão de queijo/ }));
    expect(janela.getByRole("button", { name: "Remover Pão de queijo" })).toBeVisible();
    expect(janela.getByLabelText("Onde o combo vai aparecer")).toHaveValue("1");
  });

  it("permite procurar um produto no grupo de um combo existente", async () => {
    const categoria = cardapio.categorias[0]!;
    const espresso = categoria.produtos[0]!;
    const combo = { ...espresso, nome: "Dupla", id: 22, eh_combo: true,
      grupos_adicionais: [{ ...espresso.grupos_adicionais[0]!, produto_id: 22, nome: "Cafés da dupla", adicionais: [] }] };
    servidor.use(http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () =>
      HttpResponse.json({ ...cardapio, categorias: [{ ...categoria, produtos: [combo, { ...espresso, grupos_adicionais: [] }] }] })));
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Novo adicional em Cafés da dupla" }));
    const janela = within(screen.getByRole("dialog"));
    const busca = janela.getByRole("combobox", { name: "Nome do produto" });
    await userEvent.type(busca, "zzzz{Enter}");
    expect(janela.getByText(/Nenhum produto encontrado/)).toBeVisible();
    await userEvent.clear(busca);
    await userEvent.type(busca, "ESP{Enter}");
    expect(janela.getByRole("button", { name: "Remover Espresso" })).toBeVisible();
    expect(janela.queryByLabelText("Acréscimo de preço")).toBeNull();
  });

  it("edita a composição fixa e troca o desconto para um preço fixo", async () => {
    const categoria = cardapio.categorias[0]!;
    const espresso = categoria.produtos[0]!;
    const pao = { ...espresso, id: 14, nome: "Pão de queijo", grupos_adicionais: [] };
    const combo = { ...espresso, id: 20, nome: "Café da manhã", eh_combo: true, preco: "0.00", percentual_desconto_combo: 30,
      grupos_adicionais: [{
        id: 21, produto_id: 20, nome: "Itens do combo", minimo_selecoes: 1, maximo_selecoes: 1,
        adicionais: [{ id: 22, grupo_id: 21, nome: espresso.nome, produto_componente_id: espresso.id, disponivel: true, acrescimo_preco: "0.00" }],
      }] };
    let registro: unknown;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () =>
        HttpResponse.json({ ...cardapio, categorias: [{ ...categoria, produtos: [espresso, pao, combo] }] })),
      http.patch(`${origemApi}/api/administracao/unidades/bh/produtos/20/`, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json(combo);
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Editar produto Café da manhã" }));
    const janela = within(screen.getByRole("dialog"));
    expect(janela.getByRole("button", { name: "Remover Espresso" })).toBeVisible();
    await userEvent.click(janela.getByRole("button", { name: "Adicionar outro produto" }));
    await userEvent.type(janela.getByRole("combobox", { name: "Nome do produto" }), "pã{Enter}");
    await userEvent.selectOptions(janela.getByLabelText("Cálculo do preço do combo"), "fixo");
    const preco = janela.getByLabelText("Preço total do combo");
    await userEvent.clear(preco);
    await userEvent.type(preco, "16,90");
    await userEvent.click(janela.getByRole("button", { name: "Salvar combo" }));
    expect(await screen.findByText("Combo atualizado")).toBeVisible();
    expect(registro).toMatchObject({ preco: "16.90", percentual_desconto_combo: null, produtos_combo_ids: [10, 14] });
  });

  it("salva o percentual calculado sobre os produtos escolhidos no combo", async () => {
    let registro: unknown;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json(cardapio)),
      http.post(`${origemApi}/api/administracao/unidades/bh/produtos/`, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json({ id: 98 }, { status: 201 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Novo combo" }));
    await userEvent.type(screen.getByLabelText("Nome do combo"), "Cafés juntos");
    await userEvent.selectOptions(screen.getByLabelText("Cálculo do preço do combo"), "percentual");
    await userEvent.type(screen.getByLabelText("Desconto sobre os itens (%)"), "30");
    expect(screen.getByText(/R\$ 100,00 avulsos saem por R\$ 70,00/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Criar combo" }));
    expect(await screen.findByText("Combo criado")).toBeInTheDocument();
    expect(registro).toMatchObject({
      eh_combo: true, preco: "0.00", percentual_desconto_combo: 30,
    });
  });

  it("permite criar um combo com preço próprio pelo painel", async () => {
    let registro: unknown;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json(cardapio)),
      http.post(`${origemApi}/api/administracao/unidades/bh/produtos/`, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json({ id: 32, ...(registro as object) }, { status: 201 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Novo combo" }));
    await userEvent.type(screen.getByLabelText("Nome do combo"), "Brunch e bebida");
    await userEvent.type(screen.getByLabelText("Preço total do combo"), "82,00");
    await userEvent.type(screen.getByLabelText("Desconto promocional (%)"), "10");
    await userEvent.click(screen.getByRole("button", { name: "Criar combo" }));
    expect(await screen.findByText("Combo criado")).toBeInTheDocument();
    expect(registro).toMatchObject({ nome: "Brunch e bebida", preco: "82.00", preco_promocional: "73.80", eh_combo: true });
  });

  it("permite criar e editar um cupom de frete grátis sem percentual", async () => {
    let registro: unknown;
    const rota = `${origemApi}/api/administracao/unidades/bh/cupons/`;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json(cardapio)),
      http.get(rota, () => HttpResponse.json([])),
      http.post(rota, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json({ id: 8, codigo: "VEMBELO", frete_gratis: true, percentual: null, ativo: true }, { status: 201 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Cupons promocionais" }));
    await userEvent.selectOptions(await screen.findByLabelText("Benefício do cupom"), "frete");
    expect(screen.queryByLabelText("Desconto (%)")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Código do cupom"), "vembelo");
    await userEvent.click(screen.getByRole("button", { name: "Criar cupom" }));
    expect(await screen.findByText("Cupom salvo.")).toBeInTheDocument();
    expect(registro).toEqual({ codigo: "VEMBELO", frete_gratis: true });
    await userEvent.click(screen.getByRole("button", { name: "Editar VEMBELO" }));
    expect(screen.getByLabelText("Benefício do cupom")).toHaveValue("frete");
    expect(screen.getByRole("button", { name: "Pausar VEMBELO" })).toBeEnabled();
  });

  it("permite à equipe criar um cupom com percentual próprio", async () => {
    let registro: unknown;
    const rota = `${origemApi}/api/administracao/unidades/bh/cupons/`;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json(cardapio)),
      http.get(rota, () => HttpResponse.json([])),
      http.post(rota, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json({ id: 5, codigo: "BRUNCH15", percentual: 15, ativo: true }, { status: 201 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Cupons promocionais" }));
    await userEvent.type(await screen.findByLabelText("Código do cupom"), "brunch15");
    await userEvent.type(screen.getByLabelText("Desconto (%)"), "15");
    await userEvent.click(screen.getByRole("button", { name: "Criar cupom" }));
    expect(await screen.findByText("Cupom salvo.")).toBeInTheDocument();
    expect(registro).toEqual({ codigo: "BRUNCH15", percentual: 15 });
  });

  it("replica um grupo reutilizável somente nos produtos escolhidos", async () => {
    let registro: unknown;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json({
        ...cardapio, modelos_adicionais: [{ id: 40, produto_id: null, nome: "Deseja talheres?", minimo_selecoes: 0, maximo_selecoes: 1,
          adicionais: [{ id: 41, grupo_id: 40, nome: "Sim", acrescimo_preco: "0.00", disponivel: true }] }],
      })),
      http.post(`${origemApi}/api/administracao/unidades/bh/grupos-adicionais/40/replicar/`, async ({ request }) => {
        registro = await request.json();
        return HttpResponse.json({ criados: 1, existentes: 0 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Complementos reutilizáveis" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar Deseja talheres? a produtos" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Espresso" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));
    expect(await screen.findByText("Grupo aplicado a 1 produto.")).toBeInTheDocument();
    expect(registro).toEqual({ produtos_ids: [10] });
  });


  it("vincula um produto existente a um modelo de complementos pela busca", async () => {
    let dados: unknown;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json({
        ...cardapio,
        modelos_adicionais: [{ id: 40, produto_id: null, nome: "Bebidas", minimo_selecoes: 0, maximo_selecoes: 1, adicionais: [] }],
      })),
      http.post(`${origemApi}/api/administracao/unidades/bh/adicionais/`, async ({ request }) => {
        dados = await request.json();
        return HttpResponse.json({ id: 41 }, { status: 201 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Complementos reutilizáveis" }));
    await userEvent.click(screen.getByRole("button", { name: "Adicionar opção" }));
    const janela = within(screen.getByRole("dialog"));
    await userEvent.type(janela.getByRole("combobox", { name: "Nome do produto" }), "esp");
    const resultados = within(janela.getByRole("listbox", { name: "Produtos encontrados" }));
    await userEvent.click(resultados.getByRole("option", { name: /Espresso/ }));
    expect(janela.getByLabelText("Acréscimo de preço")).toHaveValue("8.50");
    await userEvent.click(janela.getByRole("button", { name: "Criar adicional" }));
    expect(await screen.findByText("Adicional criado")).toBeVisible();
    expect(dados).toEqual({ grupo_id: 40, produto_componente_id: 10, acrescimo_preco: "8.50", disponivel: true });
  });

  it("aplica o modelo a todos os destinos elegíveis com uma seleção", async () => {
    let dados: unknown;
    const espresso = cardapio.categorias[0]!.produtos[0]!;
    const bolo = { ...espresso, id: 12, nome: "Bolo" };
    const combo = { ...espresso, id: 13, nome: "Combo do café", eh_combo: true };
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json({
        ...cardapio,
        categorias: [{ ...cardapio.categorias[0]!, produtos: [espresso, bolo, combo] }, cardapio.categorias[1]],
        modelos_adicionais: [{ id: 40, produto_id: null, nome: "Bebidas", minimo_selecoes: 0, maximo_selecoes: 1,
          adicionais: [{ id: 41, grupo_id: 40, nome: "Espresso", produto_componente_id: 10, acrescimo_preco: "8.50", disponivel: true }] }],
      })),
      http.post(`${origemApi}/api/administracao/unidades/bh/grupos-adicionais/40/replicar/`, async ({ request }) => {
        dados = await request.json();
        return HttpResponse.json({ criados: 2, existentes: 0 });
      }),
    );
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Complementos reutilizáveis" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar Bebidas a produtos" }));
    expect(screen.queryByRole("checkbox", { name: "Espresso" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Combo do café" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Selecionar todos os 2 produtos elegíveis" }));
    expect(screen.getByRole("checkbox", { name: "Bolo" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Coado antigo" })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Aplicar aos selecionados" }));
    expect(await screen.findByText("Grupo aplicado a 2 produtos.")).toBeVisible();
    expect(dados).toEqual({ produtos_ids: [12, 11] });
  });

  it("oferece edição de foto por produto na gestão de BH", async () => {
    servidor.use(http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => HttpResponse.json(cardapio)));
    renderizarGestao();
    await userEvent.click(await screen.findByRole("button", { name: "Foto de Espresso" }));
    expect(screen.getByLabelText("Escolher foto")).toHaveAttribute("type", "file");
  });

  beforeEach(() => {
    substitutos.substituirRota.mockReset();
    process.env.NEXT_PUBLIC_ORIGEM_API = origemApi;
    document.cookie = "csrftoken=token-atual; path=/";
  });

  it("bloqueia atendente antes de consultar dados administrativos", () => {
    let consultas = 0;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/cardapio/`, () => {
        consultas += 1;
        return HttpResponse.json(cardapio);
      }),
    );

    renderizarGestao("atendente");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Cardápio reservado à gestão",
    );
    expect(consultas).toBe(0);
  });

  it("lê inclusive inativos e filtra a árvore sem perder seus ancestrais", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () => HttpResponse.json(cardapio),
      ),
    );
    renderizarGestao();

    expect(await screen.findByText("Arquivo")).toBeInTheDocument();
    expect(screen.getByText("Coado antigo")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Em operação" }));
    expect(screen.queryByText("Arquivo")).not.toBeInTheDocument();
    expect(screen.getByText("Espresso")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Indisponíveis" }));
    expect(screen.getByText("Espresso")).toBeInTheDocument();
    expect(screen.getByText("Canela")).toBeInTheDocument();
    expect(screen.queryByText("Leite")).not.toBeInTheDocument();
    expect(screen.getByText("Coado antigo")).toBeInTheDocument();
  });

  it("só reflete a disponibilidade depois da confirmação da API", async () => {
    let liberar!: () => void;
    const espera = new Promise<void>((resolver) => {
      liberar = resolver;
    });
    let disponivel = true;
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () =>
          HttpResponse.json({
            ...cardapio,
            categorias: cardapio.categorias.map((categoria) => ({
              ...categoria,
              produtos: categoria.produtos.map((produto) =>
                produto.id === 10 ? { ...produto, disponivel } : produto,
              ),
            })),
          }),
      ),
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/produtos/10/`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ disponivel: false });
          await espera;
          disponivel = false;
          return HttpResponse.json({ id: 10, disponivel: false });
        },
      ),
    );
    renderizarGestao();
    const botao = await screen.findByRole("button", { name: "Pausar Espresso" });

    await userEvent.click(botao);

    expect(botao).toBeDisabled();
    expect(botao).toHaveAccessibleName("Pausar Espresso");
    liberar();

    expect(
      await screen.findByRole("button", { name: "Disponibilizar Espresso" }),
    ).toBeInTheDocument();
  });

  it("cria produto com valor decimal normalizado e mantém a chave de foto fora do formulário", async () => {
    let corpoRecebido: unknown;
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () => HttpResponse.json(cardapio),
      ),
      http.post(
        `${origemApi}/api/administracao/unidades/bh/produtos/`,
        async ({ request }) => {
          corpoRecebido = await request.json();
          return HttpResponse.json({ id: 99 }, { status: 201 });
        },
      ),
    );
    renderizarGestao();

    await userEvent.click(
      await screen.findByRole("button", { name: "Novo produto em Cafés" }),
    );
    const editor = screen.getByRole("dialog", { name: "Novo produto" });
    await userEvent.type(within(editor).getByLabelText("Nome"), "Mocha");
    await userEvent.type(within(editor).getByLabelText("Descrição"), "Café e cacau.");
    await userEvent.type(within(editor).getByLabelText("Preço"), "18,5");
    await userEvent.clear(within(editor).getByLabelText("Ordem"));
    await userEvent.type(within(editor).getByLabelText("Ordem"), "3");
    expect(within(editor).queryByLabelText(/foto/i)).not.toBeInTheDocument();
    await userEvent.click(within(editor).getByRole("button", { name: "Criar produto" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Produto criado");
    expect(corpoRecebido).toMatchObject({
      categoria_id: 1,
      nome: "Mocha",
      descricao: "Café e cacau.",
      preco: "18.50",
      ordem: 3,
      ativo: true,
      disponivel: true,
    });
    expect(corpoRecebido).not.toHaveProperty("chave_foto");
  });

  it("edita o vínculo do produto somente entre categorias da unidade sem sobrescrever sua foto", async () => {
    let corpoRecebido: unknown;
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () => HttpResponse.json(cardapio),
      ),
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/produtos/10/`,
        async ({ request }) => {
          corpoRecebido = await request.json();
          return HttpResponse.json({ id: 10 });
        },
      ),
    );
    renderizarGestao();

    await userEvent.click(
      await screen.findByRole("button", { name: "Editar produto Espresso" }),
    );
    const editor = screen.getByRole("dialog", { name: "Editar produto" });
    const categoriasDaUnidade = within(editor).getByLabelText("Categoria");
    expect(within(categoriasDaUnidade).getAllByRole("option")).toHaveLength(2);
    await userEvent.selectOptions(categoriasDaUnidade, "2");
    await userEvent.click(within(editor).getByRole("button", { name: "Salvar produto" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Produto atualizado");
    expect(corpoRecebido).toMatchObject({ categoria_id: 2, nome: "Espresso" });
    expect(corpoRecebido).not.toHaveProperty("chave_foto");
  });

  it("valida limites de seleção antes de criar um grupo", async () => {
    let criacoes = 0;
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () => HttpResponse.json(cardapio),
      ),
      http.post(
        `${origemApi}/api/administracao/unidades/bh/grupos-adicionais/`,
        () => {
          criacoes += 1;
          return HttpResponse.json({ id: 90 }, { status: 201 });
        },
      ),
    );
    renderizarGestao();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Novo grupo de adicionais em Espresso",
      }),
    );
    const editor = screen.getByRole("dialog", { name: "Novo grupo de adicionais" });
    await userEvent.type(within(editor).getByLabelText("Nome"), "Escolha dois");
    await userEvent.clear(within(editor).getByLabelText("Mínimo de seleções"));
    await userEvent.type(within(editor).getByLabelText("Mínimo de seleções"), "2");
    await userEvent.click(
      within(editor).getByRole("button", { name: "Criar grupo de adicionais" }),
    );

    expect(await within(editor).findByText("O máximo não pode ser menor que o mínimo.")).toBeInTheDocument();
    expect(criacoes).toBe(0);
  });

  it("mantém o rascunho e apresenta erros de campo devolvidos pelo backend", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () => HttpResponse.json(cardapio),
      ),
      http.post(
        `${origemApi}/api/administracao/unidades/bh/categorias/`,
        () =>
          HttpResponse.json(
            {
              erro: {
                codigo: "VALIDACAO",
                mensagem: "Revise os campos.",
                campos: { nome: ["Já existe uma categoria com este nome."] },
              },
            },
            { status: 400 },
          ),
      ),
    );
    renderizarGestao();

    await userEvent.click(await screen.findByRole("button", { name: "Nova categoria" }));
    const editor = screen.getByRole("dialog", { name: "Nova categoria" });
    const nome = within(editor).getByLabelText("Nome");
    await userEvent.type(nome, "Cafés");
    await userEvent.click(within(editor).getByRole("button", { name: "Criar categoria" }));

    expect(await within(editor).findByText("Já existe uma categoria com este nome.")).toBeInTheDocument();
    expect(nome).toHaveValue("Cafés");
  });

  it("explica conflito de exclusão sem remover a categoria da leitura", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () => HttpResponse.json(cardapio),
      ),
      http.delete(
        `${origemApi}/api/administracao/unidades/bh/categorias/1/`,
        () =>
          HttpResponse.json(
            {
              erro: {
                codigo: "RECURSO_EM_USO",
                mensagem: "A categoria possui produtos.",
              },
            },
            { status: 409 },
          ),
      ),
    );
    renderizarGestao();

    await userEvent.click(
      await screen.findByRole("button", { name: "Excluir categoria Cafés" }),
    );
    expect(screen.getByText("Excluir a categoria “Cafés”?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Essa categoria ainda possui produtos",
    );
    expect(screen.getByText("Cafés")).toBeInTheDocument();
  });

  it("redireciona com retorno quando a sessão expira", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () =>
          HttpResponse.json(
            {
              erro: {
                codigo: "NAO_AUTENTICADO",
                mensagem: "Autenticação necessária.",
              },
            },
            { status: 401 },
          ),
      ),
    );
    renderizarGestao();

    await screen.findByText("Retomando seu acesso seguro…");
    expect(substitutos.substituirRota).toHaveBeenCalledWith(
      "/administracao/entrar?retorno=%2Fadministracao%2Fbh%2Fcardapio",
    );
  });

  it("fecha editores por Escape e devolve o foco à ação de origem", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () => HttpResponse.json(cardapio),
      ),
    );
    renderizarGestao();
    const acaoOrigem = await screen.findByRole("button", { name: "Nova categoria" });

    await userEvent.click(acaoOrigem);

    expect(screen.getByRole("dialog", { name: "Nova categoria" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveFocus();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Nova categoria" })).not.toBeInTheDocument();
    expect(acaoOrigem).toHaveFocus();
  });
});
