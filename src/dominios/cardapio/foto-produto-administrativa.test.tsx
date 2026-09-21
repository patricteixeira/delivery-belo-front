import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FotoProdutoAdministrativa } from "@/dominios/cardapio/foto-produto-administrativa";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";

const PRODUTO = { id: 10, nome: "Café", chave_foto: "bh/cafe.webp" };
const resposta = { ...PRODUTO, chave_foto: `envios/bh/${"a".repeat(32)}.webp` };
const confirmar = vi.fn();
const expirar = vi.fn();
beforeEach(() => {
  vi.restoreAllMocks(); confirmar.mockReset(); expirar.mockReset();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = vi.fn(() => "blob:previa");
    static revokeObjectURL = vi.fn();
  });
  vi.spyOn(clienteApi, "solicitar").mockResolvedValue(resposta);
});
afterEach(() => vi.unstubAllGlobals());
function abrir(slug = "bh") {
  return render(<FotoProdutoAdministrativa slugUnidade={slug} produto={PRODUTO} aoSalvar={confirmar} aoExpirarSessao={expirar} />);
}
async function selecionar() {
  await usuario.click(screen.getByRole("button", { name: "Foto de Café" }));
  await usuario.upload(screen.getByLabelText("Escolher foto"), new File(["foto"], "cafe.png", { type: "image/png" }));
}
it("mostra prévia e só altera a foto após confirmação do servidor", async () => {
  let concluir!: (valor: typeof resposta) => void;
  vi.mocked(clienteApi.solicitar).mockReturnValue(new Promise<typeof resposta>((resolver) => { concluir = resolver; }));
  abrir(); await selecionar();
  expect(screen.getByRole("img", { name: "Prévia da nova foto de Café" })).toHaveAttribute("src", "blob:previa");
  expect(clienteApi.solicitar).not.toHaveBeenCalled();
  await usuario.click(screen.getByRole("button", { name: "Salvar foto" }));
  expect(confirmar).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
  const [caminho, opcoes] = vi.mocked(clienteApi.solicitar).mock.calls[0]!;
  expect(caminho).toBe("/api/administracao/unidades/bh/produtos/10/foto/");
  expect((opcoes?.corpo as FormData).get("chave_foto_atual")).toBe("bh/cafe.webp");
  expect(((opcoes?.corpo as FormData).get("foto") as File).name).toBe("cafe.png");
  concluir(resposta);
  await waitFor(() => expect(confirmar).toHaveBeenCalledWith(resposta.chave_foto));
  expect(screen.getByText("Foto atualizada.")).toBeVisible();
});
it("cancelar descarta a prévia sem enviar e libera a imagem temporária", async () => {
  abrir(); await selecionar();
  await usuario.click(screen.getByRole("button", { name: "Cancelar foto" }));
  expect(clienteApi.solicitar).not.toHaveBeenCalled();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:previa");
  expect(screen.getByRole("button", { name: "Foto de Café" })).toHaveFocus();
});
it("rejeita arquivo grande antes de enviar", async () => {
  abrir(); await usuario.click(screen.getByRole("button", { name: "Foto de Café" }));
  const arquivo = new File(["foto"], "foto.png", { type: "image/png" });
  Object.defineProperty(arquivo, "size", { value: 5 * 1024 * 1024 + 1 });
  fireEvent.change(screen.getByLabelText("Escolher foto"), { target: { files: [arquivo] } });
  expect(screen.getByRole("alert")).toHaveTextContent("5 MB");
  expect(screen.getByRole("button", { name: "Salvar foto" })).toBeDisabled();
});
it("preserva a prévia e explica conflito com outro operador", async () => {
  vi.mocked(clienteApi.solicitar).mockRejectedValue(new ErroApi({ status: 409, codigo: "ERRO_API", mensagem: "Erro" }));
  abrir(); await selecionar();
  await usuario.click(screen.getByRole("button", { name: "Salvar foto" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("outro operador");
  expect(confirmar).not.toHaveBeenCalled();
  expect(screen.getByRole("img", { name: /Prévia/ })).toBeVisible();
});
it("remove somente depois da confirmação explícita", async () => {
  vi.mocked(clienteApi.solicitar).mockResolvedValue({ ...PRODUTO, chave_foto: "" });
  abrir(); await usuario.click(screen.getByRole("button", { name: "Foto de Café" }));
  await usuario.click(screen.getByRole("button", { name: "Remover foto" }));
  expect(clienteApi.solicitar).not.toHaveBeenCalled();
  await usuario.click(screen.getByRole("button", { name: "Confirmar remoção" }));
  await waitFor(() => expect(confirmar).toHaveBeenCalledWith(""));
  expect(clienteApi.solicitar).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ metodo: "DELETE", corpo: { chave_foto_atual: "bh/cafe.webp" } }));
});
it("encaminha sessão expirada ao fluxo de autenticação", async () => {
  vi.mocked(clienteApi.solicitar).mockRejectedValue(new ErroApi({ status: 401, codigo: "NAO_AUTENTICADO", mensagem: "Erro" }));
  abrir(); await selecionar();
  await usuario.click(screen.getByRole("button", { name: "Salvar foto" }));
  await waitFor(() => expect(expirar).toHaveBeenCalled());
});
it("não disponibiliza upload em SP", () => {
  abrir("sp");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
