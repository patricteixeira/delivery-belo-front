const marcos = [
  {
    numero: "01",
    titulo: "Documentação",
    estado: "Concluída",
  },
  {
    numero: "02",
    titulo: "Scaffold",
    estado: "Concluído",
  },
  {
    numero: "03",
    titulo: "Operação",
    estado: "Próximo marco",
  },
] as const;

export default function PaginaAdministracao() {
  return (
    <main className="fundacao-painel">
      <header className="cabecalho-marca">
        <p className="marca">Belô Café</p>
        <p className="marca-contexto">Sistema de operação</p>
      </header>

      <section className="folha-fundacao" aria-labelledby="titulo-painel">
        <div className="abertura-fundacao">
          <p className="rotulo-marco">Marco 01 · Fundação</p>
          <h1 id="titulo-painel" aria-label="Painel administrativo">
            <span>Painel</span>
            <span>administrativo</span>
          </h1>
          <p className="resumo-fundacao">
            A fundação técnica está pronta. As operações serão construídas por
            TDD.
          </p>
        </div>

        <ol className="trilha-marcos" aria-label="Evolução do painel">
          {marcos.map((marco) => (
            <li key={marco.numero} className="item-marco">
              <span className="numero-marco" aria-hidden="true">
                {marco.numero}
              </span>
              <span className="nome-marco">{marco.titulo}</span>
              <span className="estado-marco">{marco.estado}</span>
            </li>
          ))}
        </ol>

        <aside className="ficha-tecnica" aria-label="Estado técnico">
          <p>Next.js 16</p>
          <p>Node.js 24 LTS</p>
          <p>Red · Green · Refactor</p>
        </aside>
      </section>

      <footer className="rodape-fundacao">
        <p>Belô Delivery</p>
        <p>Estrutura antes da pressa.</p>
      </footer>
    </main>
  );
}
