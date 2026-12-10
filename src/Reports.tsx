import { useMemo, useState } from "react";
import { loadHardwareSettings, printBrowserZReport } from "./hardware";
import type {
  ChartAccount,
  Expense,
  JournalVoucher,
  OrderChannel,
  Role,
  StaffPermissions,
  ZReport,
} from "./api";

export type ReportProduct = {
  id: string;
  barcode: string;
  name: string;
  category: string;
  type: "variant" | "quantity" | "menu" | "ingredient";
  size?: string;
  color?: string;
  unit?: string;
  supplierItemcode?: string;
  quantity: number;
  lowAt: number;
  cost?: number;
  price: number;
  merchantId?: string;
};

export type ReportSale = {
  id: string;
  at: string;
  cashier: string;
  registerId?: string;
  branchName?: string;
  orderType?: OrderChannel;
  tableNo?: string;
  waiterName?: string;
  deliveryBoy?: string;
  deliveryStatus?: string;
  method: string;
  emirate?: string;
  subtotal: number;
  discount: number;
  total: number;
  profit?: number;
  vatAmount?: number;
  customerName?: string;
  customerAddress?: string;
  customerTrn?: string;
  customerPhone?: string;
  paymentStatus?: string;
  items: { productId: string; name: string; quantity: number; price: number }[];
};

export type ReportMerchant = {
  id: string;
  name: string;
  contact: string;
  phone: string;
  trn?: string;
  address?: string;
  paymentTerms?: string;
  balance: number;
  paid: number;
};

export type ReportHistory = {
  id: string;
  at: string;
  type: string;
  title: string;
  detail: string;
  actor?: string;
  amount?: number;
};

export type ReportExpense = {
  id: string;
  date: string;
  dueDate?: string;
  description: string;
  category: string;
  merchant: string;
  amount: number;
  vatAmount?: number;
  method: "Cash" | "Card" | "Bank transfer";
  classification: "operating" | "asset";
  expenseType?: "direct" | "indirect" | "rent_hold" | "asset";
  receiptNumber?: string;
  notes?: string;
  status: "approved" | "pending";
  createdBy: string;
  createdAt: string;
};

export type ReportState = {
  products: ReportProduct[];
  sales: ReportSale[];
  merchants: ReportMerchant[];
  history: ReportHistory[];
  expenses: ReportExpense[];
  zReports?: ZReport[];
  accounts?: ChartAccount[];
  journalVouchers?: JournalVoucher[];
};

type ReportId =
  | "pnl"
  | "pnl_compare"
  | "balance_sheet"
  | "trial_balance"
  | "cash_flow"
  | "dining_type_summary"
  | "sales_tax_report"
  | "category_wise_sale"
  | "sales_bill_register"
  | "sales_item_wise"
  | "payment_type_sales"
  | "date_wise_summary"
  | "bill_wise_summary"
  | "customer_wise_sales"
  | "waiter_wise_sales"
  | "sales_profit_report"
  | "delivery_sales_report"
  | "z_reports"
  | "purchase_summary"
  | "purchase_detail"
  | "supplier_payment"
  | "age_wise_supplier_payment"
  | "item_wise_purchase_ledger"
  | "supplier_outstanding"
  | "purchase_return_summary"
  | "purchase_return_detail"
  | "purchase_with_return_summary"
  | "stock_summary"
  | "vat_summary"
  | "customer_sales"
  | "supplier_balances"
  | "audit_log";

type VatRateConfig = {
  code: string;
  label: string;
  emirate?: string;
  rate: number;
  enabled: boolean;
};

const VAT_STORAGE_KEY = "mussie-shop-uae-vat-rates";
const FAV_STORAGE_KEY = "mussie-shop-favorite-reports";
const COLLAPSED_STORAGE_KEY = "mussie-shop-collapsed-report-sections";

const DEFAULT_VAT_RATES: VatRateConfig[] = [
  { code: "EX", label: "EX Exempt", rate: 0, enabled: false },
  { code: "IG", label: "IG Intra GCC", rate: 0, enabled: false },
  {
    code: "SR-AJM",
    label: "SR Standard Rated (AJM)",
    emirate: "Ajman",
    rate: 5,
    enabled: false,
  },
  {
    code: "SR-AUH",
    label: "SR Standard Rated (AUH)",
    emirate: "Abu Dhabi",
    rate: 5,
    enabled: true,
  },
  {
    code: "SR-DXB",
    label: "SR Standard Rated (DXB)",
    emirate: "Dubai",
    rate: 5,
    enabled: true,
  },
  {
    code: "SR-FUJ",
    label: "SR Standard Rated (FUJ)",
    emirate: "Fujairah",
    rate: 5,
    enabled: false,
  },
  {
    code: "SR-RAK",
    label: "SR Standard Rated (RAK)",
    emirate: "Ras Al Khaimah",
    rate: 5,
    enabled: false,
  },
  {
    code: "SR-SHJ",
    label: "SR Standard Rated (SHJ)",
    emirate: "Sharjah",
    rate: 5,
    enabled: true,
  },
  {
    code: "SR-UAQ",
    label: "SR Standard Rated (UAQ)",
    emirate: "Umm Al Quwain",
    rate: 5,
    enabled: false,
  },
  { code: "ZR", label: "ZR Zero Rated", rate: 0, enabled: true },
];

const DEFAULT_FAVORITES: ReportId[] = [
  "dining_type_summary",
  "sales_item_wise",
  "sales_profit_report",
  "purchase_summary",
  "supplier_outstanding",
];

type ReportMeta = {
  id: ReportId;
  title: string;
  section: string;
  keywords: string;
};

const ALL_REPORTS: ReportMeta[] = [
  // Sales Reports
  {
    id: "dining_type_summary",
    title: "Dining Type Wise Sales Summary Report",
    section: "Sales Report",
    keywords: "dining takeaway delivery online channel",
  },
  {
    id: "sales_tax_report",
    title: "Sales Tax Report",
    section: "Sales Report",
    keywords: "vat tax output uae",
  },
  {
    id: "category_wise_sale",
    title: "Category Wise Sale",
    section: "Sales Report",
    keywords: "category food drinks menu",
  },
  {
    id: "sales_bill_register",
    title: "Sales Bill Register",
    section: "Sales Report",
    keywords: "receipt bill register invoice",
  },
  {
    id: "sales_item_wise",
    title: "Sales Item Wise Report",
    section: "Sales Report",
    keywords: "item dish qty sold revenue",
  },
  {
    id: "payment_type_sales",
    title: "Payment Type Wise Sales Report",
    section: "Sales Report",
    keywords: "cash card credit split payment",
  },
  {
    id: "date_wise_summary",
    title: "Date Wise Sales Summary Report",
    section: "Sales Report",
    keywords: "daily date summary sales",
  },
  {
    id: "bill_wise_summary",
    title: "Bill Wise Sales Summary Report",
    section: "Sales Report",
    keywords: "bill wise summary receipt",
  },
  {
    id: "customer_wise_sales",
    title: "Customer Wise Sales Report",
    section: "Sales Report",
    keywords: "customer b2b trn phone",
  },
  {
    id: "waiter_wise_sales",
    title: "Waiter Wise Sales Report",
    section: "Sales Report",
    keywords: "waiter staff cashier",
  },
  {
    id: "sales_profit_report",
    title: "Sales Profit Report",
    section: "Sales Report",
    keywords: "profit margin cost revenue",
  },
  {
    id: "delivery_sales_report",
    title: "Delivery Sales Report",
    section: "Sales Report",
    keywords: "delivery rider driver status",
  },
  {
    id: "z_reports",
    title: "Z-Reports & Shift Closeouts",
    section: "Sales Report",
    keywords: "z report shift closeout cash variance",
  },

  // Purchase Reports
  {
    id: "purchase_summary",
    title: "Purchase Summary Report",
    section: "Purchase Report",
    keywords: "purchase summary receiving stock materials",
  },
  {
    id: "purchase_detail",
    title: "Purchase Detail Report",
    section: "Purchase Report",
    keywords: "purchase detail delivery invoice",
  },
  {
    id: "supplier_payment",
    title: "Supplier Payment Report",
    section: "Purchase Report",
    keywords: "supplier merchant paid amount",
  },
  {
    id: "age_wise_supplier_payment",
    title: "Age Wise Supplier Payment Report",
    section: "Purchase Report",
    keywords: "ageing supplier payment terms due",
  },
  {
    id: "item_wise_purchase_ledger",
    title: "Item Wise Purchase Ledger Report",
    section: "Purchase Report",
    keywords: "item purchase ledger barcode unit rate",
  },
  {
    id: "supplier_outstanding",
    title: "Supplier Outstanding Report",
    section: "Purchase Report",
    keywords: "supplier outstanding balance unpaid",
  },
  {
    id: "purchase_return_summary",
    title: "Purchase Return Summary Report",
    section: "Purchase Report",
    keywords: "purchase return summary",
  },
  {
    id: "purchase_return_detail",
    title: "Purchase Return Detailed Report",
    section: "Purchase Report",
    keywords: "purchase return detailed",
  },
  {
    id: "purchase_with_return_summary",
    title: "Purchase With Return Summary Report",
    section: "Purchase Report",
    keywords: "purchase net return summary",
  },

  // Business Overview & Statements
  {
    id: "pnl",
    title: "Profit and Loss",
    section: "Business overview",
    keywords: "income statement gross net profit",
  },
  {
    id: "pnl_compare",
    title: "Profit and Loss Comparison",
    section: "Business overview",
    keywords: "comparative prior period variance",
  },
  {
    id: "balance_sheet",
    title: "Balance Sheet",
    section: "Business overview",
    keywords: "assets liabilities capital",
  },
  {
    id: "cash_flow",
    title: "Statement of Cash Flows",
    section: "Business overview",
    keywords: "cash bank inflow outflow",
  },
  {
    id: "trial_balance",
    title: "Trial Balance",
    section: "For my accountant",
    keywords: "debit credit ledger",
  },
  {
    id: "vat_summary",
    title: "UAE VAT Summary & Detail by Emirate",
    section: "Sales tax",
    keywords: "dubai abu dhabi sharjah vat",
  },
  {
    id: "audit_log",
    title: "Audit Log",
    section: "Business overview",
    keywords: "history staff activity",
  },
];

function loadVatRates(): VatRateConfig[] {
  try {
    const saved = JSON.parse(localStorage.getItem(VAT_STORAGE_KEY) || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_VAT_RATES;
}

function loadFavorites(): ReportId[] {
  try {
    const saved = JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || "null");
    if (Array.isArray(saved)) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_FAVORITES;
}

const fmt = (n: number) =>
  `${n < 0 ? "-" : ""}${new Intl.NumberFormat("en-AE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n))}`;

const aed = (n: number) => `${n < 0 ? "-" : ""}AED ${fmt(Math.abs(n))}`;

const pct = (part: number, whole: number) =>
  whole > 0 ? `${((part / whole) * 100).toFixed(2)}%` : "0.00%";

const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

function shiftDate(dateStr: string, days: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return localDate(dt);
}

function formatDisplayDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(new Date(y, m - 1, d))
    .replace(/ /g, "-");
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
) {
  const esc = (v: string | number) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv =
    "\uFEFF" +
    [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join(
      "\r\n",
    );
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function Reports({
  data,
  role,
  permissions,
  notify,
}: {
  data: ReportState;
  role?: Role;
  permissions: StaffPermissions;
  onData?: (next: any) => void;
  notify: (msg: string) => void;
}) {
  const now = new Date();
  const [activeReport, setActiveReport] = useState<ReportId | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [favorites, setFavorites] = useState<ReportId[]>(() => loadFavorites());
  const [collapsedSections, setCollapsedSections] = useState<
    Record<string, boolean>
  >(() => {
    try {
      return JSON.parse(localStorage.getItem(COLLAPSED_STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  });

  const canViewFinancials = role === "owner" || permissions.viewFinancials;

  function toggleSection(sectionKey: string) {
    setCollapsedSections((prev) => {
      const next = { ...prev, [sectionKey]: !prev[sectionKey] };
      localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  const [periodPreset, setPeriodPreset] = useState<
    "this_month" | "last_month" | "this_year" | "today" | "custom"
  >("this_month");
  const [fromDate, setFromDate] = useState(
    localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
  );
  const [toDate, setToDate] = useState(localDate(now));
  const [accountingMethod, setAccountingMethod] = useState<"Accrual" | "Cash">(
    "Accrual",
  );

  const [vatRates, setVatRates] = useState<VatRateConfig[]>(() =>
    loadVatRates(),
  );
  const [showVatModal, setShowVatModal] = useState(false);

  const hw = loadHardwareSettings();
  const vatRate = hw.vatRate || 5;

  function applyPreset(
    preset: "this_month" | "last_month" | "this_year" | "today" | "custom",
  ) {
    setPeriodPreset(preset);
    const d = new Date();
    if (preset === "today") {
      const k = localDate(d);
      setFromDate(k);
      setToDate(k);
    } else if (preset === "this_month") {
      setFromDate(localDate(new Date(d.getFullYear(), d.getMonth(), 1)));
      setToDate(localDate(d));
    } else if (preset === "last_month") {
      setFromDate(localDate(new Date(d.getFullYear(), d.getMonth() - 1, 1)));
      setToDate(localDate(new Date(d.getFullYear(), d.getMonth(), 0)));
    } else if (preset === "this_year") {
      setFromDate(localDate(new Date(d.getFullYear(), 0, 1)));
      setToDate(localDate(d));
    }
  }

  function toggleFavorite(id: ReportId) {
    setFavorites((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  function toggleVatCode(code: string) {
    setVatRates((prev) => {
      const next = prev.map((v) =>
        v.code === code ? { ...v, enabled: !v.enabled } : v,
      );
      localStorage.setItem(VAT_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  const productMap = useMemo(() => {
    const map = new Map<string, ReportProduct>();
    data.products.forEach((p) => map.set(p.id, p));
    return map;
  }, [data.products]);

  const periodSales = useMemo(
    () =>
      data.sales.filter((s) => {
        if (accountingMethod === "Cash" && s.paymentStatus === "open") {
          return false;
        }
        const key = localDate(new Date(s.at));
        return key >= fromDate && key <= toDate;
      }),
    [data.sales, fromDate, toDate, accountingMethod],
  );

  const periodExpenses = useMemo(
    () =>
      data.expenses.filter(
        (e) =>
          e.status === "approved" && e.date >= fromDate && e.date <= toDate,
      ),
    [data.expenses, fromDate, toDate],
  );

  const financials = useMemo(() => {
    const grossSales = periodSales.reduce((s, x) => s + x.subtotal, 0);
    const totalCollected = periodSales.reduce((s, x) => s + x.total, 0);
    const discounts = Math.max(0, grossSales - totalCollected);
    const outputVat = periodSales.reduce((s, x) => {
      if (x.vatAmount && x.vatAmount > 0) return s + x.vatAmount;
      if (hw.showVat && vatRate > 0) {
        return s + (x.total - x.total / (1 + vatRate / 100));
      }
      return s;
    }, 0);
    const netSalesExVat = totalCollected - outputVat;

    const cogs = canViewFinancials
      ? periodSales.reduce((sum, sale) => {
          const itemCost = sale.items.reduce((c, item) => {
            const baseId = item.productId.split("::")[0];
            const p = productMap.get(item.productId) || productMap.get(baseId);
            return c + item.quantity * (p?.cost || 0);
          }, 0);
          return sum + itemCost;
        }, 0)
      : 0;

    const directExpensesList = periodExpenses.filter(
      (e) => e.expenseType === "direct",
    );
    const indirectExpensesList = periodExpenses.filter(
      (e) =>
        e.classification === "operating" &&
        e.expenseType !== "direct" &&
        e.expenseType !== "rent_hold",
    );
    const rentHoldList = periodExpenses.filter(
      (e) => e.expenseType === "rent_hold",
    );
    const fixedAssetsList = periodExpenses.filter(
      (e) => e.classification === "asset" || e.expenseType === "asset",
    );

    const directExpenses = directExpensesList.reduce((s, e) => s + e.amount, 0);
    const indirectExpenses = indirectExpensesList.reduce(
      (s, e) => s + e.amount,
      0,
    );
    const rentHoldAdditions = rentHoldList.reduce((s, e) => s + e.amount, 0);
    const fixedAssetAdditions = fixedAssetsList.reduce(
      (s, e) => s + e.amount,
      0,
    );
    const inputVatExpenses = periodExpenses.reduce(
      (s, e) => s + (e.vatAmount || 0),
      0,
    );

    const grossProfit = netSalesExVat - cogs - directExpenses;
    const netProfit = grossProfit - indirectExpenses;

    const indirectByCategory: Record<string, number> = {};
    indirectExpensesList.forEach((e) => {
      indirectByCategory[e.category] =
        (indirectByCategory[e.category] || 0) + e.amount;
    });

    return {
      grossSales,
      totalCollected,
      discounts,
      outputVat,
      netSalesExVat,
      cogs,
      directExpenses,
      indirectExpenses,
      rentHoldAdditions,
      fixedAssetAdditions,
      inputVatExpenses,
      grossProfit,
      netProfit,
      indirectByCategory: Object.entries(indirectByCategory).sort(
        (a, b) => b[1] - a[1],
      ),
    };
  }, [
    periodSales,
    periodExpenses,
    canViewFinancials,
    productMap,
    hw.showVat,
    vatRate,
  ]);

  const { prevFrom, prevTo } = useMemo(() => {
    const start = new Date(`${fromDate}T00:00:00`);
    const end = new Date(`${toDate}T00:00:00`);
    const spanDays = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1,
    );
    return {
      prevTo: shiftDate(fromDate, -1),
      prevFrom: shiftDate(fromDate, -spanDays),
    };
  }, [fromDate, toDate]);

  const prevFinancials = useMemo(() => {
    const pSales = data.sales.filter((s) => {
      const k = localDate(new Date(s.at));
      return k >= prevFrom && k <= prevTo;
    });
    const pExp = data.expenses.filter(
      (e) => e.status === "approved" && e.date >= prevFrom && e.date <= prevTo,
    );
    const total = pSales.reduce((s, x) => s + x.total, 0);
    const vat = pSales.reduce(
      (s, x) =>
        s +
        (x.vatAmount ||
          (hw.showVat && vatRate > 0
            ? x.total - x.total / (1 + vatRate / 100)
            : 0)),
      0,
    );
    const net = total - vat;
    const cogs = pSales.reduce(
      (s, sale) =>
        s +
        sale.items.reduce((c, i) => {
          const baseId = i.productId.split("::")[0];
          const p = productMap.get(i.productId) || productMap.get(baseId);
          return c + i.quantity * (p?.cost || 0);
        }, 0),
      0,
    );
    const direct = pExp
      .filter((e) => e.expenseType === "direct")
      .reduce((s, e) => s + e.amount, 0);
    const indirect = pExp
      .filter(
        (e) =>
          e.classification === "operating" &&
          e.expenseType !== "direct" &&
          e.expenseType !== "rent_hold",
      )
      .reduce((s, e) => s + e.amount, 0);
    const gp = net - cogs - direct;
    return {
      netSalesExVat: net,
      cogs,
      directExpenses: direct,
      grossProfit: gp,
      indirectExpenses: indirect,
      netProfit: gp - indirect,
    };
  }, [
    data.sales,
    data.expenses,
    prevFrom,
    prevTo,
    productMap,
    hw.showVat,
    vatRate,
  ]);

  const ledgerSummary = useMemo(() => {
    const accounts = data.accounts || [];
    const vouchersUpTo = (data.journalVouchers || []).filter(
      (v) => v.voucherDate <= toDate,
    );
    const salesUpTo = data.sales.filter(
      (s) => localDate(new Date(s.at)) <= toDate,
    );
    const expensesUpTo = data.expenses.filter(
      (e) => e.status === "approved" && e.date <= toDate,
    );

    const openMap: Record<string, number> = {};
    accounts.forEach((a) => {
      openMap[a.id] = Number(a.openingBalance || 0);
    });

    const vDebit: Record<string, number> = {};
    const vCredit: Record<string, number> = {};
    vouchersUpTo.forEach((v) => {
      vDebit[v.debitAccountId] = (vDebit[v.debitAccountId] || 0) + v.amount;
      vCredit[v.creditAccountId] = (vCredit[v.creditAccountId] || 0) + v.amount;
    });

    const cashSales = salesUpTo
      .filter((s) => s.method === "Cash" && s.paymentStatus !== "open")
      .reduce((s, x) => s + x.total, 0);
    const cardSales = salesUpTo
      .filter((s) => s.method !== "Cash" && s.paymentStatus !== "open")
      .reduce((s, x) => s + x.total, 0);
    const openReceivables = salesUpTo
      .filter((s) => s.paymentStatus === "open")
      .reduce((s, x) => s + x.total, 0);

    const cashExpenses = expensesUpTo
      .filter((e) => e.method === "Cash")
      .reduce((s, e) => s + e.amount, 0);
    const bankExpenses = expensesUpTo
      .filter((e) => e.method !== "Cash")
      .reduce((s, e) => s + e.amount, 0);

    const rentHoldPaid = expensesUpTo
      .filter((e) => e.expenseType === "rent_hold")
      .reduce((s, e) => s + e.amount, 0);
    const rentReleased = vouchersUpTo
      .filter((v) => v.voucherType === "Rent Release")
      .reduce((s, v) => s + v.amount, 0);

    const fixedAssets =
      (openMap["acc-fixed"] || 0) +
      expensesUpTo
        .filter(
          (e) => e.classification === "asset" || e.expenseType === "asset",
        )
        .reduce((s, e) => s + e.amount, 0) +
      (vDebit["acc-fixed"] || 0) -
      (vCredit["acc-fixed"] || 0);

    const closingStock = data.products.reduce(
      (s, p) => s + (p.cost || 0) * p.quantity,
      0,
    );

    const cashBalance =
      (openMap["acc-cash"] || 0) +
      cashSales -
      cashExpenses +
      (vDebit["acc-cash"] || 0) -
      (vCredit["acc-cash"] || 0);

    const bankBalance =
      (openMap["acc-bank"] || 0) +
      cardSales -
      bankExpenses +
      (vDebit["acc-bank"] || 0) -
      (vCredit["acc-bank"] || 0);

    const rentHoldBalance =
      (openMap["acc-rent-hold"] || 0) + rentHoldPaid - rentReleased;

    const inputVatBalance =
      (openMap["acc-vat-in"] || 0) +
      expensesUpTo.reduce((s, e) => s + (e.vatAmount || 0), 0) +
      (vDebit["acc-vat-in"] || 0) -
      (vCredit["acc-vat-in"] || 0);

    const outputVatBalance =
      (openMap["acc-vat-out"] || 0) +
      salesUpTo.reduce(
        (s, x) =>
          s +
          (x.vatAmount ||
            (hw.showVat && vatRate > 0
              ? x.total - x.total / (1 + vatRate / 100)
              : 0)),
        0,
      ) +
      (vCredit["acc-vat-out"] || 0) -
      (vDebit["acc-vat-out"] || 0);

    const supplierPayables =
      (openMap["acc-ap"] || 0) +
      data.merchants.reduce((s, m) => s + m.balance, 0);

    const initialCapital =
      (openMap["acc-capital"] || 0) +
      (vCredit["acc-capital"] || 0) -
      (vDebit["acc-capital"] || 0);

    const ownerDrawings =
      (openMap["acc-drawings"] || 0) +
      (vDebit["acc-drawings"] || 0) -
      (vCredit["acc-drawings"] || 0);

    const totalAssets =
      cashBalance +
      bankBalance +
      openReceivables +
      closingStock +
      rentHoldBalance +
      fixedAssets +
      inputVatBalance;

    const totalLiabilities = supplierPayables + outputVatBalance;

    const netSurplus =
      totalAssets - totalLiabilities - (initialCapital - ownerDrawings);

    return {
      cashBalance,
      bankBalance,
      openReceivables,
      closingStock,
      rentHoldBalance,
      fixedAssets,
      inputVatBalance,
      outputVatBalance,
      supplierPayables,
      initialCapital,
      ownerDrawings,
      netSurplus,
      totalAssets,
      totalLiabilitiesAndCapital:
        totalLiabilities + initialCapital - ownerDrawings + netSurplus,
    };
  }, [
    data.accounts,
    data.journalVouchers,
    data.sales,
    data.expenses,
    data.products,
    data.merchants,
    toDate,
    hw.showVat,
    vatRate,
  ]);

  const groupSales = (keyFn: (s: ReportSale) => string) => {
    const map = new Map<
      string,
      {
        label: string;
        bills: number;
        subtotal: number;
        vat: number;
        total: number;
      }
    >();
    for (const s of periodSales) {
      const k = keyFn(s);
      const cur = map.get(k) || {
        label: k,
        bills: 0,
        subtotal: 0,
        vat: 0,
        total: 0,
      };
      map.set(k, {
        label: k,
        bills: cur.bills + 1,
        subtotal: cur.subtotal + s.subtotal,
        vat: cur.vat + (s.vatAmount || 0),
        total: cur.total + s.total,
      });
    }
    return Array.from(map.values());
  };

  const diningTypeRows = useMemo(
    () => groupSales((s) => s.orderType || "Dining"),
    [periodSales],
  );
  const paymentTypeRows = useMemo(
    () => groupSales((s) => s.method || "Cash"),
    [periodSales],
  );
  const dateWiseRows = useMemo(
    () =>
      groupSales((s) => localDate(new Date(s.at))).sort((a, b) =>
        b.label.localeCompare(a.label),
      ),
    [periodSales],
  );
  const customerWiseRows = useMemo(
    () =>
      groupSales((s) => s.customerName || s.customerPhone || "Walk-in").sort(
        (a, b) => b.total - a.total,
      ),
    [periodSales],
  );
  const waiterWiseRows = useMemo(
    () =>
      groupSales((s) => s.waiterName || s.cashier || "Unassigned").sort(
        (a, b) => b.total - a.total,
      ),
    [periodSales],
  );
  const deliverySalesRows = useMemo(
    () => periodSales.filter((s) => s.orderType === "Delivery"),
    [periodSales],
  );

  const itemOrCategoryRows = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        category: string;
        qty: number;
        revenue: number;
        cost: number;
      }
    >();
    for (const s of periodSales) {
      for (const it of s.items || []) {
        const baseId = it.productId.split("::")[0];
        const prod = data.products.find(
          (p) => p.id === it.productId || p.id === baseId,
        );
        const cat = prod?.category || "Menu";
        const key = activeReport === "category_wise_sale" ? cat : it.name;
        const cur = map.get(key) || {
          name: key,
          category: cat,
          qty: 0,
          revenue: 0,
          cost: 0,
        };
        map.set(key, {
          name: cur.name,
          category: cat,
          qty: cur.qty + it.quantity,
          revenue: cur.revenue + it.quantity * it.price,
          cost: cur.cost + it.quantity * (prod?.cost || 0),
        });
      }
    }
    return Array.from(map.values());
  }, [periodSales, data.products, activeReport]);

  const receivingEvents = useMemo(
    () =>
      data.history.filter((h) => {
        if (h.type !== "Receiving") return false;
        const k = localDate(new Date(h.at));
        return k >= fromDate && k <= toDate;
      }),
    [data.history, fromDate, toDate],
  );

  const purchaseReturnEvents = useMemo(
    () =>
      data.history.filter((h) => {
        const txt = `${h.type} ${h.title} ${h.detail}`.toLowerCase();
        if (!txt.includes("purchase return") && !txt.includes("return")) {
          return false;
        }
        const k = localDate(new Date(h.at));
        return k >= fromDate && k <= toDate;
      }),
    [data.history, fromDate, toDate],
  );

  const itemPurchaseLedgerRows = useMemo(() => {
    return data.products.map((p) => {
      const rate = p.cost || 0;
      return {
        barcode: p.barcode,
        name: p.name,
        category: p.category,
        qty: p.quantity,
        unit: p.unit || "pcs",
        rate,
        amt: p.quantity * rate,
      };
    });
  }, [data.products]);

  const vatByEmirate = useMemo(() => {
    const activeEmirateRates = vatRates.filter((v) => v.enabled && v.emirate);
    const emirateNames = Array.from(
      new Set([
        ...activeEmirateRates.map((v) => v.emirate as string),
        ...periodSales.map((s) => s.emirate || "Dubai"),
      ]),
    );

    return emirateNames.map((em) => {
      const emSales = periodSales.filter((s) => (s.emirate || "Dubai") === em);
      const gross = emSales.reduce((s, x) => s + x.total, 0);
      const vat = emSales.reduce(
        (s, x) =>
          s +
          (x.vatAmount ||
            (hw.showVat && vatRate > 0
              ? x.total - x.total / (1 + vatRate / 100)
              : 0)),
        0,
      );
      return {
        emirate: em,
        receipts: emSales.length,
        taxableExVat: gross - vat,
        vatAmount: vat,
        totalInclVat: gross,
      };
    });
  }, [vatRates, periodSales, hw.showVat, vatRate]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ALL_REPORTS;
    return ALL_REPORTS.filter((r) =>
      `${r.title} ${r.section} ${r.keywords}`.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  if (!activeReport) {
    const favoriteReports = ALL_REPORTS.filter((r) => favorites.includes(r.id));
    const sections = Array.from(new Set(ALL_REPORTS.map((r) => r.section)));

    return (
      <div className="mx-auto max-w-[1150px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-md">
            <input
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search report…"
              className="w-full rounded-lg border border-[#cbd5e1] bg-white px-3.5 py-2.5 text-sm text-[#0f172a] shadow-xs focus:border-[#16a34a] focus:outline-none"
            />
            {searchOpen && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-[#cbd5e1] bg-white shadow-xl">
                {searchMatches.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onMouseDown={() => {
                      setActiveReport(r.id);
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between border-b border-[#f1f5f9] px-4 py-2.5 text-left text-sm hover:bg-[#f0fdf4]"
                  >
                    <span className="font-medium text-[#0f172a]">
                      {r.title}
                    </span>
                    <span className="text-[11px] text-[#64748b]">
                      {r.section}
                    </span>
                  </button>
                ))}
                {!searchMatches.length && (
                  <div className="p-4 text-xs text-[#64748b]">
                    No matching report
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowVatModal(true)}
            className="secondary-button"
          >
            Manage UAE VAT Rates
          </button>
        </div>

        <div className="mb-5 rounded-xl border border-[#e2e8f0] bg-white">
          <button
            type="button"
            onClick={() => toggleSection("Favourites")}
            className="flex w-full items-center justify-between border-b border-[#e2e8f0] px-5 py-3.5 text-left text-sm font-bold text-[#0f172a] hover:bg-[#f8fafc]"
          >
            <span>
              {collapsedSections["Favourites"] ? "▸" : "▾"} Favourites
            </span>
            <span className="text-xs font-normal text-[#64748b]">
              {favoriteReports.length}
            </span>
          </button>
          {!collapsedSections["Favourites"] && (
            <div className="divide-y divide-[#f1f5f9]">
              {favoriteReports.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between px-5 py-3 hover:bg-[#f8fafc]"
                >
                  <button
                    type="button"
                    onClick={() => setActiveReport(r.id)}
                    className="flex-1 text-left text-sm font-medium text-[#0f172a] hover:text-[#15803d]"
                  >
                    {r.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(r.id)}
                    className="px-2 text-base text-[#15803d]"
                    title="Unpin"
                  >
                    ★
                  </button>
                </div>
              ))}
              {!favoriteReports.length && (
                <div className="px-5 py-4 text-xs text-[#94a3b8]">
                  No pinned reports.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {sections.map((section) => {
            const items = ALL_REPORTS.filter((r) => r.section === section);
            const isCollapsed = Boolean(collapsedSections[section]);
            return (
              <div
                key={section}
                className="rounded-xl border border-[#e2e8f0] bg-white"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(section)}
                  className="flex w-full items-center justify-between border-b border-[#e2e8f0] px-5 py-3.5 text-left text-sm font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                >
                  <span>
                    {isCollapsed ? "▸" : "▾"} {section}
                  </span>
                  <span className="text-xs font-normal text-[#64748b]">
                    {items.length}
                  </span>
                </button>
                {!isCollapsed && (
                  <div className="grid divide-y divide-[#f1f5f9] md:grid-cols-2 md:divide-y-0">
                    {items.map((r) => {
                      const isFav = favorites.includes(r.id);
                      return (
                        <div
                          key={r.id}
                          className="flex items-center justify-between border-b border-[#f1f5f9] px-5 py-3 hover:bg-[#f8fafc]"
                        >
                          <button
                            type="button"
                            onClick={() => setActiveReport(r.id)}
                            className="flex-1 text-left text-sm text-[#1e293b] hover:text-[#15803d]"
                          >
                            {r.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleFavorite(r.id)}
                            className={`px-2 text-base ${isFav ? "text-[#15803d]" : "text-[#94a3b8] hover:text-[#15803d]"}`}
                            title={isFav ? "Unpin" : "Pin"}
                          >
                            {isFav ? "★" : "☆"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {showVatModal && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#0f172a]">
                  UAE VAT Rates
                </h3>
                <button
                  type="button"
                  onClick={() => setShowVatModal(false)}
                  className="text-lg text-[#64748b] hover:text-[#0f172a]"
                >
                  ×
                </button>
              </div>

              <div className="max-h-[380px] divide-y divide-[#f1f5f9] overflow-y-auto border-y border-[#e2e8f0]">
                {vatRates.map((vr) => (
                  <label
                    key={vr.code}
                    className="flex cursor-pointer items-center justify-between py-2.5 text-sm"
                  >
                    <span className="text-[#1e293b]">{vr.label}</span>
                    <input
                      type="checkbox"
                      checked={vr.enabled}
                      onChange={() => toggleVatCode(vr.code)}
                      className="h-4 w-4 accent-[#15803d]"
                    />
                  </label>
                ))}
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowVatModal(false);
                    notify("VAT rates updated");
                  }}
                  className="primary-button"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const currentMeta = ALL_REPORTS.find((r) => r.id === activeReport);

  return (
    <div className="mx-auto max-w-[1250px]">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <button
            type="button"
            onClick={() => setActiveReport(null)}
            className="secondary-button"
          >
            ← Reports
          </button>

          <label className="field-label w-36">
            Period
            <select
              value={periodPreset}
              onChange={(e) => applyPreset(e.target.value as any)}
            >
              <option value="today">Today</option>
              <option value="this_month">This month</option>
              <option value="last_month">Last month</option>
              <option value="this_year">This year</option>
              <option value="custom">Custom</option>
            </select>
          </label>

          <label className="field-label w-36">
            From
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPeriodPreset("custom");
                if (e.target.value) setFromDate(e.target.value);
              }}
            />
          </label>

          <label className="field-label w-36">
            To
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPeriodPreset("custom");
                if (e.target.value) setToDate(e.target.value);
              }}
            />
          </label>

          <div className="flex rounded-lg border border-[#cbd5e1] p-0.5 text-xs">
            {(["Cash", "Accrual"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setAccountingMethod(m)}
                className={`rounded-md px-3 py-1.5 font-semibold ${
                  accountingMethod === m
                    ? "bg-[#1e293b] text-white"
                    : "text-[#64748b]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="secondary-button"
          >
            Print / PDF
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#cbd5e1] bg-white p-5 shadow-xs sm:p-6 md:p-8">
        <div className="mb-6 border-b border-[#e2e8f0] pb-4 text-center">
          <div className="text-lg font-bold uppercase tracking-wide text-[#0f172a]">
            {currentMeta?.title}
          </div>
          {hw.trn && (
            <div className="text-xs text-[#475569]">TRN: {hw.trn}</div>
          )}
          <div className="mt-0.5 text-xs text-[#64748b]">
            {formatDisplayDate(fromDate)} – {formatDisplayDate(toDate)} ·{" "}
            {accountingMethod}
          </div>
        </div>

        {(activeReport === "dining_type_summary" ||
          activeReport === "payment_type_sales" ||
          activeReport === "date_wise_summary" ||
          activeReport === "customer_wise_sales" ||
          activeReport === "waiter_wise_sales") &&
          (() => {
            const rows =
              activeReport === "dining_type_summary"
                ? diningTypeRows
                : activeReport === "payment_type_sales"
                  ? paymentTypeRows
                  : activeReport === "date_wise_summary"
                    ? dateWiseRows
                    : activeReport === "customer_wise_sales"
                      ? customerWiseRows
                      : waiterWiseRows;
            return (
              <div className="table-wrap">
                <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
                  <thead>
                    <tr className="bg-[#f1f5f9] uppercase">
                      <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                        {activeReport === "dining_type_summary"
                          ? "Dining Type"
                          : activeReport === "payment_type_sales"
                            ? "Payment Type"
                            : activeReport === "date_wise_summary"
                              ? "Date"
                              : activeReport === "customer_wise_sales"
                                ? "Customer"
                                : "Waiter"}
                      </th>
                      <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                        Bills
                      </th>
                      <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                        VAT (AED)
                      </th>
                      <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                        Total (AED)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.label}>
                        <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                          {r.label}
                        </td>
                        <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                          {r.bills}
                        </td>
                        <td className="border border-[#e2e8f0] px-3 py-2 text-right font-mono">
                          {fmt(r.vat)}
                        </td>
                        <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                          {aed(r.total)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[#f0fdf4] font-bold">
                      <td className="border border-[#cbd5e1] px-3 py-2.5">
                        TOTAL
                      </td>
                      <td className="border border-[#cbd5e1] px-3 py-2.5 text-right">
                        {rows.reduce((s, r) => s + r.bills, 0)}
                      </td>
                      <td className="border border-[#cbd5e1] px-3 py-2.5 text-right font-mono">
                        {fmt(rows.reduce((s, r) => s + r.vat, 0))}
                      </td>
                      <td className="border border-[#cbd5e1] px-3 py-2.5 text-right">
                        {aed(rows.reduce((s, r) => s + r.total, 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()}

        {activeReport === "delivery_sales_report" && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9] uppercase">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Receipt
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Customer
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Rider
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Status
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Total (AED)
                  </th>
                </tr>
              </thead>
              <tbody>
                {deliverySalesRows.map((s) => (
                  <tr key={s.id}>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-mono font-semibold">
                      {s.id}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {s.customerName || s.customerPhone || "Walk-in"}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {s.deliveryBoy || "—"}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {s.deliveryStatus || "Pending"}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                      {aed(s.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(activeReport === "category_wise_sale" ||
          activeReport === "sales_item_wise") && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9] uppercase">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    {activeReport === "category_wise_sale"
                      ? "Category"
                      : "Item"}
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Qty Sold
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Sales (AED)
                  </th>
                </tr>
              </thead>
              <tbody>
                {itemOrCategoryRows.map((r) => (
                  <tr key={r.name}>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                      {r.name}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                      {r.qty}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                      {aed(r.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(activeReport === "sales_bill_register" ||
          activeReport === "bill_wise_summary" ||
          activeReport === "sales_tax_report" ||
          activeReport === "sales_profit_report") && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9] uppercase">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Bill #
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Type
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Cashier
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Payment
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    VAT
                  </th>
                  {canViewFinancials && (
                    <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                      Profit
                    </th>
                  )}
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Total (AED)
                  </th>
                </tr>
              </thead>
              <tbody>
                {periodSales.map((s) => (
                  <tr key={s.id}>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-mono font-semibold">
                      {s.id}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {s.orderType || "Dining"}
                      {s.tableNo ? ` (${s.tableNo})` : ""}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {s.cashier}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {s.method}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-mono">
                      {fmt(s.vatAmount || 0)}
                    </td>
                    {canViewFinancials && (
                      <td className="border border-[#e2e8f0] px-3 py-2 text-right font-mono">
                        {fmt(s.profit || 0)}
                      </td>
                    )}
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                      {aed(s.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(activeReport === "purchase_summary" ||
          activeReport === "purchase_detail" ||
          activeReport === "purchase_return_summary" ||
          activeReport === "purchase_return_detail" ||
          activeReport === "purchase_with_return_summary") &&
          (() => {
            const isReturn =
              activeReport === "purchase_return_summary" ||
              activeReport === "purchase_return_detail";
            const list = isReturn ? purchaseReturnEvents : receivingEvents;
            return (
              <div className="table-wrap">
                <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
                  <thead>
                    <tr className="bg-[#f1f5f9] uppercase">
                      <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                        Entry
                      </th>
                      <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                        Details
                      </th>
                      <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                        Staff
                      </th>
                      <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                        Amount (AED)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((h) => (
                      <tr key={h.id}>
                        <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                          {h.title}
                        </td>
                        <td className="border border-[#e2e8f0] px-3 py-2">
                          {h.detail}
                        </td>
                        <td className="border border-[#e2e8f0] px-3 py-2">
                          {h.actor || "—"}
                        </td>
                        <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                          {aed(h.amount || 0)}
                        </td>
                      </tr>
                    ))}
                    {activeReport === "purchase_with_return_summary" &&
                      purchaseReturnEvents.map((h) => (
                        <tr key={`ret-${h.id}`}>
                          <td className="border border-[#e2e8f0] px-3 py-2 font-semibold text-[#dc2626]">
                            Return: {h.title}
                          </td>
                          <td className="border border-[#e2e8f0] px-3 py-2">
                            {h.detail}
                          </td>
                          <td className="border border-[#e2e8f0] px-3 py-2">
                            {h.actor || "—"}
                          </td>
                          <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold text-[#dc2626]">
                            -{aed(Math.abs(h.amount || 0))}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            );
          })()}

        {activeReport === "item_wise_purchase_ledger" && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9] uppercase">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Barcode
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Item
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Qty
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Rate
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Amount (AED)
                  </th>
                </tr>
              </thead>
              <tbody>
                {itemPurchaseLedgerRows.map((r) => (
                  <tr key={r.barcode + r.name}>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-mono">
                      {r.barcode}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                      {r.name}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                      {r.qty}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-mono">
                      {fmt(r.rate)}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                      {aed(r.amt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(activeReport === "supplier_payment" ||
          activeReport === "age_wise_supplier_payment" ||
          activeReport === "supplier_outstanding" ||
          activeReport === "supplier_balances") && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9] uppercase">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Supplier
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Phone
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Terms
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Paid
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Outstanding
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.merchants.map((m) => (
                  <tr key={m.id}>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                      {m.name}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {m.phone}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2">
                      {m.paymentTerms || "Due on receipt"}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-mono">
                      {aed(m.paid)}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-bold text-[#dc2626]">
                      {aed(m.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === "z_reports" && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Z-Number
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Scope
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Date
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Receipts
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Total Sales
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Counted Cash
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Variance
                  </th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(data.zReports || [])
                  .filter(
                    (z) => z.reportDate >= fromDate && z.reportDate <= toDate,
                  )
                  .map((z) => (
                    <tr key={z.id}>
                      <td className="border border-[#e2e8f0] px-3 py-2 font-mono font-bold">
                        {z.zNumber}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2">
                        {z.reportScope === "shift"
                          ? `Shift · ${z.cashierName || z.closedBy}`
                          : "Day Close"}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2">
                        {z.reportDate}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                        {z.receiptCount}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                        {aed(z.totalSales)}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                        {aed(z.countedCash)}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                        {aed(z.cashVariance)}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => printBrowserZReport(z)}
                          className="rounded border border-[#cbd5e1] px-2 py-0.5 text-[11px] font-semibold"
                        >
                          Print
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === "vat_summary" && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9] uppercase">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Emirate
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Receipts
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Ex-VAT
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    VAT 5%
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {vatByEmirate.map((r) => (
                  <tr key={r.emirate}>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                      {r.emirate}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                      {r.receipts}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                      {fmt(r.taxableExVat)}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                      {fmt(r.vatAmount)}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                      {fmt(r.totalInclVat)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === "pnl" && (
          <div className="mx-auto max-w-3xl">
            <table className="w-full border-collapse text-sm">
              <tbody className="divide-y divide-[#f1f5f9]">
                <tr>
                  <td className="py-2">Gross Sales</td>
                  <td className="py-2 text-right">
                    {fmt(financials.grossSales)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2">Less: Sales Discounts</td>
                  <td className="py-2 text-right text-[#dc2626]">
                    -{fmt(financials.discounts)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-bold">Total Income (Net Ex-VAT)</td>
                  <td className="py-2 text-right font-bold">
                    {aed(financials.netSalesExVat)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2">Cost of Goods Sold</td>
                  <td className="py-2 text-right">
                    {canViewFinancials ? fmt(financials.cogs) : "—"}
                  </td>
                </tr>
                <tr className="bg-[#f0fdf4] font-bold text-[#166534]">
                  <td className="py-2.5">
                    Gross Profit (
                    {pct(financials.grossProfit, financials.netSalesExVat)})
                  </td>
                  <td className="py-2.5 text-right">
                    {aed(financials.grossProfit)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2">Indirect Expenses</td>
                  <td className="py-2 text-right">
                    {fmt(financials.indirectExpenses)}
                  </td>
                </tr>
                <tr className="border-y-2 border-[#0f172a] font-bold">
                  <td className="py-3">Net Profit / (Loss)</td>
                  <td className="py-3 text-right">
                    {aed(financials.netProfit)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {activeReport === "pnl_compare" && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Metric
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Current ({fromDate} → {toDate})
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Prior ({prevFrom} → {prevTo})
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Change
                  </th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    label: "Net Sales",
                    cur: financials.netSalesExVat,
                    prev: prevFinancials.netSalesExVat,
                  },
                  {
                    label: "Gross Profit",
                    cur: financials.grossProfit,
                    prev: prevFinancials.grossProfit,
                  },
                  {
                    label: "Net Profit",
                    cur: financials.netProfit,
                    prev: prevFinancials.netProfit,
                  },
                ].map((r) => (
                  <tr key={r.label}>
                    <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                      {r.label}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                      {aed(r.cur)}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                      {aed(r.prev)}
                    </td>
                    <td className="border border-[#e2e8f0] px-3 py-2 text-right font-semibold">
                      {aed(r.cur - r.prev)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === "balance_sheet" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="border border-[#cbd5e1] p-4 text-sm">
              <div className="mb-2 font-bold uppercase">
                Capital & Liabilities
              </div>
              <div className="flex justify-between py-1">
                <span>Supplier Payables</span>
                <span>{fmt(ledgerSummary.supplierPayables)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Output VAT Payable</span>
                <span>{fmt(ledgerSummary.outputVatBalance)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t pt-2 font-bold">
                <span>Total Capital & Liabilities</span>
                <span>{aed(ledgerSummary.totalLiabilitiesAndCapital)}</span>
              </div>
            </div>
            <div className="border border-[#cbd5e1] p-4 text-sm">
              <div className="mb-2 font-bold uppercase">Assets</div>
              <div className="flex justify-between py-1">
                <span>Cash in Hand</span>
                <span>{fmt(ledgerSummary.cashBalance)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Bank Account</span>
                <span>{fmt(ledgerSummary.bankBalance)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Stock-in-Hand</span>
                <span>{fmt(ledgerSummary.closingStock)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t pt-2 font-bold">
                <span>Total Assets</span>
                <span>{aed(ledgerSummary.totalAssets)}</span>
              </div>
            </div>
          </div>
        )}

        {activeReport === "trial_balance" && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Account
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Debit (AED)
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Credit (AED)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#e2e8f0] px-3 py-2">
                    Cash in Hand
                  </td>
                  <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                    {fmt(Math.max(0, ledgerSummary.cashBalance))}
                  </td>
                  <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                    {fmt(Math.max(0, -ledgerSummary.cashBalance))}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#e2e8f0] px-3 py-2">
                    Bank Account
                  </td>
                  <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                    {fmt(Math.max(0, ledgerSummary.bankBalance))}
                  </td>
                  <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                    {fmt(Math.max(0, -ledgerSummary.bankBalance))}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#e2e8f0] px-3 py-2">
                    Stock-in-Hand
                  </td>
                  <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                    {fmt(ledgerSummary.closingStock)}
                  </td>
                  <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                    0.00
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {activeReport === "cash_flow" && (
          <div className="mx-auto max-w-2xl text-sm">
            <div className="flex justify-between border-b py-2">
              <span>Sales Collected</span>
              <span>{fmt(financials.totalCollected)}</span>
            </div>
            <div className="flex justify-between border-b py-2">
              <span>Operating Expenses Paid</span>
              <span>-{fmt(financials.indirectExpenses)}</span>
            </div>
            <div className="flex justify-between py-2.5 font-bold">
              <span>Closing Cash & Bank</span>
              <span>
                {aed(ledgerSummary.cashBalance + ledgerSummary.bankBalance)}
              </span>
            </div>
          </div>
        )}

        {activeReport === "audit_log" && (
          <div className="table-wrap">
            <table className="w-full border-collapse border border-[#cbd5e1] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Timestamp
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Type
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    Detail
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-left">
                    User
                  </th>
                  <th className="border border-[#cbd5e1] px-3 py-2 text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.history
                  .filter((h) => {
                    const k = localDate(new Date(h.at));
                    return k >= fromDate && k <= toDate;
                  })
                  .map((h) => (
                    <tr key={h.id}>
                      <td className="border border-[#e2e8f0] px-3 py-2">
                        {new Date(h.at).toLocaleString("en-GB")}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2 font-semibold">
                        {h.type}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2">
                        {h.title} — {h.detail}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2">
                        {h.actor || "System"}
                      </td>
                      <td className="border border-[#e2e8f0] px-3 py-2 text-right">
                        {h.amount != null ? aed(h.amount) : "—"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
