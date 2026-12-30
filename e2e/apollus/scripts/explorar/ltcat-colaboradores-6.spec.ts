// Fora de tests/: não roda na suíte. Exploração 6: que mensagem aparece (se alguma) no clique ignorado do "Salvar e adicionar outro"
import { expect, test } from '@playwright/test';
import { abrirNovoLtcat } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração colaboradores 6', async ({ page }) => {
  test.setTimeout(180_000);
  await abrirNovoLtcat({ page });
  await page.getByRole('tab', { name: 'Colaboradores', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Colaboradores' });
  const eventos: string[] = [];
  const t0 = Date.now();
  await page.exposeFunction('__ev', (s: string) => eventos.push(`${String(Date.now() - t0).padStart(6)} ms  ${s}`));
  await page.evaluate(() => {
    // registra cada toast novo que entra no DOM (sem deduplicar por texto)
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of Array.from(m.addedNodes)) {
        const el = n as HTMLElement;
        const t = el.querySelector?.('apls-toast') ?? (el.tagName === 'APLS-TOAST' ? el : null);
        if (t) setTimeout(() => (window as any).__ev('TOAST: ' + (t as HTMLElement).innerText.replace(/\s+/g, ' ').trim()), 50);
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  const modal = page.getByRole('dialog');
  const nome = modal.getByRole('textbox', { name: 'Colaborador' });
  const cargo = modal.getByRole('textbox', { name: 'Cargo' });
  const outro = modal.getByRole('button', { name: 'Salvar e adicionar outro', exact: true });
  await aba.getByRole('button', { name: 'Adicionar', exact: true }).click();
  for (let n = 1; n <= 4; n++) {
    await expect(nome).toHaveValue('');
    await nome.fill(`E2E ${n}`);
    await cargo.fill(`Cargo ${n}`);
    eventos.push(`${String(Date.now() - t0).padStart(6)} ms  CLIQUE #${n} com nome="${await nome.inputValue()}" cargo="${await cargo.inputValue()}"`);
    await outro.click();
    const limpou = await expect(nome).toHaveValue('', { timeout: 3000 }).then(() => true, () => false);
    eventos.push(`${String(Date.now() - t0).padStart(6)} ms  #${n} ${limpou ? 'SALVOU (campos limparam)' : `NÃO salvou, campo ainda="${await nome.inputValue()}"`}`);
    if (!limpou) { await nome.fill(''); await cargo.fill(''); await page.waitForTimeout(4000); }
  }
  await page.waitForTimeout(1500);
  console.log(eventos.join('\n'));
});
