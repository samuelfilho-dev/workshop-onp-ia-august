import { Injectable } from '@nestjs/common';
import { Prisma, TenantStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../shared/database/prisma.service';
import { DomainError } from '../../shared/errors/domain.error';

export const TENANTS_REPOSITORY = Symbol('TENANTS_REPOSITORY');

// AC-011/AC-012/AC-008: conflitos de unicidade viram erro de domínio — nunca uma constraint crua vazando da camada de dados.
export class CnpjJaCadastradoError extends DomainError {
  constructor(cnpj: string) {
    super(`CNPJ ${cnpj} já cadastrado`, 'CNPJ_JA_CADASTRADO');
  }
}

export class EmailJaCadastradoError extends DomainError {
  constructor(email: string) {
    super(`e-mail ${email} já está em uso`, 'EMAIL_JA_CADASTRADO');
  }
}

export class CpfJaCadastradoError extends DomainError {
  constructor(cpf: string) {
    super(`CPF ${cpf} já cadastrado`, 'CPF_JA_CADASTRADO');
  }
}

export interface CreateTenantWithAdminInput {
  empresa: {
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string;
    categoria: string;
    emailComercial: string;
    telefone: string;
    inscricaoEstadual?: string;
    inscricaoMunicipal?: string;
    cnaePrincipal?: string;
    regimeTributario?: Prisma.TenantCreateInput['regimeTributario'];
    banco?: string;
    agencia?: string;
    conta?: string;
    tipoConta?: Prisma.TenantCreateInput['tipoConta'];
    chavePix?: string;
  };
  endereco: {
    cep: string;
    logradouro: string;
    numero: string;
    complemento?: string;
    bairro: string;
    cidade: string;
    uf: string;
  };
  admin: {
    nomeCompleto: string;
    cpf: string;
    email: string;
    telefone: string;
    // AC-014: já chega como hash — o repositório nunca vê a senha em texto claro.
    senhaHash: string;
  };
}

export interface TenantComAdmin {
  id: string;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string;
  categoria: string;
  emailComercial: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  status: TenantStatus;
  admin: {
    id: string;
    nomeCompleto: string;
    email: string;
    cpf: string;
    telefone: string;
    role: UserRole;
    // AC-014: presente apenas para uso interno (ex.: conferência em teste) — nunca sai numa resposta HTTP.
    senhaHash: string;
  };
}

// AD-006: services dependem desta interface, nunca do Prisma diretamente.
export interface TenantsRepository {
  // AC-007/AC-008: cria tenant + admin numa única operação atômica; erro de unicidade não deixa nada gravado.
  createTenantWithAdmin(input: CreateTenantWithAdminInput): Promise<TenantComAdmin>;
  findById(id: string): Promise<TenantComAdmin | null>;
  existsByCnpj(cnpj: string): Promise<boolean>;
  existsByEmail(email: string): Promise<boolean>;
}

function isUniqueConstraintError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  );
}

@Injectable()
export class PrismaTenantsRepository implements TenantsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createTenantWithAdmin(input: CreateTenantWithAdminInput): Promise<TenantComAdmin> {
    try {
      // AC-008: $transaction garante que tenant e admin nascem juntos ou nada é gravado.
      const tenant = await this.prisma.$transaction(async (tx) => {
        const createdTenant = await tx.tenant.create({
          data: {
            ...input.empresa,
            ...input.endereco,
          },
        });

        await tx.user.create({
          data: {
            tenantId: createdTenant.id,
            nomeCompleto: input.admin.nomeCompleto,
            cpf: input.admin.cpf,
            email: input.admin.email,
            telefone: input.admin.telefone,
            senhaHash: input.admin.senhaHash,
          },
        });

        return tx.tenant.findUniqueOrThrow({
          where: { id: createdTenant.id },
          include: { users: true },
        });
      });

      return this.toTenantComAdmin(tenant);
    } catch (error) {
      throw this.translateUniqueConstraintError(error, input);
    }
  }

  async findById(id: string): Promise<TenantComAdmin | null> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: { users: true },
    });

    return tenant ? this.toTenantComAdmin(tenant) : null;
  }

  async existsByCnpj(cnpj: string): Promise<boolean> {
    const tenant = await this.prisma.tenant.findUnique({ where: { cnpj } });
    return tenant !== null;
  }

  async existsByEmail(email: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    return user !== null;
  }

  private translateUniqueConstraintError(
    error: unknown,
    input: CreateTenantWithAdminInput,
  ): unknown {
    if (!isUniqueConstraintError(error)) return error;

    const target = (error.meta?.target as string[] | string | undefined) ?? '';
    const targetStr = Array.isArray(target) ? target.join(',') : target;

    if (targetStr.includes('cnpj')) return new CnpjJaCadastradoError(input.empresa.cnpj);
    if (targetStr.includes('email')) return new EmailJaCadastradoError(input.admin.email);
    if (targetStr.includes('cpf')) return new CpfJaCadastradoError(input.admin.cpf);

    return error;
  }

  private toTenantComAdmin(tenant: Prisma.TenantGetPayload<{ include: { users: true } }>): TenantComAdmin {
    const admin = tenant.users[0];

    return {
      id: tenant.id,
      cnpj: tenant.cnpj,
      razaoSocial: tenant.razaoSocial,
      nomeFantasia: tenant.nomeFantasia,
      categoria: tenant.categoria,
      emailComercial: tenant.emailComercial,
      telefone: tenant.telefone,
      cep: tenant.cep,
      logradouro: tenant.logradouro,
      numero: tenant.numero,
      complemento: tenant.complemento,
      bairro: tenant.bairro,
      cidade: tenant.cidade,
      uf: tenant.uf,
      status: tenant.status,
      admin: {
        id: admin.id,
        nomeCompleto: admin.nomeCompleto,
        email: admin.email,
        cpf: admin.cpf,
        telefone: admin.telefone,
        role: admin.role,
        senhaHash: admin.senhaHash,
      },
    };
  }
}
