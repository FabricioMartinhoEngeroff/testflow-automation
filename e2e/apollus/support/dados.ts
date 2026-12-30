import { crc32, deflateSync } from 'node:zlib';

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

/**
 * PNG válido gerado em memória, com pixels aleatórios e sem compressão: o tamanho fica perto de largura × altura × 3 bytes
 * (1300 × 1300 ≈ 5 MB). Evita commitar imagens grandes no repositório
 */
export function gerarPng(largura: number, altura: number): Buffer {
  const bloco = (tipo: string, dados: Buffer) => {
    const nome = Buffer.from(tipo);
    const tamanho = Buffer.alloc(4);
    tamanho.writeUInt32BE(dados.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([nome, dados])));
    return Buffer.concat([tamanho, nome, dados, crc]);
  };
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(largura, 0);
  cabecalho.writeUInt32BE(altura, 4);
  cabecalho[8] = 8; // 8 bits por canal
  cabecalho[9] = 2; // RGB
  const bytesPorLinha = largura * 3 + 1; // o 1º byte de cada linha é o filtro (0 = nenhum)
  const pixels = Buffer.alloc(bytesPorLinha * altura);
  for (let i = 0; i < pixels.length; i++) pixels[i] = i % bytesPorLinha === 0 ? 0 : Math.floor(Math.random() * 256);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco('IHDR', cabecalho),
    bloco('IDAT', deflateSync(pixels, { level: 0 })),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}
