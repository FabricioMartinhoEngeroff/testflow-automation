// Fora de tests/: não roda na suíte. Exploração 1 da aba Colaboradores: papéis, nomes, mensagens e "Salvar e adicionar outro" seguido
import { test } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração colaboradores 1', async ({ page }) => {
  test.setTimeout(180_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Colaboradores', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Colaboradores' });
  await page.waitForTimeout(1500);
  console.log('--- ABA ---\n' + (await aba.ariaSnapshot()));

  await page.evaluate(() => {
    (window as any).__t = [];
    new MutationObserver(() => {
      for (const el of Array.from(document.querySelectorAll('apls-toast'))) {
        const s = (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim();
        if (s && !(window as any).__t.includes(s)) (window as any).__t.push(s);
      }
    }).observe(document.body, { childList: true, subtree: true });
  });

  await aba.getByRole('button', { name: /Adicionar/ }).click();
  const modal = page.getByRole('dialog');
  await page.waitForTimeout(800);
  console.log('--- MODAL ---\n' + (await modal.ariaSnapshot()));

  // maxlength e o que acontece com 61, quebra de linha e espaços nas bordas
  const nome = modal.getByRole('textbox', { name: 'Colaborador' });
  const cargo = modal.getByRole('textbox', { name: 'Cargo' });
  console.log('maxlength', await nome.getAttribute('maxlength'), await cargo.getAttribute('maxlength'));

  await modal.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.waitForTimeout(1500);

  // três seguidos pelo "Salvar e adicionar outro", sem repetir clique
  for (const [i, n] of ['Zeca', 'Ana', 'Maria'].entries()) {
    await nome.fill(`E2E ${n}`);
    await cargo.fill(`Cargo ${i}`);
    await modal.getByRole('button', { name: 'Salvar e adicionar outro', exact: true }).click();
    await page.waitForTimeout(200);
    console.log(`depois de ${n}: nome="${await nome.inputValue()}"`);
  }
  await page.waitForTimeout(1500);
  await nome.fill('   Bordas   ');
  await cargo.fill('Cargo');
  await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.waitForTimeout(800);
  console.log('--- FECHAR COM DADOS ---\n' + (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => /Atenção|Sair|salv|dialog|Deseja/i.test(l)).join('\n'));
  await page.getByRole('button', { name: /Sair sem salvar/ }).click();
  await page.waitForTimeout(1000);
  console.log('--- GRID ---\n' + (await aba.ariaSnapshot()));

  // editar a linha do meio
  const linha = aba.getByRole('row').filter({ hasText: 'E2E Ana' });
  console.log('botões da linha:', await linha.getByRole('button').count(), (await linha.innerText()).replace(/\s+/g, ' '));
  await linha.getByRole('button').last().hover();
  await page.waitForTimeout(800);
  console.log('tooltip último:', await linha.getByRole('button').last().evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join('|')));
  await linha.getByRole('button').first().hover();
  await page.waitForTimeout(800);
  console.log('tooltip primeiro:', await linha.getByRole('button').first().evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join('|')));

  await linha.getByText('edit_outline', { exact: true }).click();
  await page.waitForTimeout(800);
  console.log('--- EDIÇÃO ---\n' + (await modal.ariaSnapshot()));
  console.log('salvar habilitado?', await modal.getByRole('button', { name: 'Salvar', exact: true }).isEnabled());
  await nome.fill('E2E Ana Editada');
  await modal.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.waitForTimeout(1500);

  await aba.getByRole('row').filter({ hasText: 'E2E Zeca' }).getByText('delete_outline', { exact: true }).click();
  await page.waitForTimeout(800);
  console.log('--- EXCLUIR ---\n' + (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => /Deseja|Excluir|Fechar|Atenção/i.test(l)).join('\n'));
  await page.getByRole('button', { name: 'Excluir' }).last().click();
  await page.waitForTimeout(1500);

  // cabeçalho clicável?
  await aba.getByRole('columnheader', { name: 'Colaborador' }).click();
  await page.waitForTimeout(500);
  console.log('--- GRID FINAL ---\n' + (await aba.ariaSnapshot()));
  console.log('TOASTS:\n' + (await page.evaluate(() => (window as any).__t.join('\n'))));
});
