import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Sparkles,
  FileDown,
  Printer,
  Code2,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Eye,
  EyeOff,
} from 'lucide-react';

export default function Sidebar({
  isPrintPreview,
  isProcessingAI,
  onUploadCsvFile,
  onProcessSampleCsvWithAI,
  onProcessSampleMultiQuoteCsvWithAI,
  onExportMarkdown,
  onTriggerPrintPreview,
  onResetDemoData,
  showJsonInspector,
  onToggleJsonInspector,
  showQuotesComparison,
  onToggleQuotesComparison,
  itemsGlobalTotalFormatted,
  itemsCount,
  quotesCount,
}) {
  const fileInputAIRef = useRef(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isWaterSplashing, setIsWaterSplashing] = useState(false);

  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  const isApiKeyConfigured =
    Boolean(apiKey) &&
    apiKey !== 'SUA_CHAVE_API_GEMINI_AQUI' &&
    apiKey.trim().length > 10;

  // Atualiza coordenadas do cursor para o reflexo especular dinâmico do Liquid Glass
  const handleLiquidMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
  };

  const triggerWaterSplashEffect = () => {
    setIsWaterSplashing(true);
    setTimeout(() => {
      setIsWaterSplashing(false);
    }, 950);
  };

  const handleFileChangeAI = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      triggerWaterSplashEffect();
      onUploadCsvFile(file);
      event.target.value = '';
    }
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isProcessingAI) {
      setIsDraggingFile(true);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isProcessingAI && !isDraggingFile) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);

    if (isProcessingAI) return;

    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      triggerWaterSplashEffect();
      onUploadCsvFile(droppedFile);
    }
  };

  return (
    <aside
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`${
        isPrintPreview ? 'hidden print:hidden' : 'flex print:hidden'
      } liquid-glass-sidebar w-full lg:w-80 xl:w-[336px] shrink-0 text-slate-100 flex-col justify-between lg:min-h-screen lg:sticky lg:top-0 lg:h-screen overflow-y-auto z-20`}
    >
      <div className="p-5 space-y-4">
        {/* Cabeçalho Institucional com a Logo de Cantos Arredondados */}
        <div className="space-y-3 pb-4 border-b border-white/15">
          <div className="p-2 rounded-2xl bg-white/95 backdrop-blur-xl border border-white/90 shadow-[0_12px_28px_rgba(0,0,0,0.28),inset_0_1px_2px_rgba(255,255,255,1)] flex items-center justify-center overflow-hidden">
            <img
              src={`${import.meta.env.BASE_URL}logo-oficinas-40.png`}
              alt="Logo Laboratório Oficinas 4.0"
              className="w-full max-h-20 object-contain rounded-xl select-none"
            />
          </div>

          <div className="px-0.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brandCyan-400/20 border border-brandCyan-300/35 text-brandCyan-200 text-[10px] font-semibold tracking-wide uppercase mb-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]">
              <Sparkles className="w-3 h-3 text-brandCyan-300" />
              Laboratório Oficinas 4.0
            </div>
            <h1 className="text-base font-extrabold tracking-tight text-white drop-shadow-sm">
              Gestor de Aquisições
            </h1>
            <p className="text-[11px] text-slate-300/90 leading-snug">
              Orçamentos Inteligentes e Termos de Referência com IA
            </p>
          </div>
        </div>

        {/* Status da Chave Gemini (.env.local) */}
        <div
          className={`liquid-glass-capsule p-3 rounded-2xl text-xs ${
            isApiKeyConfigured
              ? 'text-brandCyan-50'
              : 'border-amber-400/50 text-amber-100'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold mb-0.5">
            {isApiKeyConfigured ? (
              <>
                <ShieldCheck className="w-4 h-4 text-brandCyan-300 shrink-0" />
                <span>IA Gemini Ativa no Upload</span>
              </>
            ) : (
              <>
                <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                <span>VITE_GEMINI_API_KEY Pendente</span>
              </>
            )}
          </div>
          <p className="opacity-85 leading-snug text-[11px]">
            {isApiKeyConfigured
              ? 'Arraste ou selecione um CSV para detecção automática de orçamentos.'
              : 'Configure sua chave no arquivo .env.local para análise com IA.'}
          </p>
        </div>

        {/* Módulo 1: Importação de Planilha CSV com Drag & Drop Líquido e Onda de Água */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-brandCyan-300 px-1">
            1. Importação com IA (CSV)
          </p>

          <input
            ref={fileInputAIRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChangeAI}
            className="hidden"
          />

          <div
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className="relative"
          >
            <button
              type="button"
              disabled={isProcessingAI}
              onMouseMove={handleLiquidMouseMove}
              onClick={() => fileInputAIRef.current?.click()}
              className={`liquid-btn-primary w-full flex flex-col items-center justify-center gap-1.5 px-4 transition-all duration-300 ${
                isDraggingFile ? 'py-7 liquid-dropzone-dragging' : 'py-3.5'
              } ${
                isWaterSplashing ? 'liquid-dropzone-splashing' : ''
              } rounded-2xl font-bold text-sm text-navy-950 disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              {/* Ondas concêntricas fluidas ao soltar arquivo */}
              {isWaterSplashing && (
                <>
                  <span className="water-ripple-ring" />
                  <span className="water-ripple-ring water-ripple-ring-delayed" />
                  <span className="water-ripple-ring water-ripple-ring-delayed-2" />
                </>
              )}

              <span className="relative z-10 flex items-center justify-center gap-2">
                {isProcessingAI ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-navy-950" />
                    <span>Processando planilha...</span>
                  </>
                ) : isDraggingFile ? (
                  <>
                    <FileSpreadsheet className="w-5 h-5 text-navy-950" />
                    <span>Solte o arquivo CSV aqui</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4 shrink-0" />
                    <span>Importar Planilha de Compras (CSV)</span>
                  </>
                )}
              </span>

              <span className="relative z-10 text-[10px] font-semibold text-navy-900/80">
                {isDraggingFile
                  ? 'Solte para iniciar a importação automática'
                  : 'Clique ou arraste seu arquivo .csv até aqui'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              disabled={isProcessingAI}
              onMouseMove={handleLiquidMouseMove}
              onClick={() => {
                triggerWaterSplashEffect();
                onProcessSampleCsvWithAI();
              }}
              className="liquid-btn-glass flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-brandCyan-200 disabled:opacity-50"
              title="Testar com sua planilha de 87 itens (Geral + Oficinas 4.0)"
            >
              <span className="relative z-10 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brandCyan-300 shrink-0" />
                <span>CSV 1 (87 Itens)</span>
              </span>
            </button>

            <button
              type="button"
              disabled={isProcessingAI}
              onMouseMove={handleLiquidMouseMove}
              onClick={() => {
                triggerWaterSplashEffect();
                onProcessSampleMultiQuoteCsvWithAI();
              }}
              className="liquid-btn-glass flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-brandCyan-200 disabled:opacity-50"
              title="Testar com sua planilha de múltiplos blocos de Orçamento (Impressoras 3D / CNC)"
            >
              <span className="relative z-10 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brandCyan-300 shrink-0" />
                <span>CSV 2 (Orçamentos)</span>
              </span>
            </button>
          </div>
        </div>

        {/* Configuração de Exibição: Mostrar ou Remover Comparação de Orçamentos */}
        <div className="space-y-2 pt-2 border-t border-white/15">
          <p className="text-[11px] font-bold uppercase tracking-widest text-brandCyan-300 px-1">
            2. Modo de Comparação
          </p>

          <button
            type="button"
            onMouseMove={handleLiquidMouseMove}
            onClick={onToggleQuotesComparison}
            className={`liquid-btn-glass w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-semibold ${
              showQuotesComparison
                ? 'border-brandCyan-300/60 text-white'
                : 'text-slate-200'
            }`}
          >
            <span className="relative z-10 flex items-center gap-2 text-left">
              {showQuotesComparison ? (
                <Eye className="w-4 h-4 text-brandCyan-300 shrink-0" />
              ) : (
                <EyeOff className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span>
                {showQuotesComparison
                  ? `Comparação Ativa (${quotesCount || 3} Orç.)`
                  : 'Comparação: Oculta'}
              </span>
            </span>
            <span className="relative z-10 px-2 py-0.5 rounded-lg bg-white/15 text-[10px] text-brandCyan-200 shrink-0">
              {showQuotesComparison ? 'Ocultar' : 'Ativar'}
            </span>
          </button>
        </div>

        {/* Resumo Rápido Financeiro em Liquid Glass */}
        <div className="liquid-glass-capsule p-3.5 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Itens no Documento:</span>
            <span className="font-bold text-white">{itemsCount} itens</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Valor Total Global:</span>
            <span className="font-extrabold text-sm text-brandCyan-300">
              {itemsGlobalTotalFormatted}
            </span>
          </div>
        </div>

        {/* Módulo 3: Exportação Oficial */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-brandCyan-300 px-1">
            3. Exportação Oficial
          </p>

          <button
            type="button"
            onMouseMove={handleLiquidMouseMove}
            onClick={onTriggerPrintPreview}
            className="liquid-btn-white w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-2xl font-bold text-sm text-navy-950"
          >
            <span className="relative z-10 flex items-center gap-2">
              <Printer className="w-4 h-4 text-navy-900 shrink-0" />
              <span>Ver Prévia / Salvar PDF</span>
            </span>
          </button>

          <button
            type="button"
            onMouseMove={handleLiquidMouseMove}
            onClick={onExportMarkdown}
            className="liquid-btn-glass w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-2xl font-semibold text-sm text-brandCyan-200"
          >
            <span className="relative z-10 flex items-center gap-2">
              <FileDown className="w-4 h-4 shrink-0 text-brandCyan-300" />
              <span>Exportar Markdown (.md)</span>
            </span>
          </button>
        </div>

        {/* Ferramentas de Apoio & Estado JSON */}
        <div className="space-y-2 pt-2 border-t border-white/15">
          <button
            type="button"
            onMouseMove={handleLiquidMouseMove}
            onClick={onToggleJsonInspector}
            className="liquid-btn-glass w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-200"
          >
            <span className="relative z-10 flex items-center gap-2">
              <Code2 className="w-4 h-4 text-brandCyan-300" />
              <span>
                {showJsonInspector
                  ? 'Ocultar Estado JSON'
                  : 'Inspecionar Estado JSON'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onMouseMove={handleLiquidMouseMove}
            onClick={onResetDemoData}
            className="liquid-btn-glass w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white"
          >
            <span className="relative z-10 flex items-center gap-2">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Dados Iniciais</span>
            </span>
          </button>
        </div>
      </div>

      <div className="p-3.5 border-t border-white/10 text-center text-[11px] text-slate-400">
        Laboratório Oficinas 4.0 • Liquid Glass UI
      </div>
    </aside>
  );
}
