import { beforeEach, expect, it, vi } from "vitest";
import { consultarCliente, esquecerCliente, entrarPorLink } from "./api-cliente";

beforeEach(() => { document.cookie = "csrftoken=csrf-de-teste; path=/"; });
it("consulta dados somente pela sessão protegida, sem enviar telefone na URL", async () => {
  const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ cliente: {
    nome: "Pessoa", telefone: "+5531999990000", endereco: {}, tipo_entrega: "retirada",
  } }));
  expect((await consultarCliente(undefined, buscar))?.nome).toBe("Pessoa");
  expect(String(buscar.mock.calls[0]![0])).toMatch(/\/api\/unidades\/bh\/cliente\/$/);
  expect(buscar.mock.calls[0]![1]).toMatchObject({ credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer" });
});
it("envia a exclusão e a entrada por link com CSRF, sem colocar o código na URL", async () => {
  const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
  await esquecerCliente(buscar);
  await entrarPorLink("a".repeat(43), buscar);
  expect(buscar.mock.calls[0]![1]).toMatchObject({ method: "DELETE", headers: expect.objectContaining({ "X-CSRFToken": "csrf-de-teste" }) });
  expect(String(buscar.mock.calls[1]![0])).not.toContain("a".repeat(43));
  expect(buscar.mock.calls[1]![1]?.body).toBe(JSON.stringify({ codigo: "a".repeat(43) }));
});
it("recusa link inválido e não repete a tentativa automaticamente", async () => {
  const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status: 404 }));
  await expect(entrarPorLink("../outro", buscar)).rejects.toThrow();
  expect(buscar).not.toHaveBeenCalled();
  await expect(entrarPorLink("a".repeat(43), buscar)).rejects.toThrow();
  expect(buscar).toHaveBeenCalledOnce();
});
