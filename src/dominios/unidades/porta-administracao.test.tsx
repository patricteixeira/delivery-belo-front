import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PortaAdministracao } from "@/dominios/unidades/porta-administracao";
import type { ContextoSessao } from "@/dominios/autenticacao/tipos";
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

const usuario = {
  id: 7,
  nome_usuario: "maria",
  nome_completo: "Maria Silva",
  email: "maria@exemplo.com.br",
};

const unidadeBh = {
  id: 1,
  nome: "Belô Café BH",
  slug: "bh",
  papel: "gerente_unidade" as const,
};

const unidadeSavassi = {
  id: 2,
  nome: "Belô Café Savassi",
  slug: "savassi",
  papel: "atendente" as const,
};

function renderizarPorta(sessao: ContextoSessao) {
  substitutos.consultarSessao.mockResolvedValue(sessao);
  const clienteConsultas = criarClienteConsultas();

  render(
    <QueryClientProvider client={clienteConsultas}>
      <PortaAdministracao />
    </QueryClientProvider>,
  );
}

describe("entrada no contexto de unidade", () => {
  beforeEach(() => {
    substitutos.consultarSessao.mockReset();
    substitutos.sair.mockReset();
    substitutos.substituirRota.mockReset();
  });

  it("abre Marketing como única área do perfil de marketing", async () => {
    renderizarPorta({ usuario, unidades: [{ ...unidadeBh, papel: "marketing" }] });
    await waitFor(() => expect(substitutos.substituirRota).toHaveBeenCalledWith(
      "/administracao/bh/marketing",
    ));
  });

  it("encaminha diretamente para os pedidos quando existe uma única unidade", async () => {
    renderizarPorta({ usuario, unidades: [unidadeBh] });

    await waitFor(() =>
      expect(substitutos.substituirRota).toHaveBeenCalledWith(
        "/administracao/bh/pedidos",
      ),
    );
  });

  it("pede uma escolha explícita quando existem várias unidades", async () => {
    renderizarPorta({ usuario, unidades: [unidadeBh, unidadeSavassi] });

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Escolha a unidade",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Belô Café BH.*Gerente de unidade/ }),
    ).toHaveAttribute("href", "/administracao/bh/pedidos");
    expect(
      screen.getByRole("link", { name: /Belô Café Savassi.*Atendimento/ }),
    ).toHaveAttribute("href", "/administracao/savassi/pedidos");
    expect(substitutos.substituirRota).not.toHaveBeenCalled();
  });

  it("explica a ausência de acesso quando não existe unidade ativa", async () => {
    renderizarPorta({ usuario, unidades: [] });

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Nenhuma unidade disponível",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Sua conta está ativa, mas não possui vínculo operacional vigente\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair" })).toBeEnabled();
  });
});
