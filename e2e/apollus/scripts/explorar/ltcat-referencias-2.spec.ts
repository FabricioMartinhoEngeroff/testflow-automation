// Fora de tests/: não roda na suíte (achados: sem aria-invalid; Carregar expostos = POST count_expostos)
// Exploração temporária (não é teste): aria-invalid da vigência e requisição do Carregar expostos
import { test } from '@playwright/test';
import { escolherOpcao } from '../../support/componentes/selecao';
import { abrirNovoLtcat, cabecalho, camposReferencias, digitarData } from '../../support/seguranca/programas-laudos/ltcat';

test('exploração 2', async ({ page }) => {
  test.setTimeout(180_000);
  await abrirNovoLtcat({ page });
  const c = camposReferencias(page);
  const invalidos = () => page.locator('[aria-invalid="true"]').evaluateAll((es) => es.map((e) => e.getAttribute('aria-label') ?? e.id));
  console.log('ARIA-INVALID início:', JSON.stringify(await invalidos()));
  await digitarData(c.vigenciaInicio, '31/02/2026');
  console.log('ARIA-INVALID após data inválida:', JSON.stringify(await invalidos()), '| attr início:', await c.vigenciaInicio.getAttribute('aria-invalid'));
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.waitForTimeout(1500);
  console.log('ARIA-INVALID após Salvar:', JSON.stringify(await invalidos()), '| attr início:', await c.vigenciaInicio.getAttribute('aria-invalid'), '| required:', await c.responsavelTecnico.getAttribute('aria-required'));

  const pedidos: string[] = [];
  page.on('request', (r) => { if (r.resourceType() === 'xhr' || r.resourceType() === 'fetch') pedidos.push(`${r.method()} ${r.url()}`); });
  const topo = cabecalho(page);
  await escolherOpcao(page, topo.regiao, '71 - 71-CURITIBA');
  await topo.dataBase.fill('01/01/1950');
  await topo.dataBase.press('Tab');
  await page.waitForTimeout(2000);
  pedidos.length = 0;
  await page.getByRole('tabpanel', { name: 'Referências' }).getByText('autorenew', { exact: true }).click();
  await page.waitForTimeout(3000);
  console.log('PEDIDOS do Carregar expostos:', JSON.stringify(pedidos));
});
