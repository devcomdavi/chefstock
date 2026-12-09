// Gera e abre a lista de compras formatada para impressão / PDF.
// Layout compacto em colunas (cabe numa folha), com todo texto do banco escapado.
import { escapeHtml, formatCurrency, formatNumber, safeColor } from '@/lib/format';
import type { Category, PurchasingReportItem } from '@/types';

export function printPurchaseList(report: PurchasingReportItem[], categories: Category[], responsible: string) {
  const itemsToBuy = report.filter((item) => item.amountToBuy > 0);

  const now = new Date();
  const dateStr = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const totalCost = itemsToBuy.reduce((sum, item) => sum + item.amountToBuy * (item.unitPrice || 0), 0);

  const buildList = (items: PurchasingReportItem[], title: string, rawColor: string) => {
    if (items.length === 0) return '';
    const color = safeColor(rawColor);
    const rows = items
      .map((item) => {
        const name = escapeHtml(item.name);
        const qty = `${formatNumber(item.amountToBuy)} ${escapeHtml(item.unit)}`;
        return `
        <li${item.isCritical ? ' class="crit"' : ''}>
          <span class="box"></span>
          <span class="qty">${qty}</span>
          <span class="name" title="${name}">${name}</span>
        </li>`;
      })
      .join('');
    return `
      <section>
        <h2 style="color:${color};border-color:${color}">${escapeHtml(title)} <small>(${items.length})</small></h2>
        <ul>${rows}</ul>
      </section>`;
  };

  const known = new Set(categories.map((c) => c.name));
  const listsHtml =
    categories.map((cat) => buildList(itemsToBuy.filter((i) => i.category === cat.name), cat.name, cat.color)).join('') +
    buildList(itemsToBuy.filter((i) => !known.has(i.category)), 'Sem setor', '#78716c');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lista de Compras — ChefStock</title>
  <style>
    @page { margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; color: #111; margin: 0 auto; padding: 16px; max-width: 900px; line-height: 1.25; }
    header { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; border-bottom:2px solid #111; padding-bottom:8px; margin-bottom:12px; }
    h1 { margin:0; font-size:18px; }
    .sub { font-size:11px; color:#444; margin-top:2px; }
    .meta { font-size:11px; color:#333; text-align:right; line-height:1.5; }
    section { margin-bottom:12px; break-inside: avoid; }
    h2 { margin:0 0 6px; font-size:12px; text-transform:uppercase; letter-spacing:.03em; border-bottom:1px solid; padding-bottom:2px; }
    h2 small { font-weight:400; }
    ul { list-style:none; margin:0; padding:0; display:grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap:14px; row-gap:5px; }
    li { display:flex; align-items:center; gap:6px; font-size:12px; min-width:0; break-inside: avoid; }
    .box { flex:none; width:12px; height:12px; border:1px solid #111; border-radius:2px; }
    .qty { flex:none; font-weight:700; white-space:nowrap; }
    .name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    li.crit .name::after { content:' •'; color:#b91c1c; font-weight:700; }
    .empty { text-align:center; font-size:13px; margin-top:24px; }
    .legend { font-size:10px; color:#666; margin-top:8px; }
    .actions { display:flex; justify-content:center; gap:10px; margin-top:24px; }
    .actions button { border:none; padding:10px 24px; border-radius:8px; font-size:14px; font-weight:600; cursor:pointer; }
    @media (max-width: 640px) { ul { grid-template-columns: 1fr 1fr; } }
    @media print { .actions { display:none !important; } body { padding:0; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Lista de Compras</h1>
      <div class="sub">ChefStock — ${escapeHtml(dateStr)} às ${timeStr}</div>
    </div>
    <div class="meta">
      <div>Resp.: <strong>${escapeHtml(responsible)}</strong></div>
      <div>Total: <strong>${itemsToBuy.length} ${itemsToBuy.length === 1 ? 'item' : 'itens'}</strong></div>
      <div>Custo est.: <strong>${formatCurrency(totalCost)}</strong></div>
    </div>
  </header>
  ${
    itemsToBuy.length === 0
      ? '<p class="empty">Nenhum item precisa ser comprado.</p>'
      : listsHtml + '<p class="legend">• item crítico (zerado ou abaixo da metade do mínimo)</p>'
  }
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
