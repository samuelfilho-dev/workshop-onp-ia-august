import { Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { normalizeCnpj } from '../../shared/validation/cnpj.validator';
import { normalizeCpf } from '../../shared/validation/cpf.validator';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { TenantResponseDto } from './dto/tenant-response.dto';
import { TENANTS_REPOSITORY, TenantComAdmin, TenantsRepository } from './tenants.repository';

// ASM-006: bcryptjs, custo 10 — sem dependência nativa, suficiente para a v1.
const BCRYPT_SALT_ROUNDS = 10;

@Injectable()
export class TenantsService {
  constructor(
    @Inject(TENANTS_REPOSITORY)
    private readonly tenantsRepository: TenantsRepository,
  ) {}

  // AC-007/AC-008/AC-014: cadastro atômico empresa+admin; senha nunca chega ao
  // repositório em texto claro, e a resposta nunca carrega hash ou senha.
  async create(dto: CreateTenantDto): Promise<TenantResponseDto> {
    const senhaHash = await bcrypt.hash(dto.responsavel.senha, BCRYPT_SALT_ROUNDS);

    const tenant = await this.tenantsRepository.createTenantWithAdmin({
      empresa: {
        cnpj: normalizeCnpj(dto.empresa.cnpj),
        razaoSocial: dto.empresa.razaoSocial,
        nomeFantasia: dto.empresa.nomeFantasia,
        categoria: dto.empresa.categoria,
        emailComercial: dto.empresa.emailComercial,
        telefone: dto.empresa.telefone,
        inscricaoEstadual: dto.empresa.inscricaoEstadual,
        inscricaoMunicipal: dto.empresa.inscricaoMunicipal,
        cnaePrincipal: dto.empresa.cnaePrincipal,
        regimeTributario: dto.empresa.regimeTributario,
        banco: dto.empresa.banco,
        agencia: dto.empresa.agencia,
        conta: dto.empresa.conta,
        tipoConta: dto.empresa.tipoConta,
        chavePix: dto.empresa.chavePix,
      },
      endereco: {
        cep: dto.endereco.cep,
        logradouro: dto.endereco.logradouro,
        numero: dto.endereco.numero,
        complemento: dto.endereco.complemento,
        bairro: dto.endereco.bairro,
        cidade: dto.endereco.cidade,
        uf: dto.endereco.uf,
      },
      admin: {
        nomeCompleto: dto.responsavel.nomeCompleto,
        cpf: normalizeCpf(dto.responsavel.cpf),
        email: dto.responsavel.email,
        telefone: dto.responsavel.telefone,
        senhaHash,
      },
    });

    return this.toTenantResponseDto(tenant);
  }

  async findById(id: string): Promise<TenantResponseDto | null> {
    const tenant = await this.tenantsRepository.findById(id);
    return tenant ? this.toTenantResponseDto(tenant) : null;
  }

  async isCnpjDisponivel(cnpj: string): Promise<boolean> {
    return !(await this.tenantsRepository.existsByCnpj(normalizeCnpj(cnpj)));
  }

  async isEmailDisponivel(email: string): Promise<boolean> {
    return !(await this.tenantsRepository.existsByEmail(email));
  }

  private toTenantResponseDto(tenant: TenantComAdmin): TenantResponseDto {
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
      complemento: tenant.complemento ?? undefined,
      bairro: tenant.bairro,
      cidade: tenant.cidade,
      uf: tenant.uf,
      status: tenant.status,
      // AC-014/AC-016: senhaHash nunca sai daqui — só id, nome e e-mail do admin.
      admin: {
        id: tenant.admin.id,
        nomeCompleto: tenant.admin.nomeCompleto,
        email: tenant.admin.email,
      },
    };
  }
}
