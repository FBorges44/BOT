# Laudo.AI — preenchimento automático nos sistemas da CAIXA

Extensão do Chrome que preenche telas do sistema da CAIXA com **um clique**,
direto no seu Chrome de sempre, já logado. Não precisa de Python nem de
terminal.

Hoje ela preenche a tela **Seus dados pessoais** (Simulação completa):
CPF, data de nascimento, telefone, renda e as duas perguntas de Sim/Não.

**O que ela NÃO faz, de propósito:**

- não marca "Autorizo a CAIXA a coletar..." (é o consentimento do cliente);
- não clica em "Continuar" (isso manda um código por SMS para o cliente);
- não digita nem guarda senha.

---

## Estrutura do projeto

```
extensao/
  manifest.json      apresenta a extensão para o Chrome (nome e permissões)
  campos.js          LISTA DE CAMPOS: o único lugar para cadastrar campos
  background.js      responde ao clique no ícone e mostra o resultado nele
  preencher.js       roda dentro da tela da CAIXA e preenche os campos
  opcoes.html/.js    página onde você salva os dados do cliente
treino/
  tela-dados-pessoais.html   imitação da tela, para testar sem o sistema real
```

---

## Instalar (só na primeira vez)

1. Baixe o projeto: `git clone https://github.com/FBorges44/BOT.git`, ou no
   GitHub clique em **Code → Download ZIP** e descompacte.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta `extensao`.
5. Clique no ícone de quebra-cabeça da barra do Chrome e **fixe** a extensão
   "Laudo.AI - Preencher dados pessoais".

## Usar

1. **Salve os dados do cliente:** botão direito no ícone da extensão →
   **Opções** → preencha → **Salvar**. (Sem dados salvos, o primeiro clique
   no ícone já abre essa página.)
2. No sistema da CAIXA, abra a tela **Seus dados pessoais**.
3. **Clique no ícone da extensão.** O ícone mostra o resultado:

   | No ícone | Significado |
   | --- | --- |
   | `6/6` verde | Tudo preenchido |
   | `4/6` laranja | Algo ficou faltando: passe o mouse no ícone para ver o quê |
   | `!` vermelho | Não deu para acessar a aba |

4. Confira, marque **"Autorizo a CAIXA..."** e clique em **Continuar** você mesmo.
5. Ao terminar o atendimento, em **Opções**, clique em **Apagar dados**.

Os dados ficam guardados **só neste computador**, no próprio Chrome.

## Atualizar

1. `git pull` na pasta do projeto (ou baixe o ZIP de novo).
2. Em `chrome://extensions`, clique em **↻ Recarregar** na extensão.

---

## Testar sem o sistema real

1. Em `chrome://extensions`, clique em **Detalhes** na extensão e ligue
   **Permitir acesso aos URLs de arquivo**.
2. Arraste o arquivo `treino/tela-dados-pessoais.html` para o Chrome.
3. Clique no ícone da extensão: deve aparecer `6/6` em verde.

---

## Manutenção

### Acrescentar ou corrigir um campo

Tudo fica em `extensao/campos.js`. A página de Opções, o clique e o
preenchimento leem dali, então **não precisa mexer em outro arquivo**.

- **Campo de texto:** acrescente uma linha em `textos`:

  ```js
  { chave: "nome_mae", rotulo: "Nome da mãe", placeholder: "Digite o nome", tipo: "texto" },
  ```

  - `rotulo`: o texto que aparece em cima do campo, sem o `*`;
  - `placeholder`: o texto cinza de exemplo dentro do campo (é o jeito mais
    seguro de achar o campo);
  - `tipo`: `texto` (texto livre, sem máscara), `digitos` (números com
    máscara, como CPF e telefone), `data` ou `dinheiro`.

- **Pergunta de Sim/Não em cartões:** acrescente uma linha em `perguntas`,
  com os textos **exatos** das duas opções em `sim` e `nao`.

Depois, clique em **↻ Recarregar** na extensão.

### Como o preenchimento funciona

- O campo é achado pelo **placeholder**; se não achar, pelo **rótulo**.
- O valor é **digitado tecla por tecla**, como uma pessoa. Assim as máscaras
  (CPF, data, telefone, dinheiro) funcionam, e sites feitos em React ou
  Angular percebem a mudança.
- Depois de digitar, a extensão **lê o campo de volta** e confere se ficou
  certo. É isso que gera o `✔` ou `⚠` no ícone.
- As perguntas são respondidas **clicando no cartão** com o texto da opção.

### Problemas comuns

| Problema | O que fazer |
| --- | --- |
| Ícone mostra `!` | Recarregue a página da CAIXA e clique de novo |
| Um campo aparece como "não encontrado" | O texto da tela mudou: confira `rotulo` e `placeholder` em `campos.js` |
| Campo preenchido, mas com valor errado | Confira o `tipo` do campo em `campos.js` |
| Mudei um arquivo e nada mudou | Clique em **↻ Recarregar** em `chrome://extensions` |

---

O código antigo em Python (robô com Playwright) foi removido e continua no
histórico do Git.
