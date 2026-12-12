import { useMemo, useState, useEffect } from 'react';
import { Helmet } from 'react-helmet';
import { toast } from 'sonner';
import {
  Printer, ShoppingCart, ShoppingBag, Package, Users, Truck, Receipt, Wallet,
  History, ArrowDownCircle, AlertTriangle, BarChart3, Loader2, Undo2,
} from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { fmtMoney, fmtNum, fmtDate, fmtDateTime } from '@/lib/formatters';
import { Stat } from '@/components/shop/Stat';
import { Empty } from '@/components/shop/Empty';
import { PrintPortal } from '@/components/shop/PrintPortal';
import { usePrint } from '@/hooks/usePrint';
import * as reportsApi from '@/services/api/reports';
import { btnOutline, thCls, tdCls } from '@/components/shop/styles';

const TOP_LIST_LIMIT = 8;

function toDateInputStr(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function ReportsPage() {
  const { settings } = useSettings();
  const [period, setPeriod] = useState('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [tab, setTab] = useState('sales');
  const [printing, startPrint] = usePrint();
  const [loading, setLoading] = useState(false);

  const [salesReport, setSalesReport] = useState(null);
  const [purchasesReport, setPurchasesReport] = useState(null);
  const [profitReport, setProfitReport] = useState(null);
  const [inventoryReport, setInventoryReport] = useState(null);
  const [customersReport, setCustomersReport] = useState(null);
  const [suppliersReport, setSuppliersReport] = useState(null);

  // "today/week/month" resolve to concrete from/to date strings client-side;
  // "custom" uses the date inputs as-is (omitted entirely when empty, so the
  // backend applies its own "no bound" default instead of us fabricating an
  // epoch/now stand-in).
  const { fromStr, toStr } = useMemo(() => {
    const now = new Date();
    let start;
    if (period === 'today') { start = new Date(); start.setHours(0, 0, 0, 0); }
    else if (period === 'week') { start = new Date(); start.setDate(start.getDate() - 6); start.setHours(0, 0, 0, 0); }
    else if (period === 'month') { start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0); }
    else return { fromStr: from || undefined, toStr: to || undefined };
    return { fromStr: toDateInputStr(start), toStr: toDateInputStr(now) };
  }, [period, from, to]);

  const rangeLabel = useMemo(() => {
    if (!fromStr && !toStr) return 'كل الفترة';
    return `${fromStr ? fmtDate(fromStr) : 'البداية'} إلى ${toStr ? fmtDate(toStr) : 'اليوم'}`;
  }, [fromStr, toStr]);

  // Only the ACTIVE tab's report is fetched — matches the project's "don't
  // return unrequested data" performance requirement; the other five tabs'
  // data is fetched on demand when the person actually switches to them.
  // Inventory/customers/suppliers are never date-filtered — matching the
  // backend and the original frontend exactly (inventory is a snapshot of
  // now, and a balance is always all-time), so they don't depend on
  // fromStr/toStr, though re-running them on a date change is harmless.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const rangeParams = { from: fromStr, to: toStr };
    const loaders = {
      sales: () => reportsApi.getSalesReport(rangeParams).then((r) => setSalesReport(r.data)),
      purchases: () => reportsApi.getPurchasesReport(rangeParams).then((r) => setPurchasesReport(r.data)),
      profit: () => reportsApi.getProfitReport(rangeParams).then((r) => setProfitReport(r.data)),
      inventory: () => reportsApi.getInventoryReport().then((r) => setInventoryReport(r.data)),
      customers: () => reportsApi.getCustomersReport({ limit: TOP_LIST_LIMIT }).then((r) => setCustomersReport(r.data)),
      suppliers: () => reportsApi.getSuppliersReport({ limit: TOP_LIST_LIMIT }).then((r) => setSuppliersReport(r.data)),
    };

    loaders[tab]()
      .catch((err) => { if (!cancelled) toast.error(err.message || 'تعذر تحميل التقرير'); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [tab, fromStr, toStr]);

  const tabs = [
    ['sales', 'المبيعات'], ['purchases', 'المشتريات'], ['profit', 'الأرباح'],
    ['inventory', 'المخزون'], ['customers', 'العملاء'], ['suppliers', 'الموردين'],
  ];
  const tabLabel = tabs.find(([k]) => k === tab)[1];

  const printRows = useMemo(() => {
    if (tab === 'sales' && salesReport) return [
      ['إجمالي المبيعات (Gross)', fmtMoney(salesReport.grossSales)],
      ['قيمة المرتجعات', fmtMoney(salesReport.salesReturns)],
      ['صافي المبيعات (Net)', fmtMoney(salesReport.netSales)],
      ['عدد الفواتير', fmtNum(salesReport.invoiceCount)],
      ['مبيعات نقدية', fmtMoney(salesReport.cashTotal)],
      ['مبيعات آجلة', fmtMoney(salesReport.creditTotal)],
      ['المحصل', fmtMoney(salesReport.paid)],
      ['آجل غير محصّل عند البيع', fmtMoney(salesReport.creditOutstandingAtSale)],
    ];
    if (tab === 'purchases' && purchasesReport) return [
      ['إجمالي المشتريات', fmtMoney(purchasesReport.total)],
      ['عدد العمليات', fmtNum(purchasesReport.count)],
      ['المدفوع', fmtMoney(purchasesReport.paid)],
      ['آجل غير مسدّد عند الشراء', fmtMoney(purchasesReport.creditOutstandingAtPurchase)],
    ];
    if (tab === 'profit' && profitReport) return [
      ['إجمالي المبيعات (Gross)', fmtMoney(profitReport.grossSales)],
      ['قيمة المرتجعات', fmtMoney(profitReport.salesReturns)],
      ['صافي الإيراد (Net Revenue)', fmtMoney(profitReport.netRevenue)],
      ['تكلفة البضاعة المباعة (Gross COGS)', fmtMoney(profitReport.grossCogs)],
      ['تكلفة البضاعة المرتجعة', fmtMoney(profitReport.returnedCogs)],
      ['صافي التكلفة (Net COGS)', fmtMoney(profitReport.netCogs)],
      ['مجمل الربح (Gross Profit)', fmtMoney(profitReport.grossProfit)],
      ['المصروفات', fmtMoney(profitReport.expenses)],
      ['صافي الربح (Net Profit)', fmtMoney(profitReport.net)],
    ];
    if (tab === 'inventory' && inventoryReport) return [
      ['عدد المنتجات', fmtNum(inventoryReport.productsCount)],
      ['إجمالي القطع', fmtNum(inventoryReport.totalQuantity)],
      ['قيمة المخزون (شراء)', fmtMoney(inventoryReport.costValue)],
      ['قيمة المخزون (بيع)', fmtMoney(inventoryReport.saleValue)],
    ];
    if (tab === 'customers' && customersReport) return [
      ['عدد العملاء', fmtNum(customersReport.count)],
      ['إجمالي الأرصدة المستحقة', fmtMoney(customersReport.totalOutstanding)],
      ...(customersReport.totalCreditOwed > 0 ? [['إجمالي المستحق للعملاء', fmtMoney(customersReport.totalCreditOwed)]] : []),
      ...(customersReport.totalSettlements > 0 ? [['إجمالي الخصومات/التسويات', fmtMoney(customersReport.totalSettlements)]] : []),
    ];
    if (tab === 'suppliers' && suppliersReport) return [
      ['عدد الموردين', fmtNum(suppliersReport.count)],
      ['إجمالي المستحق للموردين', fmtMoney(suppliersReport.totalOutstanding)],
      ...(suppliersReport.totalCreditOwed > 0 ? [
        ['إجمالي المستحق من الموردين', fmtMoney(suppliersReport.totalCreditOwed)],
        ['صافي أرصدة الموردين', fmtMoney(suppliersReport.netOutstanding)],
      ] : []),
    ];
    return [];
  }, [tab, salesReport, purchasesReport, profitReport, inventoryReport, customersReport, suppliersReport]);

  // The breakdown table shown on-screen for the current tab (if any),
  // reshaped for printing — previously only the flat summary numbers
  // (printRows above) made it into the printed report; the underlying
  // per-item/per-person tables never did, so a printed inventory report
  // had no product list, and a printed purchases report had no supplier
  // balances, etc.
  const printDetails = useMemo(() => {
    if (tab === 'inventory' && inventoryReport?.items?.length) {
      return {
        title: 'تفاصيل المنتجات',
        headers: ['اسم المنتج', 'الكود', 'الكمية', 'سعر الشراء', 'الإجمالي'],
        rows: inventoryReport.items.map((p) => [
          p.name, p.code || '—', fmtNum(p.quantity), fmtMoney(p.purchasePrice), fmtMoney(p.totalValue),
        ]),
      };
    }
    if (tab === 'customers' && customersReport?.topCustomers?.length) {
      return {
        title: 'أعلى العملاء شراءً',
        headers: ['العميل', 'إجمالي المشتريات', 'المدفوع', 'المتبقي'],
        rows: customersReport.topCustomers.map((c) => [c.name, fmtMoney(c.total), fmtMoney(c.paid), c.remaining > 0 ? fmtMoney(c.remaining) : c.creditOwed > 0 ? `مستحق له: ${fmtMoney(c.creditOwed)}` : '—']),
      };
    }
    if (tab === 'suppliers' && suppliersReport?.topSuppliers?.length) {
      return {
        title: 'أعلى الموردين تعاملاً',
        headers: ['المورد', 'إجمالي المشتريات', 'المدفوع', 'المتبقي'],
        rows: suppliersReport.topSuppliers.map((s) => [s.name, fmtMoney(s.total), fmtMoney(s.paid), s.remaining > 0 ? fmtMoney(s.remaining) : s.creditOwed > 0 ? `مستحق منه: ${fmtMoney(s.creditOwed)}` : '—']),
      };
    }
    if (tab === 'purchases' && purchasesReport?.supplierBalances?.length) {
      return {
        title: 'أرصدة الموردين',
        headers: ['المورد', 'إجمالي المشتريات', 'المدفوع', 'المتبقي'],
        rows: purchasesReport.supplierBalances.map((s) => [s.name, fmtMoney(s.total), fmtMoney(s.paid), s.remaining > 0 ? fmtMoney(s.remaining) : s.creditOwed > 0 ? `مستحق منه: ${fmtMoney(s.creditOwed)}` : '—']),
      };
    }
    return null;
  }, [tab, inventoryReport, customersReport, suppliersReport, purchasesReport]);

  const Loading = () => (
    <div className="py-14 text-center text-muted-foreground"><Loader2 size={20} className="mx-auto mb-2 animate-spin" />جارِ تحميل التقرير...</div>
  );

  return (
    <div className="grid gap-4">
      <Helmet><title>التقارير — نظام إدارة المحل</title><meta name="description" content="مركز التقارير والإحصائيات" /></Helmet>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-4">
        {[['today', 'اليوم'], ['week', 'هذا الأسبوع'], ['month', 'هذا الشهر'], ['custom', 'مخصص']].map(([k, l]) => (
          <button key={k} onClick={() => setPeriod(k)} className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${period === k ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>{l}</button>
        ))}
        {period === 'custom' && (
          <>
            <input type="date" className="h-10 rounded-lg border border-input bg-background px-3 text-sm" value={from} onChange={(e) => setFrom(e.target.value)} />
            <input type="date" className="h-10 rounded-lg border border-input bg-background px-3 text-sm" value={to} onChange={(e) => setTo(e.target.value)} />
          </>
        )}
        <button className={`${btnOutline} ms-auto`} onClick={startPrint}><Printer size={16} /> طباعة التقرير</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${tab === k ? 'border-primary bg-accent text-accent-foreground' : 'bg-card hover:bg-muted'}`}>{l}</button>
        ))}
      </div>

      {tab === 'sales' && (
        loading && !salesReport ? <Loading /> : salesReport && (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-7">
            <Stat title="إجمالي المبيعات (Gross)" value={fmtMoney(salesReport.grossSales)} icon={ShoppingCart} tone="bg-blue-100 text-blue-700" />
            <Stat title="قيمة المرتجعات" value={fmtMoney(salesReport.salesReturns)} icon={Undo2} tone="bg-amber-100 text-amber-700" />
            <Stat title="صافي المبيعات (Net)" value={fmtMoney(salesReport.netSales)} icon={ShoppingCart} tone="bg-emerald-100 text-emerald-700" />
            <Stat title="عدد الفواتير" value={fmtNum(salesReport.invoiceCount)} icon={Receipt} tone="bg-blue-100 text-blue-700" />
            <Stat title="مبيعات نقدية" value={fmtMoney(salesReport.cashTotal)} icon={Wallet} tone="bg-green-100 text-green-700" />
            <Stat title="مبيعات آجلة" value={fmtMoney(salesReport.creditTotal)} icon={History} tone="bg-amber-100 text-amber-700" />
            <Stat title="المحصل" value={fmtMoney(salesReport.paid)} icon={ArrowDownCircle} tone="bg-emerald-100 text-emerald-700" />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-7">
            <Stat title="آجل غير محصّل عند البيع" value={fmtMoney(salesReport.creditOutstandingAtSale)} icon={AlertTriangle} tone="bg-red-100 text-red-700" />
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            "قيمة المرتجعات" هنا بتحسب أي مرتجع اتسجل فعليًا في الفترة دي (بتاريخ المرتجع نفسه)، حتى لو الفاتورة الأصلية كانت في فترة سابقة — عشان تقرير كل فترة يعكس اللي حصل فيها بالظبط ومايتغيّرش رجعيًا. "آجل غير محصّل عند البيع" بيعكس فواتير الفترة دي وقت تسجيلها ناقص أي مرتجعات عليها، ومش بياخد بالحسبان دفعات "تسجيل سداد" المنفصلة — للرصيد الحالي الفعلي لكل عميل، شوف تبويب "العملاء".
          </p>
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-3 font-bold">الأكثر مبيعاً</h3>
            {salesReport.bestSellers.length === 0 ? <Empty text="لا توجد مبيعات في هذه الفترة" /> : (
              <table className="w-full">
                <thead><tr className="border-b"><th className={thCls}>المنتج</th><th className={thCls}>مباع (Gross)</th><th className={thCls}>مرتجع</th><th className={thCls}>صافي (Net)</th><th className={thCls}>إجمالي المبيعات</th></tr></thead>
                <tbody>{salesReport.bestSellers.map((b) => <tr key={b.productId} className="border-b last:border-0"><td className={tdCls}>{b.name}</td><td className={tdCls}>{b.grossSold}</td><td className={`${tdCls} ${b.returned > 0 ? 'text-amber-600 font-semibold' : ''}`}>{b.returned || '—'}</td><td className={tdCls}>{b.netSold}</td><td className={`${tdCls} font-bold`}>{fmtMoney(b.total)}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </div>
        )
      )}

      {tab === 'purchases' && (
        loading && !purchasesReport ? <Loading /> : purchasesReport && (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat title="إجمالي المشتريات" value={fmtMoney(purchasesReport.total)} icon={ShoppingBag} tone="bg-blue-100 text-blue-700" />
            <Stat title="عدد العمليات" value={fmtNum(purchasesReport.count)} icon={Receipt} tone="bg-violet-100 text-violet-700" />
            <Stat title="المدفوع" value={fmtMoney(purchasesReport.paid)} icon={Wallet} tone="bg-emerald-100 text-emerald-700" />
            <Stat title="آجل غير مسدّد عند الشراء" value={fmtMoney(purchasesReport.creditOutstandingAtPurchase)} icon={AlertTriangle} tone="bg-red-100 text-red-700" />
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            "آجل غير مسدّد عند الشراء" بيعكس عمليات الفترة دي وقت تسجيلها ناقص أي مرتجعات عليها، ومش بياخد بالحسبان دفعات سداد الموردين المنفصلة — للرصيد الحالي الفعلي لكل مورد، شوف جدول "أرصدة الموردين" تحت أو تبويب "الموردين".
          </p>
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-3 font-bold">أرصدة الموردين</h3>
            {purchasesReport.supplierBalances.length === 0 ? <Empty text="لا يوجد موردون" /> : (
              <table className="w-full">
                <thead><tr className="border-b"><th className={thCls}>المورد</th><th className={thCls}>إجمالي المشتريات</th><th className={thCls}>المدفوع</th><th className={thCls}>المتبقي</th></tr></thead>
                <tbody>{purchasesReport.supplierBalances.map((s) => <tr key={s._id} className="border-b last:border-0"><td className={tdCls}>{s.name}</td><td className={tdCls}>{fmtMoney(s.total)}</td><td className={tdCls}>{fmtMoney(s.paid)}</td><td className={tdCls}>{s.remaining > 0 ? <span className="font-semibold text-destructive">{fmtMoney(s.remaining)}</span> : s.creditOwed > 0 ? <span className="font-semibold text-emerald-700">مستحق منه: {fmtMoney(s.creditOwed)}</span> : '—'}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </div>
        )
      )}

      {tab === 'profit' && (
        loading && !profitReport ? <Loading /> : profitReport && (
        <div className="grid gap-4">
          <div>
            <h3 className="mb-2 text-xs font-bold text-muted-foreground">المبيعات</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat title="إجمالي المبيعات (Gross)" value={fmtMoney(profitReport.grossSales)} icon={ShoppingCart} tone="bg-blue-100 text-blue-700" />
              <Stat title="قيمة المرتجعات" value={fmtMoney(profitReport.salesReturns)} icon={Undo2} tone="bg-amber-100 text-amber-700" />
              <Stat title="صافي الإيراد (Net Revenue)" value={fmtMoney(profitReport.netRevenue)} icon={ShoppingCart} tone="bg-emerald-100 text-emerald-700" />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-xs font-bold text-muted-foreground">تكلفة البضاعة</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat title="تكلفة البضاعة المباعة (Gross COGS)" value={fmtMoney(profitReport.grossCogs)} icon={Package} tone="bg-slate-100 text-slate-700" />
              <Stat title="تكلفة البضاعة المرتجعة" value={fmtMoney(profitReport.returnedCogs)} icon={Undo2} tone="bg-amber-100 text-amber-700" />
              <Stat title="صافي التكلفة (Net COGS)" value={fmtMoney(profitReport.netCogs)} icon={Package} tone="bg-slate-100 text-slate-700" />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-xs font-bold text-muted-foreground">الربح</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat title="مجمل الربح (Gross Profit)" value={fmtMoney(profitReport.grossProfit)} icon={BarChart3} tone="bg-emerald-100 text-emerald-700" />
              <Stat title="المصروفات" value={fmtMoney(profitReport.expenses)} icon={Receipt} tone="bg-red-100 text-red-700" />
              <Stat title="صافي الربح (Net Profit)" value={fmtMoney(profitReport.net)} icon={Wallet} tone="bg-emerald-100 text-emerald-700" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            كل أرقام "المرتجعات" هنا بتحسب المرتجعات اللي اتسجلت فعليًا في الفترة دي (بتاريخ المرتجع نفسه)، بنفس منطق تبويب المبيعات بالظبط — عشان الاتنين ميختلفوش مع بعض. مجمل الربح = صافي الإيراد - صافي التكلفة (مش الأرقام الإجمالية قبل المرتجعات).
          </p>
        </div>
        )
      )}

      {tab === 'inventory' && (
        loading && !inventoryReport ? <Loading /> : inventoryReport && (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat title="عدد المنتجات" value={fmtNum(inventoryReport.productsCount)} icon={Package} tone="bg-blue-100 text-blue-700" />
            <Stat title="إجمالي القطع" value={fmtNum(inventoryReport.totalQuantity)} icon={Package} tone="bg-violet-100 text-violet-700" />
            <Stat title="قيمة المخزون (شراء)" value={fmtMoney(inventoryReport.costValue)} icon={Wallet} tone="bg-slate-100 text-slate-700" />
            <Stat title="قيمة المخزون (بيع)" value={fmtMoney(inventoryReport.saleValue)} icon={BarChart3} tone="bg-emerald-100 text-emerald-700" />
          </div>
          {inventoryReport.hiddenCount > 0 && (
            <p className="text-xs text-muted-foreground">
              + {fmtNum(inventoryReport.hiddenCount)} منتج مخفي (له فواتير سابقة) بقيمة {fmtMoney(inventoryReport.hiddenValue)} — غير محسوبين في أي رقم من اللي فوق.
            </p>
          )}
          <div className="rounded-xl border bg-card p-4 overflow-x-auto">
            <h3 className="mb-3 font-bold">تفاصيل المنتجات</h3>
            {!inventoryReport.items || inventoryReport.items.length === 0 ? <Empty text="لا توجد منتجات" /> : (
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className={thCls}>اسم المنتج</th>
                    <th className={thCls}>الكود</th>
                    <th className={thCls}>الكمية</th>
                    <th className={thCls}>سعر الشراء</th>
                    <th className={thCls}>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryReport.items.map((p) => (
                    <tr key={p.productId} className="border-b last:border-0">
                      <td className={`${tdCls} font-semibold`}>{p.name}</td>
                      <td className={`${tdCls} font-mono text-xs text-muted-foreground`}>{p.code || '—'}</td>
                      <td className={`${tdCls} font-mono`}>{fmtNum(p.quantity)}</td>
                      <td className={`${tdCls} font-mono`}>{fmtMoney(p.purchasePrice)}</td>
                      <td className={`${tdCls} font-mono font-semibold`}>{fmtMoney(p.totalValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        )
      )}

      {tab === 'customers' && (
        loading && !customersReport ? <Loading /> : customersReport && (
        <div className="grid gap-4">
          <div className={`grid grid-cols-2 gap-3 ${(customersReport.totalSettlements > 0 ? 1 : 0) + (customersReport.totalCreditOwed > 0 ? 1 : 0) === 2 ? 'md:grid-cols-5' : (customersReport.totalSettlements > 0 || customersReport.totalCreditOwed > 0) ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
            <Stat title="عدد العملاء" value={fmtNum(customersReport.count)} icon={Users} tone="bg-blue-100 text-blue-700" />
            <Stat title="إجمالي الأرصدة المستحقة" value={fmtMoney(customersReport.totalOutstanding)} icon={AlertTriangle} tone="bg-red-100 text-red-700" />
            <Stat title="عملاء عليهم أرصدة" value={fmtNum(customersReport.withBalanceCount)} icon={Users} tone="bg-amber-100 text-amber-700" />
            {customersReport.totalCreditOwed > 0 && (
              // The opposite direction (the shop owes these customers). A customer is in exactly ONE of the two
              // buckets (remaining > 0 XOR creditOwed > 0), so the two totals never include the same amount.
              <Stat title="إجمالي المستحق للعملاء" value={fmtMoney(customersReport.totalCreditOwed)} icon={Wallet} tone="bg-emerald-100 text-emerald-700" />
            )}
            {customersReport.totalSettlements > 0 && (
              <Stat title="إجمالي الخصومات/التسويات" value={fmtMoney(customersReport.totalSettlements)} icon={Wallet} tone="bg-amber-100 text-amber-700" />
            )}
          </div>
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-3 font-bold">أعلى العملاء شراءً</h3>
            {customersReport.topCustomers.length === 0 ? <Empty text="لا يوجد عملاء" /> : (
              <table className="w-full">
                <thead><tr className="border-b"><th className={thCls}>العميل</th><th className={thCls}>إجمالي المشتريات</th><th className={thCls}>المدفوع</th><th className={thCls}>المتبقي</th></tr></thead>
                <tbody>{customersReport.topCustomers.map((c) => <tr key={c._id} className="border-b last:border-0"><td className={tdCls}>{c.name}</td><td className={tdCls}>{fmtMoney(c.total)}</td><td className={tdCls}>{fmtMoney(c.paid)}</td><td className={tdCls}>{c.remaining > 0 ? <span className="font-semibold text-destructive">{fmtMoney(c.remaining)}</span> : c.creditOwed > 0 ? <span className="font-semibold text-emerald-700">مستحق له: {fmtMoney(c.creditOwed)}</span> : '—'}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </div>
        )
      )}

      {tab === 'suppliers' && (
        loading && !suppliersReport ? <Loading /> : suppliersReport && (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat title="عدد الموردين" value={fmtNum(suppliersReport.count)} icon={Truck} tone="bg-blue-100 text-blue-700" />
            <Stat title="إجمالي المستحق للموردين" value={fmtMoney(suppliersReport.totalOutstanding)} icon={AlertTriangle} tone="bg-red-100 text-red-700" />
            <Stat title="موردون لهم أرصدة" value={fmtNum(suppliersReport.withBalanceCount)} icon={Truck} tone="bg-amber-100 text-amber-700" />
            {suppliersReport.totalCreditOwed > 0 && (
              <>
                <Stat title="إجمالي المستحق من الموردين" value={fmtMoney(suppliersReport.totalCreditOwed)} icon={Truck} tone="bg-emerald-100 text-emerald-700" />
                <Stat title="موردون عليهم مستحقات للمحل" value={fmtNum(suppliersReport.withCreditCount)} icon={Truck} tone="bg-emerald-100 text-emerald-700" />
                <Stat title="صافي أرصدة الموردين" value={fmtMoney(suppliersReport.netOutstanding)} icon={Wallet} tone="bg-slate-100 text-slate-700" />
              </>
            )}
          </div>
          {suppliersReport.totalCreditOwed > 0 && (
            <p className="-mt-2 text-xs text-muted-foreground">
              "المستحق للموردين" = ما على المحل لهم. "المستحق من الموردين" = ما عليهم للمحل (مثلاً مديونية منقولة إليهم أو مرتجع أكبر من المستحق). الصافي = الأول ناقص الثاني، وكل مورد محسوب في جهة واحدة فقط.
            </p>
          )}
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-3 font-bold">أعلى الموردين تعاملاً</h3>
            {suppliersReport.topSuppliers.length === 0 ? <Empty text="لا يوجد موردون" /> : (
              <table className="w-full">
                <thead><tr className="border-b"><th className={thCls}>المورد</th><th className={thCls}>إجمالي المشتريات</th><th className={thCls}>المدفوع</th><th className={thCls}>المتبقي</th></tr></thead>
                <tbody>{suppliersReport.topSuppliers.map((s) => <tr key={s._id} className="border-b last:border-0"><td className={tdCls}>{s.name}</td><td className={tdCls}>{fmtMoney(s.total)}</td><td className={tdCls}>{fmtMoney(s.paid)}</td><td className={tdCls}>{s.remaining > 0 ? <span className="font-semibold text-destructive">{fmtMoney(s.remaining)}</span> : s.creditOwed > 0 ? <span className="font-semibold text-emerald-700">مستحق منه: {fmtMoney(s.creditOwed)}</span> : '—'}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </div>
        )
      )}

      {printing && (
        <PrintPortal>
          <div dir="rtl" className="bg-white p-6 text-slate-900" style={{ fontFamily: 'inherit' }}>
            {/* Simple, spreadsheet-style header — plain text, no letterhead styling */}
            <div className="mb-4">
              <div className="flex items-baseline justify-between border-b border-slate-400 pb-2">
                <span className="text-base font-bold">{settings?.shopName || 'المحل'} — تقرير {tabLabel}</span>
                <span className="text-xs text-slate-600">{rangeLabel}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">تاريخ الطباعة: {fmtDateTime(new Date())}</div>
            </div>

            {/* Summary grid */}
            <table className="w-full border border-slate-400 text-sm">
              <thead>
                <tr className="bg-slate-200">
                  <th className="border border-slate-400 px-2 py-1.5 text-start font-bold">البيان</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-start font-bold">القيمة</th>
                </tr>
              </thead>
              <tbody>
                {printRows.map(([k, v], idx) => (
                  <tr key={k} className={idx % 2 === 1 ? 'bg-slate-50' : ''}>
                    <td className="border border-slate-400 px-2 py-1.5">{k}</td>
                    <td className="border border-slate-400 px-2 py-1.5 font-bold font-mono">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Breakdown table (products / top customers / top suppliers / supplier balances) */}
            {printDetails && (
              <div className="mt-4">
                <h3 className="mb-1.5 font-bold">{printDetails.title}</h3>
                <table className="w-full border border-slate-400 text-sm">
                  <thead>
                    <tr className="bg-slate-200">
                      <th className="border border-slate-400 px-2 py-1.5 text-center font-bold w-10">#</th>
                      {printDetails.headers.map((h) => (
                        <th key={h} className="border border-slate-400 px-2 py-1.5 text-start font-bold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {printDetails.rows.map((row, i) => (
                      <tr key={i} className={i % 2 === 1 ? 'bg-slate-50' : ''}>
                        <td className="border border-slate-400 px-2 py-1.5 text-center font-mono text-slate-500">{i + 1}</td>
                        {row.map((cell, j) => (
                          <td key={j} className={`border border-slate-400 px-2 py-1.5 ${j === 0 ? '' : 'font-mono'}`}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-6 text-center text-[10px] text-slate-400">تم إنشاء هذا التقرير آليًا من نظام إدارة المحل</p>
          </div>
        </PrintPortal>
      )}
    </div>
  );
}

export default ReportsPage;