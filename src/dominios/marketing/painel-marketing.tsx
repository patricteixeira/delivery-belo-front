"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import {
  podeAcessarMarketing,
  podeAdministrarUnidade,
} from "@/dominios/unidades/rotulos-unidade";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import { EnvioEmail, processando, type Remetente } from "./envio-email";
import estilos from "./marketing.module.css";

const segmentos = {
  todos: "Todos que autorizaram e-mail",
  novos: "Inscritos sem pedido confirmado",
  recentes: "Compraram nos últimos 30 dias",
  "30": "Sem comprar há 30 dias ou mais",
  "60": "Sem comprar há 60 dias ou mais",
  "90": "Sem comprar há 90 dias ou mais",
  aniversario: "Aniversariantes do dia",
};
type Segmento = keyof typeof segmentos;
type Contato = {
  nome: string;
  canal: "email" | "whatsapp";
  destino: string;
  confirmada_em: string;
};
type Conteudo = {
  assunto: string;
  mensagem: string;
  segmento: Segmento;
  percentual: number | null;
  frete_gratis: boolean;
  arte: string | null;
  botao: string;
  link_destino: string;
};
type Rascunho = Partial<Conteudo> & { id: number; atualizado_em: string };
type Origem = Partial<Conteudo> & { rascunho?: number };
type Campanha = Conteudo & {
  agendada_para: string | null;
  id: number;
  ativa: boolean;
  criado_em: string;
  enviados: number;
  pendentes: number;
  cancelados: number;
  incertos: number;
  falhas: number;
  resgates: number;
};
type Painel = {
  remetente?: Remetente;
  rascunhos?: Rascunho[];
  contatos: Contato[];
  email_pronto: boolean;
  campanhas: Campanha[];
  publicos: Record<Segmento, number>;
};
const secoes = [
  "Campanhas",
  "Contatos",
  "Resultados",
  "Divulgar cadastro",
  "Envio de e-mail",
] as const;
type Secao = (typeof secoes)[number];
const data = (valor: string) =>
  new Date(valor).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
function horario(valor: string) {
  return new Date(valor).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
}
const pessoas = (numero: number) =>
  numero === 1 ? "1 pessoa" : numero + " pessoas";

export function PainelMarketing() {
  const unidade = useUnidadeAtual();
  if (!podeAcessarMarketing(unidade.papel))
    return (
      <p role="alert">Seu perfil não tem acesso ao Marketing desta unidade.</p>
    );
  return (
    <Gestao
      slug={unidade.slug}
      administra={podeAdministrarUnidade(unidade.papel)}
    />
  );
}

function Gestao({ slug, administra }: { slug: string; administra: boolean }) {
  const rota =
    "/api/administracao/unidades/" + encodeURIComponent(slug) + "/marketing/";
  const [secao, abrir] = useState<Secao>("Campanhas");
  const [aviso, avisar] = useState("");
  const [origem, editar] = useState<Origem | null>(null);
  function iniciar(item: Origem) {
    if (
      origem &&
      !window.confirm(
        "Abrir outra campanha? As alterações sem salvar serão perdidas.",
      )
    )
      return;
    avisar("");
    editar(item);
    abrir("Campanhas");
  }
  const consulta = useQuery({
    queryKey: [rota],
    queryFn: () => clienteApi.solicitar<Painel>(rota),
    retry: false,
    refetchInterval: ({ state }) => {
      const dados = state.data?.remetente;
      if (processando(dados?.estado) || processando(dados?.previa)) return 5000;
      return secao === "Resultados" ? 30000 : false;
    },
  });
  const dados = consulta.data;
  const podeConfigurar = administra && !!dados?.remetente?.configuravel;
  const visiveis = secoes.filter(
    (item) => item !== "Envio de e-mail" || podeConfigurar,
  );
  const aberta =
    secao === "Envio de e-mail" && !podeConfigurar ? "Campanhas" : secao;
  function concluir(texto: string, destino: Secao = "Resultados") {
    avisar(texto);
    editar(null);
    abrir(destino);
    void consulta.refetch();
  }
  return (
    <section className={estilos.area}>
      <header className={estilos.cabecalho}>
        <div>
          <p className={estilos.marca}>Relacionamento com clientes</p>
          <h2>Marketing</h2>
        </div>
        <a
          className={estilos.link}
          href="/marketing/manual-belo.pdf"
          target="_blank"
          rel="noopener"
        >
          Abrir manual da equipe ↗
        </a>
      </header>
      <nav className={estilos.abas} aria-label="Marketing">
        {visiveis.map((item) => (
          <button
            key={item}
            aria-pressed={aberta === item}
            onClick={() => {
              abrir(item);
              avisar("");
            }}
          >
            {item}
          </button>
        ))}
      </nav>
      {aviso && (
        <p className={estilos.aviso} role="status">
          {aviso}
        </p>
      )}
      {consulta.isPending ? (
        <p role="status">Carregando…</p>
      ) : !dados ? (
        <p role="alert">
          Não foi possível carregar os dados.{" "}
          <button onClick={() => void consulta.refetch()}>
            Tentar novamente
          </button>
        </p>
      ) : (
        <>
          {aberta === "Envio de e-mail" && (
            <EnvioEmail dados={dados.remetente} rota={rota} />
          )}
          {!dados.email_pronto && aberta !== "Envio de e-mail" && (
            <div className={estilos.aviso} role="status">
              <strong>Envio de e-mail indisponível.</strong> Você pode criar a
              campanha e salvar um rascunho para enviar depois.
              {podeConfigurar && (
                <>
                  {" "}
                  <button
                    className={estilos.link}
                    onClick={() => abrir("Envio de e-mail")}
                  >
                    Configurar envio
                  </button>
                </>
              )}
            </div>
          )}
          {aberta === "Campanhas" && !origem && (
            <div className={estilos.chamada}>
              <div>
                <p className={estilos.marca}>Campanhas por e-mail</p>
                <h3>
                  {dados.publicos.todos === 1
                    ? "1 pessoa autorizou"
                    : dados.publicos.todos + " pessoas autorizaram"}{" "}
                  o envio
                </h3>
                <p>
                  {dados.publicos.todos
                    ? "Escolha o público, escreva a mensagem e confira tudo antes de enviar."
                    : "Divulgue o cadastro para começar a sua lista. Só entra quem confirmar o e-mail."}
                </p>
                <div className={estilos.acoes}>
                  <button
                    className={estilos.principal}
                    onClick={() => iniciar({})}
                  >
                    Nova campanha
                  </button>
                  <button
                    className={estilos.link}
                    onClick={() => abrir("Divulgar cadastro")}
                  >
                    Ver link e QR Code
                  </button>
                </div>
              </div>
              <aside>
                <strong>Aniversários</strong>
                <p>
                  {dados.campanhas.find(
                    (item) => item.segmento === "aniversario" && item.ativa,
                  )?.assunto ??
                    "Crie uma campanha e escolha “Aniversariantes do dia” para automatizar os parabéns."}
                </p>
                <button
                  className={estilos.link}
                  onClick={() => abrir("Resultados")}
                >
                  Ver campanhas e encerrar
                </button>
              </aside>
            </div>
          )}
          {aberta === "Campanhas" && !origem && !!dados.rascunhos?.length && (
            <Rascunhos itens={dados.rascunhos} rota={rota} iniciar={iniciar} />
          )}
          <div hidden={aberta !== "Campanhas"}>
            {origem && (
              <Editor
                key={origem.rascunho ?? origem.assunto ?? "nova"}
                origem={origem}
                slug={slug}
                salvo={() =>
                  concluir(
                    "Rascunho salvo. Nenhum e-mail foi enviado.",
                    "Campanhas",
                  )
                }
                dados={dados}
                rota={rota}
                concluir={concluir}
                cancelar={() => editar(null)}
              />
            )}
          </div>
          {secao === "Contatos" && <Contatos contatos={dados.contatos} />}
          {secao === "Resultados" && (
            <Resultados
              iniciar={iniciar}
              campanhas={dados.campanhas}
              rota={rota}
            />
          )}
          {secao === "Divulgar cadastro" && <Divulgar slug={slug} />}
        </>
      )}
    </section>
  );
}

function Rascunhos({
  itens,
  rota,
  iniciar,
}: {
  itens: Rascunho[];
  rota: string;
  iniciar: (item: Origem) => void;
}) {
  const consultas = useQueryClient();
  const excluir = useMutation({
    mutationFn: (id: number) =>
      clienteApi.solicitar(rota + "rascunhos/" + id + "/", {
        metodo: "DELETE",
      }),
    onSuccess: () => consultas.invalidateQueries({ queryKey: [rota] }),
  });
  return (
    <section className={estilos.rascunhos}>
      <h3>Rascunhos da equipe</h3>
      <p>
        Os rascunhos ficam disponíveis para reutilizar, mesmo depois do envio.
      </p>
      {excluir.isError && (
        <p role="alert">
          Não foi possível excluir. Atualize a página e tente de novo.
        </p>
      )}
      {itens.map((item) => (
        <article key={item.id} className={estilos.linha}>
          <div>
            <h4>{item.assunto || "Sem assunto"}</h4>
            <small>Salvo em {horario(item.atualizado_em)}</small>
          </div>
          <div className={estilos.acoes}>
            <button
              className={estilos.principal}
              onClick={() => iniciar({ ...item, rascunho: item.id })}
            >
              Continuar editando
            </button>
            <button
              className={estilos.link}
              disabled={excluir.isPending}
              onClick={() => {
                if (window.confirm("Excluir este rascunho da equipe?"))
                  excluir.mutate(item.id);
              }}
            >
              Excluir
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

function Editor({
  origem,
  slug,
  salvo,
  dados,
  rota,
  concluir,
  cancelar,
}: {
  origem: Origem;
  slug: string;
  salvo: () => void;
  dados: Painel;
  rota: string;
  concluir: (aviso: string) => void;
  cancelar: () => void;
}) {
  const [segmento, selecionar] = useState<Segmento>(origem.segmento ?? "todos");
  const [assunto, definirAssunto] = useState(origem.assunto ?? "");
  const [mensagem, definirMensagem] = useState(origem.mensagem ?? "");
  const [beneficio, definirBeneficio] = useState(
    origem.frete_gratis ? "frete" : origem.percentual ? "percentual" : "nenhum",
  );
  const [desconto, definirDesconto] = useState(String(origem.percentual ?? ""));
  const [botao, definirBotao] = useState(origem.botao ?? "");
  const [link, definirLink] = useState(origem.link_destino ?? "");
  const [arte, definirArte] = useState(origem.arte ?? "");
  const [quando, definirQuando] = useState("agora");
  const [agenda, agendar] = useState("");
  const [erroData, avisarData] = useState(false);
  const [revisao, revisar] = useState<{ chave: string; total: number } | null>(
    null,
  );
  const aniversario = segmento === "aniversario";
  const total = dados.publicos[segmento];
  const duplicada =
    aniversario &&
    dados.campanhas.some((c) => c.ativa && c.segmento === "aniversario");
  const consultas = useQueryClient();
  const agendada = !aniversario && quando === "agendar";
  const instante = agendada && agenda ? agenda + ":00-03:00" : undefined;
  const conteudo = {
    ...(assunto.trim() ? { assunto: assunto.trim() } : {}),
    ...(mensagem.trim() ? { mensagem: mensagem.trim() } : {}),
    segmento,
    ...(beneficio === "percentual" && desconto
      ? { percentual: Number(desconto) }
      : {}),
    frete_gratis: beneficio === "frete",
    botao: botao.trim(),
    link_destino: link.trim(),
    arte: arte || null,
  };
  const imagem = useMutation({
    mutationFn: (arquivo: File) => {
      const corpo = new FormData();
      corpo.append("arquivo", arquivo);
      return clienteApi.solicitar<{ arte: string }>(rota + "artes/", {
        metodo: "POST",
        corpo,
      });
    },
    onSuccess: ({ arte }) => definirArte(arte),
  });
  const figura = arte && (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt="Imagem da campanha"
      src={
        "/api/unidades/" +
        encodeURIComponent(slug) +
        "/marketing/artes/" +
        arte +
        "/"
      }
      className={estilos.arte}
    />
  );
  const rascunho = useMutation({
    mutationFn: () =>
      clienteApi.solicitar(
        rota + "rascunhos/" + (origem.rascunho ? origem.rascunho + "/" : ""),
        { metodo: "POST", corpo: conteudo },
      ),
    onSuccess: salvo,
    retry: false,
  });
  const previa = useMutation({
    mutationFn: () =>
      clienteApi.solicitar(rota + "previa/", {
        metodo: "POST",
        corpo: conteudo,
      }),
    onSuccess: () => consultas.invalidateQueries({ queryKey: [rota] }),
    retry: false,
  });
  const envio = useMutation({
    mutationFn: async (chave: string) =>
      clienteApi.solicitar(rota, {
        metodo: "POST",
        corpo: {
          chave,
          total_revisado: total,
          ...conteudo,
          agendada_para: instante,
        },
      }),
    retry: false,
    onError: () => consultas.invalidateQueries({ queryKey: [rota] }),
    onSuccess: () =>
      concluir(
        aniversario
          ? "Aniversários ativados. O envio será automático a cada dia."
          : instante
            ? "Campanha agendada para " + horario(instante) + " (Brasília)."
            : "Campanha na fila. Acompanhe os envios abaixo.",
      ),
  });
  function preparar(evento: FormEvent) {
    evento.preventDefault();
    if (instante && !(Date.parse(instante) > Date.now())) {
      avisarData(true);
      return;
    }
    if (
      !revisao &&
      !imagem.isPending &&
      !rascunho.isPending &&
      assunto.trim() &&
      mensagem.trim()
    )
      revisar({ chave: crypto.randomUUID(), total });
  }
  if (revisao)
    return (
      <section className={estilos.bloco} aria-label="Revisão">
        <p className={estilos.marca}>Último passo</p>
        <h3>Confira antes de {aniversario ? "ativar" : "enviar"}</h3>
        <p>
          {segmentos[segmento]} · {pessoas(revisao.total)}{" "}
          {aniversario ? "hoje" : ""}
        </p>
        {instante && (
          <p>
            <strong>Envio em {horario(instante)} (Brasília)</strong>. O público
            é escolhido agora. Quem sair da lista antes do envio não receberá o
            e-mail.
          </p>
        )}
        <div className={estilos.carta}>
          <h4>{assunto}</h4>
          {figura}
          <p className={estilos.texto}>{mensagem}</p>
          {beneficio !== "nenhum" && (
            <p>
              <strong>
                {beneficio === "frete"
                  ? "Frete grátis"
                  : desconto + "% de desconto nos produtos"}
              </strong>{" "}
              · Código individual gerado pela Belô
            </p>
          )}
          {link && (
            <a
              className={estilos.link}
              href={link}
              target="_blank"
              rel="noopener noreferrer"
            >
              {botao || "Ver oferta"} · {link}
            </a>
          )}
          <small>
            O sistema inclui os links do cardápio e de cancelamento da
            inscrição.
          </small>
        </div>
        <p>
          {aniversario
            ? "A campanha ficará ativa para os próximos aniversários, inclusive os de hoje."
            : "Cada pessoa receberá um e-mail separado. Não é possível recolher mensagens já enviadas."}
        </p>
        {dados.email_pronto && dados.remetente?.ativo && (
          <div className={estilos.teste}>
            <button
              className={estilos.link}
              disabled={
                previa.isPending ||
                envio.isPending ||
                processando(dados.remetente.previa)
              }
              onClick={() => previa.mutate()}
            >
              Enviar teste para {dados.remetente.ativo}
            </button>
            <p>
              Só a equipe recebe a prévia. O cupom de exemplo não vale em
              pedidos.
            </p>
            {previa.isError && (
              <p role="alert">
                {previa.error instanceof ErroApi && previa.error.status === 429
                  ? "Aguarde 30 segundos antes de repetir o teste."
                  : "Não foi possível enviar o teste. Revise a campanha e tente de novo."}
              </p>
            )}
            {previa.isSuccess && (
              <p role="status">
                {dados.remetente.previa === "enviado"
                  ? "Teste aceito pelo serviço de envio. Confira a caixa do remetente."
                  : dados.remetente.previa === "falha"
                    ? "O teste falhou. Avise a administração antes de disparar a campanha."
                    : "Teste na fila. Aguarde a confirmação."}
              </p>
            )}
          </div>
        )}
        {!aniversario && !total && (
          <p role="status">
            Sem destinatários. Escolha outro público ou salve um rascunho.
          </p>
        )}
        {total !== revisao.total && (
          <p role="alert">O público mudou. Volte e revise a quantidade.</p>
        )}
        {envio.isError && total === revisao.total && (
          <p role="alert">
            {envio.error instanceof ErroApi && envio.error.status === 400
              ? "Confira o horário, o link, o público e se já existe uma campanha de aniversário ativa."
              : "Não foi possível confirmar o envio. Confira Resultados antes de tentar novamente."}
          </p>
        )}
        <div className={estilos.acoes}>
          <button
            className={estilos.principal}
            disabled={
              !dados.email_pronto ||
              envio.isPending ||
              previa.isPending ||
              duplicada ||
              (!aniversario && !total) ||
              total !== revisao.total
            }
            onClick={() => envio.mutate(revisao.chave)}
          >
            {envio.isPending
              ? "Confirmando…"
              : aniversario
                ? "Ativar aniversários"
                : (instante ? "Agendar para " : "Enviar para ") +
                  pessoas(total)}
          </button>
          <button
            className={estilos.link}
            disabled={envio.isPending}
            onClick={() => {
              envio.reset();
              previa.reset();
              revisar(null);
            }}
          >
            Voltar e editar
          </button>
        </div>
      </section>
    );
  return (
    <form className={estilos.bloco} onSubmit={preparar}>
      <h3>{origem.rascunho ? "Editar rascunho" : "Nova campanha"}</h3>
      <label>
        Quem vai receber?
        <select
          value={segmento}
          onChange={(evento) => selecionar(evento.target.value as Segmento)}
        >
          {(
            [
              "todos",
              "novos",
              "recentes",
              "30",
              "60",
              "90",
              "aniversario",
            ] as const
          ).map((chave) => (
            <option key={chave} value={chave}>
              {segmentos[chave]}
            </option>
          ))}
        </select>
      </label>
      <p>
        <strong>
          {pessoas(total)}
          {aniversario ? " hoje" : ""}.
        </strong>{" "}
        {aniversario
          ? "O sistema envia automaticamente no dia de cada aniversário, enquanto a campanha estiver ativa."
          : segmento === "todos"
            ? "Só entram os e-mails confirmados."
            : segmento === "novos"
              ? "Inscritos sem compra confirmada com o telefone cadastrado nesta unidade."
              : "Consideramos o último pedido confirmado pelo telefone cadastrado, nesta unidade. Quem nunca comprou fica fora."}
      </p>
      {duplicada && (
        <p role="alert">
          Já há uma campanha de aniversário. Encerre a anterior em Resultados.
        </p>
      )}
      <label>
        Assunto do e-mail
        <input
          required
          maxLength={120}
          placeholder="Ex. Um café especial para você"
          value={assunto}
          onChange={(evento) => definirAssunto(evento.target.value)}
        />
      </label>
      <label>
        Mensagem
        <textarea
          required
          rows={5}
          maxLength={1600}
          placeholder="Escreva aqui o convite. O cupom e o link do cardápio entram automaticamente."
          value={mensagem}
          onChange={(evento) => definirMensagem(evento.target.value)}
        />
      </label>
      <fieldset className={estilos.campo}>
        <legend>Arte e botão · opcionais</legend>
        <p>
          Use uma imagem pública da campanha, sem dados pessoais. JPG, PNG ou
          WebP de até 5 MB.
        </p>
        <label>
          Imagem da campanha
          <input
            type="file"
            accept="image/jpeg,image/webp,image/png"
            disabled={imagem.isPending || rascunho.isPending}
            onChange={(evento) => {
              const arquivo = evento.currentTarget.files?.[0];
              if (arquivo) imagem.mutate(arquivo);
              evento.currentTarget.value = "";
            }}
          />
        </label>
        {imagem.isPending && <p role="status">Carregando imagem…</p>}
        {imagem.isError && (
          <p role="alert">
            Não foi possível incluir a imagem. Confira o formato, o tamanho e
            tente de novo.
          </p>
        )}
        {figura}
        {arte && (
          <button
            type="button"
            className={estilos.link}
            onClick={() => {
              definirArte("");
              imagem.reset();
            }}
          >
            Remover imagem
          </button>
        )}
        <p>Sem um link personalizado, o botão abre o cardápio da Belô.</p>
        <label>
          Texto do botão
          <input
            maxLength={55}
            placeholder="Ex. Reservar uma mesa"
            value={botao}
            onChange={(e) => definirBotao(e.target.value)}
          />
        </label>
        <label>
          Link do botão
          <input
            type="url"
            required={!!botao.trim()}
            pattern="https://.*"
            maxLength={500}
            placeholder="https://"
            value={link}
            onChange={(e) => definirLink(e.target.value)}
          />
        </label>
      </fieldset>
      <label>
        Cupom individual
        <select
          value={beneficio}
          onChange={(evento) => definirBeneficio(evento.target.value)}
        >
          <option value="nenhum">Sem cupom</option>
          <option value="percentual">Desconto nos produtos (%)</option>
          <option value="frete">Frete grátis</option>
        </select>
      </label>
      {beneficio === "percentual" && (
        <label>
          Desconto (%)
          <input
            type="number"
            min={1}
            max={99}
            required
            value={desconto}
            placeholder="Ex. 15"
            onChange={(evento) => definirDesconto(evento.target.value)}
          />
        </label>
      )}
      {beneficio !== "nenhum" && (
        <p>
          O código vale uma vez com o telefone cadastrado, até encerrar a
          campanha.{" "}
          {beneficio === "frete"
            ? "A Belô assume o frete em toda a área atendida, sem pedido mínimo."
            : "Vale o maior desconto entre o cupom e a primeira compra."}
        </p>
      )}
      {!aniversario && (
        <>
          <label>
            Quando enviar?
            <select
              value={quando}
              onChange={(e) => {
                definirQuando(e.target.value);
                avisarData(false);
              }}
            >
              <option value="agora">Assim que eu confirmar</option>
              <option value="agendar">Agendar para outra data ou hora</option>
            </select>
          </label>
          {agendada && (
            <label>
              Data e hora de Brasília
              <input
                required
                type="datetime-local"
                value={agenda}
                onChange={(e) => {
                  agendar(e.target.value);
                  avisarData(false);
                }}
              />
            </label>
          )}
          {agendada && erroData && (
            <p role="alert">Escolha uma data e hora futuras.</p>
          )}
        </>
      )}
      <p>
        O rascunho guarda o conteúdo. Para enviar ou agendar, revise e confirme.
      </p>
      {rascunho.isError && (
        <p role="alert">
          Não foi possível salvar. Confira o link, o desconto e a conexão.
        </p>
      )}
      <div className={estilos.acoes}>
        <button
          type="submit"
          className={estilos.principal}
          disabled={
            imagem.isPending ||
            rascunho.isPending ||
            !assunto.trim() ||
            !mensagem.trim()
          }
        >
          Revisar campanha
        </button>
        <button
          type="button"
          className={estilos.link}
          disabled={
            imagem.isPending ||
            rascunho.isPending ||
            (!assunto.trim() && !mensagem.trim())
          }
          onClick={() => rascunho.mutate()}
        >
          {rascunho.isPending ? "Salvando…" : "Salvar rascunho"}
        </button>
        <button
          type="button"
          disabled={rascunho.isPending}
          className={estilos.link}
          onClick={cancelar}
        >
          Sair sem salvar
        </button>
      </div>
    </form>
  );
}

function Contatos({ contatos }: { contatos: Contato[] }) {
  const [busca, buscar] = useState("");
  const lista = contatos.filter((c) =>
    (c.nome + " " + c.destino + " " + c.canal)
      .toLowerCase()
      .includes(busca.trim().toLowerCase()),
  );
  return (
    <section className={estilos.bloco}>
      <h3>Contatos autorizados</h3>
      <p>
        As autorizações são separadas. As campanhas desta tela são enviadas só
        por e-mail.
      </p>
      <label>
        Buscar contato
        <input
          type="search"
          placeholder="Nome, e-mail ou telefone"
          value={busca}
          onChange={(evento) => buscar(evento.target.value)}
        />
      </label>
      {!lista.length && <p>Nenhum contato encontrado.</p>}
      {lista.map((contato) => (
        <div className={estilos.linha} key={contato.canal + contato.destino}>
          <div>
            <strong>{contato.nome || "Cliente"}</strong>
            <p>{contato.destino}</p>
          </div>
          <span>
            {contato.canal === "email" ? "E-mail" : "WhatsApp"} ·{" "}
            {data(contato.confirmada_em)}
          </span>
        </div>
      ))}
    </section>
  );
}

function Resultados({
  iniciar,
  campanhas,
  rota,
}: {
  iniciar: (item: Origem) => void;
  campanhas: Campanha[];
  rota: string;
}) {
  const consultas = useQueryClient();
  const [encerrando, escolher] = useState<number | null>(null);
  const encerrar = useMutation({
    mutationFn: (id: number) =>
      clienteApi.solicitar(rota + id + "/encerrar/", {
        metodo: "POST",
        corpo: {},
      }),
    onSuccess: () => {
      escolher(null);
      void consultas.invalidateQueries({ queryKey: [rota] });
    },
  });
  return (
    <section className={estilos.bloco}>
      <h3>Resultados</h3>
      <p>
        Enviados são e-mails aceitos pelo serviço de envio. Os resgates contam
        cupons usados em pedidos concluídos.
      </p>
      {!campanhas.length && <p>Ainda não há campanhas.</p>}
      {campanhas.map((item) => (
        <article key={item.id} className={estilos.registro}>
          <p className={estilos.marca}>
            {data(item.criado_em)} ·{" "}
            {item.ativa
              ? item.segmento === "aniversario"
                ? "Automática"
                : item.pendentes
                  ? item.agendada_para && !item.enviados
                    ? "Programada para " +
                      horario(item.agendada_para) +
                      " · Brasília"
                    : "Em fila"
                  : "Envio finalizado"
              : "Encerrada"}
          </p>
          <h4>{item.assunto}</h4>
          <p>
            {segmentos[item.segmento]}
            {item.percentual
              ? " · " + item.percentual + "%"
              : item.frete_gratis
                ? " · Frete grátis"
                : ""}
          </p>
          <dl>
            {Object.entries({
              Enviados: item.enviados,
              "Na fila": item.pendentes,
              Falhas: item.falhas,
              Cancelados: item.cancelados,
              Resgates: item.resgates,
            }).map(([nome, valor]) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
          {item.incertos > 0 && (
            <p role="alert">
              {item.incertos} envios sem confirmação. Consulte o provedor antes
              de reenviar.
            </p>
          )}
          <button className={estilos.link} onClick={() => iniciar(item)}>
            Reutilizar campanha
          </button>
          {item.ativa &&
            (encerrando === item.id ? (
              <>
                <p>
                  Os cupons vão parar de valer e a fila será cancelada. E-mails
                  já em envio podem chegar.
                </p>
                <div className={estilos.acoes}>
                  <button
                    disabled={encerrar.isPending}
                    className={estilos.principal}
                    onClick={() => encerrar.mutate(item.id)}
                  >
                    Confirmar encerramento
                  </button>
                  <button
                    className={estilos.link}
                    onClick={() => escolher(null)}
                  >
                    Manter campanha
                  </button>
                </div>
                {encerrar.isError && (
                  <p role="alert">
                    Não foi possível encerrar. Confira a conexão.
                  </p>
                )}
              </>
            ) : (
              <button
                className={estilos.link}
                onClick={() => escolher(item.id)}
              >
                Encerrar campanha
              </button>
            ))}
        </article>
      ))}
    </section>
  );
}

function Divulgar({ slug }: { slug: string }) {
  const url =
    "https://delivery.belocafeteria.com.br/" +
    encodeURIComponent(slug) +
    "/novidades";
  const [aviso, avisar] = useState("");
  return (
    <section className={estilos.chamada}>
      <div>
        <h3>Convide os clientes</h3>
        <p>
          Compartilhe no Instagram, no site da loja ou no balcão. Cada cliente
          escolhe como quer receber as ofertas.
        </p>
        <a className={estilos.link} href={url} target="_blank" rel="noopener">
          {url}
        </a>
        <div className={estilos.acoes}>
          <button
            className={estilos.principal}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                avisar("Link copiado.");
              } catch {
                avisar("Selecione o endereço acima e copie.");
              }
            }}
          >
            Copiar link
          </button>
        </div>
        <p role="status">{aviso}</p>
      </div>
      {slug === "bh" && (
        <aside>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/marketing/novidades-bh.png"
            alt="QR Code do cadastro de BH"
            width="190"
            height="190"
          />
          <a
            className={estilos.link}
            download
            href="/marketing/novidades-bh.png"
          >
            Baixar QR Code de BH
          </a>
        </aside>
      )}
    </section>
  );
}
