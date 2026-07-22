import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import {
  ProvedorUnidadeAtual,
} from "@/dominios/unidades/contexto-unidade";
import {
  INTERVALO_ATUALIZACAO_FILA_MS,
  obterIntervaloAtualizacaoFila,
  QuadroPedidos,
} from "@/dominios/pedidos/quadro-pedidos";
import type { EstadoPedido, PedidoAdministrativo } from "@/dominios/pedidos/tipos";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";

const substitutos = vi.hoisted(() => ({ substituirRota: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: substitutos.substituirRota }),
}));

const origemApi = "http://127.0.0.1:8000";

function criarPedido(
  estado: EstadoPedido = "confirmado",
): PedidoAdministrativo {
  return {
    id: 42,
    numero: "BH-042",
    estado,
    tipo_entrega: "entrega",
    cliente: { nome: "Maria Silva", telefone: "+5531999999999" },
    endereco: {
      cep: "30110-000",
      logradouro: "Rua da Bahia",
      numero: "100",
      complemento: "Sala 2",
      bairro: "Centro",
      cidade: "Belo Horizonte",
    },
    observacoes: "Entregar na recepção",
    valores: {
      subtotal: "30.00",
      desconto: "0.00",
      taxa_entrega: "0.00",
      total: "30.00",
    },
    tempo_estimado_min: 20,
    itens: [
      {
        id: 81,
        nome: "Pão de queijo recheado",
        preco_unitario: "12.00",
        quantidade: 2,
        observacao: "Sem cebola",
        adicionais: [
          { id: 95, nome: "Queijo extra", acrescimo_preco: "3.00" },
        ],
      },
    ],
    criado_em: "2026-07-14T12:30:00-03:00",
    atualizado_em: "2026-07-14T12:31:00-03:00",
  };
}

function renderizarQuadro(papel: PapelUnidade = "gerente_unidade") {
  const clienteConsultas = criarClienteConsultas();
  return render(
    <QueryClientProvider client={clienteConsultas}>
      <ProvedorUnidadeAtual
        unidade={{ id: 1, nome: "Belô Café BH", slug: "bh", papel }}
      >
        <QuadroPedidos />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>,
  );
}

function respostaFila(pedidos: PedidoAdministrativo[]) {
  return {
    unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
    pedidos,
  };
}

describe("quadro operacional de pedidos", () => {
  beforeEach(() => {
    substitutos.substituirRota.mockReset();
    process.env.NEXT_PUBLIC_ORIGEM_API = origemApi;
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
    onlineManager.setOnline(true);
    window.dispatchEvent(new Event("online"));
    document.cookie = "csrftoken=token-atual; path=/";
  });

  it("mantém a estrutura durante o carregamento e apresenta as três raias com snapshots", async () => {
    let liberarResposta!: () => void;
    const espera = new Promise<void>((resolver) => {
      liberarResposta = resolver;
    });
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        async () => {
          await espera;
          return HttpResponse.json(respostaFila([criarPedido()]));
        },
      ),
    );

    renderizarQuadro();

    expect(
      screen.getByRole("status", { name: "Carregando fila de pedidos" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Confirmados" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Em preparo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Prontos" })).toBeInTheDocument();

    liberarResposta();

    expect(await screen.findByText("BH-042")).toBeInTheDocument();
    expect(screen.getAllByText("2 × Pão de queijo recheado").length).toBeGreaterThan(0);
    expect(screen.getAllByText("R$ 30,00").length).toBeGreaterThan(0);
    await userEvent.click(
      screen.getByText("Ver detalhes do pedido BH-042"),
    );
    expect(screen.getByText("Maria Silva")).toBeInTheDocument();
    expect(screen.getByText(/Rua da Bahia, 100/)).toBeInTheDocument();
    expect(screen.getByText("Queijo extra (+ R$ 3,00)")).toBeInTheDocument();
    expect(screen.getByText("Entregar na recepção")).toBeInTheDocument();
  });

  it("aguarda a API antes de mover somente o pedido afetado", async () => {
    let estado: EstadoPedido = "confirmado";
    let liberarMutacao!: () => void;
    const espera = new Promise<void>((resolver) => {
      liberarMutacao = resolver;
    });
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        () => HttpResponse.json(respostaFila([criarPedido(estado)])),
      ),
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`,
        async ({ request }) => {
          expect(request.headers.get("X-CSRFToken")).toBe("token-atual");
          expect(await request.json()).toEqual({ estado: "em_preparo" });
          await espera;
          estado = "em_preparo";
          return HttpResponse.json(criarPedido(estado));
        },
      ),
    );
    renderizarQuadro();
    const botao = await screen.findByRole("button", {
      name: "Iniciar preparo do pedido BH-042",
    });

    await userEvent.click(botao);

    expect(botao).toBeDisabled();
    expect(screen.getByText("BH-042")).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Pedidos confirmados")).getByText("BH-042"),
    ).toBeInTheDocument();

    liberarMutacao();

    expect(
      await within(screen.getByLabelText("Pedidos em preparo")).findByText("BH-042"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "BH-042 avançou para Em preparo",
    );
  });

  it("pede confirmação antes de concluir e só então retira o pedido da fila", async () => {
    let pedidos = [criarPedido("pronto")];
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        () => HttpResponse.json(respostaFila(pedidos)),
      ),
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ estado: "concluido" });
          pedidos = [];
          return HttpResponse.json(criarPedido("concluido"));
        },
      ),
    );
    renderizarQuadro();

    await userEvent.click(
      await screen.findByRole("button", { name: "Concluir pedido BH-042" }),
    );

    expect(screen.getByText("Retirar BH-042 da fila operacional?")).toBeInTheDocument();
    expect(screen.getByText("BH-042")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar conclusão" }),
    );

    expect(
      await screen.findByText("Nenhum pedido aguardando ação"),
    ).toBeInTheDocument();
    expect(screen.queryByText("BH-042")).not.toBeInTheDocument();
  });

  it("filtra criados e exige motivo para o cancelamento de gerente", async () => {
    let cancelado = false;
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        ({ request }) => {
          const estado = new URL(request.url).searchParams.get("estado");
          return HttpResponse.json(
            respostaFila(estado === "criado" && !cancelado ? [criarPedido("criado")] : []),
          );
        },
      ),
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`,
        async ({ request }) => {
          expect(await request.json()).toEqual({
            estado: "cancelado",
            motivo: "Cliente desistiu",
          });
          cancelado = true;
          return HttpResponse.json(criarPedido("cancelado"));
        },
      ),
    );
    renderizarQuadro();

    await userEvent.click(screen.getByRole("button", { name: "Pedidos criados" }));
    expect(await screen.findByText("BH-042")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Cancelar pedido BH-042" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento" }),
    );

    expect(screen.getByText("Informe o motivo do cancelamento.")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Motivo do cancelamento"), "Cliente desistiu");
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento" }),
    );

    expect(await screen.findByText("Nenhum pedido criado no momento")).toBeInTheDocument();
  });

  it("permite ao atendente consultar criados sem oferecer cancelamento", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        ({ request }) =>
          HttpResponse.json(
            respostaFila(
              new URL(request.url).searchParams.get("estado") === "criado"
                ? [criarPedido("criado")]
                : [],
            ),
          ),
      ),
    );
    renderizarQuadro("atendente");

    await userEvent.click(screen.getByRole("button", { name: "Pedidos criados" }));

    expect(await screen.findByText("BH-042")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancelar pedido BH-042" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("A confirmação depende do pagamento online.")).toBeInTheDocument();
  });

  it("preserva a leitura e bloqueia mutações enquanto estiver offline", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        () => HttpResponse.json(respostaFila([criarPedido()])),
      ),
    );
    renderizarQuadro();
    const botao = await screen.findByRole("button", {
      name: "Iniciar preparo do pedido BH-042",
    });

    act(() => {
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        value: false,
      });
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sem conexão. A fila pode estar desatualizada",
    );
    expect(botao).toBeDisabled();
    expect(screen.getByText("BH-042")).toBeInTheDocument();
  });

  it("explica conflitos, mantém o cartão conhecido e solicita uma nova leitura", async () => {
    let houveConflito = false;
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        () => {
          return HttpResponse.json(
            respostaFila([criarPedido(houveConflito ? "em_preparo" : "confirmado")]),
          );
        },
      ),
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`,
        () => {
          houveConflito = true;
          return HttpResponse.json(
            {
              erro: {
                codigo: "TRANSICAO_INVALIDA",
                mensagem: "Transição de estado não permitida.",
              },
            },
            { status: 409 },
          );
        },
      ),
    );
    renderizarQuadro();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Iniciar preparo do pedido BH-042",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O pedido mudou em outro atendimento. A fila foi atualizada.",
    );
    expect(
      await within(screen.getByLabelText("Pedidos em preparo")).findByText("BH-042"),
    ).toBeInTheDocument();
  });

  it("redireciona com retorno quando a sessão expira durante a fila", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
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
    renderizarQuadro();

    await screen.findByText("Retomando seu acesso seguro…");

    expect(substitutos.substituirRota).toHaveBeenCalledWith(
      "/administracao/entrar?retorno=%2Fadministracao%2Fbh%2Fpedidos",
    );
  });

  it("só programa polling de dez segundos quando a aba está visível e online", () => {
    expect(INTERVALO_ATUALIZACAO_FILA_MS).toBe(10_000);
    expect(obterIntervaloAtualizacaoFila(true, true)).toBe(10_000);
    expect(obterIntervaloAtualizacaoFila(false, true)).toBe(false);
    expect(obterIntervaloAtualizacaoFila(true, false)).toBe(false);
  });
});
