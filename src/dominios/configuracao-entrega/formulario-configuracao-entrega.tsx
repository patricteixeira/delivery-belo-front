"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
  alterarConfiguracaoEntrega,
  consultarConfiguracaoEntrega,
} from "@/dominios/configuracao-entrega/api-configuracao-entrega";
import {
  criarRascunhoConfiguracao,
  obterAlteracoesConfiguracao,
  validarRascunhoConfiguracao,
  type ErrosRascunhoConfiguracao,
  type RascunhoConfiguracaoEntrega,
} from "@/dominios/configuracao-entrega/regras-configuracao-entrega";
import type {
  AlteracoesConfiguracaoEntrega,
  ConfiguracaoEntrega,
} from "@/dominios/configuracao-entrega/tipos";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { podeAdministrarUnidade } from "@/dominios/unidades/rotulos-unidade";
import { ErroApi, type DetalheValidacao } from "@/infraestrutura/api/cliente-api";

const rascunhoInicial: RascunhoConfiguracaoEntrega = {
  aceita_retirada: false,
  aceita_entrega: false,
  modo_frete: "fixo",
  valor_frete: "0.00",
  faixas_frete: [],
  faixas_distancia: [],
  frete_gratis_distancia: false,
  frete_gratis_condicionado: { ate_km: "", acima_subtotal: "" },
  tempo_estimado_retirada_min: "20",
  tempo_estimado_entrega_min: "50",
};

function adicionarQuestoesValidacao(
  erros: ErrosRascunhoConfiguracao,
  contexto: z.RefinementCtx,
) {
  const campos = [
    "valor_frete",
    "faixas_frete",
    "faixas_distancia",
    "frete_gratis_condicionado",
    "tempo_estimado_retirada_min",
    "tempo_estimado_entrega_min",
  ] as const;

  for (const campo of campos) {
    if (erros[campo]) {
      contexto.addIssue({
        code: "custom",
        path: [campo],
        message: erros[campo],
      });
    }
  }

  erros.faixas?.forEach((erro, indice) => {
    if (erro.ate_subtotal) {
      contexto.addIssue({
        code: "custom",
        path: ["faixas_frete", indice, "ate_subtotal"],
        message: erro.ate_subtotal,
      });
    }
    if (erro.valor) {
      contexto.addIssue({
        code: "custom",
        path: ["faixas_frete", indice, "valor"],
        message: erro.valor,
      });
    }
  });
}

const esquemaRascunho = z
  .object({
    aceita_retirada: z.boolean(),
    aceita_entrega: z.boolean(),
    modo_frete: z.enum(["fixo", "gratis", "por_faixa", "por_distancia"]),
    valor_frete: z.string(),
    faixas_frete: z.array(
      z.object({ ate_subtotal: z.string(), valor: z.string() }),
    ),
    faixas_distancia: z.array(z.object({ ate_km: z.string(), valor: z.string(), tempo_minutos: z.string() })),
    frete_gratis_distancia: z.boolean(),
    frete_gratis_condicionado: z.object({ ate_km: z.string(), acima_subtotal: z.string() }),
    tempo_estimado_retirada_min: z.string(),
    tempo_estimado_entrega_min: z.string(),
  })
  .superRefine((rascunho, contexto) =>
    adicionarQuestoesValidacao(
      validarRascunhoConfiguracao(rascunho),
      contexto,
    ),
  );

function primeiroTextoValidacao(detalhe: DetalheValidacao): string {
  if (typeof detalhe === "string") {
    return detalhe;
  }
  if (Array.isArray(detalhe)) {
    return detalhe.length
      ? primeiroTextoValidacao(detalhe[0]!)
      : "Revise este campo.";
  }
  const primeiro = Object.values(detalhe)[0];
  return primeiro ? primeiroTextoValidacao(primeiro) : "Revise este campo.";
}

function extrairErrosServidor(erro: ErroApi): Record<string, string> {
  return Object.fromEntries(
    Object.entries(erro.campos ?? {}).map(([campo, detalhe]) => [
      campo,
      primeiroTextoValidacao(detalhe),
    ]),
  );
}

function possuiErros(erros: ErrosRascunhoConfiguracao) {
  return Boolean(
    erros.valor_frete ||
      erros.faixas_frete ||
      erros.faixas_distancia ||
      erros.frete_gratis_condicionado ||
      erros.tempo_estimado_retirada_min ||
      erros.tempo_estimado_entrega_min ||
      erros.faixas?.some((erro) => erro.ate_subtotal || erro.valor),
  );
}

function useProtecaoRascunho(alterado: boolean) {
  useEffect(() => {
    if (!alterado) {
      return;
    }

    const protegerFechamento = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = "";
    };
    const protegerNavegacao = (evento: MouseEvent) => {
      const alvo = evento.target;
      const link = alvo instanceof Element ? alvo.closest("a[href]") : null;
      if (
        link &&
        !window.confirm(
          "Descartar as alterações não salvas desta configuração?",
        )
      ) {
        evento.preventDefault();
      }
    };

    window.addEventListener("beforeunload", protegerFechamento);
    document.addEventListener("click", protegerNavegacao, true);
    return () => {
      window.removeEventListener("beforeunload", protegerFechamento);
      document.removeEventListener("click", protegerNavegacao, true);
    };
  }, [alterado]);
}

function ResumoConfiguracao({
  rascunho,
}: {
  rascunho: RascunhoConfiguracaoEntrega;
}) {
  const formas = [
    rascunho.aceita_retirada ? "retirada" : null,
    rascunho.aceita_entrega ? "entrega" : null,
  ].filter(Boolean);
  const resumoFormas = formas.length ? formas.join(" e ") : "atendimento pausado";
  const resumoFrete =
    rascunho.modo_frete === "gratis"
      ? "frete grátis"
      : rascunho.modo_frete === "fixo"
        ? `frete fixo de R$ ${rascunho.valor_frete || "—"}`
        : rascunho.modo_frete === "por_distancia" ? "Por distância do trajeto"
          : `${rascunho.faixas_frete.length} ${rascunho.faixas_frete.length === 1 ? "faixa" : "faixas"} de frete`;

  return (
    <aside className="resumo-configuracao" aria-label="Resumo da configuração">
      <p className="rotulo-marco">Leitura antes de salvar</p>
      <strong>{resumoFormas}</strong>
      <span>{resumoFrete}</span>
      <dl>
        <div>
          <dt>Retirada</dt>
          <dd>{rascunho.tempo_estimado_retirada_min || "—"} min</dd>
        </div>
        <div>
          <dt>Entrega</dt>
          <dd>{rascunho.tempo_estimado_entrega_min || "—"} min</dd>
        </div>
      </dl>
      <p>
        Mudanças valem somente para novos pedidos. Valores e estimativas já
        congelados permanecem intactos.
      </p>
    </aside>
  );
}

export function FormularioConfiguracaoEntrega() {
  const unidade = useUnidadeAtual();
  const permiteAdministracao = podeAdministrarUnidade(unidade.papel);
  const roteador = useRouter();
  const clienteConsultas = useQueryClient();
  const chaveConsulta = ["configuracao-entrega", unidade.slug] as const;
  const [mensagem, setMensagem] = useState<
    { tipo: "sucesso" | "erro"; texto: string } | undefined
  >();
  const [errosServidor, setErrosServidor] = useState<Record<string, string>>({});
  const consulta = useQuery({
    queryKey: chaveConsulta,
    queryFn: () => consultarConfiguracaoEntrega(unidade.slug),
    enabled: permiteAdministracao,
  });
  const {
    control,
    register,
    reset,
    handleSubmit,
    formState: { isDirty },
  } = useForm<RascunhoConfiguracaoEntrega>({
    resolver: zodResolver(esquemaRascunho),
    mode: "onChange",
    defaultValues: rascunhoInicial,
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "faixas_frete",
  });
  const faixasDistancia = useFieldArray({ control, name: "faixas_distancia" });
  const rascunho = useWatch({
    control,
    defaultValue: rascunhoInicial,
  }) as RascunhoConfiguracaoEntrega;
  const rascunhoAnterior = useRef(JSON.stringify(rascunhoInicial));
  const errosLocais = useMemo(
    () => validarRascunhoConfiguracao(rascunho),
    [rascunho],
  );

  useProtecaoRascunho(isDirty);

  useEffect(() => {
    if (consulta.data) {
      reset(criarRascunhoConfiguracao(consulta.data));
    }
  }, [consulta.data, reset]);

  useEffect(() => {
    const assinaturaAtual = JSON.stringify(rascunho);
    if (isDirty && assinaturaAtual !== rascunhoAnterior.current) {
      setMensagem(undefined);
      setErrosServidor({});
    }
    rascunhoAnterior.current = assinaturaAtual;
  }, [isDirty, rascunho]);

  const mutacao = useMutation({
    mutationFn: (alteracoes: AlteracoesConfiguracaoEntrega) =>
      alterarConfiguracaoEntrega(unidade.slug, alteracoes),
    onSuccess: (configuracaoAtualizada) => {
      clienteConsultas.setQueryData(chaveConsulta, configuracaoAtualizada);
      reset(criarRascunhoConfiguracao(configuracaoAtualizada));
      setErrosServidor({});
      setMensagem({ tipo: "sucesso", texto: "Configuração salva" });
    },
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.codigo === "NAO_AUTENTICADO") {
        clienteConsultas.clear();
        roteador.replace(
          `/administracao/entrar?retorno=${encodeURIComponent(`/administracao/${unidade.slug}/configuracao-entrega`)}`,
        );
        return;
      }

      if (erro instanceof ErroApi && erro.codigo === "VALIDACAO") {
        setErrosServidor(extrairErrosServidor(erro));
      }
      setMensagem({
        tipo: "erro",
        texto:
          erro instanceof ErroApi && erro.codigo === "SEM_PERMISSAO"
            ? "Seu vínculo não permite alterar esta configuração."
            : "A configuração não foi salva. Revise os campos e tente novamente.",
      });
    },
  });

  const sessaoExpirada =
    consulta.error instanceof ErroApi &&
    consulta.error.codigo === "NAO_AUTENTICADO";

  useEffect(() => {
    if (sessaoExpirada) {
      clienteConsultas.clear();
      roteador.replace(
        `/administracao/entrar?retorno=${encodeURIComponent(`/administracao/${unidade.slug}/configuracao-entrega`)}`,
      );
    }
  }, [clienteConsultas, roteador, sessaoExpirada, unidade.slug]);

  if (!permiteAdministracao) {
    return (
      <section className="estado-configuracao estado-configuracao--restrito" role="alert">
        <p className="rotulo-marco">Acesso restrito</p>
        <h2>Configuração reservada à gestão</h2>
        <p>
          Atendimento pode operar pedidos, mas somente gerência e administração
          alteram retirada, entrega, frete e estimativas.
        </p>
      </section>
    );
  }

  if (consulta.isPending || sessaoExpirada) {
    return (
      <p className="estado-configuracao" role="status">
        Abrindo a configuração da unidade…
      </p>
    );
  }

  if (consulta.isError) {
    const erro = consulta.error instanceof ErroApi ? consulta.error : undefined;
    return (
      <section className="estado-configuracao" role="alert">
        <p className="rotulo-marco">
          {erro?.codigo === "SEM_PERMISSAO" ? "Acesso restrito" : "Leitura interrompida"}
        </p>
        <h2>
          {erro?.codigo === "SEM_PERMISSAO"
            ? "Seu vínculo não permite consultar esta configuração."
            : erro?.codigo === "NAO_ENCONTRADO"
              ? "A unidade não está disponível."
              : "Não foi possível carregar a configuração."}
        </h2>
        {!erro || !["SEM_PERMISSAO", "NAO_ENCONTRADO"].includes(erro.codigo) ? (
          <button type="button" onClick={() => void consulta.refetch()}>
            Tentar novamente
          </button>
        ) : null}
      </section>
    );
  }

  const configuracaoBase = consulta.data as ConfiguracaoEntrega;

  function salvar(rascunhoValido: RascunhoConfiguracaoEntrega) {
    const alteracoes = obterAlteracoesConfiguracao(
      configuracaoBase,
      rascunhoValido,
    );
    if (Object.keys(alteracoes).length) {
      mutacao.mutate(alteracoes);
    }
  }

  const formularioInvalido = possuiErros(errosLocais);

  return (
    <section className="modulo-configuracao" aria-labelledby="titulo-configuracao-entrega">
      <header className="cabecalho-configuracao">
        <div>
          <p className="rotulo-marco">Ritmo da casa</p>
          <h2 id="titulo-configuracao-entrega">Configuração de entrega</h2>
          <p>Defina como a unidade atende antes que o próximo pedido chegue.</p>
        </div>
        <span className="carimbo-configuracao" aria-hidden="true">02 / SERVIÇO</span>
      </header>

      {mensagem ? (
        <p
          className={`mensagem-configuracao mensagem-configuracao--${mensagem.tipo}`}
          role={mensagem.tipo === "erro" ? "alert" : "status"}
        >
          {mensagem.texto}
        </p>
      ) : null}

      <div className="corpo-configuracao">
        <form
          className="formulario-configuracao"
          onSubmit={handleSubmit(salvar)}
          noValidate
        >
          <fieldset disabled={mutacao.isPending}>
            <legend>
              <span>01</span>
              Formas de atendimento
            </legend>
            <p className="apoio-secao-configuracao">
              Os canais podem ser combinados ou pausados conforme a operação da unidade.
            </p>
            <div className="opcoes-atendimento">
              <label>
                <input
                  type="checkbox"
                  aria-label="Aceita retirada"
                  {...register("aceita_retirada")}
                />
                <span>
                  <strong>Aceita retirada</strong>
                  <small>Cliente busca o pedido na unidade.</small>
                </span>
              </label>
              <label>
                <input
                  type="checkbox"
                  aria-label="Aceita entrega"
                  {...register("aceita_entrega")}
                />
                <span>
                  <strong>Aceita entrega</strong>
                  <small>A unidade despacha para o endereço informado.</small>
                </span>
              </label>
            </div>
          </fieldset>

          <fieldset disabled={mutacao.isPending}>
            <legend>
              <span>02</span>
              Regra de frete
            </legend>
            <div className="modos-frete">
              <label>
                <input
                  type="radio"
                  value="fixo"
                  aria-label="Frete fixo"
                  {...register("modo_frete")}
                />
                <span><strong>Frete fixo</strong><small>Um valor único por entrega.</small></span>
              </label>
              <label>
                <input
                  type="radio"
                  value="gratis"
                  aria-label="Frete grátis"
                  {...register("modo_frete")}
                />
                <span><strong>Frete grátis</strong><small>Sem cobrança de entrega.</small></span>
              </label>
              <label>
                <input
                  type="radio"
                  value="por_faixa"
                  aria-label="Frete por faixa"
                  {...register("modo_frete")}
                />
                <span><strong>Frete por faixa</strong><small>O subtotal reduz ou altera o frete.</small></span>
              </label>
              <label>
                <input type="radio" value="por_distancia" {...register("modo_frete")} aria-label="Frete por distância do trajeto" />
                <span><strong>Frete por distância do trajeto</strong><small>Taxa e prazo conforme os quilômetros até o endereço.</small></span>
              </label>
            </div>

            {rascunho.modo_frete === "fixo" ? (
              <div className="campo-configuracao campo-configuracao--monetario">
                <label htmlFor="valor-frete">Valor do frete fixo</label>
                <div><span aria-hidden="true">R$</span><input
                  id="valor-frete"
                  type="text"
                  inputMode="decimal"
                  aria-invalid={Boolean(errosLocais.valor_frete || errosServidor.valor_frete)}
                  aria-describedby={errosLocais.valor_frete || errosServidor.valor_frete ? "erro-valor-frete" : undefined}
                  {...register("valor_frete")}
                /></div>
                {errosServidor.valor_frete || errosLocais.valor_frete ? (
                  <p id="erro-valor-frete" className="erro-campo">
                    {errosServidor.valor_frete ?? errosLocais.valor_frete}
                  </p>
                ) : null}
              </div>
            ) : null}

            {rascunho.modo_frete === "gratis" ? (
              <p className="nota-modo-frete">O valor será normalizado para R$ 0,00 e nenhuma faixa será enviada.</p>
            ) : null}

            {rascunho.modo_frete === "por_faixa" ? (
              <div className="editor-faixas">
                <header>
                  <div>
                    <h3>Faixas por subtotal</h3>
                    <p>Na gravação, os limites são ordenados do menor para o maior.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => append({ ate_subtotal: "", valor: "" })}
                  >
                    Adicionar faixa
                  </button>
                </header>
                {errosServidor.faixas_frete || errosLocais.faixas_frete ? (
                  <p className="erro-campo" id="erro-faixas-frete">
                    {errosServidor.faixas_frete ?? errosLocais.faixas_frete}
                  </p>
                ) : null}
                <ol>
                  {fields.map((faixa, indice) => {
                    const erroFaixa = errosLocais.faixas?.[indice];
                    return (
                      <li key={faixa.id}>
                        <span className="indice-faixa" aria-hidden="true">
                          {String(indice + 1).padStart(2, "0")}
                        </span>
                        <div className="campo-configuracao campo-configuracao--monetario">
                          <label htmlFor={`faixa-${indice}-limite`}>
                            Subtotal até — faixa {indice + 1}
                          </label>
                          <div><span aria-hidden="true">R$</span><input
                            id={`faixa-${indice}-limite`}
                            type="text"
                            inputMode="decimal"
                            aria-invalid={Boolean(erroFaixa?.ate_subtotal)}
                            {...register(`faixas_frete.${indice}.ate_subtotal`)}
                          /></div>
                          {erroFaixa?.ate_subtotal ? <p className="erro-campo">{erroFaixa.ate_subtotal}</p> : null}
                        </div>
                        <div className="campo-configuracao campo-configuracao--monetario">
                          <label htmlFor={`faixa-${indice}-valor`}>
                            Valor do frete — faixa {indice + 1}
                          </label>
                          <div><span aria-hidden="true">R$</span><input
                            id={`faixa-${indice}-valor`}
                            type="text"
                            inputMode="decimal"
                            aria-invalid={Boolean(erroFaixa?.valor)}
                            {...register(`faixas_frete.${indice}.valor`)}
                          /></div>
                          {erroFaixa?.valor ? <p className="erro-campo">{erroFaixa.valor}</p> : null}
                        </div>
                        <button
                          type="button"
                          className="remover-faixa"
                          aria-label={`Remover faixa ${indice + 1}`}
                          onClick={() => remove(indice)}
                        >
                          Remover
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}
            {rascunho.modo_frete === "por_distancia" ? <div className="editor-faixas">
              <header>
                <div><h3>Faixas de distância</h3><p>A maior faixa define a área de entrega.</p></div>
                <button type="button" onClick={() => faixasDistancia.append({ ate_km: "", valor: "", tempo_minutos: "" })}>Adicionar faixa de distância</button>
              </header>
              <label className="controle-binario-configuracao">
                <input
                  type="checkbox"
                  aria-labelledby="rotulo-frete-gratis-distancia"
                  aria-describedby="descricao-frete-gratis-distancia"
                  {...register("frete_gratis_distancia")}
                />
                <span>
                  <strong id="rotulo-frete-gratis-distancia">Entrega grátis dentro da área</strong>
                  <small id="descricao-frete-gratis-distancia">Os valores ficam salvos e o prazo continua por faixa.</small>
                </span>
              </label>
              {errosServidor.faixas_distancia || errosLocais.faixas_distancia ? <p className="erro-campo" role="status">{errosServidor.faixas_distancia ?? errosLocais.faixas_distancia}</p> : null}
              <ol className="faixas-distancia">
                {faixasDistancia.fields.map((faixa, indice) => <li key={faixa.id}>
                  <label className="campo-configuracao">Até (km) — faixa {indice + 1}<input inputMode="decimal" {...register(`faixas_distancia.${indice}.ate_km`)} /></label>
                  <label className="campo-configuracao">Taxa (R$) — faixa {indice + 1}<input inputMode="decimal" {...register(`faixas_distancia.${indice}.valor`)} /></label>
                  <label className="campo-configuracao">Prazo (min) — faixa {indice + 1}<input type="number" min="1" max="1440" {...register(`faixas_distancia.${indice}.tempo_minutos`)} /></label>
                  <button type="button" className="remover-faixa" aria-label={`Remover faixa de distância ${indice + 1}`} onClick={() => faixasDistancia.remove(indice)}>Remover</button>
                </li>)}
              </ol>
            </div> : null}
            <div className="editor-faixas">
              <h3>Frete grátis por distância e subtotal</h3>
              <p>Válido no frete por trajeto. Preencha os dois campos ou deixe ambos em branco.</p>
              <div className="campos-estimativa">
                <label className="campo-configuracao">
                  Frete grátis até (km)
                  <input inputMode="decimal" {...register("frete_gratis_condicionado.ate_km")} />
                </label>
                <label className="campo-configuracao">
                  Frete grátis acima de (R$)
                  <input inputMode="decimal" {...register("frete_gratis_condicionado.acima_subtotal")} />
                </label>
              </div>
              {errosServidor.frete_gratis_condicionado || errosLocais.frete_gratis_condicionado ? (
                <p className="erro-campo" role="status">
                  {errosServidor.frete_gratis_condicionado ?? errosLocais.frete_gratis_condicionado}
                </p>
              ) : null}
            </div>
          </fieldset>

          <fieldset disabled={mutacao.isPending}>
            <legend>
              <span>03</span>
              Estimativas
            </legend>
            <p className="apoio-secao-configuracao">
              Informe minutos inteiros entre 1 e 1440. São promessas comunicadas no pedido novo.
            </p>
            <div className="campos-estimativa">
              <div className="campo-configuracao">
                <label htmlFor="tempo-retirada">Estimativa para retirada</label>
                <div><input
                  id="tempo-retirada"
                  type="number"
                  min="1"
                  max="1440"
                  aria-invalid={Boolean(errosLocais.tempo_estimado_retirada_min || errosServidor.tempo_estimado_retirada_min)}
                  {...register("tempo_estimado_retirada_min")}
                /><span>min</span></div>
                {errosServidor.tempo_estimado_retirada_min || errosLocais.tempo_estimado_retirada_min ? (
                  <p className="erro-campo">{errosServidor.tempo_estimado_retirada_min ?? errosLocais.tempo_estimado_retirada_min}</p>
                ) : null}
              </div>
              <div className="campo-configuracao">
                <label htmlFor="tempo-entrega">Estimativa para entrega</label>
                <div><input
                  id="tempo-entrega"
                  type="number"
                  min="1"
                  max="1440"
                  aria-invalid={Boolean(errosLocais.tempo_estimado_entrega_min || errosServidor.tempo_estimado_entrega_min)}
                  {...register("tempo_estimado_entrega_min")}
                /><span>min</span></div>
                {errosServidor.tempo_estimado_entrega_min || errosLocais.tempo_estimado_entrega_min ? (
                  <p className="erro-campo">{errosServidor.tempo_estimado_entrega_min ?? errosLocais.tempo_estimado_entrega_min}</p>
                ) : null}
              </div>
            </div>
          </fieldset>

          <div className="acoes-configuracao">
            <p>{isDirty ? "Alterações ainda não salvas" : "Configuração sincronizada"}</p>
            <button
              className="botao-principal"
              type="submit"
              disabled={!isDirty || formularioInvalido || mutacao.isPending}
            >
              <span>{mutacao.isPending ? "Salvando…" : "Salvar configuração"}</span>
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </form>

        <ResumoConfiguracao rascunho={rascunho} />
      </div>
    </section>
  );
}
