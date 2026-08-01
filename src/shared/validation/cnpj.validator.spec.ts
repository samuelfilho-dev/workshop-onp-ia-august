import { isValidCnpj, normalizeCnpj } from './cnpj.validator';

describe('isValidCnpj', () => {
  it('aceita CNPJ válido sem máscara', () => {
    expect(isValidCnpj('11222333000181')).toBe(true);
  });

  it('aceita CNPJ válido com máscara (ASM-007)', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
  });

  it('@spec:AC-009 recusa CNPJ com dígito verificador inválido', () => {
    expect(isValidCnpj('11222333000180')).toBe(false);
  });

  it('@spec:AC-009 recusa CNPJ com tamanho errado', () => {
    expect(isValidCnpj('1122233300018')).toBe(false);
    expect(isValidCnpj('112223330001811')).toBe(false);
  });

  it('recusa sequências repetidas (ex.: 11.111.111/1111-11)', () => {
    expect(isValidCnpj('11111111111111')).toBe(false);
    expect(isValidCnpj('00000000000000')).toBe(false);
  });

  it('recusa valores que não são string', () => {
    expect(isValidCnpj(undefined)).toBe(false);
    expect(isValidCnpj(11222333000181)).toBe(false);
  });
});

describe('normalizeCnpj', () => {
  it('remove máscara mantendo só dígitos', () => {
    expect(normalizeCnpj('11.222.333/0001-81')).toBe('11222333000181');
  });
});
