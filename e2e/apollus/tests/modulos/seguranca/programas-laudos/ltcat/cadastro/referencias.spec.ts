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

// Profissionais da base E2E (Programas e laudos + Responsável técnico)
const PROFISSIONAL = {
  ataide: { cpf: '211.576.325-48', nome: 'Ataíde Soares Pina', registro: '55555555555555555555' },
  maria: { cpf: '834.396.010-64', nome: 'Maria Alice Testes Valendo Real', registro: 'CRM25636-9' },
};
const NENHUM_REGISTRO = 'Nenhum registro encontrado.';
const MSG_SAIR = 'Existem informações que não foram salvas. Deseja salvá-las antes de sair?';
const MSG_DUPLICAR = 'Você deseja criar um novo LTCAT duplicando os dados deste cadastro?';
const MSG_CONCORRENCIA = 'Os dados foram atualizados por outro usuário. Favor visualizar novamente o registro.';
// Valores no limite de cada campo, com acento, caractere especial e (em Condições) quebra de linha
const NO_LIMITE = {
  art: 'ART-2026/0001 Çãé #@!% abcdefg',
  avaliacao: 'Avaliação em campo Çãé #@!% '.padEnd(50, 'x'),
  condicoes: 'Condições Çãé #@!%\nsegunda linha\n'.padEnd(1000, 'y'),
};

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

  test('TST663, 664, 691, 769, 770, 772, 773, 784, 785, 787, 837, 838, 839, 859 - Responsável, equipe, ART e textos salvos permanecem ao recarregar e a edição também é gravada', async ({ page }) => {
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

    await test.step('Editar a ART já salva grava o novo valor', async () => {
      await c.art.fill('ART-E2E-456');
      await salvarLtcat(page);
      await page.reload();
      await expect(c.art).toHaveValue('ART-E2E-456');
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

  test('TST905 - Vigência com o fim antes do início é bloqueada', async ({ page }) => {
    const c = camposReferencias(page);
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });

    await digitarData(c.vigenciaInicio, '31/12/2026');
    await digitarData(c.vigenciaFim, '01/01/2026');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(MSG.fimMenor)).toBeVisible();
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test('TST904 - Vigência com o início alterado para depois do fim é bloqueada', async ({ page }) => {
    const c = camposReferencias(page);
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
    await digitarData(c.vigenciaInicio, '01/01/2026');
    await digitarData(c.vigenciaFim, '31/12/2026');

    await digitarData(c.vigenciaInicio, '01/01/2027');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(MSG.fimMenor)).toBeVisible();
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test('TST908 - Vigência com data inválida não grava', async ({ page }) => {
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

  test('TST911, 912, 915, 942, 960, 962, 971, 991, 993, 999, 1021, 1022 - Modelo, vigência, opções do laudo e expostos salvos permanecem ao recarregar e a edição também é gravada', async ({ page }) => {
    const c = camposReferencias(page);
    const mulheres = page.getByRole('textbox', { name: /^Expostos - Mulheres/ });
    const homens = page.getByRole('textbox', { name: /^Expostos - Homens/ });
    const pcds = page.getByRole('textbox', { name: /^Expostos - PCDs/ });
    const total = totalDeExpostos(page);

    await test.step('Escolhe o modelo, marca as opções, preenche os expostos e salva', async () => {
      await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
      await substituirOpcao(page, c.modeloDocumento, MASSA.modelosDaRegiao[0]);
      for (const opcao of OPCOES_DO_LAUDO) await alternarOpcaoDoLaudo(page, opcao, true);
      // 10 dígitos é o limite da EF
      await mulheres.fill('9999999999');
      await homens.fill('3');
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
      await expect(mulheres).toHaveValue('9999999999');
      await expect(homens).toHaveValue('3');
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
      await redigitar(pcds, '20');
      await salvarLtcat(page);

      await page.reload();
      await expect(c.modeloDocumento).toHaveValue(MASSA.modelosDaRegiao[1]);
      await expect(c.vigenciaFim).toHaveValue('30/11/2026');
      await expect(opcaoDoLaudo(page, OPCOES_DO_LAUDO[0])).not.toBeChecked();
      await expect(opcaoDoLaudo(page, OPCOES_DO_LAUDO[1])).toBeChecked();
      await expect(mulheres).toHaveValue('4');
      await expect(homens).toHaveValue('');
      await expect(pcds).toHaveValue('20');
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

  test('TST647, 649, 799, 871, 913, 916, 918, 945, 976, 1009 - Estado inicial do cadastro novo: campos em branco, opções desmarcadas e histórico bloqueado', async ({ page }) => {
    const c = camposReferencias(page);

    for (const campo of [c.responsavelTecnico, c.modeloDocumento, c.art, c.avaliacaoRealizadaEm, c.condicoesOperacionais, c.vigenciaInicio, c.vigenciaFim]) {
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
    // O ícone bloqueado só fica cinza (sem aria-disabled nem papel de botão): confere que o clique não pede a contagem
    const topo = cabecalho(page);
    const total = totalDeExpostos(page);
    const contagens: string[] = [];
    page.on('request', (pedido) => {
      if (pedido.url().includes('/count_expostos')) contagens.push(pedido.url());
    });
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

    await test.step('Com as duas: pede a contagem uma vez só', async () => {
      await topo.dataBase.fill('01/01/1950');
      await topo.dataBase.press('Tab');
      const pedido = page.waitForRequest(/\/count_expostos/);
      await carregarExpostos(page);
      await pedido;
      await expect(total).toHaveValue('0');
      // As requisições saem em ordem: se um clique bloqueado tivesse pedido a contagem, ela teria vindo antes desta
      expect(contagens).toHaveLength(1);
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

  test('TST926 - Incluir histórico de revisões marcado permanece ao salvar e recarregar', async ({ page }) => {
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

  test('TST658, 665-673, 675 - Responsável técnico: opção com CPF, nome e registro, busca e ordem alfabética', async ({ page }) => {
    const campo = camposReferencias(page).responsavelTecnico;
    const { maria } = PROFISSIONAL;
    await campo.click();
    await expect(page.getByRole('option').first()).toBeVisible();

    await test.step('Opção "CPF - Nome - Registro" em ordem alfabética de nome', async () => {
      const opcoes = (await page.getByRole('option').allInnerTexts()).map((o) => o.trim());
      expect(opcoes).toContain(`${maria.cpf} - ${maria.nome} - ${maria.registro}`);
      const nomes = opcoes.map((o) => o.split(' - ')[1]);
      expect(nomes).toEqual([...nomes].sort(porNome));
    });

    await test.step('Busca por CPF, parte do CPF, nome, parte do nome, caixa diferente e registro', async () => {
      for (const termo of [maria.cpf, '834.396', maria.nome, 'Alice Testes', 'MARIA ALICE', maria.registro]) {
        await buscarNaLista(campo, termo);
        await expect.soft(page.getByRole('option').filter({ hasText: maria.nome }), `termo "${termo}"`).toHaveCount(1);
      }
      await buscarNaLista(campo, 'zzzzqq');
      await expect(page.getByRole('option')).toHaveText([NENHUM_REGISTRO]);
    });
  });

  test('TST712, 716-721, 746, 747 - Equipe: busca, ordem por nome e grid só com CPF - Nome', async ({ page }) => {
    const { maria } = PROFISSIONAL;
    const membros = modalEquipe(page).getByRole('combobox', { name: /^Membro da equipe/ });
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await membros.click();
    await expect(page.getByRole('option').first()).toBeVisible();

    await test.step('Opções "CPF - Nome" em ordem alfabética de nome', async () => {
      const opcoes = (await page.getByRole('option').allInnerTexts()).map((o) => o.trim());
      for (const opcao of opcoes) expect(opcao).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2} - .+/);
      const nomes = opcoes.map((o) => o.split(' - ')[1]);
      expect(nomes).toEqual([...nomes].sort(porNome));
    });

    await test.step('Busca por CPF, parte do CPF, nome, parte do nome e caixa diferente', async () => {
      for (const termo of [maria.cpf, '834.396', maria.nome, 'Alice Testes', 'MARIA ALICE']) {
        await buscarNaLista(membros, termo);
        await expect.soft(page.getByRole('option').filter({ hasText: maria.nome }), `termo "${termo}"`).toHaveCount(1);
      }
      await buscarNaLista(membros, 'zzzzqq');
      await expect(page.getByRole('option')).toHaveText([NENHUM_REGISTRO]);
    });

    await test.step('No grid aparece só CPF - Nome', async () => {
      await buscarNaLista(membros, maria.nome);
      await page.getByRole('option', { name: new RegExp(maria.nome) }).click();
      await page.keyboard.press('Escape');
      await modalEquipe(page).getByRole('button', { name: 'Salvar', exact: true }).click();
      // A linha tem uma célula só, com o texto e a lixeira
      await expect(linhasDaEquipe(page)).toContainText(`${maria.cpf} - ${maria.nome}`);
      await expect(linhasDaEquipe(page)).not.toContainText(maria.registro);
    });
  });

  test('TST683, 684 - Limpar o responsável, escolher outro e salvar grava só o último', async ({ page }) => {
    const campo = camposReferencias(page).responsavelTecnico;
    const { ataide, maria } = PROFISSIONAL;
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
    await substituirOpcao(page, campo, new RegExp(ataide.nome));

    await substituirOpcao(page, campo, new RegExp(maria.nome));
    await salvarLtcat(page);
    await page.reload();

    await expect(campo).toHaveValue(new RegExp(maria.nome));
    await expect(campo).not.toHaveValue(new RegExp(ataide.nome));
  });

  test('TST775-777, 780, 783, 796, 819, 826-829, 850, 855, 856, 858, 861, 863, 882 - Limites de ART, Avaliação e Condições ao digitar, colar e salvar', async ({ page }) => {
    const c = camposReferencias(page);
    const campos = [
      { nome: 'ART', campo: c.art, valor: NO_LIMITE.art },
      { nome: 'Avaliação', campo: c.avaliacaoRealizadaEm, valor: NO_LIMITE.avaliacao },
      { nome: 'Condições operacionais', campo: c.condicoesOperacionais, valor: NO_LIMITE.condicoes },
    ];
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });

    for (const { nome, campo, valor } of campos) {
      await test.step(`${nome}: digitar ou colar 1 caractere a mais não passa de ${valor.length}`, async () => {
        await campo.fill(valor);
        await campo.press('End');
        await page.keyboard.type('X');
        await expect(campo).toHaveValue(valor);
        await campo.fill('');
        await campo.click();
        await page.keyboard.insertText(`${valor}X`);
        await expect(campo).toHaveValue(valor);
      });
    }

    await test.step('Salvar no limite e recarregar mantém os textos', async () => {
      await salvarLtcat(page);
      await page.reload();
      for (const { campo, valor } of campos) await expect(campo).toHaveValue(valor);
    });

    await test.step('Limpar a ART, salvar e recarregar deixa vazia', async () => {
      await c.art.fill('');
      await salvarLtcat(page);
      await page.reload();
      await expect(c.art).toHaveValue('');
    });
  });

  test('TST854 - Condições operacionais só com espaços bloqueia como obrigatório', async ({ page }) => {
    await preencherObrigatorios(page, { condicoes: '     ' });
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();

    await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
    await expect(page).not.toHaveURL(/idkey=/);
  });

  test('TST947-955, 979-986, 1011-1019, 1023 - Expostos aceitam só números, zero salva e PCDs apagado fica vazio', async ({ page }) => {
    const campos = ['Mulheres', 'Homens', 'PCDs'].map((nome) => ({ nome, campo: page.getByRole('textbox', { name: new RegExp(`^Expostos - ${nome}`) }) }));
    const pcds = campos[2].campo;

    for (const { nome, campo } of campos) {
      await test.step(`${nome}: letras, símbolos, negativo, decimal e 11 dígitos`, async () => {
        for (const entrada of ['abc', '@#$%', '-5', '1.5', '1,5', '12345678901']) {
          await redigitar(campo, entrada);
          await expect.soft(campo, `entrada "${entrada}"`).toHaveValue(/^\d{0,10}$/);
        }
      });
    }

    await test.step('Zero salva e continua 0 ao recarregar', async () => {
      await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
      for (const { campo } of campos) await redigitar(campo, '0');
      await salvarLtcat(page);
      await page.reload();
      for (const { campo } of campos) await expect(campo).toHaveValue('0');
    });

    await test.step('Apagar o PCDs salvo, salvar e recarregar deixa vazio', async () => {
      await redigitar(pcds, '');
      await salvarLtcat(page);
      await page.reload();
      await expect(pcds).toHaveValue('');
    });
  });

  test('TST706, 726, 758, 759 - Modal de equipe: desmarcar, fechar sem salvar e excluir até esvaziar', async ({ page }) => {
    const [primeiro, segundo, terceiro] = MASSA.equipe;
    const membros = modalEquipe(page).getByRole('combobox', { name: /^Membro da equipe/ });

    await test.step('Desmarcar um dos dois membros grava só o outro', async () => {
      await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
      await marcarMembros(page, [primeiro, segundo]);
      await marcarMembros(page, [primeiro]);
      await modalEquipe(page).getByRole('button', { name: 'Salvar', exact: true }).click();
      await expect(linhasDaEquipe(page)).toHaveText([new RegExp(segundo)]);
    });

    await test.step('Fechar sem salvar não grava e a modal reabre limpa', async () => {
      await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
      await marcarMembros(page, [terceiro]);
      await fecharModalEquipe(page);
      await expect(linhasDaEquipe(page)).toHaveText([new RegExp(segundo)]);
      await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
      await expect(membros).toHaveValue('');
      await fecharModalEquipe(page);
    });

    await test.step('Excluir o último e depois o único deixa o grid vazio', async () => {
      await adicionarMembros(page, [terceiro]);
      await expect(linhasDaEquipe(page)).toHaveCount(2);
      await excluirMembro(page, terceiro, 'Excluir');
      await excluirMembro(page, segundo, 'Excluir');
      await expect(linhasDaEquipe(page)).toHaveCount(0);
      await expect(page.getByRole('tabpanel', { name: 'Referências' }).getByText('Sem registros para listar.')).toBeVisible();
    });
  });

  test('TST789, 790, 876, 935, 965, 1000, 1039 - Alterações não salvas sobrevivem à troca de aba e Sair sem salvar descarta', async ({ page }) => {
    const c = camposReferencias(page);
    const mulheres = page.getByRole('textbox', { name: /^Expostos - Mulheres/ });
    await preencherObrigatorios(page, { condicoes: `E2E LTCAT ${sufixoUnico()}` });
    await c.art.fill('ART-ORIGINAL');
    await mulheres.fill('5');
    await salvarLtcat(page);
    const endereco = page.url();

    await test.step('Altera, troca de aba e volta: os valores continuam', async () => {
      await c.art.fill('ART-ALTERADA');
      await redigitar(mulheres, '7');
      await page.getByRole('tab', { name: 'Configurações', exact: true }).click();
      await page.getByRole('tab', { name: 'Referências', exact: true }).click();
      await expect(c.art).toHaveValue('ART-ALTERADA');
      await expect(mulheres).toHaveValue('7');
    });

    await test.step('Voltar pergunta e Sair sem salvar descarta', async () => {
      await page.getByRole('button', { name: 'Voltar', exact: true }).click();
      await expect(page.getByText(MSG_SAIR, { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Sair sem salvar', exact: true }).click();
      await expect(page).not.toHaveURL(/cadastro/);

      await page.goto(endereco);
      await expect(c.art).toHaveValue('ART-ORIGINAL');
      await expect(mulheres).toHaveValue('5');
    });
  });

  test('TST877, 1030 - Duplicar copia Referências e deixa em branco hierarquias, GHE, data base, vigência e histórico', async ({ page }) => {
    const c = camposReferencias(page);
    const topo = cabecalho(page);
    const expostos = ['Mulheres', 'Homens', 'PCDs'].map((nome) => page.getByRole('textbox', { name: new RegExp(`^Expostos - ${nome}`) }));
    const condicoes = `E2E LTCAT ${sufixoUnico()}`;

    await test.step('Salva um LTCAT completo, com revisão', async () => {
      await preencherObrigatorios(page, { condicoes });
      await substituirOpcao(page, c.responsavelTecnico, new RegExp(PROFISSIONAL.ataide.nome));
      await adicionarMembros(page, MASSA.equipe.slice(0, 2));
      await c.art.fill('ART-DUPLICAR');
      await substituirOpcao(page, c.modeloDocumento, MASSA.modelosDaRegiao[0]);
      await alternarOpcaoDoLaudo(page, OPCOES_DO_LAUDO[0], true);
      for (const [i, campo] of expostos.entries()) await campo.fill(String(i + 1));
      await abrirRevisoes(page);
      await adicionarRevisao(page, { versao: '1', motivo: 'Motivo E2E' });
      await modalRevisoes(page).salvar.click();
      await alternarOpcaoDoLaudo(page, HISTORICO_NO_LAUDO, true);
      await salvarLtcat(page);
    });

    await page.getByRole('button', { name: 'Duplicar', exact: true }).click();
    await responderConfirmacao(page, MSG_DUPLICAR, 'Sim');

    await test.step('Copia responsável, equipe, textos, modelo, opções e expostos', async () => {
      await expect(c.responsavelTecnico).toHaveValue(new RegExp(PROFISSIONAL.ataide.nome));
      await expect(linhasDaEquipe(page)).toHaveText([new RegExp(MASSA.equipe[0]), new RegExp(MASSA.equipe[1])]);
      await expect(c.art).toHaveValue('ART-DUPLICAR');
      await expect(c.avaliacaoRealizadaEm).toHaveValue(LTCAT_MINIMO.avaliacao);
      await expect(c.condicoesOperacionais).toHaveValue(condicoes);
      await expect(c.modeloDocumento).toHaveValue(MASSA.modelosDaRegiao[0]);
      await expect(opcaoDoLaudo(page, OPCOES_DO_LAUDO[0])).toBeChecked();
      for (const [i, campo] of expostos.entries()) await expect(campo).toHaveValue(String(i + 1));
    });

    await test.step('Deixa em branco hierarquias, GHE, data base, vigência e histórico', async () => {
      for (const campo of [topo.regiao, topo.unidade, topo.setor, topo.ghe, topo.dataBase, c.vigenciaInicio, c.vigenciaFim]) {
        await expect.soft(campo).toHaveValue('');
      }
      await expect(opcaoDoLaudo(page, HISTORICO_NO_LAUDO)).not.toBeChecked();
      await expect(opcaoDoLaudo(page, HISTORICO_NO_LAUDO)).toBeDisabled();
    });
  });

  test('TST892, 893, 896, 897 - Modelo de documento: código e descrição, busca pelos dois e ordem pelo código', async ({ page }) => {
    const modelo = camposReferencias(page).modeloDocumento;
    const [comCodigoNumerico] = MASSA.modelosDaRegiao;
    await escolherOpcao(page, cabecalho(page).regiao, MASSA.regiao);
    await modelo.click();
    await expect(page.getByRole('option', { name: comCodigoNumerico })).toBeVisible();

    await test.step('Opções "código - descrição" em ordem do código', async () => {
      const opcoes = (await page.getByRole('option').allInnerTexts()).map((o) => o.trim());
      for (const opcao of opcoes) expect(opcao).toMatch(/^.+ - .+$/);
      const codigos = opcoes.map((o) => o.split(' - ')[0]);
      // Ordem textual do código: "0006" antes de "0teste fa" e de "1233" (não é numérica)
      expect(codigos).toEqual([...codigos].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    });

    await test.step('Busca pelo código e pela descrição', async () => {
      const [codigo, descricao] = comCodigoNumerico.split(' - ');
      for (const termo of [codigo, descricao]) {
        await buscarNaLista(modelo, termo);
        await expect.soft(page.getByRole('option', { name: comCodigoNumerico }), `termo "${termo}"`).toBeVisible();
      }
    });
  });

  test('TST880, 1033 - Salvar o mesmo LTCAT em duas páginas avisa a segunda e mantém o primeiro valor', async ({ page }) => {
    const c = camposReferencias(page);
    const condicoes = `E2E LTCAT ${sufixoUnico()}`;
    await preencherObrigatorios(page, { condicoes });
    await salvarLtcat(page);

    const segunda = await page.context().newPage();
    await segunda.goto(page.url());
    const c2 = camposReferencias(segunda);
    await expect(c2.condicoesOperacionais).toHaveValue(condicoes);

    await c.art.fill('ART-PRIMEIRA');
    await salvarLtcat(page);

    await c2.art.fill('ART-SEGUNDA');
    await segunda.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(segunda.getByText(MSG_CONCORRENCIA, { exact: true })).toBeVisible();

    await page.reload();
    await expect(c.art).toHaveValue('ART-PRIMEIRA');
    await segunda.close();
  });

  // Massa: Unidade só com 3 GHEs com risco: A (10 expostos) e C (15) vigentes na data base, B (5) fora da vigência
  test.fixme('SEM-ID - Carregar expostos soma só os GHEs vigentes na data base (10 + 15 = 25)', async () => {});
  // Massa: a mesma Unidade com mais um GHE vigente e sem risco
  test.fixme('SEM-ID - Carregar expostos só conta GHE sem risco com Incluir GHEs sem riscos marcado', async () => {});
  test.fixme('SEM-ID - Carregar expostos com GHE selecionado no LTCAT conta só o selecionado', async () => {});
});

function porNome(a: string, b: string) {
  return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
}

/** Limpa o texto e digita como o usuário (o autocomplete filtra a cada tecla) */
async function buscarNaLista(combo: Locator, termo: string) {
  await combo.fill('');
  await combo.pressSequentially(termo);
}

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
