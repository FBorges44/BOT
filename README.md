# Laudo.AI — MVP 01: automação da primeira página

Aplicação web que recebe os dados do engenheiro e preenche automaticamente a
**primeira página** de um sistema externo num **navegador remoto na nuvem**.
O engenheiro não instala nada: usa só o navegador.

> **Estado atual:** o MVP funciona de ponta a ponta contra uma **página de
> teste** (`/alvo-teste`). A automação do sistema da CAIXA fica **bloqueada**
> até existir autorização formal (ver [docs/MVP01.md](docs/MVP01.md)) e até
> recebermos o print da primeira página para mapear os campos.

## O que tem nesta versão

| Item | Onde |
| --- | --- |
| Tela de acesso à plataforma | `plataforma/templates/login.html` |
| Formulário com os campos da primeira página (gerado a partir do mapa) | `plataforma/templates/painel.html` + `config/mapa_campos.json` |
| Botão para iniciar o preenchimento | `plataforma/static/js/painel.js` → `POST /api/preencher` |
| Sessão de navegador remoto (Chromium + tela via noVNC) | `navegador/` + `docker-compose.yml` |
| Preenchimento e conferência campo a campo | `plataforma/automacao.py` |
| Mensagem de sucesso ou erro, com captura da página | painel |

Fora do escopo (de propósito): banco de dados, IA, dashboards, vários módulos
e **envio/finalização do formulário** — o robô só preenche; quem envia é o
engenheiro, depois de conferir.

## Como funciona

```
Engenheiro (navegador comum)
      │ HTTPS
      ▼
   nginx ──► Flask (login, formulário, API)  ──CDP (rede interna)──► Chromium remoto
      │                                                               ▲
      └──── /tela-remota (noVNC, só com sessão válida) ───────────────┘
```

1. O engenheiro entra na plataforma.
2. Na tela remota (ao lado do formulário), ele mesmo faz login no sistema
   externo e abre a primeira página. **A plataforma nunca vê nem guarda a senha
   da CAIXA**, e não interage com CAPTCHA ou MFA.
3. Preenche o formulário da plataforma e clica em **Preencher primeira página**.
4. A automação confere se a página aberta está na lista de sistemas
   permitidos e autorizados, preenche os campos na ordem do mapa e relê cada
   valor para conferir.
5. O painel mostra o resultado campo a campo. O engenheiro revisa na tela
   remota e envia por conta própria.

## Rodar em desenvolvimento (sem Docker)

```bash
python -m venv venv
source venv/bin/activate            # Windows: .\venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m playwright install chromium
cp .env.example .env                # Windows: Copy-Item .env.example .env
python -m scripts.criar_usuario seu@email.com "Seu Nome"
python app.py
```

Abra <http://127.0.0.1:5000>. Neste modo (`MODO_NAVEGADOR=local`) a
automação abre a página de teste num Chromium descartável e mostra a captura
do resultado. Para ver o navegador trabalhando, use `NAVEGADOR_HEADLESS=false`.

## Rodar com navegador remoto (Docker)

```bash
cp .env.example .env    # defina FLASK_SECRET_KEY
python -m scripts.criar_usuario seu@email.com "Seu Nome"   # cria config/usuarios.json
docker compose up --build
```

Abra <http://localhost:8080>. Só o nginx publica porta; o Chromium (CDP) e a
tela remota ficam numa rede interna. Em produção, coloque HTTPS na frente e
use `AMBIENTE=producao` e `COOKIE_SEGURO=true` (a aplicação se recusa a subir
sem isso).

> Nesta primeira versão há **um navegador remoto compartilhado**: um
> engenheiro por vez. Sessões isoladas por usuário estão no próximo passo.

## Testes

```bash
pytest
```

Inclui um teste de ponta a ponta que sobe a plataforma, abre o Chromium,
preenche a página de teste e confere todos os campos. Também cobre login,
bloqueio após 5 tentativas, CSRF, validação de dados e a trava de autorização.

## Colocar no sistema da CAIXA

Com a autorização formal em mãos ([docs/MVP01.md](docs/MVP01.md)):

1. No `.env`:
   ```dotenv
   URL_INICIAL=<endereço de login do sistema da CAIXA>
   HOSTS_PERMITIDOS=127.0.0.1,localhost,app,caixa.gov.br
   AUTOMACAO_AUTORIZADA=true
   AUTORIZACAO_REFERENCIA=<nº do ofício/termo que autoriza>
   ```
2. Suba com `docker compose up --build` e entre na plataforma.
3. Na tela remota, faça login no sistema da CAIXA e abra a primeira página.
4. Em **Configurar campos a partir de uma página**, clique em **Mapear campos
   desta página** e baixe o `mapa_campos.json` gerado (só a estrutura dos
   campos, nunca os valores).
5. Revise o arquivo (rótulos, ordem, campos que não devem ser preenchidos),
   salve em `config/mapa_campos.json` e reinicie com `docker compose up --build`.

A partir daí o formulário da plataforma mostra os campos da CAIXA e o botão
**Preencher primeira página** preenche direto na tela remota.

## Versão anterior

O robô local original (executado no computador do engenheiro) foi preservado
em [`legacy/mvp-local/`](legacy/mvp-local/README.md).
