# Laudo.AI — preenchimento automático nos sistemas da CAIXA

Extensão do Chrome que percorre a **Simulação completa** da CAIXA com **um
clique**: preenche cada tela com os dados salvos, clica em **Continuar** e
segue até o fim. Roda no seu Chrome de sempre, sem Python e sem terminal.

**Telas automatizadas hoje:**

1. **Seus dados pessoais**: CPF, data de nascimento, telefone, renda, as duas
   perguntas e "Autorizo a CAIXA..."
2. *(código por SMS: o robô espera você digitar)*
3. **Sobre o imóvel**: tipo, o que deseja, valor, estado, cidade e as duas perguntas
4. **Modalidades**: a modalidade escolhida

Depois da última tela cadastrada, o robô para e avisa em que tela chegou.

**Para testar, só precisa do CPF e do celular.** O resto já tem **valor
padrão** (os mesmos dos prints da simulação: Residencial, Comprar novo,
R$ 200.000,00, PI/TERESINA, Não, Não tenho, primeira modalidade...). Se um
valor não existir na tela, o robô escolhe a primeira opção que achar.

**Cuidados que o robô tem:**

- **Código por SMS:** a CAIXA manda um código para o celular do cliente. O robô
  **espera você digitar** o código (até 10 minutos) e continua sozinho depois.
- **CPF e celular** não têm padrão: use os seus, porque o código chega por SMS
  nesse celular. Sem eles, o robô abre as Opções.
- **"Autorizo a CAIXA...":** vem marcado por padrão (é um teste com os seus
  dados). Dá para desmarcar nas Opções.
- **Avisos** (campo não achado, valor que não entrou): o robô mostra no canto
  da página e **tenta o Continuar mesmo assim**. Se a tela não avançar, ele
  para e mostra os avisos.
- Não digita nem guarda senha.

---

## Estrutura do projeto

```
extensao/
  manifest.json      apresenta a extensão para o Chrome (nome e permissões)
  campos.js          TELAS E CAMPOS: o único lugar para cadastrar o que o robô preenche
  background.js      o "maestro": reconhece a tela, manda preencher, clica em Continuar
  preencher.js       roda dentro da página da CAIXA: acha e preenche os campos
  opcoes.html/.js    página onde você salva os dados da simulação
treino/
  simulacao.html     imitação da Simulação completa, para testar sem o sistema real
```

---

## Instalar (só na primeira vez)

1. Baixe o projeto: `git clone https://github.com/FBorges44/BOT.git`, ou no
   GitHub clique em **Code → Download ZIP** e descompacte.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta `extensao`.
5. Clique no ícone de quebra-cabeça da barra do Chrome e **fixe** a extensão
   "Laudo.AI - Simulação CAIXA".

## Usar

1. **Salve os dados:** botão direito no ícone da extensão → **Opções** →
   preencha pelo menos **CPF** e **celular** → **Salvar**. (Sem eles, o primeiro
   clique no ícone já abre essa página.) Campo em branco = usa o valor padrão,
   que aparece em cinza.
2. Abra a **primeira tela** da Simulação completa (**Seus dados pessoais**).
3. **Clique no ícone da extensão.** Um aviso no canto da página mostra o
   andamento.
4. Quando aparecer o aviso do 📱 **código por SMS**, digite o código que o
   cliente recebeu e confirme. O robô continua sozinho.
5. No fim, o aviso fica **verde** e diz em que tela chegou.

| No ícone | Significado |
| --- | --- |
| `▶` | Rodando (clique de novo para **parar**) |
| `3/3` verde | Chegou ao fim |
| `!` | Parou: o aviso na página diz o motivo |

Também dá para começar **do meio**: abra qualquer tela cadastrada e clique no
ícone; o robô segue dali.

Ao terminar o atendimento, em **Opções**, clique em **Apagar dados**. Os dados
ficam guardados **só neste computador**, no próprio Chrome.

## Atualizar

1. `git pull` na pasta do projeto (ou baixe o ZIP de novo).
2. Em `chrome://extensions`, clique em **↻ Recarregar** na extensão.

---

## Testar sem o sistema real

1. Em `chrome://extensions`, clique em **Detalhes** na extensão e ligue
   **Permitir acesso aos URLs de arquivo**.
2. Arraste o arquivo `treino/simulacao.html` para o Chrome.
3. Salve qualquer CPF e celular nas Opções (no treino nada é enviado) e
   clique no ícone.
4. Na tela do código, digite `123456` e clique em **Confirmar**.
5. Deve terminar em "Resultado da simulação" com `3/3` verde no ícone.

---

## Manutenção

### Cadastrar uma tela nova

Tudo fica em `extensao/campos.js`. A página de Opções, o robô e o
preenchimento leem dali, então **não precisa mexer em outro arquivo**.

Acrescente um bloco na lista `LAUDO_TELAS`, na ordem em que a tela aparece:

```js
{
  titulo: "Título grande da tela",     // exatamente como aparece no topo
  campos: [
    // ...um item por campo, na ordem de preenchimento
  ],
},
```

O robô reconhece a tela pelo **título**. Uma tela que não está cadastrada é
tratada como **fim do fluxo**.

### Tipos de campo

| tipo | Para | Precisa de | Exemplo |
| --- | --- | --- | --- |
| `texto` | texto livre | `rotulo` | nome, endereço |
| `digitos` | números com máscara | `rotulo` (+ `placeholder`) | CPF, telefone |
| `data` | DD/MM/AAAA | `rotulo` (+ `placeholder`) | data de nascimento |
| `dinheiro` | valores em R$ | `rotulo` (+ `placeholder`) | renda, valor do imóvel |
| `lista` | caixa de seleção | `rotulo` | estado, cidade |
| `escolha` | cartões / botões de opção | `secao` + `opcoes` | Sim/Não, modalidade |
| `marcar` | caixa de marcação | `texto` | "Autorizo a CAIXA..." |

- `rotulo`: o texto em cima do campo, sem o `*`.
- `placeholder`: o texto cinza de exemplo dentro do campo (é o jeito mais
  seguro de achar o campo).
- `secao`: o começo do texto que fica **acima** das opções (a pergunta ou o
  título do bloco). Serve para não confundir opções iguais de perguntas
  diferentes, como dois "Sim, tenho!".
- `opcoes`: os textos das opções **como aparecem na tela**. Maiúsculas,
  acentos e o tipo de traço (– ou -) não importam.
- `pergunta`: o texto que aparece na página de Opções.
- `aguardarCodigo: true` (na tela): depois do Continuar, o robô espera até 10
  minutos por uma tela cadastrada (usado na espera do código por SMS).

Depois de mudar, clique em **↻ Recarregar** na extensão.

- `padrao`: o valor usado quando nada foi salvo nas Opções.
- `obrigatorio: true`: o campo não tem padrão possível (CPF, celular).

### Como o preenchimento funciona

- Campos de texto são achados pelo **placeholder** ou pelo **rótulo**.
- Cada site trata a digitação de um jeito, então o robô tenta **4 jeitos**, um
  depois do outro, até o valor certo ficar no campo: digitar como uma pessoa,
  eventos de teclado completos, colar e pôr o valor direto. (No site da CAIXA,
  data de nascimento e renda não aceitavam o primeiro jeito.)
- Listas comuns são escolhidas pelo texto da opção; se ela não existir, a
  primeira da lista. Listas "desenhadas" pelo
  site são abertas e a opção é clicada. Se a lista estiver carregando (a
  Cidade, logo depois do Estado), o robô espera e tenta de novo.
- Opções em cartões: o robô acha o texto da `secao` e clica na opção dentro
  daquele bloco.

### Problemas comuns

| Problema | O que fazer |
| --- | --- |
| "Esta tela não está cadastrada" logo no começo | Abra a primeira tela da simulação, Seus dados pessoais (ou cadastre a tela em `campos.js`) |
| "não encontrado nesta tela" | O texto da tela mudou: confira `rotulo`, `placeholder` ou `secao` em `campos.js` |
| "não achei ... na lista" | Confira como a opção está escrita na tela (ex.: a cidade) |
| "a tela não avançou" | A página mostrou um erro: veja a mensagem, corrija e clique no ícone de novo |
| Ícone mostra `!` e "Não consegui acessar esta aba" | Recarregue a página e clique de novo |
| Mudei um arquivo e nada mudou | Clique em **↻ Recarregar** em `chrome://extensions` |
