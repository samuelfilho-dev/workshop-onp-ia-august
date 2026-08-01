import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTenantDto } from './create-tenant.dto';

function validPayload(): Record<string, unknown> {
  return {
    responsavel: {
      nomeCompleto: 'Maria da Silva',
      cpf: '529.982.247-25',
      email: 'maria@example.com',
      telefone: '11999999999',
      senha: 'senha123',
    },
    empresa: {
      cnpj: '11.222.333/0001-81',
      razaoSocial: 'Restaurante da Maria LTDA',
      nomeFantasia: 'Restaurante da Maria',
      categoria: 'RESTAURANTE',
      emailComercial: 'contato@restaurantedamaria.com',
      telefone: '1133334444',
    },
    endereco: {
      cep: '01001000',
      logradouro: 'Praça da Sé',
      numero: '100',
      bairro: 'Sé',
      cidade: 'São Paulo',
      uf: 'SP',
    },
  };
}

async function validateDto(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateTenantDto, payload);
  return validate(dto);
}

describe('CreateTenantDto', () => {
  it('não gera erros para um payload válido', async () => {
    const errors = await validateDto(validPayload());
    expect(errors).toHaveLength(0);
  });

  it('@spec:AC-009 recusa CNPJ com dígito verificador inválido', async () => {
    const payload = validPayload();
    (payload.empresa as Record<string, unknown>).cnpj = '11.222.333/0001-80';

    const errors = await validateDto(payload);

    const empresaError = errors.find((error) => error.property === 'empresa');
    expect(empresaError?.children?.some((child) => child.property === 'cnpj')).toBe(true);
  });

  it('@spec:AC-010 recusa CPF do responsável com dígito verificador inválido', async () => {
    const payload = validPayload();
    (payload.responsavel as Record<string, unknown>).cpf = '529.982.247-00';

    const errors = await validateDto(payload);

    const responsavelError = errors.find((error) => error.property === 'responsavel');
    expect(responsavelError?.children?.some((child) => child.property === 'cpf')).toBe(true);
  });

  it('@spec:AC-013 recusa senha com menos de 8 caracteres', async () => {
    const payload = validPayload();
    (payload.responsavel as Record<string, unknown>).senha = 'ab1';

    const errors = await validateDto(payload);

    const responsavelError = errors.find((error) => error.property === 'responsavel');
    expect(responsavelError?.children?.some((child) => child.property === 'senha')).toBe(true);
  });

  it('@spec:AC-013 recusa senha sem letra', async () => {
    const payload = validPayload();
    (payload.responsavel as Record<string, unknown>).senha = '12345678';

    const errors = await validateDto(payload);

    const responsavelError = errors.find((error) => error.property === 'responsavel');
    expect(responsavelError?.children?.some((child) => child.property === 'senha')).toBe(true);
  });

  it('@spec:AC-013 recusa senha sem número', async () => {
    const payload = validPayload();
    (payload.responsavel as Record<string, unknown>).senha = 'somenteletras';

    const errors = await validateDto(payload);

    const responsavelError = errors.find((error) => error.property === 'responsavel');
    expect(responsavelError?.children?.some((child) => child.property === 'senha')).toBe(true);
  });

  it('@spec:AC-015 aceita payload sem nenhum dado fiscal ou financeiro', async () => {
    const payload = validPayload();
    const empresa = payload.empresa as Record<string, unknown>;
    expect(empresa.regimeTributario).toBeUndefined();
    expect(empresa.inscricaoEstadual).toBeUndefined();
    expect(empresa.banco).toBeUndefined();
    expect(empresa.chavePix).toBeUndefined();

    const errors = await validateDto(payload);

    expect(errors).toHaveLength(0);
  });
});
