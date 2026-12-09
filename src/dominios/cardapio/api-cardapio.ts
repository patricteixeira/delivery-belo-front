import {
  type CardapioAdministrativo,
  type DadosPorTipoCardapio,
  type ReferenciaRecursoCardapio,
  type TipoRecursoCardapio,
} from "@/dominios/cardapio/tipos";
import { clienteApi, type ClienteApi } from "@/infraestrutura/api/cliente-api";

const COLECAO_POR_TIPO: Record<TipoRecursoCardapio, string> = {
  categoria: "categorias",
  produto: "produtos",
  grupo: "grupos-adicionais",
  adicional: "adicionais",
};

function caminhoBase(slugUnidade: string): string {
  return `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}`;
}

export interface DadosDuplicacaoProduto {
  nome: string;
  categoria_id: number;
  como_combo: boolean;
}

export interface ApiCardapio {
  consultar(slugUnidade: string): Promise<CardapioAdministrativo>;
  replicarGrupo(slugUnidade: string, grupoId: number, produtosIds: number[]): Promise<{ criados: number; existentes: number }>;
  duplicarProduto(slugUnidade: string, produtoId: number, dados: DadosDuplicacaoProduto): Promise<unknown>;
  criar<Tipo extends TipoRecursoCardapio>(
    slugUnidade: string,
    tipo: Tipo,
    dados: DadosPorTipoCardapio[Tipo],
  ): Promise<unknown>;
  alterar<Tipo extends TipoRecursoCardapio>(
    slugUnidade: string,
    recurso: ReferenciaRecursoCardapio<Tipo>,
    alteracoes: Partial<DadosPorTipoCardapio[Tipo]>,
  ): Promise<unknown>;
  remover(
    slugUnidade: string,
    recurso: ReferenciaRecursoCardapio,
  ): Promise<void>;
}

export function criarApiCardapio(cliente: ClienteApi): ApiCardapio {
  return {
    duplicarProduto(slugUnidade, produtoId, dados) {
      return cliente.solicitar(
        `${caminhoBase(slugUnidade)}/produtos/${produtoId}/duplicar/`,
        { metodo: "POST", corpo: dados },
      );
    },
    replicarGrupo(slugUnidade, grupoId, produtosIds) {
      return cliente.solicitar(
        `${caminhoBase(slugUnidade)}/grupos-adicionais/${grupoId}/replicar/`,
        { metodo: "POST", corpo: { produtos_ids: produtosIds } },
      );
    },
    consultar(slugUnidade) {
      return cliente.solicitar<CardapioAdministrativo>(
        `${caminhoBase(slugUnidade)}/cardapio/`,
      );
    },
    criar(slugUnidade, tipo, dados) {
      return cliente.solicitar(
        `${caminhoBase(slugUnidade)}/${COLECAO_POR_TIPO[tipo]}/`,
        { metodo: "POST", corpo: dados },
      );
    },
    alterar(slugUnidade, recurso, alteracoes) {
      return cliente.solicitar(
        `${caminhoBase(slugUnidade)}/${COLECAO_POR_TIPO[recurso.tipo]}/${recurso.id}/`,
        { metodo: "PATCH", corpo: alteracoes },
      );
    },
    remover(slugUnidade, recurso) {
      return cliente.solicitar(
        `${caminhoBase(slugUnidade)}/${COLECAO_POR_TIPO[recurso.tipo]}/${recurso.id}/`,
        { metodo: "DELETE" },
      );
    },
  };
}

export const apiCardapio = criarApiCardapio(clienteApi);
