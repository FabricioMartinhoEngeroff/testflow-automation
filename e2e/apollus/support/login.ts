import { Page } from '@playwright/test';

export function credenciais() {
  const usuario = process.env.E2E_USUARIO;
  const senha = process.env.E2E_SENHA;

  if (!usuario || !senha) {
    throw new Error('Defina E2E_USUARIO e E2E_SENHA no arquivo apollus/.env (modelo em apollus/.env.example) ou nas variáveis de ambiente.');
  }

  return { usuario, senha };
}

/** Preenche e envia a tela de login do Apollus como um usuário faria. */
export async function fazerLogin(page: Page, usuario: string, senha: string) {
  await page.goto('login');
  await page.getByRole('textbox', { name: 'Usuário', exact: true }).fill(usuario);
  await page.getByRole('textbox', { name: 'Senha', exact: true }).fill(senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}
