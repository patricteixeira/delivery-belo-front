"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  alterarPerfilPublico,
  consultarPerfilPublico,
} from "@/dominios/perfil-publico/api-perfil-publico";
import {
  NOMES_DIAS,
  validarExpediente,
} from "@/dominios/perfil-publico/regras-expediente";
import {
  criarRascunhoPerfil,
  obterAlteracoesPerfil,
  type RascunhoPerfilPublico,
} from "@/dominios/perfil-publico/rascunho-perfil";
import type {
  AlteracoesPerfilPublico,
  PerfilPublico,
} from "@/dominios/perfil-publico/tipos";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { podeAdministrarUnidade } from "@/dominios/unidades/rotulos-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

// A preposição muda de dia para dia; escrever "Aberta em segunda" seria português torto
// num rótulo que o leitor de tela anuncia inteiro.
const ROTULOS_ABERTURA = [
  "Aberta na segunda",
  "Aberta na terça",
  "Aberta na quarta",
  "Aberta na quinta",
  "Aberta na sexta",
  "Aberta no sábado",
  "Aberta no domingo",
] as const;

const CAMPOS_ENDERECO = [
  { campo: "cep", rotulo: "CEP" },
  { campo: "logradouro", rotulo: "Logradouro" },
  { campo: "numero", rotulo: "Número" },
  { campo: "complemento", rotulo: "Complemento" },
  { campo: "bairro", rotulo: "Bairro" },
  { campo: "cidade", rotulo: "Cidade" },
] as const;

const PERFIL_INICIAL: PerfilPublico = { endereco: {}, horarios_funcionamento: [] };

export function FormularioPerfilPublico() {
  const unidade = useUnidadeAtual();
  const permiteAdministracao = podeAdministrarUnidade(unidade.papel);
  const clienteConsultas = useQueryClient();
  const chaveConsulta = ["perfil-publico", unidade.slug] as const;
  const [mensagem, setMensagem] = useState<
    { tipo: "sucesso" | "erro"; texto: string } | undefined
  >();

  const consulta = useQuery({
    queryKey: chaveConsulta,
    queryFn: () => consultarPerfilPublico(unidade.slug),
    enabled: permiteAdministracao,
  });

  const { control, register, reset, handleSubmit } = useForm<RascunhoPerfilPublico>({
    defaultValues: criarRascunhoPerfil(PERFIL_INICIAL),
  });

  const rascunho = useWatch({ control }) as RascunhoPerfilPublico;

  useEffect(() => {
    if (consulta.data) {
      reset(criarRascunhoPerfil(consulta.data));
    }
  }, [consulta.data, reset]);

  const alteracoes = useMemo(
    () => (rascunho.dias ? obterAlteracoesPerfil(rascunho) : undefined),
    [rascunho],
  );
  const pendencias = useMemo(
    () => validarExpediente(alteracoes?.horarios_funcionamento ?? []),
    [alteracoes],
  );
  const semExpediente = (alteracoes?.horarios_funcionamento ?? []).length === 0;

  const mutacao = useMutation({
    mutationFn: (dados: AlteracoesPerfilPublico) =>
      alterarPerfilPublico(unidade.slug, dados),
    onSuccess: (perfilAtualizado) => {
      clienteConsultas.setQueryData(chaveConsulta, perfilAtualizado);
      reset(criarRascunhoPerfil(perfilAtualizado));
      setMensagem({ tipo: "sucesso", texto: "Perfil atualizado" });
    },
    onError: (erro) => {
      setMensagem({
        tipo: "erro",
        // A mensagem do backend nomeia o campo e a razão; substituí-la por um texto
        // genérico esconderia justamente o que a pessoa precisa corrigir.
        texto:
          erro instanceof ErroApi
            ? erro.mensagem
            : "O perfil não foi salvo. Tente novamente.",
      });
    },
  });

  if (!permiteAdministracao) {
    return (
      <section className="painel-secao">
        <h2>Perfil público</h2>
        <p>
          Você está sem permissão para consultar ou alterar o perfil público desta
          unidade.
        </p>
      </section>
    );
  }

  return (
    <section className="painel-secao perfil-publico">
      <h2>Perfil público</h2>
      <p className="perfil-publico-linha-fina">
        Endereço e expediente desta casa, como o público vê. O estado de aberta ou
        fechada vem apenas do expediente.
      </p>

      <form
        onSubmit={handleSubmit(() => {
          if (alteracoes) {
            mutacao.mutate(alteracoes);
          }
        })}
      >
        <fieldset className="perfil-publico-endereco">
          <legend>Endereço</legend>

          {CAMPOS_ENDERECO.map(({ campo, rotulo }) => (
            <label key={campo}>
              <span>{rotulo}</span>
              <input type="text" {...register(`endereco.${campo}` as const)} />
            </label>
          ))}
        </fieldset>

        <div className="perfil-publico-semana">
          {NOMES_DIAS.map((nome, dia) => {
            const aberto = rascunho.dias?.[dia]?.aberto ?? false;

            return (
              <fieldset key={nome} className="perfil-publico-dia">
                <legend>{nome}</legend>

                <label>
                  <input
                    type="checkbox"
                    {...register(`dias.${dia}.aberto` as const)}
                  />
                  <span>{ROTULOS_ABERTURA[dia]}</span>
                </label>

                <label>
                  <span>Abre</span>
                  <input
                    disabled={!aberto}
                    type="time"
                    {...register(`dias.${dia}.abre` as const)}
                  />
                </label>

                <label>
                  <span>Fecha</span>
                  <input
                    disabled={!aberto}
                    type="time"
                    {...register(`dias.${dia}.fecha` as const)}
                  />
                </label>
              </fieldset>
            );
          })}
        </div>

        {/* `role="status"` fica no invólucro: aplicado ao <ul>, substituiria o papel
            implícito de lista e deixaria os <li> sem contêiner para leitores de tela. */}
        <div role="status">
          {semExpediente ? (
            <p className="perfil-publico-aviso">
              Esta casa não aceita pedidos enquanto nenhum dia estiver aberto.
            </p>
          ) : null}

          {pendencias.length > 0 ? (
            <ul className="perfil-publico-pendencias">
              {pendencias.map((pendencia) => (
                <li key={pendencia}>{pendencia}</li>
              ))}
            </ul>
          ) : null}

          {mensagem ? (
            <p className={`perfil-publico-mensagem perfil-publico-${mensagem.tipo}`}>
              {mensagem.texto}
            </p>
          ) : null}
        </div>

        <button
          disabled={pendencias.length > 0 || mutacao.isPending}
          type="submit"
        >
          {mutacao.isPending ? "Salvando…" : "Salvar perfil público"}
        </button>
      </form>
    </section>
  );
}
