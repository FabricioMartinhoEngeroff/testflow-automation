import { expect, test as setup } from '@playwright/test';
import { credenciais, fazerLogin } from '../support/login';

setup('login com usuário de teste', async ({ page }) => {
  const { usuario, senha } = credenciais();

  await fazerLogin(page, usuario, senha);

  // Se ficar parado em /login: senha errada, usuário bloqueado ou modal de troca obrigatória de senha
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });

  // Salva cookies + localStorage para os testes do app reaproveitarem
  await page.context().storageState({ path: setup.info().project.metadata.arquivoSessao });
});
