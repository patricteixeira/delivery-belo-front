import type {
  AlteracoesConfiguracaoEntrega,
  ConfiguracaoEntrega,
} from "@/dominios/configuracao-entrega/tipos";
import { clienteApi, type ClienteApi } from "@/infraestrutura/api/cliente-api";

export interface ApiConfiguracaoEntrega {
  consultar(slugUnidade: string): Promise<ConfiguracaoEntrega>;
  alterar(
    slugUnidade: string,
    alteracoes: AlteracoesConfiguracaoEntrega,
  ): Promise<ConfiguracaoEntrega>;
}

function caminhoConfiguracao(slugUnidade: string) {
  return `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}/configuracao-entrega/`;
}

export function criarApiConfiguracaoEntrega(
  cliente: ClienteApi,
): ApiConfiguracaoEntrega {
  return {
    consultar(slugUnidade) {
      return cliente.solicitar<ConfiguracaoEntrega>(
        caminhoConfiguracao(slugUnidade),
      );
    },
    alterar(slugUnidade, alteracoes) {
      return cliente.solicitar<ConfiguracaoEntrega>(
        caminhoConfiguracao(slugUnidade),
        { metodo: "PATCH", corpo: alteracoes },
      );
    },
  };
}

const apiConfiguracaoEntrega = criarApiConfiguracaoEntrega(clienteApi);

export const consultarConfiguracaoEntrega = apiConfiguracaoEntrega.consultar;
export const alterarConfiguracaoEntrega = apiConfiguracaoEntrega.alterar;
