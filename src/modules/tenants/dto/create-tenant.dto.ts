import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IsCnpj } from '../../../shared/validation/cnpj.validator';
import { IsCpf } from '../../../shared/validation/cpf.validator';

// Categorias aprovadas no Design da feature (wizard etapa 2).
export const TENANT_CATEGORIAS = ['RESTAURANTE', 'MERCADO', 'MERCEARIA', 'PADARIA'] as const;
export type TenantCategoria = (typeof TENANT_CATEGORIAS)[number];

export enum RegimeTributarioDto {
  MEI = 'MEI',
  SIMPLES_NACIONAL = 'SIMPLES_NACIONAL',
  LUCRO_PRESUMIDO = 'LUCRO_PRESUMIDO',
  LUCRO_REAL = 'LUCRO_REAL',
}

export enum TipoContaDto {
  CORRENTE = 'CORRENTE',
  POUPANCA = 'POUPANCA',
  PAGAMENTO = 'PAGAMENTO',
}

// AC-013: mínimo 8 caracteres, com ao menos 1 letra e 1 número.
const SENHA_MIN_LENGTH = 8;
const SENHA_TEM_LETRA_E_NUMERO = /^(?=.*[A-Za-z])(?=.*\d).+$/;

// Wizard etapa 1.
export class ResponsavelDto {
  @ApiProperty({ example: 'Maria da Silva' })
  @IsString()
  @IsNotEmpty()
  nomeCompleto!: string;

  @ApiProperty({ example: '52998224725', description: 'CPF com ou sem máscara' })
  @IsCpf({ message: 'CPF inválido' })
  cpf!: string;

  @ApiProperty({ example: 'admin@restaurante.com', description: 'e-mail de login, único global' })
  @IsEmail({}, { message: 'e-mail inválido' })
  email!: string;

  @ApiProperty({ example: '11999999999' })
  @IsString()
  @IsNotEmpty()
  telefone!: string;

  @ApiProperty({
    example: 'senha123',
    description: 'mínimo 8 caracteres, com ao menos 1 letra e 1 número',
  })
  @MinLength(SENHA_MIN_LENGTH, { message: 'a senha deve ter ao menos 8 caracteres' })
  @Matches(SENHA_TEM_LETRA_E_NUMERO, {
    message: 'a senha deve ter ao menos 1 letra e 1 número',
  })
  senha!: string;
}

// Wizard etapa 2. Dados fiscais e financeiros são opcionais (AC-015).
export class EmpresaDto {
  @ApiProperty({ example: '11222333000181', description: 'CNPJ com ou sem máscara' })
  @IsCnpj({ message: 'CNPJ inválido' })
  cnpj!: string;

  @ApiProperty({ example: 'Restaurante da Maria LTDA' })
  @IsString()
  @IsNotEmpty()
  razaoSocial!: string;

  @ApiProperty({ example: 'Restaurante da Maria' })
  @IsString()
  @IsNotEmpty()
  nomeFantasia!: string;

  @ApiProperty({ enum: TENANT_CATEGORIAS, example: 'RESTAURANTE' })
  @IsIn(TENANT_CATEGORIAS)
  categoria!: TenantCategoria;

  @ApiProperty({ example: 'contato@restaurante.com' })
  @IsEmail({}, { message: 'e-mail comercial inválido' })
  emailComercial!: string;

  @ApiProperty({ example: '1133334444' })
  @IsString()
  @IsNotEmpty()
  telefone!: string;

  // Dados fiscais — opcionais no cadastro (AC-015), completados depois no painel.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  inscricaoEstadual?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  inscricaoMunicipal?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cnaePrincipal?: string;

  @ApiProperty({ enum: RegimeTributarioDto, required: false })
  @IsOptional()
  @IsEnum(RegimeTributarioDto)
  regimeTributario?: RegimeTributarioDto;

  // Dados financeiros — opcionais no cadastro (AC-015), completados depois no painel.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  banco?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  agencia?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  conta?: string;

  @ApiProperty({ enum: TipoContaDto, required: false })
  @IsOptional()
  @IsEnum(TipoContaDto)
  tipoConta?: TipoContaDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  chavePix?: string;
}

// Wizard etapa 3.
export class EnderecoDto {
  @ApiProperty({ example: '01001000' })
  @IsString()
  @IsNotEmpty()
  cep!: string;

  @ApiProperty({ example: 'Praça da Sé' })
  @IsString()
  @IsNotEmpty()
  logradouro!: string;

  @ApiProperty({ example: '100' })
  @IsString()
  @IsNotEmpty()
  numero!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  complemento?: string;

  @ApiProperty({ example: 'Sé' })
  @IsString()
  @IsNotEmpty()
  bairro!: string;

  @ApiProperty({ example: 'São Paulo' })
  @IsString()
  @IsNotEmpty()
  cidade!: string;

  @ApiProperty({ example: 'SP' })
  @IsString()
  @IsNotEmpty()
  uf!: string;
}

// Wizard etapa 4 — payload único e atômico do POST /tenants.
export class CreateTenantDto {
  @ApiProperty({ type: ResponsavelDto })
  @ValidateNested()
  @Type(() => ResponsavelDto)
  responsavel!: ResponsavelDto;

  @ApiProperty({ type: EmpresaDto })
  @ValidateNested()
  @Type(() => EmpresaDto)
  empresa!: EmpresaDto;

  @ApiProperty({ type: EnderecoDto })
  @ValidateNested()
  @Type(() => EnderecoDto)
  endereco!: EnderecoDto;
}
