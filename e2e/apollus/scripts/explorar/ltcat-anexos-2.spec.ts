// Fora de tests/: não roda na suíte. Exploração 2 da aba Anexos: download, tooltips, edição, exclusão e arraste (LTCAT 431)
import { test } from '@playwright/test';
import fs from 'fs';

test('exploração anexos 2', async ({ page }) => {
  test.setTimeout(240_000);
  const pedidos: string[] = [];
  page.on('request', (r) => { if (['xhr', 'fetch', 'document'].includes(r.resourceType())) pedidos.push(`${r.method()} ${r.url().slice(0, 160)}`); });
  await page.goto('seguranca/programas-laudos/ltcat/cadastro?idkey=431');
  await page.getByRole('tab', { name: 'Anexos', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Anexos' });
  const linha = aba.getByRole('row').filter({ hasText: 'Anexo E2E 1' });
  await linha.waitFor();
  for (const icone of ['download', 'open_with', 'info_outline', 'edit_outline', 'delete_outline']) {
    const el = linha.getByText(icone, { exact: true });
    console.log('DESC', icone, '=>', JSON.stringify(await el.evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join(' | '))));
  }
  console.log('DESC célula desc =>', JSON.stringify(await linha.getByRole('cell').first().evaluate((e) => document.getElementById(e.getAttribute('aria-describedby') ?? '')?.textContent)));
  pedidos.length = 0;
  const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  const popup = page.waitForEvent('popup', { timeout: 8000 }).catch(() => null);
  await linha.getByText('download', { exact: true }).click();
  const [d, p] = await Promise.all([dl, popup]);
  console.log('DOWNLOAD:', d?.suggestedFilename(), '| POPUP:', p?.url().slice(0, 150), '| PEDIDOS:', JSON.stringify(pedidos));
  if (d) console.log('CONTEUDO:', fs.readFileSync((await d.path())!).toString().slice(0, 40));
  await page.mouse.move(0, 0);

  await linha.getByText('info_outline', { exact: true }).hover();
  await page.waitForTimeout(800);
  console.log('TOOLTIP role:', await page.getByRole('tooltip').allInnerTexts());

  await linha.getByText('edit_outline', { exact: true }).click();
  await page.waitForTimeout(1500);
  const modal = page.getByRole('dialog');
  console.log('EDIÇÃO:\n', await modal.ariaSnapshot());
  console.log('Salvar habilitado?', await modal.getByRole('button', { name: 'Salvar', exact: true }).isEnabled());
  await modal.getByRole('textbox', { name: 'Descrição/título' }).fill('Anexo E2E 1 editado');
  console.log('Salvar habilitado após editar?', await modal.getByRole('button', { name: 'Salvar', exact: true }).isEnabled());
  await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.waitForTimeout(1000);
  console.log('APÓS FECHAR EDITADO, body tem:', (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => /Sair|salv|Atenção|heading|alertdialog|dialog/i.test(l)).join('\n'));
  const sair = page.getByRole('button', { name: /Sair sem salvar/i });
  if (await sair.count()) await sair.last().click();
  await page.waitForTimeout(800);

  await linha.getByText('delete_outline', { exact: true }).click();
  await page.waitForTimeout(800);
  console.log('EXCLUSÃO:', (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => /excluir|Fechar|dialog|Deseja/i.test(l)).join('\n'));
  await page.getByRole('button', { name: 'Fechar', exact: true }).last().click();
  await page.waitForTimeout(800);

  // arraste: ícone open_with da linha 2 até a linha 1
  const linhas = aba.getByRole('row').filter({ has: page.getByRole('cell') });
  const alca = linhas.nth(1).getByText('open_with', { exact: true });
  const o = (await alca.boundingBox())!; const dst = (await linhas.nth(0).boundingBox())!;
  const x = o.x + o.width / 2, y0 = o.y + o.height / 2, y1 = dst.y + dst.height / 2;
  await page.mouse.move(x, y0); await page.mouse.down();
  await page.mouse.move(x, y0 - 5, { steps: 5 });
  await page.mouse.move(x, y1 - 5, { steps: 20 });
  await page.mouse.up();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1000);
  console.log('ORDEM APÓS ARRASTE:', await linhas.getByRole('cell').first().allInnerTexts(), await linhas.allInnerTexts());
});
