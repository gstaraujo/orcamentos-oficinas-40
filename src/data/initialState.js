export const INITIAL_ACQUISITION_STATE = {
  title:
    'Termo de Referência Inicial (Demonstração) - Instrumentação Básica - Lab Oficinas 4.0',
  justification:
    'Documento inicial de demonstração. Para gerar um orçamento completo automatizado com Inteligência Artificial, clique em "Importar Planilha de Compras (CSV)" ou em "Testar CSV na IA" no menu lateral esquerdo.',
  items: [
    {
      id: 'item-demo-1',
      name: 'Multímetro Digital True RMS de Bancada (Item de Demonstração)',
      quantity: 2,
      specs:
        '• Marca: Fluke\n• Modelo: 117 Electricians\n• Dimensões: 167x84x46mm\n• Cor: Amarelo e Preto',
      price: 1290.0,
      link: 'https://www.fluke.com/pt-br/produto/teste-eletrico/multimetros-digitais/fluke-117',
    },
    {
      id: 'item-demo-2',
      name: 'Paquímetro Digital Inox 150mm (Item de Demonstração)',
      quantity: 4,
      specs:
        '• Marca: Mitutoyo\n• Modelo: Absolute 500-196-30B\n• Dimensões: 150mm\n• Cor: Prata/Preto',
      price: 680.0,
      link: 'https://www.mitutoyo.com.br',
    },
  ],
  quotes: [
    {
      id: 'quote-1',
      provider: 'TechLab Suprimentos Industriais LTDA',
      totalValue: 5300.0,
      specs:
        'Entrega em até 10 dias úteis, frete CIF incluso para o Laboratório Oficinas 4.0 e garantia institucional de 12 meses.',
      links: ['https://techlab-exemplo.com.br/cotacao-oficinas40'],
    },
    {
      id: 'quote-2',
      provider: 'MakerPro Comércio de Eletrônicos S.A.',
      totalValue: 5565.0,
      specs:
        'Entrega em 15 dias corridos, faturamento via nota de empenho, garantia de 12 meses nos equipamentos de bancada.',
      links: ['https://makerpro-exemplo.com.br/orcamento-2026'],
    },
    {
      id: 'quote-3',
      provider: 'InovaEquip Soluções Educacionais ME',
      totalValue: 5830.0,
      specs:
        'Entrega em 20 dias úteis, assistência técnica autorizada nacional.',
      links: ['https://inovaequip-exemplo.com.br/proposta-lab40'],
    },
  ],
  winnerQuoteId: 'quote-1',
  conclusion:
    'Após análise das especificações técnicas e comparação das 3 (três) cotações coletadas, declara-se vencedora a proposta da empresa TechLab Suprimentos Industriais LTDA (quote-1), por apresentar o menor Valor Total Global compatível com os requisitos do Laboratório Oficinas 4.0.',
};
