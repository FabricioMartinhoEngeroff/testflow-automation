import { expect, test, type Locator, type Page } from '@playwright/test';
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
  type CampoObrigatorio,
} from '../../../../../../support/seguranca/programas-laudos/ltcat';

// Massa base fixa da base E2E
const MASSA = {
  regiao: '71 - 71-CURITIBA',
  argentina: '70 - 70-ARGENTINA',
  responsaveis: ['Ataíde Soares Pina', 'Maria Alice Testes Valendo Real'],
  equipe: ['Ataíde Soares Pina', 'Osmar José Farias', 'Silvio Marcos Braz', 'thiago'],
  // Não mexer: modelo LTCAT com abrangência só em 70/7003 e 71/711005
  modeloComAbrangencia: 'QA-AUT-57265',
  modeloCorporativo: '0teste fa',
  modelosDaRegiao: ['1233 - joao', '00001 - ATA edição'],
  // Não mexer: um está inativo e o outro não tem a opção LTCAT marcada
  modelosForaDoLtcat: ['QAutomação inativo', 'QAutomação SEM LTCAT'],
};

const MSG = {
  sucesso: 'Operação realizada com sucesso.',
  excluido: 'Registro excluído com sucesso.',
  repetido: 'Membro da equipe já adicionado. Favor verificar.',
  limite: 'Limite máximo da equipe atingido. Favor verificar.',
  fimMenor: 'A data de fim não pode ser menor que a data de início. Favor verificar.',
};

const OBRIGATORIOS: { tst: string; campo: CampoObrigatorio }[] = [
  { tst: '650, 651, 652', campo: 'Responsável técnico' },
  { tst: '806, 807', campo: 'Avaliação realizada em' },
  { tst: '853, 869', campo: 'Condições operacionais' },
  { tst: '898', campo: 'Modelo de documento' },
  { tst: '902', campo: 'Vigência do laudo' },
];

const OPCOES_DO_LAUDO = [
  'Incluir logotipo na capa',
  'Incluir logotipo no cabeçalho de todas as páginas',
  'Incluir anexo de Anotação de Responsabilidade Técnica (ART)',
  'Incluir data de realização na capa do laudo',
];
const HISTORICO_NO_LAUDO = 'Incluir histórico de revisões';

test.describe('Segurança - LTCAT - Cadastro - Referências', () => {
  test.beforeEach(abrirNovoLtcat);

  for (const { tst, campo } of OBRIGATORIOS) {
    test(`TST${tst} - Salvar sem ${campo} é bloqueado`, async ({ page }) => {
      await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}`, exceto: campo });
      await page.getByRole('button', { name: 'Salvar', exact: true }).click();

      await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
      await expect(page).not.toHaveURL(/idkey=/);
    });
  }

  test('TST663, 664, 691, 769, 770, 772, 773, 784, 785, 787, 837, 838, 839, 858, 859, 861 - Responsável, equipe, ART e textos salvos permanecem ao recarregar e a edição também é gravada', async ({ page }) => {
    const c = camposReferencias(page);
    const condicoes = `E2E LTCAT ${sufixoUnico()}`;

    await test.step('Salva sem ART, que é opcional', async () => {
      await preencherObrigatorios(page, { condicoes });
      await substituirOpcao(page, c.responsavelTecnico, new RegExp(MASSA.responsaveis[0]));
      await adicionarMembros(page, MASSA.equipe.slice(0, 2));
      await salvarLtcat(page);
    });

    await test.step('Recarregar mantém os dados e a ordem da equipe', async () => {
      await page.reload();
      await expect(c.responsavelTecnico).toHaveValue(new RegExp(MASSA.responsaveis[0]));
      await expect(c.art).toHaveValue('');
      await expect(c.condicoesOperacionais).toHaveValue(condicoes);
      await expect(linhasDaEquipe(page)).toHaveText([new RegExp(MASSA.equipe[0]), new RegExp(MASSA.equipe[1])]);
    });

    await test.step('Editar, salvar e recarregar grava as alterações', async () => {
      await substituirOpcao(page, c.responsavelTecnico, new RegExp(MASSA.responsaveis[1]));
      await c.art.fill('ART-E2E-123');
      await c.avaliacaoRealizadaEm.fill('Avaliação editada E2E');
      await c.condicoesOperacionais.fill(`${condicoes} editado`);
      await salvarLtcat(page);

      await page.reload();
      await expect(c.responsavelTecnico).toHaveValue(new RegExp(MASSA.responsaveis[1]));
      await expect(c.art).toHaveValue('ART-E2E-123');
      await expect(c.avaliacaoRealizadaEm).toHaveValue('Avaliação editada E2E');
      await expect(c.condicoesOperacionais).toHaveValue(`${condicoes} editado`);
    });
  });

  test('TST678, 681, 682 - Limpar o responsável já preenchido volta a bloquear o Salvar', async ({ page }) => {
    const c = camposReferencias(page);
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });

    await c.responsavelTecnico.click();
    await page.getByRole('button', { description: 'Limpar', exact: true }).click();
    await expect(c.responsavelTecnico).toHaveValue('');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test('TST709, 710, 725, 731, 734, 743, 744 - Equipe: adicionar grava uma linha por membro, na ordem de inclusão', async ({ page }) => {
    await test.step('Salvar a modal sem membro avisa e mantém a modal', async () => {
      await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
      await modalEquipe(page).getByRole('button', { name: 'Salvar', exact: true }).click();
      await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
      await modalEquipe(page).getByRole('button', { name: 'Fechar', exact: true }).click();
    });

    await test.step('Dois membros de uma vez', async () => {
      await adicionarMembros(page, MASSA.equipe.slice(0, 2));
      await expect(page.getByText(MSG.sucesso)).toBeVisible();
      await expect(linhasDaEquipe(page)).toHaveText([new RegExp(MASSA.equipe[0]), new RegExp(MASSA.equipe[1])]);
    });

    await test.step('O terceiro entra no fim', async () => {
      await adicionarMembros(page, [MASSA.equipe[2]]);
      await expect(linhasDaEquipe(page)).toHaveText(MASSA.equipe.slice(0, 3).map((nome) => new RegExp(nome)));
    });
  });

  test('TST732, 733, 738 - Equipe: Salvar e adicionar outro mantém a modal limpa, e repetido junto com um novo não grava nenhum', async ({ page }) => {
    await adicionarMembros(page, [MASSA.equipe[0]], 'Salvar e adicionar outro');
    await expect(modalEquipe(page).getByRole('combobox', { name: /^Membro da equipe/ })).toHaveValue('');

    await marcarMembros(page, MASSA.equipe.slice(0, 2));
    await modalEquipe(page).getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByText(MSG.repetido)).toBeVisible();

    await fecharModalEquipe(page);
    await expect(linhasDaEquipe(page)).toHaveText([new RegExp(MASSA.equipe[0])]);
  });

  test('TST736, 737 - Equipe: membro já adicionado avisa e não entra de novo', async ({ page }) => {
    await adicionarMembros(page, [MASSA.equipe[0]]);
    await adicionarMembros(page, [MASSA.equipe[0]]);

    await expect(page.getByText(MSG.repetido)).toBeVisible();
    await fecharModalEquipe(page);
    await expect(linhasDaEquipe(page)).toHaveText([new RegExp(MASSA.equipe[0])]);
  });

  test('TST739, 740, 742, 760 - Equipe: o quarto membro é bloqueado e, depois de excluir um, entra no fim', async ({ page }) => {
    await adicionarMembros(page, MASSA.equipe.slice(0, 3));

    await test.step('Quarto membro é bloqueado', async () => {
      await adicionarMembros(page, [MASSA.equipe[3]]);
      await expect(page.getByText(MSG.limite)).toBeVisible();
      await fecharModalEquipe(page);
      await expect(linhasDaEquipe(page)).toHaveCount(3);
    });

    await test.step('Depois de excluir um, o novo entra no fim', async () => {
      await excluirMembro(page, MASSA.equipe[0], 'Excluir');
      await adicionarMembros(page, [MASSA.equipe[3]]);
      await expect(linhasDaEquipe(page)).toHaveText(MASSA.equipe.slice(1).map((nome) => new RegExp(nome)));
    });
  });

  test('TST741 - Equipe: quatro membros de uma vez são bloqueados sem gravar nenhum', async ({ page }) => {
    await adicionarMembros(page, MASSA.equipe);

    await expect(page.getByText(MSG.limite)).toBeVisible();
    await fecharModalEquipe(page);
    await expect(linhasDaEquipe(page)).toHaveCount(0);
  });

  test('TST751, 752, 755, 756, 757 - Equipe: excluir pede confirmação, Fechar mantém e Excluir remove', async ({ page }) => {
    await adicionarMembros(page, MASSA.equipe.slice(0, 2));

    await excluirMembro(page, MASSA.equipe[0], 'Fechar');
    await expect(linhasDaEquipe(page)).toHaveCount(2);

    await excluirMembro(page, MASSA.equipe[0], 'Excluir');
    await expect(page.getByText(MSG.excluido)).toBeVisible();
    await expect(linhasDaEquipe(page)).toHaveText([new RegExp(MASSA.equipe[1])]);
  });

  test('TST890 - Modelo de documento não lista modelo inativo nem modelo sem a opção LTCAT', async ({ page }) => {
    const topo = cabecalho(page);
    await escolherOpcao(page, topo.regiao, MASSA.regiao);
    await escolherOpcao(page, topo.unidade, /^711005/);

    await camposReferencias(page).modeloDocumento.click();
    // A lista carrega em etapas: espera o modelo da Unidade antes de conferir os que não podem aparecer
    await expect(page.getByRole('option', { name: new RegExp(`^${MASSA.modeloComAbrangencia}`) })).toBeVisible();
    for (const modelo of MASSA.modelosForaDoLtcat) {
      await expect(page.getByRole('option', { name: new RegExp(`^${modelo}`) })).toHaveCount(0);
    }
  });

  test('TST891 - Modelo de documento lista o corporativo sempre e os demais só nas Unidades da abrangência deles', async ({ page }) => {
    const topo = cabecalho(page);
    const modelo = page.getByRole('option', { name: new RegExp(`^${MASSA.modeloComAbrangencia}`) });
    const corporativo = page.getByRole('option', { name: new RegExp(`^${MASSA.modeloCorporativo}`) });

    for (const { regiao, unidade, lista } of [
      { regiao: MASSA.argentina, unidade: '7003', lista: true },
      { regiao: MASSA.regiao, unidade: '711005', lista: true },
      { regiao: MASSA.regiao, unidade: '711001', lista: false },
    ]) {
      await test.step(`Unidade ${unidade} ${lista ? 'lista' : 'não lista'} o modelo`, async () => {
        await substituirOpcao(page, topo.regiao, regiao);
        await escolherOpcao(page, topo.unidade, new RegExp(`^${unidade}`));

        await camposReferencias(page).modeloDocumento.click();
        // A lista carrega em etapas: em Curitiba, espera o modelo da Região antes de conferir
        if (regiao === MASSA.regiao) await expect(page.getByRole('option', { name: MASSA.modelosDaRegiao[0] })).toBeVisible();
        await expect(corporativo).toBeVisible();
        await expect(modelo).toHaveCount(lista ? 1 : 0);
        await page.keyboard.press('Escape');
      });
    }
  });

  test('TST904, 905 - Vigência com o fim antes do início é bloqueada', async ({ page }) => {
    const c = camposReferencias(page);
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });

    await digitarData(c.vigenciaInicio, '31/12/2026');
    await digitarData(c.vigenciaFim, '01/01/2026');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(MSG.fimMenor)).toBeVisible();
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test('SEM-ID - Vigência com o início alterado para depois do fim é bloqueada', async ({ page }) => {
    const c = camposReferencias(page);
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
    await digitarData(c.vigenciaInicio, '01/01/2026');
    await digitarData(c.vigenciaFim, '31/12/2026');

    await digitarData(c.vigenciaInicio, '01/01/2027');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(MSG.fimMenor)).toBeVisible();
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test('SEM-ID - Vigência com data inválida não grava', async ({ page }) => {
    const c = camposReferencias(page);
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });

    await digitarData(c.vigenciaInicio, '31/02/2026');
    // A máscara engole o último dígito de uma data inexistente
    await expect(c.vigenciaInicio).toHaveValue('31/02/202');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    // A tela só marca o campo em vermelho: não aparece mensagem nem o toast de salvo
    await expect(page.getByText('Registro salvo com sucesso')).toBeHidden();
    await expect(page).not.toHaveURL(/idkey=/);
    await expect(c.vigenciaInicio).toHaveValue('31/02/202');
  });

  for (const { tst, preenchida } of [
    { tst: '906', preenchida: 'início' },
    { tst: '907', preenchida: 'fim' },
  ]) {
    test(`TST${tst} - Salvar só com a data de ${preenchida} da vigência é bloqueado`, async ({ page }) => {
      const c = camposReferencias(page);
      await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}`, exceto: 'Vigência do laudo' });

      const data = preenchida === 'início' ? c.vigenciaInicio : c.vigenciaFim;
      await data.fill('01/01/2026');
      await data.press('Tab');
      await page.getByRole('button', { name: 'Salvar', exact: true }).click();

      await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
      await expect(page).not.toHaveURL(/idkey=/);
    });
  }

  test('TST911, 912, 915, 940, 942, 960, 962, 971, 991, 993, 999, 1021, 1022 - Modelo, vigência, opções do laudo e expostos salvos permanecem ao recarregar e a edição também é gravada', async ({ page }) => {
    const c = camposReferencias(page);
    const mulheres = page.getByRole('textbox', { name: /^Expostos - Mulheres/ });
    const homens = page.getByRole('textbox', { name: /^Expostos - Homens/ });
    const pcds = page.getByRole('textbox', { name: /^Expostos - PCDs/ });
    const total = totalDeExpostos(page);

    await test.step('Escolhe o modelo, marca as opções, preenche os expostos e salva', async () => {
      await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
      await substituirOpcao(page, c.modeloDocumento, MASSA.modelosDaRegiao[0]);
      for (const opcao of OPCOES_DO_LAUDO) await alternarOpcaoDoLaudo(page, opcao, true);
      await mulheres.fill('3');
      // 10 dígitos é o limite da EF; a API já recusou esse valor (erro 400)
      await homens.fill('9999999999');
      await pcds.fill('1');
      await total.fill('25');
      await salvarLtcat(page);
    });

    await test.step('Recarregar mantém tudo', async () => {
      await page.reload();
      await expect(c.modeloDocumento).toHaveValue(MASSA.modelosDaRegiao[0]);
      await expect(c.vigenciaInicio).toHaveValue(LTCAT_MINIMO.vigencia.inicio);
      await expect(c.vigenciaFim).toHaveValue(LTCAT_MINIMO.vigencia.fim);
      for (const opcao of OPCOES_DO_LAUDO) await expect(opcaoDoLaudo(page, opcao)).toBeChecked();
      await expect(mulheres).toHaveValue('3');
      await expect(homens).toHaveValue('9999999999');
      await expect(pcds).toHaveValue('1');
      await expect(total).toHaveValue('25');
    });

    await test.step('Editar, salvar e recarregar grava as alterações', async () => {
      await substituirOpcao(page, c.modeloDocumento, MASSA.modelosDaRegiao[1]);
      await c.vigenciaFim.fill('30/11/2026');
      await c.vigenciaFim.press('Tab');
      await alternarOpcaoDoLaudo(page, OPCOES_DO_LAUDO[0], false);
      await redigitar(mulheres, '4');
      await redigitar(homens, '');
      await salvarLtcat(page);

      await page.reload();
      await expect(c.modeloDocumento).toHaveValue(MASSA.modelosDaRegiao[1]);
      await expect(c.vigenciaFim).toHaveValue('30/11/2026');
      await expect(opcaoDoLaudo(page, OPCOES_DO_LAUDO[0])).not.toBeChecked();
      await expect(opcaoDoLaudo(page, OPCOES_DO_LAUDO[1])).toBeChecked();
      await expect(mulheres).toHaveValue('4');
      await expect(homens).toHaveValue('');
      await expect(pcds).toHaveValue('1');
    });
  });

  test('TST920, 922, 923, 924, 925 - Incluir histórico de revisões só habilita com revisão e desmarca quando a revisão é excluída', async ({ page }) => {
    const historico = opcaoDoLaudo(page, HISTORICO_NO_LAUDO);
    const m = modalRevisoes(page);
    await expect(historico).toBeDisabled();

    await test.step('Com uma revisão, a opção habilita e pode ser marcada', async () => {
      await abrirRevisoes(page);
      await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });
      await expect(m.linhas).toHaveCount(1);
      await m.salvar.click();
      await expect(m.modal).toBeHidden();

      await expect(historico).toBeEnabled();
      await alternarOpcaoDoLaudo(page, HISTORICO_NO_LAUDO, true);
      await expect(historico).toBeChecked();
    });

    await test.step('Sem revisão, a opção volta desmarcada e bloqueada', async () => {
      await abrirRevisoes(page);
      await m.linhas.getByRole('button').filter({ hasText: 'delete_outline' }).click();
      await responderConfirmacao(page, 'Deseja realmente excluir este item?', 'Excluir');
      await expect(m.linhas).toHaveCount(0);
      await m.salvar.click();
      await expect(m.modal).toBeHidden();

      await expect(historico).not.toBeChecked();
      await expect(historico).toBeDisabled();
    });
  });

  test('SEM-ID - Estado inicial do cadastro novo: campos em branco, opções desmarcadas e histórico bloqueado', async ({ page }) => {
    const c = camposReferencias(page);

    for (const campo of [c.art, c.avaliacaoRealizadaEm, c.condicoesOperacionais, c.vigenciaInicio, c.vigenciaFim]) {
      await expect(campo).toHaveValue('');
    }
    for (const rotulo of [/^Expostos - Mulheres/, /^Expostos - Homens/, /^Expostos - PCDs/, /^Total de expostos/]) {
      await expect(page.getByRole('textbox', { name: rotulo })).toHaveValue('');
    }
    for (const opcao of OPCOES_DO_LAUDO) await expect(opcaoDoLaudo(page, opcao)).not.toBeChecked();
    await expect(opcaoDoLaudo(page, HISTORICO_NO_LAUDO)).not.toBeChecked();
    await expect(opcaoDoLaudo(page, HISTORICO_NO_LAUDO)).toBeDisabled();
  });

  test('SEM-ID - Carregar expostos só funciona com Data base e Hierarquia 1 preenchidas', async ({ page }) => {
    // O ícone bloqueado só fica cinza (sem aria-disabled nem papel de botão): confere pelo efeito do clique.
    // Data base sem GHE vigente: liberado, o clique troca o total por 0
    const topo = cabecalho(page);
    const total = totalDeExpostos(page);
    await total.fill('99');

    await test.step('Sem Data base e sem Hierarquia 1', async () => {
      await carregarExpostos(page);
      await expect(total).toHaveValue('99');
    });

    await test.step('Só com Data base', async () => {
      await topo.dataBase.fill('01/01/1950');
      await topo.dataBase.press('Tab');
      await carregarExpostos(page);
      await expect(total).toHaveValue('99');
    });

    await test.step('Só com Hierarquia 1', async () => {
      await redigitar(topo.dataBase, '');
      await topo.dataBase.press('Tab');
      await expect(topo.dataBase).toHaveValue('');
      await escolherOpcao(page, topo.regiao, MASSA.regiao);
      await carregarExpostos(page);
      await expect(total).toHaveValue('99');
    });

    await test.step('Com as duas', async () => {
      await topo.dataBase.fill('01/01/1950');
      await topo.dataBase.press('Tab');
      await carregarExpostos(page);
      await expect(total).toHaveValue('0');
    });
  });

  test('SEM-ID - Carregar expostos sem GHE vigente na data base troca o total por 0 e deixa editar', async ({ page }) => {
    const topo = cabecalho(page);
    const total = totalDeExpostos(page);
    await escolherOpcao(page, topo.regiao, MASSA.regiao);
    await topo.dataBase.fill('01/01/1950');
    await topo.dataBase.press('Tab');
    await total.fill('99');

    await carregarExpostos(page);
    await expect(total).toHaveValue('0');

    await redigitar(total, '12');
    await expect(total).toHaveValue('12');
  });

  test('SEM-ID - Equipe: excluir um membro já salvo grava a exclusão', async ({ page }) => {
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
    await adicionarMembros(page, MASSA.equipe.slice(0, 2));
    await salvarLtcat(page);
    await page.reload();
    await expect(linhasDaEquipe(page)).toHaveCount(2);

    await excluirMembro(page, MASSA.equipe[0], 'Excluir');
    await salvarLtcat(page);
    await page.reload();

    await expect(linhasDaEquipe(page)).toHaveText([new RegExp(MASSA.equipe[1])]);
  });

  test('SEM-ID - Incluir histórico de revisões marcado permanece ao salvar e recarregar', async ({ page }) => {
    const historico = opcaoDoLaudo(page, HISTORICO_NO_LAUDO);
    const m = modalRevisoes(page);
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
    await abrirRevisoes(page);
    await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });
    await m.salvar.click();
    await expect(m.modal).toBeHidden();
    await alternarOpcaoDoLaudo(page, HISTORICO_NO_LAUDO, true);
    await salvarLtcat(page);

    await page.reload();
    await expect(historico).toBeChecked();
    await expect(historico).toBeEnabled();
    await abrirRevisoes(page);
    await expect(m.linhas).toHaveCount(1);
    await expect(m.linhas).toContainText('Motivo E2E');
  });

  test('SEM-ID - Salvar na aba Configurações com obrigatório pendente em Referências volta para Referências sem gravar', async ({ page }) => {
    const c = camposReferencias(page);
    await preencherObrigatorios(page, { condicoes: '', exceto: 'Condições operacionais' });
    await page.getByRole('tab', { name: 'Configurações', exact: true }).click();

    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Referências', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(c.avaliacaoRealizadaEm).toHaveValue(LTCAT_MINIMO.avaliacao);
    await expect(c.vigenciaInicio).toHaveValue(LTCAT_MINIMO.vigencia.inicio);
    await expect(c.condicoesOperacionais).toHaveValue('');
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test('SEM-ID - Alterar Incluir GHEs sem riscos: Não mantém o total e Sim recalcula', async ({ page }) => {
    const topo = cabecalho(page);
    const total = totalDeExpostos(page);
    const semRiscos = page.getByRole('checkbox', { name: 'Incluir GHEs sem riscos', exact: true });
    const pergunta = 'Deseja atualizar a informação de "Total de expostos"?';
    await escolherOpcao(page, topo.regiao, MASSA.regiao);
    // Sem GHE vigente na data base: recalcular dá 0
    await topo.dataBase.fill('01/01/1950');
    await topo.dataBase.press('Tab');
    await total.fill('99');

    const alternar = async (resposta: 'Não' | 'Sim') => {
      await page.getByRole('tab', { name: 'Configurações', exact: true }).click();
      const antes = await semRiscos.isChecked();
      await page.getByRole('tabpanel', { name: 'Configurações' }).getByText('Incluir GHEs sem riscos', { exact: true }).click();
      await responderConfirmacao(page, pergunta, resposta);
      await expect(semRiscos).toBeChecked({ checked: !antes });
      await page.getByRole('tab', { name: 'Referências', exact: true }).click();
    };

    await test.step('Responder Não muda a opção e mantém o total', async () => {
      await alternar('Não');
      await expect(total).toHaveValue('99');
    });

    await test.step('Responder Sim muda a opção e recalcula o total', async () => {
      await alternar('Sim');
      await expect(total).toHaveValue('0');
    });
  });

  // Massa: Unidade só com 3 GHEs com risco: A (10 expostos) e C (15) vigentes na data base, B (5) fora da vigência
  test.fixme('SEM-ID - Carregar expostos soma só os GHEs vigentes na data base (10 + 15 = 25)', async () => {});
  // Massa: a mesma Unidade com mais um GHE vigente e sem risco
  test.fixme('SEM-ID - Carregar expostos só conta GHE sem risco com Incluir GHEs sem riscos marcado', async () => {});
  test.fixme('SEM-ID - Carregar expostos com GHE selecionado no LTCAT conta só o selecionado', async () => {});
});

function modalEquipe(page: Page) {
  return page.getByRole('dialog').filter({ hasText: 'Adicionar equipe' });
}

function linhasDaEquipe(page: Page) {
  return page.getByRole('tabpanel', { name: 'Referências' }).getByRole('table').getByRole('row')
    .filter({ has: page.getByRole('cell') })
    .filter({ hasNotText: 'Sem registros para listar.' });
}

function opcaoDoLaudo(page: Page, opcao: string) {
  return page.getByRole('checkbox', { name: opcao });
}

/** A linha do layout cobre o input e intercepta o check(): clica no texto da opção */
async function alternarOpcaoDoLaudo(page: Page, opcao: string, marcada: boolean) {
  await page.getByRole('tabpanel', { name: 'Referências' }).getByText(opcao, { exact: true }).click();
  await expect(opcaoDoLaudo(page, opcao)).toBeChecked({ checked: marcada });
}

/** Nos campos numéricos o fill() sobre um valor já existente concatena (3 vira 43): apaga e digita como o usuário */
async function redigitar(campo: Locator, valor: string) {
  await campo.click();
  await campo.selectText();
  await campo.press('Backspace');
  if (valor) await campo.pressSequentially(valor);
}

function totalDeExpostos(page: Page) {
  return page.getByRole('textbox', { name: /^Total de expostos/ });
}

async function carregarExpostos(page: Page) {
  // O recarregar é um ícone aria-hidden, sem role de botão nem de img
  await page.getByRole('tabpanel', { name: 'Referências' }).getByText('autorenew', { exact: true }).click();
}

/** Não confere o resultado: cada teste confere o seu */
async function adicionarMembros(page: Page, nomes: string[], botao: 'Salvar' | 'Salvar e adicionar outro' = 'Salvar') {
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await marcarMembros(page, nomes);
  await modalEquipe(page).getByRole('button', { name: botao, exact: true }).click();
}

async function marcarMembros(page: Page, nomes: string[]) {
  const membros = modalEquipe(page).getByRole('combobox', { name: /^Membro da equipe/ });

  for (const nome of nomes) {
    await membros.click();
    await membros.fill('');
    await membros.pressSequentially(nome);
    await page.getByRole('option', { name: new RegExp(nome) }).click();
  }
  // O painel do multiselect fica aberto depois de marcar
  await page.keyboard.press('Escape');
}

/** Quando o Salvar é recusado (repetido, limite), a modal continua aberta */
async function fecharModalEquipe(page: Page) {
  await modalEquipe(page).getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(modalEquipe(page)).toBeHidden();
}

async function excluirMembro(page: Page, nome: string, resposta: 'Excluir' | 'Fechar') {
  // A lixeira é o único botão da linha
  await linhasDaEquipe(page).filter({ hasText: nome }).getByRole('button').click();
  await responderConfirmacao(page, 'Deseja realmente excluir este item?', resposta);
}
