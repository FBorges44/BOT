# MVP 01 — condições, mapeamento e próximos passos

## 1. Antes de automatizar o sistema da CAIXA

Não presumimos que a automação esteja autorizada. Não encontramos API pública
para os sistemas usados por engenheiros credenciados; o acesso a esses sistemas
é feito com usuário e senha pessoais, liberados pela própria CAIXA. Por isso a
plataforma vem com uma trava:

- `HOSTS_RESTRITOS=caixa.gov.br` → qualquer página nesse domínio é recusada;
- a recusa só cai com `AUTOMACAO_AUTORIZADA=true` **e**
  `AUTORIZACAO_REFERENCIA` preenchida (a aplicação não sobe com uma sem a outra);
- o host também precisa estar em `HOSTS_PERMITIDOS`.

### Checklist de autorização

- [ ] Ler o termo de credenciamento/contrato e os termos de uso do sistema:
      há proibição de automação, robôs ou acesso por terceiros?
- [ ] Pedir confirmação por escrito à CAIXA (gestor do contrato/credenciamento)
      de que o preenchimento assistido por automação é permitido, e em quais telas.
- [ ] Confirmar que o login continua sendo feito pelo próprio engenheiro, com
      as próprias credenciais (sem compartilhamento de usuário).
- [ ] Confirmar a política sobre a origem dos acessos (IP de servidor em
      nuvem pode ser bloqueado ou exigir liberação).
- [ ] Avaliação LGPD: quais dados pessoais passam pela plataforma, base legal,
      tempo de guarda das capturas de tela, contrato com o provedor de nuvem.
- [ ] Registrar a referência (nº do ofício/termo) em `AUTORIZACAO_REFERENCIA`.

Sem essa autorização, a alternativa segura é o **preenchimento assistido**: a
plataforma valida e organiza os dados, e o engenheiro digita no sistema.

### O que a automação nunca faz

- não digita, lê ou armazena a senha da CAIXA;
- não tenta passar por CAPTCHA, MFA ou qualquer controle de acesso;
- não clica em salvar, enviar, confirmar ou finalizar (o mapa recusa seletores
  de botões);
- não atua em páginas fora da lista de hosts permitidos.

## 2. Mapear a primeira página

Material necessário:

1. **Print da primeira página** (ocultando dados pessoais, credenciais e
   informações confidenciais).
2. **Lista dos campos** a preencher, com os valores possíveis dos campos de seleção.
3. **Ordem** de preenchimento (alguns campos podem habilitar outros).
4. **Confirmação** de que a automação é permitida (seção 1).

Para obter os seletores, com a página aberta, clique com o botão direito no
campo → **Inspecionar**. Anote o atributo `name` ou `id`, por exemplo:
`<input name="nuMatricula">` vira `"seletor": "[name=\"nuMatricula\"]"`.
Se puder, envie esse HTML (sem dados preenchidos) junto com o print.

Formato de cada campo em `config/mapa_campos.json`:

```json
{
  "id": "municipio",
  "rotulo": "Município",
  "seletor": "[name=\"municipio\"]",
  "tipo": "texto",
  "obrigatorio": true,
  "tamanho_max": 120,
  "padrao": null,
  "opcoes": [],
  "dica": null
}
```

Tipos: `texto`, `texto_longo`, `numero`, `data` (AAAA-MM-DD), `selecao`
(exige `opcoes`), `caixa_marcacao`. A ordem da lista é a ordem de
preenchimento. Também ajuste `pagina` (título exibido) e `url_contem` (trecho
da URL que identifica a primeira página).

## 3. Riscos conhecidos deste MVP

| Risco | Situação no MVP 01 | Próximo passo |
| --- | --- | --- |
| Navegador remoto compartilhado | um engenheiro por vez | um container de navegador por sessão, criado e destruído sob demanda |
| Usuários em arquivo JSON | ok para teste | banco de dados + MFA para entrar na plataforma |
| Mudança no layout do sistema externo | o preenchimento falha campo a campo e avisa | monitorar e versionar o mapa |
| Capturas de tela com dados pessoais | ficam no volume `capturas` | política de retenção e exclusão automática |
| Bloqueio de acesso vindo da nuvem | não testado | validar com a CAIXA antes do piloto |

## 4. Critérios de aceite do MVP 01

- [x] Engenheiro entra na plataforma pelo navegador, sem instalar nada.
- [x] Formulário mostra os campos da primeira página, com validação.
- [x] Botão inicia o preenchimento no navegador remoto.
- [x] Cada campo é preenchido e conferido; o painel mostra sucesso ou o erro de cada campo.
- [x] Nenhum envio/finalização é feito pela automação.
- [x] Páginas fora da lista ou sem autorização são recusadas.
- [ ] Mapa trocado pela primeira página real (aguardando print).
- [ ] Autorização formal registrada (aguardando CAIXA).
