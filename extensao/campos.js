// ÚNICO lugar onde as telas e os campos são cadastrados.
// A página de Opções, o clique no ícone e o preenchimento leem daqui.
// Para automatizar uma tela ou um campo novo, mexa só aqui e recarregue a extensão.
//
// Ordem da Simulação completa: Seus dados pessoais -> (código por SMS) ->
// Sobre o imóvel -> Modalidades. Mantenha a lista nessa ordem: é a ordem da
// página de Opções. (O robô reconhece cada tela pelo TÍTULO grande no topo
// dela, então funciona mesmo começando do meio.)
// O robô preenche os campos na ordem da lista e depois clica em "Continuar".
//
// Tipos de campo:
//   texto     texto livre, sem máscara           -> rotulo (+ placeholder)
//   digitos   números com máscara (CPF, telefone) -> rotulo (+ placeholder)
//   data      DD/MM/AAAA                          -> rotulo (+ placeholder)
//   dinheiro  valores em R$                       -> rotulo (+ placeholder)
//   lista     caixa de seleção (Estado, Cidade)   -> rotulo (se o valor não existir, escolhe a 1ª opção)
//   escolha   cartões/botões de opção             -> secao (texto acima das opções) + opcoes (textos EXATOS)
//                                                    (se o valor não existir, clica na 1ª opção que achar)
//   marcar    caixa de marcação                   -> texto (começo do texto ao lado da caixa)
//
// "rotulo" é o texto que aparece em cima do campo, sem o "*".
// "placeholder" é o texto cinza de exemplo dentro do campo (ajuda a achar o campo).
// "pergunta" é só o texto mostrado na página de Opções.
// "padrao" é o valor usado quando nada foi salvo nas Opções (bom para testar).
// "obrigatorio: true": não tem padrão possível; sem ele o robô abre as Opções.

self.LAUDO_TELAS = [
  {
    titulo: "Seus dados pessoais",
    // Depois do Continuar, a CAIXA manda um código por SMS para o cliente.
    // O robô espera (até 10 minutos) você digitar o código e seguir.
    aguardarCodigo: true,
    campos: [
      // CPF e celular têm de ser reais: o código de verificação chega por SMS nesse celular
      { chave: "cpf",                tipo: "digitos",  rotulo: "CPF",                placeholder: "000.000.000-00",  obrigatorio: true },
      { chave: "data_nascimento",    tipo: "data",     rotulo: "Data de nascimento", placeholder: "DD/MM/AAAA",      padrao: "01/01/1990" },
      { chave: "telefone_celular",   tipo: "digitos",  rotulo: "Telefone celular",   placeholder: "(00) 00000-0000", obrigatorio: true },
      { chave: "renda_bruta_mensal", tipo: "dinheiro", rotulo: "Renda bruta mensal", placeholder: "R$ 0,00",         padrao: "5.000,00" },
      { chave: "fgts_3_anos_ou_mais", tipo: "escolha", pergunta: "3 anos ou mais de trabalho com FGTS?",
        secao: "Você tem, somando todos os empregos", opcoes: ["Sim, tenho 3 anos ou mais", "Não, tenho menos de 3 anos"],
        padrao: "Sim, tenho 3 anos ou mais" },
      { chave: "mais_de_um_comprador", tipo: "escolha", pergunta: "Mais de um comprador e/ou dependente?",
        secao: "Possui mais de um comprador", opcoes: ["Sim, tenho!", "Não, só eu"],
        padrao: "Não, só eu" },
      { chave: "autorizacao", tipo: "marcar", texto: "Autorizo a CAIXA",
        pergunta: "Marcar \"Autorizo a CAIXA a coletar e armazenar meus dados...\" (o dono do CPF autorizou)",
        padrao: true },
    ],
  },
  {
    titulo: "Sobre o imóvel",
    campos: [
      { chave: "tipo_imovel", tipo: "escolha", pergunta: "Tipo de imóvel",
        secao: "Tipo de imóvel", opcoes: ["Residencial", "Comercial"], padrao: "Residencial" },
      { chave: "objetivo", tipo: "escolha", pergunta: "O que você deseja?",
        secao: "O que você deseja?",
        opcoes: ["Comprar novo", "Comprar usado", "Comprar terreno", "Construir",
                 "Pegar empréstimo", "Imóveis CAIXA", "Reformar ou ampliar", "Reforma Casa Brasil"],
        padrao: "Comprar novo" },
      { chave: "valor_imovel", tipo: "dinheiro", rotulo: "Valor do imóvel", padrao: "200.000,00" },
      { chave: "estado", tipo: "lista", rotulo: "Estado", padrao: "PI" },
      { chave: "cidade", tipo: "lista", rotulo: "Cidade", padrao: "TERESINA" },
      { chave: "subsidio", tipo: "escolha",
        pergunta: "Já recebeu subsídio do governo (FGTS/União) a partir de maio de 2005?",
        secao: "Você já recebeu algum subsídio do governo", opcoes: ["Sim", "Não"], padrao: "Não" },
      { chave: "outro_imovel", tipo: "escolha", pergunta: "Possui outro imóvel na mesma cidade?",
        secao: "Você possui outro imóvel na mesma cidade", opcoes: ["Sim, tenho!", "Não tenho"],
        padrao: "Não tenho" },
    ],
  },
  {
    titulo: "Modalidades",
    campos: [
      { chave: "modalidade", tipo: "escolha", pergunta: "Modalidade",
        secao: "Escolha uma modalidade",
        opcoes: [
          "Programa Minha Casa, Minha Vida - Recursos FGTS: Imóvel vinc. a Empreendimento financiado na CAIXA",
          "Programa Minha Casa, Minha Vida - Recursos FGTS",
          "Programa Minha Casa, Minha Vida/Pró-Cotista - Recursos FGTS",
          "SBPE (TR): Imóvel vinculado a Empreendimento Financiado na CAIXA - Taxa Balcão",
          "SBPE (TR): Taxa Balcão",
        ],
        padrao: "Programa Minha Casa, Minha Vida - Recursos FGTS: Imóvel vinc. a Empreendimento financiado na CAIXA" },
    ],
  },
];
