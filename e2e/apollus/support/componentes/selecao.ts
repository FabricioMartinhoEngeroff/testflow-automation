import type { Locator, Page } from '@playwright/test';

/** Campo de seleção única com pesquisa (autocomplete do Ivy) */
export async function escolherOpcao(page: Page, combo: Locator, opcao: string | RegExp) {
  await combo.click();
  await page.getByRole('option', { name: opcao }).click();
}

/** Para quando qualquer opção serve: o que importa é o formulário ficar válido */
export async function escolherPrimeiraOpcao(page: Page, combo: Locator) {
  await combo.click();
  await page.getByRole('option').first().click();
}

/** Troca a opção de um campo já preenchido. fill('') não serve: o campo esvazia, mas o formulário guarda o valor antigo */
export async function substituirOpcao(page: Page, combo: Locator, opcao: string | RegExp) {
  await combo.click();
  // Ctrl+A não serve: o clique abre o painel e desfaz a seleção
  await combo.selectText();
  await combo.press('Backspace');
  await page.getByRole('option', { name: opcao }).click();
}