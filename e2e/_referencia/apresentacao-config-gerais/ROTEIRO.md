# Apresentação — LTCAT > Referências > Configurações Gerais

Suíte completa: `specs/seguranca/programas-e-laudos/ltcat/referencias-configuracoes-gerais.spec.ts`
(127 testes, gerados a partir da EF 5.1). Para a apresentação foi gravada uma seleção de 13.

## Como abrir no dia (nada roda no Apollus, não trava)

No Git Bash:

```
cd "/c/Users/PC/Desktop/Testes Automatizados/e2e"
npx playwright show-report apresentacao-config-gerais/relatorio
```

- Abre no navegador o relatório com os 13 testes. Clique num teste → vídeo, print e **trace**.
- O trace (linha do tempo com cada passo e a tela antes/depois) também abre sozinho:
  `npx playwright show-trace "apresentacao-config-gerais/resultados/<pasta do teste>/trace.zip"`
- Para fechar o relatório: Ctrl+C no terminal.

Para gravar de novo (leva ~30 min, PC fica ocupado; apaga a gravação anterior):
`npx playwright test -c playwright.apresentacao-config-gerais.config.ts`
Pausa entre ações: `SLOWMO=1500 npx playwright test -c ...` (padrão 800 ms).

## Roteiro (~20 min)

### 1. Abertura (2 min)
- O que é a seção: Modelo de documento, Vigência do laudo, 4 checkboxes + histórico de revisões, Expostos.
- Números: **127 testes** só nesta seção, cada um ligado a um TST da planilha; 24 arquivos de teste no LTCAT, ~570 testes.

### 2. Como o Playwright funciona (3 min) — mostrar no código
- **Abre um navegador de verdade** e faz o que o usuário faria. Cada teste começa fazendo login e abrindo um LTCAT novo (`test.beforeEach`, linha 60).
- **Acha os campos pelo que aparece na tela**, não por código interno:
  `getByRole("combobox", { name: "Modelo de documento *" })` (`LTCATReferencias.ts:140`).
  Se mudarem o nome do campo na tela, o teste percebe.
- **Espera sozinho**: `expect(...).toBeVisible()` tenta de novo até a tela ficar pronta. Nada de "esperar 5 segundos".
- **Digita como gente**: `pressSequentially("31122026")` digita tecla por tecla, e a máscara do campo reage igual reagiria a uma pessoa.

### 3. Seção (2 min)
| Teste | O que falar |
|---|---|
| TST885/TST886 — todos os componentes visíveis | O teste mais simples: confere que tudo da EF está na tela. |
| TST888 — resolução reduzida | O teste **diminui a janela** para 768px (`setViewportSize`) e mede se surgiu rolagem horizontal executando JavaScript dentro da página (`page.evaluate`). Isso ninguém confere à mão em todo build. |

### 4. Modelo de documento (4 min) — a parte mais difícil
Mostre o vídeo do TST891 da Argentina e o código (linhas 142-169):

| Teste | O que falar |
|---|---|
| TST891 — Argentina + Unidade 7003 traz o modelo | Regra de **abrangência**: o modelo QA-AUT-57265 só deve aparecer para algumas Unidades. O catálogo carrega em etapas (primeiro os corporativos), então o teste usa `expect.poll` (função `opcoesEstaveis`, linha 45): fica olhando a lista até ela parar de mudar. Sem isso o teste leria a lista pela metade. |
| ✅ TST891 — Curitiba + Unidade 711001 | Em 20/10 o modelo com abrangência só na 711005 aparecia na 711001 (pela EF não deveria) e o teste ficou com `test.fail`. **Em 30/10 foi corrigido**: o catálogo da 711001 voltou sem o QA-AUT-57265, e o Playwright avisou com "Expected to fail, but passed". |

### 5. Vigência do laudo (3 min)
| Teste | O que falar |
|---|---|
| TST905 — fim menor que o início | Digita 31/12/2026 e 01/01/2026, sai do campo com TAB e confere o alerta com o texto exato da EF e o campo vermelho. |
| TST908 — data inválida 32/13/2026 | Mesmo padrão: alerta de data inválida + campo vermelho. |
| TST910 — período pelo teclado | O mais bonito de assistir: abre o calendário e **só usa o teclado** (Enter, seta, seta, Enter). Confere que o período virou hoje → hoje+2, com a data calculada pelo próprio teste. |

### 6. Checkboxes (3 min)
| Teste | O que falar |
|---|---|
| TST939 — cliques rápidos | Clica 5 vezes seguidas e confere que o estado final é consistente. Obs.: no vídeo os cliques ficam lentos por causa da pausa da gravação; na execução normal são instantâneos. |
| TST922/923/924 — histórico habilita | Antes do teste, abre a modal **Revisões**, inclui uma revisão e salva (`beforeEach` da linha 442). Só então o checkbox "Incluir histórico de revisões" libera. Mostra o teste atravessando modal → seção. |
| TST925 — volta a bloquear | Marca o histórico, volta na modal, **exclui a revisão** e salva: o checkbox volta desmarcado e bloqueado. Regra de negócio entre duas partes da tela. |

### 7. Expostos (3 min)
| Teste | O que falar |
|---|---|
| TST969/TST997 — TAB na ordem | Acessibilidade: o TAB passa Mulheres → Homens → PCDs. |
| ✅ TST1025 — help de PCDs | Em 20/10 o help dizia "quantidade pessoas com deficiência" (faltava o "de") e o teste ficou marcado com `test.fail`. **Em 29/10 o texto foi corrigido** e o Playwright avisou sozinho: "Expected to fail, but passed". |
| ✅ TST971/TST999 — 9999999999 | Em 20/10: a EF permite 10 dígitos, a tela aceitava, mas a API só aguentava até 2147483647 e o salvar dava "Ocorreu um erro inesperado" (400). **Em 29/10 salvou**: no trace → aba **Network**, o PUT `/higiene-ltcat/ltcat_ghe/ltcat` responde **200** com `"expostosHomens": 9999999999`. Esse é o momento "uau": o teste registrou o bug e avisou quando foi corrigido. |

Os outros campos de Expostos são testados com 12 entradas diferentes (negativo, decimal, letras, colar...) geradas
em laço (linha 576): mostrar a tabela `ENTRADAS` para explicar como 1 bloco de código vira dezenas de testes.

### 8. Fechamento (1 min)
- Trace: abrir um teste e mostrar a linha do tempo (antes/depois de cada clique, console, rede).
- Bugs: 3 registrados pela automação (TST891, TST1025, TST971) e os 3 já corrigidos — o próprio teste avisou cada correção.
- Pergunta para a equipe: quais telas automatizar depois.

## Resultado da gravação de 30/10 (07:48)
- 12 passaram.
- O TST891 de Curitiba + 711001 aparece como **failed** com "Expected to fail, but passed": era o `test.fail`
  avisando que o bug de abrangência foi corrigido. O `test.fail` foi retirado depois da gravação; numa nova
  gravação ele passa.

## Por que os TST891 falharam (não é bug do LTCAT)
O cabeçalho mostrou `*` no lugar de "Região *" e `undefined` no lugar de Unidade e Setor porque, naquele horário,
o servidor devolveu os títulos da hierarquia do ambiente vazios (`dados_usuario_ivy` → `hierarquia.descricaoPT`
= "" / null). Às 20:45 os títulos já tinham voltado. Alguém mexeu na configuração da hierarquia do dev; nenhum
teste nosso altera isso. Também derrubou o TST1149 dos Anexos. Desde 30/10 o teste para em 5 s com a mensagem
"títulos da hierarquia vazios no ambiente" em vez de ficar 10 min esperando.

## Se algo der errado
- Relatório não abre → conferir se está na pasta `e2e` (prompt termina em `/e2e`).
- Não rode testes ao vivo nesse PC; se quiser, rode só um com `--ui` e tenha o vídeo como reserva.
