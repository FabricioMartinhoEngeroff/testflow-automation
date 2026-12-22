import { expect, test, type Page } from '@playwright/test';
import { gerarCpf, sufixoUnico } from '../../../support/dados';

test.describe('Cadastro - Pessoa', () => {
  test('cadastra uma pessoa ativa', async ({ page }) => {
    const sufixo = sufixoUnico();
    const nome = `E2E Pessoa ${sufixo}`;

    await page.goto('cadastro/pessoa');
    await cadastrarPessoa(page, nome, sufixo);

    await test.step('Aparece na listagem', async () => {
      await buscarPorNome(page, nome);
      await expect(page.getByRole('row', { name: new RegExp(nome, 'i') })).toBeVisible();
    });
  });

  test('procura uma pessoa pelo nome e cadastra quando não encontra', async ({ page }) => {
    const sufixo = sufixoUnico();
    // O sufixo garante que a pessoa ainda não existe na base compartilhada, então o caminho "não encontrou" é sempre exercitado
    const nome = `E2E João da Silva ${sufixo}`;

    await page.goto('cadastro/pessoa');

    await test.step('Procura e não encontra', async () => {
      await buscarPorNome(page, nome);
      await expect(page.getByRole('cell', { name: 'Sem registros para listar.', exact: true })).toBeVisible();
    });

    await cadastrarPessoa(page, nome, sufixo);

    await test.step('Procura de novo e encontra', async () => {
      await buscarPorNome(page, nome);
      await expect(page.getByRole('row', { name: new RegExp(nome, 'i') })).toBeVisible();
    });
  });
});

/** Na listagem de pessoas: limpa os filtros e filtra pelo nome */
async function buscarPorNome(page: Page, nome: string) {
  await expect(page).toHaveURL(/cadastro\/pessoa\/?$/);

  // A listagem guarda o último filtro do usuário (região, unidade, GHE...), que pode esconder o registro: limpa tudo antes.
  // O botão só tem ícone; o nome vem do tooltip "Limpar", exposto como descrição acessível
  await page.getByRole('button', { description: 'Limpar', exact: true }).click();
  await expect(page.getByRole('combobox', { name: /^Região/ })).toHaveValue('');

  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill(nome);
  await page.keyboard.press('Enter');
}

/** A partir da listagem de pessoas: abre um cadastro novo, preenche o mínimo obrigatório e salva */
async function cadastrarPessoa(page: Page, nome: string, sufixo: string) {
  await page.getByRole('button', { name: 'Novo', exact: true }).click();
  await expect(page).toHaveURL(/cadastro\/pessoa\/cadastro/);

  await test.step('Dados pessoais', async () => {
    // Status já vem como "Ativo" em um cadastro novo.
    // O formulário é recriado logo após carregar e descarta o que foi digitado antes: repete até o valor permanecer
    const campoNome = page.getByRole('textbox', { name: 'Nome', exact: true });
    await expect(async () => {
      await campoNome.fill(nome);
      await page.waitForTimeout(500);
      await expect(campoNome).toHaveValue(nome, { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Documentos' }).click();
    await page.getByRole('textbox', { name: 'CPF', exact: true }).fill(gerarCpf());
    await page.getByRole('textbox', { name: 'RG', exact: true }).fill(sufixo);
  });

  await test.step('Dados empresa', async () => {
    await page.getByRole('tab', { name: 'Dados Empresa' }).click();

    await page.getByRole('textbox', { name: 'Matrícula', exact: true }).fill(`E2E${sufixo}`);
    await page.getByRole('textbox', { name: 'Admissão', exact: true }).fill('01/01/2024');

    // H1 (nesta empresa "Região"): escolhe a primeira disponível
    await page.getByRole('combobox', { name: /^Região/ }).click();
    await page.getByRole('option').first().click();
  });

  await test.step('Salvar', async () => {
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    // Sem e-mail, o sistema pede confirmação antes de salvar
    await page.getByRole('button', { name: 'Sim', exact: true }).click();

    await expect(page.getByText('Registro salvo com sucesso.')).toBeVisible();
  });
}
