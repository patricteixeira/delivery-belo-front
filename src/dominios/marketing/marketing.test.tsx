import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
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
  remetente: {
    configuravel: true,
    provedores: { brevo: "Brevo", sendgrid: "Twilio SendGrid" },
    ativo: "equipe@example.org",
    provedor: "brevo",
    estado: "",
    pendente: "",
    previa: "",
  },
  rascunhos: [],
  contatos: [
    {
      canal: "email",
      nome: "Ana",
      destino: "ana@example.org",
      confirmada_em: "2026-01-01T12:00:00Z",
    },
  ],
  campanhas: [],
  publicos: {
    todos: 3,
    novos: 2,
    recentes: 1,
    "30": 2,
    "60": 1,
    "90": 0,
    aniversario: 0,
  },
};
function abrir(
  pronto = true,
  papel: "gerente_unidade" | "marketing" = "gerente_unidade",
  somente_meta = false,
) {
  servidor.use(
    http.get(painel, () =>
      HttpResponse.json({
        ...dados,
        somente_meta,
        email_pronto: pronto,
        remetente: {
          ...dados.remetente,
          ativo: pronto ? dados.remetente.ativo : "",
        },
      }),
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
  expect(
    await screen.findByRole("button", { name: "Nova campanha" }),
  ).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Contatos" }));
  expect(screen.getByText("ana@example.org")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /manual/i })).toBeInTheDocument();
});

it("orienta quando falta o remetente e permite consultar contatos e manual", async () => {
  abrir(false);
  expect(
    await screen.findByText(/envio de e-mail indisponível/i),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Nova campanha" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Contatos" }));
  expect(screen.getByText("ana@example.org")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /manual/i })).toHaveAttribute(
    "href",
    "/marketing/manual-belo.pdf",
  );
});
function preencher(rotulo: string, value: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
}
function clicar(nome: string) {
  fireEvent.click(screen.getByRole("button", { name: nome }));
}

it("a agência pode guardar um convite incompleto antes de configurar o envio e retomá-lo", async () => {
  abrir(false, "marketing");
  let salvo: Record<string, unknown> = {};
  servidor.use(
    http.post(painel + "rascunhos/", async ({ request }) => {
      salvo = (await request.json()) as Record<string, unknown>;
      servidor.use(
        http.get(painel, () =>
          HttpResponse.json({
            ...dados,
            email_pronto: false,
            rascunhos: [
              { ...salvo, id: 7, atualizado_em: "2026-01-01T12:00:00Z" },
            ],
          }),
        ),
      );
      return HttpResponse.json({ id: 7 }, { status: 201 });
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  preencher("Assunto do e-mail", "Brunch de domingo");
  clicar("Salvar rascunho");
  await screen.findByText("Brunch de domingo");
  expect(salvo).not.toHaveProperty("mensagem");
  clicar("Continuar editando");
  expect(screen.getByLabelText("Assunto do e-mail")).toHaveValue(
    "Brunch de domingo",
  );
  preencher("Mensagem", "Um convite especial.");
  clicar("Revisar campanha");
  expect(
    screen.getByRole("button", { name: "Enviar para 3 pessoas" }),
  ).toBeDisabled();
});

it("o marketing prepara uma campanha sem ter que configurar o envio", async () => {
  abrir(false, "marketing");
  await screen.findByRole("button", { name: "Nova campanha" });
  expect(
    screen.queryByRole("button", { name: "Envio de e-mail" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Configurar envio" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/salvar um rascunho/i)).toBeVisible();
  clicar("Nova campanha");
  preencher("Assunto do e-mail", "Brunch no sábado");
  expect(screen.getByRole("button", { name: "Salvar rascunho" })).toBeEnabled();
});

it("o marketing revisa e envia sem passar por opções do provedor", async () => {
  abrir(true, "marketing");
  const disparos: unknown[] = [];
  servidor.use(
    http.post(painel, async ({ request }) => {
      disparos.push(await request.json());
      return HttpResponse.json({ id: 1 }, { status: 201 });
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  expect(
    screen.queryByRole("button", { name: "Envio de e-mail" }),
  ).not.toBeInTheDocument();
  preencher("Assunto do e-mail", "Brunch no sábado");
  preencher("Mensagem", "Um convite para o fim de semana.");
  clicar("Revisar campanha");
  expect(disparos).toHaveLength(0);
  clicar("Enviar para 3 pessoas");
  expect(await screen.findByText(/Campanha na fila/)).toBeVisible();
  expect(disparos).toEqual([
    expect.objectContaining({ total_revisado: 3, segmento: "todos" }),
  ]);
});

it("a gerência conecta e confirma o remetente com um código, sem expor a chave", async () => {
  abrir(false, "gerente_unidade");
  const acoes: unknown[] = [];
  servidor.use(
    http.post(painel + "remetente/", async ({ request }) => {
      acoes.push(await request.json());
      if (acoes.length === 1) {
        servidor.use(
          http.get(painel, () =>
            HttpResponse.json({
              ...dados,
              email_pronto: false,
              remetente: {
                ...dados.remetente,
                ativo: "",
                estado: "enviado",
                pendente: "equipe@example.org",
              },
            }),
          ),
        );
        return HttpResponse.json({ estado: "pendente" }, { status: 202 });
      }
      servidor.use(http.get(painel, () => HttpResponse.json(dados)));
      return HttpResponse.json({ confirmado: true });
    }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Envio de e-mail" }),
  );
  preencher("Serviço de envio", "sendgrid");
  preencher("E-mail remetente", "equipe@example.org");
  preencher("Chave de API", "teste-local");
  clicar("Enviar código de verificação");
  await screen.findByLabelText("Código de 8 dígitos");
  expect(screen.queryByDisplayValue("teste-local")).toBeNull();
  preencher("Código de 8 dígitos", "01234567");
  clicar("Ativar remetente");
  expect(await screen.findByText("Remetente ativo")).toBeVisible();
  expect(acoes).toEqual([
    {
      acao: "testar",
      provedor: "sendgrid",
      email: "equipe@example.org",
      segredo: "teste-local",
    },
    { acao: "ativar", codigo: "01234567" },
  ]);
});

it("testa com a equipe antes de agendar com link e imagem no horário de BH", async () => {
  abrir(true, "marketing");
  const acoes: unknown[] = [];
  const arte = "3c913ab6-d475-4c12-ad68-17d89568fdb8";
  servidor.use(
    http.post(painel + "artes/", () =>
      HttpResponse.json({ arte }, { status: 201 }),
    ),
    http.post(painel + "previa/", async ({ request }) => {
      acoes.push(await request.json());
      return HttpResponse.json({ estado: "pendente" }, { status: 202 });
    }),
    http.post(painel, async ({ request }) => {
      acoes.push(await request.json());
      return HttpResponse.json({ id: 1 }, { status: 201 });
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  preencher("Quem vai receber?", "novos");
  preencher("Assunto do e-mail", "Novidades");
  preencher("Mensagem", "Convite para o brunch");
  preencher("Texto do botão", "Conferir");
  preencher("Link do botão", "https://belocafeteria.com.br/");
  fireEvent.change(screen.getByLabelText("Imagem da campanha"), {
    target: { files: [new File(["arte"], "arte.jpg", { type: "image/jpeg" })] },
  });
  await screen.findByAltText("Imagem da campanha");
  preencher("Quando enviar?", "agendar");
  preencher("Data e hora de Brasília", "2035-12-20T14:30");
  clicar("Revisar campanha");
  clicar("Enviar teste para equipe@example.org");
  await waitFor(() => expect(acoes).toHaveLength(1));
  expect(acoes[0]).not.toHaveProperty("agendada_para");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Agendar para 2 pessoas" }),
    ).toBeEnabled(),
  );
  clicar("Agendar para 2 pessoas");
  await waitFor(() => expect(acoes).toHaveLength(2));
  for (const envio of acoes)
    expect(envio).toMatchObject({
      arte,
      segmento: "novos",
      botao: "Conferir",
      link_destino: "https://belocafeteria.com.br/",
    });
  expect(acoes[1]).toMatchObject({
    agendada_para: "2035-12-20T14:30:00-03:00",
  });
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

it("prepara uma publicação e copia a legenda sem transmitir a clientes ou à Meta", async () => {
  const salvar: unknown[] = [];
  const copiar = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: copiar },
  });
  servidor.use(
    http.post(painel + "rascunhos/", async ({ request }) => {
      salvar.push(await request.json());
      return HttpResponse.json({ id: 18 }, { status: 201 });
    }),
  );
  abrir(false, "marketing", true);
  expect(screen.queryByRole("link", { name: /manual da equipe/i })).toBeNull();
  expect(
    await screen.findByRole("link", { name: /Abrir guia da equipe/ }),
  ).toHaveAttribute("href", "/marketing/manual-meta.pdf");
  fireEvent.click(await screen.findByRole("button", { name: "Nova campanha" }));
  expect(screen.queryByText(/envio de e-mail/i)).not.toBeInTheDocument();
  preencher("Nome da campanha", "Brunch");
  preencher("Texto da publicação", "Vem pra Belô!");
  preencher("Link opcional", "https://belocafeteria.com.br/");
  clicar("Salvar como pronta");
  expect(
    await screen.findByText("Campanha pronta para publicar na Meta."),
  ).toBeVisible();
  expect(salvar).toEqual([
    expect.objectContaining({
      fase: "pronta",
      assunto: "Brunch",
      canal_meta: "ambos",
      mensagem: "Vem pra Belô!",
    }),
  ]);
  clicar("Copiar texto e link");
  expect(copiar).toHaveBeenCalledWith(
    "Vem pra Belô!\n\nhttps://belocafeteria.com.br/",
  );
  expect(
    screen.getByRole("link", { name: /Abrir Meta Business Suite/ }),
  ).toHaveAttribute("href", "https://business.facebook.com/");
  expect(screen.queryByText("Enviar agora")).not.toBeInTheDocument();
  await screen.findByText("Texto copiado.");
  Reflect.deleteProperty(navigator, "clipboard");
});

it("mostra históricos sem autorização de oferta, com filtro para o produto visto sem compra", async () => {
  servidor.use(
    http.post(painel + "clientes/", async ({ request }) => {
      const { pessoa, filtro, busca } = (await request.json()) as {
        pessoa: string;
        filtro: string;
        busca: string;
      };
      const data = "2026-12-20T12:00:00Z";
      if (pessoa === "123")
        return HttpResponse.json({
          historico: [
            {
              tipo: "visita",
              data,
              produto: "Pão de queijo",
              comprou: false,
              tempo_ms: 72340,
            },
            {
              tipo: "clique",
              data,
              acao: "Ampliar foto",
              produto: "Pão de queijo",
            },
            {
              tipo: "adicionar",
              data,
              produto: "Pão de queijo",
              quantidade: 3,
            },
            { tipo: "retirar", data, produto: "Pão de queijo", quantidade: 2 },
            {
              tipo: "pedido",
              data,
              numero: "BH-002",
              estado: "Cancelado",
              total: "25.00",
              itens: ["2 x Café"],
            },
          ],
          pagina: 1,
          paginas: 1,
        });
      const clientes =
        filtro === "viu_sem_comprar" && busca === "pão"
          ? [
              {
                id: "123",
                telefone: "+5531999999999",
                nome: "Carla",
                ultimo_contato: data,
                canais: [],
                ultima_atividade: data,
                compras: 0,
                visitas: 1,
                sem_compra: 1,
              },
            ]
          : [];
      return HttpResponse.json({
        clientes,
        pagina: 1,
        paginas: 1,
        total: clientes.length,
      });
    }),
  );
  abrir(false, "marketing", true);
  fireEvent.click(
    await screen.findByRole("button", { name: "Clientes e visitas" }),
  );
  preencher("Filtrar clientes", "viu_sem_comprar");
  preencher("Nome, telefone ou produto", "pão");
  clicar("Buscar");
  expect(await screen.findByText("Carla")).toBeVisible();
  expect(screen.getByText(/Último contato no WhatsApp/)).toBeVisible();
  expect(screen.getByText("Sem autorização para ofertas")).toBeVisible();
  clicar("Ver histórico");
  expect(await screen.findByText(/1 min 12 s/)).toBeVisible();
  expect(screen.getByText("Ampliar foto")).toBeVisible();
  expect(
    screen.getByText("Adicionou à sacola", { selector: "p" }),
  ).toBeVisible();
  expect(
    screen.getByText("Retirou da sacola", { selector: "p" }),
  ).toBeVisible();
  expect(screen.getByText("3 × Pão de queijo")).toBeVisible();
  expect(screen.getByText("2 × Pão de queijo")).toBeVisible();
  expect(
    screen.getByRole("option", { name: "Retirou da sacola" }),
  ).toBeInTheDocument();
  expect(screen.getByText("2 x Café")).toBeVisible();
  expect(screen.getByText(/Cancelado/)).toBeVisible();
});

it("baixa a lista filtrada completa e o histórico com os formatos de exportação", async () => {
  const requisicoes: unknown[] = [];
  const criar = vi.fn(() => "blob:teste");
  const revogar = vi.fn();
  const baixar = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  Object.defineProperties(URL, {
    createObjectURL: { configurable: true, value: criar },
    revokeObjectURL: { configurable: true, value: revogar },
  });
  const apiClientes = painel + "clientes/";
  servidor.use(
    http.post(apiClientes, async ({ request }) => {
      const { pessoa } = (await request.json()) as { pessoa?: string };
      return HttpResponse.json(
        pessoa
          ? {
              historico: [
                {
                  tipo: "visita",
                  produto: "Pão",
                  data: "2026-12-01T13:00:00Z",
                },
              ],
              pagina: 1,
              paginas: 1,
            }
          : {
              clientes: [
                {
                  id: "pessoa-amostra",
                  nome: "Tânia",
                  telefone: "",
                  canais: [],
                  ultima_atividade: "2026-12-01T13:00:00Z",
                  compras: 0,
                  visitas: 1,
                  cliques: 0,
                  adicionados: 0,
                  retirados: 0,
                  sem_compra: 1,
                },
              ],
              total: 21,
              paginas: 2,
              pagina: 1,
            },
      );
    }),
    http.post(apiClientes + "exportar/", async ({ request }) => {
      const dados = (await request.json()) as { formato: string };
      requisicoes.push(dados);
      return new HttpResponse("arquivo", {
        headers: { "Content-Type": "text/csv;charset=utf-8" },
      });
    }),
  );
  try {
    abrir(false, "marketing", true);
    fireEvent.click(
      await screen.findByRole("button", { name: "Clientes e visitas" }),
    );
    preencher("Nome, telefone ou produto", "pão");
    preencher("Filtrar clientes", "viu_sem_comprar");
    await screen.findByText("Tânia");
    clicar("Exportar");
    for (const formato of ["XLSX", "XLS", "CSV", "SVG", "PDF"]) {
      expect(
        screen.getByRole("button", {
          name: new RegExp("\\b" + formato + "\\b"),
        }),
      ).toBeVisible();
    }
    fireEvent.click(screen.getByRole("button", { name: /CSV/ }));
    await waitFor(() => expect(baixar).toHaveBeenCalledTimes(1));
    expect(requisicoes[0]).toEqual({
      busca: "pão",
      filtro: "viu_sem_comprar",
      formato: "csv",
    });
    expect(
      (baixar.mock.instances[0] as unknown as HTMLAnchorElement).download,
    ).toMatch(/^belo-clientes-.*\.csv$/);
    clicar("Ver histórico");
    fireEvent.click(
      await screen.findByRole("button", { name: "Exportar histórico" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /CSV/ }));
    await waitFor(() => expect(baixar).toHaveBeenCalledTimes(2));
    expect(requisicoes[1]).toEqual({
      pessoa: "pessoa-amostra",
      formato: "csv",
    });
  } finally {
    baixar.mockRestore();
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  }
});
