"use client";

import { useEffect, useState, type FormEvent } from "react";
import { prepararCsrfCliente } from "@/dominios/clientes/api-cliente";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./marketing.module.css";

type Configuracao = {
  nome: string;
  email_pronto: boolean;
  somente_meta?: boolean;
  whatsapp: string;
  aceite: string;
};
type Acao = "confirmar" | "sair";

export function Novidades({ slug }: { slug: string }) {
  const rota = "/api/unidades/" + encodeURIComponent(slug) + "/marketing/";
  const [loja, carregar] = useState<Configuracao>();
  const [aceite, autorizar] = useState(false);
  const [enviando, aguardar] = useState(false);
  const [erro, falhar] = useState("");
  const [resultado, concluir] = useState("");
  const [preferencia, definir] = useState<{ acao: Acao; token: string }>();
  useEffect(() => {
    const controle = new AbortController();
    const parametros = new URLSearchParams(window.location.hash.slice(1));
    clienteApi
      .solicitar<Configuracao>(rota, { sinal: controle.signal })
      .then((dados) => {
        if (controle.signal.aborted) return;
        const acao = parametros.has("sair") ? "sair" : "confirmar";
        const token = parametros.get(acao);
        if (token) {
          definir({ acao, token });
          window.history.replaceState(null, "", window.location.pathname);
        }
        carregar(dados);
      })
      .catch(() => {
        if (!controle.signal.aborted)
          falhar(
            "Não foi possível abrir o cadastro. Tente novamente mais tarde.",
          );
      });
    return () => controle.abort();
  }, [rota]);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando || (!preferencia && !aceite)) return;
    const dados = new FormData(evento.currentTarget);
    const acao = preferencia?.acao;
    aguardar(true);
    falhar("");
    try {
      await prepararCsrfCliente();
      await clienteApi.solicitar(rota + (acao ? acao + "/" : ""), {
        metodo: "POST",
        corpo: preferencia
          ? { token: preferencia.token }
          : { ...Object.fromEntries(dados), consentimento: aceite },
      });
      concluir(
        acao === "sair"
          ? "Inscrição cancelada. Você não receberá mais ofertas por e-mail."
          : acao === "confirmar"
            ? "Inscrição confirmada. Até o próximo café!"
            : "Confira sua caixa de entrada. Se o cadastro for novo, confirme pelo link em até 24 horas. Veja também a pasta de spam.",
      );
    } catch (causa) {
      if (causa instanceof ErroApi && causa.status === 400) {
        falhar(
          preferencia
            ? "Link inválido, expirado ou já utilizado. Se precisar, abra o link do e-mail novamente."
            : "Confira seu e-mail, o telefone com DDD e o aniversário no formato dia/mês.",
        );
      } else
        falhar("Não foi possível concluir. Tente novamente em alguns minutos.");
    } finally {
      aguardar(false);
    }
  }
  const sair = preferencia?.acao === "sair";
  return (
    <main id="conteudo-principal" className={estilos.pagina}>
      <div className={estilos.foto} aria-hidden="true" />
      <section className={estilos.bloco}>
        <p className={estilos.marca}>{loja?.nome ?? "Belô Café"}</p>
        <h1>
          {sair
            ? "Cancelar ofertas"
            : preferencia
              ? "Confirme seu e-mail"
              : "Novidades da Belô"}
        </h1>
        {erro && <p role="alert">{erro}</p>}
        {resultado ? (
          <p className={estilos.aviso} role="status">
            {resultado}
          </p>
        ) : !loja ? (
          !erro && <p role="status">Carregando…</p>
        ) : preferencia ? (
          <form onSubmit={enviar} className={estilos.bloco}>
            <p>
              {sair
                ? "Você vai deixar de receber e-mails promocionais desta unidade. Os avisos de pedidos continuam."
                : "Confirme para receber ofertas por e-mail. Você pode cancelar a qualquer momento."}
            </p>
            <button
              type="submit"
              className={estilos.principal}
              disabled={enviando}
            >
              {sair ? "Cancelar inscrição" : "Confirmar inscrição"}
            </button>
          </form>
        ) : loja.email_pronto ? (
          <form onSubmit={enviar} className={estilos.bloco} method="post">
            <p>Receba convites, cupons e novidades desta unidade.</p>
            <label>
              Nome
              <input
                name="nome"
                autoComplete="given-name"
                required
                maxLength={100}
              />
            </label>
            <label>
              E-mail
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
              />
            </label>
            <div className={estilos.dupla}>
              <label>
                Telefone com DDD
                <input
                  name="telefone"
                  type="tel"
                  autoComplete="tel"
                  required
                  maxLength={24}
                />
              </label>
              <label>
                Aniversário (opcional)
                <input
                  name="aniversario"
                  placeholder="DD/MM"
                  maxLength={5}
                  inputMode="numeric"
                  onChange={(evento) => {
                    const numeros = evento.target.value
                      .replace(/\D/g, "")
                      .slice(0, 4);
                    evento.target.value = numeros.replace(
                      /^(\d{2})(\d)/,
                      "$1/$2",
                    );
                  }}
                />
              </label>
            </div>
            <p>
              Usamos o telefone para validar cupons e identificar a última
              compra na Belô. O aniversário serve para enviar uma oferta na
              data.
            </p>
            <a
              className={estilos.link}
              href="/privacidade/"
              target="_blank"
              rel="noopener"
            >
              Privacidade e uso dos dados
            </a>
            <label className={estilos.opcao}>
              <input
                type="checkbox"
                required
                checked={aceite}
                onChange={(evento) => autorizar(evento.target.checked)}
              />
              Quero receber ofertas da Belô por e-mail com base nas minhas
              compras e nos dados acima. Posso sair pelo link de cada e-mail.
            </label>
            <button
              type="submit"
              disabled={!aceite || enviando}
              className={estilos.principal}
            >
              {enviando ? "Aguarde…" : "Receber e-mail de confirmação"}
            </button>
          </form>
        ) : loja.somente_meta ? (
          <p>
            {loja.whatsapp
              ? "Escolha receber as novidades da Belô pelo WhatsApp."
              : "Em breve você poderá receber as novidades da Belô."}
          </p>
        ) : (
          <p>O cadastro por e-mail está temporariamente indisponível.</p>
        )}
        {loja?.whatsapp && !preferencia && (
          <div className={estilos.canal}>
            <a
              className={estilos.link}
              href={
                "https://wa.me/" +
                loja.whatsapp.replace(/\D/g, "") +
                "?text=" +
                encodeURIComponent(loja.aceite)
              }
            >
              Receber ofertas pelo WhatsApp ↗
            </a>
            <p>
              Envie a mensagem pronta para autorizar esse canal. Para cancelar,
              escreva SAIR no WhatsApp.
            </p>
          </div>
        )}
        <a className={estilos.link} href={"/" + encodeURIComponent(slug)}>
          Voltar ao cardápio
        </a>
      </section>
    </main>
  );
}
