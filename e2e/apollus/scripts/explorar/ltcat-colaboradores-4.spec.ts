// Fora de tests/: não roda na suíte. Exploração 4: quanto dura a janela em que o "Salvar e adicionar outro" ignora o clique depois de um salvamento
import { expect, test } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração colaboradores 4', async ({ page }) => {
  test.setTimeout(300_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Colaboradores', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Colaboradores' });
  const modal = page.getByRole('dialog');
  const nome = modal.getByRole('textbox', { name: 'Colaborador' });
  const cargo = modal.getByRole('textbox', { name: 'Cargo' });
  const outro = modal.getByRole('button', { name: 'Salvar e adicionar outro', exact: true });
  const salvar = modal.getByRole('button', { name: 'Salvar', exact: true });
  await aba.getByRole('button', { name: 'Adicionar', exact: true }).click();
  let n = 0;
  const salvarAgora = async () => {
    n++;
    await nome.fill(`E2E ${n}`);
    await cargo.fill(`Cargo ${n}`);
    await outro.click();
    return expect(nome).toHaveValue('', { timeout: 3000 }).then(() => true, () => false);
  };
  for (const espera of [100, 400, 700, 1000, 1300, 1600, 2000, 3000]) {
    // garante um salvamento bom antes de medir
    let ok = await salvarAgora();
    while (!ok) { await nome.fill(''); await page.waitForTimeout(3000); ok = await salvarAgora(); }
    await page.waitForTimeout(espera);
    const t = Date.now();
    const segundo = await salvarAgora();
    let terceiro: boolean | string = '-';
    if (!segundo) terceiro = await (async () => { await outro.click(); return expect(nome).toHaveValue('', { timeout: 3000 }).then(() => true, () => false); })();
    console.log(`espera ${espera} ms depois de salvar -> próximo salvou=${segundo}; clique repetido no mesmo formulário salvou=${terceiro}`);
    if (!segundo && !terceiro) { await nome.fill(''); await cargo.fill(''); await page.waitForTimeout(3000); }
  }
  // o "Salvar" simples logo depois de um "Salvar e adicionar outro"
  await page.waitForTimeout(3000);
  await salvarAgora();
  await nome.fill('E2E via Salvar');
  await cargo.fill('Cargo X');
  await salvar.click();
  const fechou = await expect(modal).toBeHidden({ timeout: 3000 }).then(() => true, () => false);
  console.log('Salvar logo após um salvar e adicionar outro fechou a modal =', fechou);
  if (!fechou) { await salvar.click(); console.log('2º clique no Salvar fechou =', await expect(modal).toBeHidden({ timeout: 3000 }).then(() => true, () => false)); }
  const linhas = aba.getByRole('row').filter({ has: page.getByRole('cell') }).filter({ hasNotText: 'Sem registros' });
  console.log('linhas:', (await linhas.allInnerTexts()).map((x) => x.split(/\s+/).slice(0, 2).join(' ')).join(' | '));
});
