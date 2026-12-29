// Fora de tests/: não roda na suíte. Exploração 4 da aba Anexos: formatos aceitos, 5MB, dupla extensão, remover arquivo, fechar com arquivo
import { test, type Page } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

const AREA = 'Arraste e solte o arquivo aqui ou clique para pesquisar';
const arq = (name: string, mimeType: string, tamanho = 200) => ({ name, mimeType, buffer: Buffer.alloc(tamanho, 65) });
const textos = async (page: Page) => (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => !/tab |tabpanel|row|cell|columnheader|rowgroup|table|navigation|link|menu|img|banner|listitem|list:/.test(l)).slice(-14).join('\n');

test('exploração anexos 4', async ({ page }) => {
  test.setTimeout(500_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Anexos', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Anexos' });
  const modal = page.getByRole('dialog');
  await aba.getByRole('button', { name: /Adicionar anexo$/ }).click();
  for (const f of [arq('big51.pdf', 'application/pdf', 5_347_738), arq('limite.pdf', 'application/pdf', 5_000_000), arq('relatorio.v2.pdf', 'application/pdf'), arq('doc.doc', 'application/msword'), arq('docx.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), arq('img.png', 'image/png'), arq('img.jpg', 'image/jpeg'), arq('img.jpeg', 'image/jpeg')]) {
    console.log('== ARQUIVO', f.name, f.buffer.length);
    const ch = page.waitForEvent('filechooser');
    await modal.getByText(AREA).click();
    const t0 = Date.now();
    const up = page.waitForResponse((r) => r.url().includes('amazonaws.com'), { timeout: 90_000 }).catch(() => null);
    await (await ch).setFiles(f);
    const r = await Promise.race([up, page.getByText(/Permitido somente/).waitFor({ timeout: 10_000 }).then(() => 'recusado').catch(() => null)]);
    console.log('resultado:', typeof r === 'string' ? r : r?.status(), 'ms', Date.now() - t0);
    if (r !== 'recusado') await up;
    await page.waitForTimeout(1500);
    console.log(await textos(page));
    const clear = modal.getByText('clear', { exact: true });
    if (await clear.count()) {
      await clear.click();
      await page.waitForTimeout(800);
      console.log('-- após clear:', await textos(page));
      const ex = page.getByRole('button', { name: 'Excluir', exact: true });
      if (await ex.count()) { await ex.last().click(); await page.waitForTimeout(800); }
      console.log('-- após Excluir:', await textos(page));
    }
    await page.waitForTimeout(4000);
  }
  // fechar com arquivo e sem descrição
  const ch = page.waitForEvent('filechooser');
  await modal.getByText(AREA).click();
  const up = page.waitForResponse((r) => r.url().includes('amazonaws.com'));
  await (await ch).setFiles(arq('fechar.pdf', 'application/pdf'));
  await up;
  await page.waitForTimeout(1000);
  await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.waitForTimeout(1000);
  console.log('== FECHAR COM ARQUIVO:', await textos(page));
});
