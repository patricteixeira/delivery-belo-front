import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./marketing.module.css";

export type Remetente = {
  configuravel: boolean;
  provedores: Record<string, string>;
  ativo: string;
  provedor: string;
  estado: string;
  pendente: string;
  previa: string;
};

export function processando(estado?: string) {
  return estado === "pendente" || estado === "enviando";
}

export function EnvioEmail({
  dados,
  rota,
}: {
  dados?: Remetente;
  rota: string;
}) {
  const consultas = useQueryClient();
  const [provedor, escolher] = useState("brevo");
  const [editar, alterar] = useState(false);
  const [sair, confirmarSaida] = useState(false);
  const [ocupado, aguardar] = useState(false);
  const [erro, avisar] = useState("");

  async function solicitar(acao: string, evento?: FormEvent<HTMLFormElement>) {
    evento?.preventDefault();
    if (ocupado) return;
    const formulario = evento?.currentTarget;
    const campos = formulario
      ? Object.fromEntries(new FormData(formulario))
      : {};
    const segredo = formulario?.querySelector<HTMLInputElement>(
      "input[type=password]",
    );
    if (segredo) segredo.value = "";
    avisar("");
    aguardar(true);
    try {
      const resposta = await clienteApi.solicitar<{ confirmado?: boolean }>(
        rota + "remetente/",
        { metodo: "POST", corpo: { acao, ...campos } },
      );
      if (resposta.confirmado === false)
        avisar("Código incorreto. Confira o último e-mail recebido.");
      alterar(false);
      confirmarSaida(false);
    } catch (erro) {
      avisar(
        erro instanceof ErroApi && erro.status === 429
          ? "Aguarde um minuto antes de tentar novamente."
          : acao === "ativar"
            ? "Confira o código. Se já passaram 15 minutos, solicite outro."
            : "Não foi possível concluir. Confira os dados e a conexão.",
      );
    } finally {
      await consultas.invalidateQueries({ queryKey: [rota] });
      aguardar(false);
    }
  }

  if (!dados?.configuravel)
    return (
      <p role="status">
        {dados?.ativo
          ? "Remetente ativo no servidor."
          : "Configuração indisponível. Informe o suporte da Belô."}
      </p>
    );
  const verificando = processando(dados.estado);
  const conectar = editar || (!dados.ativo && dados.estado !== "enviado");
  return (
    <section className={estilos.chamada}>
      <div>
        {dados.ativo && (
          <div className={estilos.bloco}>
            <p className={estilos.marca}>Remetente ativo</p>
            <h3>{dados.ativo}</h3>
            <p>
              {dados.provedores[dados.provedor]} · As campanhas e as
              confirmações de cadastro saem por este e-mail.
            </p>
            {sair ? (
              <>
                <p>
                  Os envios ficam suspensos até reconectar. Para cancelar as
                  campanhas na fila, encerre-as em Resultados.
                </p>
                <div className={estilos.acoes}>
                  <button
                    className={estilos.principal}
                    disabled={ocupado}
                    onClick={() => void solicitar("desconectar")}
                  >
                    Confirmar desconexão
                  </button>
                  <button
                    className={estilos.link}
                    onClick={() => confirmarSaida(false)}
                  >
                    Voltar
                  </button>
                </div>
              </>
            ) : (
              <div className={estilos.acoes}>
                <button
                  className={estilos.link}
                  disabled={ocupado || verificando}
                  onClick={() => alterar(!editar)}
                >
                  {editar ? "Cancelar troca" : "Trocar remetente ou chave"}
                </button>
                <button
                  className={estilos.link}
                  disabled={ocupado}
                  onClick={() => confirmarSaida(true)}
                >
                  Desconectar
                </button>
              </div>
            )}
          </div>
        )}
        {erro && <p role="alert">{erro}</p>}
        {dados.estado === "falha" && (
          <p role="alert">
            O teste falhou. Confira a chave, o serviço, a região e se o
            remetente foi autorizado no provedor.
          </p>
        )}
        {dados.estado === "expirado" && (
          <p role="status">Código expirado. Faça um novo teste.</p>
        )}
        {verificando ? (
          <p role="status">
            Enviando código para {dados.pendente}… Esta tela será atualizada
            automaticamente.
          </p>
        ) : !editar && dados.estado === "enviado" ? (
          <form
            className={estilos.bloco}
            onSubmit={(e) => void solicitar("ativar", e)}
          >
            <h3>Confirme o e-mail</h3>
            <p>
              Confira a caixa de entrada e o spam de{" "}
              <strong>{dados.pendente}</strong>. O código vale por 15 minutos.
            </p>
            <label>
              Código de 8 dígitos
              <input
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                name="codigo"
                maxLength={8}
                pattern="[0-9]{8}"
              />
            </label>
            <div className={estilos.acoes}>
              <button className={estilos.principal} disabled={ocupado}>
                Ativar remetente
              </button>
              <button
                type="button"
                className={estilos.link}
                onClick={() => alterar(true)}
              >
                Corrigir dados ou pedir outro código
              </button>
            </div>
          </form>
        ) : (
          conectar &&
          !sair && (
            <form
              className={estilos.bloco}
              onSubmit={(e) => void solicitar("testar", e)}
              autoComplete="off"
            >
              <h3>Conecte o e-mail da Belô</h3>
              <p>
                {dados.ativo
                  ? "A conexão atual continua valendo até a confirmação da nova."
                  : "Use uma conta autorizada para campanhas. Só o remetente recebe o código de teste."}
              </p>
              <label>
                Serviço de envio
                <select
                  name="provedor"
                  value={provedor}
                  onChange={(e) => escolher(e.target.value)}
                >
                  {Object.entries(dados.provedores).map(([chave, nome]) => (
                    <option key={chave} value={chave}>
                      {nome}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                E-mail remetente
                <input
                  type="email"
                  name="email"
                  autoComplete="off"
                  required
                  maxLength={254}
                  placeholder="E-mail que a equipe consegue abrir"
                />
              </label>
              {provedor !== "sendgrid" && (
                <label>
                  Usuário SMTP
                  <input
                    key={provedor}
                    name="usuario"
                    autoComplete="off"
                    required
                    maxLength={254}
                  />
                </label>
              )}
              <label>
                {provedor === "sendgrid"
                  ? "Chave de API"
                  : provedor === "brevo"
                    ? "Chave SMTP"
                    : "Senha SMTP"}
                <input
                  key={provedor}
                  name="segredo"
                  type="password"
                  autoComplete="new-password"
                  required
                  maxLength={512}
                />
              </label>
              <p>
                {provedor === "sendgrid"
                  ? "Use uma chave com permissão de envio de e-mail."
                  : provedor === "brevo"
                    ? "Na Brevo, copie o login e a chave na seção SMTP."
                    : "Use as credenciais SMTP da região escolhida. Para enviar aos clientes, o SES precisa ter acesso de produção."}{" "}
                A chave fica protegida e não será exibida de novo.
              </p>
              <button disabled={ocupado} className={estilos.principal}>
                {ocupado ? "Aguarde…" : "Enviar código de verificação"}
              </button>
            </form>
          )
        )}
      </div>
      <aside>
        <strong>Antes do primeiro disparo</strong>
        <p>
          1. No serviço de envio da agência ou da Belô, autorize o endereço e
          valide o domínio. Se o serviço pedir registros DNS, peça a quem
          administra o domínio para incluí-los.
        </p>
        <p>
          2. Conecte a conta aqui. Use apenas a chave de envio, nunca a senha do
          painel ou da caixa de e-mail.
        </p>
        <p>
          3. Depois de ativar, revise uma campanha e envie um teste à equipe.
          Confira a arte, os links e os limites do plano antes do disparo.
        </p>
      </aside>
    </section>
  );
}
