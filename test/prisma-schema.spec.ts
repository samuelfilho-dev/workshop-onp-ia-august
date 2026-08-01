import { readFileSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

const schemaPath = join(__dirname, '..', 'prisma', 'schema.prisma');
const migrationPath = join(
  __dirname,
  '..',
  'prisma',
  'migrations',
  '000_init',
  'migration.sql',
);

const schema = readFileSync(schemaPath, 'utf-8');
const migration = readFileSync(migrationPath, 'utf-8');

function extractModel(source: string, modelName: string): string {
  const match = source.match(
    new RegExp(`model ${modelName} \\{([\\s\\S]*?)\\n\\}`),
  );
  if (!match) {
    throw new Error(`model ${modelName} não encontrado no schema`);
  }
  return match[1];
}

describe('prisma schema (Tenant/User)', () => {
  it('é um schema Prisma válido (npx prisma validate)', () => {
    expect(() =>
      execSync('npx prisma validate', {
        cwd: join(__dirname, '..'),
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  describe('Tenant', () => {
    const tenant = extractModel(schema, 'Tenant');

    // @spec:AC-002
    it('define a empresa (tenant) com cnpj único e demais campos exigidos', () => {
      expect(tenant).toMatch(/cnpj\s+String\s+@unique/);

      for (const requiredField of [
        'razaoSocial',
        'nomeFantasia',
        'categoria',
        'emailComercial',
        'telefone',
        'cep',
        'logradouro',
        'numero',
        'bairro',
        'cidade',
        'uf',
      ]) {
        const fieldRegex = new RegExp(`${requiredField}\\s+String(?!\\?)`);
        expect(tenant).toMatch(fieldRegex);
      }

      // complemento e codigoMunicipioIbge são opcionais
      expect(tenant).toMatch(/complemento\s+String\?/);
      expect(tenant).toMatch(/codigoMunicipioIbge\s+String\?/);

      // dados fiscais opcionais
      expect(tenant).toMatch(/inscricaoEstadual\s+String\?/);
      expect(tenant).toMatch(/inscricaoMunicipal\s+String\?/);
      expect(tenant).toMatch(/cnaePrincipal\s+String\?/);
      expect(tenant).toMatch(/regimeTributario\s+RegimeTributario\?/);

      // dados financeiros opcionais
      expect(tenant).toMatch(/banco\s+String\?/);
      expect(tenant).toMatch(/agencia\s+String\?/);
      expect(tenant).toMatch(/conta\s+String\?/);
      expect(tenant).toMatch(/tipoConta\s+TipoConta\?/);
      expect(tenant).toMatch(/chavePix\s+String\?/);

      // status com default ACTIVE
      expect(tenant).toMatch(/status\s+TenantStatus\s+@default\(ACTIVE\)/);
    });
  });

  describe('User', () => {
    const user = extractModel(schema, 'User');

    // @spec:AC-003
    it('define o usuário pessoa física vinculado ao tenant', () => {
      expect(user).toMatch(/tenantId\s+String/);
      expect(user).toMatch(/tenant\s+Tenant\s+@relation\(/);
      expect(user).toMatch(/email\s+String\s+@unique/);
      expect(user).toMatch(/cpf\s+String\s+@unique/);
      expect(user).toMatch(/nomeCompleto\s+String/);
      expect(user).toMatch(/telefone\s+String/);
      expect(user).toMatch(/senhaHash\s+String/);
      expect(user).toMatch(/role\s+UserRole\s+@default\(ADMIN\)/);
    });
  });

  it('define o enum UserRole com o valor ADMIN', () => {
    expect(schema).toMatch(/enum UserRole \{[\s\S]*ADMIN[\s\S]*\}/);
  });
});

describe('migration inicial (prisma/migrations/000_init/migration.sql)', () => {
  // @spec:AC-004
  it('cria as tabelas tenants e users com unique indexes e a FK users.tenant_id -> tenants.id', () => {
    expect(migration).toMatch(/CREATE TABLE "tenants"/);
    expect(migration).toMatch(/CREATE TABLE "users"/);

    expect(migration).toMatch(
      /CREATE UNIQUE INDEX "tenants_cnpj_key" ON "tenants"\("cnpj"\)/,
    );
    expect(migration).toMatch(
      /CREATE UNIQUE INDEX "users_email_key" ON "users"\("email"\)/,
    );
    expect(migration).toMatch(
      /CREATE UNIQUE INDEX "users_cpf_key" ON "users"\("cpf"\)/,
    );

    expect(migration).toMatch(
      /ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY \("tenant_id"\) REFERENCES "tenants"\("id"\)/,
    );
  });
});
