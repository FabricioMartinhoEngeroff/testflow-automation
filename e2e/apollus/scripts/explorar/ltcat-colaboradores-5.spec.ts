// Fora de tests/: não roda na suíte. Exploração 5: edição (abre sem repetir clique?), exclusão, mensagens, tooltips, cabeçalho e textos
import { expect, test } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração colaboradores 5', async ({ page, context }) => {
  test.setTimeout(240_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Colaboradores', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Colaboradores' });
  const modal = page.getByRole('dialog');
  const nome = modal.getByRole('textbox', { name: 'Colaborador' });
  const cargo = modal.getByRole('textbox', { name: 'Cargo' });
  const salvar = modal.getByRole('button', { name: 'Salvar', exact: true });
  const toasts: string[] = [];
  await page.exposeFunction('__toast', (s: string) => toasts.push(s));
  await page.evaluate(() => {
    const vistos = new Set<string>();
    new MutationObserver(() => {
      for (const el of Array.from(document.querySelectorAll('apls-toast'))) {
        const s = (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim();
        if (s && !vistos.has(s)) { vistos.add(s); (window as any).__toast(s); }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  const linha = (t: string) => aba.getByRole('row').filter({ hasText: t });
  const botao = (t: string, icone: string) => linha(t).getByRole('button').filter({ hasText: icone });

  for (const [n, c] of [['E2E Zeca', 'Cargo C'], ['E2E Ana', 'Cargo A'], ['E2E Maria', 'Cargo B']]) {
    await aba.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await nome.fill(n); await cargo.fill(c);
    await salvar.click();
    await expect(modal).toBeHidden();
    await expect(linha(n)).toBeVisible();
  }
  console.log('toasts incluir:', toasts.splice(0).join(' || '));

  for (const ic of ['info_outline', 'edit_outline', 'delete_outline']) {
    await botao('E2E Ana', ic).hover();
    await page.waitForTimeout(700);
    console.log(ic, 'descrição:', await botao('E2E Ana', ic).evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent?.replace(/\s+/g, ' ')).join('|')));
  }
  await page.mouse.move(0, 0);

  // abrir edição 4 vezes com um clique só
  for (let i = 0; i < 4; i++) {
    await botao('E2E Ana', 'edit_outline').click();
    const abriu = await expect(nome).toBeVisible({ timeout: 3000 }).then(() => true, () => false);
    console.log(`edição ${i}: abriu=${abriu}`);
    if (!abriu) continue;
    if (i === 0) {
      console.log('--- EDIÇÃO ---\n' + (await modal.ariaSnapshot()));
      console.log('valores', await nome.inputValue(), '/', await cargo.inputValue(), 'salvar habilitado', await salvar.isEnabled());
    }
    await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(modal).toBeHidden();
  }
  await botao('E2E Ana', 'edit_outline').click();
  await nome.fill('');
  await salvar.click();
  await page.waitForTimeout(1200);
  console.log('edição vazia -> modal aberta?', await modal.isVisible(), 'toasts:', toasts.splice(0).join(' || '));
  await nome.fill('E2E Ana Editada'); await cargo.fill('Cargo A2');
  await salvar.click();
  await expect(modal).toBeHidden();
  await page.waitForTimeout(800);
  console.log('toasts edição:', toasts.splice(0).join(' || '));

  await botao('E2E Ana Editada', 'delete_outline').click();
  await page.waitForTimeout(700);
  console.log('--- CONFIRMAÇÃO ---\n' + (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => /Deseja|Excluir|Fechar|Atenção|dialog/i.test(l)).join('\n'));
  await page.getByRole('button', { name: 'Excluir', exact: true }).last().click();
  await page.waitForTimeout(1000);
  console.log('toasts exclusão:', toasts.splice(0).join(' || '));

  for (const h of ['Colaborador', 'Cargo']) {
    const cab = aba.getByRole('columnheader', { name: h, exact: true });
    console.log(h, 'aria-sort=', await cab.getAttribute('aria-sort'));
    await cab.click(); await cab.click();
  }
  console.log('ordem após cliques nos cabeçalhos:', (await aba.getByRole('row').filter({ has: page.getByRole('cell') }).allInnerTexts()).map((x) => x.split('\t')[0].trim()).join(' | '));

  // textos: 61, colar longo, colar com quebra, bordas
  await aba.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await nome.pressSequentially('N'.repeat(61));
  console.log('digitado 61 ->', (await nome.inputValue()).length);
  await page.evaluate((t) => navigator.clipboard.writeText(t), 'C'.repeat(80));
  await cargo.focus(); await page.keyboard.press('Control+V');
  console.log('colado 80 ->', (await cargo.inputValue()).length);
  await nome.fill(''); await nome.focus();
  await page.evaluate((t) => navigator.clipboard.writeText(t), 'Linha Um\nLinha Dois');
  await page.keyboard.press('Control+V');
  console.log('colado com quebra ->', JSON.stringify(await nome.inputValue()));
  await cargo.fill('   Cargo Bordas   ');
  await salvar.click();
  await expect(modal).toBeHidden();
  const ult = aba.getByRole('row').filter({ hasText: 'Cargo Bordas' });
  console.log('grid célula cargo:', JSON.stringify(await ult.getByRole('cell').nth(1).textContent()));
  await botao('Cargo Bordas', 'edit_outline').click();
  console.log('reaberto cargo:', JSON.stringify(await cargo.inputValue()));
});
