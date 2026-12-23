import Link from "next/link";

import { listarUnidadesPublicas } from "@/dominios/cardapio-publico/api-cardapio-publico";
import type { EnderecoPublico } from "@/dominios/cardapio-publico/tipos";
import { obterApresentacao } from "@/dominios/unidades-publicas/conteudo-casas";
import { descreverEstado } from "@/dominios/unidades-publicas/estado-casa";

function formatarEndereco(
  endereco: EnderecoPublico | Record<string, never>,
): string {
  const completo = endereco as Partial<EnderecoPublico>;

  if (!completo.logradouro) {
    return "";
  }

  const complemento = completo.complemento ? `, ${completo.complemento}` : "";

  return `${completo.logradouro}, ${completo.numero}${complemento} — ${completo.bairro}, ${completo.cidade}`;
}

// A entrada apresenta o estado operacional de cada casa, que muda com o relógio. Sem
// esta declaração, o Next tenta pré-renderizá-la durante a build — quando a origem da
// API não está configurada e o backend sequer existe.
export const dynamic = "force-dynamic";

export default async function PaginaEntrada() {
  const unidades = await listarUnidadesPublicas();
  // O servidor pode usar UTC. A vitrine mostra o relógio das unidades brasileiras.
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "medium",
  }).format(new Date());
  const agora = new Date(partes.replace(" ", "T"));

  return (
    <main className="publico-secao" id="conteudo-principal">
      <h1 className="publico-titulo">Belô Café</h1>
      <p className="publico-linha-fina">
        Duas casas, dois cardápios. Escolha a sua e monte o pedido.
      </p>

      {unidades.length === 0 ? (
        <p className="publico-vazio">
          Nenhuma casa disponível no momento. Tente novamente mais tarde.
        </p>
      ) : (
        <ul className="publico-casas">
          {unidades.map((unidade) => {
            const endereco = formatarEndereco(unidade.endereco);

            return (
              <li key={unidade.slug}>
                <article aria-label={unidade.nome} className="publico-casa">
                  <h2>{unidade.nome}</h2>
                  <p>{obterApresentacao(unidade.slug)}</p>

                  <p
                    className={
                      unidade.aberto_agora
                        ? "publico-estado publico-estado-aberta"
                        : "publico-estado publico-estado-fechada"
                    }
                  >
                    {descreverEstado(unidade, agora)}
                  </p>

                  {endereco ? (
                    <dl>
                      <dt>Onde</dt>
                      <dd>{endereco}</dd>
                    </dl>
                  ) : null}

                  <Link className="publico-entrar" href={`/${unidade.slug}`}>
                    Ver o cardápio
                  </Link>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
