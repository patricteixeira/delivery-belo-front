import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";
import { SimuladorWhatsapp } from "./simulador-whatsapp";

const url = "http://127.0.0.1:8000/api/administracao/unidades/bh/whatsapp-simulado/mensagens/";
const respostaBot = {
  direcao: "bot", estado: "enviada", momento: "2026-10-21T15:00:01Z",
  texto: "Boa tarde. Que bom ter você por aqui.\n\nO cardápio da Belô Savassi está aberto para pedir sem pressa:\nhttps://belo.teste/bh/identificar#cliente=abc",
};

function montar(papel: PapelUnidade = "gerente_unidade") {
  process.env.NEXT_PUBLIC_ORIGEM_API = "http://127.0.0.1:8000";
  return render(
    <QueryClientProvider client={criarClienteConsultas()}>
      <ProvedorUnidadeAtual unidade={{ id: 1, slug: "bh", nome: "BH", papel }}>
        <SimuladorWhatsapp />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  document.cookie = "csrftoken=token-atual; path=/";
});
afterEach(() => {
  window.location.hash = "";
});

it("envia a mensagem e mostra a resposta do bot", async () => {
  let corpo: unknown;
  let mensagens: unknown[] = [];
  servidor.use(
    http.get(url, () => HttpResponse.json({ mensagens })),
    http.post(url, async ({ request }) => {
      corpo = await request.json();
      mensagens = [
        { direcao: "cliente", estado: null, momento: "2026-10-21T15:00:00Z", texto: "boa tarde" },
        respostaBot,
      ];
      return HttpResponse.json({ mensagens }, { status: 201 });
    }),
  );
  montar();

  await usuario.type(screen.getByLabelText("Mensagem do cliente"), "boa tarde");
  await usuario.click(screen.getByRole("button", { name: "Enviar" }));

  expect(await screen.findByText(/Que bom ter você por aqui/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "https://belo.teste/bh/identificar#cliente=abc" })).toBeInTheDocument();
  expect(corpo).toEqual({ numero: "+55 31 99999-0001", texto: "boa tarde" });
  expect(screen.getByLabelText("Mensagem do cliente")).toHaveValue("");
});

it("preenche a mensagem com o código vindo do botão Receber no WhatsApp", () => {
  servidor.use(http.get(url, () => HttpResponse.json({ mensagens: [] })));
  window.location.hash = "#codigo=ABCD2345&pedido=BH-042";

  montar();

  expect(screen.getByLabelText("Mensagem do cliente")).toHaveValue(
    "Quero acompanhar o pedido BH-042 · código ABCD2345",
  );
});

it("mostra mensagem fora da janela riscada", async () => {
  servidor.use(http.get(url, () => HttpResponse.json({ mensagens: [{ ...respostaBot, estado: "fora_da_janela" }] })));

  montar();

  expect(await screen.findByText("fora da janela de 24 h · não enviada")).toBeInTheDocument();
});

it("atendente vê aviso de acesso restrito", () => {
  montar("atendente");

  expect(screen.getByRole("alert")).toHaveTextContent("Somente a gestão de BH usa o simulador.");
});
