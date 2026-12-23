// Fora de tests/: não roda na suíte (achados: ícone Carregar expostos, erro dos obrigatórios, GHEs sem riscos)
// Exploração temporária da aba Referências do LTCAT no DEV (não é teste)
import { test } from '@playwright/test';
import { escolherOpcao } from '../../support/componentes/selecao';
import { abrirNovoLtcat, cabecalho } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração de Referências', async ({ page }) => {
  test.setTimeout(240_000);
  await abrirNovoLtcat({ page });
  const painel = page.getByRole('tabpanel', { name: 'Referências' });
  console.log('CHECKBOXES:', JSON.stringify(await painel.getByRole('checkbox').evaluateAll((cs) => cs.map((c) => `${c.getAttribute('aria-label') ?? ''}|${(c.closest('mat-checkbox')?.textContent ?? '').trim()}|disabled=${(c as HTMLInputElement).disabled}|checked=${(c as HTMLInputElement).checked}`))));
  console.log('TEXTBOXES:', JSON.stringify(await painel.getByRole('textbox').evaluateAll((cs) => cs.map((c) => `${c.getAttribute('aria-label') ?? c.id}=${(c as HTMLInputElement).value}`))));

  const icone = painel.getByText('autorenew', { exact: true });
  const estado = async (titulo: string) => {
    const info = await icone.evaluate((i) => {
      const host = i.closest('apls-icon')!;
      return { icon: i.getAttribute('class'), host: host.getAttribute('class'), hostAttrs: host.getAttributeNames().join(','), pe: getComputedStyle(i).pointerEvents, cursor: getComputedStyle(i).cursor, opacity: getComputedStyle(i).opacity, color: getComputedStyle(i).color };
    });
    console.log('ICONE', titulo, JSON.stringify(info));
  };
  const topo = cabecalho(page);
  await estado('sem nada');
  await escolherOpcao(page, topo.regiao, '71 - 71-CURITIBA');
  await estado('só H1');
  await topo.dataBase.fill('01/01/1950');
  await topo.dataBase.press('Tab');
  await estado('H1 + data base');

  await page.getByRole('textbox', { name: /^Total de expostos/ }).fill('99');
  await page.getByRole('tab', { name: 'Configurações', exact: true }).click();
  const conf = page.getByRole('tabpanel', { name: 'Configurações' });
  await page.waitForTimeout(1500);
  const snap = await conf.ariaSnapshot();
  console.log('CONFIG:\n' + snap.split('\n').filter((l) => /checkbox|radio/i.test(l)).slice(10, 30).join('\n'));
  const semRiscos = conf.getByRole('checkbox', { name: /sem riscos/ });
  console.log('SEM RISCOS existe:', await semRiscos.count(), 'checked:', await semRiscos.first().isChecked().catch(() => '-'));
  await conf.getByText(/GHEs sem riscos/).first().click();
  await page.waitForTimeout(1500);
  console.log('APOS CLIQUE checked:', await semRiscos.first().isChecked());
  const body = await page.locator('body').ariaSnapshot();
  console.log('POPUP:\n' + body.split('\n').filter((l) => /Atenção|Deseja|expostos|button "(Sim|Não)"|heading/i.test(l)).slice(0, 10).join('\n'));
});
