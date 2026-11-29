import { z } from "zod";
import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";
import { lerCookie } from "@/infraestrutura/api/cookie";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

const esquemaEndereco = z.record(z.string(), z.string());
const esquemaCliente = z.object({
  nome: z.string().max(160), telefone: z.string().max(32),
  tipo_entrega: z.enum(["retirada", "entrega"]), endereco: esquemaEndereco,
  enderecos: z.array(z.object({ id: z.uuid(), endereco: esquemaEndereco })).optional(),
});
export type DadosCliente = z.infer<typeof esquemaCliente>;
const base = "/api/unidades/bh/cliente/";
let trocaDeSessao: Promise<Response> | null = null;

export async function prepararCsrfCliente(buscar: typeof fetch = fetch) {
  let codigo = lerCookie("csrftoken");
  if (!codigo) {
    const resposta = await buscar(new URL("/api/autenticacao/csrf/", obterOrigemApi()), {
      credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(10_000),
    });
    if (!resposta.ok) throw new Error("Não foi possível preparar a compra. Tente novamente.");
    codigo = lerCookie("csrftoken");
  }
  if (!codigo) throw new Error("Permita os cookies deste site para continuar.");
  return codigo;
}

async function solicitar(caminho: string, metodo: "GET" | "POST" | "DELETE", corpo: unknown, buscar: typeof fetch, sinal?: AbortSignal) {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (metodo !== "GET") headers["X-CSRFToken"] = await prepararCsrfCliente(buscar);
  if (corpo !== undefined) headers["Content-Type"] = "application/json";
  const resposta = await buscar(new URL(caminho, obterOrigemApi()), {
    method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo),
    credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer",
    signal: sinal ? AbortSignal.any([sinal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000),
  });
  if (!resposta.ok) throw new ErroApi({ status: resposta.status, codigo: "ACESSO_CLIENTE", mensagem:
    resposta.status === 404 ? "Este link expirou ou já foi usado. Solicite um novo link à loja." : "Não foi possível recuperar os dados. Tente novamente.",
  });
  return resposta;
}

export async function consultarCliente(sinal?: AbortSignal, buscar: typeof fetch = fetch) {
  // Quem navega logo após abrir o cardápio ainda recebe a sessão que está sendo criada.
  await trocaDeSessao?.catch(() => undefined);
  sinal?.throwIfAborted();
  const resposta = await solicitar(base, "GET", undefined, buscar, sinal);
  return z.object({ cliente: esquemaCliente.nullable() }).parse(await resposta.json()).cliente;
}
export async function esquecerCliente(buscar: typeof fetch = fetch) {
  await solicitar(base, "DELETE", undefined, buscar);
}
export async function entrarPorLink(codigo: string, buscar: typeof fetch = fetch) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(codigo)) throw new Error("Link pessoal inválido. Solicite um novo link à loja.");
  const anterior = trocaDeSessao;
  const troca = (async () => {
    await anterior?.catch(() => undefined);
    return solicitar(base + "entrar/", "POST", { codigo }, buscar);
  })();
  trocaDeSessao = troca;
  try {
    await troca;
  } finally {
    if (trocaDeSessao === troca) trocaDeSessao = null;
  }
}
