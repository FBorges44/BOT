# Robô de preenchimento automático (AutoSimil)

Este projeto é um robô em Python que abre um sistema no navegador e preenche
os campos de um formulário sozinho, usando os valores que você escreveu num
arquivo (`dados.json`).

**O que o robô faz:**

- abre o navegador no endereço do sistema;
- espera **você** fazer login e abrir a tela do formulário;
- preenche os campos, um por um;
- espera você conferir.

**O que o robô NÃO faz:**

- não digita nem guarda sua senha (o login é sempre feito por você);
- não clica em salvar, enviar ou finalizar (quem confere e envia é você);
- não passa por CAPTCHA nem por verificação em duas etapas.

---

## Sumário

1. [Arquivos do projeto](#1-arquivos-do-projeto)
2. [Instalação (só na primeira vez)](#2-instalação-só-na-primeira-vez)
3. [Primeiro teste: formulário de treino](#3-primeiro-teste-formulário-de-treino)
4. [Apontar o robô para o AutoSimil](#4-apontar-o-robô-para-o-autosimil)
5. [Descobrir os campos da tela](#5-descobrir-os-campos-da-tela)
6. [Montar o dados.json](#6-montar-o-dadosjson)
7. [Preencher no AutoSimil](#7-preencher-no-autosimil)
8. [Testes para saber se está funcionando](#8-testes-para-saber-se-está-funcionando)
9. [Como o código funciona](#9-como-o-código-funciona)
10. [Problemas comuns](#10-problemas-comuns)
11. [Cuidados](#11-cuidados)
12. [Exercícios para aprender](#12-exercícios-para-aprender)

---

## 1. Arquivos do projeto

| Arquivo | Para que serve | Você precisa editar? |
| --- | --- | --- |
| `configuracao.py` | Endereço do sistema e velocidade do robô | **Sim**, uma vez |
| `dados.json` | Os valores que vão em cada campo | **Sim**, sempre que mudar os dados |
| `preencher.py` | O robô que preenche o formulário | Não |
| `listar_campos.py` | Mostra quais campos existem numa tela | Não |
| `navegador.py` | Funções usadas pelos dois scripts acima | Não |
| `formulario.html` | Formulário de teste, para treinar sem usar o sistema real | Não |
| `requirements.txt` | Lista de bibliotecas que o projeto usa | Não |

---

## 2. Instalação (só na primeira vez)

### O que você precisa ter

- **Python 3** instalado. Para conferir, abra um terminal e digite `py --version`.
  Se não funcionar, baixe em <https://www.python.org/downloads/> e, na
  instalação, marque a opção **"Add Python to PATH"**.
- **VS Code** (recomendado).

### Passo a passo

1. Abra a pasta do projeto no VS Code (**Arquivo → Abrir Pasta**).
2. Abra o terminal do VS Code: **Ctrl + '** (Ctrl + aspas simples).
3. Rode os comandos abaixo, um de cada vez:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m playwright install chromium
```

O que cada comando faz:

| Comando | O que faz |
| --- | --- |
| `py -m venv venv` | Cria uma pasta `venv` com um Python só deste projeto. Se ela já existir, pule este comando. |
| `.\venv\Scripts\Activate.ps1` | Ativa esse Python. Deve aparecer `(venv)` no começo da linha do terminal. |
| `pip install -r requirements.txt` | Instala o **Playwright**, a biblioteca que controla o navegador. |
| `python -m playwright install chromium` | Baixa o navegador que o robô usa. |

> **Erro ao ativar?** Se o PowerShell disser que a execução de scripts está
> desabilitada, rode antes `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`
> e tente ativar de novo.

### Nas próximas vezes

Sempre que abrir o VS Code para usar o robô, só precisa ativar o ambiente:

```powershell
.\venv\Scripts\Activate.ps1
```

---

## 3. Primeiro teste: formulário de treino

Antes de usar o sistema real, teste com o formulário de treino que vem no
projeto.

1. Abra `configuracao.py` e confira se está assim:

   ```python
   ENDERECO = ""
   ```

   Com o endereço vazio, o robô usa o `formulario.html` desta pasta.

2. No terminal, rode:

   ```powershell
   python preencher.py
   ```

**Está funcionando se:**

- abriu uma janela do navegador com o título "Laudo de Engenharia";
- você viu os campos sendo preenchidos um por um;
- o terminal mostrou uma linha `[OK]` para cada campo e, no final,
  `9 de 9 campos preenchidos.`

Para fechar o navegador, volte ao terminal e aperte **Enter**.

---

## 4. Apontar o robô para o AutoSimil

Para o robô abrir o AutoSimil em vez do formulário de treino, basta mudar
**uma linha** em `configuracao.py`.

1. Abra o AutoSimil no seu Chrome, como você faz sempre.
2. Clique na barra de endereço e copie o endereço (**Ctrl + C**). Pode ser o
   da tela de login ou o da tela inicial.
3. No VS Code, abra `configuracao.py` e cole o endereço **entre aspas**:

   ```python
   ENDERECO = "https://cole-aqui-o-endereco-do-autosimil"
   ```

4. Salve com **Ctrl + S**.

Para voltar a treinar com o formulário de teste, deixe de novo `ENDERECO = ""`.

> **Importante:** o robô abre uma janela de navegador **nova e separada** do
> seu Chrome de sempre. É nessa janela nova que você faz o login.

---

## 5. Descobrir os campos da tela

O robô encontra cada campo pelo **nome interno** dele no HTML (o atributo
`name`), que normalmente é diferente do texto que aparece na tela. O
`listar_campos.py` descobre esses nomes para você.

1. Rode:

   ```powershell
   python listar_campos.py
   ```

2. Na janela que abrir:
   - faça login com o seu usuário;
   - navegue até a tela do formulário que você quer preencher.
3. Volte ao terminal do VS Code e aperte **Enter**.

O terminal vai mostrar algo parecido com:

```
9 campos encontrados:

  municipio                      text       Município
  estado                         text       Estado
  tipo_imovel                    select     Tipo de imóvel  opções: ['Selecione', 'Residencial', 'Comercial']
  ...
```

| Coluna | Significado |
| --- | --- |
| 1ª | Nome interno do campo: é isso que vai no `dados.json` |
| 2ª | Tipo: `text` (texto), `number` (número), `select` (lista de opções), `checkbox` (caixa de marcação), `textarea` (texto longo) |
| 3ª | O texto que aparece na tela, para você reconhecer o campo |
| opções | Para listas (`select`), as opções disponíveis |

O script também cria o arquivo **`campos_encontrados.json`** com todos os
nomes já prontos, esperando os valores.

> O `listar_campos.py` lê só os **nomes** dos campos, nunca os valores
> digitados na tela.

---

## 6. Montar o dados.json

1. Abra `campos_encontrados.json` e copie todo o conteúdo.
2. Abra `dados.json`, apague o que tem lá e cole.
3. Escreva o valor de cada campo entre as aspas.
4. **Apague as linhas dos campos que o robô não deve preencher.**
5. Salve com **Ctrl + S**.

Exemplo:

```json
{
  "municipio": "Teresina",
  "estado": "PI",
  "tipo_imovel": "Residencial",
  "area_construida": "120.50",
  "possui_garagem": true
}
```

### Regras do JSON (se errar, o robô não abre o arquivo)

- Textos sempre entre **aspas duplas**: `"Teresina"`.
- Uma vírgula entre cada linha, **mas não depois da última**.
- Tudo entre chaves `{ }`.

### Regras por tipo de campo

| Tipo de campo | Como escrever o valor | Exemplo |
| --- | --- | --- |
| Texto ou número | Entre aspas, como você digitaria na tela | `"120.50"` |
| Lista (`select`) | O texto da opção **exatamente** como aparece na tela, com acentos | `"Médio"` |
| Caixa de marcação (`checkbox`) | `true` (marcar) ou `false` (desmarcar), **sem aspas** | `true` |

> **Dica:** comece com só 2 ou 3 campos no `dados.json`. Quando funcionar,
> acrescente o resto.

---

## 7. Preencher no AutoSimil

1. Rode:

   ```powershell
   python preencher.py
   ```

2. Na janela que abrir, faça login e abra a tela do formulário.
3. Volte ao terminal e aperte **Enter**.
4. Acompanhe o robô preenchendo. No terminal aparece `[OK]` para cada campo.
5. **Confira todos os campos no navegador.**
6. Se estiver tudo certo, salve ou envie **você mesmo**, pelo sistema.
7. Volte ao terminal e aperte **Enter** para fechar o navegador.

> Use **dados de teste**, e não de clientes reais, nas primeiras vezes.

---

## 8. Testes para saber se está funcionando

Faça estes testes com o formulário de treino (`ENDERECO = ""`). Eles mostram
como o robô reage quando algo está errado. **Desfaça cada mudança depois do
teste.**

| Teste | O que mudar | Resultado esperado |
| --- | --- | --- |
| Tudo certo | Nada | `9 de 9 campos preenchidos.` |
| Campo que não existe | No `dados.json`, troque `"municipio"` por `"cidade"` | `[AVISO] Campo 'cidade' não encontrado nesta tela. Pulando.` e `8 de 9 campos preenchidos.` |
| Opção que não existe | No `dados.json`, troque `"Médio"` por `"Medio"` (sem acento) | O robô para por cerca de 30 segundos e mostra um erro de tempo esgotado (*Timeout*), porque essa opção não existe na lista |
| Valor diferente | No `dados.json`, troque `"Teresina"` por outra cidade | O novo valor aparece no formulário |
| Velocidade | Em `configuracao.py`, mude `VELOCIDADE = 300` para `0` | O preenchimento fica quase instantâneo |
| Listar campos | Rode `python listar_campos.py` | Lista 9 campos e cria `campos_encontrados.json` |

Se todos derem o resultado esperado, o robô está funcionando. Aí faça o teste
no AutoSimil ([seção 7](#7-preencher-no-autosimil)).

---

## 9. Como o código funciona

### A ideia principal

Cada campo de um formulário na web tem um nome interno no HTML. Por exemplo,
no `formulario.html`:

```html
<input name="municipio" type="text">
```

E no `dados.json`:

```json
"municipio": "Teresina"
```

O robô lê o `dados.json` e, para cada linha, procura na página o campo com
`name="municipio"` e escreve `Teresina` nele.

### O caminho de uma execução do `preencher.py`

```
preencher.py
   │
   ├─ 1. Lê o dados.json  ──────────────► dicionário {nome: valor}
   │
   ├─ 2. abrir()  (navegador.py)
   │      ├─ ENDERECO vazio?  ─► abre o formulario.html
   │      └─ ENDERECO preenchido? ─► abre o sistema e espera você
   │                                  fazer login e apertar Enter
   │
   ├─ 3. Para cada campo do dados.json:
   │      ├─ achar_campo()  (navegador.py) procura o name na página
   │      │                 e dentro de frames
   │      ├─ não achou?  ─► [AVISO] e pula
   │      └─ achou?      ─► lista (select): escolhe a opção
   │                        caixa de marcação: marca/desmarca
   │                        outros: escreve o valor
   │
   └─ 4. Espera você conferir e apertar Enter para fechar
```

### Os comandos do Playwright usados

| Comando | O que faz |
| --- | --- |
| `p.chromium.launch(headless=False)` | Abre o navegador visível na tela |
| `pagina.goto(endereco)` | Abre um endereço |
| `pagina.locator('[name="municipio"]')` | Procura o elemento com esse `name` |
| `campo.fill("Teresina")` | Apaga o campo e escreve o texto |
| `campo.select_option(label="Médio")` | Escolhe uma opção de uma lista |
| `campo.set_checked(True)` | Marca uma caixa de marcação |
| `pagina.frames` | Lista os frames da página (sistemas antigos costumam usar) |

---

## 10. Problemas comuns

| Problema | Causa provável | Solução |
| --- | --- | --- |
| `py` ou `python` não é reconhecido | Python não instalado ou fora do PATH | Reinstale marcando **"Add Python to PATH"** e reabra o VS Code |
| `No module named 'playwright'` | Ambiente `venv` não ativado | Rode `.\venv\Scripts\Activate.ps1` |
| `Executable doesn't exist` | Navegador do Playwright não baixado | Rode `python -m playwright install chromium` |
| `JSONDecodeError` | Erro de digitação no `dados.json` | Confira aspas, vírgulas e chaves ([seção 6](#regras-do-json-se-errar-o-robô-não-abre-o-arquivo)) |
| `[AVISO] Campo 'x' não encontrado` | O nome não existe nessa tela, ou você apertou Enter na tela errada | Rode `listar_campos.py` na tela certa e confira o nome |
| `0 campos encontrados` | Apertou Enter antes de a tela carregar, ou a tela usa outra estrutura | Espere a tela carregar e tente de novo; se continuar, peça ajuda mandando o que apareceu no terminal |
| Erro de *Timeout* num campo de lista | O valor não é igual ao texto da opção | Copie o texto da opção exatamente como `listar_campos.py` mostra |
| O campo é preenchido, mas o sistema não aceita | O campo tem máscara (CPF, data, dinheiro) | Escreva o valor no formato que você digitaria na tela, por exemplo `"03/12/2026"` |
| O robô preencheu a aba errada | O sistema abriu a tela em outra aba | O robô usa a aba mais recente: feche as outras abas antes de apertar Enter |

---

## 11. Cuidados

- **Confira sempre** os campos antes de salvar. O robô preenche, mas a
  responsabilidade pelo conteúdo é de quem envia.
- **Não coloque senhas** no `dados.json` nem em nenhum arquivo do projeto.
- **Não envie para o GitHub** um `dados.json` com dados reais de clientes
  (CPF, nomes, endereços). Use dados de exemplo no repositório.
- Se o AutoSimil for um sistema da CAIXA ou de um cliente, **confirme que o
  uso de automação é permitido** antes de usar com dados reais.

---

## 12. Tela "Seus dados pessoais" (Simulação completa)

Essa tela é diferente: é um site moderno, sem `name` fixo nos campos e com
máscaras (CPF, data, telefone, dinheiro). Por isso ela tem um robô próprio,
o `preencher_dados_pessoais.py`, que acha os campos **pelo que aparece na tela**
(o texto de exemplo dentro do campo, como `000.000.000-00`) e clica nos cartões
de Sim/Não pelo texto da opção.

1. Preencha o `dados_pessoais.json`:

   ```json
   {
     "cpf": "123.456.789-09",
     "data_nascimento": "15/03/1990",
     "telefone_celular": "(86) 99999-1234",
     "renda_bruta_mensal": "3.500,00",
     "fgts_3_anos_ou_mais": true,
     "mais_de_um_comprador": false
   }
   ```

   - CPF, data e telefone: pode escrever com ou sem pontos e traços.
   - Renda: `"3.500,00"`, `"3500"` ou `3500` dão todos **R$ 3.500,00**.
   - As duas perguntas: `true` = Sim, `false` = Não. Apague a linha para o robô
     não responder.

2. Treine primeiro com `ENDERECO = ""` em `configuracao.py`: o robô abre o
   `formulario_dados_pessoais.html`, uma imitação da tela.
3. Rode `python preencher_dados_pessoais.py`. No sistema real, abra a tela
   "Seus dados pessoais" e aperte Enter no terminal.

**O robô não marca** "Autorizo a CAIXA a coletar..." (é o consentimento do
cliente) e **não clica em Continuar** (isso manda o código por SMS para o
celular do cliente). Esses dois passos são sempre seus.

> Não envie para o GitHub um `dados_pessoais.json` com dados reais.

---

## 13. Extensão do Chrome (um clique no sistema da CAIXA)

A pasta `extensao/` preenche a tela **Seus dados pessoais** direto no seu
Chrome de sempre, já logado, com **um clique** no ícone. Não precisa de Python
nem de terminal.

### Instalar (só na primeira vez)

1. No Chrome, abra `chrome://extensions`.
2. Ligue o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha a pasta `extensao`.
4. Clique no ícone de quebra-cabeça da barra do Chrome e **fixe** a extensão
   "Laudo.AI - Preencher dados pessoais".

### Salvar os dados do cliente

1. Clique com o **botão direito** no ícone da extensão → **Opções**.
   (No primeiro clique, sem dados salvos, essa página abre sozinha.)
2. Preencha CPF, data, telefone, renda e as duas perguntas.
3. Clique em **Salvar**.

### Usar

1. No sistema da CAIXA, abra a tela **Seus dados pessoais**.
2. **Clique no ícone da extensão.** Pronto: a tela é preenchida.
3. O ícone mostra o resultado:

   | No ícone | Significado |
   | --- | --- |
   | `6/6` verde | Tudo preenchido |
   | `4/6` laranja | Algo ficou faltando: passe o mouse no ícone para ver o quê |
   | `!` vermelho | Não deu para acessar a aba |

4. Confira, marque **"Autorizo a CAIXA..."** e clique em **Continuar** você mesmo.

Os dados ficam guardados **só neste computador**, no próprio Chrome. Na página
de Opções, use **Apagar dados** ao terminar o atendimento do cliente.

### Arquivos

| Arquivo | Para que serve |
| --- | --- |
| `manifest.json` | Apresenta a extensão para o Chrome (nome e permissões) |
| `background.js` | Responde ao clique no ícone e mostra o resultado nele |
| `opcoes.html` / `opcoes.js` | Página onde você salva os dados do cliente |
| `preencher.js` | Roda dentro da tela da CAIXA e preenche os campos |

Depois de atualizar os arquivos (`git pull`), clique em **Recarregar** (↻) na
extensão, em `chrome://extensions`.
