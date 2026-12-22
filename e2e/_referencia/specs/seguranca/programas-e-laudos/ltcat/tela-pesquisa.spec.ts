import { expect, test, type Locator, type Page } from '@playwright/test';

// Massa base fixa da base E2E
const MASSA = {
  regiao: '71 - 71-CURITIBA',
  outraRegiao: '70 - 70-ARGENTINA',
  unidade: '711005 - ADM CURITIBA',
  setor: '<setor da 711005 que tem LTCAT>',
  vigenciaEntreAnos: { inicio: '01/12/2024', fim: '31/01/2025' },
};

const MSG_CAMPOS_OBRIGATORIOS = 'Existem um ou mais campos obrigatórios que não foram preenchidos.';
const ANO_SEM_LTCAT = new Date().getFullYear() + 10;

test.describe('Segurança - LTCAT - Pesquisa', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('seguranca/programas-laudos/ltcat');
    await limparFiltros(page);
  });

  test('TST018, 246, 297, 325 - Filtro sem resultado mostra "Sem registros para listar."', async ({ page }) => {
    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
    await escolherAno(page, ANO_SEM_LTCAT);
    await pesquisar(page);

    await expect(page.getByRole('cell', { name: 'Sem registros para listar.', exact: true })).toBeVisible();
  });

  test('TST030 - Novo abre o cadastro vazio', async ({ page }) => {
    await page.getByRole('button', { name: 'Novo', exact: true }).click();

    await expect(page).toHaveURL(/ltcat\/cadastro/);
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test.fixme('TST039, 437, 438, 439, 442 - Excluir: confirmar remove o LTCAT e mostra sucesso', async () => {
    // Depende de criar o próprio LTCAT: entra junto com o cadastro.spec.ts
  });

  test('TST040, 432, 433, 436 - Excluir: Fechar no modal mantém o LTCAT', async ({ page }) => {
    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
    await pesquisar(page);
    const linha = linhas(page).first();
    const textoDaLinha = await linha.innerText();

    await abrirMenuDaLinha(linha);
    await page.getByRole('menuitem', { name: 'Excluir', exact: true }).click();

    const modal = page.getByRole('dialog').filter({ hasText: 'Deseja realmente excluir este item?' });
    await modal.getByRole('button', { name: 'Fechar', exact: true }).click();

    await expect(modal).toBeHidden();
    await expect(linhas(page).filter({ hasText: textoDaLinha })).toBeVisible();
  });

  test('TST088, 293 - Pesquisar sem Região avisa que o campo é obrigatório', async ({ page }) => {
    await pesquisar(page);

    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
  });

  test('TST099, 100, 102, 126, 128, 129, 146, 160, 176, 178, 197 - Cascata Região → Unidade → Setor', async ({ page }) => {
    const regiao = campo(page, 'Região');
    const unidade = campo(page, 'Unidade');
    const setor = campo(page, 'Setor');

    await test.step('Sem Região, Unidade e Setor ficam bloqueados', async () => {
      await expect(unidade).toBeDisabled();
      await expect(setor).toBeDisabled();
    });

    await test.step('Uma Região habilita a Unidade e uma Unidade habilita o Setor', async () => {
      await escolherOpcoes(page, regiao, [MASSA.regiao]);
      await expect(unidade).toBeEnabled();
      await escolherOpcoes(page, unidade, [MASSA.unidade]);
      await expect(setor).toBeEnabled();
    });

    await test.step('Trocar a Região limpa Unidade e Setor', async () => {
      await trocarOpcao(page, regiao, MASSA.regiao, MASSA.outraRegiao);
      await expect(unidade).toHaveValue('');
      await expect(setor).toHaveValue('');
      await expect(setor).toBeDisabled();
    });

    await test.step('Duas Regiões bloqueiam a Unidade', async () => {
      await escolherOpcoes(page, regiao, [MASSA.regiao]);
      await expect(unidade).toHaveValue('');
      await expect(unidade).toBeDisabled();
    });
  });

  test('TST172, 217, 220, 299, 300 - Região + Unidade e depois + Setor trazem só os LTCATs da hierarquia', async ({ page }) => {
    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
    await escolherOpcoes(page, campo(page, 'Unidade'), [MASSA.unidade]);

    await test.step('Região + Unidade', async () => {
      await pesquisar(page);
      await expect(linhas(page).first()).toBeVisible();
      await expect(linhas(page).filter({ hasNotText: MASSA.unidade })).toHaveCount(0);
    });

    await test.step('Região + Unidade + Setor', async () => {
      await escolherOpcoes(page, campo(page, 'Setor'), [MASSA.setor]);
      await pesquisar(page);
      await expect(linhas(page).first()).toBeVisible();
      await expect(linhas(page).filter({ hasNotText: MASSA.setor })).toHaveCount(0);
    });
  });

  test('TST174, 218, 296, 298, 324 - Pesquisa só pela Região e mostra apenas os LTCATs dela', async ({ page }) => {
    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
    await pesquisar(page);

    await expect(linhas(page).first()).toBeVisible();
    await expect(linhas(page).filter({ hasNotText: MASSA.regiao })).toHaveCount(0);
  });

  test('TST240, 242, 243, 249 - Ano encontra o LTCAT cuja vigência atravessa o ano', async ({ page }) => {
    const { inicio, fim } = MASSA.vigenciaEntreAnos;
    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);

    for (const data of [inicio, fim]) {
      await test.step(`Ano ${anoDe(data)}`, async () => {
        await escolherAno(page, anoDe(data));
        await pesquisar(page);
        await expect(linhas(page).filter({ hasText: inicio }).filter({ hasText: fim })).toBeVisible();
      });
    }
  });

  test('TST274, 275, 285, 286, 287, 288, 289 - Limpar volta todos os filtros ao estado inicial', async ({ page }) => {
    const limpar = page.getByRole('button', { description: 'Limpar', exact: true });
    await expect(limpar).toBeHidden();

    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
    await expect(limpar).toBeVisible();
    await escolherOpcoes(page, campo(page, 'Unidade'), [MASSA.unidade]);
    await escolherOpcoes(page, campo(page, 'Setor'), [MASSA.setor]);
    await escolherAno(page, anoDe(MASSA.vigenciaEntreAnos.inicio));

    await limpar.click();

    await expect(campo(page, 'Região')).toHaveValue('');
    await expect(campo(page, 'Unidade')).toBeDisabled();
    await expect(campo(page, 'Setor')).toBeDisabled();
    await expect(page.getByRole('combobox', { name: 'Ano', exact: true })).not.toHaveText(/\d{4}/);
    await expect(limpar).toBeHidden();
  });

  test('TST306, 307, 467 - Enter pesquisa com a Região preenchida e cobra o obrigatório sem ela', async ({ page }) => {
    const regiao = campo(page, 'Região');

    await regiao.press('Enter');
    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();

    await escolherOpcoes(page, regiao, [MASSA.regiao]);
    await regiao.press('Enter');
    await expect(linhas(page).first()).toBeVisible();
  });

  test('TST317, 319, 320 - Recolher e expandir os filtros preserva os valores', async ({ page }) => {
    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
    await escolherOpcoes(page, campo(page, 'Unidade'), [MASSA.unidade]);

    await page.getByRole('button', { description: 'Recolher filtros avançados', exact: true }).click();
    await expect(campo(page, 'Unidade')).toBeHidden();

    await page.getByRole('button', { description: 'Expandir filtros avançados', exact: true }).click();
    await expect(campo(page, 'Unidade')).toHaveValue(MASSA.unidade);
  });

  test.fixme('TST413, 414, 415 - Gerar LTCAT baixa o PDF e o DOCX', async () => {
    // Falta mapear o fluxo do download (painel Relatórios)
  });

  test('TST426, 427 - Visualizar e duplo clique abrem o cadastro do LTCAT', async ({ page }) => {
    await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
    await pesquisar(page);

    await test.step('Duplo clique', async () => {
      await linhas(page).first().dblclick();
      await expect(page).toHaveURL(/ltcat\/cadastro.*idkey=\d+/);
      await page.goBack();
    });

    await test.step('Visualizar no menu da linha', async () => {
      await abrirMenuDaLinha(linhas(page).first());
      await page.getByRole('menuitem', { name: 'Visualizar', exact: true }).click();
      await expect(page).toHaveURL(/ltcat\/cadastro.*idkey=\d+/);
    });
  });
});

function campo(page: Page, rotulo: 'Região' | 'Unidade' | 'Setor') {
  return page.getByRole('combobox', { name: new RegExp(`^${rotulo}`) });
}

function linhas(page: Page) {
  return page.getByRole('row').filter({ has: page.getByRole('cell') });
}

function anoDe(data: string) {
  return Number(data.slice(-4));
}

async function limparFiltros(page: Page) {
  await expect(page.getByRole('heading', { name: 'Lista de LTCATs', exact: true })).toBeVisible();

  // O Limpar só aparece quando há filtro preenchido
  const limpar = page.getByRole('button', { description: 'Limpar', exact: true });
  if (await limpar.isVisible()) await limpar.click();

  await expect(campo(page, 'Região')).toHaveValue('');
}

async function escolherOpcoes(page: Page, combo: Locator, opcoes: string[]) {
  await combo.click();
  for (const opcao of opcoes) {
    await page.getByRole('option', { name: opcao }).click();
  }
  await page.getByRole('button', { description: 'Confirmar', exact: true }).click();
}

async function trocarOpcao(page: Page, combo: Locator, de: string, para: string) {
  await combo.click();
  await page.getByRole('option', { name: de }).click();
  await page.getByRole('option', { name: para }).click();
  await page.getByRole('button', { description: 'Confirmar', exact: true }).click();
}

async function escolherAno(page: Page, ano: number) {
  await page.getByRole('combobox', { name: 'Ano', exact: true }).click();
  await page.getByRole('option', { name: String(ano), exact: true }).click();
}

async function pesquisar(page: Page) {
  await page.getByRole('button', { description: 'Pesquisar', exact: true }).click();
}

async function abrirMenuDaLinha(linha: Locator) {
  // O botão ⋮ é o último da linha
  await linha.getByRole('button').last().click();
}