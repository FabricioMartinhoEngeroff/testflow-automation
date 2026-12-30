// Fora de tests/: não roda na suíte. Exploração 2: o 2º "Salvar e adicionar outro" seguido não salva? Mede por intervalo entre os cliques
import { test } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração colaboradores 2', async ({ page }) => {
  test.setTimeout(240_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Colaboradores', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Colaboradores' });
  await page.evaluate(() => {
    (window as any).__t = [];
    new MutationObserver(() => {
      for (const el of Array.from(document.querySelectorAll('apls-toast'))) {
        const s = `${Date.now()} ${(el as HTMLElement).innerText.replace(/\s+/g, ' ').trim()}`;
        if (!(window as any).__t.some((x: string) => x.slice(14) === s.slice(14))) (window as any).__t.push(s);
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  const modal = page.getByRole('dialog');
  const nome = modal.getByRole('textbox', { name: 'Colaborador' });
  const cargo = modal.getByRole('textbox', { name: 'Cargo' });
  const outro = modal.getByRole('button', { name: 'Salvar e adicionar outro', exact: true });
  const linhas = aba.getByRole('row').filter({ has: page.getByRole('cell') }).filter({ hasNotText: 'Sem registros' });

  await aba.getByRole('button', { name: 'Adicionar', exact: true }).click();
  let n = 0;
  for (const espera of [0, 300, 1000, 2000, 4000, 6000, 0, 6000]) {
    n++;
    await nome.fill(`E2E ${n}`);
    await cargo.fill(`Cargo ${n}`);
    const t0 = Date.now();
    console.log(`#${n} habilitado=${await outro.isEnabled()} clicando ${t0}`);
    await outro.click();
    await page.waitForTimeout(1500);
    console.log(`#${n} após 1,5s campo="${await nome.inputValue()}"`);
    if (await nome.inputValue()) {
      // ficou no campo: limpa para o próximo
      await nome.fill('');
      await cargo.fill('');
    }
    await page.waitForTimeout(espera);
    console.log(`   próxima espera ${espera} ms`);
  }
  await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.waitForTimeout(1000);
  console.log('GRID:', (await linhas.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '));
  console.log('TOASTS:\n' + (await page.evaluate(() => (window as any).__t.join('\n'))));
});
