import { expect, test, type Page } from '@playwright/test';
import { sufixoUnico } from '../../../../../../support/dados';
import { responderConfirmacao } from '../../../../../../support/componentes/confirmacao';
import { escolherOpcao, substituirOpcao } from '../../../../../../support/componentes/selecao';
import {
  abrirNovoLtcat,
  abrirRevisoes,
  adicionarRevisao,
  cabecalho,
  camposReferencias,
  digitarData,
  LTCAT_MINIMO,
  modalRevisoes,
  MSG_CAMPOS_OBRIGATORIOS,
  preencherObrigatorios,
  salvarLtcat,
} from '../../../../../../support/seguranca/programas-laudos/ltcat';

// Massa base fixa da base E2E
const MASSA = {
  regiao: '71 - 71-CURITIBA',
  outraRegiao: '70 - 70-ARGENTINA',
  unidade: /^711005/,
  grupoDeEmail: '001 - Operacional',
};

const MSG = {
  edicaoEmAndamento: 'Para prosseguir é necessário Salvar/Cancelar a edição em andamento.',
  dataAnterior: 'A data não pode ser anterior à data atual.',
  excluir: 'Deseja realmente excluir este item?',
  sairSemSalvar: 'Existem informações que não foram salvas. Deseja salvá-las antes de sair?',
};

const ANO_QUE_VEM = `01/01/${new Date().getFullYear() + 1}`;

test.describe('Segurança - LTCAT - Cadastro', () => {
  test.beforeEach(abrirNovoLtcat);

  test('TST008, 011, 1424, 1425 - Inclui um LTCAT com os obrigatórios, salva e os dados permanecem ao recarregar', async ({ page }) => {
    const condicoes = `E2E LTCAT ${sufixoUnico()}`;

    await preencherObrigatorios(page, { condicoes });
    await salvarLtcat(page);

    await test.step('Recarregar mantém os dados', async () => {
      await page.reload();
      await expect(cabecalho(page).dataBase).toHaveValue(LTCAT_MINIMO.dataBase);
      await expect(camposReferencias(page).condicoesOperacionais).toHaveValue(condicoes);
    });
  });
});

test.describe('Segurança - LTCAT - Cadastro - Identificação', () => {
  test.beforeEach(abrirNovoLtcat);

  test('SEM-ID - Unidade, Setor e GHE liberam conforme a hierarquia, e trocar a Região limpa a Unidade', async ({ page }) => {
    const topo = cabecalho(page);
    for (const campo of [topo.unidade, topo.setor, topo.ghe]) await expect(campo).toBeDisabled();

    await escolherOpcao(page, topo.regiao, MASSA.regiao);
    await expect(topo.unidade).toBeEnabled();
    await expect(topo.ghe).toBeEnabled();
    await expect(topo.setor).toBeDisabled();

    await escolherOpcao(page, topo.unidade, MASSA.unidade);
    await expect(topo.setor).toBeEnabled();

    await substituirOpcao(page, topo.regiao, MASSA.outraRegiao);
    await expect(topo.unidade).toHaveValue('');
    await expect(topo.setor).toBeDisabled();
  });
});

test.describe('Segurança - LTCAT - Cadastro - Revisões', () => {
  test.beforeEach(async ({ page }) => {
    await abrirNovoLtcat({ page });
    await abrirRevisoes(page);
  });

  test('TST346 - Data da revisão futura não é incluída', async ({ page }) => {
    await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E', data: ANO_QUE_VEM });
    await expect(modalRevisoes(page).linhas).toHaveCount(0);
  });

  test('TST389, 390, 391, 392 - Adicionar exige os obrigatórios, inclui a revisão e recusa versão repetida', async ({ page }) => {
    const m = modalRevisoes(page);

    await m.adicionar.click();
    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
    await expect(m.linhas).toHaveCount(0);

    await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });
    await expect(m.linhas).toHaveCount(1);

    await adicionarRevisao(page, { versao: '1', motivo: 'Versão repetida' });
    // Recusada, a revisão fica no formulário e não vai para a tabela
    await expect(m.motivo).toHaveValue('Versão repetida');
    await expect(m.linhas).toHaveCount(1);
  });

  test('TST398, 401, 403, 481, 482 - Cancelar a edição mantém a revisão e Salvar a edição atualiza', async ({ page }) => {
    const m = modalRevisoes(page);
    await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });

    await editarRevisao(page);
    await m.motivo.fill('Motivo alterado');
    await m.cancelarEdicao.click();
    await expect(m.linhas).toContainText('Motivo E2E');

    await editarRevisao(page);
    await m.motivo.fill('Motivo alterado');
    await m.salvarEdicao.click();
    await expect(m.linhas).toContainText('Motivo alterado');
  });

  test('TST422 - Revisões aparecem da mais atual para a mais antiga', async ({ page }) => {
    const m = modalRevisoes(page);
    for (const [i, data] of ['01/01/2025', '01/01/2026', '01/06/2025'].entries()) {
      await adicionarRevisao(page, { versao: `${i + 1}`, motivo: 'Motivo E2E', data });
      await expect(m.linhas).toHaveCount(i + 1);
    }
    await expect(m.linhas).toHaveText([/01\/01\/2026/, /01\/06\/2025/, /01\/01\/2025/]);
  });

  for (const { tst, acao } of [
    { tst: '532', acao: 'Excluir' },
    { tst: '575', acao: 'Salvar a modal' },
  ]) {
    test(`TST${tst} - ${acao} com edição em andamento é bloqueado`, async ({ page }) => {
      const m = modalRevisoes(page);
      await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });
      await editarRevisao(page);

      await (acao === 'Excluir' ? excluirDaLinha(page) : m.salvar).click();

      await expect(page.getByText(MSG.edicaoEmAndamento)).toBeVisible();
      await expect(m.linhas).toHaveCount(1);
    });
  }

  test('TST523, 526, 527, 528 - Excluir pede confirmação, Fechar mantém e Excluir remove', async ({ page }) => {
    const m = modalRevisoes(page);
    await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });

    await excluirDaLinha(page).click();
    await responderConfirmacao(page, MSG.excluir, 'Fechar');
    await expect(m.linhas).toHaveCount(1);

    await excluirDaLinha(page).click();
    await responderConfirmacao(page, MSG.excluir, 'Excluir');
    await expect(m.linhas).toHaveCount(0);
  });

  test('TST571, 572 - Fechar com alteração pede confirmação e Sair sem salvar descarta', async ({ page }) => {
    const m = modalRevisoes(page);
    await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });
    await expect(m.linhas).toHaveCount(1);

    await m.fechar.click();
    await responderConfirmacao(page, MSG.sairSemSalvar, 'Sair sem salvar');
    await expect(m.modal).toBeHidden();

    await abrirRevisoes(page);
    await expect(m.linhas).toHaveCount(0);
  });

  // Falta mapear na tela como a tabela mostra o documento
  test.fixme('SEM-ID - Documento anexado à revisão permanece depois de salvar o LTCAT', async () => {});
});

test.describe('Segurança - LTCAT - Cadastro - Notificações', () => {
  test.beforeEach(async ({ page }) => {
    await abrirNovoLtcat({ page });
    await abrirNotificacoes(page);
  });

  test('TST590, 591, 593, 598 - Marcar um dia libera vencimento e grupos; desmarcar limpa e bloqueia', async ({ page }) => {
    const n = modalNotificacoes(page);
    await expect(n.dataFimVigencia).toBeDisabled();
    await expect(n.grupos).toBeDisabled();

    await n.dia30.click();
    await expect(n.dataFimVigencia).toBeChecked();
    await escolherGrupo(page);

    await n.dia30.click();
    await expect(n.dataFimVigencia).toBeDisabled();
    await expect(n.dataFimVigencia).not.toBeChecked();
    await expect(n.grupos).toBeDisabled();
    await expect(n.grupos).toHaveValue('');
  });

  test('TST599, 604, 609 - Salvar sem o grupo de e-mail ou sem a data é bloqueado', async ({ page }) => {
    const n = modalNotificacoes(page);

    await n.dia30.click();
    await n.salvar.click();
    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
    // Espera o aviso sair para não confundir com o próximo
    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeHidden({ timeout: 15_000 });

    await escolherGrupo(page);
    await n.dataSeguinte.check({ force: true });
    await n.salvar.click();
    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
    await expect(n.modal).toBeVisible();
  });

  test('TST600, 601 - Vencimento recusa data passada e aceita data futura', async ({ page }) => {
    const n = modalNotificacoes(page);
    await n.dia30.click();
    await escolherGrupo(page);
    await n.dataSeguinte.check({ force: true });

    await digitarData(n.data, '01/01/2020');
    await expect(page.getByText(MSG.dataAnterior)).toBeVisible();

    await digitarData(n.data, ANO_QUE_VEM);
    await n.salvar.click();
    await expect(n.modal).toBeHidden();
  });

  // Massa: um grupo de e-mail inativo na base E2E
  test.fixme('TST605 - Grupo de e-mail inativo não aparece na lista', async () => {});

  for (const { tst, resposta, mantem } of [
    { tst: '612', resposta: 'Sair sem salvar', mantem: false },
    { tst: '613', resposta: 'Salvar e sair', mantem: true },
  ]) {
    test(`TST611, ${tst} - Fechar com alteração pede confirmação e ${resposta} ${mantem ? 'guarda' : 'descarta'}`, async ({ page }) => {
      const n = modalNotificacoes(page);
      await n.dia30.click();
      await escolherGrupo(page);

      await n.fechar.click();
      await responderConfirmacao(page, MSG.sairSemSalvar, resposta);
      await expect(n.modal).toBeHidden();

      await abrirNotificacoes(page);
      await expect(n.grupos).toHaveValue(mantem ? MASSA.grupoDeEmail : '');
    });
  }

  test('TST615 - Salvar só a modal, sem salvar o LTCAT, não grava nada', async ({ page }) => {
    const n = modalNotificacoes(page);
    await n.dia30.click();
    await escolherGrupo(page);
    await n.salvar.click();
    await expect(n.modal).toBeHidden();

    await page.reload();
    await abrirNotificacoes(page);
    await expect(n.grupos).toHaveValue('');
  });
});

test.describe('Segurança - LTCAT - Cadastro - Revisões e Notificações', () => {
  test('TST576, 577, 608, 614 - Revisão e notificação permanecem depois de salvar o LTCAT e recarregar', async ({ page }) => {
    const m = modalRevisoes(page);
    const n = modalNotificacoes(page);
    await abrirNovoLtcat({ page });
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });

    await test.step('Inclui uma revisão e uma notificação', async () => {
      await abrirRevisoes(page);
      await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });
      await expect(m.linhas).toHaveCount(1);
      await m.salvar.click();
      await expect(m.modal).toBeHidden();

      await abrirNotificacoes(page);
      await n.dia30.click();
      await escolherGrupo(page);
      await n.salvar.click();
      await expect(n.modal).toBeHidden();
    });

    await salvarLtcat(page);
    await page.reload();

    await test.step('As duas continuam gravadas', async () => {
      await abrirRevisoes(page);
      await expect(m.linhas).toHaveCount(1);
      await expect(m.linhas).toContainText('Motivo E2E');
      await m.fechar.click();

      await abrirNotificacoes(page);
      await expect(n.modal.getByRole('checkbox', { name: '30 dias' })).toBeChecked();
      await expect(n.grupos).toHaveValue(MASSA.grupoDeEmail);
    });
  });
});

async function editarRevisao(page: Page) {
  const m = modalRevisoes(page);
  await m.linhas.getByRole('button').filter({ hasText: /^\s*edit\s*$/ }).click();
  await expect(m.versao).toHaveValue('1');
}

function excluirDaLinha(page: Page) {
  return modalRevisoes(page).linhas.getByRole('button').filter({ hasText: 'delete_outline' });
}

function modalNotificacoes(page: Page) {
  const modal = page.getByRole('dialog').filter({ hasText: 'Notificações' });
  return {
    modal,
    // O checkbox real fica escondido atrás do desenho: o clique vai no texto
    dia30: modal.getByText('30 dias', { exact: true }),
    dataSeguinte: modal.getByRole('radio', { name: 'A seguinte data:' }),
    dataFimVigencia: modal.getByRole('radio', { name: 'A data fim da vigência do laudo' }),
    // Só existe com "A seguinte data" marcada, e é o único campo de texto da modal
    data: modal.getByRole('textbox'),
    grupos: modal.getByRole('combobox', { name: /^Grupos de e-mail/ }),
    salvar: modal.getByRole('button', { name: 'Salvar', exact: true }),
    fechar: modal.getByRole('button', { name: 'Fechar', exact: true }),
  };
}

async function abrirNotificacoes(page: Page) {
  await page.getByRole('button', { name: /Notificações/ }).click();
  await expect(modalNotificacoes(page).dia30).toBeVisible();
}

async function escolherGrupo(page: Page) {
  await escolherOpcao(page, modalNotificacoes(page).grupos, MASSA.grupoDeEmail);
  // A lista continua aberta depois de marcar
  await page.keyboard.press('Escape');
  await expect(modalNotificacoes(page).grupos).toHaveValue(MASSA.grupoDeEmail);
}
