import type {
  AlteracoesPerfilPublico,
  EnderecoUnidade,
  PerfilPublico,
} from "@/dominios/perfil-publico/tipos";

/**
 * O rascunho existe porque a tela pensa em sete linhas fixas, uma por dia, enquanto o
 * contrato pensa em uma lista só com os dias abertos. A conversão fica isolada aqui,
 * fora do componente, para ser testada sem montar interface.
 */

const CAMPOS_OBRIGATORIOS_ENDERECO = [
  "cep",
  "logradouro",
  "numero",
  "bairro",
  "cidade",
] as const;

const ABERTURA_SUGERIDA = "08:00";
const FECHAMENTO_SUGERIDO = "22:00";

export interface DiaRascunho {
  dia_semana: number;
  aberto: boolean;
  abre: string;
  fecha: string;
}

export interface RascunhoPerfilPublico {
  endereco: EnderecoUnidade;
  dias: DiaRascunho[];
  especiais?: { data: string; aberto: boolean; abre: string; fecha: string }[];
}

export function criarRascunhoPerfil(perfil: PerfilPublico): RascunhoPerfilPublico {
  const enderecoRecebido = perfil.endereco as Partial<EnderecoUnidade>;

  return {
    endereco: {
      cep: enderecoRecebido.cep ?? "",
      logradouro: enderecoRecebido.logradouro ?? "",
      numero: enderecoRecebido.numero ?? "",
      bairro: enderecoRecebido.bairro ?? "",
      cidade: enderecoRecebido.cidade ?? "",
      complemento: enderecoRecebido.complemento ?? "",
    },
    especiais: (perfil.horarios_especiais ?? []).map(({ data, abre, fecha }) => ({
      data, aberto: Boolean(abre), abre: abre ?? "08:00", fecha: fecha ?? "20:30",
    })),
    dias: Array.from({ length: 7 }, (_, dia_semana) => {
      const existente = perfil.horarios_funcionamento.find(
        (horario) => horario.dia_semana === dia_semana,
      );

      return {
        dia_semana,
        aberto: Boolean(existente),
        abre: existente?.abre ?? ABERTURA_SUGERIDA,
        fecha: existente?.fecha ?? FECHAMENTO_SUGERIDO,
      };
    }),
  };
}

export function obterAlteracoesPerfil(
  rascunho: RascunhoPerfilPublico,
): AlteracoesPerfilPublico {
  const endereco = Object.fromEntries(
    Object.entries(rascunho.endereco).map(([campo, valor]) => [campo, valor.trim()]),
  ) as EnderecoUnidade;

  const enderecoInformado = CAMPOS_OBRIGATORIOS_ENDERECO.some(
    (campo) => endereco[campo] !== "",
  );

  return {
    endereco: enderecoInformado ? endereco : {},
    horarios_funcionamento: rascunho.dias
      .filter((dia) => dia.aberto)
      .sort((um, outro) => um.dia_semana - outro.dia_semana)
      .map((dia) => ({
        dia_semana: dia.dia_semana,
        abre: dia.abre,
        fecha: dia.fecha,
      })),
  };
}
