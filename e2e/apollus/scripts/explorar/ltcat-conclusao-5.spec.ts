// Fora de tests/: não roda na suíte. Exploração 5 da Conclusão: com conteúdo grande, UM clique em Salvar só demora (sistema lento) ou se perde? Mede rede e tempo até 90 s
import { expect, test } from '@playwright/test';
import { gerarPng } from '../../support/dados';
import { abrirNovoLtcat, preencherObrigatorios } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração conclusão 5', async ({ page }) => {
  test.setTimeout(240_000);
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: `E2E Conclusão exploração ${Date.now()}` });
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Conclusão' });
  const editor = aba.getByRole('textbox', { name: /^Editor de Texto Valioso/ });
  const contador = aba.getByText(/\d+\.\d{2} MB de 10 MB/);
  await editor.click();
  await editor.pressSequentially('Antes');
  await editor.press('Enter');
  await contador.click();
  await aba.getByRole('button', { name: 'Exibir mais itens', exact: true }).click();
  const ch = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Carregar imagem do computador', exact: true }).click();
  await (await ch).setFiles({ name: 'g.png', mimeType: 'image/png', buffer: gerarPng(1300, 1300) });
  await expect(editor.getByRole('img')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await page.keyboard.type('Depois da imagem');

  const t0 = Date.now();
  const log = (s: string) => console.log(`${String(Date.now() - t0).padStart(6)} ms  ${s}`);
  page.on('request', (r) => { if (['POST', 'PUT'].includes(r.method()) && /ltcat|higiene/i.test(r.url())) log(`→ ${r.method()} ${r.url().split('/').slice(-3).join('/')} (${Math.round((r.postData()?.length ?? 0) / 1e6 * 100) / 100} MB)`); });
  page.on('response', (r) => { if (['POST', 'PUT'].includes(r.request().method()) && /ltcat|higiene/i.test(r.url())) log(`← ${r.status()} ${r.url().split('/').slice(-3).join('/')}`); });
  log('UM clique em Salvar');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  const salvou = await expect(page.getByText('Registro salvo com sucesso')).toBeVisible({ timeout: 90_000 }).then(() => true, () => false);
  log(`mensagem de sucesso apareceu? ${salvou}`);
  await page.reload();
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  await expect(editor).toBeVisible();
  await expect(editor.getByRole('img')).toHaveCount(1, { timeout: 30_000 }).catch(() => {});
  log('após recarregar: ' + (await editor.innerText()).replace(/\s+/g, ' ') + ' | imagens=' + (await editor.getByRole('img').count()) + ' | url tem idkey=' + page.url().includes('idkey'));
});
