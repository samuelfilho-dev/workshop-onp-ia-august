import { ApiProperty } from '@nestjs/swagger';

// AC-016: dados cadastrais da empresa, sem hash de senha nem dados do usuário
// além do necessário (id, nome, e-mail do admin).
export class TenantAdminResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  nomeCompleto!: string;

  @ApiProperty()
  email!: string;
}

export class TenantResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  cnpj!: string;

  @ApiProperty()
  razaoSocial!: string;

  @ApiProperty()
  nomeFantasia!: string;

  @ApiProperty()
  categoria!: string;

  @ApiProperty()
  emailComercial!: string;

  @ApiProperty()
  telefone!: string;

  @ApiProperty()
  cep!: string;

  @ApiProperty()
  logradouro!: string;

  @ApiProperty()
  numero!: string;

  @ApiProperty({ required: false })
  complemento?: string;

  @ApiProperty()
  bairro!: string;

  @ApiProperty()
  cidade!: string;

  @ApiProperty()
  uf!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: TenantAdminResponseDto })
  admin!: TenantAdminResponseDto;
}
