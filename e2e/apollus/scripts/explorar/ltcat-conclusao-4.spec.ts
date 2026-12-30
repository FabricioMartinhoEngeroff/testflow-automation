// Fora de tests/: não roda na suíte. Exploração 4 da Conclusão: com conteúdo grande (imagem de 5 MB), digitar e clicar UMA vez em Salvar grava o texto?
import { expect, test } from '@playwright/test';
import { gerarPng } from '../../support/dados';
import { abrirNovoLtcat, preencherObrigatorios } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração conclusão 4', async ({ page }) => {
  test.setTimeout(180_000);
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: `E2E Conclusão exploração ${Date.now()}` });
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Conclusão' });
  const editor = aba.getByRole('textbox', { name: /^Editor de Texto Valioso/ });
  const contador = aba.getByText(/\d+\.\d{2} MB de 10 MB/);
  const salvar = page.getByRole('button', { name: 'Salvar', exact: true });
  await editor.click();
  await editor.pressSequentially('Antes');
  await editor.press('Enter');
  await contador.click();
  await aba.getByRole('button', { name: 'Exibir mais itens', exact: true }).click();
  const ch = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Carregar imagem do computador', exact: true }).click();
  await (await ch).setFiles({ name: 'g.png', mimeType: 'image/png', buffer: gerarPng(1300, 1300) });
  await expect(editor.getByRole('img')).toHaveCount(1);
  console.log('após upload:\n' + (await editor.ariaSnapshot()), '\ncontador', await contador.innerText());

  // parágrafo novo depois da imagem: Enter com a imagem selecionada
  await page.keyboard.press('Enter');
  await page.keyboard.type('Depois da imagem');
  console.log('após Enter + digitar:\n' + (await editor.ariaSnapshot()), '\ncontador', await contador.innerText(), 'cor', await contador.evaluate((e) => getComputedStyle(e).color));
  console.log('salvar habilitado:', await salvar.isEnabled());

  const t = Date.now();
  await salvar.click();
  const salvou = await expect(page.getByText('Registro salvo com sucesso')).toBeVisible({ timeout: 15000 }).then(() => true, () => false);
  console.log(`1 clique em Salvar -> salvou=${salvou} (${Date.now() - t} ms) url=${page.url().includes('idkey')}`);
  if (!salvou) {
    console.log('tela após o clique:\n' + (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => /Atenção|Informação|Erro|toast|alert|sucesso|campos/i.test(l)).join('\n'));
    await salvar.click();
    const s2 = await expect(page.getByText('Registro salvo com sucesso')).toBeVisible({ timeout: 20000 }).then(() => true, () => false);
    console.log('2º clique em Salvar -> salvou=', s2);
  }
  await page.reload();
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  await expect(editor).toBeVisible();
  await page.waitForTimeout(2000);
  console.log('após recarregar:\n' + (await editor.ariaSnapshot()));
});
