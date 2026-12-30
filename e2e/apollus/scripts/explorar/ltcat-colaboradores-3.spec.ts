// Fora de tests/: não roda na suíte. Exploração 3: no ritmo do teste (espera o campo limpar e já preenche) o "Salvar e adicionar outro" perde registro?
import { expect, test } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração colaboradores 3', async ({ page }) => {
  test.setTimeout(240_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Colaboradores', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Colaboradores' });
  const modal = page.getByRole('dialog');
  const nome = modal.getByRole('textbox', { name: 'Colaborador' });
  const cargo = modal.getByRole('textbox', { name: 'Cargo' });
  const outro = modal.getByRole('button', { name: 'Salvar e adicionar outro', exact: true });
  await aba.getByRole('button', { name: 'Adicionar', exact: true }).click();
  const perdidos: number[] = [];
  for (let n = 1; n <= 10; n++) {
    await expect(nome).toHaveValue('');
    await nome.fill(`E2E ${n}`);
    await cargo.fill(`Cargo ${n}`);
    await outro.click();
    const limpou = await expect(nome).toHaveValue('', { timeout: 4000 }).then(() => true, () => false);
    console.log(`#${n} limpou=${limpou}`);
    if (!limpou) {
      perdidos.push(n);
      await nome.fill('');
      await cargo.fill('');
    }
  }
  // ritmo de tecla: um usuário rápido digita logo depois do clique (sem esperar o campo limpar)
  for (let n = 11; n <= 16; n++) {
    await nome.fill(`E2E ${n}`);
    await cargo.fill(`Cargo ${n}`);
    await outro.click();
    await page.waitForTimeout(250);
    console.log(`#${n} (250 ms) campo="${await nome.inputValue()}"`);
    if (await nome.inputValue()) { perdidos.push(n); await nome.fill(''); await cargo.fill(''); }
  }
  await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
  const linhas = aba.getByRole('row').filter({ has: page.getByRole('cell') }).filter({ hasNotText: 'Sem registros' });
  await page.waitForTimeout(1000);
  console.log('perdidos:', perdidos.join(','), '| linhas no grid:', await linhas.count());
});
