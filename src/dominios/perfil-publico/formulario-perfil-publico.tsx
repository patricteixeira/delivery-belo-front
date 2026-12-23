"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import {
  alterarPerfilPublico,
  consultarPerfilPublico,
} from "@/dominios/perfil-publico/api-perfil-publico";
import {
  NOMES_DIAS,
  resumirExpediente,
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
    refetchOnWindowFocus: false,
  });

  const { control, register, reset, handleSubmit } = useForm<RascunhoPerfilPublico>({
    defaultValues: criarRascunhoPerfil(PERFIL_INICIAL),
  });

  const datas = useFieldArray({ control, name: "especiais" });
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
    () => {
      const avisos = [...validarExpediente(alteracoes?.horarios_funcionamento ?? [])];
      const especiais = rascunho.especiais ?? [];
      if (especiais.some((dia) => !dia.data)) avisos.push("Preencha a data especial ou remova a linha.");
      if (new Set(especiais.map((dia) => dia.data)).size !== especiais.length)
        avisos.push("Escolha apenas um horário para cada data.");
      if (especiais.some((dia) => dia.aberto && (!dia.abre || !dia.fecha || dia.abre >= dia.fecha)))
        avisos.push("Confira a abertura e o fechamento das datas especiais.");
      return avisos;
    },
    [alteracoes, rascunho.especiais],
  );
  const semExpediente = (alteracoes?.horarios_funcionamento ?? []).length === 0;
  const resumo = useMemo(
    () => resumirExpediente(alteracoes?.horarios_funcionamento ?? []),
    [alteracoes],
  );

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
      <section className="estado-perfil" role="alert">
        <p className="rotulo-marco">Acesso restrito</p>
        <h2>Perfil público</h2>
        <p>
          Você está sem permissão para consultar ou alterar o perfil público desta
          unidade.
        </p>
      </section>
    );
  }

  return (
    <section className="modulo-perfil" aria-labelledby="titulo-perfil-publico">
      <header className="cabecalho-perfil">
        <div>
          <p className="rotulo-marco">A casa por fora</p>
          <h2 id="titulo-perfil-publico">Perfil público</h2>
          <p className="apoio-cabecalho-perfil">
            Endereço e expediente desta casa, como o público vê. O estado de aberta ou
            fechada vem apenas do expediente.
          </p>
        </div>
        <span className="carimbo-perfil" aria-hidden="true">
          04 / VITRINE
        </span>
      </header>

      <div className="corpo-perfil">
        <form
          inert={!consulta.data}
          className="formulario-perfil"
          onSubmit={handleSubmit(() => {
            if (alteracoes && consulta.data && !pendencias.length) {
              const especiais = (rascunho.especiais ?? []).map(({ data, aberto, abre, fecha }) =>
                aberto ? { data, abre, fecha } : { data });
              const mudou = JSON.stringify(especiais) !== JSON.stringify(consulta.data?.horarios_especiais ?? []);
              mutacao.mutate(mudou ? { ...alteracoes, horarios_especiais: especiais } : alteracoes);
            }
          })}
        >
          <fieldset>
            <legend>
              Endereço <span>01</span>
            </legend>
            <p className="apoio-secao-perfil">
              É o que aparece na entrada do site e orienta quem vai retirar o pedido.
            </p>

            <div className="grade-endereco">
              {CAMPOS_ENDERECO.map(({ campo, rotulo }) => (
                <div className="campo-perfil" key={campo}>
                  <label>
                    <span>{rotulo}</span>
                    <input type="text" {...register(`endereco.${campo}` as const)} />
                  </label>
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>
              Expediente <span>02</span>
            </legend>
            <p className="apoio-secao-perfil">
              Cada dia aberto aceita um intervalo. Dia sem marcação é dia fechado, e a
              casa deixa de receber pedidos nesse dia.
            </p>

            <div className="semana-expediente">
              {NOMES_DIAS.map((nome, dia) => {
                const aberto = rascunho.dias?.[dia]?.aberto ?? false;

                return (
                  <fieldset
                    className={`dia-expediente${aberto ? "" : " dia-expediente--fechado"}`}
                    key={nome}
                  >
                    <legend>{nome}</legend>

                    <label className="chave-dia">
                      <input
                        type="checkbox"
                        {...register(`dias.${dia}.aberto` as const)}
                      />
                      <span>{ROTULOS_ABERTURA[dia]}</span>
                    </label>

                    <div className="horas-dia">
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
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend>Feriados e datas especiais <span>03</span></legend>
            <p className="apoio-secao-perfil">
              A mudança vale só para a data escolhida. No dia seguinte, o expediente normal volta automaticamente.
            </p>
            {datas.fields.map(({ id }, indice) => (
              <div className="data-especial" key={id}>
                <label>Data especial
                  <input type="date" required {...register(`especiais.${indice}.data`)} />
                </label>
                <label>
                  <input type="checkbox" {...register(`especiais.${indice}.aberto`)} />
                  Abrir nesse dia
                </label>
                {rascunho.especiais?.[indice]?.aberto ? <>
                  <label>Abre às<input type="time" required {...register(`especiais.${indice}.abre`)} /></label>
                  <label>Fecha às<input type="time" required {...register(`especiais.${indice}.fecha`)} /></label>
                </> : <strong>Fechado o dia todo</strong>}
                <button type="button" className="editar-data-especial" onClick={() => datas.remove(indice)}>Remover data</button>
              </div>
            ))}
            <button type="button" className="editar-data-especial"
              onClick={() => datas.append({ data: "", aberto: false, abre: "08:00", fecha: "20:30" })}>
              Adicionar data
            </button>
          </fieldset>

          {/* `role="status"` fica no invólucro: aplicado ao <ul>, substituiria o papel
              implícito de lista e deixaria os <li> sem contêiner para leitores de tela. */}
          <div className="avisos-perfil" role="status">
            {semExpediente ? (
              <p className="mensagem-perfil mensagem-perfil--atencao">
                Esta casa não aceita pedidos enquanto nenhum dia estiver aberto.
              </p>
            ) : null}

            {pendencias.length > 0 ? (
              <ul className="pendencias-perfil">
                {pendencias.map((pendencia) => (
                  <li key={pendencia}>{pendencia}</li>
                ))}
              </ul>
            ) : null}

            {mensagem ? (
              <p className={`mensagem-perfil mensagem-perfil--${mensagem.tipo}`}>
                {mensagem.texto}
              </p>
            ) : null}
          </div>

          <div className="acoes-perfil">
            <p>O site público muda assim que você salva.</p>
            <button
              className="botao-principal"
              disabled={!consulta.data || pendencias.length > 0 || mutacao.isPending}
              type="submit"
            >
              {mutacao.isPending ? "Salvando…" : "Salvar perfil público"}
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </form>

        <aside className="resumo-perfil" aria-label="Resumo do perfil público">
          <p className="rotulo-marco">Leitura antes de salvar</p>
          <strong>{resumo.titulo}</strong>
          <span>{resumo.detalhe}</span>

          <dl>
            {NOMES_DIAS.map((nome, dia) => {
              const diaRascunho = rascunho.dias?.[dia];

              return (
                <div key={nome}>
                  <dt>{nome}</dt>
                  <dd>
                    {diaRascunho?.aberto
                      ? `${diaRascunho.abre} – ${diaRascunho.fecha}`
                      : "fechada"}
                  </dd>
                </div>
              );
            })}
          </dl>

          <p>
            Para fechar só hoje, escolha a data em Feriados e datas especiais.
            Para uma pausa rápida, use Desligar cardápio na fila de pedidos.
          </p>
        </aside>
      </div>
    </section>
  );
}
