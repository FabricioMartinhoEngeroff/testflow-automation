// Fora de tests/: não roda na suíte. Exploração 1 da aba Conclusão: digitar e Salvar direto grava? botão de imagem, PNG gerado em memória e contador
import { expect, test } from '@playwright/test';
import { crc32, deflateSync } from 'node:zlib';
import { abrirNovoLtcat, preencherObrigatorios, salvarLtcat } from '../../support/seguranca/programas-laudos/ltcat';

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

test('exploração conclusão 1', async ({ page }) => {
  test.setTimeout(240_000);
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: `E2E Conclusão exploração ${Date.now()}` });
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Conclusão' });
  await page.waitForTimeout(1500);
  console.log('--- ABA ---\n' + (await aba.ariaSnapshot()).split('\n').slice(0, 60).join('\n'));
  const editor = aba.getByRole('textbox').first();
  console.log('placeholder attr:', await aba.locator('[data-placeholder]').first().getAttribute('data-placeholder'));

  await editor.click();
  await editor.pressSequentially('Conclusão digitada ação ç ™ 😀');
  console.log('salvar habilitado após digitar:', await page.getByRole('button', { name: 'Salvar', exact: true }).isEnabled());
  await salvarLtcat(page);
  await page.reload();
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  await page.waitForTimeout(2000);
  console.log('após salvar direto e recarregar:', JSON.stringify(await aba.getByRole('textbox').first().innerText()));

  // botão de imagem
  const barra = aba.getByRole('toolbar').first();
  console.log('botões da barra:', (await barra.getByRole('button').allInnerTexts()).join(' | '));
  const nomes = await barra.getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || (b as HTMLElement).innerText.trim()));
  console.log('aria-labels:', nomes.join(' | '));
  await barra.getByRole('button', { name: 'Exibir mais itens' }).click();
  await page.waitForTimeout(600);
  console.log('--- MAIS ITENS ---\n' + (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => /menuitem|button "Carregar|Inserir imagem|imagem/i.test(l)).join('\n'));
  const img = png(1300, 1300);
  console.log('png bytes:', img.length);
  const ch = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
  await page.getByRole('button', { name: /Carregar imagem/ }).first().click().catch((e) => console.log('sem botão Carregar imagem:', String(e).slice(0, 120)));
  const chooser = await ch;
  console.log('filechooser abriu?', !!chooser);
  if (chooser) {
    await chooser.setFiles({ name: 'e2e.png', mimeType: 'image/png', buffer: img });
    await expect(aba.getByRole('img')).toHaveCount(1, { timeout: 30000 }).catch(() => console.log('img role não achada'));
    await page.waitForTimeout(1500);
    console.log('contador:', await aba.getByText(/MB de 10 MB/).innerText());
    console.log('imgs no editor:', await aba.locator('img').count());
  }
});
