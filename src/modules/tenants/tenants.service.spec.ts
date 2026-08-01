import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { InMemoryTenantsRepository } from './testing/in-memory-tenants.repository';
import { TenantsService } from './tenants.service';

function buildDto(overrides: {
  cnpj?: string;
  cpf?: string;
  email?: string;
  senha?: string;
} = {}): CreateTenantDto {
  const dto = new CreateTenantDto();
  dto.responsavel = {
    nomeCompleto: 'Maria da Silva',
    cpf: overrides.cpf ?? '52998224725',
    email: overrides.email ?? 'maria@example.com',
    telefone: '11999999999',
    senha: overrides.senha ?? 'senha123',
  } as CreateTenantDto['responsavel'];
  dto.empresa = {
    cnpj: overrides.cnpj ?? '11222333000181',
    razaoSocial: 'Restaurante da Maria LTDA',
    nomeFantasia: 'Restaurante da Maria',
    categoria: 'RESTAURANTE',
    emailComercial: 'contato@restaurantedamaria.com',
    telefone: '1133334444',
  } as CreateTenantDto['empresa'];
  dto.endereco = {
    cep: '01001000',
    logradouro: 'Praça da Sé',
    numero: '100',
    bairro: 'Sé',
    cidade: 'São Paulo',
    uf: 'SP',
  } as CreateTenantDto['endereco'];

  return dto;
}

describe('TenantsService', () => {
  let repository: InMemoryTenantsRepository;
  let service: TenantsService;

  beforeEach(() => {
    repository = new InMemoryTenantsRepository();
    service = new TenantsService(repository);
  });

  it('@spec:AC-007 cria a empresa e o administrador juntos, empresa ACTIVE e admin ADMIN', async () => {
    const resultado = await service.create(buildDto());

    expect(resultado.id).toEqual(expect.any(String));
    expect(resultado.admin.id).toEqual(expect.any(String));
    expect(resultado.status).toBe('ACTIVE');

    const tenantPersistido = await repository.findById(resultado.id);
    expect(tenantPersistido).not.toBeNull();
    expect(tenantPersistido?.status).toBe('ACTIVE');
    expect(tenantPersistido?.admin.role).toBe('ADMIN');
    expect(tenantPersistido?.admin.email).toBe('maria@example.com');
  });

  it('@spec:AC-008 não cria nenhum registro de empresa quando a criação do usuário falha (e-mail já cadastrado)', async () => {
    await service.create(buildDto({ cnpj: '11222333000181', email: 'maria@example.com' }));

    const cnpjDoSegundoCadastro = '22333444000195';

    await expect(
      service.create(
        buildDto({ cnpj: cnpjDoSegundoCadastro, cpf: '11144477735', email: 'maria@example.com' }),
      ),
    ).rejects.toThrow();

    // Nada do segundo payload foi gravado: o CNPJ dele continua disponível.
    expect(await service.isCnpjDisponivel(cnpjDoSegundoCadastro)).toBe(true);
  });

  it('@spec:AC-008 não cria nenhum registro de empresa quando a criação do usuário falha (CPF já cadastrado)', async () => {
    await service.create(buildDto({ cnpj: '11222333000181', cpf: '52998224725' }));

    const cnpjDoSegundoCadastro = '22333444000195';

    await expect(
      service.create(
        buildDto({
          cnpj: cnpjDoSegundoCadastro,
          cpf: '52998224725',
          email: 'outraadmin@example.com',
        }),
      ),
    ).rejects.toThrow();

    expect(await service.isCnpjDisponivel(cnpjDoSegundoCadastro)).toBe(true);
  });

  it('@spec:AC-014 armazena a senha só como hash bcrypt, nunca em texto claro', async () => {
    const senhaEmClaro = 'senha123';
    const resultado = await service.create(buildDto({ senha: senhaEmClaro }));

    const tenantPersistido = await repository.findById(resultado.id);

    expect(tenantPersistido?.admin.senhaHash).not.toBe(senhaEmClaro);
    expect(await bcrypt.compare(senhaEmClaro, tenantPersistido!.admin.senhaHash)).toBe(true);
  });

  it('@spec:AC-014 a senha e o hash da senha nunca aparecem na resposta do cadastro', async () => {
    const resultado = await service.create(buildDto());

    expect(resultado).not.toHaveProperty('senha');
    expect(resultado.admin).not.toHaveProperty('senha');
    expect(resultado.admin).not.toHaveProperty('senhaHash');
    expect(JSON.stringify(resultado)).not.toContain('senha123');
  });
});
