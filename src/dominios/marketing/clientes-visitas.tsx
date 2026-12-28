import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
import { Exportar } from "./exportar";
import estilos from "./marketing.module.css";

type Pessoa = {
  id: string;
  nome: string;
  telefone: string;
  canais: { canal: "email" | "whatsapp"; destino: string }[];
  compras: number;
  visitas: number;
  sem_compra: number;
  cliques: number;
  adicionados: number;
  retirados: number;
  ultimo_contato?: string;
  ultima_atividade: string;
};
type Evento = { data: string } & (
  | {
      tipo: "visita";
      produto: string;
      comprou: boolean;
      tempo_ms?: number | null;
    }
  | { tipo: "clique"; produto: string; acao: string }
  | { tipo: "adicionar" | "retirar"; produto: string; quantidade: number }
  | {
      tipo: "pedido";
      numero: string;
      estado: string;
      total: string;
      itens: string[];
    }
);
type Pagina = { pagina: number; paginas: number };
const data = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "America/Sao_Paulo",
});
const reais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function useConsulta<T>(
  rota: string,
  filtros: Record<string, string | number | boolean>,
) {
  return useQuery({
    queryKey: [rota, filtros],
    queryFn: ({ signal }) =>
      clienteApi.solicitar<T & Pagina>(rota, {
        metodo: "POST",
        corpo: filtros,
        sinal: signal,
      }),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

function Paginacao({
  dados,
  ir,
}: {
  dados: Pagina;
  ir: (pagina: number) => void;
}) {
  if (dados.paginas < 2) return null;
  return (
    <nav className={estilos.acoes} aria-label="Paginação">
      <button
        className={estilos.link}
        disabled={dados.pagina === 1}
        onClick={() => ir(dados.pagina - 1)}
      >
        Anterior
      </button>
      <span>
        {dados.pagina} de {dados.paginas}
      </span>
      <button
        className={estilos.link}
        disabled={dados.pagina === dados.paginas}
        onClick={() => ir(dados.pagina + 1)}
      >
        Próxima
      </button>
    </nav>
  );
}

function duracao(ms: number) {
  if (ms < 1000) return "menos de 1 s";
  const segundos = Math.floor(ms / 1000);
  const minutos = Math.floor(segundos / 60);
  return minutos ? `${minutos} min ${segundos % 60} s` : `${segundos} s`;
}

function Historico({ rota, id }: { rota: string; id: string }) {
  const [pagina, ir] = useState(1);
  const consulta = useConsulta<{ historico: Evento[] }>(rota, {
    pessoa: id,
    incluir_interacoes: true,
    pagina,
  });
  if (consulta.isError)
    return (
      <p role="alert">Não foi possível abrir o histórico. Atualize a lista.</p>
    );
  if (!consulta.data) return <p role="status">Abrindo histórico…</p>;
  return (
    <section className={estilos.historico} aria-label="Histórico">
      {consulta.data.historico.length > 0 && (
        <Exportar rota={rota} parametros={{ pessoa: id }} />
      )}
      {!consulta.data.historico.length && (
        <p>Ainda sem visitas registradas ou pedidos.</p>
      )}
      {consulta.data.historico.map((item, indice) => (
        <div key={indice} className={estilos.evento}>
          <time dateTime={item.data}>{data.format(new Date(item.data))}</time>
          {item.tipo === "visita" ? (
            <div>
              <p className={estilos.marca}>Abriu o produto</p>
              <strong>{item.produto}</strong>
              {item.tempo_ms != null && (
                <p>Tempo com a página visível · {duracao(item.tempo_ms)}</p>
              )}
              <p>
                {item.comprou
                  ? "Comprou depois"
                  : "Sem compra posterior deste produto"}
              </p>
            </div>
          ) : item.tipo === "clique" ? (
            <div>
              <p className={estilos.marca}>Clique</p>
              <strong>{item.acao}</strong>
              {item.produto && <p>{item.produto}</p>}
            </div>
          ) : item.tipo !== "pedido" ? (
            <div>
              <p className={estilos.marca}>
                {item.tipo === "adicionar"
                  ? "Adicionou à sacola"
                  : "Retirou da sacola"}
              </p>
              <strong>
                {item.quantidade} × {item.produto}
              </strong>
            </div>
          ) : (
            <div>
              <p className={estilos.marca}>
                Pedido {item.numero} · {item.estado}
              </p>
              {item.itens.map((linha, i) => (
                <p key={i}>{linha}</p>
              ))}
              <strong>{reais.format(Number(item.total))}</strong>
            </div>
          )}
        </div>
      ))}
      <Paginacao dados={consulta.data} ir={ir} />
    </section>
  );
}

export function ClientesVisitas({ rota }: { rota: string }) {
  const [busca, buscar] = useState("");
  const [filtro, filtrar] = useState("todos");
  const [aberto, abrir] = useState("");
  const [parametros, consultar] = useState({
    busca: "",
    filtro: "todos",
    pagina: 1,
  });
  const consulta = useConsulta<{ clientes: Pessoa[]; total: number }>(
    rota,
    parametros,
  );
  const lista = consulta.data;
  function aplicar(novoFiltro: string) {
    abrir("");
    const novos = { busca: busca.trim(), filtro: novoFiltro, pagina: 1 };
    if (
      parametros.busca === novos.busca &&
      parametros.filtro === novoFiltro &&
      parametros.pagina === 1
    )
      void consulta.refetch();
    else consultar(novos);
  }
  return (
    <section className={estilos.bloco}>
      <h3>Clientes e visitas</h3>
      <p>
        Em Ver histórico, confira os pedidos e as atividades autorizadas dos
        últimos 90 dias. O tempo indica por quanto tempo a página do produto
        ficou visível. Quem não se identificou aparece como visitante.
      </p>
      <form
        className={estilos.pesquisa}
        onSubmit={(evento) => {
          evento.preventDefault();
          aplicar(filtro);
        }}
      >
        <label>
          Nome, telefone ou produto
          <input
            type="search"
            maxLength={100}
            value={busca}
            onChange={(evento) => buscar(evento.target.value)}
            placeholder="Ex. pão de queijo"
          />
        </label>
        <label>
          Filtrar clientes
          <select
            value={filtro}
            onChange={(evento) => {
              filtrar(evento.target.value);
              aplicar(evento.target.value);
            }}
          >
            <option value="todos">Todos</option>
            <option value="viu_sem_comprar">Viu e não comprou</option>
            <option value="adicionou">Adicionou à sacola</option>
            <option value="retirou">Retirou da sacola</option>
            <option value="clicou">Clicou em um botão</option>
            <option value="sem_compra">Nunca comprou</option>
            <option value="comprou">Já comprou</option>
            <option value="autorizou">Autorizou ofertas</option>
          </select>
        </label>
        <button className={estilos.principal}>Buscar</button>
      </form>
      {parametros.filtro === "viu_sem_comprar" && (
        <p>
          Inclui quem abriu um produto e ainda não o comprou depois dessa
          visita, mesmo que tenha comprado outra coisa.
        </p>
      )}
      <p className={estilos.aviso}>
        Use apenas os canais autorizados para enviar ofertas. Pedidos pendentes
        ou cancelados não contam como compras.
      </p>
      {consulta.isError ? (
        <p role="alert">
          Não foi possível consultar os clientes. Tente buscar novamente.
        </p>
      ) : consulta.isFetching ? (
        <p role="status">Consultando…</p>
      ) : null}
      {lista && (
        <>
          <p role="status">
            {lista.total === 0
              ? "Nenhum resultado."
              : lista.total === 1
                ? "1 resultado"
                : lista.total + " resultados"}
          </p>
          {lista.total > 0 && (
            <Exportar
              key={JSON.stringify([parametros.filtro, parametros.busca])}
              rota={rota}
              parametros={{ busca: parametros.busca, filtro: parametros.filtro }}
              total={lista.total}
              desativado={consulta.isFetching || busca.trim() !== parametros.busca}
            />
          )}
          {lista.clientes.map((pessoa) => (
            <article key={pessoa.id} className={estilos.registro}>
              <div className={estilos.resumo}>
                <div>
                  <h4>{pessoa.nome}</h4>
                  {pessoa.telefone && <p>{pessoa.telefone}</p>}
                  {pessoa.ultimo_contato && (
                    <p>
                      Último contato no WhatsApp em{" "}
                      {data.format(new Date(pessoa.ultimo_contato))}
                    </p>
                  )}
                  {pessoa.canais.length === 0 ? (
                    <p>Sem autorização para ofertas</p>
                  ) : (
                    pessoa.canais.map((canal) => (
                      <p key={canal.canal + canal.destino}>
                        Ofertas autorizadas por{" "}
                        {canal.canal === "whatsapp" ? "WhatsApp" : "e-mail"} ·{" "}
                        {canal.destino}
                      </p>
                    ))
                  )}
                </div>
                <dl>
                  <div>
                    <dt>Compras</dt>
                    <dd>{pessoa.compras}</dd>
                  </div>
                  <div>
                    <dt>Visitas</dt>
                    <dd>{pessoa.visitas}</dd>
                  </div>
                  <div>
                    <dt>Cliques</dt>
                    <dd>{pessoa.cliques ?? 0}</dd>
                  </div>
                </dl>
                <button
                  className={estilos.link}
                  aria-expanded={aberto === pessoa.id}
                  onClick={() => abrir(aberto === pessoa.id ? "" : pessoa.id)}
                >
                  {aberto === pessoa.id ? "Fechar histórico" : "Ver histórico"}
                </button>
              </div>
              {(pessoa.adicionados > 0 || pessoa.retirados > 0) && (
                <p>
                  Sacola · Unidades adicionadas{" "}
                  <strong>{pessoa.adicionados}</strong> · Unidades retiradas{" "}
                  <strong>{pessoa.retirados}</strong>
                </p>
              )}
              <small>
                Última atividade em{" "}
                {data.format(new Date(pessoa.ultima_atividade))}
                {pessoa.sem_compra > 0 ? " · Viu e não comprou" : ""}
              </small>
              {aberto === pessoa.id && <Historico rota={rota} id={pessoa.id} />}
            </article>
          ))}
          <Paginacao
            dados={lista}
            ir={(pagina) => {
              abrir("");
              consultar({ ...parametros, pagina });
            }}
          />
        </>
      )}
    </section>
  );
}
