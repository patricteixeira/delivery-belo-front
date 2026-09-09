// Aceite local com Django/PostgreSQL reais. Usa unidades e sessão descartáveis.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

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
from django.utils import timezone
from datetime import datetime, timedelta
from decimal import Decimal
from uuid import uuid4
from unidades.models import Unidade, VinculoUsuarioUnidade
from pedidos.models import Pedido, ItemPedido
from pagamentos.models import Pagamento, CobrancaFalsa
`;
function executar(codigo) {
  return execFileSync(
    "docker",
    ["compose", "exec", "-T", "api", "python", "-"],
    {
      cwd: backend,
      input: preambulo + codigo,
      encoding: "utf8",
      timeout: 30_000,
    },
  ).trim();
}

const cenario = JSON.parse(
  executar(`
with transaction.atomic():
    marcador = "financeiro-aceite-" + uuid4().hex[:12]
    usuario = get_user_model().objects.create_user(username=marcador)
    unidades = [Unidade.objects.create(nome="Belô Aceite " + casa, slug=marcador + "-" + casa) for casa in ("bh", "sp")]
    for unidade in unidades:
        VinculoUsuarioUnidade.objects.create(usuario=usuario, unidade=unidade, papel="admin_geral")
    reembolsavel = None
    for indice, (total, subtotal, desconto, frete, estado) in enumerate([
        ("53.00", "50.00", "5.00", "8.00", "aprovado"),
        ("20.00", "20.00", "0.00", "0.00", "aprovado"),
        ("30.00", "30.00", "0.00", "0.00", "estornado"),
        ("40.00", "40.00", "0.00", "0.00", "pendente"),
        ("60.00", "60.00", "0.00", "0.00", "expirado"),
        ("10.00", "10.00", "0.00", "0.00", "aprovado"),
    ]):
        unidade = unidades[1 if indice == 5 else 0]
        pedido = Pedido.objetos.por_unidade(unidade).create(unidade=unidade,
            numero=str(indice), data_operacional="2026-09-01", estado="concluido",
            tipo_entrega="retirada", cliente_nome="Aceite temporário",
            cliente_telefone="+5531999999999", subtotal=subtotal, desconto=desconto,
            taxa_entrega=frete, total=total, tempo_estimado_min=15)
        ItemPedido.objects.create(pedido=pedido, nome_snapshot="Café de teste",
            categoria_nome_snapshot="Bebidas", preco_unitario_snapshot=subtotal, quantidade=1)
        pagamento = Pagamento.objetos.por_unidade(unidade).create(unidade=unidade,
            pedido=pedido, estado=estado, valor=total,
            identificador_gateway=marcador + "-" + str(indice),
            expira_em=timezone.now() + timedelta(hours=1),
            aprovado_em=datetime.fromisoformat("2026-09-01T15:00:00+00:00") if estado in ("aprovado", "estornado") else None,
            estornado_em=timezone.now() if estado == "estornado" else None)
        if indice == 1:
            reembolsavel = pagamento.pk
            CobrancaFalsa.objects.create(identificador_gateway=pagamento.identificador_gateway,
                referencia=marcador, valor=total, estado="aprovada", expira_em=pagamento.expira_em)
    cliente = Client()
    cliente.force_login(usuario)
    print(json.dumps({"marcador": marcador, "usuario": usuario.pk,
        "slug": unidades[0].slug, "sessao": cliente.cookies["sessionid"].value,
        "pagamento": reembolsavel}))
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
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  await pagina.goto(
    `http://localhost:3000/administracao/${cenario.slug}/financeiro?inicio=2026-09-01&fim=2026-09-02`,
  );
  const resumo = pagina.getByRole("region", { name: "Resumo financeiro" });
  await resumo.getByText(/73,00/).waitFor();
  assert.match(await resumo.innerText(), /36,50/);
  assert.match(await resumo.innerText(), /30,00/);
  await pagina.getByRole("link", { name: "Comparar unidades" }).click();
  await resumo.getByText(/83,00/).waitFor();
  assert.match(await resumo.innerText(), /27,67/);
  executar(`
from pagamentos.servicos import solicitar_estorno
solicitar_estorno(${cenario.pagamento}, ator=get_user_model().objects.get(pk=${cenario.usuario}))
`);
  await pagina.getByRole("link", { name: "Esta unidade" }).click();
  await resumo.getByText(/53,00/).first().waitFor();
  assert.match(await resumo.innerText(), /50,00/);
  await mkdir(new URL("../test-results/financeiro-real/", import.meta.url), {
    recursive: true,
  });
  await pagina.screenshot({
    path: fileURLToPath(
      new URL(
        "../test-results/financeiro-real/financeiro.png",
        import.meta.url,
      ),
    ),
    fullPage: true,
  });
  assert.deepEqual(erros, []);
  console.log(
    "Django real: R$ 73,00 na unidade; R$ 83,00 no comparativo; após estorno real no domínio local, R$ 53,00 confirmados e R$ 50,00 estornados. Sem erros de navegador.",
  );
} finally {
  await navegador?.close();
  // Somente os registros que esta execução criou, identificados por UUID.
  executar(`
with transaction.atomic():
    usuario = get_user_model().objects.get(pk=${cenario.usuario}, username=${JSON.stringify(cenario.marcador)})
    unidades = list(Unidade.objects.filter(slug__in=[${JSON.stringify(cenario.marcador + "-bh")}, ${JSON.stringify(cenario.marcador + "-sp")}]))
    assert len(unidades) == 2
    for unidade in unidades:
        Pagamento.objetos.por_unidade(unidade).all().delete()
        Pedido.objetos.por_unidade(unidade).all().delete()
        unidade.delete()
    CobrancaFalsa.objects.filter(referencia=${JSON.stringify(cenario.marcador)}).delete()
    Session.objects.filter(session_key=${JSON.stringify(cenario.sessao)}).delete()
    usuario.delete()
    assert not Unidade.objects.filter(slug__startswith=${JSON.stringify(cenario.marcador)}).exists()
`);
  console.log("Dados e sessão temporários removidos.");
}
