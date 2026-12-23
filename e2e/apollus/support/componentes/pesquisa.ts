import { expect, type Locator, type Page } from '@playwright/test';

export function campo(page: Page, rotulo: 'Região' | 'Unidade' | 'Setor') {
  return page.getByRole('combobox', { name: new RegExp(`^${rotulo}`) });
}

/** O rótulo do Ano não fica ligado ao select: depois de aberto o nome acessível some ou vira só o ano */
export function campoAno(page: Page) {
  return page.getByRole('combobox', { name: /^(Ano)?\s*(\d{4})?$/ });
}

/** Os botões da pesquisa são só ícone: o nome está no tooltip (descrição acessível) */
export function botao(page: Page, tooltip: string) {
  return page.getByRole('button', { description: tooltip, exact: true });
}

export function linhas(page: Page) {
  return page.getByRole('row').filter({ has: page.getByRole('cell') });
}

/** A pesquisa guarda o último filtro do usuário e se os filtros ficaram recolhidos */
export async function limparFiltros(page: Page) {
  const expandir = botao(page, 'Expandir filtros avançados');
  // Na troca recolher/expandir o botão fica duplicado por um instante (animação)
  await expect(expandir.or(botao(page, 'Recolher filtros avançados'))).toHaveCount(1);
  if (await expandir.isVisible()) await expandir.click();

  // O Limpar só aparece com filtro preenchido e, na animação de entrada, fica duplicado por um instante
  const limpar = botao(page, 'Limpar');
  await expect(async () => {
    if ((await limpar.count()) === 1) await limpar.click();
    await expect(campo(page, 'Região')).toHaveValue('', { timeout: 2_000 });
  }).toPass();
}

export async function escolherOpcoes(page: Page, combo: Locator, opcoes: string[]) {
  await combo.click();
  for (const opcao of opcoes) {
    await page.getByRole('option', { name: opcao }).click();
  }
  await botao(page, 'Confirmar').click();
}

export async function pesquisar(page: Page) {
  await botao(page, 'Pesquisar').click();
}

export async function abrirMenuDaLinha(linha: Locator) {
  // O botão ⋮ é o último da linha
  await linha.getByRole('button').last().click();
}
