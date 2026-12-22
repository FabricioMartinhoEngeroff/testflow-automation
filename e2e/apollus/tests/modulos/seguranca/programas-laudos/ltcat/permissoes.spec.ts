import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { fazerLogin } from '../../../../../support/login';
import { abrirMenuDaLinha, campo, escolherOpcoes, limparFiltros, linhas, pesquisar } from '../../../../../support/componentes/pesquisa';

const PERFIL = 'E2E Permissões - Segurança';
const REGIAO = '71 - 71-CURITIBA';
const OUTRA_REGIAO = '70 - 70-ARGENTINA';
const MSG_SEM_PERMISSAO = 'Você não possui permissão para acessar este cadastro.';

type Permissao = 'Incluir' | 'Alterar' | 'Visualizar' | 'Cancelar/Excluir';
const PERMISSOES: Permissao[] = ['Incluir', 'Alterar', 'Visualizar', 'Cancelar/Excluir'];

// O que cada permissão libera na pesquisa (EF Pesquisa LTCAT)
const LIBERA: Record<'Novo' | 'Visualizar' | 'Gerar LTCAT' | 'Excluir', Permissao[]> = {
  Novo: ['Incluir'],
  Visualizar: ['Alterar', 'Visualizar'],
  'Gerar LTCAT': ['Incluir', 'Alterar', 'Visualizar'],
  Excluir: ['Cancelar/Excluir'],
};

const CASOS: { tst: string; permissoes: Permissao[] }[] = [
  { tst: '004, 016, 025, 029, 033, 037, 430', permissoes: ['Cancelar/Excluir'] },
  { tst: '005, 015, 023, 027, 031, 038, 083, 409, 423', permissoes: ['Visualizar'] },
  { tst: '006, 024, 028, 032, 410, 424', permissoes: ['Alterar'] },
  { tst: '007, 022, 026, 411', permissoes: ['Incluir'] },
  { tst: '008', permissoes: PERMISSOES },
];

test.describe('Segurança - LTCAT - Permissões', () => {
  // Todos os testes alteram o mesmo perfil
  test.describe.configure({ mode: 'serial', timeout: 120_000 });

  test('TST003, 082 - Sem permissão, o acesso pela URL é bloqueado', async ({ page, browser }) => {
    await comPermissoes(page, browser, [], async (usuario) => {
      await usuario.goto('seguranca/programas-laudos/ltcat');

      await expect(usuario.getByText(MSG_SEM_PERMISSAO)).toBeVisible();
      await expect(usuario).not.toHaveURL(/ltcat/);
    });
  });

  for (const { tst, permissoes } of CASOS) {
    test(`TST${tst} - Com ${permissoes.join(' + ')}, a pesquisa mostra só as ações liberadas`, async ({ page, browser }) => {
      await comPermissoes(page, browser, permissoes, async (usuario) => {
        const libera = (acao: keyof typeof LIBERA) => LIBERA[acao].some((p) => permissoes.includes(p));

        await abrirPesquisa(usuario);
        await expect(usuario.getByRole('button', { name: 'Novo', exact: true })).toBeVisible({ visible: libera('Novo') });

        await escolherOpcoes(usuario, campo(usuario, 'Região'), [REGIAO]);
        await pesquisar(usuario);
        await abrirMenuDaLinha(linhas(usuario).first());

        for (const acao of ['Visualizar', 'Gerar LTCAT', 'Excluir'] as const) {
          await expect(usuario.getByRole('menuitem', { name: acao, exact: true })).toBeVisible({ visible: libera(acao) });
        }
      });
    });
  }

  test('TST041, 048, 092, 369 - Com permissão só na Região 71, vê apenas os LTCATs dela', async ({ page, browser }) => {
    await comPermissoes(page, browser, ['Visualizar'], async (usuario) => {
      await abrirPesquisa(usuario);

      await campo(usuario, 'Região').click();
      await expect(usuario.getByRole('option', { name: OUTRA_REGIAO })).toHaveCount(0);
      await usuario.keyboard.press('Escape');

      await escolherOpcoes(usuario, campo(usuario, 'Região'), [REGIAO]);
      await pesquisar(usuario);
      await expect(linhas(usuario).first()).toBeVisible();
      await expect(linhas(usuario).filter({ hasNotText: REGIAO })).toHaveCount(0);
    });
  });
});

/** O admin ajusta a matriz, o usuário de permissão entra num navegador limpo e, no fim, a matriz volta a ficar vazia */
async function comPermissoes(admin: Page, browser: Browser, permissoes: Permissao[], verificar: (usuario: Page) => Promise<void>) {
  await definirPermissoes(admin, permissoes);

  // browser.newContext não herda o baseURL do projeto
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  try {
    const usuario = await contexto.newPage();
    const { login, senha } = credenciaisDePermissao();
    await fazerLogin(usuario, login, senha);
    await expect(usuario).not.toHaveURL(/login/);

    await verificar(usuario);
  } finally {
    await contexto.close();
    await definirPermissoes(admin, []);
  }
}

async function definirPermissoes(admin: Page, permissoes: Permissao[]) {
  await admin.goto('perfis_acesso/perfil');
  await admin.getByRole('textbox', { name: 'Nome do perfil', exact: true }).fill(PERFIL);
  await pesquisar(admin);
  await linhas(admin).filter({ hasText: PERFIL }).dblclick();

  await admin.getByRole('tab', { name: /Programas e laudos/ }).click();
  const matriz = admin.getByRole('table').filter({ has: admin.getByRole('columnheader', { name: 'Programas e laudos' }) });
  const linhaLtcat = matriz.getByRole('row').filter({ hasText: 'LTCAT' });

  for (const permissao of PERMISSOES) {
    await checkboxDaMatriz(linhaLtcat, permissao).setChecked(permissoes.includes(permissao));
  }

  // O Salvar só habilita quando algo mudou
  const salvar = admin.getByRole('button', { name: 'Salvar', exact: true });
  if (await salvar.isEnabled()) {
    await salvar.click();
    await expect(admin.getByText('Registro salvo com sucesso')).toBeVisible();
  }
}

function checkboxDaMatriz(linha: Locator, permissao: Permissao) {
  // Os checkboxes da matriz não têm rótulo próprio: a ordem é Todos, Incluir, Alterar, Visualizar, Cancelar/Excluir
  return linha.getByRole('checkbox').nth(PERMISSOES.indexOf(permissao) + 1);
}

async function abrirPesquisa(usuario: Page) {
  await usuario.goto('seguranca/programas-laudos/ltcat');
  await expect(usuario.getByRole('heading', { name: 'Lista de LTCATs', exact: true })).toBeVisible();
  await limparFiltros(usuario);
}

function credenciaisDePermissao() {
  const login = process.env.E2E_USUARIO_PERM_SEGURANCA;
  const senha = process.env.E2E_SENHA_PERM_SEGURANCA;
  if (!login || !senha) {
    throw new Error('Defina E2E_USUARIO_PERM_SEGURANCA e E2E_SENHA_PERM_SEGURANCA no apollus/.env.');
  }
  return { login, senha };
}
