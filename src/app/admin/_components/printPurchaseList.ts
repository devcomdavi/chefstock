// Gera e abre a lista de compras formatada para impressão / PDF.
import { escapeHtml, formatCurrency, formatNumber, safeColor } from '@/lib/format';
import type { Category, PurchasingReportItem } from '@/types';

export function printPurchaseList(report: PurchasingReportItem[], categories: Category[], responsible: string) {
  const itemsToBuy = report.filter((item) => item.amountToBuy > 0);

  const now = new Date();
  const dateStr = now.toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const totalCost = itemsToBuy.reduce((sum, item) => sum + item.amountToBuy * (item.unitPrice || 0), 0);

  const buildTable = (items: PurchasingReportItem[], title: string, rawColor: string) => {
    if (items.length === 0) return '';
    const color = safeColor(rawColor);
    const subtotal = items.reduce((s, i) => s + i.amountToBuy * (i.unitPrice || 0), 0);
    const rows = items
      .map((item) => {
        const unit = escapeHtml(item.unit);
        return `
        <tr>
          <td class="check"><span></span></td>
          <td>${escapeHtml(item.name)}${item.isCritical ? ' <em>crítico</em>' : ''}</td>
          <td class="c">${formatNumber(item.actualAmount)} ${unit}</td>
          <td class="c">${formatNumber(item.minStock)} ${unit}</td>
          <td class="c strong" style="color:${color}">${formatNumber(item.amountToBuy)} ${unit}</td>
          <td class="r">${formatCurrency(item.unitPrice || 0)}</td>
          <td class="r strong">${formatCurrency(item.amountToBuy * (item.unitPrice || 0))}</td>
        </tr>`;
      })
      .join('');
    return `
      <section>
        <h2 style="color:${color};border-color:${color}">
          <span>${escapeHtml(title)} · ${items.length} ${items.length === 1 ? 'item' : 'itens'}</span>
          <span>${formatCurrency(subtotal)}</span>
        </h2>
        <table>
          <thead><tr>
            <th class="check">✓</th><th>Insumo</th><th class="c">Estoque</th><th class="c">Mínimo</th>
            <th class="c">Comprar</th><th class="r">Preço un.</th><th class="r">Subtotal</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </section>`;
  };

  const known = new Set(categories.map((c) => c.name));
  const orphans = itemsToBuy.filter((i) => !known.has(i.category));
  const tablesHtml =
    categories.map((cat) => buildTable(itemsToBuy.filter((i) => i.category === cat.name), cat.name, cat.color)).join('') +
    buildTable(orphans, 'Sem setor', '#78716c');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lista de Compras — ChefStock</title>
  <style>
    @page { margin: 16mm 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; color: #1c1917; margin: 0; padding: 32px; max-width: 960px; margin-inline: auto; }
    header { display:flex; justify-content:space-between; align-items:flex-end; gap:24px; padding-bottom:16px; border-bottom:3px solid #f97316; }
    header h1 { margin:0; font-size:24px; } header h1 b { color:#ea580c; }
    header p { margin:4px 0 0; color:#78716c; font-size:13px; }
    .meta { text-align:right; font-size:13px; color:#57534e; line-height:1.6; }
    .total { font-size:18px; font-weight:700; color:#047857; }
    section { margin-top:28px; break-inside: avoid-page; }
    h2 { display:flex; justify-content:space-between; font-size:15px; margin:0 0 8px; padding-bottom:6px; border-bottom:2px solid; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th { background:#f5f5f4; color:#57534e; font-weight:600; text-align:left; padding:8px 10px; font-size:12px; text-transform:uppercase; letter-spacing:.03em; }
    td { padding:9px 10px; border-bottom:1px solid #e7e5e4; }
    tr { break-inside: avoid; }
    .c { text-align:center; } .r { text-align:right; } .strong { font-weight:700; }
    .check { width:36px; text-align:center; }
    .check span { display:inline-block; width:16px; height:16px; border:2px solid #a8a29e; border-radius:4px; }
    em { font-style:normal; font-size:11px; font-weight:600; color:#b91c1c; background:#fef2f2; padding:1px 6px; border-radius:99px; margin-left:4px; }
    .empty { text-align:center; color:#57534e; padding:48px 0; font-size:16px; }
    footer { margin-top:40px; padding-top:12px; border-top:1px solid #e7e5e4; display:flex; justify-content:space-between; font-size:11px; color:#a8a29e; }
    .actions { display:flex; justify-content:center; gap:12px; margin-top:28px; }
    .actions button { border:none; padding:12px 28px; border-radius:10px; font-size:15px; font-weight:600; cursor:pointer; }
    @media print { .actions { display:none !important; } body { padding:0; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Chef<b>Stock</b></h1>
      <p>Lista de compras</p>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(dateStr)}</strong> · ${timeStr}</div>
      <div>Responsável: ${escapeHtml(responsible)}</div>
      <div>${itemsToBuy.length} ${itemsToBuy.length === 1 ? 'item' : 'itens'} · <span class="total">${formatCurrency(totalCost)}</span></div>
    </div>
  </header>
  ${itemsToBuy.length === 0 ? '<p class="empty">Nenhum item precisa ser comprado. Estoque em dia!</p>' : tablesHtml}
  <footer>
    <span>ChefStock — Gestão inteligente de estoque</span>
    <span>Gerado em ${escapeHtml(dateStr)}, ${timeStr}</span>
  </footer>
  <div class="actions">
    <button onclick="window.close()" style="background:#e7e5e4;color:#1c1917">Fechar</button>
    <button onclick="window.print()" style="background:#f97316;color:white">Imprimir / Salvar PDF</button>
  </div>
</body>
</html>`;

  // Abre em nova aba (antes substituía o próprio painel e exigia recarregar tudo)
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  return true;
}
