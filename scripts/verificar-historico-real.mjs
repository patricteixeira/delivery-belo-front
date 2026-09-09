// Aceite com API real e dados descartáveis. Somente window.print é substituído.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const backend = fileURLToPath(
  new URL("../../belocafe-backend/", import.meta.url),
);
const preambulo = `
import django, json
django.setup()
from django.conf import settings
assert settings.DEBUG and settings.GATEWAY_PIX == "falso"
from django.contrib.auth import get_user_model
from django.contrib.sessions.models import Session
from django.db import transaction
from django.test import Client
from datetime import datetime
from uuid import uuid4
from unidades.models import Unidade, VinculoUsuarioUnidade
from pedidos.models import Pedido, ItemPedido, AdicionalItemPedido, EventoPedido
`;
function executar(codigo) {
  return execFileSync(
    "docker",
    ["compose", "exec", "-T", "api", "python", "-"],
    {
      cwd: backend,
      input: preambulo + codigo,
      encoding: "utf8",
      timeout: 30000,
    },
  ).trim();
}
const cenario = JSON.parse(
  executar(`
with transaction.atomic():
    marcador = "historico-aceite-" + uuid4().hex[:12]
    usuario = get_user_model().objects.create_user(username=marcador)
    bh = Unidade.objects.create(nome="Belô Aceite BH", slug=marcador + "-bh")
    sp = Unidade.objects.create(nome="Belô Aceite SP", slug=marcador + "-sp")
    vinculo = VinculoUsuarioUnidade.objects.create(usuario=usuario, unidade=bh, papel="atendente")
    pedidos = []
    for indice in range(22):
        unidade = sp if indice == 21 else bh
        pedido = Pedido.objetos.por_unidade(unidade).create(
            unidade=unidade, numero=f"BH-{indice+1:03d}" if indice < 21 else "SP-001",
            data_operacional="2026-09-01", estado="cancelado" if indice == 20 else "concluido",
            tipo_entrega="retirada", cliente_nome="Cliente temporário", cliente_telefone="+5531999999999",
            subtotal="30.00", desconto="2.00", taxa_entrega="5.00", total="33.00", tempo_estimado_min=20)
        Pedido.objetos.por_unidade(unidade).filter(pk=pedido.pk).update(criado_em=datetime.fromisoformat("2026-09-01T15:00:00+00:00"))
        item = ItemPedido.objects.create(pedido=pedido, nome_snapshot="Café do aceite", preco_unitario_snapshot="12.00", quantidade=2)
        AdicionalItemPedido.objects.create(item=item, nome_snapshot="Leite do aceite", acrescimo_preco_snapshot="3.00")
        if indice == 20:
            EventoPedido.objects.create(pedido=pedido, tipo="pedido_cancelado", de_estado="criado", para_estado="cancelado", detalhes={"motivo": "Cancelamento do aceite"})
        pedidos.append(pedido.pk)
    cliente = Client()
    cliente.force_login(usuario)
    print(json.dumps({"marcador": marcador, "usuario": usuario.pk, "vinculo": vinculo.pk, "slug": bh.slug, "sp": sp.slug, "pedido": pedidos[20], "pedido_sp": pedidos[21], "sessao": cliente.cookies["sessionid"].value}))
`),
);
let navegador;
try {
  navegador = await chromium.launch();
  const contexto = await navegador.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await contexto.addCookies([
    {
      name: "sessionid",
      value: cenario.sessao,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  const pagina = await contexto.newPage();
  await pagina.addInitScript(() => {
    let chamadas = 0;
    window.print = () =>
      document.documentElement.setAttribute(
        "data-impressoes-aceite",
        String(++chamadas),
      );
  });
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  const caminho = `http://localhost:3000/administracao/${cenario.slug}/historico`;
  const api = `http://localhost:8000/api/administracao/unidades/${cenario.slug}/pedidos/historico/`;
  const consulta = "inicio=2026-09-01&fim=2026-09-02&pagina=1";
  await pagina.goto(`${caminho}?${consulta}`);
  await expect(
    pagina
      .getByRole("list", { name: "Pedidos encontrados" })
      .getByRole("article"),
  ).toHaveCount(20);
  const saida = new URL("../test-results/historico-real/", import.meta.url);
  await mkdir(saida, { recursive: true });
  await pagina.screenshot({ path: fileURLToPath(new URL("lista.png", saida)) });
  await pagina.getByRole("link", { name: "Próxima página" }).click();
  await expect(
    pagina
      .getByRole("list", { name: "Pedidos encontrados" })
      .getByRole("article"),
  ).toHaveCount(1);
  await pagina
    .getByRole("combobox", { name: "Estado" })
    .selectOption("cancelado");
  await pagina.getByLabel("Número do pedido").fill("bh-021");
  await pagina.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(pagina).toHaveURL(/estado=cancelado&numero=bh-021&pagina=1$/);
  await pagina.getByRole("link", { name: "Ver pedido BH-021" }).click();
  await expect(
    pagina.getByText("Café do aceite", { exact: true }),
  ).toBeVisible();
  await expect(
    pagina.getByText("Leite do aceite", { exact: false }),
  ).toBeVisible();
  const valores = pagina
    .getByRole("heading", { name: "Valores registrados" })
    .locator("..");
  await expect(valores).toContainText(/Subtotal\s*R\$\s*30,00/);
  await expect(valores).toContainText(/Desconto\s*R\$\s*2,00/);
  await expect(valores).toContainText(/Entrega\s*R\$\s*5,00/);
  await expect(valores).toContainText(/Total\s*R\$\s*33,00/);
  await expect(pagina.getByText("Cancelamento do aceite")).toBeVisible();
  await pagina.screenshot({
    path: fileURLToPath(new URL("detalhe.png", saida)),
    fullPage: true,
  });
  assert.equal(
    (await contexto.request.get(`${api}${cenario.pedido_sp}/`)).status(),
    404,
  );
  assert.equal(
    (
      await contexto.request.get(
        api.replace(`/${cenario.slug}/`, `/${cenario.sp}/`) + "?" + consulta,
      )
    ).status(),
    403,
  );
  await pagina.getByRole("button", { name: "Reimprimir comanda" }).click();
  await expect(pagina.locator("html")).toHaveAttribute(
    "data-impressoes-aceite",
    "1",
  );
  await pagina.emulateMedia({ media: "print" });
  await expect(pagina.locator(".comanda-termica")).toContainText(
    "SEGUNDA VIA · HISTÓRICO",
  );
  await expect(pagina.locator(".comanda-termica")).toContainText("Cancelado");
  await pagina
    .locator(".comanda-termica")
    .screenshot({ path: fileURLToPath(new URL("segunda-via.png", saida)) });
  await pagina.pdf({
    path: fileURLToPath(new URL("segunda-via-80mm.pdf", saida)),
    width: "80mm",
    height: "230mm",
    displayHeaderFooter: false,
  });
  await pagina.emulateMedia({ media: "screen" });
  await pagina.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  executar(
    `VinculoUsuarioUnidade.objects.filter(pk=${cenario.vinculo}, usuario_id=${cenario.usuario}).update(ativo=False)`,
  );
  await pagina.getByRole("button", { name: "Reimprimir comanda" }).click();
  await expect(
    pagina.getByRole("heading", { name: "Acesso ao pedido indisponível" }),
  ).toBeVisible();
  await expect(pagina.getByText("Café do aceite", { exact: true })).toHaveCount(
    0,
  );
  await expect(pagina.locator("html")).toHaveAttribute(
    "data-impressoes-aceite",
    "1",
  );
  assert.equal(
    executar(
      `print(Pedido.objetos.por_unidade(Unidade.objects.get(slug=${JSON.stringify(cenario.slug)})).get(pk=${cenario.pedido}).estado)`,
    ),
    "cancelado",
  );
  assert.deepEqual(erros, []);
  console.log(
    "Django real: 21 pedidos em 2 páginas; filtros e snapshots corretos; outra unidade bloqueada; segunda via sem mutação; acesso revogado impede nova impressão.",
  );
} finally {
  await navegador?.close();
  executar(`
with transaction.atomic():
    usuario = get_user_model().objects.get(pk=${cenario.usuario}, username=${JSON.stringify(cenario.marcador)})
    unidades = list(Unidade.objects.filter(slug__in=[${JSON.stringify(cenario.slug)}, ${JSON.stringify(cenario.sp)}]))
    assert len(unidades) == 2
    for unidade in unidades:
        Pedido.objetos.por_unidade(unidade).all().delete()
        unidade.delete()
    Session.objects.filter(session_key=${JSON.stringify(cenario.sessao)}).delete()
    usuario.delete()
    assert not Unidade.objects.filter(slug__startswith=${JSON.stringify(cenario.marcador)}).exists()
`);
  console.log("Unidades, pedidos, usuário e sessão temporários removidos.");
}
