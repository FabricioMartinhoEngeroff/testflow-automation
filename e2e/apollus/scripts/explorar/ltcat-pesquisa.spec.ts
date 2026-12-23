// Fora de tests/: não roda na suíte. Para usar: copie para tests/modulos/ e rode com -g exploração
// Exploração temporária da pesquisa do LTCAT no DEV (não é teste)
// Rodadas anteriores: opções de Região/Unidade/Setor/Ano, linhas da região 71, toasts, menu da linha, ordenação,
// paginador e menu lateral (sem papel acessível). Esta rodada: busca por código na lista e tooltip
import { test } from '@playwright/test';
import { botao, campo, limparFiltros } from '../../support/componentes/pesquisa';

test('exploração da pesquisa', async ({ page }) => {
  test.setTimeout(200_000);
  await page.goto('seguranca/programas-laudos/ltcat');
  await limparFiltros(page);
  const regiao = campo(page, 'Região');
  const opcoes = async (rotulo: string) => {
    await page.waitForTimeout(1500);
    console.log(rotulo, JSON.stringify(await page.getByRole('option').allInnerTexts()), '| valor:', await regiao.inputValue());
  };

  await regiao.click();
  await regiao.pressSequentially('71');
  await opcoes('"71" direto:');
  await regiao.fill('');
  await opcoes('depois do fill(""):');
  await regiao.pressSequentially('curit');
  await opcoes('"curit" após fill:');
  await regiao.fill('');
  await regiao.pressSequentially('71 ');
  await opcoes('"71 " (com espaço):');
  await regiao.fill('');
  await regiao.pressSequentially('72');
  await opcoes('"72":');
  await page.keyboard.press('Escape');

  await botao(page, 'Pesquisar').hover();
  await page.waitForTimeout(1500);
  const snap = await page.locator('body').ariaSnapshot();
  console.log('TOOLTIP:', snap.split('\n').filter((l) => /tooltip|Pesquisar/i.test(l)).join(' || '));
});
