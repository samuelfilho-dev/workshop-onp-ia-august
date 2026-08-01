// AC-016: dados cadastrais da empresa, sem hash de senha nem dados do usuário
// além do necessário (id, nome, e-mail do admin).
export class TenantAdminResponseDto {
  id!: string;
  nomeCompleto!: string;
  email!: string;
}

export class TenantResponseDto {
  id!: string;
  cnpj!: string;
  razaoSocial!: string;
  nomeFantasia!: string;
  categoria!: string;
  emailComercial!: string;
  telefone!: string;
  cep!: string;
  logradouro!: string;
  numero!: string;
  complemento?: string;
  bairro!: string;
  cidade!: string;
  uf!: string;
  status!: string;
  admin!: TenantAdminResponseDto;
}
