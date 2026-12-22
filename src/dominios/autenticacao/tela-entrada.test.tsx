import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TelaEntrada } from "@/dominios/autenticacao/tela-entrada";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";

const substitutos = vi.hoisted(() => ({
  prepararCsrf: vi.fn(),
  entrar: vi.fn(),
  consultarSessao: vi.fn(),
  substituirRota: vi.fn(),
}));

vi.mock("@/dominios/autenticacao/api-autenticacao", () => ({
  prepararCsrf: substitutos.prepararCsrf,
  entrar: substitutos.entrar,
  consultarSessao: substitutos.consultarSessao,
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
  ],
};

function renderizarEntrada(retorno = "/administracao") {
  const clienteConsultas = criarClienteConsultas();
  render(
    <QueryClientProvider client={clienteConsultas}>
      <TelaEntrada retorno={retorno} />
    </QueryClientProvider>,
  );
  return clienteConsultas;
}

describe("tela de entrada", () => {
  beforeEach(() => {
    substitutos.prepararCsrf.mockReset();
    substitutos.entrar.mockReset();
    substitutos.consultarSessao.mockReset();
    substitutos.substituirRota.mockReset();
  });

  it("só habilita a entrada depois de preparar o CSRF", async () => {
    let concluirPreparacao!: () => void;
    substitutos.prepararCsrf.mockReturnValue(
      new Promise<void>((resolver) => {
        concluirPreparacao = resolver;
      }),
    );

    renderizarEntrada();

    const botaoEntrar = screen.getByRole("button", { name: "Entrar" });
    const identificador = screen.getByRole("textbox", { name: "Identificador" });
    const senha = screen.getByLabelText("Senha");
    expect(botaoEntrar).toBeDisabled();
    expect(identificador).toBeDisabled();
    expect(senha).toBeDisabled();
    expect(screen.getByText("Protegendo sua entrada…")).toBeInTheDocument();

    concluirPreparacao();

    await waitFor(() => {
      expect(botaoEntrar).toBeEnabled();
      expect(identificador).toBeEnabled();
      expect(senha).toBeEnabled();
    });
  });

  it("oferece recuperação quando não consegue preparar o CSRF", async () => {
    const pessoa = userEvent.setup();
    substitutos.prepararCsrf
      .mockRejectedValueOnce(new TypeError("rede"))
      .mockResolvedValueOnce(undefined);

    renderizarEntrada();

    expect(
      await screen.findByText("Não foi possível proteger esta entrada."),
    ).toBeInTheDocument();
    await pessoa.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled(),
    );
    expect(substitutos.prepararCsrf).toHaveBeenCalledTimes(2);
  });

  it("entra, confirma a sessão rotacionada e preserva um retorno seguro", async () => {
    const pessoa = userEvent.setup();
    substitutos.prepararCsrf.mockResolvedValue(undefined);
    substitutos.entrar.mockResolvedValue(contextoSessao);
    substitutos.consultarSessao.mockResolvedValue(contextoSessao);
    const clienteConsultas = renderizarEntrada(
      "/administracao/bh/pedidos",
    );

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled(),
    );
    await pessoa.type(
      screen.getByRole("textbox", { name: "Identificador" }),
      "maria",
    );
    await pessoa.type(screen.getByLabelText("Senha"), "segredo");
    await pessoa.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() =>
      expect(substitutos.substituirRota).toHaveBeenCalledWith(
        "/administracao/bh/pedidos",
      ),
    );
    expect(substitutos.entrar).toHaveBeenCalledWith({
      identificador: "maria",
      senha: "segredo",
    });
    expect(substitutos.consultarSessao).toHaveBeenCalledTimes(1);
    expect(clienteConsultas.getQueryData(["sessao"])).toEqual(contextoSessao);
  });

  it("leva o perfil marketing à sua aba mesmo com retorno antigo da cozinha", async () => {
    const pessoa = userEvent.setup();
    const sessao = {
      ...contextoSessao,
      unidades: [{ ...contextoSessao.unidades[0], papel: "marketing" }],
    };
    substitutos.prepararCsrf.mockResolvedValue(undefined);
    substitutos.entrar.mockResolvedValue(sessao);
    substitutos.consultarSessao.mockResolvedValue(sessao);
    renderizarEntrada("/administracao/bh/cozinha");
    const entrar = screen.getByRole("button", { name: "Entrar" });
    await waitFor(() => expect(entrar).toBeEnabled());
    await pessoa.type(screen.getByRole("textbox", { name: "Identificador" }), "marketing");
    await pessoa.type(screen.getByLabelText("Senha"), "teste");
    await pessoa.click(entrar);
    await waitFor(() => expect(substitutos.substituirRota).toHaveBeenCalledWith(
      "/administracao/bh/marketing",
    ));
  });

  it("não enumera conta quando as credenciais são recusadas", async () => {
    const pessoa = userEvent.setup();
    substitutos.prepararCsrf.mockResolvedValue(undefined);
    substitutos.entrar.mockRejectedValue(
      new ErroApi({
        status: 401,
        codigo: "CREDENCIAIS_INVALIDAS",
        mensagem: "Credenciais inválidas.",
      }),
    );
    renderizarEntrada();

    const identificador = screen.getByRole("textbox", {
      name: "Identificador",
    });
    const senha = screen.getByLabelText("Senha");
    await waitFor(() => expect(identificador).toBeEnabled());
    await pessoa.type(identificador, "maria");
    await pessoa.type(senha, "incorreta");
    await pessoa.click(screen.getByRole("button", { name: "Entrar" }));

    expect(
      await screen.findByRole("alert", {
        name: "Não foi possível entrar",
      }),
    ).toHaveTextContent("Identificador ou senha inválidos.");
    expect(identificador).toHaveValue("maria");
    expect(senha).toHaveValue("incorreta");
    expect(substitutos.substituirRota).not.toHaveBeenCalled();
  });

  it("renova a preparação após CSRF inválido sem repetir o login", async () => {
    const pessoa = userEvent.setup();
    substitutos.prepararCsrf.mockResolvedValue(undefined);
    substitutos.entrar.mockRejectedValue(
      new ErroApi({
        status: 403,
        codigo: "CSRF_INVALIDO",
        mensagem: "Token CSRF inválido.",
      }),
    );
    renderizarEntrada();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled(),
    );
    await pessoa.type(
      screen.getByRole("textbox", { name: "Identificador" }),
      "maria",
    );
    await pessoa.type(screen.getByLabelText("Senha"), "segredo");
    await pessoa.click(screen.getByRole("button", { name: "Entrar" }));

    expect(
      await screen.findByText(
        "A proteção da sessão foi renovada. Envie os dados novamente.",
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(substitutos.prepararCsrf).toHaveBeenCalledTimes(2),
    );
    expect(substitutos.entrar).toHaveBeenCalledTimes(1);
  });

  it("bloqueia uma repetição imediata quando o limite é excedido", async () => {
    const pessoa = userEvent.setup();
    substitutos.prepararCsrf.mockResolvedValue(undefined);
    substitutos.entrar.mockRejectedValue(
      new ErroApi({
        status: 429,
        codigo: "LIMITE_EXCEDIDO",
        mensagem: "Limite de tentativas excedido.",
      }),
    );
    renderizarEntrada();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled(),
    );
    await pessoa.type(
      screen.getByRole("textbox", { name: "Identificador" }),
      "maria",
    );
    await pessoa.type(screen.getByLabelText("Senha"), "segredo");
    await pessoa.click(screen.getByRole("button", { name: "Entrar" }));

    expect(
      await screen.findByText(
        "Muitas tentativas seguidas. Aguarde antes de tentar novamente.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeDisabled();
  });
});
