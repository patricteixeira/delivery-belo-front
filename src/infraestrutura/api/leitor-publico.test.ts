import { describe, expect, it, vi } from "vitest";

import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { lerRecursoPublico } from "@/infraestrutura/api/leitor-publico";

const ORIGEM = "http://127.0.0.1:8000";

function respostaJson(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("leitura pública", () => {
  it("busca o caminho na origem do servidor e devolve o JSON", async () => {
    const buscar = vi.fn().mockResolvedValue(respostaJson({ nome: "Belô Café BH" }));

    const dados = await lerRecursoPublico<{ nome: string }>(
      "/api/unidades/bh/informacoes/",
      { buscar, origem: ORIGEM },
    );

    expect(dados).toEqual({ nome: "Belô Café BH" });
    expect(String(buscar.mock.calls[0]?.[0])).toBe(
      `${ORIGEM}/api/unidades/bh/informacoes/`,
    );
  });

  it("aplica revalidação e nunca envia credenciais nem CSRF", async () => {
    const buscar = vi.fn().mockResolvedValue(respostaJson({}));

    await lerRecursoPublico("/api/unidades/bh/cardapio/", {
      buscar,
      origem: ORIGEM,
      revalidarSegundos: 60,
    });

    const opcoes = buscar.mock.calls[0]?.[1] as RequestInit & {
      next?: { revalidate: number };
    };

    expect(opcoes.next).toEqual({ revalidate: 60 });
    expect(opcoes.credentials).toBeUndefined();
    expect(new Headers(opcoes.headers).has("X-CSRFToken")).toBe(false);
  });

  it("declara no-store quando não há revalidação, para não virar página estática", async () => {
    const buscar = vi.fn().mockResolvedValue(respostaJson({}));

    await lerRecursoPublico("/api/unidades/", { buscar, origem: ORIGEM });

    const opcoes = buscar.mock.calls[0]?.[1] as RequestInit & {
      next?: { revalidate: number };
    };

    expect(opcoes.cache).toBe("no-store");
    expect(opcoes.next).toBeUndefined();
  });

  it("não declara no-store quando há revalidação", async () => {
    const buscar = vi.fn().mockResolvedValue(respostaJson({}));

    await lerRecursoPublico("/api/unidades/bh/cardapio/", {
      buscar,
      origem: ORIGEM,
      revalidarSegundos: 60,
    });

    expect((buscar.mock.calls[0]?.[1] as RequestInit).cache).toBeUndefined();
  });

  it("normaliza o envelope de erro do backend", async () => {
    const buscar = vi.fn().mockResolvedValue(
      respostaJson(
        { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Recurso não encontrado." } },
        404,
      ),
    );

    await expect(
      lerRecursoPublico("/api/unidades/xx/cardapio/", { buscar, origem: ORIGEM }),
    ).rejects.toMatchObject({ status: 404, codigo: "NAO_ENCONTRADO" });
  });

  it("usa erro seguro quando o corpo não traz envelope", async () => {
    const buscar = vi.fn().mockResolvedValue(new Response("falha", { status: 500 }));

    const erro = await lerRecursoPublico("/api/unidades/bh/cardapio/", {
      buscar,
      origem: ORIGEM,
    }).catch((causa: unknown) => causa);

    expect(erro).toBeInstanceOf(ErroApi);
    expect((erro as ErroApi).codigo).toBe("FALHA_INESPERADA");
  });

  it("recusa caminho que não começa com barra", async () => {
    await expect(
      lerRecursoPublico("api/unidades/bh/cardapio/", {
        buscar: vi.fn(),
        origem: ORIGEM,
      }),
    ).rejects.toThrow("O caminho da API deve começar com '/'.");
  });
});
