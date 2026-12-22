import { expect, type Page } from '@playwright/test';

/** Popup "Atenção" do Ivy. Abre fora da modal e sem role dialog; por isso é achado pelo texto */
export async function responderConfirmacao(page: Page, pergunta: string, resposta: string) {
  const texto = page.getByText(pergunta);
  await expect(texto).toBeVisible();
  // O popup é o último a abrir: a modal de trás pode ter um botão com o mesmo nome
  await page.getByRole('button', { name: resposta }).last().click();
  await expect(texto).toBeHidden();
}
