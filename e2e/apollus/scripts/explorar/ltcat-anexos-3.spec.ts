// Fora de tests/: não roda na suíte. Exploração 3 da aba Anexos: mensagens de arquivo recusado, limites, obrigatórios, revisor
import { test, type Page } from '@playwright/test';
import { abrirNovoLtcat, preencherObrigatorios } from '../../support/seguranca/programas-laudos/ltcat';

const AREA = 'Arraste e solte o arquivo aqui ou clique para pesquisar';
const arq = (name: string, mimeType: string, tamanho = 200) => ({ name, mimeType, buffer: Buffer.alloc(tamanho, 65) });
const textos = async (page: Page) => (await page.locator('body').ariaSnapshot()).split('\n').filter((l) => !/tab |tabpanel|row|cell|columnheader|rowgroup|table|navigation|link|menu|img|banner|listitem|list:/.test(l)).slice(-25).join('\n');

test('exploração anexos 3', async ({ page }) => {
  test.setTimeout(400_000);
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: 'E2E exploracao anexos' });
  await page.getByRole('tab', { name: 'Anexos', exact: true }).click();
  const aba = page.getByRole('tabpanel', { name: 'Anexos' });
  const modal = page.getByRole('dialog');
  await aba.getByRole('button', { name: /Adicionar anexo$/ }).click();

  console.log('== SALVAR VAZIO');
  await modal.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.waitForTimeout(800);
  console.log(await textos(page));
  console.log('aria-invalid desc:', await modal.getByRole('textbox', { name: 'Descrição/título' }).getAttribute('aria-invalid'));
  await page.waitForTimeout(4000);

  for (const f of [arq('virus.exe', 'application/x-msdownload'), arq('pacote.zip', 'application/zip'), arq('planilha.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'), arq('grande.pdf', 'application/pdf', 5_000_001), arq('limite.pdf', 'application/pdf', 5_000_000), arq('relatorio.v2.pdf', 'application/pdf'), arq('doc.doc', 'application/msword'), arq('docx.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), arq('img.png', 'image/png'), arq('img.jpg', 'image/jpeg'), arq('img.jpeg', 'image/jpeg')]) {
    console.log('== ARQUIVO', f.name, f.buffer.length);
    const area = modal.getByText(AREA);
    if (!(await area.isVisible())) { console.log('área não visível, pulando'); continue; }
    const ch = page.waitForEvent('filechooser');
    await area.click();
    await (await ch).setFiles(f);
    await page.waitForTimeout(3500);
    console.log(await textos(page));
    // remover arquivo se entrou
    const clear = modal.getByText('clear', { exact: true });
    if (await clear.count()) {
      await clear.click();
      await page.waitForTimeout(800);
      console.log('-- após clear:', await textos(page));
      const ex = page.getByRole('button', { name: 'Excluir', exact: true });
      if (await ex.count()) { await ex.last().click(); await page.waitForTimeout(800); }
    }
    await page.waitForTimeout(3000);
  }

  console.log('== DESCRIÇÃO');
  const desc = modal.getByRole('textbox', { name: 'Descrição/título' });
  await desc.fill('x'.repeat(501));
  console.log('len 501 fill ->', (await desc.inputValue()).length, 'maxlength', await desc.getAttribute('maxlength'), 'tag', await desc.evaluate((e) => e.tagName));
  await desc.fill('');
  await desc.pressSequentially('linha1');
  await desc.press('Enter');
  await desc.pressSequentially('linha2');
  console.log('quebra ->', JSON.stringify(await desc.inputValue()));
  console.log(await textos(page));
});
