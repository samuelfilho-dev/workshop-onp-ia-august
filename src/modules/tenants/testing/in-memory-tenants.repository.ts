import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TenantStatus, UserRole } from '@prisma/client';
import {
  CnpjJaCadastradoError,
  CpfJaCadastradoError,
  CreateTenantWithAdminInput,
  EmailJaCadastradoError,
  TenantComAdmin,
  TenantsRepository,
} from '../tenants.repository';

// ASM-001 (fundação): dublê em memória usado pelos testes — reproduz as constraints
// únicas e a atomicidade da implementação Prisma, sem tocar em banco de dados.
@Injectable()
export class InMemoryTenantsRepository implements TenantsRepository {
  private readonly tenants: TenantComAdmin[] = [];

  async createTenantWithAdmin(input: CreateTenantWithAdminInput): Promise<TenantComAdmin> {
    // AC-008: toda validação de conflito acontece antes de qualquer gravação —
    // se algo falhar aqui, nada é adicionado ao array (nada nasce pela metade).
    if (await this.existsByCnpj(input.empresa.cnpj)) {
      throw new CnpjJaCadastradoError(input.empresa.cnpj);
    }
    if (await this.existsByEmail(input.admin.email)) {
      throw new EmailJaCadastradoError(input.admin.email);
    }
    if (this.tenants.some((tenant) => tenant.admin.cpf === input.admin.cpf)) {
      throw new CpfJaCadastradoError(input.admin.cpf);
    }

    const tenant: TenantComAdmin = {
      id: randomUUID(),
      cnpj: input.empresa.cnpj,
      razaoSocial: input.empresa.razaoSocial,
      nomeFantasia: input.empresa.nomeFantasia,
      categoria: input.empresa.categoria,
      emailComercial: input.empresa.emailComercial,
      telefone: input.empresa.telefone,
      cep: input.endereco.cep,
      logradouro: input.endereco.logradouro,
      numero: input.endereco.numero,
      complemento: input.endereco.complemento,
      bairro: input.endereco.bairro,
      cidade: input.endereco.cidade,
      uf: input.endereco.uf,
      status: TenantStatus.ACTIVE,
      admin: {
        id: randomUUID(),
        nomeCompleto: input.admin.nomeCompleto,
        email: input.admin.email,
        cpf: input.admin.cpf,
        telefone: input.admin.telefone,
        role: UserRole.ADMIN,
        senhaHash: input.admin.senhaHash,
      },
    };

    this.tenants.push(tenant);

    return tenant;
  }

  async findById(id: string): Promise<TenantComAdmin | null> {
    return this.tenants.find((tenant) => tenant.id === id) ?? null;
  }

  async existsByCnpj(cnpj: string): Promise<boolean> {
    return this.tenants.some((tenant) => tenant.cnpj === cnpj);
  }

  async existsByEmail(email: string): Promise<boolean> {
    return this.tenants.some((tenant) => tenant.admin.email === email);
  }
}
