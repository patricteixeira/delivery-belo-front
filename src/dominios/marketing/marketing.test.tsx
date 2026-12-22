import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it } from "vitest";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { servidor } from "@/testes/msw/servidor";
import { PainelMarketing } from "./painel-marketing";
import { Novidades } from "./novidades";

const api = "http://127.0.0.1:8000/api/";
const painel = api + "administracao/unidades/bh/marketing/";
const cadastro = api + "unidades/bh/marketing/";
const dados = {
  email_pronto: true,
  contatos: [
    {
      canal: "email",
      nome: "Ana",
      destino: "ana@example.org",
      confirmada_em: "2026-01-01T12:00:00Z",
    },
  ],
  campanhas: [],
  publicos: { todos: 3, "30": 2, "60": 1, "90": 0, aniversario: 0 },
};
function abrir(pronto = true, papel: "gerente_unidade" | "marketing" = "gerente_unidade") {
  servidor.use(
    http.get(painel, () =>
      HttpResponse.json({ ...dados, email_pronto: pronto }),
    ),
  );
  document.cookie = "csrftoken=teste";
  render(
    <QueryClientProvider client={criarClienteConsultas()}>
      <ProvedorUnidadeAtual
        unidade={{ id: 1, nome: "Belô", slug: "bh", papel }}
      >
        <PainelMarketing />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  window.history.replaceState(null, "", "/");
  document.cookie = "csrftoken=;max-age=0";
});

it("revisa o público e o desconto antes de confirmar o envio", async () => {
  const pedidos: unknown[] = [];
  servidor.use(
    http.post(painel, async ({ request }) => {
      pedidos.push(await request.json());
      return HttpResponse.json({ id: 1 }, { status: 201 });
    }),
  );
  abrir();
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  fireEvent.change(screen.getByLabelText("Quem vai receber?"), {
    target: { value: "60" },
  });
  fireEvent.change(screen.getByLabelText("Assunto do e-mail"), {
    target: { value: "Café" },
  });
  fireEvent.change(screen.getByLabelText("Mensagem"), {
    target: { value: "Vem tomar um café!" },
  });
  fireEvent.change(screen.getByLabelText("Cupom individual"), {
    target: { value: "percentual" },
  });
  fireEvent.change(screen.getByLabelText("Desconto (%)"), {
    target: { value: "17" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Revisar campanha" }));
  expect(pedidos).toHaveLength(0);
  expect(screen.getByText(/17% de desconto/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Enviar para 1 pessoa" }));
  await waitFor(() =>
    expect(pedidos).toEqual([
      expect.objectContaining({
        assunto: "Café",
        segmento: "60",
        percentual: 17,
        total_revisado: 1,
        chave: expect.any(String),
      }),
    ]),
  );
});
it("permite ao perfil marketing acessar campanhas, contatos e o manual", async () => {
  abrir(true, "marketing");
  expect(await screen.findByRole("button", { name: "Nova campanha" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Contatos" }));
  expect(screen.getByText("ana@example.org")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /manual/i })).toBeInTheDocument();
});

it("orienta quando falta o remetente e permite consultar contatos e manual", async () => {
  abrir(false);
  expect(
    await screen.findByText(/envio de e-mail indisponível/i),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Nova campanha" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Contatos" }));
  expect(screen.getByText("ana@example.org")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /manual/i })).toHaveAttribute(
    "href",
    "/marketing/manual-belo.pdf",
  );
});
it("só envia o cadastro mediante autorização explícita", async () => {
  document.cookie = "csrftoken=teste";
  const registros: unknown[] = [];
  servidor.use(
    http.get(cadastro, () =>
      HttpResponse.json({
        nome: "Belô BH",
        email_pronto: true,
        whatsapp: "+5531999999999",
        aceite: "Quero receber ofertas da Belô pelo WhatsApp",
      }),
    ),
    http.post(cadastro, async ({ request }) => {
      registros.push(await request.json());
      return HttpResponse.json({ ok: true }, { status: 202 });
    }),
  );
  render(<Novidades slug="bh" />);
  const botao = await screen.findByRole("button", {
    name: "Receber e-mail de confirmação",
  });
  expect(botao).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: "ana@example.org" },
  });
  fireEvent.change(screen.getByLabelText("Telefone com DDD"), {
    target: { value: "31999999999" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(botao);
  expect(await screen.findByText(/confira sua caixa/i)).toBeInTheDocument();
  expect(registros).toEqual([
    expect.objectContaining({ consentimento: true, telefone: "31999999999" }),
  ]);
  expect(screen.getByRole("link", { name: /pelo WhatsApp/i })).toHaveAttribute(
    "href",
    expect.stringContaining("https://wa.me/5531999999999"),
  );
});
it("o link de saída exige um clique e envia o código somente no corpo", async () => {
  document.cookie = "csrftoken=teste";
  window.history.replaceState(null, "", "/bh/novidades#sair=teste");
  const registros: unknown[] = [];
  servidor.use(
    http.get(cadastro, () =>
      HttpResponse.json({ nome: "Belô", email_pronto: true }),
    ),
    http.post(cadastro + "sair/", async ({ request }) => {
      registros.push(await request.json());
      return HttpResponse.json({ ok: true });
    }),
  );
  render(<Novidades slug="bh" />);
  const sair = await screen.findByRole("button", {
    name: "Cancelar inscrição",
  });
  expect(registros).toEqual([]);
  fireEvent.click(sair);
  await waitFor(() => expect(registros).toEqual([{ token: "teste" }]));
  expect(await screen.findByText(/inscrição cancelada/i)).toBeInTheDocument();
});

it("oferece o mesmo link público da unidade para o QR e para a divulgação", async () => {
  abrir();
  fireEvent.click(
    await screen.findByRole("button", { name: "Divulgar cadastro" }),
  );
  expect(
    screen.getByRole("link", { name: /delivery.belocafeteria/ }),
  ).toHaveAttribute(
    "href",
    "https://delivery.belocafeteria.com.br/bh/novidades",
  );
  expect(screen.getByRole("link", { name: /Baixar QR/ })).toHaveAttribute(
    "download",
  );
});

it("informa como os dados são usados antes de autorizar", async () => {
  servidor.use(
    http.get(cadastro, () =>
      HttpResponse.json({ nome: "Belô BH", email_pronto: true }),
    ),
  );
  render(<Novidades slug="bh" />);
  expect(
    await screen.findByRole("link", { name: "Privacidade e uso dos dados" }),
  ).toHaveAttribute("href", "/privacidade/");
});

it("atualiza o total após uma mudança detectada pelo servidor", async () => {
  abrir();
  servidor.use(
    http.post(painel, () => {
      servidor.use(
        http.get(painel, () =>
          HttpResponse.json({
            ...dados,
            publicos: { ...dados.publicos, todos: 1 },
          }),
        ),
      );
      return HttpResponse.json(
        {
          erro: {
            mensagem: "Dados inválidos.",
            codigo: "VALIDACAO",
            campos: { total_revisado: "O público mudou." },
          },
        },
        { status: 400 },
      );
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  fireEvent.change(screen.getByLabelText("Assunto do e-mail"), {
    target: { value: "Café" },
  });
  fireEvent.change(screen.getByLabelText("Mensagem"), {
    target: { value: "Venha!" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Revisar campanha" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Enviar para 3 pessoas" }),
  );
  expect(await screen.findByText(/O público mudou/)).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Enviar para 1 pessoa" }),
  ).toBeDisabled();
});
