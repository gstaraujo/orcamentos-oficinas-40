import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  FileText,
  CheckSquare,
  Printer,
  ArrowLeft,
  Trophy,
  Building2,
  Sparkles,
  Layers,
} from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import ItemsSection from './components/ItemsSection.jsx';
import QuotesSection from './components/QuotesSection.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import { INITIAL_ACQUISITION_STATE } from './data/initialState.js';
import { parseCsvWithGemini } from './services/geminiService.js';
import {
  calculateItemsGlobalTotal,
  exportStateToMarkdown,
  formatCurrencyBRL,
} from './utils/exportMarkdown.js';

/**
 * Lê um arquivo CSV detectando automaticamente se está em UTF-8 ou Windows-1252 (padrão Excel Brasil),
 * evitando que acentos (ç, ã, é) quebrem as colunas ou os nomes dos itens/fornecedores.
 */
async function readCsvFileWithEncoding(file) {
  const buffer = await file.arrayBuffer();
  try {
    const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
    return utf8Decoder.decode(buffer);
  } catch {
    const win1252Decoder = new TextDecoder('windows-1252');
    return win1252Decoder.decode(buffer);
  }
}

export default function App() {
  // Estado Principal estritamente aderente ao contrato JSON especificado
  const [acquisitionState, setAcquisitionState] = useState(
    INITIAL_ACQUISITION_STATE
  );
  const [isPrintPreview, setIsPrintPreview] = useState(false);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [showJsonInspector, setShowJsonInspector] = useState(false);
  const [showQuotesComparison, setShowQuotesComparison] = useState(false);
  const [activeSectionFilter, setActiveSectionFilter] = useState('TODOS');
  const [lastImportMeta, setLastImportMeta] = useState(null);
  const [toasts, setToasts] = useState([]);

  const itemsSectionRef = useRef(null);
  const quotesSectionRef = useRef(null);

  // Sistema de Toast Notifications
  const addToast = useCallback((type, title, message, duration = 7000) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);

    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Seções disponíveis nos itens (ex: "Orçamento 1", "Orçamento 2"... ou "Oficinas 4.0")
  const availableSections = useMemo(() => {
    const set = new Set();
    acquisitionState.items.forEach((it) => {
      if (it.section && it.section.trim()) {
        set.add(it.section.trim());
      }
    });
    return Array.from(set);
  }, [acquisitionState.items]);

  // Itens filtrados pela seção selecionada (ou todos)
  const displayedItems = useMemo(() => {
    if (activeSectionFilter === 'TODOS') {
      return acquisitionState.items;
    }
    return acquisitionState.items.filter(
      (it) => it.section === activeSectionFilter
    );
  }, [acquisitionState.items, activeSectionFilter]);

  // Cálculo Automático do Valor Total Global baseado nos itens exibidos
  const itemsGlobalTotal = useMemo(
    () => calculateItemsGlobalTotal(displayedItems),
    [displayedItems]
  );

  // Lista de fornecedores distintos presentes nos itens da planilha
  const distinctSuppliers = useMemo(() => {
    const set = new Set();
    acquisitionState.items.forEach((item) => {
      if (item.provider && item.provider.trim()) {
        set.add(item.provider.trim());
      }
    });
    return Array.from(set);
  }, [acquisitionState.items]);

  // Identifica os dados completos da cotação vencedora atual
  const winnerQuote = useMemo(
    () =>
      acquisitionState.quotes.find(
        (q) => q.id === acquisitionState.winnerQuoteId
      ) || acquisitionState.quotes[0],
    [acquisitionState.quotes, acquisitionState.winnerQuoteId]
  );

  // Função auxiliar para encontrar automaticamente o ID da proposta de menor valor válido
  const findLowestQuoteId = (quotesList) => {
    const validQuotes = (quotesList || []).filter(
      (q) => Number(q.totalValue) > 0
    );
    if (validQuotes.length === 0) {
      return quotesList?.[0]?.id || '';
    }
    const lowest = validQuotes.reduce((min, curr) =>
      Number(curr.totalValue) < Number(min.totalValue) ? curr : min
    );
    return lowest.id;
  };

  // Atualização de campos de topo (title, justification, conclusion)
  const handleUpdateTopField = (field, value) => {
    setAcquisitionState((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Operações nos Itens (recalcula totalPrice automaticamente ao alterar quantidade, preço unitário ou frete)
  const handleUpdateItem = (itemId, field, value) => {
    setAcquisitionState((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const updated = { ...item, [field]: value };
        if (field === 'quantity' || field === 'price' || field === 'shipping') {
          const qty =
            Number(updated.quantity) > 0 ? Number(updated.quantity) : 1;
          const price = Number(updated.price) || 0;
          const shipping = Number(updated.shipping) || 0;
          updated.totalPrice = Number((qty * price + shipping).toFixed(2));
        }
        return updated;
      }),
    }));
  };

  const handleAddItem = () => {
    const newItem = {
      id: `item-${Date.now()}`,
      name: 'Novo Equipamento / Insumo',
      provider: '',
      quantity: 1,
      specs: '• Especificação técnica do item',
      price: 100.0,
      shipping: 0.0,
      totalPrice: 100.0,
      link: '',
    };
    setAcquisitionState((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
  };

  const handleRemoveItem = (itemId) => {
    setAcquisitionState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== itemId),
    }));
  };

  // Operações nos Orçamentos (Quotes)
  const handleUpdateQuote = (quoteId, field, value) => {
    setAcquisitionState((prev) => {
      const updatedQuotes = prev.quotes.map((q) =>
        q.id === quoteId ? { ...q, [field]: value } : q
      );
      const nextWinnerId =
        field === 'totalValue'
          ? findLowestQuoteId(updatedQuotes)
          : prev.winnerQuoteId;

      return {
        ...prev,
        quotes: updatedQuotes,
        winnerQuoteId: nextWinnerId,
      };
    });
  };

  const handleSelectWinner = (quoteId) => {
    const chosen = acquisitionState.quotes.find((q) => q.id === quoteId);
    setAcquisitionState((prev) => ({
      ...prev,
      winnerQuoteId: quoteId,
    }));
    if (chosen) {
      addToast(
        'info',
        'Proposta Vencedora Atualizada',
        `O orçamento "${chosen.provider}" foi marcado como vencedor.`
      );
    }
  };

  const handleSyncQuotesWithItemsTotal = () => {
    const baseTotal = calculateItemsGlobalTotal(displayedItems);
    if (baseTotal <= 0) {
      addToast(
        'warning',
        'Total Zerado',
        'Adicione ou importe itens com preços válidos antes de recalcular as propostas.'
      );
      return;
    }

    setAcquisitionState((prev) => {
      const updatedQuotes = prev.quotes.map((quote, idx) => {
        const multiplier = idx === 0 ? 1.0 : idx === 1 ? 1.045 : 1.09;
        return {
          ...quote,
          totalValue: Number((baseTotal * multiplier).toFixed(2)),
        };
      });
      const autoWinnerId = findLowestQuoteId(updatedQuotes);
      return {
        ...prev,
        quotes: updatedQuotes,
        winnerQuoteId: autoWinnerId,
      };
    });

    addToast(
      'success',
      'Cálculo Automático Aplicado',
      `Valor Total Global (${formatCurrencyBRL(
        baseTotal
      )}) sincronizado com os orçamentos e menor proposta destacada.`
    );
  };

  const handleAddQuoteLink = (quoteId) => {
    setAcquisitionState((prev) => ({
      ...prev,
      quotes: prev.quotes.map((q) =>
        q.id === quoteId ? { ...q, links: [...(q.links || []), ''] } : q
      ),
    }));
  };

  const handleUpdateQuoteLink = (quoteId, linkIndex, value) => {
    setAcquisitionState((prev) => ({
      ...prev,
      quotes: prev.quotes.map((q) => {
        if (q.id !== quoteId) return q;
        const nextLinks = [...(q.links || [])];
        nextLinks[linkIndex] = value;
        return { ...q, links: nextLinks };
      }),
    }));
  };

  const handleRemoveQuoteLink = (quoteId, linkIndex) => {
    setAcquisitionState((prev) => ({
      ...prev,
      quotes: prev.quotes.map((q) => {
        if (q.id !== quoteId) return q;
        return {
          ...q,
          links: (q.links || []).filter((_, idx) => idx !== linkIndex),
        };
      }),
    }));
  };

  // Aplica o resultado estruturado pela IA + Detector de Múltiplos Orçamentos no documento
  const applyParsedCsvResult = (parsedResult, sourceLabel) => {
    const structuredItems = parsedResult.items || [];
    const newGlobalTotal = calculateItemsGlobalTotal(structuredItems);
    const detectedMultiQuotes = Boolean(parsedResult.hasMultipleQuotes);

    // Regra de negócio solicitada: Se detectar múltiplos orçamentos no CSV, ativa automaticamente o Modo de Comparação!
    setShowQuotesComparison(detectedMultiQuotes);
    setActiveSectionFilter('TODOS');

    const suppliersFound = Array.from(
      new Set(
        structuredItems
          .map((i) => (i.provider || '').trim())
          .filter(Boolean)
      )
    );

    setAcquisitionState((prev) => {
      const updatedQuotes =
        Array.isArray(parsedResult.quotes) && parsedResult.quotes.length > 0
          ? parsedResult.quotes
          : prev.quotes.map((quote, idx) => {
              const factor = idx === 0 ? 1.0 : idx === 1 ? 1.05 : 1.095;
              return {
                ...quote,
                totalValue: Number((newGlobalTotal * factor).toFixed(2)),
              };
            });

      const nextWinnerId =
        parsedResult.winnerQuoteId || findLowestQuoteId(updatedQuotes);
      const winnerObj =
        updatedQuotes.find((q) => q.id === nextWinnerId) || updatedQuotes[0];

      const defaultConclusion = detectedMultiQuotes
        ? `Foram detectados e separados automaticamente ${
            updatedQuotes.length
          } orçamentos distintos no arquivo "${sourceLabel}". Após comparação técnica e financeira, destaca-se como mais vantajosa a proposta "${
            winnerObj?.provider || 'Orçamento 1'
          }", com Valor Total de ${formatCurrencyBRL(
            winnerObj?.totalValue || newGlobalTotal
          )}.`
        : suppliersFound.length > 0
        ? `Relação consolidada de ${
            structuredItems.length
          } itens distribuídos entre ${
            suppliersFound.length
          } fornecedor(es), perfazendo o Valor Total Global de ${formatCurrencyBRL(
            newGlobalTotal
          )} para atendimento ao Laboratório Oficinas 4.0.`
        : `Relação consolidada de ${
            structuredItems.length
          } itens organizados a partir da planilha "${sourceLabel}", perfazendo o Valor Total Global de ${formatCurrencyBRL(
            newGlobalTotal
          )} para o Laboratório Oficinas 4.0.`;

      return {
        ...prev,
        title:
          parsedResult.title ||
          `Relatório de Orçamentos e Aquisições - ${sourceLabel} - Lab Oficinas 4.0`,
        justification:
          parsedResult.justification ||
          `Organização e consolidação técnica de ${structuredItems.length} itens a partir da planilha "${sourceLabel}" para o Laboratório Oficinas 4.0.`,
        items: structuredItems,
        quotes: updatedQuotes,
        winnerQuoteId: nextWinnerId,
        conclusion: parsedResult.conclusion || defaultConclusion,
      };
    });

    setLastImportMeta({
      fileName: sourceLabel,
      timestamp: new Date().toLocaleTimeString('pt-BR'),
      count: structuredItems.length,
      quotesDetected: detectedMultiQuotes
        ? parsedResult.quotes?.length || 3
        : 1,
      hasMultipleQuotes: detectedMultiQuotes,
      modelUsed: parsedResult.modelUsed || 'IA Gemini Flash',
      totalFormatted: formatCurrencyBRL(newGlobalTotal),
    });

    if (detectedMultiQuotes) {
      addToast(
        'success',
        `Múltiplos Orçamentos Detectados (${
          parsedResult.quotes?.length || 3
        } Propostas)!`,
        `A IA separou os ${
          parsedResult.quotes?.length || 3
        } orçamentos do arquivo "${sourceLabel}" e ativou automaticamente o Modo de Comparação.`
      );
    } else {
      addToast(
        'success',
        'Planilha Organizada com Sucesso!',
        `${structuredItems.length} itens (${formatCurrencyBRL(
          newGlobalTotal
        )}) foram extraídos de "${sourceLabel}" em modo de lista consolidada.`
      );
    }

    setTimeout(() => {
      if (parsedResult.isMultiQuoteBlocks && quotesSectionRef.current) {
        quotesSectionRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      } else {
        itemsSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }
    }, 250);
  };

  // Processamento completo de texto CSV via Gemini Flash + Detector Estrutural
  const processCsvContentWithAI = async (csvText, sourceLabel = 'CSV') => {
    setIsProcessingAI(true);
    try {
      const aiResult = await parseCsvWithGemini(csvText, sourceLabel);
      applyParsedCsvResult(aiResult, sourceLabel);
    } catch (error) {
      console.error('Erro ao processar CSV:', error);
      addToast(
        'error',
        'Falha ao Processar CSV',
        error?.message ||
          'Não foi possível processar o arquivo CSV selecionado.'
      );
    } finally {
      setIsProcessingAI(false);
    }
  };

  // Upload de arquivo CSV pelo usuário (sempre com IA + Detector Automático)
  const handleUploadCsvFile = async (file) => {
    try {
      const content = await readCsvFileWithEncoding(file);
      await processCsvContentWithAI(content, file.name);
    } catch {
      addToast(
        'error',
        'Erro de Leitura',
        'Não foi possível ler o arquivo CSV selecionado no seu computador.'
      );
    }
  };

  // Teste rápido 1: Planilha de 87 itens (planilha-oficinas40-real.csv)
  const handleProcessSampleCsvWithAI = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}planilha-oficinas40-real.csv`
      );
      if (!response.ok) {
        throw new Error('Arquivo de exemplo não encontrado no servidor.');
      }
      const csvText = await response.text();
      await processCsvContentWithAI(csvText, 'planilha-oficinas40-real.csv');
    } catch (err) {
      addToast(
        'error',
        'Erro ao Carregar Planilha 1',
        err?.message || 'Não foi possível carregar o CSV de exemplo.'
      );
    }
  };

  // Teste rápido 2: Planilha em blocos de múltiplos orçamentos (planilha-orcamentos-impressoras.csv)
  const handleProcessSampleMultiQuoteCsvWithAI = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}planilha-orcamentos-impressoras.csv`
      );
      if (!response.ok) {
        throw new Error('Arquivo de exemplo não encontrado no servidor.');
      }
      const csvText = await response.text();
      await processCsvContentWithAI(
        csvText,
        'planilha-orcamentos-impressoras.csv'
      );
    } catch (err) {
      addToast(
        'error',
        'Erro ao Carregar Planilha 2',
        err?.message || 'Não foi possível carregar o CSV de múltiplos orçamentos.'
      );
    }
  };

  // Exportação Markdown (.md)
  const handleExportMarkdown = () => {
    try {
      exportStateToMarkdown(acquisitionState, showQuotesComparison);
      addToast(
        'success',
        'Markdown Exportado (.md)',
        'O arquivo padronizado foi baixado com sucesso.'
      );
    } catch {
      addToast(
        'error',
        'Erro na Exportação Markdown',
        'Não foi possível gerar o arquivo .md.'
      );
    }
  };

  // Modo de Impressão / Salvar PDF com Fallback de Bloqueio
  const triggerBrowserPrintWithFallback = useCallback(() => {
    try {
      if (typeof window.print !== 'function') {
        throw new Error('Função window.print indisponível.');
      }

      let printDialogOpened = false;
      const onBeforePrint = () => {
        printDialogOpened = true;
      };
      window.addEventListener('beforeprint', onBeforePrint, { once: true });

      const startTime = Date.now();
      window.print();
      const elapsed = Date.now() - startTime;

      window.removeEventListener('beforeprint', onBeforePrint);

      if (!printDialogOpened && elapsed < 50) {
        addToast(
          'warning',
          'Atalho de Impressão / PDF',
          'Caso a janela de impressão não tenha aberto automaticamente, pressione Ctrl+P (Windows/Linux) ou Cmd+P (Mac) para salvar como PDF.'
        );
      }
    } catch {
      addToast(
        'warning',
        'Impressão Automática Bloqueada pelo Navegador',
        'Pressione Ctrl+P (Windows/Linux) ou Cmd+P (Mac) no teclado para imprimir ou salvar como PDF.'
      );
    }
  }, [addToast]);

  const handleTriggerPrintPreview = () => {
    setIsPrintPreview(true);
    setTimeout(() => {
      triggerBrowserPrintWithFallback();
    }, 200);
  };

  const handleResetDemoData = () => {
    setAcquisitionState(INITIAL_ACQUISITION_STATE);
    setLastImportMeta(null);
    setActiveSectionFilter('TODOS');
    addToast(
      'info',
      'Dados Restaurados',
      'O estado principal foi restaurado para os dados iniciais de demonstração.'
    );
  };

  const inputTopClass = isPrintPreview
    ? 'border-none bg-transparent p-0 focus:ring-0 shadow-none'
    : 'liquid-input-field px-3.5 py-2.5 rounded-2xl print:border-none print:bg-transparent print:p-0 print:shadow-none';

  return (
    <div className="liquid-workspace-bg min-h-screen flex flex-col lg:flex-row print:bg-white">
      {/* Barra Lateral Liquid Glass (Ocultada com hidden print:hidden quando no modo Prévia/PDF) */}
      <Sidebar
        isPrintPreview={isPrintPreview}
        isProcessingAI={isProcessingAI}
        onUploadCsvFile={handleUploadCsvFile}
        onProcessSampleCsvWithAI={handleProcessSampleCsvWithAI}
        onProcessSampleMultiQuoteCsvWithAI={
          handleProcessSampleMultiQuoteCsvWithAI
        }
        onExportMarkdown={handleExportMarkdown}
        onTriggerPrintPreview={handleTriggerPrintPreview}
        onResetDemoData={handleResetDemoData}
        showJsonInspector={showJsonInspector}
        onToggleJsonInspector={() => setShowJsonInspector((prev) => !prev)}
        showQuotesComparison={showQuotesComparison}
        onToggleQuotesComparison={() =>
          setShowQuotesComparison((prev) => !prev)
        }
        itemsGlobalTotalFormatted={formatCurrencyBRL(itemsGlobalTotal)}
        itemsCount={displayedItems.length}
        quotesCount={acquisitionState.quotes.length}
      />

      {/* Área Principal do Documento (Formatada como Folha A4 Oficial) */}
      <main className="min-w-0 flex-1 py-6 px-4 sm:px-6 lg:px-8 print:p-0">
        {/* Banner Liquid Glass de Confirmação da Última Planilha Processada */}
        {lastImportMeta && !isPrintPreview && (
          <div className="liquid-glass-capsule max-w-[210mm] mx-auto mb-5 px-5 py-3.5 rounded-2xl text-white flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <Sparkles className="w-4 h-4 text-brandCyan-300 shrink-0" />
              <span>
                Arquivo{' '}
                <strong className="text-brandCyan-200">
                  {lastImportMeta.fileName}
                </strong>{' '}
                processado às {lastImportMeta.timestamp} •{' '}
                {lastImportMeta.hasMultipleQuotes
                  ? `Detectados ${lastImportMeta.quotesDetected} Orçamentos (Modo Comparação Ativado)`
                  : `Orçamento Único (${lastImportMeta.count} itens)`}
              </span>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-lg bg-navy-950/80 border border-white/15 text-brandCyan-300 font-mono">
              {lastImportMeta.modelUsed}
            </span>
          </div>
        )}

        {/* Barra de Controle Flutuante exclusiva do Modo Prévia de Impressão (Oculta no papel impresso) */}
        {isPrintPreview && (
          <div className="liquid-glass-capsule max-w-[210mm] mx-auto mb-6 p-4 rounded-2xl text-white flex flex-wrap items-center justify-between gap-3 shadow-2xl print:hidden">
            <div className="flex items-center gap-2.5">
              <Printer className="w-5 h-5 text-brandCyan-300" />
              <div>
                <p className="text-sm font-bold">
                  Modo Prévia Oficial A4 / Salvar PDF Ativo
                </p>
                <p className="text-xs text-slate-200">
                  A barra lateral e as bordas dos campos foram ocultadas.
                  Pressione{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-navy-900/90 text-brandCyan-300 font-mono">
                    Ctrl+P
                  </kbd>{' '}
                  ou{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-navy-900/90 text-brandCyan-300 font-mono">
                    Cmd+P
                  </kbd>{' '}
                  se desejar reabrir o diálogo de PDF.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={triggerBrowserPrintWithFallback}
                className="liquid-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-navy-950"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir / Salvar PDF (Ctrl+P)</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPrintPreview(false)}
                className="liquid-btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar ao Modo Edição</span>
              </button>
            </div>
          </div>
        )}

        {/* Inspetor do Estado Principal JSON (Opcional para validação arquitetural) */}
        {showJsonInspector && !isPrintPreview && (
          <div className="liquid-glass-capsule max-w-[210mm] mx-auto mb-6 p-4 rounded-2xl text-brandCyan-300 shadow-2xl print:hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Estrutura do Estado Principal (JSON em Tempo Real)
              </span>
              <span className="text-[11px] text-slate-300">
                Contrato estrito: title, justification, items, quotes,
                winnerQuoteId, conclusion
              </span>
            </div>
            <pre className="text-xs font-mono overflow-x-auto max-h-64 p-3 rounded-xl bg-navy-950/90 text-brandCyan-200 border border-white/10">
              {JSON.stringify(acquisitionState, null, 2)}
            </pre>
          </div>
        )}

        {/* Folha A4 Oficial em Liquid Glass na tela e Folha A4 Oficial na Impressão/PDF */}
        <article className="a4-sheet liquid-a4-sheet max-w-[210mm] min-h-[297mm] mx-auto text-slate-900 rounded-3xl print:rounded-none p-6 sm:p-10 space-y-8">
          {/* Cabeçalho Institucional do Documento A4 com a Logo Oficial do Laboratório Oficinas 4.0 */}
          <header className="border-b-4 border-navy-950 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-1.5 rounded-2xl bg-white shadow-sm border border-slate-200/80 overflow-hidden shrink-0">
                <img
                  src={`${import.meta.env.BASE_URL}logo-oficinas-40.png`}
                  alt="Logo Laboratório Oficinas 4.0"
                  className="h-14 sm:h-16 w-auto object-contain rounded-xl select-none"
                />
              </div>
              <div className="border-l-2 border-slate-300 pl-4">
                <p className="text-[11px] font-bold uppercase tracking-widest text-brandCyan-700 print:text-navy-800">
                  Sistema Gestor de Aquisições • Termo de Referência e Cotação
                </p>
                <h1 className="text-xl sm:text-2xl font-black text-navy-950 tracking-tight">
                  Laboratório Oficinas 4.0
                </h1>
                <p className="text-xs text-slate-500">
                  Documento Padronizado de Aquisições, Especificações e Fornecedores
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5 shrink-0 bg-white/60 print:bg-transparent p-3 print:p-0 rounded-2xl border border-white/80 print:border-none">
              <div className="inline-flex items-center gap-1 font-bold text-navy-950">
                <Building2 className="w-3.5 h-3.5 text-brandCyan-600" />
                <span>Unidade Executora: Lab 4.0</span>
              </div>
              <p>Data: {new Date().toLocaleDateString('pt-BR')}</p>
              <p className="font-extrabold text-brandCyan-800 print:text-navy-950 text-sm">
                {showQuotesComparison && winnerQuote
                  ? `Menor Cotação: ${formatCurrencyBRL(winnerQuote.totalValue)}`
                  : `Total Geral: ${formatCurrencyBRL(itemsGlobalTotal)}`}
              </p>
            </div>
          </header>

          {/* Título do Processo */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700">
              Título do Documento / Relatório de Orçamento
            </label>
            <input
              type="text"
              value={acquisitionState.title}
              onChange={(e) => handleUpdateTopField('title', e.target.value)}
              placeholder="Informe o título oficial do documento..."
              className={`w-full text-lg font-extrabold text-navy-950 ${inputTopClass}`}
            />
          </div>

          {/* Seção 1: Justificativa */}
          <section className="space-y-2 avoid-break">
            <div className="flex items-center gap-2 border-b-2 border-navy-900 pb-1.5">
              <FileText className="w-5 h-5 text-brandCyan-600 print:text-navy-900" />
              <h2 className="text-lg font-bold text-navy-950 uppercase tracking-wide">
                1. Justificativa e Contexto da Aquisição
              </h2>
            </div>
            <textarea
              rows={3}
              value={acquisitionState.justification}
              onChange={(e) =>
                handleUpdateTopField('justification', e.target.value)
              }
              placeholder="Descreva a justificativa ou apresentação deste orçamento..."
              className={`w-full text-sm leading-relaxed text-slate-800 resize-y ${inputTopClass}`}
            />
          </section>

          {/* Seção 2: Itens e Fornecedores Processados da Planilha */}
          <div ref={itemsSectionRef} className="space-y-3">
            {/* Filtro Rápido por Orçamento / Seção (quando houver mais de 1 seção na planilha) */}
            {availableSections.length > 1 && !isPrintPreview && (
              <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-slate-100 border border-slate-200 print:hidden">
                <span className="text-[11px] font-bold uppercase text-navy-700 mr-1">
                  Filtrar Itens por Grupo/Orçamento:
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSectionFilter('TODOS')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    activeSectionFilter === 'TODOS'
                      ? 'bg-navy-950 text-brandCyan-300 shadow-sm'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Todos ({acquisitionState.items.length})
                </button>
                {availableSections.map((sec) => {
                  const countInSec = acquisitionState.items.filter(
                    (i) => i.section === sec
                  ).length;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setActiveSectionFilter(sec)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        activeSectionFilter === sec
                          ? 'bg-navy-950 text-brandCyan-300 shadow-sm'
                          : 'bg-white text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {sec} ({countInSec})
                    </button>
                  );
                })}
              </div>
            )}

            <ItemsSection
              items={displayedItems}
              isPrintPreview={isPrintPreview}
              onUpdateItem={handleUpdateItem}
              onAddItem={handleAddItem}
              onRemoveItem={handleRemoveItem}
              itemsGlobalTotal={itemsGlobalTotal}
            />
          </div>

          {/* Resumo Consolidado Direto (quando a Comparação de Orçamentos está oculta) */}
          {!showQuotesComparison && (
            <section className="p-4 rounded-xl bg-navy-950 text-white print:bg-slate-100 print:text-navy-950 print:border-2 print:border-navy-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 avoid-break">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-brandCyan-500 text-navy-950 shrink-0">
                  <Layers className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-brandCyan-400 print:text-navy-700">
                    Resumo Geral do Orçamento Consolidado
                  </span>
                  <h3 className="text-base sm:text-lg font-black">
                    {displayedItems.length} Itens Listados
                    {distinctSuppliers.length > 0
                      ? ` • ${distinctSuppliers.length} Fornecedor(es)`
                      : ''}
                  </h3>
                  {distinctSuppliers.length > 0 && (
                    <p className="text-xs text-navy-200 print:text-slate-700 mt-0.5">
                      Fornecedores: {distinctSuppliers.slice(0, 8).join(' | ')}
                      {distinctSuppliers.length > 8
                        ? ` e mais ${distinctSuppliers.length - 8}...`
                        : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-navy-800">
                <span className="text-xs text-navy-300 print:text-slate-600 block">
                  Valor Total Global do Orçamento
                </span>
                <span className="text-2xl font-black text-brandCyan-400 print:text-navy-950">
                  {formatCurrencyBRL(itemsGlobalTotal)}
                </span>
              </div>
            </section>
          )}

          {/* Seção 3: Comparação de Orçamentos (Ativada automaticamente quando a IA detecta > 1 orçamento) */}
          {showQuotesComparison && (
            <div ref={quotesSectionRef} className="space-y-6">
              <QuotesSection
                quotes={acquisitionState.quotes}
                winnerQuoteId={acquisitionState.winnerQuoteId}
                itemsGlobalTotal={itemsGlobalTotal}
                isPrintPreview={isPrintPreview}
                onUpdateQuote={handleUpdateQuote}
                onSelectWinner={handleSelectWinner}
                onSyncQuotesWithItemsTotal={handleSyncQuotesWithItemsTotal}
                onAddQuoteLink={handleAddQuoteLink}
                onUpdateQuoteLink={handleUpdateQuoteLink}
                onRemoveQuoteLink={handleRemoveQuoteLink}
                onHideComparison={() => setShowQuotesComparison(false)}
              />

              {winnerQuote && (
                <section className="p-4 rounded-xl bg-navy-950 text-white print:bg-slate-100 print:text-navy-950 print:border-2 print:border-navy-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 avoid-break">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-brandCyan-500 text-navy-950 shrink-0">
                      <Trophy className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-widest text-brandCyan-400 print:text-navy-700">
                        Resumo da Homologação • Proposta Vencedora (
                        {winnerQuote.id})
                      </span>
                      <h3 className="text-lg font-black">
                        {winnerQuote.provider}
                      </h3>
                      <p className="text-xs text-navy-200 print:text-slate-700 mt-1 whitespace-pre-line">
                        {winnerQuote.specs}
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-navy-800">
                    <span className="text-xs text-navy-300 print:text-slate-600 block">
                      Valor Global Homologado
                    </span>
                    <span className="text-2xl font-black text-brandCyan-400 print:text-navy-950">
                      {formatCurrencyBRL(winnerQuote.totalValue)}
                    </span>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Seção Final: Conclusão e Parecer Técnico */}
          <section className="space-y-2 avoid-break">
            <div className="flex items-center gap-2 border-b-2 border-navy-900 pb-1.5">
              <CheckSquare className="w-5 h-5 text-brandCyan-600 print:text-navy-900" />
              <h2 className="text-lg font-bold text-navy-950 uppercase tracking-wide">
                {showQuotesComparison
                  ? '4. Conclusão e Parecer Final'
                  : '3. Conclusão e Observações Finais'}
              </h2>
            </div>
            <textarea
              rows={3}
              value={acquisitionState.conclusion}
              onChange={(e) =>
                handleUpdateTopField('conclusion', e.target.value)
              }
              placeholder="Descreva a conclusão ou observações finais deste orçamento..."
              className={`w-full text-sm leading-relaxed text-slate-800 resize-y ${inputTopClass}`}
            />
          </section>

          {/* Rodapé de Assinaturas e Selo Oficial para Folha A4 / PDF */}
          <footer className="pt-10 mt-8 border-t border-slate-300 space-y-6 avoid-break">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-center text-xs text-slate-600">
              <div className="space-y-1">
                <div className="w-56 mx-auto border-b border-navy-900 pt-6" />
                <p className="font-bold text-navy-950">
                  Coordenação Técnica - Laboratório Oficinas 4.0
                </p>
                <p>Responsável pelo Levantamento e Especificação</p>
              </div>
              <div className="space-y-1">
                <div className="w-56 mx-auto border-b border-navy-900 pt-6" />
                <p className="font-bold text-navy-950">
                  Gestão de Aquisições e Patrimônio
                </p>
                <p>Aprovação e Encaminhamento</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200/80 text-[10px] text-slate-400">
              <div className="flex items-center gap-2">
                <img
                  src={`${import.meta.env.BASE_URL}logo-oficinas-40.png`}
                  alt="Selo Laboratório Oficinas 4.0"
                  className="h-6 w-auto object-contain rounded-md opacity-90"
                />
                <span>
                  Documento gerado pelo Sistema Gestor de Aquisições — Laboratório Oficinas 4.0
                </span>
              </div>
              <span>Folha Oficial A4</span>
            </div>
          </footer>
        </article>
      </main>

      {/* Container Isolado de Toast Notifications */}
      <ToastContainer toasts={toasts} onRemoveToast={removeToast} />
    </div>
  );
}
