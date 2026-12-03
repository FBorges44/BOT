# Preenchimento automático de formulário

Um robô em Python que abre o sistema no navegador e preenche os campos
sozinho, usando os dados do `dados.json`. Quem faz o login e quem salva ou
envia é sempre você: o robô só preenche.

| Arquivo | Para que serve |
| --- | --- |
| `configuracao.py` | Endereço do sistema e velocidade do robô |
| `dados.json` | Os valores de cada campo |
| `preencher.py` | O robô: abre o sistema e preenche os campos |
| `listar_campos.py` | Descobre os nomes dos campos de uma tela |
| `navegador.py` | Funções usadas pelos dois scripts |
| `formulario.html` | Formulário de teste para treinar |

## Instalar (só na primeira vez)

No terminal, dentro da pasta do projeto:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m playwright install chromium
```

## 1. Treinar com o formulário de teste

Com `ENDERECO = ""` em `configuracao.py`:

```powershell
.\venv\Scripts\Activate.ps1
python preencher.py
```

O navegador abre o `formulario.html` e você vê cada campo sendo preenchido.

## 2. Usar no sistema real (AutoSimil)

**a) Coloque o endereço** em `configuracao.py`, o mesmo que você usa no Chrome:

```python
ENDERECO = "https://endereco-do-sistema"
```

**b) Descubra os campos da tela:**

```powershell
python listar_campos.py
```

O navegador abre o sistema. Faça login, abra a tela do formulário e pressione
**Enter** no terminal. O script mostra os campos encontrados (nome, tipo,
rótulo e opções) e salva um modelo em `campos_encontrados.json`.

**c) Monte o `dados.json`:** copie o conteúdo de `campos_encontrados.json`
para `dados.json` e preencha os valores. Apague os campos que o robô não deve
preencher.

- Campos de seleção: use o texto da opção como aparece na tela, por exemplo `"Médio"`.
- Caixas de marcação: use `true` ou `false`, sem aspas.

**d) Preencha:**

```powershell
python preencher.py
```

Faça login, abra a tela, pressione **Enter** e o robô preenche. Confira tudo
no navegador antes de salvar.

## Como ele sabe qual campo preencher?

Pelo atributo `name` do campo no HTML. Por exemplo, `<input name="municipio">`
recebe o valor de `"municipio": "Teresina"` no `dados.json`. Se a tela tiver
frames (comum em sistemas antigos), o robô procura dentro deles também.

## Se algo não funcionar

- **`[AVISO] Campo 'x' não encontrado`:** o nome no `dados.json` não existe
  nessa tela. Rode `listar_campos.py` de novo e confira.
- **Campo preenchido mas o sistema não aceita:** alguns campos têm máscara
  (CPF, data, dinheiro). Tente o valor no formato que você digitaria na tela.
- **O sistema abriu a tela em outra aba:** o robô usa a aba mais recente; feche
  as outras abas antes de pressionar Enter.

## Exercícios para aprender

1. Mude `VELOCIDADE` para `0` e veja a diferença.
2. Antes do `input(...)` final do `preencher.py`, acrescente
   `pagina.screenshot(path="resultado.png")` para guardar uma foto do resultado.
3. Faça o robô ler os dados de uma planilha Excel em vez do `dados.json`
   (pesquise a biblioteca `openpyxl`).
