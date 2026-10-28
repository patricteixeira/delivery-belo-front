import { describe, expect, it, vi } from "vitest";
import { consultarPedidoBh, solicitarVinculoWhatsapp } from "./api-acompanhamento";

const codigo = "a".repeat(24);
const resposta = {
  codigo_publico: codigo, numero: "BH-001", estado: "confirmado", tipo_entrega: "retirada",
  subtotal: "20.00", taxa_entrega: "0.00", total: "20.00", tempo_estimado_min: 30,
  pagamento: { estado: "aprovado", valor: "20.00", copia_e_cola: "privado", expira_em: "2026-09-21T20:00:00Z" },
};

describe("consulta do pedido de BH", () => {
  it("mantém a autenticação HTTP da mesma origem na homologação", async () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "homologacao");
    try {
      const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json(resposta));
      await consultarPedidoBh(codigo, new AbortController().signal, buscar);
      expect(buscar.mock.calls[0]![1]?.credentials).toBe("same-origin");
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("consulta a unidade sem cookies, cache ou referência da página e respeita cancelamento", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json(resposta));
    const controle = new AbortController();
    const pedido = await consultarPedidoBh(codigo, controle.signal, buscar);
    const [url, opcoes] = buscar.mock.calls[0]!;
    expect(String(url)).toBe(`http://127.0.0.1:8000/api/unidades/bh/pedidos/${codigo}/`);
    expect(opcoes).toMatchObject({ method: "GET", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", signal: controle.signal });
    expect(pedido.pagamento).toEqual({ estado: "aprovado" });
    expect(pedido).not.toHaveProperty("codigo_publico");
  });

  it.each(["1", "../privado", "a".repeat(65)])("rejeita código inválido antes da rede: %s", async (invalido) => {
    const buscar = vi.fn<typeof fetch>();
    await expect(consultarPedidoBh(invalido, new AbortController().signal, buscar)).rejects.toMatchObject({ status: 404 });
    expect(buscar).not.toHaveBeenCalled();
  });

  it("distingue pedido não encontrado sem repassar o corpo do servidor", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response("dado interno", { status: 404 }));
    await expect(consultarPedidoBh(codigo, new AbortController().signal, buscar)).rejects.toMatchObject({ status: 404 });
  });

  it.each([{ estado: "desconhecido" }, { total: "NaN" }, { pagamento: { estado: "inventado" } }])("não apresenta uma resposta incompatível como válida (%j)", async (alteracao) => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ...resposta, ...alteracao }));
    await expect(consultarPedidoBh(codigo, new AbortController().signal, buscar)).rejects.toThrow();
  });
});

describe("vínculo do pedido com o WhatsApp", () => {
  const destino = "https://wa.me/5531990971329?text=Quero%20acompanhar%20o%20pedido%20BH-001%20%C2%B7%20c%C3%B3digo%20ABCD2345";

  it("pede o código com CSRF e cookies da mesma origem", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ url: destino }, { status: 201 }));

    const resultado = await solicitarVinculoWhatsapp(codigo, buscar);

    const [url, opcoes] = buscar.mock.calls[0]!;
    expect(String(url)).toBe(`http://127.0.0.1:8000/api/unidades/bh/pedidos/${codigo}/whatsapp/`);
    expect(opcoes).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store" });
    expect(new Headers(opcoes?.headers).get("X-CSRFToken")).toBe("token-atual");
    expect(resultado).toEqual({ url: destino });
  });

  it("aceita o simulador da homologação como destino", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    const simulador = "/administracao/bh/simulador-whatsapp#codigo=ABCD2345&pedido=BH-001";
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ url: simulador }, { status: 201 }));

    await expect(solicitarVinculoWhatsapp(codigo, buscar)).resolves.toEqual({ url: simulador });
  });

  it("recusa destino inesperado vindo da API", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ url: "https://exemplo.com/wa.me" }, { status: 201 }));

    await expect(solicitarVinculoWhatsapp(codigo, buscar)).rejects.toThrow();
  });

  it("repassa a explicação do servidor quando recusa", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json(
      { erro: { codigo: "SEM_PERMISSAO", mensagem: "Peça o código no aparelho em que o pedido foi feito." } },
      { status: 403 },
    ));

    await expect(solicitarVinculoWhatsapp(codigo, buscar)).rejects.toMatchObject({
      status: 403, codigo: "SEM_PERMISSAO", mensagem: "Peça o código no aparelho em que o pedido foi feito.",
    });
  });
});
