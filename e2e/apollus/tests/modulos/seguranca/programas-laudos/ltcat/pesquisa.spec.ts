import { expect, test, type Locator, type Page } from '@playwright/test';
import { sufixoUnico } from '../../../../../support/dados';
import {
  abrirMenuDaLinha,
  botao,
  campo,
  campoAno,
  escolherOpcoes,
  limparFiltros,
  linhas,
  pesquisar,
} from '../../../../../support/componentes/pesquisa';
import {
  abrirNovoLtcat,
  camposReferencias,
  digitarData,
  LTCAT_MINIMO,
  preencherObrigatorios,
  salvarLtcat,
} from '../../../../../support/seguranca/programas-laudos/ltcat';

// Massa base fixa da base E2E
const MASSA = {
  regiao: '71 - 71-CURITIBA',
  outraRegiao: '70 - Piratininga',
  unidade: '711001 - FÁBRICA CURITIBA',
  outraUnidade: '711005 - ADM CURITIBA',
  setor: '100110910211 - 100110910211-ENG.QUALIDADE NOVOS PROJETOS WET',
};

const MSG_CAMPOS_OBRIGATORIOS = 'Existem um ou mais campos obrigatórios que não foram preenchidos.';
const SEM_REGISTROS = 'Sem registros para listar.';
const NENHUM_REGISTRO = 'Nenhum registro encontrado.';
const ANO_ATUAL = new Date().getFullYear();
const ANO_SEM_LTCAT = ANO_ATUAL + 10;
const COLUNAS = ['Região', 'Unidade', 'Setor', 'Responsável', 'Data início', 'Data fim', 'Data base', 'Revisão'];
const COL = { unidade: 1, setor: 2, responsavel: 3, inicio: 4, fim: 5, base: 6, revisao: 7 };

test.describe('Segurança - LTCAT - Pesquisa', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('seguranca/programas-laudos/ltcat');
    await expect(page.getByRole('heading', { name: 'Lista de LTCATs', exact: true })).toBeVisible();
    await limparFiltros(page);
  });

  // TST013, 014 (menu lateral): os itens do menu não têm papel nem nome acessível; precisa de role/data-testid no front

  test('TST019, 087, 126, 176, 226, 228, 229, 257, 272, 273, 274, 461 - Estado inicial da tela', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Lista de LTCATs', exact: true })).toBeVisible();
    await expect(campo(page, 'Região')).toBeEnabled();
    await expect(campo(page, 'Região')).toHaveValue('');
    await expect(campo(page, 'Unidade')).toBeDisabled();
    await expect(campo(page, 'Setor')).toBeDisabled();
    await expect(page.getByRole('combobox', { name: 'Ano', exact: true })).toBeEnabled();
    await expect(page.getByRole('combobox', { name: 'Ano', exact: true })).not.toHaveText(/\d{4}/);
    await expect(botao(page, 'Pesquisar')).toBeVisible();
    await expect(botao(page, 'Recolher filtros avançados')).toBeVisible();
    await expect(botao(page, 'Limpar')).toHaveCount(0);
  });

  test.describe('Região obrigatória', () => {
    test.beforeEach(async ({ page }) => {
      // O Limpar do beforeEach dispara uma pesquisa e mostra o mesmo aviso: espera ele sumir
      await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeHidden();
    });

    test('TST088, 293, 294 - Pesquisar sem Região avisa que o campo é obrigatório', async ({ page }) => {
      await pesquisar(page);

      await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS, { exact: true })).toBeVisible();
    });

    test('TST306, 307, 467 - Enter cobra o obrigatório sem Região e pesquisa com ela', async ({ page }) => {
      const regiao = campo(page, 'Região');

      await regiao.press('Enter');
      await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS, { exact: true })).toBeVisible();

      await escolherOpcoes(page, regiao, [MASSA.regiao]);
      await regiao.press('Enter');
      await expect(linhas(page).first()).toContainText(MASSA.regiao);
    });
  });

  test.describe('Hierarquias', () => {
    test('TST099, 100, 101, 102, 104, 125, 128-131, 160, 161 - Unidade depende de uma única Região', async ({ page }) => {
      const regiao = campo(page, 'Região');
      const unidade = campo(page, 'Unidade');

      await test.step('Uma Região habilita a Unidade só com as unidades dela', async () => {
        await escolherOpcoes(page, regiao, [MASSA.regiao]);
        await expect(unidade).toBeEnabled();
        await unidade.click();
        await expect(page.getByRole('option', { name: MASSA.unidade })).toBeVisible();
        await page.keyboard.press('Escape');
      });

      await test.step('Trocar a Região limpa a Unidade', async () => {
        await escolherOpcoes(page, unidade, [MASSA.unidade]);
        await trocarOpcao(page, regiao, MASSA.regiao, MASSA.outraRegiao);
        await expect(unidade).toHaveValue('');
        await unidade.click();
        await expect(page.getByRole('option', { name: MASSA.unidade })).toHaveCount(0);
        await page.keyboard.press('Escape');
      });

      await test.step('Duas Regiões bloqueiam e limpam a Unidade', async () => {
        await escolherOpcoes(page, regiao, [MASSA.regiao]);
        await expect(unidade).toBeDisabled();
        await expect(unidade).toHaveValue('');
      });

      await test.step('Sem Região a Unidade volta a ficar bloqueada', async () => {
        await escolherOpcoes(page, regiao, [MASSA.regiao, MASSA.outraRegiao]);
        await expect(regiao).toHaveValue('');
        await expect(unidade).toBeDisabled();
      });
    });

    test('TST146-149, 151, 171, 178-181, 195-197, 208, 209, 225 - Setor depende de uma única Unidade', async ({ page }) => {
      const regiao = campo(page, 'Região');
      const unidade = campo(page, 'Unidade');
      const setor = campo(page, 'Setor');
      await escolherOpcoes(page, regiao, [MASSA.regiao]);

      await test.step('Uma Unidade habilita o Setor só com os setores dela', async () => {
        await expect(setor).toBeDisabled();
        await escolherOpcoes(page, unidade, [MASSA.unidade]);
        await expect(setor).toBeEnabled();
        await escolherOpcoes(page, setor, [MASSA.setor]);
        await expect(setor).toHaveValue(MASSA.setor);
      });

      await test.step('Duas Unidades bloqueiam e limpam o Setor', async () => {
        await escolherOpcoes(page, unidade, [MASSA.outraUnidade]);
        await expect(setor).toBeDisabled();
        await expect(setor).toHaveValue('');
      });

      await test.step('Voltar para uma Unidade habilita o Setor de novo', async () => {
        await escolherOpcoes(page, unidade, [MASSA.outraUnidade]);
        await expect(setor).toBeEnabled();
        await expect(setor).toHaveValue('');
      });

      await test.step('Trocar a Unidade limpa o Setor', async () => {
        await escolherOpcoes(page, setor, [MASSA.setor]);
        await trocarOpcao(page, unidade, MASSA.unidade, MASSA.outraUnidade);
        await expect(setor).toHaveValue('');
        await setor.click();
        await expect(page.getByRole('option', { name: MASSA.setor })).toHaveCount(0);
        await page.keyboard.press('Escape');
      });

      await test.step('Trocar a Região limpa Unidade e Setor', async () => {
        await trocarOpcao(page, regiao, MASSA.regiao, MASSA.outraRegiao);
        await expect(unidade).toHaveValue('');
        await expect(setor).toHaveValue('');
        await expect(setor).toBeDisabled();
      });
    });

    test('TST093-098, 110, 140-145, 186-191, 303-305 - Busca dentro da lista de opções', async ({ page }) => {
      const regiao = campo(page, 'Região');
      const unidade = campo(page, 'Unidade');

      await test.step('Região: código, descrição, maiúsculas, espaços e inexistente', async () => {
        await regiao.click();
        // Digitar antes de a lista carregar filtra uma lista vazia
        await expect(page.getByRole('option').first()).toBeVisible();
        for (const termo of ['71', 'curit', 'CURIT', '  curit  ']) {
          await buscarNaLista(regiao, termo);
          await expect.soft(page.getByRole('option'), `termo "${termo}"`).toHaveText([MASSA.regiao]);
        }
        for (const termo of ['xyz123', '@#$%&*']) {
          await buscarNaLista(regiao, termo);
          await expect.soft(page.getByRole('option'), `termo "${termo}"`).toHaveText([NENHUM_REGISTRO]);
        }
        await buscarNaLista(regiao, '');
        await page.getByRole('option', { name: MASSA.regiao }).click();
        await botao(page, 'Confirmar').click();
      });

      await test.step('Unidade: parte do código, parte da descrição e sem acento', async () => {
        await unidade.click();
        await expect(page.getByRole('option').first()).toBeVisible();
        await buscarNaLista(unidade, '711005');
        await expect(page.getByRole('option')).toHaveText([MASSA.outraUnidade]);
        await buscarNaLista(unidade, 'adm curi');
        await expect(page.getByRole('option', { name: MASSA.outraUnidade })).toBeVisible();
        await buscarNaLista(unidade, 'fabrica curitiba');
        await expect(page.getByRole('option', { name: MASSA.unidade, exact: true })).toBeVisible();
      });
    });

    test('TST154, 194 - Marcar e desmarcar várias opções no multiselect', async ({ page }) => {
      const regiao = campo(page, 'Região');
      await escolherOpcoes(page, regiao, [MASSA.regiao]);
      const unidade = campo(page, 'Unidade');

      await unidade.click();
      const primeira = page.getByRole('option', { name: MASSA.unidade, exact: true }).getByRole('checkbox');
      const segunda = page.getByRole('option', { name: MASSA.outraUnidade, exact: true }).getByRole('checkbox');
      await page.getByRole('option', { name: MASSA.unidade, exact: true }).click();
      await page.getByRole('option', { name: MASSA.outraUnidade, exact: true }).click();
      await expect(primeira).toBeChecked();
      await expect(segunda).toBeChecked();

      await page.getByRole('option', { name: MASSA.unidade, exact: true }).click();
      await expect(primeira).not.toBeChecked();
      await expect(segunda).toBeChecked();
      await botao(page, 'Confirmar').click();
      await expect(unidade).toHaveValue(MASSA.outraUnidade);
    });

    test('TST089, 134, 184 - Opções das hierarquias em ordem crescente de código', async ({ page }) => {
      const conferir = async (combo: Locator) => {
        await combo.click();
        await expect(page.getByRole('option').first()).toBeVisible();
        const codigos = (await page.getByRole('option').allInnerTexts()).map((o) => o.split(' - ')[0].trim());
        expect(codigos).toEqual([...codigos].sort(porCodigo));
      };

      await conferir(campo(page, 'Região'));
      await page.getByRole('option', { name: MASSA.regiao }).click();
      await botao(page, 'Confirmar').click();
      await conferir(campo(page, 'Unidade'));
      await page.getByRole('option', { name: MASSA.unidade, exact: true }).click();
      await botao(page, 'Confirmar').click();
      await conferir(campo(page, 'Setor'));
    });
  });

  test('TST227, 230-235, 237, 239 - Ano: 21 anos em ordem crescente e sem digitação', async ({ page }) => {
    const ano = page.getByRole('combobox', { name: 'Ano', exact: true });
    const esperados = Array.from({ length: 21 }, (_, i) => String(ANO_ATUAL - 10 + i));

    await test.step('Digitar letras não preenche o campo', async () => {
      await ano.focus();
      await page.keyboard.type('abc');
      await expect(campoAno(page)).not.toHaveText(/\d{4}|abc/);
    });

    await test.step('Lista do ano atual menos 10 até mais 10', async () => {
      await campoAno(page).click();
      await expect(page.getByRole('option')).toHaveText(esperados);
    });
  });

  test.describe('Resultado da pesquisa', () => {
    test('TST018, 066, 246, 297, 325 - Filtro sem resultado mostra "Sem registros para listar."', async ({ page }) => {
      // Só a Região não basta: existe LTCAT da 71 com vigência de 2016 a 2036
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
      await escolherOpcoes(page, campo(page, 'Unidade'), [MASSA.outraUnidade]);
      await escolherAno(page, ANO_SEM_LTCAT);
      await pesquisar(page);

      await expect(page.getByRole('cell', { name: SEM_REGISTROS, exact: true })).toBeVisible();
    });

    test('TST174, 218, 296, 298, 324 - Pesquisa só pela Região e mostra apenas os LTCATs dela', async ({ page }) => {
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
      await pesquisar(page);

      await expect(linhas(page).first()).toBeVisible();
      await expect(linhas(page).filter({ hasNotText: MASSA.regiao })).toHaveCount(0);
    });

    test('TST172, 192, 217, 220, 299, 300 - Região + Unidade e depois + Setor trazem só os LTCATs da hierarquia', async ({ page }) => {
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

    test('TST240, 241, 243, 247, 248, 250, 271 - Ano traz só os LTCATs com vigência naquele ano', async ({ page }) => {
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);

      for (const ano of [ANO_ATUAL, ANO_ATUAL + 1]) {
        await test.step(`Ano ${ano}`, async () => {
          await escolherAno(page, ano);
          await pesquisar(page);
          await expect(linhas(page).first()).toBeVisible();
          for (const [inicio, fim] of await vigencias(page)) {
            expect(anoDe(inicio), `${inicio} - ${fim}`).toBeLessThanOrEqual(ano);
            expect(anoDe(fim), `${inicio} - ${fim}`).toBeGreaterThanOrEqual(ano);
          }
        });
      }
    });
  });

  test.describe('Limpar, Enter e filtros recolhidos', () => {
    test('TST275, 276 - Limpar aparece com um filtro e some sem nenhum', async ({ page }) => {
      const regiao = campo(page, 'Região');

      await escolherOpcoes(page, regiao, [MASSA.regiao]);
      await expect(botao(page, 'Limpar')).toBeVisible();

      await escolherOpcoes(page, regiao, [MASSA.regiao]);
      await expect(regiao).toHaveValue('');
      await expect(botao(page, 'Limpar')).toHaveCount(0);
    });

    test('TST285-289 - Limpar volta todos os filtros ao estado inicial', async ({ page }) => {
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
      await escolherOpcoes(page, campo(page, 'Unidade'), [MASSA.unidade]);
      await escolherOpcoes(page, campo(page, 'Setor'), [MASSA.setor]);
      await escolherAno(page, ANO_ATUAL);

      await expect(botao(page, 'Limpar')).toHaveCount(1);
      await botao(page, 'Limpar').click();

      await expect(campo(page, 'Região')).toHaveValue('');
      await expect(campo(page, 'Unidade')).toBeDisabled();
      await expect(campo(page, 'Unidade')).toHaveValue('');
      await expect(campo(page, 'Setor')).toBeDisabled();
      await expect(campo(page, 'Setor')).toHaveValue('');
      await expect(campoAno(page)).not.toHaveText(/\d{4}/);
      await expect(botao(page, 'Limpar')).toHaveCount(0);
    });

    test('TST317-321 - Recolher e expandir os filtros preserva os valores', async ({ page }) => {
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
      await escolherOpcoes(page, campo(page, 'Unidade'), [MASSA.unidade]);

      await test.step('Recolher esconde os filtros e troca o botão', async () => {
        await botao(page, 'Recolher filtros avançados').click();
        await expect(campo(page, 'Unidade')).toBeHidden();
        // Na troca o botão fica duplicado por um instante (animação)
        await expect(botao(page, 'Expandir filtros avançados')).toHaveCount(1);
      });

      await test.step('Enter pesquisa com os filtros recolhidos', async () => {
        await campo(page, 'Região').press('Enter');
        await expect(linhas(page).first()).toContainText(MASSA.unidade);
      });

      await test.step('Expandir mostra os valores preservados', async () => {
        await botao(page, 'Expandir filtros avançados').click();
        await expect(campo(page, 'Unidade')).toHaveValue(MASSA.unidade);
        await expect(botao(page, 'Recolher filtros avançados')).toHaveCount(1);
      });
    });

    test('TST071, 277-280 - Tooltips dos botões da pesquisa', async ({ page }) => {
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);

      for (const tooltip of ['Pesquisar', 'Limpar', 'Recolher filtros avançados', 'Expandir filtros avançados']) {
        await test.step(tooltip, async () => {
          // O tooltip do Material não entra na árvore de acessibilidade: o texto dele é a descrição do botão
          await expect(botao(page, tooltip)).toHaveCount(1);
          await expect(botao(page, tooltip)).toBeVisible();
          if (tooltip === 'Recolher filtros avançados') await botao(page, tooltip).click();
        });
      }
    });
  });

  test.describe('Grid', () => {
    test.beforeEach(async ({ page }) => {
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
      await pesquisar(page);
      await expect(linhas(page).first()).toBeVisible();
    });

    test('TST327-336, 345, 375 - Colunas do grid na ordem da EF e Revisão com Sim/Não', async ({ page }) => {
      // Depois das colunas vem o botão de filtro do grid (ícone filter_list) e a coluna do menu da linha
      const cabecalhos = (await page.getByRole('columnheader').allInnerTexts()).map((c) => c.trim());
      expect(cabecalhos.filter((c) => c && c !== 'filter_list')).toEqual(COLUNAS);

      const revisoes = await coluna(page, COL.revisao);
      expect(revisoes.every((r) => r === 'Sim' || r === 'Não'), revisoes.join(', ')).toBe(true);
    });

    test('TST378 - Célula sem dado mostra hífen', async ({ page }) => {
      const vazias = [...(await coluna(page, COL.unidade)), ...(await coluna(page, COL.setor))].filter((c) => c === '');
      expect(vazias, 'células de Unidade/Setor vazias em vez de "-"').toHaveLength(0);
    });

    test('TST059-061, 347-357 - Ordenação padrão e por coluna', async ({ page }) => {
      await test.step('Padrão: Data início da mais recente para a mais antiga', async () => {
        await expect(async () => expect(emOrdem(await datas(page, COL.inicio), 'desc')).toBe(true)).toPass();
      });

      const casos: { titulo: string; col: number; tipo: 'data' | 'texto' }[] = [
        { titulo: 'Data início', col: COL.inicio, tipo: 'data' },
        { titulo: 'Data fim', col: COL.fim, tipo: 'data' },
        { titulo: 'Data base', col: COL.base, tipo: 'data' },
        { titulo: 'Responsável', col: COL.responsavel, tipo: 'texto' },
        { titulo: 'Revisão', col: COL.revisao, tipo: 'texto' },
      ];
      for (const { titulo, col, tipo } of casos) {
        await test.step(`${titulo}: crescente e depois decrescente`, async () => {
          const ordenar = page.getByRole('columnheader', { name: titulo, exact: true }).getByRole('button');
          for (const sentido of ['asc', 'desc'] as const) {
            await ordenar.click();
            await expect(async () => {
              const valores = tipo === 'data' ? await datas(page, col) : await coluna(page, col);
              expect(emOrdem(valores, sentido), valores.join(' | ')).toBe(true);
            }).toPass();
          }
        });
      }
    });

    test('TST359-365, 465, 466 - Paginação e itens por página', async ({ page }) => {
      const itens = page.getByRole('combobox', { name: 'Itens por página:' });
      const faixa = page.getByText(/\d+ [-–] \d+ de \d+/);
      const deAte = (de: number | string, ate: number | string, total: number | string) => new RegExp(`^\\s*${de} [-–] ${ate} de ${total}\\s*$`);

      const escolherItens = async (quantidade: string) => {
        await itens.click();
        await page.getByRole('option', { name: quantidade, exact: true }).click();
      };
      // A quantidade por página fica salva para o usuário: começa e termina em 30, o padrão da EF
      if ((await itens.innerText()).trim() !== '30') await escolherItens('30');

      await test.step('Padrão 30 e opções da EF', async () => {
        await expect(itens).toHaveText('30');
        await expect(linhas(page)).toHaveCount(30);
        await expect(faixa).toHaveText(deAte(1, 30, '\\d+'));
        await itens.click();
        await expect(page.getByRole('option')).toHaveText(['5', '10', '20', '30', '40', '50', '60']);
        await page.getByRole('option', { name: '10', exact: true }).click();
        await expect(linhas(page)).toHaveCount(10);
        await expect(faixa).toHaveText(deAte(1, 10, '\\d+'));
      });

      const total = Number((await faixa.innerText()).split(' de ')[1].trim());

      await test.step('Próxima, anterior, última e primeira página', async () => {
        await page.getByRole('button', { name: 'Próxima página', exact: true }).click();
        await expect(faixa).toHaveText(deAte(11, 20, total));
        await page.getByRole('button', { name: 'Página anterior', exact: true }).click();
        await expect(faixa).toHaveText(deAte(1, 10, total));
        await page.getByRole('button', { name: 'Última página', exact: true }).click();
        await expect(faixa).toHaveText(deAte('\\d+', total, total));
        await expect(page.getByRole('button', { name: 'Próxima página', exact: true })).toBeDisabled();
        await page.getByRole('button', { name: 'Primeira página', exact: true }).click();
        await expect(faixa).toHaveText(deAte(1, 10, total));
      });

      await test.step('Nova pesquisa volta para a primeira página', async () => {
        await page.getByRole('button', { name: 'Próxima página', exact: true }).click();
        await escolherAno(page, ANO_ATUAL);
        await pesquisar(page);
        await expect(faixa).toHaveText(deAte(1, '\\d+', '\\d+'));
      });

      await escolherItens('30');
      await expect(linhas(page).first()).toBeVisible();
    });

    test('TST030, 426-428 - Novo, Visualizar e duplo clique abrem o cadastro certo', async ({ page }) => {
      await test.step('Duplo clique em linhas diferentes abre cada registro', async () => {
        const ids: string[] = [];
        for (const indice of [0, 1]) {
          await linhas(page).nth(indice).dblclick();
          await expect(page).toHaveURL(/ltcat\/cadastro.*idkey=\d+/);
          ids.push(new URL(page.url()).searchParams.get('idkey')!);
          await page.goBack();
          await expect(linhas(page).nth(indice)).toBeVisible();
        }
        expect(ids[0]).not.toBe(ids[1]);
      });

      await test.step('Visualizar no menu da linha', async () => {
        await abrirMenuDaLinha(linhas(page).first());
        await page.getByRole('menuitem', { name: 'Visualizar', exact: true }).click();
        await expect(page).toHaveURL(/ltcat\/cadastro.*idkey=\d+/);
        await page.goBack();
      });

      await test.step('Novo abre o cadastro vazio', async () => {
        await page.getByRole('button', { name: 'Novo', exact: true }).click();
        await expect(page).toHaveURL(/ltcat\/cadastro/);
        await expect(page).not.toHaveURL(/idkey=/);
      });
    });

    test('TST389-395, 463 - Menu da linha e Revisor com usuário e data', async ({ page }) => {
      await abrirMenuDaLinha(linhas(page).first());

      for (const acao of ['Gerar LTCAT', 'Revisor', 'Visualizar', 'Excluir']) {
        await expect(page.getByRole('menuitem', { name: acao, exact: true })).toBeVisible();
      }
      // EF: usuário e data no formato dd/mm/aaaa hh:mm:ss
      await expect(page.getByRole('menuitem', { name: 'Revisor', exact: true })).toHaveAccessibleDescription(
        /Criado por: .+\s+Data da criação: \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}/,
      );
    });

    test('TST040, 432-436 - Excluir: modal de confirmação e Fechar mantém o LTCAT', async ({ page }) => {
      const linha = linhas(page).first();
      const celulasAntes = await linha.getByRole('cell').allInnerTexts();

      await abrirMenuDaLinha(linha);
      await page.getByRole('menuitem', { name: 'Excluir', exact: true }).click();

      // O popup "Atenção" não tem role dialog: é achado pelo texto
      const pergunta = page.getByText('Deseja realmente excluir este item?', { exact: true });
      await expect(pergunta).toBeVisible();
      await expect(page.getByRole('button', { name: 'Fechar', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Excluir', exact: true })).toBeFocused();

      await page.getByRole('button', { name: 'Fechar', exact: true }).click();
      await expect(pergunta).toBeHidden();
      await expect(linhas(page).first().getByRole('cell')).toHaveText(celulasAntes);
    });
  });

  test('TST039, 076-078, 244, 249, 337-343, 437-439, 442 - LTCAT criado, alterado e excluído reflete no grid', async ({ page }) => {
    test.slow();
    // Dia sorteado para achar só o LTCAT deste teste; a vigência atravessa a virada do ano
    const dia = String(10 + Math.floor(Math.random() * 19));
    const vigencia = { inicio: `${dia}/12/2033`, fim: `${dia}/01/2034` };
    const novoFim = `${dia}/02/2034`;
    const doTeste = () => linhas(page).filter({ hasText: vigencia.inicio });

    await test.step('Cria o LTCAT', async () => {
      await abrirNovoLtcat({ page });
      await preencherObrigatorios(page, { condicoes: `E2E Pesquisa ${sufixoUnico()}` });
      const c = camposReferencias(page);
      // O fill() no intervalo de datas embaralha o Fim (vira 19/12/0346)
      await digitarData(c.vigenciaInicio, vigencia.inicio);
      await digitarData(c.vigenciaFim, vigencia.fim);
      await salvarLtcat(page);
    });

    await test.step('Aparece no grid nos dois anos da vigência, com os dados do cadastro', async () => {
      await page.goto('seguranca/programas-laudos/ltcat');
      await limparFiltros(page);
      await escolherOpcoes(page, campo(page, 'Região'), [MASSA.regiao]);
      for (const ano of [2033, 2034]) {
        await escolherAno(page, ano);
        await pesquisar(page);
        await expect(doTeste()).toHaveCount(1);
      }
      const celulas = doTeste().getByRole('cell');
      await expect(celulas.nth(0)).toHaveText(LTCAT_MINIMO.regiao);
      await expect(celulas.nth(COL.inicio)).toHaveText(vigencia.inicio);
      await expect(celulas.nth(COL.fim)).toHaveText(vigencia.fim);
      await expect(celulas.nth(COL.base)).toHaveText(LTCAT_MINIMO.dataBase);
      await expect(celulas.nth(COL.revisao)).toHaveText('Não');
      await expect(celulas.nth(COL.responsavel)).not.toBeEmpty();
    });

    await test.step('Alteração reflete no grid', async () => {
      await doTeste().dblclick();
      await expect(page).toHaveURL(/idkey=\d+/);
      await digitarData(camposReferencias(page).vigenciaFim, novoFim);
      await salvarLtcat(page);
      // O toast do salvar não pode ser confundido com o da exclusão
      await expect(page.getByText('Registro salvo com sucesso.')).toBeHidden();
      await page.goBack();
      await pesquisar(page);
      await expect(doTeste().getByRole('cell').nth(COL.fim)).toHaveText(novoFim);
    });

    await test.step('Excluir remove do grid e mostra sucesso', async () => {
      // O grid ainda pode recarregar logo depois da pesquisa e fechar o menu aberto
      await expect(async () => {
        await abrirMenuDaLinha(doTeste());
        await page.getByRole('menuitem', { name: 'Excluir', exact: true }).click({ timeout: 5_000 });
      }).toPass();
      await page.getByRole('button', { name: 'Excluir', exact: true }).click();
      await expect(page.getByText('Sucesso', { exact: true })).toBeVisible();
      await expect(doTeste()).toHaveCount(0);
    });
  });

  test.fixme('TST413, 414, 415 - Gerar LTCAT baixa o PDF e o DOCX', async () => {
    // Falta mapear o fluxo do download (painel Relatórios)
  });

  // Idiomas (TST451-456): precisam de um usuário separado em EN/ES, pois o de teste fica em português.
  // Ficam comentados até existir esse usuário.
  //
  // test.describe('Idiomas', () => {
  //   test('TST451 - Cadastros em PT, EN e ES', async () => {});
  //   test('TST452, 454 - Em ES o cadastro aparece na listagem e sem campos vazios', async () => {});
  //   test('TST453, 455 - Em EN o cadastro aparece na listagem e sem campos vazios', async () => {});
  //   test('TST456 - Em EN as datas seguem o formato do idioma', async () => {});
  // });
});

function anoDe(data: string) {
  return Number(data.slice(-4));
}

function paraData(data: string) {
  const [dia, mes, ano] = data.split('/');
  return `${ano}${mes}${dia}`;
}

/** Ordem natural: os trechos numéricos do código são comparados como números (1001C vem antes de 100110) */
function porCodigo(a: string, b: string) {
  return a.localeCompare(b, 'pt-BR', { numeric: true });
}

function emOrdem(valores: string[], sentido: 'asc' | 'desc') {
  const comparar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
  return valores.every((v, i) => i === 0 || (sentido === 'asc' ? comparar(valores[i - 1], v) <= 0 : comparar(valores[i - 1], v) >= 0));
}

async function coluna(page: Page, indice: number) {
  const valores: string[] = [];
  for (const linha of await linhas(page).all()) {
    valores.push((await linha.getByRole('cell').nth(indice).innerText()).trim());
  }
  return valores;
}

async function datas(page: Page, indice: number) {
  return (await coluna(page, indice)).map(paraData);
}

async function vigencias(page: Page) {
  const inicios = await coluna(page, COL.inicio);
  const fins = await coluna(page, COL.fim);
  return inicios.map((inicio, i) => [inicio, fins[i]] as const);
}

async function buscarNaLista(combo: Locator, termo: string) {
  await combo.fill('');
  if (termo) await combo.pressSequentially(termo);
}

async function trocarOpcao(page: Page, combo: Locator, de: string, para: string) {
  await combo.click();
  await page.getByRole('option', { name: de }).click();
  await page.getByRole('option', { name: para }).click();
  await botao(page, 'Confirmar').click();
}

async function escolherAno(page: Page, ano: number) {
  await campoAno(page).click();
  await page.getByRole('option', { name: String(ano), exact: true }).click();
}
