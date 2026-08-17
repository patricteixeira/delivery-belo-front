import type {
  AlteracoesPerfilPublico,
  PerfilPublico,
} from "@/dominios/perfil-publico/tipos";
import { clienteApi, type ClienteApi } from "@/infraestrutura/api/cliente-api";

export interface ApiPerfilPublico {
  consultar(slugUnidade: string): Promise<PerfilPublico>;
  alterar(
    slugUnidade: string,
    alteracoes: AlteracoesPerfilPublico,
  ): Promise<PerfilPublico>;
}

function caminhoPerfil(slugUnidade: string): string {
  return `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}/perfil-publico/`;
}

export function criarApiPerfilPublico(cliente: ClienteApi): ApiPerfilPublico {
  return {
    consultar(slugUnidade) {
      return cliente.solicitar<PerfilPublico>(caminhoPerfil(slugUnidade));
    },
    alterar(slugUnidade, alteracoes) {
      return cliente.solicitar<PerfilPublico>(caminhoPerfil(slugUnidade), {
        metodo: "PATCH",
        corpo: alteracoes,
      });
    },
  };
}

const apiPerfilPublico = criarApiPerfilPublico(clienteApi);

export const consultarPerfilPublico = apiPerfilPublico.consultar;
export const alterarPerfilPublico = apiPerfilPublico.alterar;
