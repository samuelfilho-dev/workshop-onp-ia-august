import { isValidCpf, normalizeCpf } from './cpf.validator';

describe('isValidCpf', () => {
  it('aceita CPF válido sem máscara', () => {
    expect(isValidCpf('52998224725')).toBe(true);
  });

  it('aceita CPF válido com máscara (ASM-007)', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
  });

  it('@spec:AC-010 recusa CPF com dígito verificador inválido', () => {
    expect(isValidCpf('52998224700')).toBe(false);
  });

  it('recusa CPF com tamanho errado', () => {
    expect(isValidCpf('5299822472')).toBe(false);
    expect(isValidCpf('529982247255')).toBe(false);
  });

  it('recusa sequências repetidas (ex.: 111.111.111-11)', () => {
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('00000000000')).toBe(false);
  });

  it('recusa valores que não são string', () => {
    expect(isValidCpf(undefined)).toBe(false);
    expect(isValidCpf(12345678900)).toBe(false);
  });
});

describe('normalizeCpf', () => {
  it('remove máscara mantendo só dígitos', () => {
    expect(normalizeCpf('529.982.247-25')).toBe('52998224725');
  });
});
