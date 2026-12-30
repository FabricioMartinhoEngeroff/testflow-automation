// Fora de tests/: não roda na suíte. Exploração 3 da Conclusão (imagem de 5 MB): depois de salvar o LTCAT, o "Exibir mais itens" não mostra "Carregar imagem do computador"?
import { test } from '@playwright/test';
import { gerarPng } from '../../support/dados';
import { abrirNovoLtcat, preencherObrigatorios, salvarLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração conclusão 3', async ({ page }) => {
  test.setTimeout(150_000);
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: `E2E Conclusão exploração ${Date.now()}` });
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Conclusão' });
  const editor = aba.getByRole('textbox', { name: /^Editor de Texto Valioso/ });
  const mais = aba.getByRole('button', { name: 'Exibir mais itens', exact: true });
  const carregar = page.getByRole('button', { name: 'Carregar imagem do computador', exact: true });
  const painel = async (rotulo: string) => console.log(`${rotulo}: expanded=${await mais.getAttribute('aria-expanded')} carregar visível=${await carregar.isVisible()} count=${await carregar.count()}`);
  await editor.click();
  await editor.pressSequentially('Texto');
  await editor.press('Enter');
  await mais.click();
  await painel('1º clique antes de salvar');
  const ch = page.waitForEvent('filechooser');
  await carregar.click();
  await (await ch).setFiles({ name: 'p.png', mimeType: 'image/png', buffer: gerarPng(1300, 1300) });
  await page.waitForTimeout(1500);
  await painel('depois do upload');
  await salvarLtcat(page);
  await page.waitForTimeout(2000);
  await painel('depois de salvar');
  console.log('editor após salvar:\n' + (await editor.ariaSnapshot()));
  await editor.click();
  await editor.press('Control+End');
  await editor.press('Enter');
  // tira o foco do editor antes (clique no contador)
  await aba.getByText(/MB de 10 MB/).click();
  console.log('tooltip/descrição do contador:', await aba.getByText(/MB de 10 MB/).evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join('|') + ' title=' + e.getAttribute('title') + ' cor=' + getComputedStyle(e).color));
  const t=Date.now();
  await mais.click();
  console.log('clique levou', Date.now()-t, 'ms');
  for (const ms of [300, 1000, 3000, 6000]) { await page.waitForTimeout(ms); await painel('após ' + ms + ' ms'); }
  if (!(await carregar.isVisible())) {
    await mais.click();
    await page.waitForTimeout(800);
    await painel('2º clique em mais itens');
  }
});
