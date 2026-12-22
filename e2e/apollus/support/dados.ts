/** Sufixo único por execução, para os registros criados pelos testes não colidirem na base compartilhada */
export function sufixoUnico(): string {
  return Date.now().toString(36).toUpperCase();
}

/** Gera um CPF válido (dígitos verificadores corretos), sem máscara */
export function gerarCpf(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const digito = (numeros: number[]) => {
    const soma = numeros.reduce((total, n, i) => total + n * (numeros.length + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  const d1 = digito(base);
  const d2 = digito([...base, d1]);
  return [...base, d1, d2].join('');
}
