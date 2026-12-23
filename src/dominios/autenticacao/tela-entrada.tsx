"use client";

import { MarcaBelo } from "@/dominios/unidades/marca-belo";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
  consultarSessao,
  entrar,
  prepararCsrf,
} from "@/dominios/autenticacao/api-autenticacao";
import { obterRetornoSeguro } from "@/dominios/autenticacao/retorno-seguro";
import type { CredenciaisEntrada } from "@/dominios/autenticacao/tipos";
import { inicioDaUnidade } from "@/dominios/unidades/rotulos-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

const esquemaEntrada = z.object({
  identificador: z
    .string()
    .trim()
    .min(1, "Informe seu identificador."),
  senha: z.string().min(1, "Informe sua senha."),
});

type EstadoPreparacao = "preparando" | "pronto" | "falhou";

interface MensagemEntrada {
  titulo: string;
  texto: string;
}

interface PropriedadesTelaEntrada {
  retorno?: string;
  saidaConfirmada?: boolean;
}

function traduzirErroEntrada(erro: unknown): MensagemEntrada {
  if (erro instanceof ErroApi) {
    if (erro.codigo === "CREDENCIAIS_INVALIDAS") {
      return {
        titulo: "Não foi possível entrar",
        texto: "Identificador ou senha inválidos.",
      };
    }

    if (erro.codigo === "LIMITE_EXCEDIDO") {
      return {
        titulo: "Tentativas temporariamente limitadas",
        texto:
          "Muitas tentativas seguidas. Aguarde antes de tentar novamente.",
      };
    }

    if (erro.codigo === "CSRF_INVALIDO" || erro.codigo === "CSRF_AUSENTE") {
      return {
        titulo: "Proteção renovada",
        texto:
          "A proteção da sessão foi renovada. Envie os dados novamente.",
      };
    }

    if (erro.codigo === "VALIDACAO") {
      return {
        titulo: "Revise os dados",
        texto: "Confira o identificador e a senha antes de continuar.",
      };
    }
  }

  return {
    titulo: "Não foi possível entrar",
    texto: "A conexão com o painel falhou. Tente novamente.",
  };
}

export function TelaEntrada({
  retorno = "/administracao",
  saidaConfirmada = false,
}: PropriedadesTelaEntrada) {
  const roteador = useRouter();
  const clienteConsultas = useQueryClient();
  const [estadoPreparacao, setEstadoPreparacao] =
    useState<EstadoPreparacao>("preparando");
  const [mensagem, setMensagem] = useState<MensagemEntrada | null>(null);
  const [limiteExcedido, setLimiteExcedido] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CredenciaisEntrada>({
    resolver: zodResolver(esquemaEntrada),
    defaultValues: { identificador: "", senha: "" },
  });

  const prepararProtecao = useCallback(async () => {
    setEstadoPreparacao("preparando");
    try {
      await prepararCsrf();
      setEstadoPreparacao("pronto");
    } catch {
      setEstadoPreparacao("falhou");
    }
  }, []);

  useEffect(() => {
    let componenteAtivo = true;

    void prepararCsrf().then(
      () => {
        if (componenteAtivo) {
          setEstadoPreparacao("pronto");
        }
      },
      () => {
        if (componenteAtivo) {
          setEstadoPreparacao("falhou");
        }
      },
    );
    return () => {
      componenteAtivo = false;
    };
  }, []);

  useEffect(() => {
    if (!limiteExcedido) {
      return;
    }

    const temporizador = setTimeout(() => {
      setLimiteExcedido(false);
    }, 60_000);

    return () => clearTimeout(temporizador);
  }, [limiteExcedido]);

  async function enviar(credenciais: CredenciaisEntrada) {
    setMensagem(null);

    try {
      await entrar(credenciais);
      const sessaoAtual = await consultarSessao();
      clienteConsultas.setQueryData(["sessao"], sessaoAtual);
      const [unidade] = sessaoAtual.unidades;
      roteador.replace(
        sessaoAtual.unidades.length === 1 && unidade?.papel === "marketing"
          ? inicioDaUnidade(unidade)
          : obterRetornoSeguro(retorno),
      );
    } catch (erro) {
      const mensagemAtual = traduzirErroEntrada(erro);
      setMensagem(mensagemAtual);

      if (
        erro instanceof ErroApi &&
        (erro.codigo === "CSRF_INVALIDO" || erro.codigo === "CSRF_AUSENTE")
      ) {
        await prepararProtecao();
      }

      if (erro instanceof ErroApi && erro.codigo === "LIMITE_EXCEDIDO") {
        setLimiteExcedido(true);
      }
    }
  }

  const formularioDisponivel =
    estadoPreparacao === "pronto" && !limiteExcedido;

  return (
    <main
      id="conteudo-principal"
      className="pagina-entrada"
      tabIndex={-1}
    >
      <header className="cabecalho-marca cabecalho-marca--entrada">
        <p className="marca"><MarcaBelo /></p>
        <p className="marca-contexto">Sistema de operação</p>
      </header>

      <section className="manifesto-entrada" aria-labelledby="titulo-entrada">
        <p className="rotulo-marco">Acesso reservado · Equipe Belô</p>
        <h1 id="titulo-entrada">Entrar no painel</h1>
        <p className="resumo-entrada">
          Um começo calmo para um turno atento. Entre com sua identificação de
          trabalho; a unidade e as permissões vêm da sessão segura.
        </p>

        <div className="selo-sessao" aria-label="Proteções desta entrada">
          <span>Sessão protegida</span>
          <span>Contexto por unidade</span>
          <span>Sem token persistido</span>
        </div>
      </section>

      <section className="folha-entrada" aria-label="Credenciais de acesso">
        <div className="indice-folha" aria-hidden="true">
          <span>01</span>
          <span>IDENTIFICAÇÃO</span>
        </div>

        {saidaConfirmada ? (
          <p className="mensagem-sucesso" role="status">
            Saída confirmada. Até o próximo turno.
          </p>
        ) : null}

        <form className="formulario-entrada" onSubmit={handleSubmit(enviar)}>
          <div className="grupo-campo">
            <label htmlFor="identificador">Identificador</label>
            <input
              id="identificador"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={estadoPreparacao !== "pronto"}
              aria-describedby={
                errors.identificador ? "erro-identificador" : undefined
              }
              aria-invalid={Boolean(errors.identificador)}
              {...register("identificador")}
            />
            {errors.identificador ? (
              <p id="erro-identificador" className="erro-campo">
                {errors.identificador.message}
              </p>
            ) : null}
          </div>

          <div className="grupo-campo">
            <label htmlFor="senha">Senha</label>
            <input
              id="senha"
              type="password"
              autoComplete="current-password"
              disabled={estadoPreparacao !== "pronto"}
              aria-describedby={errors.senha ? "erro-senha" : undefined}
              aria-invalid={Boolean(errors.senha)}
              {...register("senha")}
            />
            {errors.senha ? (
              <p id="erro-senha" className="erro-campo">
                {errors.senha.message}
              </p>
            ) : null}
          </div>

          {mensagem ? (
            <div
              className="mensagem-erro"
              role="alert"
              aria-label={mensagem.titulo}
            >
              <strong>{mensagem.titulo}</strong>
              <span>{mensagem.texto}</span>
            </div>
          ) : null}

          {estadoPreparacao === "preparando" ? (
            <p className="estado-protecao" role="status">
              Protegendo sua entrada…
            </p>
          ) : null}

          {estadoPreparacao === "falhou" ? (
            <div className="recuperacao-protecao">
              <p role="alert">Não foi possível proteger esta entrada.</p>
              <button
                className="acao-textual"
                type="button"
                onClick={() => void prepararProtecao()}
              >
                Tentar novamente
              </button>
            </div>
          ) : null}

          <button
            className="botao-principal"
            type="submit"
            disabled={!formularioDisponivel || isSubmitting}
          >
            <span>{isSubmitting ? "Entrando…" : "Entrar"}</span>
            <span aria-hidden="true">↗</span>
          </button>
        </form>

        <p className="nota-seguranca">
          O painel não guarda sua senha nem cria uma cópia da sessão neste
          dispositivo.
        </p>
      </section>

      <footer className="rodape-painel rodape-painel--entrada">
        <p>Belô Delivery</p>
        <p>Continuidade para cada pedido.</p>
      </footer>
    </main>
  );
}
