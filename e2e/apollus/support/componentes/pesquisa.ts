import { expect, type Locator, type Page } from '@playwright/test';

export function campo(page: Page, rotulo: 'Região' | 'Unidade' | 'Setor') {
  return page.getByRole('combobox', { name: new RegExp(`^${rotulo}`) });
}

export function linhas(page: Page) {
  return page.getByRole('row').filter({ has: page.getByRole('cell') });
}

/** A pesquisa guarda o último filtro do usuário */
export async function limparFiltros(page: Page) {
  // O Limpar só aparece quando há filtro preenchido
  const limpar = page.getByRole('button', { description: 'Limpar', exact: true });
  if (await limpar.isVisible()) await limpar.click();

  await expect(campo(page, 'Região')).toHaveValue('');
}

export async function escolherOpcoes(page: Page, combo: Locator, opcoes: string[]) {
  await combo.click();
  for (const opcao of opcoes) {
    await page.getByRole('option', { name: opcao }).click();
  }
  await page.getByRole('button', { description: 'Confirmar', exact: true }).click();
}

export async function pesquisar(page: Page) {
  await page.getByRole('button', { description: 'Pesquisar', exact: true }).click();
}

export async function abrirMenuDaLinha(linha: Locator) {
  // O botão ⋮ é o último da linha
  await linha.getByRole('button').last().click();
}
