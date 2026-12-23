export interface HorarioFuncionamento {
  dia_semana: number;
  abre: string;
  fecha: string;
}

export interface EnderecoUnidade {
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  complemento: string;
}

export interface HorarioEspecial {
  data: string;
  abre?: string;
  fecha?: string;
}

export interface PerfilPublico {
  horarios_especiais?: HorarioEspecial[];
  // Objeto vazio significa endereço não informado, conforme o contrato.
  endereco: EnderecoUnidade | Record<string, never>;
  horarios_funcionamento: HorarioFuncionamento[];
}

export type AlteracoesPerfilPublico = Partial<PerfilPublico>;
