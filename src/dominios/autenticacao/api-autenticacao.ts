import type {
  ContextoSessao,
  CredenciaisEntrada,
} from "@/dominios/autenticacao/tipos";
import {
  clienteApi,
  type ClienteApi,
} from "@/infraestrutura/api/cliente-api";

export interface ApiAutenticacao {
  prepararCsrf(): Promise<void>;
  entrar(credenciais: CredenciaisEntrada): Promise<ContextoSessao>;
  consultarSessao(): Promise<ContextoSessao>;
  sair(): Promise<void>;
}

export function criarApiAutenticacao(cliente: ClienteApi): ApiAutenticacao {
  return {
    async prepararCsrf() {
      await cliente.solicitar("/api/autenticacao/csrf/");
    },
    entrar(credenciais) {
      return cliente.solicitar<ContextoSessao>("/api/autenticacao/entrar/", {
        metodo: "POST",
        corpo: credenciais,
      });
    },
    consultarSessao() {
      return cliente.solicitar<ContextoSessao>(
        "/api/autenticacao/sessao/",
      );
    },
    async sair() {
      await cliente.solicitar("/api/autenticacao/sair/", {
        metodo: "POST",
      });
    },
  };
}

const apiAutenticacao = criarApiAutenticacao(clienteApi);

export const prepararCsrf = apiAutenticacao.prepararCsrf;
export const entrar = apiAutenticacao.entrar;
export const consultarSessao = apiAutenticacao.consultarSessao;
export const sair = apiAutenticacao.sair;
