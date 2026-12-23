import type { InformacoesUnidade } from "@/dominios/cardapio-publico/tipos";

const DIAS = [
  "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira",
  "Sexta-feira", "Sábado", "Domingo",
];

export function CardapioInativo({ unidade }: { unidade: InformacoesUnidade }) {
  const hoje = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Sao_Paulo"}).format(new Date());
  const especiais = unidade.horarios_especiais?.filter(({data}) => data >= hoje);
  const pausado = unidade.estado_cardapio === "pausado";
  const horarios = new Map(unidade.horarios_funcionamento.map((horario) => [
    horario.dia_semana, horario,
  ]));

  return (
    <main className="publico-secao publico-cardapio-inativo" id="conteudo-principal">
      <header className="publico-cardapio-inativo-aviso">
        <p className="publico-abertura-casa">{unidade.nome}</p>
        <h1 className="publico-titulo">
          {pausado ? "Em manutenção!" : "Estamos fechados agora."}
        </h1>
        <p className="publico-linha-fina">
          {pausado
            ? "Voltamos em breve."
            : "Você pode fazer seu pedido durante o horário de funcionamento."}
        </p>
      </header>
      <section className="publico-expediente" aria-labelledby="titulo-expediente">
        <h2 id="titulo-expediente">Horários de funcionamento</h2>
        {especiais?.length ? <>
          <h3>Datas especiais</h3>
          <ul aria-label="Datas especiais">
            {especiais.map(({ data, abre, fecha }) => (
              <li key={data}>
                <time dateTime={data}>{data.split("-").reverse().join("/")}</time>
                <strong>{abre ? abre + " às " + fecha : "Fechado"}</strong>
              </li>
            ))}
          </ul>
          <h3>Horário habitual</h3>
        </> : null}
        <ul role="list" aria-labelledby="titulo-expediente">
          {DIAS.map((dia, indice) => {
            const horario = horarios.get(indice);
            return (
              <li key={dia}>
                <span>{dia}</span>
                <span>
                  {horario ? (
                    <><time dateTime={horario.abre}>{horario.abre}</time> às <time dateTime={horario.fecha}>{horario.fecha}</time></>
                  ) : "Fechado"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <figure className="publico-cardapio-inativo-foto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/cardapio/identidade/cafe-e-bolo.webp"
          width="760"
          height="740"
          alt="Xícara de café e bolinho servidos no Belô."
        />
      </figure>
    </main>
  );
}
