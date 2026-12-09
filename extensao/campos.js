// ÚNICO lugar onde os campos são cadastrados.
// A página de Opções, o clique no ícone e o preenchimento leem daqui.
// Para automatizar um campo novo, acrescente uma linha aqui e recarregue a extensão.

self.LAUDO_CAMPOS = {
  // Campos de texto. O campo é achado na tela pelo "placeholder" (o texto
  // cinza de exemplo dentro dele) ou, se não achar, pelo "rotulo".
  // tipo: "texto" (sem máscara), "digitos" (CPF, telefone...), "data" ou "dinheiro".
  textos: [
    { chave: "cpf",                rotulo: "CPF",                placeholder: "000.000.000-00",  tipo: "digitos" },
    { chave: "data_nascimento",    rotulo: "Data de nascimento", placeholder: "DD/MM/AAAA",      tipo: "data" },
    { chave: "telefone_celular",   rotulo: "Telefone celular",   placeholder: "(00) 00000-0000", tipo: "digitos" },
    { chave: "renda_bruta_mensal", rotulo: "Renda bruta mensal", placeholder: "R$ 0,00",         tipo: "dinheiro" },
  ],

  // Perguntas de Sim/Não em cartões. "sim" e "nao" são os textos EXATOS das
  // opções na tela; "pergunta" é só o texto mostrado na página de Opções.
  perguntas: [
    { chave: "fgts_3_anos_ou_mais",  pergunta: "3 anos ou mais de FGTS?",
      sim: "Sim, tenho 3 anos ou mais", nao: "Não, tenho menos de 3 anos" },
    { chave: "mais_de_um_comprador", pergunta: "Mais de um comprador/dependente?",
      sim: "Sim, tenho!",               nao: "Não, só eu" },
  ],
};
