// Fora de tests/: não roda na suíte. Exploração 2 da Conclusão: como a imagem aparece na árvore de acessibilidade, remover e o aviso de 10 MB
import { expect, test } from '@playwright/test';
import { crc32, deflateSync } from 'node:zlib';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

function png(largura: number, altura: number) {
  const bloco = (tipo: string, dados: Buffer) => {
    const t = Buffer.from(tipo);
    const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, dados])));
    return Buffer.concat([tam, t, dados, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4); ihdr[8] = 8; ihdr[9] = 2;
  const linha = largura * 3 + 1;
  const bruto = Buffer.alloc(linha * altura);
  for (let i = 0; i < bruto.length; i++) bruto[i] = i % linha === 0 ? 0 : (Math.random() * 256) | 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(bruto, { level: 0 })), bloco('IEND', Buffer.alloc(0))]);
}

test('exploração conclusão 2', async ({ page }) => {
  test.setTimeout(90_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Conclusão' });
  const editor = aba.getByRole('textbox', { name: /Editor de Texto Valioso/ });
  await editor.click();
  await editor.pressSequentially('Antes da imagem');
  const mais = aba.getByRole('button', { name: 'Exibir mais itens' });
  const inserir = async (nome: string, buf: Buffer) => {
    console.log('mais itens aria-expanded antes:', await mais.getAttribute('aria-expanded'));
    await mais.click();
    console.log('mais itens aria-expanded depois:', await mais.getAttribute('aria-expanded'));
    const ch = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Carregar imagem do computador' }).click();
    await (await ch).setFiles({ name: nome, mimeType: 'image/png', buffer: buf });
  };
  await inserir('pequena-a.png', png(40, 30));
  await page.waitForTimeout(2000);
  console.log('--- COM 1 IMAGEM ---\n' + (await editor.ariaSnapshot()));
  console.log('figure attrs:', await editor.evaluate((e) => Array.from(e.querySelectorAll('figure')).map((f) => `${f.getAttribute('role')}|${f.getAttribute('aria-label')}|img alt=${f.querySelector('img')?.getAttribute('alt')}`).join(' ; ')));
  // cursor para um parágrafo novo depois da imagem
  await page.keyboard.press('Escape');
  await editor.press('Control+End');
  await editor.press('Enter');
  await editor.pressSequentially('Depois da imagem');
  console.log('--- DEPOIS DO TEXTO ---\n' + (await editor.ariaSnapshot()));
  await inserir('pequena-b.png', png(50, 20));
  await page.waitForTimeout(2000);
  console.log('imgs depois da 2ª:', await editor.evaluate((e) => e.querySelectorAll('img').length));
  console.log('--- COM 2 ---\n' + (await editor.ariaSnapshot()));
  console.log('img por papel no editor:', await editor.getByRole('img').count(), 'figure:', await editor.getByRole('figure').count());
  // remover a primeira: clicar na imagem e Delete
  await editor.getByRole('img').first().click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(800);
  console.log('após Delete:', await editor.getByRole('img').count());
});
