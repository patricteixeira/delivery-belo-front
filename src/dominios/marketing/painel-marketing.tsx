"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { podeAdministrarUnidade } from "@/dominios/unidades/rotulos-unidade";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./marketing.module.css";

const segmentos = {
  todos: "Todos que autorizaram e-mail",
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
type Campanha = {
  id: number;
  assunto: string;
  segmento: Segmento;
  ativa: boolean;
  criado_em: string;
  percentual: number | null;
  frete_gratis: boolean;
  enviados: number;
  pendentes: number;
  cancelados: number;
  incertos: number;
  falhas: number;
  resgates: number;
};
type Painel = {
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
] as const;
type Secao = (typeof secoes)[number];
const data = (valor: string) =>
  new Date(valor).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
const pessoas = (numero: number) =>
  numero === 1 ? "1 pessoa" : numero + " pessoas";

export function PainelMarketing() {
  const unidade = useUnidadeAtual();
  if (!podeAdministrarUnidade(unidade.papel))
    return (
      <p role="alert">
        Marketing está disponível para a administração da unidade.
      </p>
    );
  return <Gestao slug={unidade.slug} />;
}

function Gestao({ slug }: { slug: string }) {
  const rota =
    "/api/administracao/unidades/" + encodeURIComponent(slug) + "/marketing/";
  const [secao, abrir] = useState<Secao>("Campanhas");
  const [aviso, avisar] = useState("");
  const [criando, criar] = useState(false);
  const consulta = useQuery({
    queryKey: [rota],
    queryFn: () => clienteApi.solicitar<Painel>(rota),
    retry: false,
    refetchInterval: secao === "Resultados" ? 30000 : false,
  });
  const dados = consulta.data;
  function concluir(texto: string) {
    avisar(texto);
    criar(false);
    abrir("Resultados");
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
        {secoes.map((item) => (
          <button
            key={item}
            aria-pressed={secao === item}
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
      ) : consulta.isError || !dados ? (
        <p role="alert">
          Não foi possível carregar os dados.{" "}
          <button onClick={() => void consulta.refetch()}>
            Tentar novamente
          </button>
        </p>
      ) : (
        <>
          {!dados.email_pronto && (
            <p className={estilos.aviso} role="status">
              <strong>Envio de e-mail indisponível.</strong> Falta configurar o
              remetente da Belô. Nenhuma campanha será enviada até a
              configuração.
            </p>
          )}
          {secao === "Campanhas" && !criando && (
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
                    disabled={!dados.email_pronto}
                    onClick={() => criar(true)}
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
          <div hidden={secao !== "Campanhas"}>
            {criando && (
              <Editor
                dados={dados}
                rota={rota}
                concluir={concluir}
                cancelar={() => criar(false)}
              />
            )}
          </div>
          {secao === "Contatos" && <Contatos contatos={dados.contatos} />}
          {secao === "Resultados" && (
            <Resultados campanhas={dados.campanhas} rota={rota} />
          )}
          {secao === "Divulgar cadastro" && <Divulgar slug={slug} />}
        </>
      )}
    </section>
  );
}

function Editor({
  dados,
  rota,
  concluir,
  cancelar,
}: {
  dados: Painel;
  rota: string;
  concluir: (aviso: string) => void;
  cancelar: () => void;
}) {
  const [segmento, selecionar] = useState<Segmento>("todos");
  const [assunto, definirAssunto] = useState("");
  const [mensagem, definirMensagem] = useState("");
  const [beneficio, definirBeneficio] = useState("nenhum");
  const [desconto, definirDesconto] = useState("");
  const [revisao, revisar] = useState<{ chave: string; total: number } | null>(
    null,
  );
  const aniversario = segmento === "aniversario";
  const total = dados.publicos[segmento];
  const duplicada =
    aniversario &&
    dados.campanhas.some((c) => c.ativa && c.segmento === "aniversario");
  const consultas = useQueryClient();
  const envio = useMutation({
    mutationFn: async (chave: string) =>
      clienteApi.solicitar(rota, {
        metodo: "POST",
        corpo: {
          chave,
          total_revisado: total,
          assunto: assunto.trim(),
          mensagem: mensagem.trim(),
          segmento,
          ...(beneficio === "percentual"
            ? { percentual: Number(desconto) }
            : {}),
          frete_gratis: beneficio === "frete",
        },
      }),
    retry: false,
    onError: () => consultas.invalidateQueries({ queryKey: [rota] }),
    onSuccess: () =>
      concluir(
        aniversario
          ? "Aniversários ativados. O envio será automático a cada dia."
          : "Campanha na fila. Acompanhe os envios abaixo.",
      ),
  });
  function preparar(evento: FormEvent) {
    evento.preventDefault();
    if (!revisao && assunto.trim() && mensagem.trim())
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
        <div className={estilos.carta}>
          <h4>{assunto}</h4>
          <p>{mensagem}</p>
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
        {total !== revisao.total && (
          <p role="alert">O público mudou. Volte e revise a quantidade.</p>
        )}
        {envio.isError && total === revisao.total && (
          <p role="alert">
            {envio.error instanceof ErroApi && envio.error.status === 400
              ? "Confira o público, a mensagem e se já existe uma campanha de aniversário ativa."
              : "Não foi possível confirmar o envio. Confira Resultados antes de tentar novamente."}
          </p>
        )}
        <div className={estilos.acoes}>
          <button
            className={estilos.principal}
            disabled={
              !dados.email_pronto || envio.isPending || total !== revisao.total
            }
            onClick={() => envio.mutate(revisao.chave)}
          >
            {envio.isPending
              ? "Confirmando…"
              : aniversario
                ? "Ativar aniversários"
                : "Enviar para " + pessoas(total)}
          </button>
          <button
            className={estilos.link}
            disabled={envio.isPending}
            onClick={() => {
              envio.reset();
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
      <h3>Nova campanha</h3>
      <label>
        Quem vai receber?
        <select
          value={segmento}
          onChange={(evento) => selecionar(evento.target.value as Segmento)}
        >
          {(["todos", "30", "60", "90", "aniversario"] as const).map(
            (chave) => (
              <option key={chave} value={chave}>
                {segmentos[chave]}
              </option>
            ),
          )}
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
      <div className={estilos.acoes}>
        <button
          type="submit"
          className={estilos.principal}
          disabled={
            !dados.email_pronto ||
            duplicada ||
            (!aniversario && !total) ||
            !assunto.trim() ||
            !mensagem.trim()
          }
        >
          Revisar campanha
        </button>
        <button type="button" className={estilos.link} onClick={cancelar}>
          Descartar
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
  campanhas,
  rota,
}: {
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
                  ? "Em fila"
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
