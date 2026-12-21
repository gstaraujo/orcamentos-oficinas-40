import React from 'react';
import {
  Trophy,
  Scale,
  Calculator,
  Plus,
  Trash2,
  ExternalLink,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';
import { formatCurrencyBRL } from '../utils/exportMarkdown';

export default function QuotesSection({
  quotes,
  winnerQuoteId,
  itemsGlobalTotal,
  isPrintPreview,
  onUpdateQuote,
  onSelectWinner,
  onSyncQuotesWithItemsTotal,
  onAddQuoteLink,
  onUpdateQuoteLink,
  onRemoveQuoteLink,
  onHideComparison,
}) {
  const inputBaseClass = isPrintPreview
    ? 'border-none bg-transparent p-0 focus:ring-0 shadow-none'
    : 'liquid-input-field px-2.5 py-1.5 rounded-xl print:border-none print:bg-transparent print:p-0 print:shadow-none';

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-navy-900 pb-2">
        <div className="flex items-center gap-2">
          <Scale className="w-5 h-5 text-brandCyan-600 print:text-navy-900" />
          <h2 className="text-lg font-bold text-navy-950 uppercase tracking-wide">
            3. Comparação de Orçamentos ({quotes.length} Propostas)
          </h2>
        </div>

        <div
          className={`${
            isPrintPreview ? 'hidden print:hidden' : 'flex print:hidden'
          } flex-wrap items-center gap-2`}
        >
          <button
            type="button"
            onClick={onSyncQuotesWithItemsTotal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brandCyan-50 hover:bg-brandCyan-100 text-brandCyan-900 border border-brandCyan-300 transition-colors"
            title="Recalcula as 3 cotações tendo como base o Valor Total Global dos itens processados pela IA"
          >
            <Calculator className="w-3.5 h-3.5 text-brandCyan-700" />
            <span>Recalcular Base ({formatCurrencyBRL(itemsGlobalTotal)})</span>
          </button>

          {onHideComparison && (
            <button
              type="button"
              onClick={onHideComparison}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-300 hover:border-red-200 transition-colors"
              title="Remove esta seção de comparação de 3 orçamentos do documento"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Remover Comparativo de Orçamentos</span>
            </button>
          )}
        </div>
      </div>

      {/* Painel Comparativo de Orçamentos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-3 print:gap-3">
        {quotes.map((quote, index) => {
          const isWinner = quote.id === winnerQuoteId;
          const diffFromRef = (Number(quote.totalValue) || 0) - itemsGlobalTotal;

          return (
            <div
              key={quote.id}
              className={`quote-card relative rounded-2xl p-4 transition-all flex flex-col justify-between ${
                isWinner
                  ? 'border-2 border-brandCyan-500 bg-gradient-to-br from-brandCyan-50/90 via-white/95 to-brandCyan-100/60 shadow-[0_12px_30px_-8px_rgba(6,182,212,0.35),inset_0_1px_2px_rgba(255,255,255,1)] print:border-2 print:border-navy-950 print:bg-slate-50'
                  : 'liquid-inner-card hover:shadow-md'
              }`}
            >
              <div className="space-y-3">
                {/* Cabeçalho do Card da Cotação */}
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-navy-600">
                    Orçamento #{index + 1}
                  </span>

                  {isWinner ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-brandCyan-500 text-navy-950 print:border print:border-navy-900">
                      <Trophy className="w-3 h-3" />
                      Proposta Vencedora
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectWinner(quote.id)}
                      className={`${
                        isPrintPreview
                          ? 'hidden print:hidden'
                          : 'inline-flex print:hidden'
                      } items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-600 hover:text-navy-950 hover:bg-slate-100 border border-slate-200 transition-colors`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Definir Vencedora
                    </button>
                  )}
                </div>

                {/* Fornecedor (provider) */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Fornecedor / Razão Social
                  </label>
                  <input
                    type="text"
                    value={quote.provider}
                    onChange={(e) =>
                      onUpdateQuote(quote.id, 'provider', e.target.value)
                    }
                    placeholder="Nome da empresa fornecedora"
                    className={`w-full font-bold text-navy-950 text-sm ${inputBaseClass}`}
                  />
                </div>

                {/* Valor Total da Cotação (totalValue) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-semibold uppercase text-slate-500">
                      Valor Total Global (R$)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQuote(
                          quote.id,
                          'totalValue',
                          Number(itemsGlobalTotal.toFixed(2))
                        )
                      }
                      className={`${
                        isPrintPreview ? 'hidden print:hidden' : 'inline print:hidden'
                      } text-[10px] font-semibold text-brandCyan-700 hover:underline`}
                      title="Usar exatamente a soma dos itens processados pela IA"
                    >
                      Usar soma dos itens
                    </button>
                  </div>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={quote.totalValue}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onUpdateQuote(
                        quote.id,
                        'totalValue',
                        Number.isFinite(val) && val >= 0 ? val : 0
                      );
                    }}
                    className={`w-full font-extrabold text-base text-navy-950 ${inputBaseClass}`}
                  />

                  <div className="mt-1 flex items-center justify-between text-xs">
                    <span className="font-bold text-brandCyan-800 print:text-navy-950">
                      {formatCurrencyBRL(quote.totalValue)}
                    </span>
                    {itemsGlobalTotal > 0 && (
                      <span
                        className={`text-[11px] font-medium ${
                          diffFromRef <= 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {diffFromRef === 0
                          ? 'Igual à referência IA'
                          : diffFromRef < 0
                          ? `${formatCurrencyBRL(Math.abs(diffFromRef))} abaixo da ref.`
                          : `+${formatCurrencyBRL(diffFromRef)} acima da ref.`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Especificações / Condições Comerciais da Proposta (specs) */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Condições e Especificações da Proposta
                  </label>
                  <textarea
                    rows={4}
                    value={quote.specs}
                    onChange={(e) =>
                      onUpdateQuote(quote.id, 'specs', e.target.value)
                    }
                    placeholder="Itens inclusos no pacote, prazo de entrega, condições..."
                    className={`w-full text-xs text-slate-700 leading-relaxed resize-y ${inputBaseClass}`}
                  />
                </div>

                {/* Lista de Links Comprobatórios (links: ["string"]) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-semibold uppercase text-slate-500">
                      Links da Cotação
                    </label>
                    <button
                      type="button"
                      onClick={() => onAddQuoteLink(quote.id)}
                      className={`${
                        isPrintPreview
                          ? 'hidden print:hidden'
                          : 'inline-flex print:hidden'
                      } items-center gap-0.5 text-[11px] font-semibold text-brandCyan-700 hover:text-brandCyan-900`}
                    >
                      <Plus className="w-3 h-3" />
                      Adicionar Link
                    </button>
                  </div>

                  {(quote.links || []).map((linkUrl, linkIdx) => (
                    <div key={`${quote.id}-link-${linkIdx}`} className="space-y-1">
                      <div
                        className={`${
                          isPrintPreview ? 'hidden print:hidden' : 'flex print:hidden'
                        } items-center gap-1`}
                      >
                        <input
                          type="url"
                          value={linkUrl}
                          onChange={(e) =>
                            onUpdateQuoteLink(quote.id, linkIdx, e.target.value)
                          }
                          placeholder="https://fornecedor.com.br/orcamento..."
                          className="w-full text-xs text-brandCyan-800 border border-slate-200 bg-slate-50 px-2 py-1 rounded focus:outline-none focus:ring-1 focus:ring-brandCyan-500"
                        />
                        {linkUrl && (
                          <a
                            href={linkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 text-brandCyan-600 hover:text-brandCyan-800"
                            title="Abrir link"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {(quote.links || []).length > 1 && (
                          <button
                            type="button"
                            onClick={() => onRemoveQuoteLink(quote.id, linkIdx)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Remover link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {linkUrl && (
                        <div
                          className={`${
                            isPrintPreview ? 'block' : 'hidden print:block'
                          } text-[10px] text-brandCyan-900 break-all`}
                        >
                          • {linkUrl}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
