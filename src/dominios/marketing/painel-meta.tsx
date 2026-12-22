import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
import { ClientesVisitas } from "./clientes-visitas";
import estilos from "./marketing.module.css";

const canais = {
  ambos: "Instagram e Facebook",
  instagram: "Instagram",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
};
type Canal = keyof typeof canais;
export type Publicacao = {
  id?: number;
  canal_meta: Canal;
  assunto: string;
  mensagem?: string;
  fase: "pronta" | "rascunho";
  link_destino?: string;
  arte?: string | null;
};
type Propriedades = {
  slug: string;
  rota: string;
  publicacoes: Publicacao[];
  atualizar: () => void;
  divulgar: ReactNode;
};
const nova: Publicacao = { canal_meta: "ambos", assunto: "", fase: "rascunho" };
const secoes = [
  "Campanhas",
  "Clientes e visitas",
  "Divulgar cadastro",
] as const;

export function PainelMeta({
  slug,
  rota,
  publicacoes,
  atualizar,
  divulgar,
}: Propriedades) {
  const [secao, abrir] = useState<(typeof secoes)[number]>("Campanhas");
  const [original, editar] = useState<Publicacao | null>(null);
  const [alterada, alterar] = useState(false);
  const excluir = useMutation({
    mutationFn: (id: number) =>
      clienteApi.solicitar(rota + "rascunhos/" + id + "/", {
        metodo: "DELETE",
      }),
    onSuccess: atualizar,
  });
  function sair() {
    if (
      alterada &&
      !window.confirm("Sair sem salvar as alterações da campanha?")
    )
      return false;
    editar(null);
    alterar(false);
    return true;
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
          href="/marketing/manual-meta.pdf"
          target="_blank"
          rel="noopener"
        >
          Abrir guia da equipe ↗
        </a>
      </header>
      <nav className={estilos.abas} aria-label="Marketing">
        {secoes.map((item) => (
          <button
            key={item}
            aria-pressed={secao === item}
            onClick={() => {
              if (secao !== item && sair()) abrir(item);
            }}
          >
            {item}
          </button>
        ))}
      </nav>
      {secao === "Clientes e visitas" ? (
        <ClientesVisitas rota={rota + "clientes/"} />
      ) : secao === "Divulgar cadastro" ? (
        divulgar
      ) : original ? (
        <EditorMeta
          original={original}
          slug={slug}
          rota={rota}
          voltar={sair}
          atualizar={atualizar}
          alterar={alterar}
        />
      ) : (
        <section className={estilos.bloco}>
          <h3>Campanhas</h3>
          <p>
            Prepare o texto e a imagem aqui. A equipe escolhe quando publicar na
            Meta. Salvar uma campanha não envia mensagens nem cria anúncios.
          </p>
          <button className={estilos.principal} onClick={() => editar(nova)}>
            Nova campanha
          </button>
          {excluir.isError && (
            <p role="alert">
              Não foi possível excluir a campanha. Tente novamente.
            </p>
          )}
          {!publicacoes.length && (
            <p>As campanhas salvas pela equipe aparecerão aqui.</p>
          )}
          {publicacoes.map((item) => (
            <article key={item.id} className={estilos.registro}>
              <p className={estilos.marca}>
                {item.fase === "pronta" ? "Pronta para publicar" : "Rascunho"} ·{" "}
                {canais[item.canal_meta]}
              </p>
              <h4>{item.assunto}</h4>
              <div className={estilos.acoes}>
                <button
                  className={estilos.principal}
                  onClick={() => editar(item)}
                >
                  Abrir e editar
                </button>
                <button
                  className={estilos.link}
                  onClick={() =>
                    editar({
                      ...item,
                      id: undefined,
                      assunto: ("Cópia de " + item.assunto).slice(0, 120),
                      fase: "rascunho",
                    })
                  }
                >
                  Duplicar
                </button>
                <button
                  className={estilos.link}
                  disabled={excluir.isPending}
                  onClick={() => {
                    if (
                      item.id &&
                      window.confirm(
                        "Excluir a campanha “" + item.assunto + "” do painel?",
                      )
                    )
                      excluir.mutate(item.id);
                  }}
                >
                  Excluir
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </section>
  );
}

function EditorMeta({
  original,
  slug,
  rota,
  voltar,
  atualizar,
  alterar,
}: Pick<Propriedades, "slug" | "rota" | "atualizar"> & {
  original: Publicacao;
  voltar: () => void;
  alterar: (valor: boolean) => void;
}) {
  const [item, definir] = useState(original);
  const [aviso, avisar] = useState("");
  const texto = [item.mensagem?.trim(), item.link_destino?.trim()]
    .filter(Boolean)
    .join("\n\n");
  function mudar(dados: Partial<Publicacao>) {
    definir((anterior) => ({ ...anterior, ...dados }));
    alterar(true);
    avisar("");
  }
  const salvar = useMutation({
    mutationFn: (fase: Publicacao["fase"]) => {
      const { assunto, canal_meta, mensagem, arte, link_destino } = item;
      return clienteApi.solicitar<{ id: number }>(
        rota + "rascunhos/" + (item.id ? item.id + "/" : ""),
        {
          metodo: "POST",
          corpo: { assunto, canal_meta, mensagem, arte, link_destino, fase },
        },
      );
    },
    onSuccess: ({ id }, fase) => {
      definir({ ...item, id, fase });
      alterar(false);
      atualizar();
      avisar(
        fase === "pronta"
          ? "Campanha pronta para publicar na Meta."
          : "Rascunho salvo.",
      );
    },
    onError: () =>
      avisar(
        "Não foi possível salvar. Confira o nome, o texto e o link da campanha.",
      ),
  });
  const imagem = useMutation({
    mutationFn: (arquivo: File) => {
      const corpo = new FormData();
      corpo.append("arquivo", arquivo);
      return clienteApi.solicitar<{ arte: string }>(rota + "artes/", {
        metodo: "POST",
        corpo,
      });
    },
    onSuccess: ({ arte }) => mudar({ arte }),
  });
  const ocupado = salvar.isPending || imagem.isPending;
  const foto = item.arte
    ? "/api/unidades/" +
      encodeURIComponent(slug) +
      "/marketing/artes/" +
      item.arte +
      "/"
    : "";
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      avisar("Texto copiado.");
    } catch {
      avisar("Selecione o texto da prévia e copie manualmente.");
    }
  }
  return (
    <>
      <button className={estilos.link} disabled={ocupado} onClick={voltar}>
        ← Voltar às campanhas
      </button>
      <div className={estilos.chamada}>
        <form
          className={estilos.bloco}
          onSubmit={(evento) => {
            evento.preventDefault();
            const botao = (evento.nativeEvent as SubmitEvent).submitter;
            const fase =
              botao?.getAttribute("value") === "pronta" ? "pronta" : "rascunho";
            if (fase === "pronta" && !item.mensagem?.trim()) {
              avisar("Escreva o texto da publicação.");
              return;
            }
            if (!ocupado) salvar.mutate(fase);
          }}
        >
          <h3>{item.id ? "Editar campanha" : "Nova campanha"}</h3>
          <label>
            Nome da campanha
            <input
              value={item.assunto}
              placeholder="Ex. Brunch de sábado"
              required
              maxLength={120}
              disabled={ocupado}
              onChange={(evento) => mudar({ assunto: evento.target.value })}
            />
          </label>
          <label>
            Onde publicar?
            <select
              value={item.canal_meta}
              disabled={ocupado}
              onChange={(evento) =>
                mudar({ canal_meta: evento.target.value as Canal })
              }
            >
              {Object.entries(canais).map(([valor, nome]) => (
                <option key={valor} value={valor}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Texto da publicação
            <textarea
              rows={6}
              maxLength={1600}
              value={item.mensagem ?? ""}
              disabled={ocupado}
              onChange={(evento) => mudar({ mensagem: evento.target.value })}
            />
          </label>
          <label>
            Link opcional
            <input
              type="url"
              pattern="https://.+"
              title="O link deve começar com https://"
              placeholder={"https://delivery.belocafeteria.com.br/" + slug}
              maxLength={500}
              value={item.link_destino ?? ""}
              disabled={ocupado}
              onChange={(evento) =>
                mudar({ link_destino: evento.target.value })
              }
            />
          </label>
          <label>
            Imagem opcional
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={ocupado}
              onChange={(evento) => {
                const arquivo = evento.currentTarget.files?.[0];
                evento.currentTarget.value = "";
                if (arquivo) {
                  alterar(true);
                  imagem.mutate(arquivo);
                }
              }}
            />
          </label>
          {imagem.isPending && <p role="status">Preparando a imagem…</p>}
          {imagem.isError && (
            <p role="alert">
              Não foi possível usar essa imagem. Tente outra em JPG ou PNG.
            </p>
          )}
          {foto && (
            <button
              type="button"
              disabled={ocupado}
              className={estilos.link}
              onClick={() => mudar({ arte: null })}
            >
              Remover imagem
            </button>
          )}
          <div className={estilos.acoes}>
            <button
              className={estilos.link}
              disabled={ocupado}
              value="rascunho"
            >
              Salvar rascunho
            </button>
            <button
              className={estilos.principal}
              disabled={ocupado}
              value="pronta"
            >
              Salvar como pronta
            </button>
          </div>
          <p>
            Salvar não publica a campanha. Para oferecer um desconto, confirme
            com a loja se a promoção está ativa.
          </p>
          {aviso && (
            <p className={estilos.aviso} role="status">
              {aviso}
            </p>
          )}
        </form>
        <aside>
          <p className={estilos.marca}>Prévia · {canais[item.canal_meta]}</p>
          {foto && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={foto}
                alt="Imagem da campanha"
                className={estilos.arte}
              />
            </>
          )}
          <p className={estilos.legenda}>
            {texto || "Seu texto aparecerá aqui."}
          </p>
          <button
            className={estilos.principal}
            disabled={!texto}
            onClick={copiar}
          >
            Copiar texto e link
          </button>
          {foto && (
            <a
              className={estilos.link}
              href={foto}
              download="campanha-belo.jpg"
            >
              Baixar imagem
            </a>
          )}
          {item.canal_meta === "whatsapp" ? (
            <p>
              Cole o texto no WhatsApp da equipe. Envie ofertas somente para
              quem autorizou esse canal.
            </p>
          ) : (
            <>
              <p>
                Cole o texto e anexe a imagem na Meta. Confira o público antes
                de publicar. Impulsionar pode gerar cobrança na conta da Meta.
              </p>
              <a
                href="https://business.facebook.com/"
                target="_blank"
                rel="noopener noreferrer"
                className={estilos.link}
              >
                Abrir Meta Business Suite ↗
              </a>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
