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
  @IsString()
  @IsNotEmpty()
  nomeCompleto!: string;

  @IsCpf({ message: 'CPF inválido' })
  cpf!: string;

  @IsEmail({}, { message: 'e-mail inválido' })
  email!: string;

  @IsString()
  @IsNotEmpty()
  telefone!: string;

  @MinLength(SENHA_MIN_LENGTH, { message: 'a senha deve ter ao menos 8 caracteres' })
  @Matches(SENHA_TEM_LETRA_E_NUMERO, {
    message: 'a senha deve ter ao menos 1 letra e 1 número',
  })
  senha!: string;
}

// Wizard etapa 2. Dados fiscais e financeiros são opcionais (AC-015).
export class EmpresaDto {
  @IsCnpj({ message: 'CNPJ inválido' })
  cnpj!: string;

  @IsString()
  @IsNotEmpty()
  razaoSocial!: string;

  @IsString()
  @IsNotEmpty()
  nomeFantasia!: string;

  @IsIn(TENANT_CATEGORIAS)
  categoria!: TenantCategoria;

  @IsEmail({}, { message: 'e-mail comercial inválido' })
  emailComercial!: string;

  @IsString()
  @IsNotEmpty()
  telefone!: string;

  // Dados fiscais — opcionais no cadastro (AC-015), completados depois no painel.
  @IsOptional()
  @IsString()
  inscricaoEstadual?: string;

  @IsOptional()
  @IsString()
  inscricaoMunicipal?: string;

  @IsOptional()
  @IsString()
  cnaePrincipal?: string;

  @IsOptional()
  @IsEnum(RegimeTributarioDto)
  regimeTributario?: RegimeTributarioDto;

  // Dados financeiros — opcionais no cadastro (AC-015), completados depois no painel.
  @IsOptional()
  @IsString()
  banco?: string;

  @IsOptional()
  @IsString()
  agencia?: string;

  @IsOptional()
  @IsString()
  conta?: string;

  @IsOptional()
  @IsEnum(TipoContaDto)
  tipoConta?: TipoContaDto;

  @IsOptional()
  @IsString()
  chavePix?: string;
}

// Wizard etapa 3.
export class EnderecoDto {
  @IsString()
  @IsNotEmpty()
  cep!: string;

  @IsString()
  @IsNotEmpty()
  logradouro!: string;

  @IsString()
  @IsNotEmpty()
  numero!: string;

  @IsOptional()
  @IsString()
  complemento?: string;

  @IsString()
  @IsNotEmpty()
  bairro!: string;

  @IsString()
  @IsNotEmpty()
  cidade!: string;

  @IsString()
  @IsNotEmpty()
  uf!: string;
}

// Wizard etapa 4 — payload único e atômico do POST /tenants.
export class CreateTenantDto {
  @ValidateNested()
  @Type(() => ResponsavelDto)
  responsavel!: ResponsavelDto;

  @ValidateNested()
  @Type(() => EmpresaDto)
  empresa!: EmpresaDto;

  @ValidateNested()
  @Type(() => EnderecoDto)
  endereco!: EnderecoDto;
}
