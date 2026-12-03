# Teste em produção

Roteiro em duas fases. A **fase 1** valida servidor, HTTPS, login e navegador
remoto usando a página de teste, sem tocar no sistema da CAIXA. A **fase 2**
só começa com a autorização formal.

## O que você precisa

- Um servidor Linux (Ubuntu 22.04 ou 24.04) com **2 vCPU e 4 GB de RAM** no
  mínimo (o Chromium consome memória). Prefira região **Brasil**: dados
  pessoais (LGPD) e menor chance de o sistema bloquear acesso vindo do exterior.
- Um domínio ou subdomínio (ex.: `app.seudominio.com.br`) com registro **A**
  apontando para o IP do servidor.
- Portas **80 e 443** liberadas no firewall. Nenhuma outra precisa ser aberta.

## Fase 1 — subir com a página de teste

No servidor (via SSH):

```bash
# 1. Docker
curl -fsSL https://get.docker.com | sh

# 2. Código
git clone -b feat/plataforma-saas https://github.com/FBorges44/BOT.git
cd BOT

# 3. Configuração
cp .env.example .env
nano .env
```

No `.env`, preencha:

```dotenv
DOMINIO=app.seudominio.com.br
FLASK_SECRET_KEY=<cole a saída de: openssl rand -hex 32>
```

Deixe `AUTOMACAO_AUTORIZADA=false` e `URL_INICIAL` apontando para a página de teste.

```bash
# 4. Subir (a primeira vez demora alguns minutos)
docker compose -f docker-compose.yml -f docker-compose.producao.yml up -d --build

# 5. Criar o usuário da plataforma (a senha é pedida no terminal)
docker compose run --rm app python -m scripts.criar_usuario seu@email.com "Seu Nome"
```

Abra `https://app.seudominio.com.br` e confira:

| Teste | Esperado |
| --- | --- |
| Abrir o site | cadeado (HTTPS) e tela de login |
| Senha errada 5 vezes | mensagem de bloqueio por 15 minutos |
| Entrar | painel com o formulário e a tela remota mostrando "Sistema fictício — Página 1" |
| Preencher e clicar no botão | ✔ em todos os campos e a página preenchida na tela remota |
| Abrir `https://app.seudominio.com.br/tela-remota/vnc.html` numa aba anônima | erro 401 (sem login, sem tela) |
| `curl -m 5 http://IP-DO-SERVIDOR:9223` e `:6080` de outra máquina | sem resposta (portas internas não expostas) |

Comandos úteis:

```bash
docker compose -f docker-compose.yml -f docker-compose.producao.yml logs -f app        # logs da plataforma
docker compose -f docker-compose.yml -f docker-compose.producao.yml logs -f navegador  # logs do navegador remoto
docker compose -f docker-compose.yml -f docker-compose.producao.yml restart navegador   # reiniciar o navegador (limpa a sessão)
git pull && docker compose -f docker-compose.yml -f docker-compose.producao.yml up -d --build  # atualizar
```

## Fase 2 — sistema da CAIXA (somente com autorização)

1. No `.env`:
   ```dotenv
   URL_INICIAL=<endereço de login do sistema da CAIXA>
   HOSTS_PERMITIDOS=127.0.0.1,localhost,app,caixa.gov.br
   AUTOMACAO_AUTORIZADA=true
   AUTORIZACAO_REFERENCIA=<nº do ofício/termo que autoriza>
   ```
2. `docker compose -f docker-compose.yml -f docker-compose.producao.yml up -d --build`
3. Na tela remota, faça login no sistema e abra a primeira página. Se o
   sistema recusar o acesso a partir do servidor, pare aqui e trate com a CAIXA
   (liberação de IP), sem tentar contornar.
4. Clique em **Mapear campos desta página**, baixe o `mapa_campos.json`,
   revise e coloque em `config/mapa_campos.json` no servidor.
5. Suba de novo com `--build` e faça o primeiro preenchimento com dados de
   teste, conferindo campo a campo **sem enviar**.

## Se algo der errado

- **Site não abre / sem HTTPS:** confira o DNS (`ping app.seudominio.com.br`
  deve mostrar o IP do servidor) e as portas 80/443; veja `logs caddy`.
- **"Navegador remoto indisponível":** `logs navegador`; se o Chromium estiver
  reiniciando em loop, aumente a memória do servidor.
- **Tela remota preta:** recarregue a página; se persistir, `restart navegador`.
- **Aplicação não sobe com "Configuração insegura":** falta `FLASK_SECRET_KEY`
  (32+ caracteres) no `.env`.
