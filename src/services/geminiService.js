import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Converte qualquer representação monetária brasileira ("R$ 1.072,74", "R$209,90", "26,00")
 * ou internacional/numérica ("1072.74", "357.58", 357.58) para número float de 2 casas decimais.
 */
export function parseFlexiblePrice(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Number(raw.toFixed(2)) : 0;
  }
  if (raw === null || raw === undefined) return 0;

  let str = String(raw)
    .replace(/[R$\sA-Za-z]/g, '')
    .trim();
  if (!str) return 0;

  const lastComma = str.lastIndexOf(',');
  const lastDot = str.lastIndexOf('.');

  if (lastComma > lastDot) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma && lastComma !== -1) {
    str = str.replace(/,/g, '');
  } else if (lastDot !== -1 && lastComma === -1) {
    const parts = str.split('.');
    if (parts.length > 2) {
      str = parts.join('');
    }
  }

  const parsed = parseFloat(str);
  return Number.isFinite(parsed) && parsed >= 0 ? Number(parsed.toFixed(2)) : 0;
}

/**
 * Divide uma linha CSV respeitando campos entre aspas que contenham vírgulas ou ponto-e-vírgula.
 */
export function splitCsvLine(line, delimiter = ',') {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result.map((col) => col.replace(/^"|"$/g, '').trim());
}

/**
 * Detecta e processa planilhas estruturadas em BLOCOS VERTICAIS de Orçamentos
 * (ex: "ORÇAMENTO 1", "ORÇAMENTO 2", "ORÇAMENTO 3", "ORÇAMENTO 4"... cada um com seus itens e "VALOR TOTAL").
 */
function parseVerticalQuoteBlocksCsv(rows, fileName = 'planilha.csv') {
  const blocks = [];
  let currentBlock = null;

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const cols = rows[rIdx];
    const nonEmptyCells = cols.filter((c) => c && c.trim() !== '');
    if (nonEmptyCells.length === 0) continue;

    const col0 = (cols[0] || '').trim();

    // Detecta início de um bloco "ORÇAMENTO X", "COTAÇÃO X" ou "PROPOSTA X"
    if (
      /^(or[cç]amento|cota[cç][aã]o|proposta)\s*\d+/i.test(col0) &&
      nonEmptyCells.length === 1
    ) {
      if (currentBlock) {
        blocks.push(currentBlock);
      }
      currentBlock = {
        rawTitle: col0,
        headers: [],
        itemRows: [],
        sheetTotal: 0,
      };
      continue;
    }

    if (!currentBlock) continue;

    // Detecta linha de "VALOR TOTAL" / "TOTAL" do bloco
    if (/^(valor\s*total|total\s*geral|total|soma)$/i.test(col0)) {
      // Procura o valor monetário nas demais colunas da linha de VALOR TOTAL
      for (let c = 1; c < cols.length; c++) {
        const val = parseFlexiblePrice(cols[c]);
        if (val > 0) {
          currentBlock.sheetTotal = val;
          break;
        }
      }
      continue;
    }

    // Se o bloco ainda não tem cabeçalho e a linha parece ser cabeçalho (ex: impressora, link, preço...)
    const normRow = cols.map((c) =>
      (c || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
    );
    const isHeaderRow = normRow.some((h) =>
      /^(impressora|item|produto|equipamento|descri|nome|link|preco|valor|qtd|quantidade)$/.test(
        h
      )
    );

    if (currentBlock.headers.length === 0 && isHeaderRow) {
      currentBlock.headers = cols.map((c) => (c || '').trim());
      continue;
    }

    // Caso contrário, é uma linha de item real dentro do bloco!
    currentBlock.itemRows.push({ rIdx, cols });
  }

  if (currentBlock) {
    blocks.push(currentBlock);
  }

  // Numera títulos duplicados (ex: dois blocos chamados "ORÇAMENTO 4") de forma clara
  const seenTitles = new Map();
  const allItems = [];
  const quotes = [];
  const fallbackHeaders = blocks.find((b) => b.headers.filter(Boolean).length >= 4)?.headers || [];

  blocks.forEach((block, bIdx) => {
    const baseTitleUpper = block.rawTitle.toUpperCase();
    const count = (seenTitles.get(baseTitleUpper) || 0) + 1;
    seenTitles.set(baseTitleUpper, count);

    const displayQuoteTitle =
      count > 1
        ? `Orçamento ${bIdx + 1} (${block.rawTitle} - Opção ${count})`
        : `Orçamento ${bIdx + 1}`;

    const normHeaders = block.headers.map((h) =>
      h
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    );

    const nameIdx = Math.max(
      0,
      normHeaders.findIndex((h) =>
        /impressora|produt|item|equipament|maquina|descri|nome/.test(h)
      )
    );
    const linkOrStoreIdx = normHeaders.findIndex((h) =>
      /link|site|loja|fornecedor|url/.test(h)
    );
    const priceIdx = normHeaders.findIndex((h) =>
      /preco|valor|custo|unit/.test(h)
    );
    const qtyIdx = normHeaders.findIndex((h) => /qtd|quant/.test(h));

    const blockItems = [];
    const blockStores = new Set();
    const blockLinks = [];

    block.itemRows.forEach(({ rIdx, cols }, itemIdx) => {
      const itemName = (cols[nameIdx] || cols[0] || '').trim();
      if (!itemName) return;

      const storeOrLink =
        linkOrStoreIdx >= 0 ? (cols[linkOrStoreIdx] || '').trim() : '';
      const price =
        priceIdx >= 0
          ? parseFlexiblePrice(cols[priceIdx])
          : parseFlexiblePrice(cols[2]);
      const rawQty = qtyIdx >= 0 ? cols[qtyIdx] : '';
      const parsedQty = parseFloat(String(rawQty || '').replace(',', '.'));
      const quantity =
        Number.isFinite(parsedQty) && parsedQty > 0 ? Math.round(parsedQty) : 1;

      const isUrl = /^https?:\/\//i.test(storeOrLink);
      if (storeOrLink && !isUrl) {
        blockStores.add(storeOrLink);
      }
      if (isUrl) {
        blockLinks.push(storeOrLink);
      }

      // Monta especificações extras (ex: multifilamento?, fechada?, etc.)
      const specLines = [`• Pertence ao: ${displayQuoteTitle}`];
      if (storeOrLink) {
        specLines.push(`• Loja / Fonte: ${storeOrLink}`);
      }

      cols.forEach((val, cIdx) => {
        if (
          cIdx === nameIdx ||
          cIdx === linkOrStoreIdx ||
          cIdx === priceIdx ||
          cIdx === qtyIdx
        ) {
          return;
        }
        const cleanVal = (val || '').trim();
        if (!cleanVal) return;
        const headerLabel =
          block.headers[cIdx] && block.headers[cIdx].trim()
            ? block.headers[cIdx].trim()
            : fallbackHeaders[cIdx] && fallbackHeaders[cIdx].trim()
            ? fallbackHeaders[cIdx].trim()
            : `Atributo ${cIdx + 1}`;
        specLines.push(`• ${headerLabel}: ${cleanVal}`);
      });

      const subtotal = Number((quantity * price).toFixed(2));

      const itemObj = {
        id: `item-b${bIdx + 1}-${rIdx}-${itemIdx + 1}`,
        itemNumber: `${bIdx + 1}.${itemIdx + 1}`,
        section: displayQuoteTitle,
        name: itemName,
        provider: storeOrLink && !isUrl ? storeOrLink : displayQuoteTitle,
        quantity,
        price,
        shipping: 0,
        sheetRowTotal: subtotal,
        totalPrice: subtotal,
        specs: specLines.join('\n'),
        link: isUrl ? storeOrLink : '',
      };

      blockItems.push(itemObj);
      allItems.push(itemObj);
    });

    const sumOfBlockItems = Number(
      blockItems.reduce((acc, it) => acc + it.totalPrice, 0).toFixed(2)
    );
    const finalQuoteTotal =
      block.sheetTotal > 0 ? block.sheetTotal : sumOfBlockItems;

    const storesLabel =
      blockStores.size > 0 ? ` (${Array.from(blockStores).join(' / ')})` : '';

    const quoteSpecsLines = blockItems.map((it) => {
      const extraAttrs = it.specs
        .split('\n')
        .filter(
          (l) => !l.includes('Pertence ao:') && !l.includes('Loja / Fonte:')
        )
        .map((l) => l.replace(/^•\s*/, ''))
        .join(', ');
      return `• ${it.name}: R$ ${it.price
        .toFixed(2)
        .replace('.', ',')}${extraAttrs ? ` (${extraAttrs})` : ''}`;
    });

    if (
      block.sheetTotal > 0 &&
      Math.abs(block.sheetTotal - sumOfBlockItems) > 0.05
    ) {
      quoteSpecsLines.push(
        `• Soma individual dos itens: R$ ${sumOfBlockItems
          .toFixed(2)
          .replace('.', ',')} | Valor Total na Planilha: R$ ${block.sheetTotal
          .toFixed(2)
          .replace('.', ',')}`
      );
    }

    quotes.push({
      id: `quote-${bIdx + 1}`,
      provider: `${displayQuoteTitle}${storesLabel}`,
      totalValue: finalQuoteTotal,
      itemsSum: sumOfBlockItems,
      specs: quoteSpecsLines.join('\n'),
      links:
        blockLinks.length > 0
          ? blockLinks
          : [Array.from(blockStores).join(', ') || ''],
    });
  });

  // Identifica o orçamento vencedor (menor valor total válido)
  const validQuotes = quotes.filter((q) => q.totalValue > 0);
  const winnerQuote =
    validQuotes.length > 0
      ? validQuotes.reduce((min, curr) =>
          curr.totalValue < min.totalValue ? curr : min
        )
      : quotes[0];

  return {
    isMultiQuoteBlocks: true,
    hasMultipleQuotes: quotes.length > 1,
    title: `Comparativo de ${quotes.length} Orçamentos (${fileName}) - Laboratório Oficinas 4.0`,
    justification: `Análise comparativa de ${quotes.length} propostas de orçamento extraídas da planilha "${fileName}", contemplando ${allItems.length} equipamentos/máquinas no total para estruturação do Laboratório Oficinas 4.0.`,
    items: allItems,
    quotes,
    winnerQuoteId: winnerQuote ? winnerQuote.id : 'quote-1',
    modelUsed: `Detector de Múltiplos Orçamentos (${quotes.length} Orçamentos separados)`,
  };
}

/**
 * Extrator determinístico de alta precisão para planilhas CSV de compras e orçamentos.
 * Detecta automaticamente:
 * - Caso A: Planilha dividida em blocos verticais ("ORÇAMENTO 1", "ORÇAMENTO 2", "ORÇAMENTO 3"...)
 * - Caso B: Planilha tabular de itens (com ou sem colunas laterais "Orçamento 1", "Orçamento 2", "Orçamento 3")
 */
export function parseSpreadsheetCsvExact(csvContent, fileName = 'planilha.csv') {
  const lines = String(csvContent || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('O arquivo CSV enviado está vazio.');
  }

  const sampleText = lines.slice(0, 8).join('\n');
  const semicolonCount = (sampleText.match(/;/g) || []).length;
  const commaCount = (sampleText.match(/,/g) || []).length;
  const tabCount = (sampleText.match(/\t/g) || []).length;

  let delimiter = ',';
  if (tabCount > semicolonCount && tabCount > commaCount) {
    delimiter = '\t';
  } else if (semicolonCount > commaCount) {
    delimiter = ';';
  }

  const rows = lines.map((line) => splitCsvLine(line, delimiter));

  // Verifica se é uma planilha em BLOCOS VERTICAIS ("ORÇAMENTO 1", "ORÇAMENTO 2"...)
  const verticalQuoteBlockCount = rows.filter((cols) => {
    const nonEmpty = cols.filter((c) => c && c.trim() !== '');
    const col0 = (cols[0] || '').trim();
    return (
      nonEmpty.length === 1 &&
      /^(or[cç]amento|cota[cç][aã]o|proposta)\s*\d+/i.test(col0)
    );
  }).length;

  if (verticalQuoteBlockCount >= 2) {
    return parseVerticalQuoteBlocksCsv(rows, fileName);
  }

  // Caso contrário, processa como Planilha Tabular de Itens (com ou sem 3 colunas de orçamento por linha)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const normalizedCells = rows[i].map((c) =>
      c
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    );
    const matchScore = normalizedCells.filter((c) =>
      /descri|produt|impressora|quantidade|qtd|valor unit|frete|razao social|cnpj|objetivo|preco/.test(
        c
      )
    ).length;

    if (matchScore >= 2) {
      headerRowIdx = i;
      break;
    }
  }

  // Verifica se na linha acima do cabeçalho existe super-cabeçalho "Orçamento 1", "Orçamento 2", "Orçamento 3"
  let hasHorizontalMultiQuotesHeader = false;
  if (headerRowIdx > 0) {
    const superRowText = rows[headerRowIdx - 1].join(' ').toLowerCase();
    if (
      /or[cç]amento\s*1/.test(superRowText) &&
      /or[cç]amento\s*2/.test(superRowText)
    ) {
      hasHorizontalMultiQuotesHeader = true;
    }
  }

  const rawHeaders = rows[headerRowIdx] || [];
  const normHeaders = rawHeaders.map((h) =>
    h
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
  );

  const hasHeader = normHeaders.some((h) =>
    /descri|produt|impressora|nome|item|quantidade|qtd|valor|prec|forneced|razao/.test(
      h
    )
  );

  const findFirstCol = (regex, excludeRegex = null) =>
    normHeaders.findIndex(
      (h) => regex.test(h) && (!excludeRegex || !excludeRegex.test(h))
    );

  let itemNumIdx = findFirstCol(/^item$|^n[ºo]?$|^id$|^cod/);
  let descIdx = findFirstCol(
    /descri|produt|impressora|equipament|material|insumo|especifica/
  );
  if (descIdx === -1) {
    descIdx = findFirstCol(/^nome$|^item$/);
  }
  if (descIdx === -1) {
    descIdx = itemNumIdx === 0 && rawHeaders.length > 1 ? 1 : 0;
  }
  if (itemNumIdx === descIdx) {
    itemNumIdx = -1;
  }

  const qtyIdx = findFirstCol(/^quantidade$|^qtd|^quant|^unid/);
  const unitPriceIdx = findFirstCol(
    /valor unit|preco unit|unit|preco|custo/,
    /total|frete|global/
  );
  const shippingIdx = findFirstCol(/^frete$|envio|entrega/);
  const totalPriceIdx = findFirstCol(/valor total|total|subtotal/);
  const objectiveIdx = findFirstCol(/objetivo|finalidade|aplicacao|uso|projeto/);
  const requesterIdx = findFirstCol(/^nome$|solicitante|responsavel|autor/);

  const siteIndices = [];
  const cnpjIndices = [];
  const razaoIndices = [];
  const quoteUnitIndices = [];
  const quoteFreteIndices = [];
  const quoteTotalIndices = [];

  normHeaders.forEach((h, idx) => {
    if (idx <= Math.max(totalPriceIdx, objectiveIdx, requesterIdx)) return;
    if (/^site$|link|url|loja|fornecedor/.test(h)) siteIndices.push(idx);
    else if (/cnpj/.test(h)) cnpjIndices.push(idx);
    else if (/razao social|empresa|fornecedor/.test(h)) razaoIndices.push(idx);
    else if (/valor unit|preco unit/.test(h)) quoteUnitIndices.push(idx);
    else if (/^frete$/.test(h)) quoteFreteIndices.push(idx);
    else if (/^valor$|valor total|total/.test(h)) quoteTotalIndices.push(idx);
  });

  const dataStartIdx = hasHeader ? headerRowIdx + 1 : 0;
  let currentSection = 'Relação Principal';
  const extractedItems = [];

  let sumQuote1 = 0;
  let sumQuote2 = 0;
  let sumQuote3 = 0;
  let sheetSummaryQuote1 = 0;
  let sheetSummaryQuote2 = 0;
  let sheetSummaryQuote3 = 0;
  let countItemsWithQuote2 = 0;
  let countItemsWithQuote3 = 0;

  for (let rIdx = dataStartIdx; rIdx < rows.length; rIdx++) {
    const cols = rows[rIdx];
    if (!cols || cols.every((c) => !c || c.trim() === '')) {
      continue;
    }

    const col0 = (cols[0] || '').trim();
    const rawDesc = (cols[descIdx] || '').trim();

    const nonEmptyCount = cols.filter((c) => c && c.trim() !== '').length;
    if (col0 && !rawDesc && nonEmptyCount === 1 && isNaN(Number(col0))) {
      currentSection = col0;
      continue;
    }

    // Se for uma linha de somatório (sem descrição mas com totais nas colunas de Orçamento 1, 2 e 3, como a linha 59)
    if (!rawDesc) {
      if (quoteTotalIndices.length >= 2) {
        const s1 = parseFlexiblePrice(cols[quoteTotalIndices[0]]);
        const s2 = parseFlexiblePrice(cols[quoteTotalIndices[1]]);
        const s3 =
          quoteTotalIndices[2] !== undefined
            ? parseFlexiblePrice(cols[quoteTotalIndices[2]])
            : 0;
        if (s1 > 0 || s2 > 0) {
          sheetSummaryQuote1 = s1;
          sheetSummaryQuote2 = s2;
          sheetSummaryQuote3 = s3;
        }
      }
      continue;
    }

    // Ignora linha "VALOR TOTAL" ou repetição de cabeçalho
    if (
      /^(valor\s*total|total\s*geral|total|soma)$/i.test(rawDesc) ||
      /^(valor\s*total|total\s*geral|total|soma)$/i.test(col0)
    ) {
      continue;
    }
    if (
      /^descri[cç][aã]o$|^impressora$/i.test(rawDesc) &&
      /quantidade|qtd|link|pre[cç]o/i.test(cols.join(' '))
    ) {
      continue;
    }

    const itemNumber =
      itemNumIdx >= 0 && cols[itemNumIdx] ? cols[itemNumIdx].trim() : '';

    const rawQty = qtyIdx >= 0 ? cols[qtyIdx] : '';
    const parsedQty = parseFloat(
      String(rawQty || '')
        .replace(/[^\d,.-]/g, '')
        .replace(',', '.')
    );
    const quantity =
      Number.isFinite(parsedQty) && parsedQty > 0 ? Math.round(parsedQty) : 1;

    let unitPrice =
      unitPriceIdx >= 0 ? parseFlexiblePrice(cols[unitPriceIdx]) : 0;
    const shipping =
      shippingIdx >= 0 ? parseFlexiblePrice(cols[shippingIdx]) : 0;
    const sheetRowTotal =
      totalPriceIdx >= 0 ? parseFlexiblePrice(cols[totalPriceIdx]) : 0;

    if (unitPrice === 0 && quoteUnitIndices.length > 0) {
      unitPrice = parseFlexiblePrice(cols[quoteUnitIndices[0]]);
    }

    if (unitPrice === 0 && sheetRowTotal > 0 && shipping === 0) {
      unitPrice = Number((sheetRowTotal / quantity).toFixed(2));
    }

    const calculatedTotal = Number((quantity * unitPrice + shipping).toFixed(2));
    const effectiveTotal = sheetRowTotal > 0 ? sheetRowTotal : calculatedTotal;

    const objective =
      objectiveIdx >= 0 && cols[objectiveIdx] ? cols[objectiveIdx].trim() : '';
    const requester =
      requesterIdx >= 0 && cols[requesterIdx] ? cols[requesterIdx].trim() : '';

    const site1 =
      siteIndices[0] !== undefined ? (cols[siteIndices[0]] || '').trim() : '';
    const cnpj1 =
      cnpjIndices[0] !== undefined ? (cols[cnpjIndices[0]] || '').trim() : '';
    const razao1 =
      razaoIndices[0] !== undefined ? (cols[razaoIndices[0]] || '').trim() : '';

    const site2 =
      siteIndices[1] !== undefined ? (cols[siteIndices[1]] || '').trim() : '';
    const razao2 =
      razaoIndices[1] !== undefined ? (cols[razaoIndices[1]] || '').trim() : '';
    const total2 =
      quoteTotalIndices[1] !== undefined
        ? parseFlexiblePrice(cols[quoteTotalIndices[1]])
        : 0;

    const site3 =
      siteIndices[2] !== undefined ? (cols[siteIndices[2]] || '').trim() : '';
    const razao3 =
      razaoIndices[2] !== undefined ? (cols[razaoIndices[2]] || '').trim() : '';
    const total3 =
      quoteTotalIndices[2] !== undefined
        ? parseFlexiblePrice(cols[quoteTotalIndices[2]])
        : 0;

    sumQuote1 += effectiveTotal;
    if (total2 > 0) {
      sumQuote2 += total2;
      countItemsWithQuote2++;
    }
    if (total3 > 0) {
      sumQuote3 += total3;
      countItemsWithQuote3++;
    }

    const firstUrlInRow =
      cols.find((c) => /^https?:\/\//i.test((c || '').trim())) || '';

    let primaryProvider = razao1;
    if (!primaryProvider && site1 && !/^https?:\/\//i.test(site1)) {
      primaryProvider = site1;
    }

    const specBullets = [];
    if (currentSection && currentSection !== 'Relação Principal') {
      specBullets.push(`• Seção / Laboratório: ${currentSection}`);
    }
    if (objective) {
      specBullets.push(`• Objetivo / Aplicação: ${objective}`);
    }
    if (requester) {
      specBullets.push(`• Responsável / Solicitante: ${requester}`);
    }
    if (razao1) {
      specBullets.push(
        `• Fornecedor: ${razao1}${cnpj1 ? ` (CNPJ: ${cnpj1})` : ''}`
      );
    } else if (cnpj1) {
      specBullets.push(`• CNPJ: ${cnpj1}`);
    }
    if (site1 && !/^https?:\/\//i.test(site1)) {
      specBullets.push(`• Referência / Loja: ${site1}`);
    }
    if (shipping > 0) {
      specBullets.push(
        `• Frete Incluso no Total: R$ ${shipping.toFixed(2).replace('.', ',')}`
      );
    }
    if (cols.some((c) => /^indispon[ií]vel$/i.test((c || '').trim()))) {
      specBullets.push(`• Status na Planilha: INDISPONÍVEL`);
    }
    if (razao2 || total2 > 0) {
      specBullets.push(
        `• Cotação 2: ${razao2 || site2 || 'Fornecedor 2'}${
          total2 > 0 ? ` — Total: R$ ${total2.toFixed(2).replace('.', ',')}` : ''
        }`
      );
    }
    if (razao3 || total3 > 0) {
      specBullets.push(
        `• Cotação 3: ${razao3 || site3 || 'Fornecedor 3'}${
          total3 > 0 ? ` — Total: R$ ${total3.toFixed(2).replace('.', ',')}` : ''
        }`
      );
    }

    if (
      objectiveIdx === -1 &&
      razaoIndices.length === 0 &&
      siteIndices.length === 0
    ) {
      cols.forEach((val, cIdx) => {
        if (
          cIdx === itemNumIdx ||
          cIdx === descIdx ||
          cIdx === qtyIdx ||
          cIdx === unitPriceIdx ||
          cIdx === shippingIdx ||
          cIdx === totalPriceIdx
        ) {
          return;
        }
        const cleanVal = (val || '').trim();
        if (!cleanVal || /^https?:\/\//i.test(cleanVal)) return;
        const hName = rawHeaders[cIdx] ? rawHeaders[cIdx].trim() : '';
        specBullets.push(hName ? `• ${hName}: ${cleanVal}` : `• ${cleanVal}`);
      });
    }

    if (specBullets.length === 0) {
      specBullets.push('• Item conforme especificações da planilha');
    }

    extractedItems.push({
      id: `item-${rIdx}-${itemNumber || extractedItems.length + 1}`,
      itemNumber: itemNumber || String(extractedItems.length + 1),
      section: currentSection,
      name: rawDesc,
      provider: primaryProvider,
      cnpj: cnpj1,
      objective,
      requester,
      quantity,
      price: unitPrice,
      shipping,
      sheetRowTotal,
      totalPrice: effectiveTotal,
      specs: specBullets.join('\n'),
      link: firstUrlInRow,
    });
  }

  const hasMultipleQuotes =
    hasHorizontalMultiQuotesHeader ||
    countItemsWithQuote2 >= 2 ||
    countItemsWithQuote3 >= 2;

  const builtQuotes = hasMultipleQuotes
    ? [
        {
          id: 'quote-1',
          provider: 'Orçamento 1 (Cotação Principal da Planilha)',
          totalValue: Number(sumQuote1.toFixed(2)),
          specs: `Soma total calculada de todos os ${extractedItems.length} itens no Orçamento 1: R$ ${sumQuote1
            .toFixed(2)
            .replace('.', ',')}${
            sheetSummaryQuote1 > 0
              ? ` (Subtotal linha 59 da planilha: R$ ${sheetSummaryQuote1
                  .toFixed(2)
                  .replace('.', ',')})`
              : ''
          }.`,
          links: [],
        },
        {
          id: 'quote-2',
          provider: `Orçamento 2 (${countItemsWithQuote2} itens cotados na 2ª opção)`,
          totalValue: Number(
            (sumQuote2 > 0 ? sumQuote2 : sheetSummaryQuote2).toFixed(2)
          ),
          specs: `Soma das cotações preenchidas na coluna Orçamento 2 (${countItemsWithQuote2} itens cotados): R$ ${(sumQuote2 >
          0
            ? sumQuote2
            : sheetSummaryQuote2
          )
            .toFixed(2)
            .replace('.', ',')}.`,
          links: [],
        },
        {
          id: 'quote-3',
          provider: `Orçamento 3 (${countItemsWithQuote3} itens cotados na 3ª opção)`,
          totalValue: Number(
            (sumQuote3 > 0 ? sumQuote3 : sheetSummaryQuote3).toFixed(2)
          ),
          specs: `Soma das cotações preenchidas na coluna Orçamento 3 (${countItemsWithQuote3} itens cotados): R$ ${(sumQuote3 >
          0
            ? sumQuote3
            : sheetSummaryQuote3
          )
            .toFixed(2)
            .replace('.', ',')}.`,
          links: [],
        },
      ]
    : null;

  return {
    isMultiQuoteBlocks: false,
    hasMultipleQuotes,
    title: `Relatório Consolidado de Aquisições e Orçamentos (${fileName}) - Laboratório Oficinas 4.0`,
    justification: `Levantamento técnico e orçamentário contendo ${extractedItems.length} itens detalhados com seus respectivos quantitativos, valores unitários, fretes, fornecedores (Razão Social e CNPJ), objetivos de aplicação e responsáveis técnicos para o Laboratório Oficinas 4.0.`,
    items: extractedItems,
    quotes: builtQuotes,
    winnerQuoteId: 'quote-1',
    quoteSumsFromSheet: {
      quote1: Number(sumQuote1.toFixed(2)),
      quote2: Number(sumQuote2.toFixed(2)),
      quote3: Number(sumQuote3.toFixed(2)),
    },
    modelUsed: `Extrator Estruturado + Detector de Orçamentos (${extractedItems.length} itens)`,
  };
}

export function parseCsvLocallyFallback(csvContent, fileName = 'planilha.csv') {
  return parseSpreadsheetCsvExact(csvContent, fileName);
}

/**
 * Processa a planilha CSV ao fazer upload:
 * 1) Detecta automaticamente se a planilha possui múltiplos orçamentos (em blocos verticais
 *    "ORÇAMENTO 1, 2, 3..." ou em colunas paralelas) e separa cada orçamento e seus itens sem perdas.
 * 2) Aciona a IA Gemini Flash (responseMimeType: "application/json") para analisar os orçamentos
 *    e itens extraídos e redigir o Título, Justificativa Técnica e Conclusão Comparativa.
 */
export async function parseCsvWithGemini(csvContent, fileName = 'planilha.csv') {
  if (!csvContent || !csvContent.trim()) {
    throw new Error('O arquivo CSV enviado está vazio.');
  }

  const exactResult = parseSpreadsheetCsvExact(csvContent, fileName);

  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || apiKey === 'SUA_CHAVE_API_GEMINI_AQUI' || apiKey.trim() === '') {
    return exactResult;
  }

  const genAI = new GoogleGenerativeAI(apiKey.trim());

  const quotesSummaryText =
    exactResult.quotes && exactResult.quotes.length > 0
      ? exactResult.quotes
          .map(
            (q) =>
              `- ${q.provider}: Total R$ ${Number(q.totalValue).toFixed(
                2
              )} | Detalhes: ${q.specs.replace(/\n/g, ' ; ')}`
          )
          .join('\n')
      : 'Orçamento único consolidado.';

  const sampleItemsSummary = exactResult.items
    .slice(0, 20)
    .map(
      (it) =>
        `- [${it.section || 'Geral'}] ${it.name} (Qtd: ${
          it.quantity
        }, Total: R$ ${it.totalPrice.toFixed(2)}, Fornecedor/Loja: ${
          it.provider || 'Diversos'
        })`
    )
    .join('\n');

  const prompt = `
Você é o Arquiteto de Sistemas e Especialista em Compras do "Laboratório Oficinas 4.0".
Analisamos a planilha "${fileName}":
- Múltiplos orçamentos detectados: ${exactResult.hasMultipleQuotes ? 'SIM' : 'NÃO'}
- Resumo dos Orçamentos separados:
${quotesSummaryText}
- Amostra dos ${exactResult.items.length} itens extraídos:
${sampleItemsSummary}

Gere em JSON (responseMimeType: "application/json"):
1. "title": Título oficial para este documento do Laboratório Oficinas 4.0.
2. "justification": Justificativa técnica formal para a aquisição dos equipamentos listados.
3. "conclusion": Parecer conclusivo${
    exactResult.hasMultipleQuotes
      ? ' comparando os orçamentos detectados (citando valores e equipamentos de cada pacote e apontando a proposta mais vantajosa)'
      : ' consolidando o valor global do levantamento'
  }.

Formato estrito:
{
  "title": "string",
  "justification": "string",
  "conclusion": "string"
}
`;

  const candidateModels = [
    'gemini-2.5-flash-lite',
    'gemini-2.5-flash',
    'gemini-flash-lite-latest',
    'gemini-3-flash-preview',
    'gemini-flash-latest',
  ];

  for (const modelName of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const parsed = JSON.parse(response.text());

      return {
        ...exactResult,
        title: parsed?.title || exactResult.title,
        justification: parsed?.justification || exactResult.justification,
        conclusion: parsed?.conclusion || undefined,
        modelUsed: `IA ${modelName} (${
          exactResult.hasMultipleQuotes
            ? `${exactResult.quotes?.length || 3} Orçamentos Detectados`
            : `${exactResult.items.length} Itens`
        })`,
      };
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('api_key_invalid') || msg.includes('api key not valid')) {
        break;
      }
      continue;
    }
  }

  return exactResult;
}
