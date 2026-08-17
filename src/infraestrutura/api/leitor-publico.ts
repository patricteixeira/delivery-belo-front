import { obterOrigemApiServidor } from "@/infraestrutura/ambiente/origem-api";
import { ErroApi, type DetalheValidacao } from "@/infraestrutura/api/cliente-api";

interface OpcoesLeituraPublica {
  revalidarSegundos?: number;
  buscar?: typeof fetch;
  origem?: string;
}

const ERRO_SEGURO = {
  codigo: "FALHA_INESPERADA",
  mensagem: "Não foi possível concluir a solicitação.",
} as const;

function possuiEnvelopeErro(valor: unknown): valor is {
  erro: {
    codigo: string;
    mensagem: string;
    campos?: Record<string, DetalheValidacao>;
  };
} {
  if (!valor || typeof valor !== "object" || !("erro" in valor)) {
    return false;
  }

  const erro = valor.erro;

  return Boolean(
    erro &&
      typeof erro === "object" &&
      "codigo" in erro &&
      typeof erro.codigo === "string" &&
      "mensagem" in erro &&
      typeof erro.mensagem === "string",
  );
}

async function lerJsonSeguro(resposta: Response): Promise<unknown> {
  try {
    return await resposta.json();
  } catch {
    return undefined;
  }
}

/**
 * Leitura anônima dos contratos públicos a partir de componentes de servidor.
 * Não envia cookie, sessão nem CSRF: o painel continua usando `criarClienteApi`.
 */
export async function lerRecursoPublico<T>(
  caminho: string,
  opcoes: OpcoesLeituraPublica = {},
): Promise<T> {
  if (!caminho.startsWith("/")) {
    throw new Error("O caminho da API deve começar com '/'.");
  }

  const buscar = opcoes.buscar ?? fetch;
  const origem = opcoes.origem ?? obterOrigemApiServidor();

  const configuracao: RequestInit = {
    method: "GET",
    headers: { Accept: "application/json" },
  };

  if (opcoes.revalidarSegundos === undefined) {
    // Sem revalidação declarada, a leitura carrega estado que muda com o relógio.
    // `no-store` mantém o dado fresco e impede que a página seja pré-renderizada na
    // build, quando a API sequer existe.
    configuracao.cache = "no-store";
  } else {
    (configuracao as RequestInit & { next?: { revalidate: number } }).next = {
      revalidate: opcoes.revalidarSegundos,
    };
  }

  const resposta = await buscar(new URL(caminho, origem), configuracao);

  if (!resposta.ok) {
    const corpo = await lerJsonSeguro(resposta);
    const erro = possuiEnvelopeErro(corpo) ? corpo.erro : ERRO_SEGURO;

    throw new ErroApi({
      status: resposta.status,
      codigo: erro.codigo,
      mensagem: erro.mensagem,
      campos: "campos" in erro ? erro.campos : undefined,
    });
  }

  return (await resposta.json()) as T;
}
