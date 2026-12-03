# Preenchimento automático de formulário

Um script Python que abre o `formulario.html` no navegador e preenche os
campos sozinho, usando os dados do `dados.json`.

| Arquivo | Para que serve |
| --- | --- |
| `formulario.html` | O formulário que vai ser preenchido |
| `dados.json` | Os valores que vão em cada campo |
| `preencher.py` | O robô: lê os dados e preenche o formulário |

## Instalar (só na primeira vez)

No terminal, dentro da pasta do projeto:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m playwright install chromium
```

## Executar

```powershell
.\venv\Scripts\Activate.ps1
python preencher.py
```

O navegador abre e você vê cada campo sendo preenchido. No terminal aparece
`[OK]` para cada campo. Confira o formulário e pressione **Enter** para fechar.

## Como ele sabe qual campo preencher?

Pelo atributo `name`. No `formulario.html` existe:

```html
<input name="municipio" type="text">
```

E no `dados.json`:

```json
"municipio": "Teresina"
```

O script procura o elemento com `name="municipio"` e escreve `Teresina` nele.
Para mudar os valores, edite o `dados.json`.

## Exercícios para aprender

1. Mude os valores do `dados.json` e rode de novo.
2. Adicione um campo novo no formulário (ex.: `<input name="bairro">`) e o
   valor correspondente no `dados.json`.
3. Troque `slow_mo=500` por `slow_mo=0` e veja a diferença.
4. Troque `headless=False` por `headless=True`: o navegador fica invisível.
   Antes do `input(...)`, acrescente
   `pagina.screenshot(path="resultado.png")` para guardar uma foto do resultado.
5. Depois de preencher, faça o robô clicar no botão:
   `pagina.click("button")`, e veja a mensagem que aparece.
