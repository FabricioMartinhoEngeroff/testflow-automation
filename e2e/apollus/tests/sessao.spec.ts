import { expect, test } from '@playwright/test';

// Roda no projeto "sessao", logo após o login (auth.setup.ts) e antes dos demais testes (projeto "logado").
// Modelo para os próximos testes: o storageState já injeta a sessão do auth.setup.ts
test('reaproveita a sessão e abre o app sem pedir login', async ({ page }) => {
  await page.goto('');

  await expect(page).not.toHaveURL(/\/login/);
});
