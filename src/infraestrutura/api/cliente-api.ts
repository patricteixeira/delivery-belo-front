import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";
import { lerCookie } from "@/infraestrutura/api/cookie";

export type DetalheValidacao =
  | string
  | DetalheValidacao[]
  | { [campo: string]: DetalheValidacao };

interface DadosErroApi {
  status: number;
  codigo: string;
  mensagem: string;
  campos?: Record<string, DetalheValidacao>;
}

export class ErroApi extends Error {
  readonly status: number;
  readonly codigo: string;
  readonly mensagem: string;
  readonly campos?: Record<string, DetalheValidacao>;

  constructor({ status, codigo, mensagem, campos }: DadosErroApi) {
    super(mensagem);
    this.name = "ErroApi";
    this.status = status;
    this.codigo = codigo;
    this.mensagem = mensagem;
    this.campos = campos;
  }
}

type MetodoHttp = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

interface OpcoesSolicitacao {
  metodo?: MetodoHttp;
  corpo?: unknown;
  sinal?: AbortSignal;
  manterAoSair?: boolean;
  arquivo?: boolean;
}

export interface ClienteApi {
  solicitar<T = void>(
    caminho: string,
    opcoes?: OpcoesSolicitacao,
  ): Promise<T>;
}

interface ConfiguracaoClienteApi {
  origem?: string;
  buscar?: typeof fetch;
}

const METODOS_COM_CSRF = new Set<MetodoHttp>([
  "POST",
  "PATCH",
  "PUT",
  "DELETE",
]);

const ERRO_SEGURO = {
  codigo: "FALHA_INESPERADA",
  mensagem: "Não foi possível concluir a solicitação.",
} as const;

function possuiEnvelopeErro(
  valor: unknown,
): valor is {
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

export function criarClienteApi({
  origem = obterOrigemApi(),
  buscar = fetch,
}: ConfiguracaoClienteApi = {}): ClienteApi {
  return {
    async solicitar<T = void>(
      caminho: string,
      opcoes: OpcoesSolicitacao = {},
    ): Promise<T> {
      if (!caminho.startsWith("/")) {
        throw new Error("O caminho da API deve começar com '/'.");
      }

      const metodo = opcoes.metodo ?? "GET";
      const cabecalhos = new Headers({ Accept: "application/json" });
      const multipart = opcoes.corpo instanceof FormData;

      if (opcoes.corpo !== undefined && !multipart) {
        cabecalhos.set("Content-Type", "application/json");
      }

      if (METODOS_COM_CSRF.has(metodo)) {
        const tokenCsrf = lerCookie("csrftoken");

        if (!tokenCsrf) {
          throw new ErroApi({
            status: 0,
            codigo: "CSRF_AUSENTE",
            mensagem: "A proteção da sessão precisa ser preparada novamente.",
          });
        }

        cabecalhos.set("X-CSRFToken", tokenCsrf);
      }

      const resposta = await buscar(new URL(caminho, origem), {
        method: metodo,
        headers: cabecalhos,
        body:
          multipart ? opcoes.corpo as FormData : opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
        credentials: "include",
        signal: opcoes.sinal,
        ...(opcoes.manterAoSair ? { keepalive: true } : {}),
      });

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

      if (resposta.status === 204) {
        return undefined as T;
      }

      if (opcoes.arquivo) return (await resposta.blob()) as T;
      return (await resposta.json()) as T;
    },
  };
}

export const clienteApi: ClienteApi = {
  solicitar<T>(caminho: string, opcoes?: OpcoesSolicitacao) {
    return criarClienteApi().solicitar<T>(caminho, opcoes);
  },
};
