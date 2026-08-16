import Link from "next/link";

import { CASAS } from "@/dominios/unidades-publicas/conteudo-casas";

export default function PaginaEntrada() {
  return (
    <main className="publico-secao" id="conteudo-principal">
      <h1 className="publico-titulo">Belô Café</h1>
      <p className="publico-linha-fina">
        Duas casas, dois cardápios. Escolha a sua e monte o pedido.
      </p>

      <ul className="publico-casas">
        {CASAS.map((casa) => (
          <li key={casa.slug}>
            <article aria-label={casa.nome} className="publico-casa">
              <h2>{casa.nome}</h2>
              <p>{casa.apresentacao}</p>

              <dl>
                <dt>Onde</dt>
                <dd>{casa.endereco}</dd>
                <dt>Quando</dt>
                {casa.horarios.map((horario) => (
                  <dd key={horario.dias}>
                    {horario.dias}, {horario.faixa}
                  </dd>
                ))}
              </dl>

              <Link className="publico-entrar" href={`/${casa.slug}`}>
                Ver o cardápio
              </Link>
            </article>
          </li>
        ))}
      </ul>
    </main>
  );
}
