import React from 'react';
import {
  Plus,
  Trash2,
  ExternalLink,
  PackageCheck,
  Building2,
} from 'lucide-react';
import {
  formatCurrencyBRL,
  getItemEffectiveSubtotal,
  calculateItemsShippingTotal,
  calculateSheetColumnTotal,
} from '../utils/exportMarkdown';

export default function ItemsSection({
  items,
  isPrintPreview,
  onUpdateItem,
  onAddItem,
  onRemoveItem,
  itemsGlobalTotal,
}) {
  const inputBaseClass = isPrintPreview
    ? 'border-none bg-transparent p-0 focus:ring-0 shadow-none'
    : 'liquid-input-field px-2.5 py-1.5 rounded-xl print:border-none print:bg-transparent print:p-0 print:shadow-none';

  const totalShipping = calculateItemsShippingTotal(items);
  const sheetColTotal = calculateSheetColumnTotal(items);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-navy-900 pb-2">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-5 h-5 text-brandCyan-600 print:text-navy-900" />
          <h2 className="text-lg font-bold text-navy-950 uppercase tracking-wide">
            2. Relação de Itens, Fornecedores e Valores ({items.length} Itens)
          </h2>
        </div>

        <button
          type="button"
          onClick={onAddItem}
          className={`${
            isPrintPreview ? 'hidden print:hidden' : 'inline-flex print:hidden'
          } items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-navy-900 hover:bg-navy-800 text-brandCyan-300 transition-colors`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Adicionar Item Manual</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 text-slate-500 text-sm">
          Nenhum item listado. Use o botão{' '}
          <strong className="text-navy-900">
            &ldquo;Importar Planilha de Compras (CSV)&rdquo;
          </strong>{' '}
          na barra lateral ou adicione um item manualmente.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-navy-950 text-white print:bg-slate-200 print:text-navy-950 text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-2 rounded-tl-lg print:rounded-none w-10">
                  #
                </th>
                <th className="py-2.5 px-2.5 min-w-[200px]">
                  Descrição do Item / Fornecedor
                </th>
                <th className="py-2.5 px-2.5 min-w-[230px]">
                  Objetivo, Responsável e Especificações
                </th>
                <th className="py-2.5 px-2 w-16 text-center">Qtd.</th>
                <th className="py-2.5 px-2 w-28 text-right">Valor Unit.</th>
                <th className="py-2.5 px-2 w-24 text-right">Frete</th>
                <th className="py-2.5 px-2.5 w-28 text-right">Valor Total</th>
                <th
                  className={`${
                    isPrintPreview
                      ? 'hidden print:hidden'
                      : 'table-cell print:hidden'
                  } py-2.5 px-1.5 rounded-tr-lg w-9 text-center`}
                >
                  Ação
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 border-b border-slate-300">
              {items.map((item, index) => {
                const qty =
                  Number(item.quantity) > 0 ? Number(item.quantity) : 1;
                const price = Number(item.price) || 0;
                const shipping = Number(item.shipping) || 0;
                const subtotal = getItemEffectiveSubtotal(item);

                return (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors align-top avoid-break"
                  >
                    <td className="py-2.5 px-2 font-bold text-navy-800 text-xs">
                      <div>{index + 1}</div>
                      {item.section && item.section !== 'Relação Principal' && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-brandCyan-100 text-brandCyan-900 text-[9px] font-bold">
                          {item.section}
                        </span>
                      )}
                    </td>

                    {/* Nome Limpo, Fornecedor e Link */}
                    <td className="py-2.5 px-2.5 space-y-1">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          onUpdateItem(item.id, 'name', e.target.value)
                        }
                        placeholder="Nome do item"
                        className={`w-full font-bold text-navy-950 ${inputBaseClass}`}
                      />

                      {/* Campo de Fornecedor do Item */}
                      <div
                        className={`${
                          isPrintPreview && !item.provider
                            ? 'hidden'
                            : !item.provider
                            ? 'flex print:hidden'
                            : 'flex'
                        } items-center gap-1 text-xs text-slate-700`}
                      >
                        <Building2 className="w-3.5 h-3.5 text-brandCyan-700 shrink-0" />
                        <input
                          type="text"
                          value={item.provider || ''}
                          onChange={(e) =>
                            onUpdateItem(item.id, 'provider', e.target.value)
                          }
                          placeholder="Fornecedor / Razão Social"
                          className={`w-full text-[11px] font-medium text-navy-800 ${
                            isPrintPreview
                              ? 'border-none bg-transparent p-0'
                              : 'border border-slate-200 bg-slate-50 px-1.5 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-brandCyan-500 print:border-none print:bg-transparent print:p-0'
                          }`}
                        />
                      </div>

                      <div
                        className={`${
                          isPrintPreview
                            ? 'hidden print:hidden'
                            : 'flex print:hidden'
                        } items-center gap-1`}
                      >
                        <input
                          type="url"
                          value={item.link}
                          onChange={(e) =>
                            onUpdateItem(item.id, 'link', e.target.value)
                          }
                          placeholder="https://link-do-item..."
                          className="w-full text-[11px] text-brandCyan-700 border border-slate-200 bg-slate-50 px-1.5 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-brandCyan-500"
                        />
                        {item.link && (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 text-brandCyan-600 hover:text-brandCyan-800"
                            title="Abrir link de referência"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {item.link && (
                        <div
                          className={`${
                            isPrintPreview ? 'block' : 'hidden print:block'
                          } text-[9px] text-brandCyan-800 break-all`}
                        >
                          Ref: {item.link}
                        </div>
                      )}
                    </td>

                    {/* Especificações em tópicos markdown (•) */}
                    <td className="py-2.5 px-2.5">
                      <textarea
                        rows={3}
                        value={item.specs}
                        onChange={(e) =>
                          onUpdateItem(item.id, 'specs', e.target.value)
                        }
                        placeholder="• Objetivo: ...&#10;• Fornecedor: ..."
                        className={`w-full text-[11px] leading-snug text-slate-700 resize-y ${inputBaseClass}`}
                      />
                    </td>

                    {/* Quantidade (Força 1 se vazio/inválido) */}
                    <td className="py-2.5 px-2 text-center">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={item.quantity}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const parsed = parseInt(raw, 10);
                          const validQty =
                            Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
                          onUpdateItem(item.id, 'quantity', validQty);
                        }}
                        className={`w-14 text-center font-semibold text-navy-950 ${inputBaseClass}`}
                      />
                    </td>

                    {/* Valor Unitário */}
                    <td className="py-2.5 px-2 text-right">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.price}
                        onChange={(e) => {
                          const parsed = parseFloat(e.target.value);
                          onUpdateItem(
                            item.id,
                            'price',
                            Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
                          );
                        }}
                        className={`w-24 text-right font-medium text-slate-800 ${inputBaseClass}`}
                      />
                    </td>

                    {/* Frete (R$) */}
                    <td className="py-2.5 px-2 text-right">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={shipping}
                        onChange={(e) => {
                          const parsed = parseFloat(e.target.value);
                          onUpdateItem(
                            item.id,
                            'shipping',
                            Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
                          );
                        }}
                        className={`w-20 text-right font-medium text-slate-600 ${inputBaseClass}`}
                      />
                    </td>

                    {/* Valor Total da Linha */}
                    <td className="py-2.5 px-2.5 text-right font-bold text-navy-950 whitespace-nowrap">
                      {formatCurrencyBRL(subtotal)}
                    </td>

                    {/* Botão Remover */}
                    <td
                      className={`${
                        isPrintPreview
                          ? 'hidden print:hidden'
                          : 'table-cell print:hidden'
                      } py-2.5 px-1.5 text-center`}
                    >
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Remover item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-navy-50/90 print:bg-slate-100 text-navy-950 border-t-2 border-navy-900">
              {totalShipping > 0 && (
                <tr className="text-xs text-slate-600 border-b border-slate-200">
                  <td colSpan={6} className="py-2 px-4 text-right font-medium">
                    Soma Total de Fretes Inclusos nos Itens:
                  </td>
                  <td className="py-2 px-2.5 text-right font-semibold whitespace-nowrap">
                    {formatCurrencyBRL(totalShipping)}
                  </td>
                  <td
                    className={
                      isPrintPreview
                        ? 'hidden print:hidden'
                        : 'table-cell print:hidden'
                    }
                  />
                </tr>
              )}
              {Math.abs(sheetColTotal - itemsGlobalTotal) > 0.05 && (
                <tr className="text-xs text-slate-600 border-b border-slate-200">
                  <td colSpan={6} className="py-2 px-4 text-right font-medium">
                    Soma da Coluna &ldquo;Valor total&rdquo; preenchida na planilha (sem itens com total em branco):
                  </td>
                  <td className="py-2 px-2.5 text-right font-semibold whitespace-nowrap">
                    {formatCurrencyBRL(sheetColTotal)}
                  </td>
                  <td
                    className={
                      isPrintPreview
                        ? 'hidden print:hidden'
                        : 'table-cell print:hidden'
                    }
                  />
                </tr>
              )}
              <tr className="font-bold">
                <td
                  colSpan={6}
                  className="py-3 px-4 text-right uppercase text-xs tracking-wider"
                >
                  Valor Total Global Calculado ({items.length} Itens):
                </td>
                <td className="py-3 px-2.5 text-right text-base text-brandCyan-700 print:text-navy-950 whitespace-nowrap">
                  {formatCurrencyBRL(itemsGlobalTotal)}
                </td>
                <td
                  className={
                    isPrintPreview
                      ? 'hidden print:hidden'
                      : 'table-cell print:hidden'
                  }
                />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
