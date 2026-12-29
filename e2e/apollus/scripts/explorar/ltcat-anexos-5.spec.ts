// Fora de tests/: não roda na suíte. Exploração 5: em que momento aparece "Registro incluído com sucesso" (upload ou Salvar)
import { test } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração anexos 5', async ({ page }) => {
  test.setTimeout(120_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Anexos', exact: true }).click();
  await page.evaluate(() => {
    (window as any).__toasts = [];
    new MutationObserver(() => {
      const t = document.body.innerText;
      for (const m of ['Registro incluído com sucesso', 'Registro excluído com sucesso']) if (t.includes(m)) (window as any).__toasts.push(`${Date.now()} ${m}`);
    }).observe(document.body, { childList: true, subtree: true });
  });
  const modal = page.getByRole('dialog');
  await page.getByRole('tabpanel', { name: 'Anexos' }).getByRole('button', { name: /Adicionar anexo$/ }).click();
  const ch = page.waitForEvent('filechooser');
  await modal.getByText('Arraste e solte o arquivo aqui ou clique para pesquisar').click();
  const up = page.waitForResponse((r) => r.url().includes('amazonaws.com'));
  await (await ch).setFiles({ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 x') });
  await up;
  console.log('upload terminou', Date.now());
  await page.waitForTimeout(9000);
  const antes = await page.evaluate(() => (window as any).__toasts.length);
  console.log('toasts até aqui:', antes, 'primeiro/último', await page.evaluate(() => [(window as any).__toasts[0], (window as any).__toasts.at(-1)]));
  await modal.getByRole('textbox', { name: 'Descrição/título' }).fill('E2E x');
  console.log('clique Salvar', Date.now());
  await modal.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.waitForTimeout(6000);
  const t = await page.evaluate(() => (window as any).__toasts);
  console.log('toasts após Salvar:', t.length - antes, t.slice(antes, antes + 2));
});
