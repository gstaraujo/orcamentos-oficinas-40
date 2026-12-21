/**
 * Formata valores numéricos em Real Brasileiro (BRL).
 * @param {number} value
 * @returns {string}
 */
export function formatCurrencyBRL(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(num);
}

/**
 * Retorna o subtotal efetivo de um item, respeitando o "Valor total" da planilha (que inclui Frete
 * ou regras específicas da linha) ou calculando (quantity * price + shipping).
 */
export function getItemEffectiveSubtotal(item) {
  if (!item) return 0;
  if (typeof item.totalPrice === 'number' && Number.isFinite(item.totalPrice)) {
    return Number(item.totalPrice.toFixed(2));
  }
  const qty = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
  const price = Number(item.price) || 0;
  const shipping = Number(item.shipping) || 0;
  return Number((qty * price + shipping).toFixed(2));
}

/**
 * Calcula o Valor Total Global dos itens somando o subtotal efetivo de cada linha.
 * @param {Array} items
 * @returns {number}
 */
export function calculateItemsGlobalTotal(items = []) {
  const total = items.reduce(
    (acc, item) => acc + getItemEffectiveSubtotal(item),
    0
  );
  return Number(total.toFixed(2));
}

/**
 * Calcula o somatório estrito da coluna "Valor total" original da planilha (sheetRowTotal).
 * @param {Array} items
 * @returns {number}
 */
export function calculateSheetColumnTotal(items = []) {
  const total = items.reduce((acc, item) => {
    const val =
      typeof item.sheetRowTotal === 'number'
        ? item.sheetRowTotal
        : getItemEffectiveSubtotal(item);
    return acc + val;
  }, 0);
  return Number(total.toFixed(2));
}

/**
 * Calcula o total de frete somado de todos os itens.
 * @param {Array} items
 * @returns {number}
 */
export function calculateItemsShippingTotal(items = []) {
  const total = items.reduce(
    (acc, item) => acc + (Number(item.shipping) || 0),
    0
  );
  return Number(total.toFixed(2));
}

/**
 * Varre o estado principal JSON e realiza o download de um arquivo Markdown (.md)
 * padronizado contendo título, justificativa, itens com especificações, comparativo de
 * orçamentos (se ativo) e conclusão.
 *
 * @param {object} state Estado Principal JSON
 * @param {boolean} showQuotesComparison Indica se a comparação de orçamentos está visível
 */
export function exportStateToMarkdown(state, showQuotesComparison = false) {
  const {
    title = 'Termo de Referência - Laboratório Oficinas 4.0',
    justification = '',
    items = [],
    quotes = [],
    winnerQuoteId = '',
    conclusion = '',
  } = state || {};

  const globalItemsTotal = calculateItemsGlobalTotal(items);
  const totalShipping = calculateItemsShippingTotal(items);
  const winnerQuote = quotes.find((q) => q.id === winnerQuoteId) || null;
  const dateStr = new Date().toLocaleDateString('pt-BR');

  const lines = [];

  lines.push(`# ${title}`);
  lines.push(`**Unidade:** Gestor de Aquisições - Laboratório Oficinas 4.0  `);
  lines.push(`**Data de Emissão:** ${dateStr}  `);
  lines.push(`**Total de Itens:** ${items.length}  `);
  if (totalShipping > 0) {
    lines.push(`**Total de Fretes Inclusos:** ${formatCurrencyBRL(totalShipping)}  `);
  }
  lines.push(
    `**Valor Total Global do Orçamento:** ${formatCurrencyBRL(globalItemsTotal)}`
  );
  lines.push('');
  lines.push('---');
  lines.push('');

  lines.push('## 1. Justificativa da Aquisição');
  lines.push('');
  lines.push(justification.trim() || '_Justificativa não preenchida._');
  lines.push('');

  lines.push('## 2. Relação de Itens, Fornecedores e Especificações Técnicas');
  lines.push('');

  if (items.length === 0) {
    lines.push('_Nenhum item cadastrado._');
    lines.push('');
  } else {
    items.forEach((item, index) => {
      const qty = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
      const unitPrice = Number(item.price) || 0;
      const shipping = Number(item.shipping) || 0;
      const subtotal = getItemEffectiveSubtotal(item);

      lines.push(
        `### 2.${index + 1}. ${item.name || 'Item sem nome'}${
          item.section && item.section !== 'Relação Principal'
            ? ` _(${item.section})_`
            : ''
        }`
      );
      if (item.provider) {
        lines.push(
          `- **Fornecedor / Razão Social:** ${item.provider}${
            item.cnpj ? ` (CNPJ: ${item.cnpj})` : ''
          }`
        );
      }
      lines.push(`- **Quantidade:** ${qty} un.`);
      lines.push(`- **Valor Unitário:** ${formatCurrencyBRL(unitPrice)}`);
      if (shipping > 0) {
        lines.push(`- **Frete:** ${formatCurrencyBRL(shipping)}`);
      }
      lines.push(`- **Valor Total do Item:** ${formatCurrencyBRL(subtotal)}`);
      if (item.link) {
        lines.push(`- **Link de Referência:** [Acessar link](${item.link})`);
      }
      lines.push('- **Detalhes e Especificações (`specs`):**');
      const specLines = String(item.specs || '')
        .split(/\r?\n/)
        .filter(Boolean);
      if (specLines.length > 0) {
        specLines.forEach((spec) => {
          lines.push(`  ${spec.startsWith('•') ? spec : `• ${spec}`}`);
        });
      } else {
        lines.push('  • Sem especificações adicionais.');
      }
      lines.push('');
    });

    lines.push(
      `> **Valor Total Global Calculado (${items.length} Itens):** **${formatCurrencyBRL(
        globalItemsTotal
      )}**`
    );
    lines.push('');
  }

  if (showQuotesComparison) {
    lines.push('## 3. Comparativo de Orçamentos (Cotações)');
    lines.push('');

    if (quotes.length === 0) {
      lines.push('_Nenhuma cotação registrada._');
      lines.push('');
    } else {
      quotes.forEach((quote, idx) => {
        const isWinner = quote.id === winnerQuoteId;
        const badge = isWinner ? ' 🏆 **(PROPOSTA VENCEDORA)**' : '';
        lines.push(
          `### Cotação ${idx + 1}: ${
            quote.provider || 'Fornecedor não informado'
          }${badge}`
        );
        lines.push(
          `- **Valor Total da Proposta:** ${formatCurrencyBRL(quote.totalValue)}`
        );
        lines.push(
          `- **Condições / Especificações da Proposta:** ${
            quote.specs || 'Conforme Termo de Referência'
          }`
        );
        const validLinks = Array.isArray(quote.links)
          ? quote.links.filter((l) => l && l.trim())
          : [];
        if (validLinks.length > 0) {
          lines.push('- **Links Comprobatórios:**');
          validLinks.forEach((linkUrl, lIdx) => {
            lines.push(`  - [Link ${lIdx + 1}](${linkUrl})`);
          });
        }
        lines.push('');
      });
    }

    if (winnerQuote) {
      lines.push('### Resumo da Proposta Homologada');
      lines.push(
        `- **Fornecedor Selecionado:** **${winnerQuote.provider}** (\`${winnerQuote.id}\`)`
      );
      lines.push(
        `- **Valor Global Vencedor:** **${formatCurrencyBRL(
          winnerQuote.totalValue
        )}**`
      );
      lines.push('');
    }
  }

  const conclusionSectionNum = showQuotesComparison ? '4' : '3';
  lines.push(`## ${conclusionSectionNum}. Conclusão e Parecer Técnico`);
  lines.push('');
  lines.push(conclusion.trim() || '_Conclusão não preenchida._');
  lines.push('');
  lines.push('---');
  lines.push(
    '*Documento gerado pelo sistema Gestor de Aquisições - Laboratório Oficinas 4.0*'
  );

  const markdownContent = lines.join('\n');
  const blob = new Blob([markdownContent], {
    type: 'text/markdown;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);

  const safeSlug =
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'termo-de-referencia-oficinas-4-0';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.setAttribute('download', `${safeSlug}.md`);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
