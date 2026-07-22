import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PortaAdministracao } from "@/dominios/unidades/porta-administracao";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";

const substitutos = vi.hoisted(() => ({
  consultarSessao: vi.fn(),
  sair: vi.fn(),
  substituirRota: vi.fn(),
}));

vi.mock("@/dominios/autenticacao/api-autenticacao", () => ({
  consultarSessao: substitutos.consultarSessao,
  sair: substitutos.sair,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: substitutos.substituirRota }),
}));

const contextoSessao = {
  usuario: {
    id: 7,
    nome_usuario: "maria",
    nome_completo: "Maria Silva",
    email: "maria@exemplo.com.br",
  },
  unidades: [
    {
      id: 1,
      nome: "Belô Café BH",
      slug: "bh",
      papel: "gerente_unidade" as const,
    },
    {
      id: 2,
      nome: "Belô Café Savassi",
      slug: "savassi",
      papel: "atendente" as const,
    },
  ],
};

function renderizarPainel() {
  const clienteConsultas = criarClienteConsultas();
  render(
    <QueryClientProvider client={clienteConsultas}>
      <PortaAdministracao />
    </QueryClientProvider>,
  );
  return clienteConsultas;
}

describe("retomada e saída da sessão", () => {
  beforeEach(() => {
    substitutos.consultarSessao.mockReset();
    substitutos.sair.mockReset();
    substitutos.substituirRota.mockReset();
  });

  it("retoma a sessão e apresenta somente os vínculos publicados", async () => {
    substitutos.consultarSessao.mockResolvedValue(contextoSessao);

    renderizarPainel();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Escolha a unidade",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Belô Café BH")).toBeInTheDocument();
    expect(screen.getByText("Gerente de unidade")).toBeInTheDocument();
    expect(screen.getByText("Belô Café Savassi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair" })).toBeEnabled();
  });

  it("limpa o contexto e conduz à entrada quando a sessão expirou", async () => {
    substitutos.consultarSessao.mockRejectedValue(
      new ErroApi({
        status: 401,
        codigo: "NAO_AUTENTICADO",
        mensagem: "Autenticação necessária.",
      }),
    );
    const clienteConsultas = renderizarPainel();
    clienteConsultas.setQueryData(["pedidos", "bh"], {
      dado: "sensível",
    });

    await waitFor(() =>
      expect(substitutos.substituirRota).toHaveBeenCalledWith(
        "/administracao/entrar?retorno=%2Fadministracao",
      ),
    );
    expect(clienteConsultas.getQueryData(["pedidos", "bh"])).toBeUndefined();
  });

  it("preserva a sessão quando a API informa falta de permissão", async () => {
    substitutos.consultarSessao.mockRejectedValue(
      new ErroApi({
        status: 403,
        codigo: "SEM_PERMISSAO",
        mensagem: "Permissão insuficiente.",
      }),
    );

    renderizarPainel();

    expect(
      await screen.findByRole("alert", { name: "Acesso restrito" }),
    ).toHaveTextContent("Sua sessão continua ativa");
    expect(substitutos.substituirRota).not.toHaveBeenCalled();
  });

  it("só conclui a saída depois da resposta e remove todo o cache", async () => {
    const pessoa = userEvent.setup();
    let confirmarSaida!: () => void;
    substitutos.consultarSessao.mockResolvedValue(contextoSessao);
    substitutos.sair.mockReturnValue(
      new Promise<void>((resolver) => {
        confirmarSaida = resolver;
      }),
    );
    const clienteConsultas = renderizarPainel();
    clienteConsultas.setQueryData(["pedidos", "bh"], {
      dado: "sensível",
    });
    const botaoSair = await screen.findByRole("button", { name: "Sair" });

    await pessoa.click(botaoSair);

    expect(screen.getByRole("button", { name: "Saindo…" })).toBeDisabled();
    expect(substitutos.substituirRota).not.toHaveBeenCalled();
    confirmarSaida();

    await waitFor(() =>
      expect(substitutos.substituirRota).toHaveBeenCalledWith(
        "/administracao/entrar?saida=confirmada",
      ),
    );
    expect(clienteConsultas.getQueryData(["pedidos", "bh"])).toBeUndefined();
    expect(clienteConsultas.getQueryData(["sessao"])).toBeUndefined();
  });

  it("não apresenta sucesso falso quando a saída falha", async () => {
    const pessoa = userEvent.setup();
    substitutos.consultarSessao.mockResolvedValue(contextoSessao);
    substitutos.sair.mockRejectedValue(new TypeError("rede"));

    renderizarPainel();
    await pessoa.click(await screen.findByRole("button", { name: "Sair" }));

    expect(
      await screen.findByRole("alert", {
        name: "Não foi possível sair",
      }),
    ).toHaveTextContent("Sua sessão ainda pode estar ativa.");
    expect(substitutos.substituirRota).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Tentar sair novamente" })).toBeEnabled();
  });
});
