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
