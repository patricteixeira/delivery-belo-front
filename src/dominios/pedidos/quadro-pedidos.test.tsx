import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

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

beforeEach(() => servidor.use(http.get(`${origemApi}/api/administracao/unidades/:slug/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: false, impressao_automatica: false }))));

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

  it("destaca os atrasos para a equipe sem depender da estação",async()=>{
    servidor.use(http.get(origemApi+"/api/administracao/unidades/bh/pedidos/",()=>HttpResponse.json({...respostaFila([]),alertas:[{codigo:"impressao",mensagem:"BH-093 · Confira a comanda."}]})));
    renderizarQuadro("atendente");
    expect(await screen.findByText("BH-093 · Confira a comanda.")).toBeVisible();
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
    // Retirada: a entrega passa por "saiu para entrega" antes de concluir.
    let pedidos = [{ ...criarPedido("pronto"), tipo_entrega: "retirada" as const }];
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

  it("atendente marca pedido como pronto", async () => {
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () =>
        HttpResponse.json(respostaFila([criarPedido("em_preparo")])),
      ),
    );
    renderizarQuadro("atendente");

    expect(
      await screen.findByRole("button", {
        name: "Marcar como pronto o pedido BH-042",
      }),
    ).toBeEnabled();
  });

  it("mostra a raia de pedidos que saíram para entrega", async () => {
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () =>
        HttpResponse.json(respostaFila([criarPedido("saiu_para_entrega")])),
      ),
    );
    renderizarQuadro("atendente");

    const raia = await screen.findByRole("region", {
      name: "Pedidos que saíram para entrega",
    });
    expect(within(raia).getByText("Saíram para entrega")).toBeInTheDocument();
    expect(
      await within(raia).findByRole("button", {
        name: "Marcar como entregue o pedido BH-042",
      }),
    ).toHaveTextContent("Entregue");
  });

  it("pedido de entrega pronto sai para entrega em vez de concluir", async () => {
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () =>
        HttpResponse.json(respostaFila([criarPedido("pronto")])),
      ),
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ estado: "saiu_para_entrega" });
          return HttpResponse.json(criarPedido("saiu_para_entrega"));
        },
      ),
    );
    renderizarQuadro("atendente");

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Marcar saída para entrega do pedido BH-042",
      }),
    );

    expect(
      await screen.findByText("BH-042 saiu para entrega."),
    ).toBeInTheDocument();
  });

  it("desfazer devolve o pedido ao estado anterior na fila", async () => {
    let pedidos: PedidoAdministrativo[] = [
      {
        ...criarPedido("saiu_para_entrega"),
        transicao_desfazivel: {
          evento_id: 7,
          expira_em: new Date(Date.now() + 3_600_000).toISOString(),
          avisa_cliente: true,
        },
      },
    ];
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () =>
        HttpResponse.json(respostaFila(pedidos)),
      ),
      http.post(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/desfazer-transicao/`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ evento_id: 7 });
          pedidos = [criarPedido("pronto")];
          return HttpResponse.json(criarPedido("pronto"));
        },
      ),
    );
    renderizarQuadro("atendente");

    await userEvent.click(
      await screen.findByRole("button", { name: "Desfazer BH-042" }),
    );

    expect(
      await screen.findByText("BH-042 voltou para a etapa anterior. Nenhum aviso foi enviado."),
    ).toBeInTheDocument();
    const prontos = screen.getByRole("region", { name: "Pedidos prontos" });
    expect(await within(prontos).findByText("BH-042")).toBeInTheDocument();
  });

  it("prazo vencido no servidor explica e recarrega a fila", async () => {
    let consultas = 0;
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () => {
        consultas += 1;
        return HttpResponse.json(
          respostaFila([
            {
              ...criarPedido("saiu_para_entrega"),
              transicao_desfazivel: {
                evento_id: 7,
                expira_em: new Date(Date.now() + 3_600_000).toISOString(),
                avisa_cliente: true,
              },
            },
          ]),
        );
      }),
      http.post(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/desfazer-transicao/`,
        () =>
          HttpResponse.json(
            {
              erro: {
                codigo: "TRANSICAO_INVALIDA",
                mensagem: "O prazo para desfazer terminou ou o pedido já mudou.",
              },
            },
            { status: 409 },
          ),
      ),
    );
    renderizarQuadro("atendente");

    await userEvent.click(
      await screen.findByRole("button", { name: "Desfazer BH-042" }),
    );

    expect(
      await screen.findByText("O prazo para desfazer terminou. A fila foi atualizada."),
    ).toBeInTheDocument();
    await waitFor(() => expect(consultas).toBeGreaterThan(1));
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

describe("impressão térmica na operação", () => {
  let imprimir: ReturnType<typeof vi.spyOn>;
  let pedido: PedidoAdministrativo;
  let alterar: Mock<() => Promise<Response>>;

  beforeEach(() => {
    imprimir = vi.spyOn(window, "print").mockImplementation(() => {});
    pedido = criarPedido();
    alterar = vi.fn(async () => HttpResponse.json(pedido));
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    onlineManager.setOnline(true);
    servidor.use(
      http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () =>
        HttpResponse.json(respostaFila([pedido])),
      ),
      http.patch(`${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`, alterar),
    );
  });

  afterEach(() => imprimir.mockRestore());

  it("imprime o snapshot completo por botão sem alterar o pedido", async () => {
    renderizarQuadro();
    await userEvent.click(await screen.findByRole("button", { name: "Imprimir pedido BH-042" }));
    await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
    const comanda = screen.getByRole("article", { name: "Comanda BH-042" });
    expect(comanda).toHaveTextContent("Belô Café BH");
    expect(comanda).toHaveTextContent("Maria Silva");
    expect(comanda).toHaveTextContent("+5531999999999");
    expect(comanda).toHaveTextContent("Rua da Bahia, 100");
    expect(comanda).toHaveTextContent("Sala 2");
    expect(comanda).toHaveTextContent("30110-000");
    expect(comanda).toHaveTextContent("2 × Pão de queijo recheado");
    expect(comanda).toHaveTextContent("Sem cebola");
    expect(comanda).toHaveTextContent("Queijo extra");
    expect(comanda).toHaveTextContent("Entregar na recepção");
    expect(comanda).toHaveTextContent("TotalR$ 30,00");
    expect(comanda).toHaveTextContent("Documento não fiscal");
    expect(alterar).not.toHaveBeenCalled();
    act(() => window.dispatchEvent(new Event("afterprint")));
    expect(screen.queryByRole("article", { name: "Comanda BH-042" })).not.toBeInTheDocument();
  });

  it("aceite manual em outro painel encaminha a comanda à estação da cozinha", async () => {
    let liberar!: () => void;
    const espera = new Promise<void>((resolver) => { liberar = resolver; });
    alterar.mockImplementation(async () => {
      await espera;
      pedido = { ...pedido, estado: "em_preparo", observacoes: "Snapshot da resposta confirmada" };
      return HttpResponse.json(pedido);
    });
    renderizarQuadro();
    await userEvent.click(await screen.findByRole("button", { name: "Iniciar preparo do pedido BH-042" }));
    expect(imprimir).not.toHaveBeenCalled();
    liberar();
    await screen.findByText("BH-042 avançou para Em preparo.");
    await userEvent.click(screen.getByRole("button", { name: "Atualizar agora" }));
    expect(imprimir).not.toHaveBeenCalled();
  });

  it("não imprime quando o servidor rejeita o aceite", async () => {
    alterar.mockImplementation(async () => HttpResponse.json({ erro: { codigo: "TRANSICAO_INVALIDA", mensagem: "Pedido mudou" } }, { status: 409 }));
    renderizarQuadro();
    await userEvent.click(await screen.findByRole("button", { name: "Iniciar preparo do pedido BH-042" }));
    await screen.findByText("O pedido mudou em outro atendimento. A fila foi atualizada.");
    expect(imprimir).not.toHaveBeenCalled();
  });

  it("permite reimpressão explícita sem tomar o fechamento do diálogo como sucesso físico", async () => {
    renderizarQuadro();
    const botao = await screen.findByRole("button", { name: "Imprimir pedido BH-042" });
    await userEvent.click(botao);
    await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
    expect(botao).toBeDisabled();
    act(() => window.dispatchEvent(new Event("afterprint")));
    expect(screen.queryByText(/impresso com sucesso/i)).not.toBeInTheDocument();
    await userEvent.click(botao);
    await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(2));
    expect(alterar).not.toHaveBeenCalled();
  });

  it("preserva o pedido quando o navegador falha na impressão manual", async () => {
    imprimir.mockImplementation(() => { throw new Error("Impressão indisponível"); });
    alterar.mockImplementation(async () => {
      pedido = { ...pedido, estado: "em_preparo" };
      return HttpResponse.json(pedido);
    });
    renderizarQuadro();
    await userEvent.click(await screen.findByRole("button", { name: "Imprimir pedido BH-042" }));
    expect(await screen.findByText(/Não foi possível abrir a impressão de BH-042/)).toBeInTheDocument();
    expect(within(screen.getByLabelText("Pedidos confirmados")).getByText("BH-042")).toBeInTheDocument();
    expect(alterar).not.toHaveBeenCalled();
  });

  it("não oferece impressão de comanda para pedido ainda criado", async () => {
    pedido = criarPedido("criado");
    renderizarQuadro();
    await userEvent.click(screen.getByRole("button", { name: "Pedidos criados" }));
    await screen.findByText("BH-042");
    expect(screen.queryByRole("button", { name: "Imprimir pedido BH-042" })).not.toBeInTheDocument();
  });

  it("imprime retirada sem endereço e escapa observações recebidas", async () => {
    pedido = { ...pedido, tipo_entrega: "retirada", endereco: null, observacoes: '<script>alert("teste")</script>' };
    renderizarQuadro();
    await userEvent.click(await screen.findByRole("button", { name: "Imprimir pedido BH-042" }));
    await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
    const comanda = screen.getByRole("article", { name: "Comanda BH-042" });
    expect(comanda).toHaveTextContent("Retirada na unidade");
    expect(comanda).not.toHaveTextContent("Rua da Bahia");
    expect(comanda).toHaveTextContent('<script>alert("teste")</script>');
    expect(comanda.querySelector("script")).toBeNull();
  });

  it("remove a comanda ao sair do painel e não persiste dados pessoais", async () => {
    const gravarLocal = vi.spyOn(Storage.prototype, "setItem");
    const { unmount } = renderizarQuadro();
    await userEvent.click(await screen.findByRole("button", { name: "Imprimir pedido BH-042" }));
    await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
    unmount();
    expect(screen.queryByRole("article", { name: "Comanda BH-042" })).not.toBeInTheDocument();
    expect(gravarLocal).not.toHaveBeenCalled();
    gravarLocal.mockRestore();
  });

  it("descarta a impressão pendente ao perder acesso e não repete quando a consulta se recupera", async () => {
    renderizarQuadro();
    await userEvent.click(await screen.findByRole("button", { name: "Imprimir pedido BH-042" }));
    await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
    servidor.use(http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () =>
      HttpResponse.json({ erro: { codigo: "SEM_PERMISSAO", mensagem: "Sem vínculo" } }, { status: 403 }),
    ));
    await userEvent.click(screen.getByRole("button", { name: "Atualizar agora" }));
    await screen.findByText("Seu vínculo não permite consultar esta fila.");
    expect(screen.queryByRole("article", { name: "Comanda BH-042" })).not.toBeInTheDocument();
    servidor.use(http.get(`${origemApi}/api/administracao/unidades/bh/pedidos/`, () => HttpResponse.json(respostaFila([pedido]))));
    await userEvent.click(screen.getByRole("button", { name: "Atualizar agora" }));
    await screen.findByRole("button", { name: "Imprimir pedido BH-042" });
    // A consulta recuperada deve liberar uma nova tentativa explícita, sem redespacho.
    await waitFor(() => expect(screen.getByRole("button", { name: "Imprimir pedido BH-042" })).toBeEnabled());
    expect(imprimir).toHaveBeenCalledTimes(1);
  });
});
