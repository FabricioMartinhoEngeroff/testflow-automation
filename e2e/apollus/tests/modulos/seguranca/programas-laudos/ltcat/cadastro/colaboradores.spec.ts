import { expect, test, type Locator, type Page } from '@playwright/test';
import { sufixoUnico } from '../../../../../../support/dados';
import { responderConfirmacao } from '../../../../../../support/componentes/confirmacao';
import {
  abrirNovoLtcat,
  linhasDoGrid,
  MSG_CAMPOS_OBRIGATORIOS,
  MSG_SAIR,
  PERGUNTA_EXCLUIR,
  preencherObrigatorios,
  salvarLtcat,
  textoDoTooltip,
} from '../../../../../../support/seguranca/programas-laudos/ltcat';

const TEXTO_FIXO =
  'Informe abaixo os representantes da organização que acompanharam o trabalho realizado. Caso não insira nenhuma informação, o capítulo sobre Colaboradores não será exibido no laudo.';
// Inclusão e edição mostram a mesma mensagem, com aspas retas; a de exclusão usa aspas curvas
const MSG_SUCESSO = 'Operação realizada com sucesso. Para que a alteração seja permanentemente salva, clique no botão "Salvar".';
const MSG_EXCLUIDO = 'Registro excluído com sucesso. Para que a alteração seja permanentemente salva, clique no botão “Salvar”.';
const SEM_REGISTROS = 'Sem registros para listar.';
const LIMITE = 60;
// A tela mostra a data com vírgula antes da hora
const DATA_HORA = String.raw`\d{2}/\d{2}/\d{4}, \d{2}:\d{2}:\d{2}`;

type Colaborador = { nome: string; cargo: string };

/** Fora de ordem alfabética de propósito: se o grid ordenasse sozinho, a ordem mudaria */
const tresColaboradores = (sufixo: string): Colaborador[] => [
  { nome: `E2E Zeca ${sufixo}`, cargo: 'Cargo C' },
  { nome: `E2E Ana ${sufixo}`, cargo: 'Cargo A' },
  { nome: `E2E Maria ${sufixo}`, cargo: 'Cargo B' },
];

const abaColaboradores = (page: Page) => page.getByRole('tabpanel', { name: 'Colaboradores' });
const linhasDeColaborador = (page: Page) => linhasDoGrid(abaColaboradores(page));
// Pela célula exata: um nome curto como "A" estaria contido em todas as linhas
const linhaDoColaborador = (page: Page, nome: string) =>
  linhasDeColaborador(page).filter({ has: page.getByRole('cell', { name: nome, exact: true }) });
const semRegistros = (page: Page) => abaColaboradores(page).getByRole('cell', { name: SEM_REGISTROS, exact: true });
const modalColaborador = (page: Page) => page.getByRole('dialog');
const botaoDaModal = (page: Page, nome: 'Fechar' | 'Salvar e adicionar outro' | 'Salvar') =>
  modalColaborador(page).getByRole('button', { name: nome, exact: true });

function camposDaModal(page: Page) {
  return {
    colaborador: modalColaborador(page).getByRole('textbox', { name: 'Colaborador', exact: true }),
    cargo: modalColaborador(page).getByRole('textbox', { name: 'Cargo', exact: true }),
  };
}

// Os botões da linha só têm ícone (aria-hidden): o texto deles é o nome do ícone
const botaoDaLinha = (linha: Locator, icone: 'info_outline' | 'edit_outline' | 'delete_outline') =>
  linha.getByRole('button').filter({ hasText: icone });

const escaparRegex = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function abrirAbaColaboradores(page: Page) {
  await page.getByRole('tab', { name: 'Colaboradores', exact: true }).click();
  await expect(abaColaboradores(page).getByText(TEXTO_FIXO)).toBeVisible();
}

async function abrirInclusao(page: Page) {
  await abaColaboradores(page).getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(modalColaborador(page).getByRole('heading', { name: 'Colaboradores', exact: true })).toBeVisible();
}

async function preencherModal(page: Page, { nome, cargo }: Colaborador) {
  const campos = camposDaModal(page);
  await campos.colaborador.fill(nome);
  await campos.cargo.fill(cargo);
}

/** Cola pela área de transferência, como o usuário faz com Ctrl+V */
async function colar(page: Page, campo: Locator, texto: string) {
  await page.evaluate((t) => navigator.clipboard.writeText(t), texto);
  await campo.focus();
  await page.keyboard.press('Control+V');
}

async function salvarModal(page: Page) {
  await botaoDaModal(page, 'Salvar').click();
  await expect(modalColaborador(page)).toBeHidden();
}

/** Inclui pelo "Salvar": abre a modal a cada colaborador */
async function incluirColaborador(page: Page, colaborador: Colaborador) {
  await abrirInclusao(page);
  await preencherModal(page, colaborador);
  await salvarModal(page);
  await expect(linhaDoColaborador(page, colaborador.nome)).toBeVisible();
}

async function abrirEdicao(page: Page, nome: string) {
  await botaoDaLinha(linhaDoColaborador(page, nome), 'edit_outline').click();
  await expect(camposDaModal(page).colaborador).toHaveValue(nome);
}

async function fecharSemSalvar(page: Page) {
  await botaoDaModal(page, 'Fechar').click();
  await responderConfirmacao(page, MSG_SAIR, 'Sair sem salvar');
  await expect(modalColaborador(page)).toBeHidden();
}

async function excluirColaborador(page: Page, nome: string) {
  await botaoDaLinha(linhaDoColaborador(page, nome), 'delete_outline').click();
  await responderConfirmacao(page, PERGUNTA_EXCLUIR, 'Excluir');
  await expect(linhaDoColaborador(page, nome)).toBeHidden();
}

/**
 * Confere o grid inteiro, na ordem. O texto da linha junta as células sem espaço ("NomeCargoinfo_outline..."):
 * o ícone do revisor, logo depois do cargo, marca onde o cargo termina
 */
async function conferirGrid(page: Page, colaboradores: Colaborador[]) {
  await expect(linhasDeColaborador(page)).toHaveText(
    colaboradores.map(({ nome, cargo }) => new RegExp(`^\\s*${escaparRegex(nome)}\\s*${escaparRegex(cargo)}\\s*info_outline`)),
  );
}

/** Para os testes que não salvam o LTCAT: não precisa dos obrigatórios */
async function novoLtcatNaAbaColaboradores(page: Page) {
  await abrirNovoLtcat({ page });
  await abrirAbaColaboradores(page);
}

async function novoLtcatParaSalvar(page: Page, sufixo: string) {
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: `E2E Colaboradores ${sufixo}` });
  await abrirAbaColaboradores(page);
}

async function recarregarNaAbaColaboradores(page: Page) {
  await page.reload();
  await abrirAbaColaboradores(page);
}

async function ltcatSalvoComColaboradores(page: Page, sufixo: string, colaboradores: Colaborador[]) {
  await novoLtcatParaSalvar(page, sufixo);
  for (const colaborador of colaboradores) await incluirColaborador(page, colaborador);
  await salvarLtcat(page);
  await abrirAbaColaboradores(page);
  return page.url();
}

test.describe('Segurança - LTCAT - Cadastro - Colaboradores', () => {
  test('TST1239, 1240, 1242, 1287 - Estado inicial da aba: texto fixo, Adicionar e grid vazio', async ({ page }) => {
    await novoLtcatNaAbaColaboradores(page);

    await expect(page.getByRole('tab', { name: 'Colaboradores', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(abaColaboradores(page).getByText(TEXTO_FIXO, { exact: true })).toBeVisible();
    await expect(abaColaboradores(page).getByRole('button', { name: 'Adicionar', exact: true })).toBeVisible();
    await expect(semRegistros(page)).toBeVisible();
    await expect(linhasDeColaborador(page)).toHaveCount(0);
  });

  test('TST1243, 1244, 1245, 1250, 1259, 1260, 1261, 1276, 1283, 1285, 1286, 1329 - Colaborador incluído permanece após salvar o LTCAT, sair e reabrir', async ({ page }) => {
    const sufixo = sufixoUnico();
    const colaborador = { nome: `E2E Colaborador ${sufixo}`, cargo: 'Técnico de Segurança' };
    await novoLtcatParaSalvar(page, sufixo);

    await test.step('Adicionar abre a modal "Colaboradores" com os dois campos', async () => {
      await abrirInclusao(page);
      await expect(camposDaModal(page).colaborador).toBeVisible();
      await expect(camposDaModal(page).cargo).toBeVisible();
    });

    await test.step('Salvar avisa, fecha a modal e mostra nome e cargo no grid', async () => {
      await preencherModal(page, colaborador);
      await botaoDaModal(page, 'Salvar').click();
      await expect(page.getByText(MSG_SUCESSO)).toBeVisible();
      await expect(modalColaborador(page)).toBeHidden();
      await conferirGrid(page, [colaborador]);
    });

    await test.step('Salvar o LTCAT, sair para a lista e reabrir', async () => {
      await salvarLtcat(page);
      const url = page.url();
      await page.goto('seguranca/programas-laudos/ltcat');
      await expect(page.getByRole('heading', { name: 'Lista de LTCATs', exact: true })).toBeVisible();
      await page.goto(url);
      await abrirAbaColaboradores(page);
      await conferirGrid(page, [colaborador]);
    });
  });

  test('TST1247, 1248, 1249 - Sem Colaborador, sem Cargo ou sem os dois, os dois botões de salvar avisam e não incluem', async ({ page }) => {
    // Seis avisos, e cada um precisa sumir antes do próximo para não ser confundido com ele
    test.setTimeout(150_000);
    const casos = [
      { caso: 'sem Colaborador', colaborador: { nome: '', cargo: 'Cargo' } },
      { caso: 'sem Cargo', colaborador: { nome: 'E2E Sem cargo', cargo: '' } },
      { caso: 'sem os dois', colaborador: { nome: '', cargo: '' } },
    ];
    await novoLtcatNaAbaColaboradores(page);
    await abrirInclusao(page);

    for (const { caso, colaborador } of casos) {
      for (const botao of ['Salvar', 'Salvar e adicionar outro'] as const) {
        await test.step(`${caso}: ${botao}`, async () => {
          await preencherModal(page, colaborador);
          await botaoDaModal(page, botao).click();
          await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
          await expect(modalColaborador(page)).toBeVisible();
          await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeHidden();
        });
      }
    }

    // Os campos já foram mexidos: mesmo vazios, o Fechar pergunta
    await fecharSemSalvar(page);
    await expect(semRegistros(page)).toBeVisible();
  });

  test('TST1251, 1252, 1253, 1257, 1258, 1304 - Colaborador e Cargo aceitam até 60 caracteres ao digitar, colar e editar', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const sufixo = sufixoUnico();
    const noLimite = { nome: `E2E ${sufixo} `.padEnd(LIMITE, 'N'), cargo: 'C'.repeat(LIMITE) };
    await novoLtcatNaAbaColaboradores(page);
    await abrirInclusao(page);
    const { colaborador, cargo } = camposDaModal(page);

    await test.step('Digitar o 61º caractere não entra', async () => {
      await colaborador.pressSequentially(`${noLimite.nome}X`);
      await cargo.pressSequentially(`${noLimite.cargo}X`);
      await expect(colaborador).toHaveValue(noLimite.nome);
      await expect(cargo).toHaveValue(noLimite.cargo);
    });

    await test.step('Colar um texto mais longo fica nos 60', async () => {
      await colaborador.fill('');
      await cargo.fill('');
      await colar(page, colaborador, `${noLimite.nome}XXXXXXXXXX`);
      await colar(page, cargo, `${noLimite.cargo}XXXXXXXXXX`);
      await expect(colaborador).toHaveValue(noLimite.nome);
      await expect(cargo).toHaveValue(noLimite.cargo);
    });

    await test.step('Na edição o limite continua', async () => {
      await salvarModal(page);
      await abrirEdicao(page, noLimite.nome);
      await cargo.pressSequentially('X');
      await expect(cargo).toHaveValue(noLimite.cargo);
      await colar(page, colaborador, 'X');
      await expect(colaborador).toHaveValue(noLimite.nome);
    });
  });

  test('TST1254, 1255, 1256, 1321, 1322, 1323, 1324, 1325, 1326 - Acentos, símbolos, caixa, espaços e números permanecem iguais após salvar o LTCAT e recarregar', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const sufixo = sufixoUnico();
    const colaboradores: Colaborador[] = [
      { nome: `E2E D'Ávila & Cia. (Ltda.) #1 @ 100% ${sufixo}`, cargo: 'Téc. [Sênior] /SSO; ção ñ Ü' },
      { nome: `E2E MaRiA dA sILVA ${sufixo}`, cargo: 'Cargo  com   espaços' },
      { nome: 'A', cargo: 'Técnico 2 - Nível 3 / 2026' },
    ];
    const colado = { nome: `E2E Linha Um ${sufixo} Linha Dois`, cargo: 'Cargo Colado' };
    await novoLtcatParaSalvar(page, sufixo);

    await test.step('Incluir os colaboradores e colar um nome com quebra de linha', async () => {
      for (const colaborador of colaboradores) await incluirColaborador(page, colaborador);
      await abrirInclusao(page);
      // Colado com quebra de linha, o texto vira uma linha só (a quebra vira espaço)
      await colar(page, camposDaModal(page).colaborador, `E2E Linha Um ${sufixo}\nLinha Dois`);
      await camposDaModal(page).cargo.fill(colado.cargo);
      await expect(camposDaModal(page).colaborador).toHaveValue(colado.nome);
      await salvarModal(page);
    });

    await test.step('Salvar o LTCAT, recarregar e conferir cada um na edição', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaColaboradores(page);
      for (const { nome, cargo } of [...colaboradores, colado]) {
        await abrirEdicao(page, nome);
        await expect(camposDaModal(page).cargo).toHaveValue(cargo);
        // Sem alteração, Fechar não pergunta nada
        await botaoDaModal(page, 'Fechar').click();
        await expect(modalColaborador(page)).toBeHidden();
      }
    });
  });

  test('TST1262, 1263, 1264, 1268, 1271, 1272, 1284, 1288, 1289, 1320 - Salvar e adicionar outro inclui em sequência, na ordem, aceitando repetidos', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [zeca, ana] = tresColaboradores(sufixo);
    // O terceiro repete nome e cargo do primeiro: a EF não proíbe repetidos
    const sequencia = [zeca, ana, zeca];
    await novoLtcatNaAbaColaboradores(page);
    await abrirInclusao(page);

    for (const colaborador of sequencia) {
      await preencherModal(page, colaborador);
      await botaoDaModal(page, 'Salvar e adicionar outro').click();
      await expect(page.getByText(MSG_SUCESSO)).toBeVisible();
      await expect(camposDaModal(page).colaborador).toHaveValue('');
      await expect(camposDaModal(page).cargo).toHaveValue('');
      // Enquanto a mensagem aparece, o botão ignora um novo clique (~0,5 s, scripts/explorar/ltcat-colaboradores-6).
      // Nenhum usuário preenche dois campos nesse tempo; esperar a mensagem sumir segue o ritmo real
      await expect(page.getByText(MSG_SUCESSO)).toBeHidden();
    }
    await botaoDaModal(page, 'Fechar').click();
    await expect(modalColaborador(page)).toBeHidden();

    await conferirGrid(page, sequencia);
  });

  test('TST1265, 1290, 1295, 1296, 1297, 1298, 1299, 1300, 1301 - Editar o colaborador do meio grava a alteração e mantém a ordem', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [zeca, ana, maria] = tresColaboradores(sufixo);
    const anaEditada = { nome: `E2E Ana Editada ${sufixo}`, cargo: 'Cargo A2' };
    await ltcatSalvoComColaboradores(page, sufixo, [zeca, ana, maria]);

    await test.step('Todas as linhas têm Editar, que abre a modal com os dados salvos', async () => {
      await expect(linhasDeColaborador(page).getByRole('button').filter({ hasText: 'edit_outline' })).toHaveCount(3);
      await abrirEdicao(page, ana.nome);
      await expect(camposDaModal(page).cargo).toHaveValue(ana.cargo);
      await expect(botaoDaModal(page, 'Salvar e adicionar outro')).toBeHidden();
    });

    await test.step('Alterar nome e cargo avisa e mantém a posição no grid', async () => {
      // A mensagem da inclusão ainda pode estar na tela: espera sumir para conferir a da edição
      await expect(page.getByText(MSG_SUCESSO)).toBeHidden();
      await preencherModal(page, anaEditada);
      await botaoDaModal(page, 'Salvar').click();
      await expect(page.getByText(MSG_SUCESSO)).toBeVisible();
      await expect(modalColaborador(page)).toBeHidden();
      await conferirGrid(page, [zeca, anaEditada, maria]);
    });

    await test.step('Salvar o LTCAT e recarregar mantém a edição', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaColaboradores(page);
      await conferirGrid(page, [zeca, anaEditada, maria]);
    });
  });

  test('TST1303 - Edição com campo obrigatório vazio é bloqueada e não altera o colaborador', async ({ page }) => {
    const sufixo = sufixoUnico();
    const colaborador = { nome: `E2E Obrigatório ${sufixo}`, cargo: 'Cargo Original' };
    await novoLtcatNaAbaColaboradores(page);
    await incluirColaborador(page, colaborador);

    for (const campo of ['colaborador', 'cargo'] as const) {
      await test.step(`Sem ${campo === 'colaborador' ? 'Colaborador' : 'Cargo'}`, async () => {
        await abrirEdicao(page, colaborador.nome);
        await camposDaModal(page)[campo].fill('');
        await botaoDaModal(page, 'Salvar').click();
        await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
        await expect(modalColaborador(page)).toBeVisible();
        await fecharSemSalvar(page);
        await conferirGrid(page, [colaborador]);
        await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeHidden();
      });
    }
  });

  test('TST1266, 1267, 1302 - Fechar a modal não grava: vazia fecha direto, preenchida pergunta e Sair sem salvar descarta', async ({ page }) => {
    const sufixo = sufixoUnico();
    const colaborador = { nome: `E2E Original ${sufixo}`, cargo: 'Cargo Original' };
    await novoLtcatNaAbaColaboradores(page);

    await test.step('Inclusão vazia fecha sem perguntar', async () => {
      await abrirInclusao(page);
      await botaoDaModal(page, 'Fechar').click();
      await expect(modalColaborador(page)).toBeHidden();
      await expect(page.getByText(MSG_SAIR)).toBeHidden();
      await expect(semRegistros(page)).toBeVisible();
    });

    await test.step('Inclusão preenchida: Sair sem salvar não inclui', async () => {
      await abrirInclusao(page);
      await preencherModal(page, { nome: `E2E Descartado ${sufixo}`, cargo: 'Cargo' });
      await fecharSemSalvar(page);
      await expect(semRegistros(page)).toBeVisible();
    });

    await test.step('Edição alterada: Sair sem salvar não altera', async () => {
      await incluirColaborador(page, colaborador);
      await abrirEdicao(page, colaborador.nome);
      await preencherModal(page, { nome: `E2E Alterado ${sufixo}`, cargo: 'Cargo Alterado' });
      await fecharSemSalvar(page);
      await conferirGrid(page, [colaborador]);
    });
  });

  test('TST1308, 1309, 1311 - Fechar a confirmação de exclusão mantém o colaborador', async ({ page }) => {
    const colaborador = { nome: `E2E Mantido ${sufixoUnico()}`, cargo: 'Cargo' };
    await novoLtcatNaAbaColaboradores(page);
    await incluirColaborador(page, colaborador);

    await botaoDaLinha(linhaDoColaborador(page, colaborador.nome), 'delete_outline').click();
    await responderConfirmacao(page, PERGUNTA_EXCLUIR, 'Fechar');

    await conferirGrid(page, [colaborador]);
  });

  test('TST1291, 1292, 1307, 1312, 1313, 1317, 1318 - Excluir o do meio de um LTCAT salvo mantém a ordem e não volta após recarregar', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [zeca, ana, maria] = tresColaboradores(sufixo);
    const novo = { nome: `E2E Bia ${sufixo}`, cargo: 'Cargo D' };
    await ltcatSalvoComColaboradores(page, sufixo, [zeca, ana, maria]);

    await test.step('Todas as linhas têm Excluir; excluir o do meio avisa e mantém a ordem dos outros', async () => {
      await expect(linhasDeColaborador(page).getByRole('button').filter({ hasText: 'delete_outline' })).toHaveCount(3);
      await excluirColaborador(page, ana.nome);
      await expect(page.getByText(MSG_EXCLUIDO)).toBeVisible();
      await conferirGrid(page, [zeca, maria]);
    });

    await test.step('Um novo colaborador entra no fim', async () => {
      await incluirColaborador(page, novo);
      await conferirGrid(page, [zeca, maria, novo]);
    });

    await test.step('Salvar o LTCAT e recarregar: o excluído não volta', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaColaboradores(page);
      await conferirGrid(page, [zeca, maria, novo]);
    });
  });

  test('TST1314, 1315 - Excluir todos os colaboradores de um LTCAT salvo deixa o grid vazio', async ({ page }) => {
    const sufixo = sufixoUnico();
    const colaboradores = tresColaboradores(sufixo).slice(0, 2);
    await ltcatSalvoComColaboradores(page, sufixo, colaboradores);

    for (const { nome } of colaboradores) await excluirColaborador(page, nome);
    await salvarLtcat(page);
    await recarregarNaAbaColaboradores(page);

    await expect(semRegistros(page)).toBeVisible();
    await expect(linhasDeColaborador(page)).toHaveCount(0);
  });

  test('TST1277, 1306, 1328 - Atualizar a página sem salvar o LTCAT descarta inclusão e edição', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [zeca, ana] = tresColaboradores(sufixo);
    await ltcatSalvoComColaboradores(page, sufixo, [zeca]);

    await incluirColaborador(page, ana);
    await abrirEdicao(page, zeca.nome);
    await preencherModal(page, { nome: `E2E Zeca Editado ${sufixo}`, cargo: 'Cargo Editado' });
    await salvarModal(page);
    await recarregarNaAbaColaboradores(page);

    await conferirGrid(page, [zeca]);
  });

  test('SEM-ID - Voltar e Sair sem salvar descarta inclusão e edição feitas na aba', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [zeca, ana] = tresColaboradores(sufixo);
    const endereco = await ltcatSalvoComColaboradores(page, sufixo, [zeca]);

    await incluirColaborador(page, ana);
    await abrirEdicao(page, zeca.nome);
    await preencherModal(page, { nome: `E2E Zeca Editado ${sufixo}`, cargo: 'Cargo Editado' });
    await salvarModal(page);
    await page.getByRole('button', { name: 'Voltar', exact: true }).click();
    await responderConfirmacao(page, MSG_SAIR, 'Sair sem salvar');
    await expect(page).not.toHaveURL(/cadastro/);

    await page.goto(endereco);
    await abrirAbaColaboradores(page);
    await conferirGrid(page, [zeca]);
  });

  test('TST1327 - Os colaboradores continuam no grid depois de passar por todas as abas', async ({ page }) => {
    const colaboradores = tresColaboradores(sufixoUnico());
    await novoLtcatNaAbaColaboradores(page);
    for (const colaborador of colaboradores) await incluirColaborador(page, colaborador);

    for (const aba of ['Referências', 'Configurações', 'Anexos', 'Conclusão']) {
      await page.getByRole('tab', { name: aba, exact: true }).click();
      await expect(page.getByRole('tab', { name: aba, exact: true })).toHaveAttribute('aria-selected', 'true');
    }
    await abrirAbaColaboradores(page);

    await conferirGrid(page, colaboradores);
  });

  test('TST1270, 1278 - Clique duplo em Adicionar, Salvar e Salvar e adicionar outro não duplica', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [zeca, ana] = tresColaboradores(sufixo);
    await novoLtcatNaAbaColaboradores(page);

    await test.step('Adicionar abre uma modal só', async () => {
      await abaColaboradores(page).getByRole('button', { name: 'Adicionar', exact: true }).dblclick();
      await expect(modalColaborador(page)).toHaveCount(1);
    });

    await test.step('Salvar inclui um só', async () => {
      await preencherModal(page, zeca);
      await botaoDaModal(page, 'Salvar').dblclick();
      await expect(modalColaborador(page)).toBeHidden();
      await conferirGrid(page, [zeca]);
    });

    await test.step('Salvar e adicionar outro inclui um só', async () => {
      await abrirInclusao(page);
      await preencherModal(page, ana);
      await botaoDaModal(page, 'Salvar e adicionar outro').dblclick();
      await expect(camposDaModal(page).colaborador).toHaveValue('');
      await botaoDaModal(page, 'Fechar').click();
      await expect(modalColaborador(page)).toBeHidden();
      await conferirGrid(page, [zeca, ana]);
    });
  });

  test('TST1293, 1294 - Clicar nos cabeçalhos não reordena o grid', async ({ page }) => {
    const colaboradores = tresColaboradores(sufixoUnico());
    await novoLtcatNaAbaColaboradores(page);
    for (const colaborador of colaboradores) await incluirColaborador(page, colaborador);

    // Dois cliques em cada: se ordenasse, o 1º seria crescente e o 2º decrescente
    for (const coluna of ['Colaborador', 'Cargo']) {
      const cabecalho = abaColaboradores(page).getByRole('columnheader', { name: coluna, exact: true });
      await cabecalho.click();
      await conferirGrid(page, colaboradores);
      await cabecalho.click();
      await conferirGrid(page, colaboradores);
    }
  });

  test('SEM-ID - Revisor mostra a criação; após editar, a revisão muda e a criação não', async ({ page }) => {
    const sufixo = sufixoUnico();
    const colaborador = { nome: `E2E Revisor ${sufixo}`, cargo: 'Cargo' };
    const editado = { nome: `E2E Revisor Editado ${sufixo}`, cargo: 'Cargo Editado' };
    const tooltipDe = (nome: string) => textoDoTooltip(botaoDaLinha(linhaDoColaborador(page, nome), 'info_outline'));
    await novoLtcatParaSalvar(page, sufixo);
    await incluirColaborador(page, colaborador);

    let criacao = '';
    await test.step('Sem edição: só os dados da criação, revisão com hífen', async () => {
      const tooltip = await tooltipDe(colaborador.nome);
      expect(tooltip).toMatch(new RegExp(`^Criado por: .+\\s+Data da criação: ${DATA_HORA}\\s+Revisado por: -\\s+Data da revisão: -$`));
      criacao = tooltip.split(/\s+Revisado por/)[0];
    });

    let depoisDaEdicao = '';
    await test.step('Após editar: a revisão ganha usuário e data, a criação fica igual', async () => {
      await abrirEdicao(page, colaborador.nome);
      await preencherModal(page, editado);
      await salvarModal(page);
      depoisDaEdicao = await tooltipDe(editado.nome);
      expect(depoisDaEdicao.startsWith(criacao)).toBe(true);
      expect(depoisDaEdicao).toMatch(new RegExp(`Revisado por: (?!-).+\\s+Data da revisão: ${DATA_HORA}$`));
    });

    await test.step('Salvar o LTCAT e recarregar mantém o revisor', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaColaboradores(page);
      expect(await tooltipDe(editado.nome)).toBe(depoisDaEdicao);
    });
  });
});
