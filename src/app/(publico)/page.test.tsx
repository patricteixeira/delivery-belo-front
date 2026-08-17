import { render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import PaginaEntrada from "@/app/(publico)/page";
import { servidor } from "@/testes/msw/servidor";

const ORIGEM = "http://127.0.0.1:8000";

const EXPEDIENTE = Array.from({ length: 7 }, (_, dia_semana) => ({
  dia_semana,
  abre: "08:00",
  fecha: "22:00",
}));

const SAVASSI = {
  nome: "Belô Café Savassi",
  slug: "bh",
  endereco: {
    cep: "30140-071",
    logradouro: "Rua Antônio de Albuquerque",
    numero: "123",
    bairro: "Savassi",
    cidade: "Belo Horizonte",
    complemento: "",
  },
  horarios_funcionamento: EXPEDIENTE,
  aberto_agora: true,
};

const JARDINS = {
  nome: "Belô Café Jardins",
  slug: "sp",
  endereco: {},
  horarios_funcionamento: EXPEDIENTE,
  aberto_agora: false,
};

function prepararUnidades(unidades: unknown[]) {
  servidor.use(
    http.get(`${ORIGEM}/api/unidades/`, () => HttpResponse.json({ unidades })),
  );
}

async function renderizarEntrada() {
  return render(await PaginaEntrada());
}

describe("entrada editorial", () => {
  it("apresenta as casas devolvidas pela API", async () => {
    prepararUnidades([SAVASSI, JARDINS]);
    await renderizarEntrada();

    expect(
      screen.getByRole("heading", { name: "Belô Café Savassi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Belô Café Jardins" }),
    ).toBeInTheDocument();
  });

  it("liga cada casa ao seu cardápio", async () => {
    prepararUnidades([SAVASSI, JARDINS]);
    await renderizarEntrada();

    const artigo = screen.getByRole("article", { name: "Belô Café Savassi" });

    expect(within(artigo).getByRole("link")).toHaveAttribute("href", "/bh");
  });

  it("mostra o endereço vindo da API e a apresentação editorial", async () => {
    prepararUnidades([SAVASSI]);
    await renderizarEntrada();

    const artigo = screen.getByRole("article", { name: "Belô Café Savassi" });

    expect(artigo.textContent).toContain("Rua Antônio de Albuquerque");
    expect(artigo.textContent).toContain("Savassi");
    expect(artigo.textContent).toContain("casa de origem");
  });

  it("omite o endereço quando a casa ainda não informou", async () => {
    prepararUnidades([JARDINS]);
    await renderizarEntrada();

    const artigo = screen.getByRole("article", { name: "Belô Café Jardins" });

    expect(within(artigo).queryByText(/Onde/)).toBeNull();
  });

  it("informa aberta ou fechada em texto, não apenas por cor", async () => {
    prepararUnidades([SAVASSI, JARDINS]);
    await renderizarEntrada();

    expect(
      screen.getByRole("article", { name: "Belô Café Savassi" }).textContent,
    ).toMatch(/Aberta agora/);
    expect(
      screen.getByRole("article", { name: "Belô Café Jardins" }).textContent,
    ).toMatch(/Fechada agora/);
  });

  it("expõe um único título de nível 1", async () => {
    prepararUnidades([SAVASSI, JARDINS]);
    await renderizarEntrada();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("mostra vazio legítimo quando nenhuma casa está ativa", async () => {
    prepararUnidades([]);
    await renderizarEntrada();

    expect(screen.getByText(/nenhuma casa disponível/i)).toBeInTheDocument();
  });

  it("não oferece nenhum caminho para capacidade inexistente", async () => {
    prepararUnidades([SAVASSI]);
    await renderizarEntrada();

    expect(screen.queryByRole("link", { name: /checkout|pagamento/i })).toBeNull();
  });
});
