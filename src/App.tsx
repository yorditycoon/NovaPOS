import {
  createContext,
  FormEvent,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Reports from "./Reports";
import {
  defaultPermissionsForRole,
  normalizePermissions,
  signOutAuth,
  supabaseRequest,
  type AccountGroupType,
  type ChartAccount,
  type JournalVoucher,
  type KitchenTicket,
  type OpenOrder,
  type OrderChannel,
  type OrderLineItem,
  type StaffPermissions,
  type ZReport,
} from "./api";
import {
  loadHardwareSettings,
  openCashDrawer,
  printBrowserDailySummary,
  printBrowserReceipt,
  printBrowserZReport,
  printDailySummary,
  printReceipt,
  printZReport,
  saveHardwareSettings,
  type HardwareSettings,
} from "./hardware";

type Role = "owner" | "manager" | "cashier" | "waiter" | "delivery";
type Language = "en" | "am";
type Screen =
  | "dashboard"
  | "menu"
  | "receiving"
  | "inventory"
  | "categories"
  | "cashier"
  | "expenses"
  | "merchants"
  | "accounts"
  | "reports"
  | "history"
  | "staff"
  | "sessions"
  | "hardware";

export type PortionOption = {
  id: string;
  label: string;
  price: number;
  cost?: number;
};

type Product = {
  id: string;
  barcode: string;
  name: string;
  category: string;
  type: "variant" | "quantity" | "menu" | "ingredient";
  size?: string;
  color?: string;
  unit?: string;
  supplierItemcode?: string;
  tileColor?: string;
  imageUrl?: string;
  kotStation?: string;
  trackStock?: boolean;
  quantity: number;
  lowAt: number;
  cost?: number;
  price: number;
  portions?: PortionOption[];
  merchantId?: string;
};

type Sale = {
  id: string;
  at: string;
  cashier: string;
  registerId?: string;
  branchName?: string;
  orderType?: OrderChannel;
  tableNo?: string;
  tokenNo?: number;
  pax?: number;
  waiterName?: string;
  deliveryBoy?: string;
  deliveryStatus?: string;
  method: string;
  emirate?: string;
  subtotal: number;
  discount: number;
  roundAmount?: number;
  total: number;
  profit?: number;
  vatAmount?: number;
  customerName?: string;
  customerAddress?: string;
  customerLocation?: string;
  customerTrn?: string;
  customerPhone?: string;
  paymentStatus?: string;
  items: OrderLineItem[];
};

type Merchant = {
  id: string;
  name: string;
  contact: string;
  phone: string;
  trn?: string;
  address?: string;
  paymentTerms?: string;
  notes?: string;
  balance: number;
  paid: number;
};

type History = {
  id: string;
  at: string;
  type: string;
  title: string;
  detail: string;
  actor?: string;
  amount?: number;
};

type StaffMember = {
  id: string;
  name: string;
  username: string;
  role: Role;
  status: "active" | "invited";
  createdAt: string;
  lastActive?: string;
  permissions?: StaffPermissions;
};

type Expense = {
  id: string;
  date: string;
  description: string;
  category: string;
  merchant: string;
  amount: number;
  vatAmount?: number;
  method: "Cash" | "Card" | "Bank transfer";
  classification: "operating";
  expenseType?: "direct" | "indirect" | "rent_hold";
  receiptNumber?: string;
  notes?: string;
  status: "approved" | "pending";
  createdBy: string;
  createdAt: string;
};

type State = {
  products: Product[];
  sales: Sale[];
  openOrders: OpenOrder[];
  kitchenTickets: KitchenTicket[];
  merchants: Merchant[];
  history: History[];
  staff: StaffMember[];
  expenses: Expense[];
  zReports: ZReport[];
  accounts?: ChartAccount[];
  journalVouchers?: JournalVoucher[];
};

type CategoryGroup = {
  id: string;
  name: string;
  subcategories: string[];
  color?: string;
};

type CounterShiftSession = {
  openedAt: string;
  openedBy: string;
  registerId: string;
  branchName: string;
  openingFloat: number;
  notes?: string;
};

const UAE_EMIRATES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
];

const ORDER_TYPES: OrderChannel[] = [
  "Dining",
  "Takeaway",
  "Delivery",
  "Online",
];

const ALL_TABLES = Array.from({ length: 25 }, (_, i) => `T${i + 1}`);

const categoriesStorageKey = "mussie-rest-categories";
const REGISTER_STORAGE_KEY = "mussie-rest-register-id";
const BRANCH_STORAGE_KEY = "mussie-rest-branch-name";

const defaultCategories: CategoryGroup[] = [
  {
    id: "cat-1",
    name: "Food",
    subcategories: ["Mains", "Starters", "Combos"],
    color: "#16a34a",
  },
  {
    id: "cat-2",
    name: "Hot Drinks",
    subcategories: ["Coffee", "Tea", "Special"],
    color: "#15803d",
  },
  {
    id: "cat-3",
    name: "Cool Drinks",
    subcategories: ["Soft Drinks", "Juice", "Water"],
    color: "#0ea5e9",
  },
  {
    id: "cat-4",
    name: "Shisha",
    subcategories: ["Classic", "Special Mix"],
    color: "#10b981",
  },
  {
    id: "cat-5",
    name: "Cocktails",
    subcategories: ["Signature", "Mocktails"],
    color: "#8b5cf6",
  },
  {
    id: "cat-6",
    name: "Beer",
    subcategories: ["Local", "Imported"],
    color: "#eab308",
  },
  {
    id: "cat-7",
    name: "Vodka",
    subcategories: ["Standard", "Premium"],
    color: "#6366f1",
  },
  {
    id: "cat-8",
    name: "Liquor",
    subcategories: ["Whisky", "Rum", "Gin"],
    color: "#ec4899",
  },
];

function loadCategories(): CategoryGroup[] {
  try {
    const saved = JSON.parse(
      localStorage.getItem(categoriesStorageKey) || "null",
    );
    return Array.isArray(saved) && saved.length ? saved : defaultCategories;
  } catch {
    return defaultCategories;
  }
}

function saveCategories(list: CategoryGroup[]) {
  localStorage.setItem(categoriesStorageKey, JSON.stringify(list));
}

function loadRegisterId(): string {
  try {
    return localStorage.getItem(REGISTER_STORAGE_KEY) || "Register 01";
  } catch {
    return "Register 01";
  }
}

function saveRegisterId(regId: string) {
  try {
    localStorage.setItem(REGISTER_STORAGE_KEY, regId);
  } catch {
    // ignore
  }
}

function loadBranchName(): string {
  try {
    return localStorage.getItem(BRANCH_STORAGE_KEY) || "Main Counter";
  } catch {
    return "Main Counter";
  }
}

function saveBranchName(branch: string) {
  try {
    localStorage.setItem(BRANCH_STORAGE_KEY, branch);
  } catch {
    // ignore
  }
}

function counterShiftKey(registerId: string) {
  return `nova-pos-shift-${registerId}`;
}

function loadCounterShift(registerId: string): CounterShiftSession | null {
  try {
    const raw = localStorage.getItem(counterShiftKey(registerId));
    return raw ? (JSON.parse(raw) as CounterShiftSession) : null;
  } catch {
    return null;
  }
}

function saveCounterShift(
  registerId: string,
  session: CounterShiftSession | null,
) {
  try {
    if (session) {
      localStorage.setItem(
        counterShiftKey(registerId),
        JSON.stringify(session),
      );
    } else {
      localStorage.removeItem(counterShiftKey(registerId));
    }
  } catch {
    // ignore
  }
}

const formatAmount = (n: number) =>
  new Intl.NumberFormat("en-AE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n));

const moneyText = (n: number) => `${n < 0 ? "−" : ""}د.إ ${formatAmount(n)}`;

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));

function DirhamMark() {
  return <span className="dirham-mark" aria-hidden="true" />;
}

function Money({ value }: { value: number }) {
  return (
    <span
      className="inline-flex items-baseline gap-[.28em] whitespace-nowrap"
      aria-label={`${value} UAE dirhams`}
    >
      {value < 0 && <span>−</span>}
      <DirhamMark />
      <span>{formatAmount(value)}</span>
    </span>
  );
}

const fallback: State = {
  products: [],
  sales: [],
  openOrders: [],
  kitchenTickets: [],
  merchants: [],
  history: [],
  staff: [],
  expenses: [],
  zReports: [],
  accounts: [],
  journalVouchers: [],
};

let requestStaff = { name: "Staff", username: "staff" };

const amharic: Record<string, string> = {
  Overview: "አጠቃላይ",
  "Menu setting": "የምናሌ ቅንብር",
  Receiving: "ዕቃ መቀበያ",
  Inventory: "ክምችት",
  Categories: "ምድቦች",
  Reports: "ሪፖርቶች",
  "Point of sale": "የሬስቶራንት መሸጫ",
  Expenses: "ወጪዎች",
  Merchants: "አቅራቢዎች",
  "Accounts & vouchers": "ሂሳቦች እና ቫውቸሮች",
  "Activity history": "የእንቅስቃሴ ታሪክ",
  "Staff management": "የሰራተኞች አስተዳደር",
  "Session control": "የክፍለ ጊዜ ቁጥጥር",
  Hardware: "መሣሪያዎች",
  "Restaurant POS": "የሬስቶራንት አስተዳደር",
  Switch: "ቀይር",
  "Sign out": "ውጣ",
};

const LanguageContext = createContext({
  language: "en" as Language,
  t: (text: string) => text,
});

function useI18n() {
  return useContext(LanguageContext);
}

function Icon({ name, size = 19 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="4" rx="2" />
        <rect x="14" y="11" width="7" height="10" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
      </>
    ),
    menu: (
      <>
        <path d="M3 6h18M3 12h18M3 18h18" />
        <path d="M8 3v18" />
      </>
    ),
    receiving: (
      <>
        <path d="M21 8v13H3V8" />
        <path d="M1 3h22v5H1zM12 12v5m-2-2 2 2 2-2" />
      </>
    ),
    inventory: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
        <circle cx="8" cy="6" r="1" />
        <circle cx="16" cy="12" r="1" />
        <circle cx="10" cy="18" r="1" />
      </>
    ),
    reports: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5M8 9h2" />
      </>
    ),
    categories: (
      <>
        <path d="M4 7h16M4 12h10M4 17h12" />
        <path d="M18 14v6m-3-3h6" />
      </>
    ),
    cashier: (
      <>
        <path d="M6 2h12v6H6zM4 8h16v13H4z" />
        <path d="M8 12h8M8 16h3" />
      </>
    ),
    expenses: (
      <>
        <path d="M4 4h16v16H4z" />
        <path d="M8 9h8M8 13h5M16 17h.01" />
      </>
    ),
    merchants: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M16 11h6m-3-3v6" />
      </>
    ),
    accounts: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        <path d="M9 7h7M9 11h7" />
      </>
    ),
    history: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    staff: (
      <>
        <circle cx="9" cy="8" r="4" />
        <path d="M3 21a6 6 0 0 1 12 0M19 8v6M16 11h6" />
      </>
    ),
    sessions: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0M18 3l2 2-2 2" />
      </>
    ),
    hardware: (
      <>
        <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <path d="M6 14h12v8H6zM17 12h.01" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
        <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14m-5-5 5 5-5 5" />
      </>
    ),
    box: (
      <>
        <path d="m21 8-9 5-9-5 9-5 9 5Z" />
        <path d="m3 8 9 5 9-5v9l-9 5-9-5Z" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    trend: (
      <>
        <path d="m3 17 6-6 4 4 8-9" />
        <path d="M15 6h6v6" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3M15 3h6v18h-6" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function request(path: string, role: Role, options?: RequestInit) {
  return supabaseRequest(path, role, requestStaff.name, options);
}

export default function App() {
  const [staff, setStaff] = useState<Pick<
    StaffMember,
    "name" | "username" | "role" | "permissions"
  > | null>(null);

  if (staff && requestStaff.name !== staff.name) {
    requestStaff = { name: staff.name, username: staff.username };
  }

  const [role, setRole] = useState<Role>("owner");
  const activePermissions = useMemo(
    () => normalizePermissions(role, staff?.permissions),
    [role, staff?.permissions],
  );
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [data, setData] = useState<State>(fallback);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [toast, setToast] = useState("");
  const [showLogin, setShowLogin] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [registerId, setRegisterId] = useState<string>(() => loadRegisterId());
  const [branchName, setBranchName] = useState<string>(() => loadBranchName());
  const [language, setLanguage] = useState<Language>(
    () => (localStorage.getItem("mussie-rest-language") as Language) || "en",
  );

  function updateRegister(nextReg: string) {
    const clean = nextReg.trim() || "Register 01";
    setRegisterId(clean);
    saveRegisterId(clean);
  }

  function updateBranch(nextBranch: string) {
    const clean = nextBranch.trim() || "Main Counter";
    setBranchName(clean);
    saveBranchName(clean);
  }

  useEffect(() => {
    document.title = "Nova POS";
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "am" ? "am" : "en";
    localStorage.setItem("mussie-rest-language", language);
  }, [language]);

  useEffect(() => {
    signOutAuth()
      .catch(() => undefined)
      .finally(() => {
        requestStaff = { name: "Staff", username: "staff" };
        setStaff(null);
        setData(fallback);
        setCheckingAuth(false);
      });
  }, []);

  useEffect(() => {
    if (!staff) return;
    if (role !== "owner" && !activePermissions.screens.includes(screen)) {
      const firstAllowed =
        (activePermissions.screens[0] as Screen) || "cashier";
      setScreen(firstAllowed);
    }
  }, [staff, role, activePermissions, screen]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timeout);
  }, [toast]);

  async function handleSignOut() {
    await signOutAuth();
    requestStaff = { name: "Staff", username: "staff" };
    setStaff(null);
    setData(fallback);
    setShowLogin(false);
    setToast("Signed out");
  }

  const t = (text: string) =>
    language === "am" ? amharic[text] || text : text;

  if (checkingAuth) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f8fafc] p-8">
        <p className="text-sm font-medium text-[#64748b]">Loading session…</p>
      </div>
    );
  }

  if (!staff) {
    return (
      <LanguageContext.Provider value={{ language, t }}>
        <LoginPage
          toast={toast}
          notify={setToast}
          onLogin={(result) => {
            const permissions = normalizePermissions(
              result.user.role,
              result.user.permissions,
            );
            const session = {
              name: result.user.name,
              username: result.user.username,
              role: result.user.role,
              permissions,
            };
            requestStaff = { name: session.name, username: session.username };
            setStaff(session);
            setRole(session.role);
            setData({ ...fallback, ...result.state });
            setScreen(
              permissions.screens.includes("cashier")
                ? "cashier"
                : permissions.screens.includes("dashboard")
                  ? "dashboard"
                  : (permissions.screens[0] as Screen) || "sessions",
            );
            setToast(`Welcome back, ${session.name}`);
          }}
        />
      </LanguageContext.Provider>
    );
  }

  const nav: { id: Screen; label: string }[] = [
    { id: "cashier", label: t("Point of sale") },
    { id: "menu", label: t("Menu setting") },
    { id: "dashboard", label: t("Overview") },
    { id: "receiving", label: t("Receiving") },
    { id: "inventory", label: t("Inventory") },
    { id: "categories", label: t("Categories") },
    { id: "expenses", label: t("Expenses") },
    { id: "merchants", label: t("Merchants") },
    { id: "accounts", label: t("Accounts & vouchers") },
    { id: "reports", label: t("Reports") },
    { id: "history", label: t("Activity history") },
    { id: "staff", label: t("Staff management") },
    { id: "sessions", label: t("Session control") },
    { id: "hardware", label: t("Hardware") },
  ];

  const roleProfile = {
    name: staff.name,
    initials: staff.name
      .split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join(""),
  };

  const canOpen = (item: { id: Screen }) =>
    role === "owner" ||
    item.id === "menu" ||
    item.id === "accounts" ||
    activePermissions.screens.includes(item.id);

  return (
    <LanguageContext.Provider value={{ language, t }}>
      <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
        {sidebarOpen && (
          <aside className="fixed inset-y-0 left-0 z-30 flex w-[236px] flex-col bg-[#1e293b] px-3.5 py-5 text-white shadow-xl">
            <div className="mb-7 flex items-center justify-between gap-2 px-2">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#22c55e] text-[#1e293b]">
                  <Icon name="trend" />
                </div>
                <div>
                  <div>
                    <div className="font-display text-[19px] leading-none">
                      Nova POS
                    </div>
                    <div className="mt-1 text-[10px] font-semibold uppercase tracking-[.18em] text-[#86efac]">
                      Fidel Lounge
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg px-2 py-1 text-xs font-bold text-white/60 hover:bg-white/10 hover:text-white"
                title="Hide sidebar"
              >
                ✕
              </button>
            </div>
            <nav className="space-y-1 overflow-y-auto">
              {nav.filter(canOpen).map((item) => (
                <button
                  key={item.id}
                  onClick={() => setScreen(item.id)}
                  className={`nav-item ${screen === item.id ? "active" : ""}`}
                >
                  <Icon name={item.id} size={17} />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="mt-auto space-y-1 pt-3">
              <button
                onClick={() => setShowLogin(true)}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white/5"
              >
                <div className="grid h-9 w-9 place-items-center rounded-full bg-[#eed8bd] text-xs font-bold text-[#6b4227]">
                  {roleProfile.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {roleProfile.name}
                  </div>
                  <div className="text-[11px] capitalize text-white/45">
                    {role}
                  </div>
                </div>
                <span className="text-[10px] text-white/45">{t("Switch")}</span>
              </button>
              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-white/60 hover:bg-white/5 hover:text-white"
              >
                <Icon name="logout" size={15} />
                <span>{t("Sign out")}</span>
              </button>
            </div>
          </aside>
        )}

        <main
          className={`min-h-screen transition-all ${sidebarOpen ? "lg:pl-[236px]" : "lg:pl-0"}`}
        >
          <header className="sticky top-0 z-20 flex h-[66px] items-center border-b border-[#e2e8f0] bg-[#f8fafc]/95 px-4 backdrop-blur md:px-6">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="mr-3 rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-xs font-bold text-[#0f172a] shadow-2xs hover:bg-[#f1f5f9]"
              title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            >
              {sidebarOpen ? "☰ Hide" : "☰ Menu"}
            </button>
            <div className="flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#788078]">
                {role.toUpperCase()} · {branchName} · {registerId}
              </div>
              <h1 className="font-display text-lg">
                {nav.find((n) => n.id === screen)?.label}
              </h1>
            </div>
            <button
              onClick={() => setLanguage(language === "en" ? "am" : "en")}
              className="rounded-full border border-[#e2e8f0] bg-white px-3 py-1.5 text-[11px] font-bold"
            >
              {language === "en" ? "EN / አማ" : "አማ / EN"}
            </button>
            <button
              onClick={() => setShowLogin(true)}
              className="ml-2 rounded-full bg-[#eed8bd] px-3 py-1.5 text-xs font-bold text-[#6b4227] lg:hidden"
            >
              {roleProfile.initials}
            </button>
          </header>

          <div className="p-4 pb-24 md:p-6">
            {screen === "cashier" && (
              <RestaurantPosCounter
                data={data}
                role={role}
                permissions={activePermissions}
                registerId={registerId}
                branchName={branchName}
                currentUserName={staff.name}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "menu" && (
              <MenuSetting
                data={data}
                role={role}
                branchName={branchName}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "dashboard" && (
              <SimpleOverview
                data={data}
                staffName={staff.name}
                setScreen={setScreen}
              />
            )}
            {screen === "receiving" && (
              <Receiving
                data={data}
                role={role}
                branchName={branchName}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "inventory" && (
              <Inventory
                data={data}
                role={role}
                permissions={activePermissions}
              />
            )}
            {screen === "categories" && <CategoriesPage notify={setToast} />}
            {screen === "expenses" && (
              <Expenses
                data={data}
                role={role}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "merchants" && (
              <Merchants
                data={data}
                role={role}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "accounts" && (
              <AccountsAndVouchers
                data={data}
                role={role}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "reports" && (
              <Reports
                data={data}
                role={role}
                permissions={activePermissions}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "history" && <ActivityHistory data={data} />}
            {screen === "staff" && (
              <StaffAccounts
                data={data}
                role={role}
                onData={setData}
                notify={setToast}
              />
            )}
            {screen === "sessions" && (
              <SessionControl
                staff={staff}
                role={role}
                onSwitch={() => setShowLogin(true)}
                onSignOut={handleSignOut}
              />
            )}
            {screen === "hardware" && (
              <HardwareSetup
                registerId={registerId}
                branchName={branchName}
                onRegisterChange={updateRegister}
                onBranchChange={updateBranch}
                notify={setToast}
              />
            )}
          </div>
        </main>

        <div className="fixed inset-x-2 bottom-2 z-40 flex gap-1 overflow-x-auto rounded-2xl bg-[#1e293b] p-1.5 text-white shadow-xl lg:hidden">
          {nav.filter(canOpen).map((item) => (
            <button
              key={item.id}
              onClick={() => setScreen(item.id)}
              className={`flex h-11 min-w-[70px] flex-none flex-col items-center justify-center rounded-xl px-2 text-[10px] ${
                screen === item.id
                  ? "bg-[#22c55e] font-bold text-[#1e293b]"
                  : "text-white/70"
              }`}
            >
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>

        {toast && (
          <div className="fixed bottom-20 right-4 z-50 rounded-xl bg-[#0f172a] px-4 py-3 text-xs font-medium text-white shadow-2xl lg:bottom-5">
            {toast}
          </div>
        )}

        {showLogin && (
          <StaffLogin
            onClose={() => setShowLogin(false)}
            notify={setToast}
            onLogin={(result) => {
              const permissions = normalizePermissions(
                result.user.role,
                result.user.permissions,
              );
              const session = {
                name: result.user.name,
                username: result.user.username,
                role: result.user.role,
                permissions,
              };
              requestStaff = { name: session.name, username: session.username };
              setStaff(session);
              setRole(session.role);
              setData({ ...fallback, ...result.state });
              setShowLogin(false);
              setToast(`Signed in as ${session.name}`);
            }}
          />
        )}
      </div>
    </LanguageContext.Provider>
  );
}

// ============================================================================
// ACCOUNTS & VOUCHERS + CHART OF ACCOUNTS
// ============================================================================
function AccountsAndVouchers({
  data,
  role,
  onData,
  notify,
}: {
  data: State;
  role: Role;
  onData: (d: State) => void;
  notify: (s: string) => void;
}) {
  const accounts = data.accounts || [];
  const today = new Date().toISOString().slice(0, 10);

  const [voucherType, setVoucherType] = useState("Initial Capital Injection");
  const [voucherDate, setVoucherDate] = useState(today);
  const [debitAccountId, setDebitAccountId] = useState(
    () => accounts.find((a) => a.code === "1002")?.id || accounts[0]?.id || "",
  );
  const [creditAccountId, setCreditAccountId] = useState(
    () => accounts.find((a) => a.code === "3001")?.id || accounts[1]?.id || "",
  );
  const [amount, setAmount] = useState("");
  const [narration, setNarration] = useState("");
  const [postingVoucher, setPostingVoucher] = useState(false);

  const [code, setCode] = useState("");
  const [groupType, setGroupType] =
    useState<AccountGroupType>("Indirect Expense");
  const [name, setName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [notes, setNotes] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);

  async function handlePostVoucher(e: FormEvent) {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      return notify("Enter a valid voucher amount");
    }
    if (
      !debitAccountId ||
      !creditAccountId ||
      debitAccountId === creditAccountId
    ) {
      return notify("Select distinct debit and credit accounts");
    }

    setPostingVoucher(true);
    try {
      const res = await request("/vouchers", role, {
        method: "POST",
        body: JSON.stringify({
          voucherType,
          voucherDate,
          debitAccountId,
          creditAccountId,
          amount: numAmt,
          narration: narration.trim() || undefined,
        }),
      });
      if (res?.state) onData({ ...fallback, ...res.state });
      setAmount("");
      setNarration("");
      notify("Accounting voucher posted");
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setPostingVoucher(false);
    }
  }

  async function handleCreateAccount(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      return notify("Enter account code and ledger name");
    }

    setCreatingAccount(true);
    try {
      const res = await request("/accounts", role, {
        method: "POST",
        body: JSON.stringify({
          code: code.trim(),
          name: name.trim(),
          groupType,
          openingBalance: Number(openingBalance) || 0,
          notes: notes.trim() || undefined,
        }),
      });
      if (res?.state) onData({ ...fallback, ...res.state });
      setCode("");
      setName("");
      setOpeningBalance("0");
      setNotes("");
      notify("Ledger account created");
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setCreatingAccount(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Ledger & Accounting</p>
          <h2 className="font-display text-3xl">Accounts & vouchers</h2>
        </div>
        <span className="badge">{accounts.length} ledgers</span>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={handlePostVoucher} className="card space-y-4 p-6">
          <h3 className="font-display text-xl">Post Accounting Voucher</h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              Voucher Type
              <select
                value={voucherType}
                onChange={(e) => setVoucherType(e.target.value)}
              >
                <option value="Initial Capital Injection">
                  Initial Capital Injection
                </option>
                <option value="Capital">Capital</option>
                <option value="Drawings">Drawings</option>
                <option value="Payment">Payment</option>
                <option value="Receipt">Receipt</option>
                <option value="Rent Release">Rent Release</option>
                <option value="Journal">Journal</option>
              </select>
            </label>

            <label className="field-label">
              Date
              <input
                type="date"
                required
                value={voucherDate}
                onChange={(e) => setVoucherDate(e.target.value)}
              />
            </label>

            <label className="field-label">
              Debit Account
              <select
                value={debitAccountId}
                onChange={(e) => setDebitAccountId(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.code} · {acc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field-label">
              Credit Account
              <select
                value={creditAccountId}
                onChange={(e) => setCreditAccountId(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.code} · {acc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field-label">
              Amount
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </label>

            <label className="field-label">
              Narration
              <input
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="Optional"
              />
            </label>
          </div>

          <button
            disabled={postingVoucher}
            className="primary-button w-full justify-center py-3!"
          >
            {postingVoucher ? "Posting…" : "Post Voucher"}
          </button>
        </form>

        <form onSubmit={handleCreateAccount} className="card space-y-4 p-6">
          <h3 className="font-display text-xl">Add Ledger Account</h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              Account Code
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 6005"
              />
            </label>

            <label className="field-label">
              Group
              <select
                value={groupType}
                onChange={(e) =>
                  setGroupType(e.target.value as AccountGroupType)
                }
              >
                <option value="Asset">Asset</option>
                <option value="Liability">Liability</option>
                <option value="Capital">Capital</option>
                <option value="Income">Income</option>
                <option value="Direct Expense">Direct Expense</option>
                <option value="Indirect Expense">Indirect Expense</option>
              </select>
            </label>

            <label className="field-label sm:col-span-2">
              Ledger Name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. DEWA Electricity & Water"
              />
            </label>

            <label className="field-label">
              Opening Balance
              <input
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />
            </label>

            <label className="field-label">
              Notes
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional"
              />
            </label>
          </div>

          <button
            disabled={creatingAccount}
            className="secondary-button w-full justify-center py-3!"
          >
            {creatingAccount ? "Creating…" : "Create Ledger Account"}
          </button>
        </form>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] px-6 py-4">
          <h3 className="font-display text-xl">Chart of Accounts</h3>
          <span className="badge">{accounts.length} ledgers</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Ledger Name</th>
                <th>Group</th>
                <th className="text-right">Opening Balance</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) => (
                <tr key={acc.id}>
                  <td className="font-mono text-xs font-bold">{acc.code}</td>
                  <td className="font-semibold">{acc.name}</td>
                  <td>
                    <span className="badge">{acc.groupType}</span>
                  </td>
                  <td className="text-right font-mono font-semibold">
                    <Money value={Number(acc.openingBalance || 0)} />
                  </td>
                  <td className="text-xs text-[#64748b]">{acc.notes || "—"}</td>
                </tr>
              ))}
              {!accounts.length && (
                <tr>
                  <td
                    colSpan={5}
                    className="p-8 text-center text-xs text-[#94a3b8]"
                  >
                    No ledger accounts available yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// MENU SETTING (ONLY type === "menu")
// ============================================================================
function MenuSetting({
  data,
  role,
  branchName,
  onData,
  notify,
}: {
  data: State;
  role: Role;
  branchName: string;
  onData: (d: State) => void;
  notify: (s: string) => void;
}) {
  const cats = loadCategories();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(cats[0]?.name || "Food");
  const [kotStation, setKotStation] = useState("Kitchen");
  const [singlePrice, setSinglePrice] = useState("");
  const [singleCost, setSingleCost] = useState("");
  const [trackStock, setTrackStock] = useState(false);
  const [usePortions, setUsePortions] = useState(true);
  const [portions, setPortions] = useState<PortionOption[]>([
    { id: "pt-kilo", label: "1 Kilo", price: 0, cost: 0 },
    { id: "pt-half", label: "Half Kilo", price: 0, cost: 0 },
  ]);
  const [menuSearch, setMenuSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const menuItems = useMemo(
    () =>
      data.products.filter(
        (p) =>
          p.type === "menu" &&
          `${p.name} ${p.category} ${p.kotStation || ""}`
            .toLowerCase()
            .includes(menuSearch.toLowerCase()),
      ),
    [data.products, menuSearch],
  );

  function resetForm() {
    setEditingId(null);
    setName("");
    setCategory(cats[0]?.name || "Food");
    setKotStation("Kitchen");
    setSinglePrice("");
    setSingleCost("");
    setTrackStock(false);
    setUsePortions(true);
    setPortions([
      { id: "pt-kilo", label: "1 Kilo", price: 0, cost: 0 },
      { id: "pt-half", label: "Half Kilo", price: 0, cost: 0 },
    ]);
  }

  function startEditItem(prod: Product) {
    setEditingId(prod.id);
    setName(prod.name);
    setCategory(prod.category);
    setKotStation(prod.kotStation || "Kitchen");
    setSinglePrice(String(prod.price));
    setSingleCost(prod.cost != null ? String(prod.cost) : "");
    setTrackStock(Boolean(prod.trackStock));
    if (prod.portions && prod.portions.length > 0) {
      setUsePortions(true);
      setPortions(prod.portions);
    } else {
      setUsePortions(false);
    }
  }

  async function handleDeleteMenuItem(prod: Product) {
    try {
      const res = await request(`/products/${prod.id}`, role, {
        method: "DELETE",
      });
      if (res?.state) onData({ ...fallback, ...res.state });
      else {
        onData({
          ...data,
          products: data.products.filter((p) => p.id !== prod.id),
        });
      }
      if (editingId === prod.id) resetForm();
      notify(`Deleted "${prod.name}"`);
    } catch {
      onData({
        ...data,
        products: data.products.filter((p) => p.id !== prod.id),
      });
      if (editingId === prod.id) resetForm();
      notify(`Removed "${prod.name}" from menu`);
    }
  }

  function applyPreset(preset: "kilo" | "sizes") {
    if (preset === "kilo") {
      setPortions([
        { id: `pt-${Date.now()}-1`, label: "1 Kilo", price: 0, cost: 0 },
        { id: `pt-${Date.now()}-2`, label: "Half Kilo", price: 0, cost: 0 },
        { id: `pt-${Date.now()}-3`, label: "Quarter Kilo", price: 0, cost: 0 },
      ]);
    } else {
      setPortions([
        { id: `pt-${Date.now()}-1`, label: "Regular", price: 0, cost: 0 },
        { id: `pt-${Date.now()}-2`, label: "Large", price: 0, cost: 0 },
      ]);
    }
    setUsePortions(true);
  }

  function addPortionRow() {
    setPortions((prev) => [
      ...prev,
      { id: `pt-${Date.now()}-${prev.length}`, label: "", price: 0, cost: 0 },
    ]);
  }

  function updatePortion(id: string, patch: Partial<PortionOption>) {
    setPortions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
  }

  function removePortion(id: string) {
    setPortions((prev) => prev.filter((p) => p.id !== id));
  }

  async function handleSaveMenu(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return notify("Enter a menu item name");

    const validPortions = usePortions
      ? portions
          .map((p) => ({
            ...p,
            label: p.label.trim(),
            price: Number(p.price) || 0,
            cost: Number(p.cost) || 0,
          }))
          .filter((p) => p.label && p.price > 0)
      : [];

    const basePrice = usePortions
      ? validPortions[0]?.price || Number(singlePrice) || 0
      : Number(singlePrice) || 0;

    if (basePrice <= 0) {
      return notify("Enter a valid price or portion price");
    }

    setSaving(true);
    try {
      const payload = {
        id: editingId || undefined,
        name: cleanName,
        category,
        type: "menu",
        unit: usePortions ? "portion" : "pcs",
        kotStation,
        trackStock,
        quantity: trackStock ? 10 : 999,
        cost: Number(singleCost) || 0,
        price: basePrice,
        portions: validPortions,
        barcode: `M-${Date.now().toString().slice(-7)}`,
        branchName,
      };
      const next = await request(
        editingId ? `/products/${editingId}` : "/receiving",
        role,
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      if (next?.state) onData({ ...fallback, ...next.state });
      else if (next?.products) onData({ ...fallback, ...next });
      resetForm();
      notify(
        editingId ? `"${cleanName}" updated` : `"${cleanName}" added to menu`,
      );
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-[1400px] gap-5 lg:grid-cols-[460px_1fr]">
      <form onSubmit={handleSaveMenu} className="card h-fit space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="eyebrow">Menu Setting</p>
            <h2 className="font-display text-2xl">
              {editingId ? "Edit Menu Item" : `Add to ${category}`}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-[#dc2626] hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => {
            const active = category === c.name;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategory(c.name);
                  if (!editingId) {
                    setKotStation(
                      /drink|beverage|coffee|tea|water|juice|beer|vodka|liquor|cocktail/i.test(
                        c.name,
                      )
                        ? "Bar"
                        : /shisha/i.test(c.name)
                          ? "Shisha"
                          : "Kitchen",
                    );
                  }
                }}
                style={{
                  backgroundColor: active ? c.color || "#16a34a" : undefined,
                  color: active ? "#ffffff" : undefined,
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "shadow-2xs"
                    : "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:bg-[#f1f5f9]"
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field-label sm:col-span-2">
            Item Name
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Special Tibs / Kitfo / Fresh Juice"
            />
          </label>

          <label className="field-label">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {cats.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            KOT Station
            <select
              value={kotStation}
              onChange={(e) => setKotStation(e.target.value)}
            >
              <option value="Kitchen">Kitchen</option>
              <option value="Bar">Bar</option>
              <option value="Shisha">Shisha</option>
            </select>
          </label>

          {!usePortions && (
            <>
              <label className="field-label">
                Price (AED)
                <input
                  type="number"
                  step="0.01"
                  required={!usePortions}
                  value={singlePrice}
                  onChange={(e) => setSinglePrice(e.target.value)}
                  placeholder="0.00"
                />
              </label>
              <label className="field-label">
                Cost (AED)
                <input
                  type="number"
                  step="0.01"
                  value={singleCost}
                  onChange={(e) => setSingleCost(e.target.value)}
                  placeholder="0.00"
                />
              </label>
            </>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
              <input
                type="checkbox"
                checked={usePortions}
                onChange={(e) => setUsePortions(e.target.checked)}
              />
              <span>Portions / Sizes</span>
            </label>

            {usePortions && (
              <div className="flex flex-wrap gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => applyPreset("kilo")}
                  className="rounded-lg border border-[#cbd5e1] bg-white px-2 py-1 font-bold hover:bg-[#f1f5f9]"
                >
                  + Kilo / Half Kilo
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("sizes")}
                  className="rounded-lg border border-[#cbd5e1] bg-white px-2 py-1 font-bold hover:bg-[#f1f5f9]"
                >
                  + Regular / Large
                </button>
              </div>
            )}
          </div>

          {usePortions && (
            <div className="space-y-2">
              {portions.map((pt) => (
                <div
                  key={pt.id}
                  className="grid grid-cols-[1fr_105px_34px] items-center gap-1.5 text-xs"
                >
                  <input
                    value={pt.label}
                    onChange={(e) =>
                      updatePortion(pt.id, { label: e.target.value })
                    }
                    placeholder="1 Kilo, Half Kilo…"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={pt.price || ""}
                    onChange={(e) =>
                      updatePortion(pt.id, { price: Number(e.target.value) })
                    }
                    placeholder="AED"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-2.5 py-1.5 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => removePortion(pt.id)}
                    className="grid h-8 w-8 place-items-center rounded-xl border border-[#fecaca] bg-white font-bold text-[#dc2626]"
                    aria-label="Remove portion"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addPortionRow}
                className="text-xs font-bold text-[#0284c7] hover:underline"
              >
                + Add portion
              </button>
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs text-[#475569]">
          <input
            type="checkbox"
            checked={trackStock}
            onChange={(e) => setTrackStock(e.target.checked)}
          />
          <span>Track stock count</span>
        </label>

        <button
          disabled={saving}
          className="primary-button w-full justify-center"
        >
          {saving
            ? "Saving…"
            : editingId
              ? "Save Changes"
              : `Add to ${category}`}
        </button>
      </form>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] p-4">
          <h3 className="section-title">Current Menu ({menuItems.length})</h3>
          <input
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            placeholder="Filter menu…"
            className="w-56 rounded-xl border border-[#cbd5e1] px-3 py-1.5 text-xs"
          />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Portions / Price</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {menuItems.map((item) => (
                <tr key={item.id}>
                  <td className="font-semibold">{item.name}</td>
                  <td className="text-xs">{item.category}</td>
                  <td className="text-xs">
                    {item.portions && item.portions.length > 0
                      ? item.portions
                          .map(
                            (pt) => `${pt.label}: AED ${pt.price.toFixed(2)}`,
                          )
                          .join(" · ")
                      : `AED ${item.price.toFixed(2)}`}
                  </td>
                  <td className="text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        className="rounded-lg border border-[#cbd5e1] bg-white px-2.5 py-1 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMenuItem(item)}
                        className="rounded-lg border border-[#fecaca] bg-white px-2.5 py-1 text-xs font-bold text-[#dc2626] hover:bg-[#fef2f2]"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!menuItems.length && (
                <tr>
                  <td
                    colSpan={4}
                    className="p-8 text-center text-xs text-[#94a3b8]"
                  >
                    No menu items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// RESTAURANT POS COUNTER (TABLE -> DISH 1/2/3, CHANNELS, OPEN/X/Z/CLOSE DAY)
// ============================================================================
function RestaurantPosCounter({
  data,
  role,
  permissions,
  registerId,
  branchName,
  currentUserName,
  onData,
  notify,
}: {
  data: State;
  role: Role;
  permissions: StaffPermissions;
  registerId: string;
  branchName: string;
  currentUserName: string;
  onData: (d: State) => void;
  notify: (s: string) => void;
}) {
  const categories = loadCategories();

  const [orderType, setOrderType] = useState<OrderChannel>("Dining");
  const [billNo, setBillNo] = useState(() =>
    String(Math.floor(12000 + Math.random() * 8000)),
  );
  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState("");
  const [customerTrn, setCustomerTrn] = useState("");
  const [showTrnField, setShowTrnField] = useState(false);
  const [waiterName, setWaiterName] = useState("");
  const [deliveryBoy, setDeliveryBoy] = useState("");
  const [deliveryServiceBy, setDeliveryServiceBy] = useState("Direct");
  const [tokenNo, setTokenNo] = useState(1);
  const [tableNo, setTableNo] = useState("T1");
  const [dishNo, setDishNo] = useState(1);
  const [orderCode, setOrderCode] = useState("Dish 1");
  const [pax, setPax] = useState(2);

  const [activeOpenOrderId, setActiveOpenOrderId] = useState<string | null>(
    null,
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [lines, setLines] = useState<OrderLineItem[]>([]);
  const [editingNoteIdx, setEditingNoteIdx] = useState<number | null>(null);
  const [discountPct, setDiscountPct] = useState(0);

  const [portionProduct, setPortionProduct] = useState<Product | null>(null);

  const [showTablePickerModal, setShowTablePickerModal] = useState(false);
  const [pickerTable, setPickerTable] = useState<string | null>(null);

  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [switchSourceTable, setSwitchSourceTable] = useState("T1");
  const [switchSourceDish, setSwitchSourceDish] = useState(1);
  const [switchDestTable, setSwitchDestTable] = useState("T2");
  const [switchDestDish, setSwitchDestDish] = useState(1);

  const [showMergeModal, setShowMergeModal] = useState(false);
  const [selectedMergeKeys, setSelectedMergeKeys] = useState<string[]>([]);
  const [mergeTargetTable, setMergeTargetTable] = useState("T1");
  const [mergeTargetDish, setMergeTargetDish] = useState(1);

  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [showOpenTablesModal, setShowOpenTablesModal] = useState(false);
  const [openOrdersTab, setOpenOrdersTab] = useState<OrderChannel>("Dining");

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payMethod, setPayMethod] = useState<
    "Cash" | "Card" | "Credit" | "Split"
  >("Cash");
  const [cashTendered, setCashTendered] = useState("");
  const [splitCash, setSplitCash] = useState("");
  const [emirate, setEmirate] = useState("Dubai");
  const [receipt, setReceipt] = useState<Sale | null>(null);

  const [savingOrder, setSavingOrder] = useState(false);
  const [sendingKot, setSendingKot] = useState(false);
  const [clearingKot, setClearingKot] = useState(false);
  const [switchingTable, setSwitchingTable] = useState(false);
  const [mergingOrder, setMergingOrder] = useState(false);
  const [paying, setPaying] = useState(false);

  const todayKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate(),
    ).padStart(2, "0")}`;
  })();

  const canCloseFullDay = role === "owner" || role === "manager";
  const canViewXReport =
    role === "owner" || role === "manager" || permissions.showXReportOnPos;
  const canViewZReport =
    role === "owner" || role === "manager" || permissions.showZReportOnPos;

  const [counterShift, setCounterShift] = useState<CounterShiftSession | null>(
    () => loadCounterShift(registerId),
  );
  const [showOpenCounterModal, setShowOpenCounterModal] = useState(false);
  const [openFloatInput, setOpenFloatInput] = useState("0");
  const [openNotesInput, setOpenNotesInput] = useState("");
  const [openingCounter, setOpeningCounter] = useState(false);

  const [showXModal, setShowXModal] = useState(false);
  const [xScope, setXScope] = useState<"shift" | "day">("shift");

  const [showZModal, setShowZModal] = useState(false);
  const [zScope, setZScope] = useState<"shift" | "day">("shift");
  const [zDate, setZDate] = useState(todayKey);
  const [zOpeningFloat, setZOpeningFloat] = useState("0");
  const [zCashPaidOut, setZCashPaidOut] = useState("0");
  const [zCountedCash, setZCountedCash] = useState("");
  const [zNotes, setZNotes] = useState("");
  const [closingCounter, setClosingCounter] = useState(false);
  const [activeZReport, setActiveZReport] = useState<ZReport | null>(null);

  useEffect(() => {
    setCounterShift(loadCounterShift(registerId));
  }, [registerId]);

  const maxAllowedDiscount =
    role === "owner"
      ? 100
      : (permissions as any).allowDiscount === false
        ? 0
        : permissions.highDiscount
          ? 100
          : Math.max(0, permissions.maxDiscountPercent ?? 10);

  const waiters = useMemo(
    () =>
      data.staff.filter(
        (s) =>
          s.role === "waiter" || s.role === "cashier" || s.role === "manager",
      ),
    [data.staff],
  );

  const openOrdersByChannel = useMemo(
    () => ({
      Dining: data.openOrders.filter((o) => o.orderType === "Dining"),
      Takeaway: data.openOrders.filter((o) => o.orderType === "Takeaway"),
      Delivery: data.openOrders.filter((o) => o.orderType === "Delivery"),
      Online: data.openOrders.filter((o) => o.orderType === "Online"),
    }),
    [data.openOrders],
  );

  const filteredItems = useMemo(() => {
    return data.products.filter((p) => {
      const sellable = p.type === "menu" || p.price > 0;
      if (!sellable) return false;
      const catMatch =
        selectedCategory === "All" ||
        p.category.toLowerCase().includes(selectedCategory.toLowerCase());
      const qMatch =
        !searchQuery.trim() ||
        `${p.name} ${p.barcode} ${p.category}`
          .toLowerCase()
          .includes(searchQuery.toLowerCase());
      return catMatch && qMatch;
    });
  }, [data.products, selectedCategory, searchQuery]);

  function parseDishNo(code?: string): number {
    const m = /(?:Dish\s*|C)(\d+)$/i.exec(String(code || "").trim());
    return m ? Math.max(1, Number(m[1])) : 1;
  }

  function makeDishKey(tName: string, dNum: number) {
    return `${tName}::${dNum}`;
  }

  function parseDishKey(key: string): { tName: string; dNum: number } {
    const [tName, dStr] = key.split("::");
    return { tName, dNum: Math.max(1, Number(dStr) || 1) };
  }

  function getTableOrders(tName: string) {
    return data.openOrders
      .filter((o) => o.orderType === "Dining" && o.tableNo === tName)
      .sort((a, b) => parseDishNo(a.orderCode) - parseDishNo(b.orderCode));
  }

  function getNextDishNo(tName: string): number {
    const used = new Set(
      getTableOrders(tName).map((o) => parseDishNo(o.orderCode)),
    );
    if (orderType === "Dining" && tableNo === tName) used.add(dishNo);
    let n = 1;
    while (used.has(n)) n += 1;
    return n;
  }

  function startNewTicket(nextTable = "T1", nextDish = 1) {
    setActiveOpenOrderId(null);
    setBillNo(String(Math.floor(12000 + Math.random() * 8000)));
    setTableNo(nextTable);
    setDishNo(nextDish);
    setOrderCode(`Dish ${nextDish}`);
    setLines([]);
    setEditingNoteIdx(null);
    setDiscountPct(0);
    setCustomerName("");
    setPhone("");
    setAddress("");
    setLocation("");
    setCustomerTrn("");
    setShowTrnField(false);
  }

  function handleSwitchChannel(nextType: OrderChannel) {
    if (nextType === orderType) return;
    setOrderType(nextType);
    setActiveOpenOrderId(null);
    setBillNo(String(Math.floor(12000 + Math.random() * 8000)));
    setLines([]);
    setEditingNoteIdx(null);
    setDiscountPct(0);
    setOrderCode(nextType === "Dining" ? `Dish ${dishNo}` : nextType);
  }

  function handleSelectTableDish(tName: string, targetDishNo: number) {
    const existing = data.openOrders.find(
      (o) =>
        o.orderType === "Dining" &&
        o.tableNo === tName &&
        parseDishNo(o.orderCode) === targetDishNo,
    );
    if (existing) {
      recallOrder(existing);
    } else {
      startNewTicket(tName, targetDishNo);
      setOrderType("Dining");
    }
    setPickerTable(null);
    setShowTablePickerModal(false);
    setShowOpenTablesModal(false);
  }

  function appendLineToTicket(
    keyId: string,
    labelName: string,
    unitPrice: number,
    unitCost: number | undefined,
    station: string | undefined,
  ) {
    setLines((prev) => {
      const idx = prev.findIndex(
        (l) => l.productId === keyId && !l.saved && !l.note,
      );
      if (idx >= 0) {
        return prev.map((l, i) =>
          i === idx ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      return [
        ...prev,
        {
          productId: keyId,
          name: labelName,
          quantity: 1,
          price: unitPrice,
          cost: unitCost,
          station: station || "Kitchen",
          note: "",
          saved: false,
        },
      ];
    });
  }

  function handleMenuTileTap(prod: Product) {
    if (prod.trackStock !== false && prod.quantity <= 0) {
      notify(`${prod.name} is out of stock`);
    }
    if (prod.portions && prod.portions.length > 0) {
      setPortionProduct(prod);
      return;
    }
    appendLineToTicket(
      prod.id,
      prod.name,
      prod.price,
      prod.cost,
      prod.kotStation,
    );
  }

  function handlePortionChoice(prod: Product, portion: PortionOption) {
    appendLineToTicket(
      `${prod.id}::${portion.id}`,
      `${prod.name} (${portion.label})`,
      portion.price,
      portion.cost ?? prod.cost,
      prod.kotStation,
    );
    setPortionProduct(null);
  }

  function changeLineQty(index: number, delta: number) {
    if (role !== "owner" && !permissions.allowChangeItemQty) {
      return notify("Change item quantity is disabled");
    }
    setLines((prev) =>
      prev
        .map((l, i) =>
          i === index ? { ...l, quantity: l.quantity + delta } : l,
        )
        .filter((l) => l.quantity > 0),
    );
  }

  function removeLine(index: number) {
    const target = lines[index];
    if (!target) return;
    if (target.saved && role !== "owner" && !permissions.allowDeleteSavedItem) {
      return notify("Deleting saved items is disabled");
    }
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function clearPunchedItems() {
    if (role !== "owner" && !permissions.allowClearPunchedItems) {
      return notify("Clearing punched items is disabled");
    }
    startNewTicket(tableNo, dishNo);
  }

  function selectDiscount(pct: number) {
    if (pct > maxAllowedDiscount) {
      return notify(`Max discount is ${maxAllowedDiscount}%`);
    }
    setDiscountPct(pct);
  }

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const discountAmt = Math.round(subtotal * (discountPct / 100) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discountAmt) * 100) / 100);
  const hw = loadHardwareSettings();
  const vatRate = hw.showVat && hw.vatRate > 0 ? hw.vatRate : 5;
  const vatAmount =
    total > 0
      ? Math.round((total - total / (1 + vatRate / 100)) * 100) / 100
      : 0;
  const unsentCount = lines
    .filter((l) => !l.saved)
    .reduce((n, l) => n + l.quantity, 0);

  async function saveOrderForTable(
    targetTable: string | null,
    targetOrderId: string | null,
    targetLines: OrderLineItem[],
    targetDishNo = dishNo,
    targetOrderType: OrderChannel = "Dining",
  ) {
    const id = targetOrderId || `ord-${Date.now()}`;
    const isDining = targetOrderType === "Dining";
    const res = await request("/open-orders", role, {
      method: "POST",
      body: JSON.stringify({
        id,
        billNo,
        orderType: targetOrderType,
        tableNo: isDining ? targetTable || "T1" : null,
        orderCode: isDining ? `Dish ${targetDishNo}` : `#${billNo}`,
        tokenNo,
        pax,
        waiterName,
        deliveryBoy,
        deliveryServiceBy,
        customerName,
        customerPhone: phone,
        customerAddress: address,
        customerLocation: location,
        customerTrn,
        emirate,
        registerId,
        branchName,
        discount: discountPct,
        vatAmount,
        items: targetLines,
      }),
    });
    return { res, id };
  }

  async function saveOrder() {
    if (!lines.length) return notify("Add items first");
    setSavingOrder(true);
    try {
      const { res, id } = await saveOrderForTable(
        orderType === "Dining" ? tableNo : null,
        activeOpenOrderId,
        lines,
        dishNo,
        orderType,
      );
      onData({ ...fallback, ...res.state });
      setActiveOpenOrderId(id);
      setLines((prev) => prev.map((l) => ({ ...l, saved: true })));
      notify(
        orderType === "Dining"
          ? `Saved ${tableNo} · Dish ${dishNo}`
          : `Saved ${orderType} #${billNo}`,
      );
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSavingOrder(false);
    }
  }

  async function handleSwitchTablesSubmit(e: FormEvent) {
    e.preventDefault();
    const srcT = switchSourceTable.trim();
    const dstT = switchDestTable.trim();
    const srcD = Math.max(1, Number(switchSourceDish) || 1);
    const dstD = Math.max(1, Number(switchDestDish) || 1);

    if (!srcT || !dstT || (srcT === dstT && srcD === dstD)) {
      return notify("Choose two different Table / Dish slots");
    }

    const srcOrder = data.openOrders.find(
      (o) =>
        o.orderType === "Dining" &&
        o.tableNo === srcT &&
        parseDishNo(o.orderCode) === srcD,
    );
    const isCurrentSrc =
      orderType === "Dining" && tableNo === srcT && dishNo === srcD;
    const itemsToMove = srcOrder ? srcOrder.items : isCurrentSrc ? lines : [];

    if (!itemsToMove.length) {
      return notify(`${srcT} · Dish ${srcD} has no order to switch`);
    }

    const dstExisting = data.openOrders.find(
      (o) =>
        o.orderType === "Dining" &&
        o.tableNo === dstT &&
        parseDishNo(o.orderCode) === dstD,
    );
    if (dstExisting) {
      return notify(
        `${dstT} · Dish ${dstD} already has an open order. Use Merge Orders or pick an empty dish.`,
      );
    }

    setSwitchingTable(true);
    try {
      const { res, id } = await saveOrderForTable(
        dstT,
        null,
        itemsToMove,
        dstD,
        "Dining",
      );
      if (srcOrder) {
        await request(`/open-orders/${srcOrder.id}/cancel`, role, {
          method: "POST",
          body: JSON.stringify({
            reason: `Switched from ${srcT} Dish ${srcD} to ${dstT} Dish ${dstD}`,
          }),
        });
      } else if (isCurrentSrc && activeOpenOrderId) {
        await request(`/open-orders/${activeOpenOrderId}/cancel`, role, {
          method: "POST",
          body: JSON.stringify({
            reason: `Switched from ${srcT} Dish ${srcD} to ${dstT} Dish ${dstD}`,
          }),
        });
      }

      const freshState = await request("/state", role);
      onData({ ...fallback, ...(freshState || res.state) });
      setOrderType("Dining");
      setTableNo(dstT);
      setDishNo(dstD);
      setOrderCode(`Dish ${dstD}`);
      setActiveOpenOrderId(id);
      setLines(itemsToMove.map((i) => ({ ...i, saved: true })));
      setShowSwitchModal(false);
      notify(`Switched ${srcT} · Dish ${srcD} → ${dstT} · Dish ${dstD}`);
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSwitchingTable(false);
    }
  }

  function toggleMergeDishSelection(key: string) {
    setSelectedMergeKeys((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key],
    );
  }

  async function handleMergeSelectedTables(e: FormEvent) {
    e.preventDefault();
    if (selectedMergeKeys.length < 2) {
      return notify("Select 2 or more dishes to merge");
    }

    const destT = mergeTargetTable.trim();
    const destD = Math.max(1, Number(mergeTargetDish) || 1);
    const destKey = makeDishKey(destT, destD);

    setMergingOrder(true);
    try {
      const mergedMap = new Map<string, OrderLineItem>();
      const ordersToCancel: OpenOrder[] = [];

      for (const key of selectedMergeKeys) {
        const { tName, dNum } = parseDishKey(key);
        const ord = data.openOrders.find(
          (o) =>
            o.orderType === "Dining" &&
            o.tableNo === tName &&
            parseDishNo(o.orderCode) === dNum,
        );
        const isCurrent =
          orderType === "Dining" && tableNo === tName && dishNo === dNum;
        const sourceItems = ord ? ord.items : isCurrent ? lines : [];

        for (const item of sourceItems) {
          const lineKey = `${item.productId}::${item.name}::${item.note || ""}`;
          const existing = mergedMap.get(lineKey);
          if (existing) {
            mergedMap.set(lineKey, {
              ...existing,
              quantity: existing.quantity + item.quantity,
              saved: true,
            });
          } else {
            mergedMap.set(lineKey, { ...item, saved: true });
          }
        }

        if (ord && key !== destKey) {
          ordersToCancel.push(ord);
        }
      }

      const combinedItems = Array.from(mergedMap.values());
      if (!combinedItems.length) {
        setMergingOrder(false);
        return notify("Selected dishes have no items to merge");
      }

      const destExisting = data.openOrders.find(
        (o) =>
          o.orderType === "Dining" &&
          o.tableNo === destT &&
          parseDishNo(o.orderCode) === destD,
      );

      const { res, id } = await saveOrderForTable(
        destT,
        destExisting ? destExisting.id : null,
        combinedItems,
        destD,
        "Dining",
      );

      for (const oldOrd of ordersToCancel) {
        await request(`/open-orders/${oldOrd.id}/cancel`, role, {
          method: "POST",
          body: JSON.stringify({
            reason: `Merged into ${destT} Dish ${destD}`,
          }),
        });
      }

      const latestState = await request("/state", role);
      onData({ ...fallback, ...(latestState || res.state) });
      setOrderType("Dining");
      setTableNo(destT);
      setDishNo(destD);
      setOrderCode(`Dish ${destD}`);
      setActiveOpenOrderId(id);
      setLines(combinedItems);
      setSelectedMergeKeys([]);
      setShowMergeModal(false);
      notify(
        `Merged ${selectedMergeKeys.length} dishes into ${destT} · Dish ${destD}`,
      );
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setMergingOrder(false);
    }
  }

  function recallOrder(ord: OpenOrder) {
    const recalledDish = parseDishNo(ord.orderCode);
    setActiveOpenOrderId(ord.id);
    setBillNo(ord.billNo);
    setOrderType(ord.orderType);
    setTableNo(ord.tableNo || "T1");
    setDishNo(recalledDish);
    setOrderCode(
      ord.orderType === "Dining" ? `Dish ${recalledDish}` : `#${ord.billNo}`,
    );
    setTokenNo(ord.tokenNo || 1);
    setPax(ord.pax || 1);
    setWaiterName(ord.waiterName || "");
    setDeliveryBoy(ord.deliveryBoy || "");
    setDeliveryServiceBy(ord.deliveryServiceBy || "Direct");
    setCustomerName(ord.customerName || "");
    setPhone(ord.customerPhone || "");
    setAddress(ord.customerAddress || "");
    setLocation(ord.customerLocation || "");
    setCustomerTrn(ord.customerTrn || "");
    setShowTrnField(Boolean(ord.customerTrn));
    setDiscountPct(ord.discount || 0);
    setLines(ord.items.map((i) => ({ ...i, saved: true })));
    setShowOpenTablesModal(false);
  }

  async function sendKot() {
    if (!lines.length) return notify("Add items first");
    const itemsToSend = lines.some((l) => !l.saved)
      ? lines.filter((l) => !l.saved)
      : lines;
    setSendingKot(true);
    try {
      const res = await request("/kot", role, {
        method: "POST",
        body: JSON.stringify({
          openOrderId: activeOpenOrderId,
          tableNo:
            orderType === "Dining" ? `${tableNo} · Dish ${dishNo}` : null,
          orderType,
          tokenNo,
          waiterName,
          station: "Kitchen",
          items: itemsToSend,
        }),
      });
      onData({ ...fallback, ...res.state });
      setLines((prev) => prev.map((l) => ({ ...l, saved: true })));
      notify(`KOT #${res.ticket.kotNo} sent`);
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSendingKot(false);
    }
  }

  async function clearPendingKot() {
    if (role !== "owner" && !permissions.allowCancelPendingOrder) {
      return notify("Clearing pending KOTs is disabled");
    }
    setClearingKot(true);
    try {
      const r = await request("/kot/clear-pending", role, { method: "POST" });
      onData({ ...fallback, ...r.state });
      setShowOptionsModal(false);
      notify("Pending KOTs cleared");
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setClearingKot(false);
    }
  }

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    if (!counterShift) {
      setShowPaymentModal(false);
      setShowOpenCounterModal(true);
      return notify("Open the counter first before settling bills");
    }
    if (!lines.length) return;
    if (discountPct > maxAllowedDiscount) {
      return notify(`Discount limit is ${maxAllowedDiscount}%`);
    }
    if (payMethod === "Cash") {
      const tendered = Number(cashTendered) || 0;
      if (tendered > 0 && tendered < total) {
        return notify(`Short by AED ${(total - tendered).toFixed(2)}`);
      }
    }
    if (payMethod === "Credit" && !customerName.trim()) {
      return notify("Enter customer name for Credit");
    }

    const cashPart = Math.min(total, Math.max(0, Number(splitCash) || 0));
    const cardPart = Math.max(0, Math.round((total - cashPart) * 100) / 100);

    setPaying(true);
    try {
      const res = await request("/checkout", role, {
        method: "POST",
        body: JSON.stringify({
          openOrderId: activeOpenOrderId,
          items: lines,
          discount: discountPct,
          method: payMethod,
          splitCash: payMethod === "Split" ? cashPart : undefined,
          splitCard: payMethod === "Split" ? cardPart : undefined,
          emirate,
          registerId,
          branchName,
          orderType,
          tableNo:
            orderType === "Dining" ? `${tableNo} · Dish ${dishNo}` : null,
          tokenNo,
          pax,
          waiterName,
          deliveryBoy,
          vatAmount,
          paymentStatus: payMethod === "Credit" ? "open" : "paid",
          customerName,
          customerPhone: phone,
          customerAddress: address,
          customerLocation: location,
          customerTrn,
        }),
      });
      onData({ ...fallback, ...res.state });
      setReceipt(res.receipt);
      setShowPaymentModal(false);
      setCashTendered("");
      setSplitCash("");
      startNewTicket("T1", 1);
      setTokenNo((n) => n + 1);
      notify(`Settled · ${res.receipt.id}`);
      try {
        await printReceipt(res.receipt, hw, payMethod === "Cash");
      } catch {
        printBrowserReceipt(res.receipt);
      }
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setPaying(false);
    }
  }

  function summarizeSales(list: Sale[]) {
    const grossSales = list.reduce((s, r) => s + r.subtotal, 0);
    const totalSales = list.reduce((s, r) => s + r.total, 0);
    const discounts = Math.max(
      0,
      Math.round((grossSales - totalSales) * 100) / 100,
    );
    const vatCollected =
      Math.round(list.reduce((s, r) => s + (r.vatAmount || 0), 0) * 100) / 100;
    const netTaxable = Math.round((totalSales - vatCollected) * 100) / 100;
    const cashSales = list
      .filter((s) => s.method === "Cash")
      .reduce((s, r) => s + r.total, 0);
    const cardSales = list
      .filter((s) => s.method === "Card")
      .reduce((s, r) => s + r.total, 0);
    const splitSales = list
      .filter((s) => s.method === "Split")
      .reduce((s, r) => s + r.total, 0);
    const creditSales = list
      .filter((s) => s.method === "Credit")
      .reduce((s, r) => s + r.total, 0);

    const byChannel: Record<OrderChannel, { count: number; total: number }> = {
      Dining: { count: 0, total: 0 },
      Takeaway: { count: 0, total: 0 },
      Delivery: { count: 0, total: 0 },
      Online: { count: 0, total: 0 },
    };
    for (const s of list) {
      const ch: OrderChannel = s.orderType || "Dining";
      byChannel[ch].count += 1;
      byChannel[ch].total += s.total;
    }

    return {
      receiptCount: list.length,
      grossSales,
      discounts,
      netTaxable,
      vatCollected,
      totalSales,
      cashSales,
      cardSales,
      splitSales,
      creditSales,
      byChannel,
    };
  }

  const salesForZDate = useMemo(
    () =>
      data.sales.filter((s) => {
        const d = new Date(s.at);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
          d.getDate(),
        ).padStart(2, "0")}`;
        return key === zDate;
      }),
    [data.sales, zDate],
  );

  const xSales = useMemo(() => {
    const todaySales = data.sales.filter((s) => {
      const d = new Date(s.at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate(),
      ).padStart(2, "0")}`;
      return key === todayKey;
    });
    return xScope === "shift"
      ? todaySales.filter((s) => s.cashier === currentUserName)
      : todaySales;
  }, [data.sales, todayKey, xScope, currentUserName]);

  const zScopedSales = useMemo(
    () =>
      zScope === "shift"
        ? salesForZDate.filter((s) => s.cashier === currentUserName)
        : salesForZDate,
    [salesForZDate, zScope, currentUserName],
  );

  async function handleOpenCounterSubmit(e: FormEvent) {
    e.preventDefault();
    const floatVal = Math.max(0, Number(openFloatInput) || 0);
    setOpeningCounter(true);
    try {
      const res = await request("/counter-open", role, {
        method: "POST",
        body: JSON.stringify({
          openingFloat: floatVal,
          registerId,
          branchName,
          notes: openNotesInput,
        }),
      });
      if (res?.state) onData({ ...fallback, ...res.state });
      const session: CounterShiftSession = {
        openedAt: res?.openedAt || new Date().toISOString(),
        openedBy: currentUserName,
        registerId,
        branchName,
        openingFloat: floatVal,
        notes: openNotesInput.trim() || undefined,
      };
      saveCounterShift(registerId, session);
      setCounterShift(session);
      setShowOpenCounterModal(false);
      setOpenNotesInput("");
      notify(`Counter opened with AED ${floatVal.toFixed(2)} float`);
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setOpeningCounter(false);
    }
  }

  function openZCloseModal(defaultScope: "shift" | "day" = "shift") {
    if (!canViewZReport) {
      return notify("Z-Report permission is disabled for this account");
    }
    setZScope(canCloseFullDay ? defaultScope : "shift");
    setZDate(todayKey);
    setZOpeningFloat(counterShift ? counterShift.openingFloat.toFixed(2) : "0");
    setZCashPaidOut("0");
    setZCountedCash("");
    setZNotes("");
    setShowZModal(true);
  }

  const latestKot = data.kitchenTickets[0];
  const cashTenderedNum = Number(cashTendered) || 0;
  const changeDue = Math.max(
    0,
    Math.round((cashTenderedNum - total) * 100) / 100,
  );
  const savedDiningOrders = openOrdersByChannel.Dining.filter((o) => o.tableNo);

  return (
    <div className="mx-auto max-w-[1560px] space-y-3">
      {/* TOP BAR: CHANNELS + TABLE/DISH + COUNTER OPEN / X / Z / CLOSE DAY */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e2e8f0] bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {ORDER_TYPES.map((type) => {
            const count = openOrdersByChannel[type].length;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleSwitchChannel(type)}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  orderType === type
                    ? "bg-[#0f172a] text-white shadow-xs"
                    : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                }`}
              >
                <span>{type}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      orderType === type
                        ? "bg-[#22c55e] text-[#052e16]"
                        : "bg-[#e2e8f0] text-[#0f172a]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}

          <span className="mx-1 hidden h-5 w-px bg-[#e2e8f0] sm:inline-block" />

          {orderType === "Dining" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPickerTable(null);
                  setShowTablePickerModal(true);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-[#16a34a] bg-[#dcfce7] px-3.5 py-2 text-xs font-extrabold text-[#14532d] hover:bg-[#bbf7d0]"
              >
                <span>
                  {tableNo} · Dish {dishNo}
                </span>
                <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px]">
                  {ALL_TABLES.length}
                </span>
              </button>

              <div className="flex flex-wrap items-center gap-1">
                {Array.from(
                  new Set([
                    ...getTableOrders(tableNo).map((o) =>
                      parseDishNo(o.orderCode),
                    ),
                    dishNo,
                  ]),
                )
                  .sort((a, b) => a - b)
                  .map((dNum) => (
                    <button
                      key={dNum}
                      type="button"
                      onClick={() => handleSelectTableDish(tableNo, dNum)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                        dishNo === dNum
                          ? "bg-[#16a34a] text-white"
                          : "border border-[#e2e8f0] bg-[#f8fafc] text-[#334155] hover:bg-[#e2e8f0]"
                      }`}
                    >
                      Dish {dNum}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() =>
                    handleSelectTableDish(tableNo, getNextDishNo(tableNo))
                  }
                  className="rounded-lg border border-dashed border-[#16a34a] bg-[#f0fdf4] px-2.5 py-1.5 text-xs font-bold text-[#15803d] hover:bg-[#dcfce7]"
                >
                  + Dish
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setOpenOrdersTab(orderType);
                  setShowOpenTablesModal(true);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-[#0284c7] bg-[#e0f2fe] px-3.5 py-2 text-xs font-extrabold text-[#0c4a6e] hover:bg-[#bae6fd]"
              >
                <span>Open {orderType} Orders</span>
                <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px]">
                  {openOrdersByChannel[orderType].length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveOpenOrderId(null);
                  setBillNo(String(Math.floor(12000 + Math.random() * 8000)));
                  setLines([]);
                  setCustomerName("");
                  setPhone("");
                  setAddress("");
                  setLocation("");
                  setDiscountPct(0);
                }}
                className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs font-bold text-[#334155] hover:bg-[#e2e8f0]"
              >
                + New {orderType}
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setOpenFloatInput(
                counterShift ? counterShift.openingFloat.toFixed(2) : "0",
              );
              setShowOpenCounterModal(true);
            }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              counterShift
                ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]"
                : "border-[#f59e0b] bg-[#fef3c7] text-[#92400e]"
            }`}
          >
            {counterShift
              ? `Open · Float AED ${counterShift.openingFloat.toFixed(2)}`
              : "Open Counter"}
          </button>

          {canViewXReport && (
            <button
              type="button"
              onClick={() => {
                setXScope("shift");
                setShowXModal(true);
              }}
              className="secondary-button py-1.5! text-xs!"
            >
              X-Report
            </button>
          )}

          {canViewZReport && (
            <button
              type="button"
              onClick={() => openZCloseModal("shift")}
              className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
            >
              Z-Report (My Shift)
            </button>
          )}

          {canCloseFullDay && (
            <button
              type="button"
              onClick={() => openZCloseModal("day")}
              className="rounded-xl bg-[#0f172a] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1e293b]"
            >
              Close Day
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowOptionsModal(true)}
            className="secondary-button py-1.5! text-xs!"
          >
            More Tools
          </button>
        </div>
      </div>

      {/* MAIN POS GRID */}
      <div className="grid gap-4 xl:grid-cols-[460px_1fr]">
        {/* LEFT: TICKET */}
        <section className="card flex min-h-[660px] flex-col overflow-hidden">
          <div className="border-b border-[#e2e8f0] bg-[#f8fafc] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-[#0f172a] px-2.5 py-1 font-mono text-xs font-bold text-white">
                  #{billNo}
                </span>
                <span className="text-xs font-bold text-[#16a34a]">
                  {orderType === "Dining"
                    ? `Table ${tableNo} · ${orderCode}`
                    : orderType}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#64748b]">Token</span>
                <button
                  type="button"
                  onClick={() => setTokenNo((n) => Math.max(1, n - 1))}
                  className="h-6 w-6 rounded-md border bg-white font-bold"
                >
                  −
                </button>
                <span className="min-w-5 text-center font-bold">{tokenNo}</span>
                <button
                  type="button"
                  onClick={() => setTokenNo((n) => n + 1)}
                  className="h-6 w-6 rounded-md border bg-white font-bold"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => setTokenNo(1)}
                  className="rounded-md border border-[#cbd5e1] bg-white px-2 py-0.5 text-[10px] font-bold text-[#dc2626]"
                >
                  Clear Token
                </button>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              {orderType === "Dining" && (
                <>
                  <div className="flex items-center justify-between rounded-xl border border-[#cbd5e1] bg-white px-2.5 py-1.5">
                    <span className="text-[#64748b]">Guests (PAX)</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPax((p) => Math.max(1, p - 1))}
                        className="h-6 w-6 rounded bg-[#f1f5f9] font-bold"
                      >
                        −
                      </button>
                      <span className="font-bold">{pax}</span>
                      <button
                        type="button"
                        onClick={() => setPax((p) => p + 1)}
                        className="h-6 w-6 rounded bg-[#f1f5f9] font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <input
                    list="waiter-list"
                    value={waiterName}
                    onChange={(e) => setWaiterName(e.target.value)}
                    placeholder="Assign Waiter…"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  />
                  <datalist id="waiter-list">
                    {waiters.map((w) => (
                      <option key={w.id} value={w.name} />
                    ))}
                  </datalist>
                </>
              )}

              {(orderType === "Takeaway" ||
                orderType === "Delivery" ||
                orderType === "Online") && (
                <>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Customer Phone"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  />
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  />
                </>
              )}

              {(orderType === "Delivery" || orderType === "Online") && (
                <>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Building / Street Address"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Area / Landmark"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  />
                  <input
                    value={deliveryBoy}
                    onChange={(e) => setDeliveryBoy(e.target.value)}
                    placeholder="Delivery Rider"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  />
                  <select
                    value={deliveryServiceBy}
                    onChange={(e) => setDeliveryServiceBy(e.target.value)}
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  >
                    <option value="Direct">Direct Delivery</option>
                    <option value="Talabat">Talabat</option>
                    <option value="Noon Food">Noon Food</option>
                    <option value="Careem">Careem</option>
                    <option value="Deliveroo">Deliveroo</option>
                  </select>
                </>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowTrnField((v) => !v)}
                className="text-[11px] font-semibold text-[#15803d] hover:underline"
              >
                {showTrnField ? "− Hide B2B TRN" : "+ Add B2B Customer TRN"}
              </button>
              {lines.length > 0 && (
                <button
                  type="button"
                  onClick={clearPunchedItems}
                  className="text-[11px] font-semibold text-[#dc2626] hover:underline"
                >
                  Clear Ticket
                </button>
              )}
            </div>

            {showTrnField && (
              <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {orderType === "Dining" && (
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Company / Guest Name"
                    className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5"
                  />
                )}
                <input
                  value={customerTrn}
                  maxLength={15}
                  onChange={(e) =>
                    setCustomerTrn(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="15-digit UAE TRN"
                  className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5 font-mono"
                />
              </div>
            )}
          </div>

          <div className="flex-1 divide-y divide-[#f1f5f9] overflow-y-auto px-3">
            {lines.map((line, idx) => (
              <div key={`${line.productId}-${idx}`} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-[#0f172a]">
                        {line.name}
                      </span>
                      {line.saved ? (
                        <span className="shrink-0 rounded-md bg-[#dcfce7] px-1.5 py-0.5 text-[10px] font-bold text-[#166534]">
                          KOT Sent
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-md bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-bold text-[#92400e]">
                          New
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#64748b]">
                      <span>AED {line.price.toFixed(2)} each</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingNoteIdx(editingNoteIdx === idx ? null : idx)
                        }
                        className="font-semibold text-[#0284c7] hover:underline"
                      >
                        {line.note ? `Note: "${line.note}"` : "+ Kitchen note"}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => changeLineQty(idx, -1)}
                      className="grid h-8 w-8 place-items-center rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-bold hover:bg-[#e2e8f0]"
                    >
                      −
                    </button>
                    <span className="min-w-6 text-center text-xs font-extrabold">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => changeLineQty(idx, 1)}
                      className="grid h-8 w-8 place-items-center rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-bold hover:bg-[#e2e8f0]"
                    >
                      +
                    </button>
                  </div>

                  <div className="w-20 text-right font-mono text-xs font-extrabold text-[#0f172a]">
                    {(line.price * line.quantity).toFixed(2)}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeLine(idx)}
                    className="grid h-7 w-7 place-items-center rounded-lg text-[#94a3b8] hover:bg-[#fef2f2] hover:text-[#dc2626]"
                    aria-label="Remove item"
                  >
                    ×
                  </button>
                </div>

                {editingNoteIdx === idx && (
                  <input
                    autoFocus
                    value={line.note || ""}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) =>
                          i === idx ? { ...l, note: e.target.value } : l,
                        ),
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setEditingNoteIdx(null);
                    }}
                    placeholder="e.g. Less spicy, No ice, Extra sauce…"
                    className="mt-2 w-full rounded-xl border border-[#bae6fd] bg-[#f0f9ff] px-3 py-1.5 text-xs"
                  />
                )}
              </div>
            ))}

            {!lines.length && (
              <div className="grid h-full min-h-[240px] place-items-center text-center">
                <div>
                  <p className="text-sm font-bold text-[#334155]">
                    Ticket is empty
                  </p>
                  <p className="mt-1 text-xs text-[#94a3b8]">
                    Tap menu items on the right to build the order.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#e2e8f0] bg-[#f8fafc] p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1">
                <span className="text-[#64748b]">Discount:</span>
                {[0, 5, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => selectDiscount(pct)}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                      discountPct === pct
                        ? "border-[#16a34a] bg-[#dcfce7] text-[#14532d]"
                        : "bg-white text-[#475569]"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <span className="text-[#64748b]">
                VAT ({vatRate}%): <strong>AED {vatAmount.toFixed(2)}</strong>
              </span>
            </div>

            <div className="mb-3 flex items-baseline justify-between border-t border-[#e2e8f0] pt-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Net Payable
              </span>
              <span className="font-display text-3xl font-extrabold text-[#0f172a]">
                <Money value={total} />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={saveOrder}
                disabled={savingOrder || !lines.length}
                className="rounded-xl bg-[#0284c7] py-3 text-white transition hover:bg-[#0369a1] disabled:opacity-40"
              >
                {savingOrder ? "Saving…" : "Save Tab"}
              </button>
              <button
                type="button"
                onClick={sendKot}
                disabled={sendingKot || !lines.length}
                className="relative rounded-xl bg-[#f59e0b] py-3 text-[#0f172a] transition hover:bg-[#d97706] disabled:opacity-40"
              >
                {sendingKot ? "Sending…" : "Send KOT"}
                {unsentCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-[#0f172a] px-1.5 py-0.5 text-[10px] text-white">
                    {unsentCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                disabled={!lines.length}
                onClick={() => {
                  if (!counterShift) {
                    setOpenFloatInput("0");
                    setShowOpenCounterModal(true);
                    return notify(
                      "Open the counter with your starting float before settling bills",
                    );
                  }
                  setPayMethod("Cash");
                  setCashTendered(total.toFixed(2));
                  setSplitCash("");
                  setShowPaymentModal(true);
                }}
                className="rounded-xl bg-[#16a34a] py-3 text-white shadow-sm transition hover:bg-[#15803d] disabled:opacity-40"
              >
                Settle Bill
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#1e293b] px-3.5 py-1.5 text-[11px] text-white/75">
            <span>Last KOT: #{latestKot?.kotNo || "—"}</span>
            <span>
              {branchName} · {registerId}
            </span>
            <span>{currentUserName}</span>
          </div>
        </section>

        {/* RIGHT: MENU TILES */}
        <section className="flex flex-col space-y-3">
          <div className="card p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("All")}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    selectedCategory === "All"
                      ? "bg-[#0f172a] text-white"
                      : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                  }`}
                >
                  All (
                  {
                    data.products.filter(
                      (p) => p.type === "menu" || p.price > 0,
                    ).length
                  }
                  )
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    style={{
                      backgroundColor:
                        selectedCategory === cat.name
                          ? cat.color || "#16a34a"
                          : undefined,
                      color:
                        selectedCategory === cat.name ? "#ffffff" : undefined,
                    }}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      selectedCategory === cat.name
                        ? "shadow-xs"
                        : "bg-[#f1f5f9] text-[#334155] hover:bg-[#e2e8f0]"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search menu item or code…"
                className="w-60 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-3 py-2 text-xs focus:border-[#16a34a] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-5">
              {filteredItems.map((item) => {
                const inTicketQty = lines
                  .filter(
                    (l) =>
                      l.productId === item.id ||
                      l.productId.startsWith(`${item.id}::`),
                  )
                  .reduce((n, l) => n + l.quantity, 0);
                const isOut = item.trackStock !== false && item.quantity <= 0;
                const hasPortions = Boolean(
                  item.portions && item.portions.length > 0,
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMenuTileTap(item)}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                      inTicketQty > 0
                        ? "border-[#22c55e] bg-[#f0fdf4]/70"
                        : isOut
                          ? "border-[#fecaca] bg-[#fff5f5]"
                          : "border-[#e2e8f0] bg-white hover:border-[#22c55e] hover:shadow-sm"
                    }`}
                  >
                    {inTicketQty > 0 && (
                      <span className="absolute right-2.5 top-2.5 grid h-6 min-w-6 place-items-center rounded-full bg-[#16a34a] px-1.5 text-[11px] font-extrabold text-white">
                        {inTicketQty}
                      </span>
                    )}
                    <div>
                      <div className="flex items-center gap-1">
                        <span className="inline-block rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                          {item.kotStation || item.category}
                        </span>
                        {hasPortions && (
                          <span className="inline-block rounded-md bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-bold text-[#92400e]">
                            Portions
                          </span>
                        )}
                      </div>
                      <div className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-[#0f172a]">
                        {item.name}
                      </div>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between border-t border-[#f1f5f9] pt-2">
                      <span className="font-mono text-sm font-extrabold text-[#15803d]">
                        {hasPortions
                          ? `From AED ${item.price.toFixed(2)}`
                          : `AED ${item.price.toFixed(2)}`}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          isOut ? "text-[#dc2626]" : "text-[#94a3b8]"
                        }`}
                      >
                        {item.trackStock === false
                          ? "Menu"
                          : isOut
                            ? "Out"
                            : `${item.quantity} left`}
                      </span>
                    </div>
                  </button>
                );
              })}

              {!filteredItems.length && (
                <div className="col-span-full py-16 text-center text-xs text-[#94a3b8]">
                  No items match this category or search.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* TABLE -> DISH PICKER MODAL */}
      {showTablePickerModal && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <div className="my-6 w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">
                  {pickerTable
                    ? `Table ${pickerTable} · Customers / Dishes`
                    : "Dining Floor Plan"}
                </p>
                <h3 className="font-display text-2xl">
                  {pickerTable
                    ? `Select Dish (${pickerTable})`
                    : "Select Table"}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {pickerTable && (
                  <button
                    type="button"
                    onClick={() => setPickerTable(null)}
                    className="secondary-button py-1.5! text-xs!"
                  >
                    ← All Tables
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPickerTable(null);
                    setShowTablePickerModal(false);
                  }}
                  className="icon-button text-lg"
                >
                  ×
                </button>
              </div>
            </div>

            {!pickerTable ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {ALL_TABLES.map((tName) => {
                  const tableOrders = getTableOrders(tName);
                  const isCurrentTable =
                    tableNo === tName && orderType === "Dining";
                  const tableTotal =
                    tableOrders.reduce((s, o) => s + o.total, 0) +
                    (isCurrentTable && !activeOpenOrderId ? total : 0);

                  return (
                    <button
                      key={tName}
                      type="button"
                      onClick={() => setPickerTable(tName)}
                      className={`flex flex-col justify-between rounded-2xl border p-3 text-left text-xs transition ${
                        isCurrentTable
                          ? "border-[#16a34a] bg-[#f0fdf4]"
                          : tableOrders.length > 0
                            ? "border-[#f59e0b] bg-[#fffbeb]"
                            : "border-[#e2e8f0] bg-[#f8fafc] hover:border-[#22c55e]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold text-[#0f172a]">
                            {tName}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-[#15803d]">
                            {tableOrders.length > 0 ||
                            (isCurrentTable && lines.length > 0)
                              ? `AED ${tableTotal.toFixed(2)}`
                              : "Free"}
                          </span>
                        </div>

                        <div className="mt-2 min-h-[78px] space-y-1">
                          {tableOrders.map((ord) => (
                            <div
                              key={ord.id}
                              className="flex items-center justify-between rounded-lg bg-white/80 px-2 py-1 text-[11px] font-semibold text-[#334155]"
                            >
                              <span>Dish {parseDishNo(ord.orderCode)}</span>
                              <span className="font-mono text-[10px] text-[#15803d]">
                                AED {ord.total.toFixed(2)}
                              </span>
                            </div>
                          ))}
                          {!tableOrders.length && (
                            <div className="pt-4 text-center text-[11px] text-[#94a3b8]">
                              No dishes
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {(() => {
                    const tableOrders = getTableOrders(pickerTable);
                    const maxDish = Math.max(
                      3,
                      ...tableOrders.map((o) => parseDishNo(o.orderCode)),
                      tableNo === pickerTable ? dishNo : 1,
                    );
                    const dishSlots = Array.from(
                      { length: maxDish },
                      (_, i) => i + 1,
                    );

                    return dishSlots.map((dNum) => {
                      const openTab = tableOrders.find(
                        (o) => parseDishNo(o.orderCode) === dNum,
                      );
                      const isCurrentDish =
                        orderType === "Dining" &&
                        tableNo === pickerTable &&
                        dishNo === dNum;
                      const dishItems = openTab
                        ? openTab.items.slice(0, 4)
                        : isCurrentDish
                          ? lines.slice(0, 4)
                          : [];

                      return (
                        <button
                          key={dNum}
                          type="button"
                          onClick={() =>
                            handleSelectTableDish(pickerTable, dNum)
                          }
                          className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left text-xs transition ${
                            isCurrentDish
                              ? "border-[#16a34a] bg-[#f0fdf4]"
                              : openTab
                                ? "border-[#f59e0b] bg-[#fffbeb]"
                                : "border-[#e2e8f0] bg-[#f8fafc] hover:border-[#22c55e]"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-extrabold text-[#0f172a]">
                                Dish {dNum}
                              </span>
                              <span className="font-mono text-[11px] font-bold text-[#15803d]">
                                {openTab
                                  ? `AED ${openTab.total.toFixed(2)}`
                                  : isCurrentDish
                                    ? `AED ${total.toFixed(2)}`
                                    : "Free"}
                              </span>
                            </div>
                            <div className="mt-2 min-h-[72px] space-y-1">
                              {dishItems.map((it, i) => (
                                <div
                                  key={`${it.productId}-${i}`}
                                  className="flex items-center justify-between truncate text-[11px] text-[#334155]"
                                >
                                  <span className="truncate">
                                    {it.quantity}× {it.name}
                                  </span>
                                  <span className="ml-1 font-mono text-[10px] text-[#64748b]">
                                    {(it.quantity * it.price).toFixed(0)}
                                  </span>
                                </div>
                              ))}
                              {!dishItems.length && (
                                <div className="pt-4 text-center text-[11px] text-[#94a3b8]">
                                  Tap to start Dish {dNum}
                                </div>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    });
                  })()}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleSelectTableDish(
                      pickerTable,
                      getNextDishNo(pickerTable),
                    )
                  }
                  className="primary-button w-full justify-center"
                >
                  + Add New Dish (Dish {getNextDishNo(pickerTable)}) on{" "}
                  {pickerTable}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SWITCH TABLE / DISH MODAL */}
      {showSwitchModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSwitchTablesSubmit}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">Dining Transfer</p>
                <h3 className="font-display text-2xl">Switch Table / Dish</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSwitchModal(false)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field-label">
                From Table
                <select
                  value={switchSourceTable}
                  onChange={(e) => {
                    const t = e.target.value;
                    setSwitchSourceTable(t);
                    const first = getTableOrders(t)[0];
                    setSwitchSourceDish(
                      first ? parseDishNo(first.orderCode) : 1,
                    );
                  }}
                >
                  {ALL_TABLES.map((tName) => (
                    <option key={tName} value={tName}>
                      {tName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                From Dish
                <select
                  value={switchSourceDish}
                  onChange={(e) => setSwitchSourceDish(Number(e.target.value))}
                >
                  {Array.from(
                    new Set([
                      1,
                      ...getTableOrders(switchSourceTable).map((o) =>
                        parseDishNo(o.orderCode),
                      ),
                      switchSourceTable === tableNo ? dishNo : 1,
                    ]),
                  )
                    .sort((a, b) => a - b)
                    .map((dNum) => (
                      <option key={dNum} value={dNum}>
                        Dish {dNum}
                      </option>
                    ))}
                </select>
              </label>

              <label className="field-label">
                To Table
                <select
                  value={switchDestTable}
                  onChange={(e) => {
                    const t = e.target.value;
                    setSwitchDestTable(t);
                    setSwitchDestDish(getNextDishNo(t));
                  }}
                >
                  {ALL_TABLES.map((tName) => (
                    <option key={tName} value={tName}>
                      {tName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                To Dish
                <input
                  type="number"
                  min={1}
                  value={switchDestDish}
                  onChange={(e) =>
                    setSwitchDestDish(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </label>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowSwitchModal(false)}
                className="secondary-button flex-1 justify-center"
              >
                Cancel
              </button>
              <button
                disabled={switchingTable}
                className="primary-button flex-1 justify-center"
              >
                {switchingTable ? "Switching…" : "Switch & Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MERGE TABLE DISHES MODAL */}
      {showMergeModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleMergeSelectedTables}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">Combine Tickets</p>
                <h3 className="font-display text-2xl">Merge Table Dishes</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            <p className="mb-2 text-xs font-semibold text-[#475569]">
              Select 2 or more open dishes ({selectedMergeKeys.length}{" "}
              selected):
            </p>

            <div className="mb-4 grid max-h-60 grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-[#e2e8f0] p-2.5 text-xs sm:grid-cols-3">
              {(() => {
                const entries: {
                  key: string;
                  label: string;
                  totalAmt: number;
                }[] = savedDiningOrders.map((ord) => {
                  const dNum = parseDishNo(ord.orderCode);
                  return {
                    key: makeDishKey(ord.tableNo || "T1", dNum),
                    label: `${ord.tableNo} · Dish ${dNum}`,
                    totalAmt: ord.total,
                  };
                });

                const currentKey = makeDishKey(tableNo, dishNo);
                if (
                  orderType === "Dining" &&
                  lines.length > 0 &&
                  !entries.some((e) => e.key === currentKey)
                ) {
                  entries.unshift({
                    key: currentKey,
                    label: `${tableNo} · Dish ${dishNo} (Current)`,
                    totalAmt: total,
                  });
                }

                if (!entries.length) {
                  return (
                    <p className="col-span-full py-6 text-center text-xs text-[#94a3b8]">
                      No open table dishes to merge.
                    </p>
                  );
                }

                return entries.map((entry) => {
                  const checked = selectedMergeKeys.includes(entry.key);
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() => toggleMergeDishSelection(entry.key)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        checked
                          ? "border-[#16a34a] bg-[#dcfce7] text-[#14532d]"
                          : "border-[#e2e8f0] bg-[#f8fafc] text-[#334155]"
                      }`}
                    >
                      <div className="font-bold">{entry.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#15803d]">
                        AED {entry.totalAmt.toFixed(2)}
                      </div>
                    </button>
                  );
                });
              })()}
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3">
              <label className="field-label">
                Target Table
                <select
                  value={mergeTargetTable}
                  onChange={(e) => setMergeTargetTable(e.target.value)}
                >
                  {ALL_TABLES.map((tName) => (
                    <option key={tName} value={tName}>
                      {tName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                Target Dish
                <input
                  type="number"
                  min={1}
                  value={mergeTargetDish}
                  onChange={(e) =>
                    setMergeTargetDish(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="secondary-button flex-1 justify-center"
              >
                Cancel
              </button>
              <button
                disabled={mergingOrder || selectedMergeKeys.length < 2}
                className="primary-button flex-1 justify-center disabled:opacity-40"
              >
                {mergingOrder ? "Merging…" : "Merge & Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* OPEN ORDERS BY CHANNEL MODAL */}
      {showOpenTablesModal && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <div className="my-6 w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">Active Orders by Channel</p>
                <h3 className="font-display text-2xl">
                  Open {openOrdersTab} Orders (
                  {openOrdersByChannel[openOrdersTab].length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOpenTablesModal(false)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[#e2e8f0] pb-3">
              {ORDER_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOpenOrdersTab(type)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    openOrdersTab === type
                      ? "bg-[#0f172a] text-white"
                      : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                  }`}
                >
                  {type} ({openOrdersByChannel[type].length})
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {openOrdersByChannel[openOrdersTab].map((ord) => (
                <div
                  key={ord.id}
                  onClick={() => recallOrder(ord)}
                  className="cursor-pointer rounded-2xl border border-[#f59e0b] bg-[#fffbeb] p-3.5 text-xs transition hover:border-[#16a34a] hover:bg-[#f0fdf4]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-[#0f172a]">
                      {ord.orderType === "Dining"
                        ? `${ord.tableNo} · Dish ${parseDishNo(ord.orderCode)}`
                        : `${ord.orderType} #${ord.billNo}`}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#15803d]">
                      AED {ord.total.toFixed(2)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#64748b]">
                    {ord.orderType === "Dining" ? (
                      <>
                        PAX {ord.pax} · {ord.items.length} items
                      </>
                    ) : (
                      <>
                        {ord.customerName || "Walk-in"}
                        {ord.customerPhone ? ` · ${ord.customerPhone}` : ""}
                        {ord.deliveryServiceBy && ord.orderType !== "Takeaway"
                          ? ` · ${ord.deliveryServiceBy}`
                          : ""}
                      </>
                    )}
                  </div>
                  <div className="mt-2 space-y-1 border-t border-[#fde68a] pt-2">
                    {ord.items.map((it, i) => (
                      <div
                        key={`${it.productId}-${i}`}
                        className="flex justify-between text-[11px] text-[#334155]"
                      >
                        <span className="truncate">
                          {it.quantity}× {it.name}
                        </span>
                        <span className="ml-1 font-mono">
                          {(it.quantity * it.price).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {!openOrdersByChannel[openOrdersTab].length && (
                <p className="col-span-full py-10 text-center text-xs text-[#94a3b8]">
                  No open {openOrdersTab.toLowerCase()} orders right now.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PORTION PICKER MODAL */}
      {portionProduct && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">Select Portion</p>
                <h3 className="font-display text-xl">{portionProduct.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPortionProduct(null)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>
            <div className="space-y-2">
              {(portionProduct.portions || []).map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => handlePortionChoice(portionProduct, pt)}
                  className="flex w-full items-center justify-between rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-xs font-bold hover:border-[#16a34a] hover:bg-[#f0fdf4]"
                >
                  <span>{pt.label}</span>
                  <span className="font-mono text-sm font-extrabold text-[#15803d]">
                    AED {pt.price.toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MORE TOOLS MODAL */}
      {showOptionsModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">Counter Operations</p>
                <h3 className="font-display text-2xl">More Tools</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOptionsModal(false)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold sm:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setShowOptionsModal(false);
                  setSwitchSourceTable(tableNo);
                  setSwitchSourceDish(dishNo);
                  const nextT = tableNo === "T1" ? "T2" : "T1";
                  setSwitchDestTable(nextT);
                  setSwitchDestDish(getNextDishNo(nextT));
                  setShowSwitchModal(true);
                }}
                className="secondary-button justify-center"
              >
                Switch Table / Dish
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOptionsModal(false);
                  setSelectedMergeKeys([]);
                  setMergeTargetTable(tableNo);
                  setMergeTargetDish(dishNo);
                  setShowMergeModal(true);
                }}
                className="secondary-button justify-center"
              >
                Merge Orders
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOptionsModal(false);
                  setOpenOrdersTab(orderType);
                  setShowOpenTablesModal(true);
                }}
                className="secondary-button justify-center"
              >
                Open Orders ({data.openOrders.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOptionsModal(false);
                  sendKot();
                }}
                className="secondary-button justify-center"
              >
                Reprint KOT
              </button>
              <button
                type="button"
                disabled={clearingKot}
                onClick={clearPendingKot}
                className="secondary-button justify-center"
              >
                {clearingKot ? "Clearing…" : "Clear Pending KOT"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (role !== "owner" && !permissions.allowSplitOrder) {
                    return notify("Split bill is disabled");
                  }
                  if (!counterShift) {
                    setShowOptionsModal(false);
                    setShowOpenCounterModal(true);
                    return notify("Open the counter first");
                  }
                  setShowOptionsModal(false);
                  setPayMethod("Split");
                  setSplitCash((total / 2).toFixed(2));
                  setShowPaymentModal(true);
                  notify(
                    `Split bill 50/50: AED ${(total / 2).toFixed(2)} each`,
                  );
                }}
                className="secondary-button justify-center"
              >
                Split Bill 50/50
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowOptionsModal(false);
                  try {
                    await openCashDrawer(hw);
                    notify("Cash drawer opened");
                  } catch (err) {
                    notify((err as Error).message || "Drawer did not respond");
                  }
                }}
                className="secondary-button justify-center"
              >
                Open Cash Drawer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT MODAL */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCheckout}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">
                  {orderType} ·{" "}
                  {orderType === "Dining"
                    ? `${tableNo} · Dish ${dishNo}`
                    : `#${billNo}`}
                </p>
                <h3 className="font-display text-2xl">
                  Settle <Money value={total} />
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            <div className="mb-4 grid grid-cols-4 gap-1.5 text-xs font-bold">
              {(["Cash", "Card", "Credit", "Split"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setPayMethod(m);
                    if (m === "Split") setSplitCash((total / 2).toFixed(2));
                  }}
                  className={`rounded-xl border py-2.5 ${
                    payMethod === m
                      ? "border-[#16a34a] bg-[#dcfce7] text-[#14532d]"
                      : "border-[#e2e8f0] text-[#475569]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {payMethod === "Cash" && (
              <div className="mb-4 space-y-2.5 rounded-2xl bg-[#f8fafc] p-3.5 text-xs">
                <label className="field-label">
                  Cash Received (AED)
                  <input
                    type="number"
                    step="0.01"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashTendered(total.toFixed(2))}
                    className="rounded-lg border bg-white px-2.5 py-1 font-bold"
                  >
                    Exact
                  </button>
                  {[50, 100, 200, 500, 1000].map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => setCashTendered(String(note))}
                      className="rounded-lg border bg-white px-2.5 py-1 font-bold"
                    >
                      {note}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between border-t border-[#e2e8f0] pt-2 font-bold text-[#166534]">
                  <span>Change to return:</span>
                  <span>AED {changeDue.toFixed(2)}</span>
                </div>
              </div>
            )}

            {payMethod === "Split" && (
              <div className="mb-4 space-y-2 rounded-2xl bg-[#f8fafc] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#15803d]">
                    50/50 Split: AED {(total / 2).toFixed(2)} each
                  </span>
                  <button
                    type="button"
                    onClick={() => setSplitCash((total / 2).toFixed(2))}
                    className="rounded-lg border bg-white px-2.5 py-1 font-bold"
                  >
                    Set 50/50
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="field-label">
                    Part 1 / Cash (AED)
                    <input
                      type="number"
                      min="0"
                      max={total}
                      step="0.01"
                      value={splitCash}
                      onChange={(e) => setSplitCash(e.target.value)}
                    />
                  </label>
                  <div className="rounded-xl bg-white p-2.5">
                    <div className="text-[10px] text-[#64748b]">
                      Part 2 / Card
                    </div>
                    <div className="mt-1 font-bold">
                      AED{" "}
                      {Math.max(
                        0,
                        total -
                          Math.min(total, Math.max(0, Number(splitCash) || 0)),
                      ).toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {payMethod === "Credit" && !customerName.trim() && (
              <p className="mb-3 text-xs font-semibold text-[#dc2626]">
                Enter customer name on the ticket before settling Credit.
              </p>
            )}

            <label className="field-label mb-4">
              Emirate (UAE VAT)
              <select
                value={emirate}
                onChange={(e) => setEmirate(e.target.value)}
              >
                {UAE_EMIRATES.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="secondary-button flex-1 justify-center"
              >
                Cancel
              </button>
              <button
                disabled={paying}
                className="primary-button flex-1 justify-center"
              >
                {paying ? "Processing…" : "Settle & Print"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RECEIPT MODAL */}
      {receipt && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-[370px] rounded-2xl bg-white p-5 shadow-2xl">
            <div className="rounded-xl border border-[#e2e8f0] bg-[#fcfcfc] p-4 font-mono text-[12px] leading-relaxed text-[#0f172a]">
              <div className="text-center">
                <div className="text-base font-bold tracking-wider">
                  {hw.shopName || "Nova POS"}
                </div>
                {receipt.branchName && (
                  <div className="text-[11px] text-[#475569]">
                    {receipt.branchName} · {receipt.registerId || "Register 01"}
                  </div>
                )}
                {hw.shopAddress && (
                  <div className="text-[11px] text-[#475569]">
                    {hw.shopAddress}
                  </div>
                )}
                {hw.shopPhone && (
                  <div className="text-[11px] text-[#475569]">
                    Tel: {hw.shopPhone}
                  </div>
                )}
                {hw.trn && (
                  <div className="text-[11px] text-[#475569]">
                    TRN: {hw.trn}
                  </div>
                )}
                <div className="mt-1 text-[11px] font-bold tracking-widest">
                  {hw.showVat ? "TAX INVOICE" : "SALES RECEIPT"}
                </div>
              </div>

              <div className="my-2.5 border-t-2 border-[#0f172a]" />

              <div className="space-y-0.5 text-[11px]">
                <div className="flex justify-between">
                  <span>Receipt #:</span>
                  <span className="font-semibold">{receipt.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Date:</span>
                  <span>{dateTime(receipt.at)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cashier:</span>
                  <span>{receipt.cashier}</span>
                </div>
                <div className="flex justify-between">
                  <span>Channel:</span>
                  <span>
                    {receipt.orderType || "Dining"}
                    {receipt.tableNo ? ` · ${receipt.tableNo}` : ""}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Payment:</span>
                  <span>{receipt.method}</span>
                </div>
              </div>

              <div className="my-2.5 border-t border-dashed border-[#94a3b8]" />

              <div className="space-y-2">
                {receipt.items.map((it, idx) => (
                  <div key={`${it.productId}-${idx}`}>
                    <div className="font-bold">{it.name}</div>
                    <div className="flex justify-between text-[11px] text-[#475569]">
                      <span>
                        {it.quantity} × {it.price.toFixed(2)}
                      </span>
                      <span className="font-medium text-[#0f172a]">
                        AED {(it.quantity * it.price).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="my-2.5 border-t border-dashed border-[#94a3b8]" />

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>AED {receipt.subtotal.toFixed(2)}</span>
                </div>
                {receipt.discount > 0 && (
                  <div className="flex justify-between">
                    <span>Discount ({receipt.discount}%):</span>
                    <span>
                      -AED {(receipt.subtotal - receipt.total).toFixed(2)}
                    </span>
                  </div>
                )}
                {hw.showVat && (
                  <div className="flex justify-between">
                    <span>VAT ({vatRate}% incl.):</span>
                    <span>AED {(receipt.vatAmount || 0).toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="my-2.5 border-t-2 border-[#0f172a]" />

              <div className="flex justify-between text-base font-bold">
                <span>TOTAL:</span>
                <span>AED {receipt.total.toFixed(2)}</span>
              </div>

              <div className="my-2.5 border-t-2 border-[#0f172a]" />

              <div className="text-center text-[11px] text-[#475569]">
                <div className="font-bold text-[#0f172a]">
                  Thank you for dining with us!
                </div>
                {hw.receiptFooter && (
                  <div className="mt-0.5">{hw.receiptFooter}</div>
                )}
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await printReceipt(receipt, hw, false);
                  } catch {
                    printBrowserReceipt(receipt);
                  }
                }}
                className="secondary-button flex-1 justify-center"
              >
                Print
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="primary-button flex-1 justify-center"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OPEN COUNTER MODAL */}
      {showOpenCounterModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleOpenCounterSubmit}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <p className="eyebrow">
                  {branchName} · {registerId}
                </p>
                <h3 className="font-display text-2xl">
                  {counterShift ? "Update Opening Float" : "Open Counter"}
                </h3>
                <p className="mt-1 text-xs text-[#64748b]">
                  Cashier: <strong>{currentUserName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOpenCounterModal(false)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            {counterShift && (
              <div className="mb-4 rounded-xl bg-[#f0fdf4] px-3.5 py-2.5 text-xs text-[#166534]">
                Opened by <strong>{counterShift.openedBy}</strong> at{" "}
                {dateTime(counterShift.openedAt)}
              </div>
            )}

            <div className="space-y-3">
              <label className="field-label">
                Opening Cash Float (AED)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  autoFocus
                  value={openFloatInput}
                  onChange={(e) => setOpenFloatInput(e.target.value)}
                  placeholder="0.00"
                />
              </label>
              <label className="field-label">
                Notes (optional)
                <input
                  value={openNotesInput}
                  onChange={(e) => setOpenNotesInput(e.target.value)}
                  placeholder="e.g. Morning shift starting cash"
                />
              </label>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowOpenCounterModal(false)}
                className="secondary-button flex-1 justify-center"
              >
                Cancel
              </button>
              <button
                disabled={openingCounter}
                className="primary-button flex-1 justify-center"
              >
                {openingCounter ? "Opening…" : "Confirm Opening"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* X-REPORT MODAL (MID-SHIFT SNAPSHOT, NO CLOSE) */}
      {showXModal &&
        (() => {
          const xStats = summarizeSales(xSales);
          const expectedDrawer =
            (counterShift?.openingFloat || 0) + xStats.cashSales;

          return (
            <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/60 p-4 backdrop-blur-sm">
              <div className="my-6 w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <p className="eyebrow">Mid-Shift Check (No Close)</p>
                    <h3 className="font-display text-2xl">
                      X-Report · {todayKey}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowXModal(false)}
                    className="icon-button text-lg"
                  >
                    ×
                  </button>
                </div>

                {canCloseFullDay && (
                  <div className="mb-3 grid grid-cols-2 rounded-xl bg-[#f1f5f9] p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setXScope("shift")}
                      className={`rounded-lg py-2 ${
                        xScope === "shift"
                          ? "bg-white text-[#0f172a] shadow-xs"
                          : "text-[#64748b]"
                      }`}
                    >
                      My Shift ({currentUserName})
                    </button>
                    <button
                      type="button"
                      onClick={() => setXScope("day")}
                      className={`rounded-lg py-2 ${
                        xScope === "day"
                          ? "bg-white text-[#0f172a] shadow-xs"
                          : "text-[#64748b]"
                      }`}
                    >
                      All Cashiers
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 rounded-2xl bg-[#f8fafc] p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Receipts</span>
                    <strong>{xStats.receiptCount}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">
                      Open Unsettled Orders
                    </span>
                    <strong>{data.openOrders.length}</strong>
                  </div>
                  <div className="my-1 border-t border-[#e2e8f0]" />
                  {ORDER_TYPES.map((ch) => (
                    <div key={ch} className="flex justify-between">
                      <span className="text-[#64748b]">
                        {ch} ({xStats.byChannel[ch].count})
                      </span>
                      <span className="font-mono">
                        <Money value={xStats.byChannel[ch].total} />
                      </span>
                    </div>
                  ))}
                  <div className="my-1 border-t border-[#e2e8f0]" />
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Cash</span>
                    <span className="font-mono">
                      <Money value={xStats.cashSales} />
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Card</span>
                    <span className="font-mono">
                      <Money value={xStats.cardSales} />
                    </span>
                  </div>
                  {xStats.splitSales > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[#64748b]">Split</span>
                      <span className="font-mono">
                        <Money value={xStats.splitSales} />
                      </span>
                    </div>
                  )}
                  {xStats.creditSales > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[#64748b]">Credit</span>
                      <span className="font-mono">
                        <Money value={xStats.creditSales} />
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">VAT (5%)</span>
                    <span className="font-mono">
                      <Money value={xStats.vatCollected} />
                    </span>
                  </div>
                  <div className="my-1 border-t border-[#e2e8f0]" />
                  <div className="flex justify-between text-sm font-bold text-[#0f172a]">
                    <span>Total Sales</span>
                    <Money value={xStats.totalSales} />
                  </div>
                  <div className="flex justify-between font-semibold text-[#166534]">
                    <span>Expected Cash in Drawer</span>
                    <Money value={expectedDrawer} />
                  </div>
                </div>

                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!xSales.length) {
                        return notify("No sales to print on X-Report");
                      }
                      const label = `${todayKey} (X · ${xScope === "shift" ? currentUserName : "All"})`;
                      try {
                        await printDailySummary(xSales, label, hw);
                        notify("X-Report sent to printer");
                      } catch {
                        printBrowserDailySummary(xSales, label, hw);
                      }
                    }}
                    className="primary-button flex-1 justify-center"
                  >
                    Print X-Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowXModal(false)}
                    className="secondary-button flex-1 justify-center"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* SEPARATE SHIFT Z-REPORT & DAY CLOSE MODAL */}
      {showZModal &&
        (() => {
          const zStats = summarizeSales(zScopedSales);
          const openFloatNum = Math.max(0, Number(zOpeningFloat) || 0);
          const paidOutNum = Math.max(0, Number(zCashPaidOut) || 0);
          const expectedCash =
            Math.round((openFloatNum + zStats.cashSales - paidOutNum) * 100) /
            100;
          const countedNum = Number(zCountedCash) || 0;
          const variance =
            zCountedCash === ""
              ? 0
              : Math.round((countedNum - expectedCash) * 100) / 100;
          const orderedReceipts = [...zScopedSales].sort((a, b) =>
            a.at.localeCompare(b.at),
          );

          async function handleSubmitZReport(e: FormEvent) {
            e.preventDefault();
            if (zScope === "day" && data.openOrders.length > 0) {
              notify(
                `Note: ${data.openOrders.length} open order(s) remain unsettled`,
              );
            }
            setClosingCounter(true);
            try {
              const res = await request("/z-reports", role, {
                method: "POST",
                body: JSON.stringify({
                  reportDate: zDate,
                  reportScope: zScope,
                  cashierName:
                    zScope === "shift" ? currentUserName : "All Cashiers",
                  registerId,
                  branchName,
                  firstReceipt: orderedReceipts[0]?.id || null,
                  lastReceipt:
                    orderedReceipts[orderedReceipts.length - 1]?.id || null,
                  receiptCount: zStats.receiptCount,
                  grossSales: zStats.grossSales,
                  discounts: zStats.discounts,
                  netTaxable: zStats.netTaxable,
                  vatCollected: zStats.vatCollected,
                  totalSales: zStats.totalSales,
                  cashSales: zStats.cashSales,
                  cardSales: zStats.cardSales + zStats.splitSales,
                  openingFloat: openFloatNum,
                  cashPaidOut: paidOutNum,
                  countedCash: countedNum,
                  notes:
                    zNotes.trim() ||
                    (zScope === "shift"
                      ? `Shift Z · ${currentUserName}`
                      : `Day Close · ${branchName}`),
                }),
              });
              onData({ ...fallback, ...res.state });
              saveCounterShift(registerId, null);
              setCounterShift(null);
              setShowZModal(false);
              setActiveZReport(res.report);
              notify(
                zScope === "shift"
                  ? `${res.report.zNumber} shift Z-Report saved (day remains open)`
                  : `${res.report.zNumber} Day Close saved`,
              );

              if (role === "owner" || permissions.printDayCloseOnClose) {
                try {
                  await printZReport(res.report, hw);
                } catch {
                  // Preview modal remains open for browser print
                }
              }
            } catch (err) {
              notify((err as Error).message);
            } finally {
              setClosingCounter(false);
            }
          }

          return (
            <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/70 p-4 backdrop-blur-sm">
              <form
                onSubmit={handleSubmitZReport}
                className="my-6 w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
              >
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <p className="eyebrow">
                      {zScope === "shift"
                        ? "Shift Handover (Does Not Close Day)"
                        : "End of Day Closeout (All Cashiers)"}
                    </p>
                    <h3 className="font-display text-2xl">
                      {zScope === "shift" ? "Shift Z-Report" : "Close Day"} ·{" "}
                      {zDate}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowZModal(false)}
                    className="icon-button text-lg"
                  >
                    ×
                  </button>
                </div>

                {zScope === "shift" && (
                  <div className="mb-3">
                    <span className="field-label">Cashier</span>
                    <div className="mt-1 flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2 text-xs font-semibold text-[#0f172a]">
                      <span>{currentUserName}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#15803d]">
                        Current login
                      </span>
                    </div>
                  </div>
                )}

                <div className="mb-4 space-y-1.5 rounded-2xl bg-[#f8fafc] p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Receipts</span>
                    <strong>{zStats.receiptCount}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Cash Sales</span>
                    <Money value={zStats.cashSales} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Card / Split Sales</span>
                    <Money value={zStats.cardSales + zStats.splitSales} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Output VAT (5%)</span>
                    <Money value={zStats.vatCollected} />
                  </div>
                  <div className="flex justify-between border-t border-[#e2e8f0] pt-1.5 text-sm font-bold">
                    <span>Total Sales</span>
                    <Money value={zStats.totalSales} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="field-label">
                    Opening Float
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={zOpeningFloat}
                      onChange={(e) => setZOpeningFloat(e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    Cash Paid Out
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={zCashPaidOut}
                      onChange={(e) => setZCashPaidOut(e.target.value)}
                    />
                  </label>
                  <label className="field-label col-span-2">
                    Actual Counted Cash in Drawer (AED)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={zCountedCash}
                      onChange={(e) => setZCountedCash(e.target.value)}
                      placeholder="Count cash and enter amount…"
                    />
                  </label>
                  <label className="field-label col-span-2">
                    Closeout Notes (optional)
                    <input
                      value={zNotes}
                      onChange={(e) => setZNotes(e.target.value)}
                      placeholder="e.g. Handed cash to manager / safe"
                    />
                  </label>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f0fdf4] px-3.5 py-2.5 text-xs">
                  <span className="text-[#475569]">
                    Expected:{" "}
                    <strong>
                      <Money value={expectedCash} />
                    </strong>
                  </span>
                  <span
                    className={`font-bold ${
                      zCountedCash === ""
                        ? "text-[#64748b]"
                        : variance === 0
                          ? "text-[#15803d]"
                          : variance > 0
                            ? "text-[#1d4ed8]"
                            : "text-[#dc2626]"
                    }`}
                  >
                    {zCountedCash === "" ? (
                      "Enter count"
                    ) : variance === 0 ? (
                      "Balanced"
                    ) : variance > 0 ? (
                      <>
                        Over: +<Money value={variance} />
                      </>
                    ) : (
                      <>
                        Short: −<Money value={Math.abs(variance)} />
                      </>
                    )}
                  </span>
                </div>

                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowZModal(false)}
                    className="secondary-button flex-1 justify-center"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={closingCounter}
                    className="primary-button flex-1 justify-center"
                  >
                    {closingCounter
                      ? "Saving…"
                      : zScope === "shift"
                        ? "Print Shift Z-Report"
                        : "Close Day & Print"}
                  </button>
                </div>
              </form>
            </div>
          );
        })()}

      {/* SAVED OFFICIAL Z-REPORT PREVIEW MODAL */}
      {activeZReport && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <p className="eyebrow">
                  {activeZReport.reportScope === "shift"
                    ? `Shift Z-Report · ${activeZReport.cashierName || activeZReport.closedBy}`
                    : "Official Day Close Z-Report"}
                </p>
                <h3 className="font-display text-2xl">
                  {activeZReport.zNumber} · {activeZReport.reportDate}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveZReport(null)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            <div className="space-y-1.5 rounded-2xl bg-[#f8fafc] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748b]">Receipts</span>
                <strong>{activeZReport.receiptCount}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Net Taxable (Ex-VAT)</span>
                <Money value={activeZReport.netTaxable} />
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Output VAT</span>
                <Money value={activeZReport.vatCollected} />
              </div>
              <div className="flex justify-between font-bold">
                <span>Total Sales</span>
                <Money value={activeZReport.totalSales} />
              </div>
              <div className="my-1 border-t border-[#e2e8f0]" />
              <div className="flex justify-between">
                <span className="text-[#64748b]">Opening Float</span>
                <Money value={activeZReport.openingFloat} />
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Cash Sales</span>
                <Money value={activeZReport.cashSales} />
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Expected Cash</span>
                <Money value={activeZReport.expectedCash} />
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Counted Cash</span>
                <Money value={activeZReport.countedCash} />
              </div>
              <div className="flex justify-between font-bold">
                <span>Cash Variance</span>
                <Money value={activeZReport.cashVariance} />
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => printBrowserZReport(activeZReport, hw)}
                className="secondary-button flex-1 justify-center"
              >
                Print / PDF
              </button>
              <button
                type="button"
                onClick={() => setActiveZReport(null)}
                className="primary-button flex-1 justify-center"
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

// ============================================================================
// OVERVIEW
// ============================================================================
function SimpleOverview({
  data,
  staffName,
  setScreen,
}: {
  data: State;
  staffName: string;
  setScreen: (s: Screen) => void;
}) {
  const firstName = staffName.split(" ")[0] || "Owner";
  const now = new Date();
  const localDateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate(),
    ).padStart(2, "0")}`;

  const [period, setPeriod] = useState<"day" | "month" | "year">("day");
  const [selectedDay, setSelectedDay] = useState(localDateKey(now));
  const [selectedMonth, setSelectedMonth] = useState(
    localDateKey(now).slice(0, 7),
  );
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [calendarOpen, setCalendarOpen] = useState(false);

  const [dayYear, dayMonth, dayDate] = selectedDay.split("-").map(Number);
  const [monthYear, monthIndex] = selectedMonth.split("-").map(Number);

  const filteredSales = data.sales.filter((sale) => {
    const date = new Date(sale.at);
    if (period === "day") {
      return (
        date.getFullYear() === dayYear &&
        date.getMonth() === dayMonth - 1 &&
        date.getDate() === dayDate
      );
    }
    if (period === "month") {
      return (
        date.getMonth() === monthIndex - 1 && date.getFullYear() === monthYear
      );
    }
    return date.getFullYear() === selectedYear;
  });

  const filteredExpenses = data.expenses.filter((expense) => {
    if (expense.status !== "approved") return false;
    const date = new Date(`${expense.date}T00:00:00`);
    if (period === "day") {
      return (
        date.getFullYear() === dayYear &&
        date.getMonth() === dayMonth - 1 &&
        date.getDate() === dayDate
      );
    }
    if (period === "month") {
      return (
        date.getMonth() === monthIndex - 1 && date.getFullYear() === monthYear
      );
    }
    return date.getFullYear() === selectedYear;
  });

  const revenue = filteredSales.reduce((n, sale) => n + sale.total, 0);
  const profit = filteredSales.reduce((n, sale) => n + (sale.profit || 0), 0);
  const cost = Math.max(0, revenue - profit);
  const operatingExpenses = filteredExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0,
  );
  const netProfit = profit - operatingExpenses;
  const units = filteredSales.reduce(
    (n, sale) => n + sale.items.reduce((x, i) => x + i.quantity, 0),
    0,
  );

  const inventoryProducts = data.products.filter((p) => p.type !== "menu");
  const low = inventoryProducts.filter((p) => p.quantity <= p.lowAt);
  const healthyProducts = inventoryProducts.length - low.length;
  const stockHealth = inventoryProducts.length
    ? Math.round((healthyProducts / inventoryProducts.length) * 100)
    : 100;

  const categories = useMemo(() => {
    const totals: Record<string, number> = {};
    filteredSales.forEach((s) =>
      s.items.forEach((i) => {
        const baseId = i.productId.split("::")[0];
        const cat =
          data.products.find((p) => p.id === i.productId || p.id === baseId)
            ?.category || "Other";
        totals[cat] = (totals[cat] || 0) + i.quantity;
      }),
    );
    return Object.entries(totals).sort((a, b) => b[1] - a[1]);
  }, [data.products, filteredSales]);

  const series = useMemo(() => {
    const revenueValues = Array(12).fill(0) as number[];
    const costValues = Array(12).fill(0) as number[];
    filteredSales.forEach((sale) => {
      const date = new Date(sale.at);
      const index =
        period === "day"
          ? Math.min(11, Math.floor(date.getHours() / 2))
          : period === "month"
            ? Math.min(11, Math.floor((date.getDate() - 1) / 3))
            : date.getMonth();
      revenueValues[index] += sale.total;
      costValues[index] += Math.max(0, sale.total - (sale.profit || 0));
    });
    return { revenue: revenueValues, cost: costValues };
  }, [filteredSales, period]);

  const seriesMax = Math.max(...series.revenue, ...series.cost, 1);
  const bars = series.revenue.map((value) =>
    value ? Math.max(12, Math.round((value / seriesMax) * 100)) : 4,
  );
  const chartPoints = (values: number[]) =>
    values
      .map(
        (value, index) =>
          `${(index / 11) * 600},${170 - (value / seriesMax) * 145}`,
      )
      .join(" ");
  const profitShare = revenue
    ? Math.max(0, Math.min(100, Math.round((profit / revenue) * 100)))
    : 0;

  const periodName =
    period === "day"
      ? new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }).format(new Date(dayYear, dayMonth - 1, dayDate))
      : period === "month"
        ? new Intl.DateTimeFormat("en-US", {
            month: "long",
            year: "numeric",
          }).format(new Date(monthYear, monthIndex - 1, 1))
        : String(selectedYear);

  const chartLabels =
    period === "day"
      ? ["12 AM", "6 AM", "12 PM", "6 PM"]
      : period === "month"
        ? ["1st", "10th", "20th", "30th"]
        : ["Jan", "Apr", "Aug", "Dec"];

  return (
    <div className="mx-auto max-w-[1400px]">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm text-[#758078]">
            {new Intl.DateTimeFormat("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            }).format(now)}
          </p>
          <h2 className="font-display text-3xl md:text-4xl">
            Good morning, {firstName}.
          </h2>
          <p className="mt-2 text-sm text-[#687168]">
            Restaurant performance for {periodName}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setCalendarOpen((open) => !open)}
              className={`secondary-button ${calendarOpen ? "border-[#22c55e] ring-2 ring-[#bbf7d0]" : ""}`}
            >
              <Icon name="calendar" /> {periodName}
            </button>
            {calendarOpen && (
              <div className="absolute right-0 top-12 z-40 w-[min(340px,calc(100vw-32px))] rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-2xl">
                <div className="mb-4">
                  <h3 className="text-sm font-bold">Choose reporting period</h3>
                </div>
                <div className="mb-4 grid grid-cols-3 rounded-xl bg-[#f1f5f9] p-1">
                  {(["day", "month", "year"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setPeriod(option)}
                      className={`rounded-lg py-2 text-xs font-semibold capitalize transition ${
                        period === option
                          ? "bg-white text-[#0f172a] shadow-sm"
                          : "text-[#64748b]"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                {period === "day" && (
                  <label className="field-label">
                    Specific date
                    <input
                      type="date"
                      value={selectedDay}
                      onChange={(event) => {
                        if (event.target.value)
                          setSelectedDay(event.target.value);
                      }}
                    />
                  </label>
                )}
                {period === "month" && (
                  <label className="field-label">
                    Specific month
                    <input
                      type="month"
                      value={selectedMonth}
                      onChange={(event) => {
                        if (event.target.value)
                          setSelectedMonth(event.target.value);
                      }}
                    />
                  </label>
                )}
                {period === "year" && (
                  <label className="field-label">
                    Specific year
                    <select
                      value={selectedYear}
                      onChange={(event) =>
                        setSelectedYear(Number(event.target.value))
                      }
                    >
                      {Array.from(
                        { length: 8 },
                        (_, index) => now.getFullYear() - index,
                      ).map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDay(localDateKey(now));
                      setSelectedMonth(localDateKey(now).slice(0, 7));
                      setSelectedYear(now.getFullYear());
                    }}
                    className="secondary-button flex-1 justify-center"
                  >
                    Current
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="primary-button flex-1 justify-center"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setScreen("cashier")}
            className="primary-button"
          >
            <Icon name="cashier" /> Open register
          </button>
        </div>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <OverviewMetric
          label={`${periodName} Revenue`}
          value={<Money value={revenue} />}
          note={`${units} items sold`}
          icon="trend"
          accent
        />
        <OverviewMetric
          label="Merchandise cost"
          value={<Money value={cost} />}
          note="Cost of goods sold"
          icon="box"
        />
        <OverviewMetric
          label="Gross profit"
          value={<Money value={profit} />}
          note={`${revenue ? Math.round((profit / revenue) * 100) : 0}% margin`}
          icon="dashboard"
        />
        <OverviewMetric
          label="Operating expenses"
          value={<Money value={operatingExpenses} />}
          note={`${filteredExpenses.length} recorded`}
          icon="expenses"
          warning={operatingExpenses > profit && operatingExpenses > 0}
        />
        <OverviewMetric
          label="Net operating profit"
          value={<Money value={netProfit} />}
          note="After operating expenses"
          icon="trend"
          warning={netProfit < 0}
        />
        <OverviewMetric
          label="Transactions"
          value={`${filteredSales.length}`}
          note={`Average ${moneyText(filteredSales.length ? revenue / filteredSales.length : 0)}`}
          icon="cashier"
        />
        <OverviewMetric
          label="Low stock"
          value={`${low.length}`}
          note={`${data.openOrders.length} open orders`}
          icon="bell"
          warning={low.length > 0}
        />
        <div className="card relative overflow-hidden p-5">
          <div className="mb-5 flex items-start justify-between">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#f0fdf4] text-[#16a34a]">
              <Icon name="inventory" />
            </div>
            <span
              className={`badge ${stockHealth >= 80 ? "success" : stockHealth >= 50 ? "purple" : "danger"}`}
            >
              {stockHealth >= 80
                ? "Healthy"
                : stockHealth >= 50
                  ? "Watch"
                  : "Action needed"}
            </span>
          </div>
          <p className="text-xs font-medium text-[#7a827b]">Stock health</p>
          <div className="mt-1 font-display text-[30px]">{stockHealth}%</div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#e2e8f0]">
            <div
              className={`h-full rounded-full transition-all ${
                stockHealth >= 80
                  ? "bg-[#22c55e]"
                  : stockHealth >= 50
                    ? "bg-[#eab308]"
                    : "bg-[#ef4444]"
              }`}
              style={{ width: `${stockHealth}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[#64748b]">
            {healthyProducts} of {inventoryProducts.length} inventory items
            above reorder level
          </p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_.85fr]">
        <section className="card p-5 md:p-6">
          <div className="mb-7 flex items-start justify-between">
            <div>
              <h3 className="section-title">Sales rhythm</h3>
              <p className="mt-1 text-xs text-[#7c847e]">
                Revenue across {periodName.toLowerCase()}
              </p>
            </div>
            <span className="badge success">{periodName}</span>
          </div>
          <div className="relative flex h-[220px] items-end gap-2 border-b border-[#e2e8f0] px-2 pt-5">
            <div className="absolute inset-x-0 top-1/4 border-t border-dashed border-[#e5e8e1]" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#e5e8e1]" />
            {bars.map((h, i) => (
              <div
                key={i}
                className="group relative z-10 flex h-full flex-1 items-end"
              >
                <div
                  style={{ height: `${h}%` }}
                  className={`w-full rounded-t-md transition-all group-hover:opacity-80 ${i === 10 ? "bg-[#22c55e]" : "bg-[#15803d]"}`}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-[#929990]">
            {chartLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </section>

        <section className="card p-5 md:p-6">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h3 className="section-title">Revenue composition</h3>
              <p className="mt-1 text-xs text-[#7c847e]">
                Profit versus merchandise cost
              </p>
            </div>
            <span className="badge success">{periodName}</span>
          </div>
          <div className="flex flex-col items-center justify-center py-1">
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="52"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="14"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="52"
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={`${profitShare * 3.267} 326.7`}
                />
              </svg>
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="font-display text-3xl">{profitShare}%</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                    Margin
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 grid w-full grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#f0fdf4] p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] text-[#64748b]">
                  <span className="h-2 w-2 rounded-full bg-[#22c55e]" /> Gross
                  profit
                </div>
                <div className="font-semibold">
                  <Money value={profit} />
                </div>
              </div>
              <div className="rounded-xl bg-[#f8fafc] p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] text-[#64748b]">
                  <span className="h-2 w-2 rounded-full bg-[#cbd5e1]" /> Item
                  cost
                </div>
                <div className="font-semibold">
                  <Money value={cost} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="card p-5 md:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="section-title">Revenue and cost trend</h3>
              <p className="mt-1 text-xs text-[#7c847e]">
                Financial movement for {periodName.toLowerCase()}
              </p>
            </div>
            <div className="flex gap-3 text-[10px] font-semibold text-[#64748b]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#22c55e]" /> Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#94a3b8]" /> Cost
              </span>
            </div>
          </div>
          <div className="relative h-[220px]">
            <svg
              viewBox="0 0 600 180"
              preserveAspectRatio="none"
              className="h-full w-full overflow-visible"
              aria-label="Revenue and cost line chart"
            >
              {[25, 75, 125, 170].map((y) => (
                <line
                  key={y}
                  x1="0"
                  x2="600"
                  y1={y}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="5 5"
                />
              ))}
              <polyline
                points={chartPoints(series.cost)}
                fill="none"
                stroke="#94a3b8"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={chartPoints(series.revenue)}
                fill="none"
                stroke="#22c55e"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {series.revenue.map((value, index) =>
                value ? (
                  <circle
                    key={index}
                    cx={(index / 11) * 600}
                    cy={170 - (value / seriesMax) * 145}
                    r="4"
                    fill="white"
                    stroke="#16a34a"
                    strokeWidth="3"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null,
              )}
            </svg>
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-[#929990]">
            {chartLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </section>

        <section className="card p-5 md:p-6">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h3 className="section-title">Top categories</h3>
              <p className="mt-1 text-xs text-[#7c847e]">
                Horizontal bar comparison
              </p>
            </div>
            <Icon name="inventory" size={18} />
          </div>
          {categories.length ? (
            <div className="space-y-5">
              {categories.slice(0, 4).map(([name, count], index) => (
                <div key={name}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="font-medium">{name}</span>
                    <span className="text-[#7c847e]">{count} sold</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[#edf0ea]">
                    <div
                      className={`h-full rounded-full ${index === 0 ? "bg-[#22c55e]" : "bg-[#16a34a]"}`}
                      style={{
                        width: `${Math.max(18, (count / Number(categories[0][1])) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid h-[210px] place-items-center text-center">
              <div>
                <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-[#f1f5f9] text-[#94a3b8]">
                  <Icon name="inventory" />
                </div>
                <p className="text-sm font-semibold">No category sales</p>
                <p className="mt-1 text-xs text-[#94a3b8]">
                  Choose another reporting period.
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-[#e2e8f0] p-5 md:px-6">
            <div>
              <h3 className="section-title">Recent sales</h3>
              <p className="mt-1 text-xs text-[#7c847e]">
                Live from the register
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScreen("history")}
              className="text-button"
            >
              View history <Icon name="arrow" size={14} />
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Time</th>
                  <th>Cashier</th>
                  <th>Payment</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.slice(0, 5).map((s) => (
                  <tr key={s.id}>
                    <td className="font-semibold">{s.id}</td>
                    <td>{dateTime(s.at)}</td>
                    <td>{s.cashier}</td>
                    <td>
                      <span className="badge">{s.method}</span>
                    </td>
                    <td className="text-right font-semibold">
                      <Money value={s.total} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function OverviewMetric({
  label,
  value,
  note,
  icon,
  accent,
  warning,
}: {
  label: string;
  value: React.ReactNode;
  note: string;
  icon: string;
  accent?: boolean;
  warning?: boolean;
}) {
  return (
    <div
      className={`card relative overflow-hidden p-5 ${accent ? "bg-[#166534] text-white" : ""}`}
    >
      <div
        className={`mb-7 grid h-10 w-10 place-items-center rounded-xl ${accent ? "bg-[#22c55e] text-[#166534]" : warning ? "bg-[#fce6dd] text-[#c05c39]" : "bg-[#f1f5f9] text-[#166534]"}`}
      >
        <Icon name={icon} />
      </div>
      <p
        className={`text-xs font-medium ${accent ? "text-white/55" : "text-[#7a827b]"}`}
      >
        {label}
      </p>
      <div className="mt-1 font-display text-[30px]">{value}</div>
      <p
        className={`mt-1 text-[11px] ${accent ? "text-[#22c55e]" : warning ? "text-[#c05c39]" : "text-[#6b756d]"}`}
      >
        {note}
      </p>
      {accent && (
        <div className="absolute -bottom-8 -right-5 h-28 w-28 rounded-full border-[18px] border-white/5" />
      )}
    </div>
  );
}

// ============================================================================
// SUPPORTING SCREENS (RECEIVING -> INVENTORY ONLY, SEPARATED FROM MENU)
// ============================================================================
function CategoriesPage({ notify }: { notify: (s: string) => void }) {
  const [cats, setCats] = useState<CategoryGroup[]>(() => loadCategories());
  const [name, setName] = useState("");

  function addCat(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const next = [
      ...cats,
      {
        id: `cat-${Date.now()}`,
        name: name.trim(),
        subcategories: [],
        color: "#16a34a",
      },
    ];
    setCats(next);
    saveCategories(next);
    setName("");
    notify("Category added");
  }

  return (
    <div className="mx-auto max-w-[900px] space-y-4">
      <form onSubmit={addCat} className="card flex gap-2 p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category…"
          className="flex-1 rounded-xl border border-[#cbd5e1] px-3 py-2 text-sm"
        />
        <button className="primary-button">Add Category</button>
      </form>
      <div className="card overflow-hidden">
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Subcategories</th>
            </tr>
          </thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.id}>
                <td className="font-semibold">{c.name}</td>
                <td className="text-xs text-[#64748b]">
                  {c.subcategories.join(", ") || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Receiving({
  data,
  role,
  branchName,
  onData,
  notify,
}: {
  data: State;
  role: Role;
  branchName: string;
  onData: (d: State) => void;
  notify: (s: string) => void;
}) {
  const [form, setForm] = useState({
    merchantId: data.merchants[0]?.id || "",
    invoiceNumber: "",
    name: "",
    category: "Stock Materials",
    unit: "pcs",
    supplierItemcode: "",
    quantity: "10",
    cost: "",
    price: "0",
    barcode: `SM-${Date.now().toString().slice(-7)}`,
    kotStation: "Bar",
  });
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.name || !Number(form.cost)) {
      return notify("Enter inventory item name and cost");
    }
    setSaving(true);
    try {
      const next = await request("/receiving", role, {
        method: "POST",
        body: JSON.stringify({
          ...form,
          type: "ingredient",
          trackStock: true,
          price: Number(form.price) || 0,
          branchName,
        }),
      });
      onData({ ...fallback, ...next });
      setForm({
        ...form,
        name: "",
        cost: "",
        price: "0",
        invoiceNumber: "",
        barcode: `SM-${Date.now().toString().slice(-7)}`,
      });
      notify("Inventory stock recorded");
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-2xl space-y-4 p-6">
      <div>
        <p className="eyebrow">
          Inventory Receiving · Drinks & Stock Materials
        </p>
        <h2 className="font-display text-2xl">Receive Inventory Stock</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field-label sm:col-span-2">
          Item Name
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Water Bottle 500ml, Coca-Cola, Beef, Cooking Oil…"
          />
        </label>
        <label className="field-label">
          Category
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="Stock Materials">Stock Materials</option>
            {loadCategories().map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Supplier / Merchant
          <select
            value={form.merchantId}
            onChange={(e) => setForm({ ...form, merchantId: e.target.value })}
          >
            <option value="">None</option>
            {data.merchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Invoice #
          <input
            value={form.invoiceNumber}
            onChange={(e) =>
              setForm({ ...form, invoiceNumber: e.target.value })
            }
            placeholder="Optional"
          />
        </label>
        <label className="field-label">
          Quantity
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          />
        </label>
        <label className="field-label">
          Unit
          <input
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
            placeholder="pcs, bottle, kg, box…"
          />
        </label>
        <label className="field-label">
          Unit Cost (AED)
          <input
            type="number"
            step="0.01"
            required
            value={form.cost}
            onChange={(e) => setForm({ ...form, cost: e.target.value })}
            placeholder="0.00"
          />
        </label>
        <label className="field-label sm:col-span-2">
          Selling Price (AED · leave 0 for kitchen-only raw stock)
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            placeholder="0.00"
          />
        </label>
      </div>
      <button disabled={saving} className="primary-button">
        {saving ? "Saving…" : "Record Inventory Stock"}
      </button>
    </form>
  );
}

function Inventory({
  data,
  role,
  permissions,
}: {
  data: State;
  role: Role;
  permissions: StaffPermissions;
}) {
  const [search, setSearch] = useState("");
  const showCost =
    role === "owner" ||
    permissions.showCostOnPriceCheck ||
    permissions.viewFinancials;
  const rows = data.products.filter(
    (p) =>
      p.type !== "menu" &&
      `${p.name} ${p.category} ${p.barcode}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  return (
    <div className="card mx-auto max-w-[1300px] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#e2e8f0] p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search inventory items…"
          className="w-72 rounded-xl border border-[#cbd5e1] px-3 py-1.5 text-xs"
        />
        <span className="badge">{rows.length} inventory items</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Stock</th>
              {showCost && <th className="text-right">Cost</th>}
              <th className="text-right">Selling Price</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="font-semibold">{p.name}</td>
                <td>{p.category}</td>
                <td className="text-xs">
                  {p.quantity} {p.unit || ""}
                </td>
                {showCost && (
                  <td className="text-right font-mono text-xs">
                    {p.cost != null ? p.cost.toFixed(2) : "—"}
                  </td>
                )}
                <td className="text-right font-semibold">
                  {p.price > 0 ? <Money value={p.price} /> : "—"}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td
                  colSpan={showCost ? 5 : 4}
                  className="p-8 text-center text-xs text-[#94a3b8]"
                >
                  No received inventory items yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Expenses({
  data,
  role,
  onData,
  notify,
}: {
  data: State;
  role: Role;
  onData: (d: State) => void;
  notify: (s: string) => void;
}) {
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");

  async function addExp(e: FormEvent) {
    e.preventDefault();
    if (!desc.trim() || !Number(amount)) return;
    const res = await request("/expenses", role, {
      method: "POST",
      body: JSON.stringify({
        description: desc,
        category: "Operating",
        amount: Number(amount),
        method: "Cash",
        expenseType: "indirect",
      }),
    });
    onData({ ...fallback, ...res.state });
    setDesc("");
    setAmount("");
    notify("Expense recorded");
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-4">
      <form onSubmit={addExp} className="card flex flex-wrap gap-2 p-4">
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Expense description…"
          className="min-w-[220px] flex-1 rounded-xl border border-[#cbd5e1] px-3 py-2 text-xs"
        />
        <input
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount (AED)"
          className="w-36 rounded-xl border border-[#cbd5e1] px-3 py-2 text-xs"
        />
        <button className="primary-button">Record Expense</button>
      </form>
      <div className="card overflow-hidden">
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Date</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.expenses.map((ex) => (
              <tr key={ex.id}>
                <td className="font-semibold">{ex.description}</td>
                <td className="text-xs">{ex.date}</td>
                <td className="text-right font-semibold">
                  <Money value={ex.amount} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Merchants({
  data,
  role,
  onData,
  notify,
}: {
  data: State;
  role: Role;
  onData: (d: State) => void;
  notify: (s: string) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  async function addM(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const res = await request("/merchants", role, {
      method: "POST",
      body: JSON.stringify({ name, contact: name, phone }),
    });
    onData({ ...fallback, ...res.state });
    setName("");
    setPhone("");
    notify("Supplier added");
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-4">
      <form onSubmit={addM} className="card flex flex-wrap gap-2 p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Supplier name…"
          className="min-w-[200px] flex-1 rounded-xl border border-[#cbd5e1] px-3 py-2 text-xs"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone…"
          className="w-44 rounded-xl border border-[#cbd5e1] px-3 py-2 text-xs"
        />
        <button className="primary-button">Add Supplier</button>
      </form>
      <div className="card overflow-hidden">
        <table>
          <thead>
            <tr>
              <th>Supplier</th>
              <th>Phone</th>
              <th className="text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {data.merchants.map((m) => (
              <tr key={m.id}>
                <td className="font-semibold">{m.name}</td>
                <td className="text-xs">{m.phone}</td>
                <td className="text-right font-semibold">
                  <Money value={m.balance} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ActivityHistory({ data }: { data: State }) {
  return (
    <div className="card mx-auto max-w-[1200px] overflow-hidden">
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Event</th>
            <th>Actor</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {data.history.map((h) => (
            <tr key={h.id}>
              <td>
                <span className="badge">{h.type}</span>
              </td>
              <td>
                <div className="font-semibold">{h.title}</div>
                <div className="text-xs text-[#64748b]">{h.detail}</div>
              </td>
              <td className="text-xs">{h.actor || "System"}</td>
              <td className="text-right font-semibold">
                {h.amount ? <Money value={h.amount} /> : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HardwareSetup({
  registerId,
  branchName,
  onRegisterChange,
  onBranchChange,
  notify,
}: {
  registerId: string;
  branchName: string;
  onRegisterChange: (r: string) => void;
  onBranchChange: (b: string) => void;
  notify: (s: string) => void;
}) {
  const [hw, setHw] = useState<HardwareSettings>(() => loadHardwareSettings());
  return (
    <div className="card mx-auto max-w-2xl space-y-4 p-6">
      <h2 className="font-display text-2xl">
        Register, Branch & Printer Setup
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field-label">
          Register ID
          <input
            value={registerId}
            onChange={(e) => onRegisterChange(e.target.value)}
          />
        </label>
        <label className="field-label">
          Branch / Counter
          <input
            value={branchName}
            onChange={(e) => onBranchChange(e.target.value)}
          />
        </label>
        <label className="field-label">
          Receipt Printer
          <input
            value={hw.receiptPrinter}
            onChange={(e) => setHw({ ...hw, receiptPrinter: e.target.value })}
          />
        </label>
        <label className="field-label">
          KOT / Label Printer
          <input
            value={hw.labelPrinter}
            onChange={(e) => setHw({ ...hw, labelPrinter: e.target.value })}
          />
        </label>
      </div>
      <button
        type="button"
        onClick={() => {
          saveHardwareSettings(hw);
          notify("Hardware settings saved");
        }}
        className="primary-button"
      >
        Save Settings
      </button>
    </div>
  );
}

function SessionControl({
  staff,
  role,
  onSwitch,
  onSignOut,
}: {
  staff: Pick<StaffMember, "name" | "username" | "role">;
  role: Role;
  onSwitch: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="card mx-auto max-w-md space-y-4 p-6">
      <h2 className="font-display text-2xl">{staff.name}</h2>
      <p className="text-xs uppercase text-[#64748b]">Role: {role}</p>
      <div className="flex gap-2">
        <button
          onClick={onSwitch}
          className="primary-button flex-1 justify-center"
        >
          Switch Account
        </button>
        <button
          onClick={onSignOut}
          className="secondary-button flex-1 justify-center"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}

function StaffAccounts({
  data,
  role,
  onData,
  notify,
}: {
  data: State;
  role: Role;
  onData: (d: State) => void;
  notify: (s: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<Role>("cashier");
  const [perms, setPerms] = useState<
    StaffPermissions & { allowDiscount?: boolean }
  >(() => ({
    ...defaultPermissionsForRole("cashier"),
    allowDiscount: true,
  }));
  const [creds, setCreds] = useState<{
    username: string;
    temporaryPin: string;
  } | null>(null);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [editPerms, setEditPerms] = useState<
    StaffPermissions & { allowDiscount?: boolean }
  >(() => ({
    ...defaultPermissionsForRole("cashier"),
    allowDiscount: true,
  }));

  const permissionToggles: {
    key: keyof (StaffPermissions & { allowDiscount?: boolean });
    label: string;
  }[] = [
    { key: "allowDeleteSavedItem", label: "Allow Delete (Saved Order Item)" },
    { key: "allowChangeItemRate", label: "Allow Change Item Rate" },
    { key: "allowItemRateDecrease", label: "Allow Item Rate Decrease" },
    { key: "allowChangeItemQty", label: "Allow Change Item Quantity" },
    { key: "allowDiscount", label: "Allow Discount" },
    {
      key: "allowCancelPendingOrder",
      label: "Allow Cancel Pending Order List",
    },
    { key: "cancelOrder" as any, label: "Cancel Order" },
    { key: "allowSalesReturn", label: "Allow Sales Return" },
    { key: "allowTakeBillCopy", label: "Allow Take Bill Copy" },
    { key: "allowEditBill", label: "Allow Edit Bill" },
    { key: "allowOpenCashDrawer", label: "Allow Open Cash Drawer" },
    { key: "allowClearPunchedItems", label: "Allow Clear Punched Items" },
    { key: "allowSplitOrder", label: "Allow Split Order" },
    { key: "showCostOnPos", label: "Show Cost on POS" },
    { key: "showCostOnPriceCheck", label: "Show Cost on Price Check" },
    { key: "showXReportOnPos", label: "Show X-Report on POS" },
    { key: "showZReportOnPos", label: "Show Z-Report on POS" },
    { key: "showDashboardOnPos", label: "Show Dashboard on POS" },
    {
      key: "printDayCloseOnClose",
      label: "Print Day Close Report While Closing Day",
    },
  ];

  async function createStaff(e: FormEvent) {
    e.preventDefault();
    try {
      const normalized = {
        ...perms,
        allowCancelOrder: Boolean(
          (perms as any).cancelOrder ?? perms.allowCancelOrder,
        ),
        maxDiscountPercent: perms.allowDiscount
          ? Number(perms.maxDiscountPercent) || 0
          : 0,
        maxDiscountAmount: perms.allowDiscount
          ? Number(perms.maxDiscountAmount) || 0
          : 0,
      };
      const res = await request("/staff", role, {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          role: newRole,
          permissions: normalized,
        }),
      });
      onData({ ...fallback, ...res.state });
      setCreds(res.credentials);
      setName("");
      setEmail("");
      notify("Staff account created");
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function saveEditPermissions(e: FormEvent) {
    e.preventDefault();
    if (!editingMember) return;
    try {
      const normalized = {
        ...editPerms,
        allowCancelOrder: Boolean(
          (editPerms as any).cancelOrder ?? editPerms.allowCancelOrder,
        ),
        maxDiscountPercent: editPerms.allowDiscount
          ? Number(editPerms.maxDiscountPercent) || 0
          : 0,
        maxDiscountAmount: editPerms.allowDiscount
          ? Number(editPerms.maxDiscountAmount) || 0
          : 0,
      };
      const res = await request(
        `/staff/${editingMember.id}/permissions`,
        role,
        {
          method: "PUT",
          body: JSON.stringify({ permissions: normalized }),
        },
      );
      onData({ ...fallback, ...res.state });
      setEditingMember(null);
      notify(`Updated permissions for ${editingMember.name}`);
    } catch (err) {
      notify((err as Error).message);
    }
  }

  return (
    <div className="mx-auto grid max-w-[1350px] gap-5 lg:grid-cols-[1fr_540px]">
      <div className="card overflow-hidden">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Status</th>
              <th className="text-right">Access</th>
            </tr>
          </thead>
          <tbody>
            {data.staff.map((m) => (
              <tr key={m.id}>
                <td className="font-semibold">{m.name}</td>
                <td className="capitalize">{m.role}</td>
                <td>{m.status}</td>
                <td className="text-right">
                  {m.role !== "owner" && (
                    <button
                      type="button"
                      onClick={() => {
                        const base = normalizePermissions(
                          m.role,
                          m.permissions,
                        );
                        setEditingMember(m);
                        setEditPerms({
                          ...base,
                          cancelOrder: base.allowCancelOrder,
                          allowDiscount:
                            (m.permissions as any)?.allowDiscount ??
                            base.maxDiscountPercent > 0,
                        } as any);
                      }}
                      className="rounded-lg border border-[#cbd5e1] bg-white px-2.5 py-1 text-xs font-bold hover:bg-[#f1f5f9]"
                    >
                      Edit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={createStaff} className="card space-y-4 p-5">
        <h3 className="font-display text-xl">POS Special Permissions</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="field-label">
            Name
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="field-label">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        </div>

        <label className="field-label">
          Role Preset
          <select
            value={newRole}
            onChange={(e) => {
              const r = e.target.value as Role;
              const base = defaultPermissionsForRole(r);
              setNewRole(r);
              setPerms({
                ...base,
                cancelOrder: base.allowCancelOrder,
                allowDiscount: base.maxDiscountPercent > 0,
              } as any);
            }}
          >
            <option value="cashier">Cashier</option>
            <option value="waiter">Waiter</option>
            <option value="delivery">Delivery</option>
            <option value="manager">Manager</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="field-label">
            Maximum Allowed Discount Amount
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={!perms.allowDiscount}
              value={perms.maxDiscountAmount}
              onChange={(e) =>
                setPerms({
                  ...perms,
                  maxDiscountAmount: Number(e.target.value),
                })
              }
            />
          </label>
          <label className="field-label">
            Maximum Allowed Discount (%)
            <input
              type="number"
              min="0"
              max="100"
              disabled={!perms.allowDiscount}
              value={perms.maxDiscountPercent}
              onChange={(e) =>
                setPerms({
                  ...perms,
                  maxDiscountPercent: Number(e.target.value),
                })
              }
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs sm:grid-cols-2">
          {permissionToggles.map((t) => (
            <label key={t.key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean((perms as any)[t.key])}
                onChange={(e) =>
                  setPerms({ ...perms, [t.key]: e.target.checked })
                }
              />
              <span>{t.label}</span>
            </label>
          ))}
        </div>

        <button className="primary-button w-full justify-center">
          Create Account
        </button>

        {creds && (
          <div className="rounded-xl bg-[#f0fdf4] p-3 text-xs text-[#166534]">
            Login: <strong>{creds.username}</strong> · Temp Pass:{" "}
            <strong className="font-mono">{creds.temporaryPin}</strong>
          </div>
        )}
      </form>

      {editingMember && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={saveEditPermissions}
            className="my-6 w-full max-w-2xl space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">POS Special Permissions</p>
                <h3 className="font-display text-2xl">{editingMember.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="icon-button text-lg"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="field-label">
                Maximum Allowed Discount Amount
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={!editPerms.allowDiscount}
                  value={editPerms.maxDiscountAmount}
                  onChange={(e) =>
                    setEditPerms({
                      ...editPerms,
                      maxDiscountAmount: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="field-label">
                Maximum Allowed Discount (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  disabled={!editPerms.allowDiscount}
                  value={editPerms.maxDiscountPercent}
                  onChange={(e) =>
                    setEditPerms({
                      ...editPerms,
                      maxDiscountPercent: Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs sm:grid-cols-2">
              {permissionToggles.map((t) => (
                <label key={t.key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean((editPerms as any)[t.key])}
                    onChange={(e) =>
                      setEditPerms({
                        ...editPerms,
                        [t.key]: e.target.checked,
                      })
                    }
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="secondary-button flex-1 justify-center"
              >
                Cancel
              </button>
              <button className="primary-button flex-1 justify-center">
                Save Permissions
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// BRAND-STYLED SPLIT LOGIN PAGE (NOVA POS)
// ============================================================================
function LoginPage({
  toast,
  notify,
  onLogin,
}: {
  toast: string;
  notify: (s: string) => void;
  onLogin: (r: { state: State; user: StaffMember }) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSigningIn(true);
    try {
      const res = await request("/login", "cashier", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onLogin(res);
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8fafc] p-4 md:p-8">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#22c55e]/15 blur-3xl" />

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#e2e8f0] bg-white shadow-2xl md:grid-cols-[420px_1fr]">
        <div className="flex flex-col justify-between bg-gradient-to-b from-[#166534] to-[#1e293b] p-7 text-white md:p-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#86efac]">
              <span>Nova POS</span>
              <span className="text-white/40">·</span>
              <span className="text-white">Fidel Lounge</span>
            </div>
            <h1 className="mt-5 font-display text-3xl leading-tight md:text-4xl">
              Simplify management with our dashboard
            </h1>
            <p className="mt-3 text-xs leading-relaxed text-white/75 sm:text-sm">
              Manage dining tables, KOT stations, menu portions, stock
              materials, and live reports from one workspace.
            </p>
          </div>
        </div>

        <form
          onSubmit={submit}
          className="flex flex-col justify-center p-7 sm:p-10 md:px-12"
        >
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 flex items-center justify-center gap-2.5">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#16a34a] text-white shadow-xs">
                  <Icon name="trend" size={19} />
                </div>
                <div className="text-left">
                  <div className="font-display text-2xl font-bold leading-none text-[#0f172a]">
                    Nova POS
                  </div>
                  <div className="mt-1 text-[11px] font-bold uppercase tracking-[.16em] text-[#15803d]">
                    Fidel Lounge
                  </div>
                </div>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0f172a]">
                Welcome Back
              </h2>
              <p className="mt-1 text-xs text-[#64748b]">
                Please Login to your account
              </p>
            </div>

            <div className="space-y-3.5">
              <div>
                <input
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-sm text-[#0f172a] placeholder-[#94a3b8] focus:border-[#16a34a] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 pr-14 text-sm text-[#0f172a] placeholder-[#94a3b8] focus:border-[#16a34a] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 text-xs font-bold text-[#64748b] hover:text-[#166534]"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      notify(
                        "Ask your administrator to reset your password in Staff or Supabase Auth",
                      )
                    }
                    className="text-[11px] font-semibold text-[#64748b] hover:text-[#166534]"
                  >
                    Forgot Password
                  </button>
                </div>
              </div>
            </div>

            <button
              disabled={signingIn}
              className="mt-3 w-full rounded-xl bg-[#166534] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#15803d] disabled:opacity-50"
            >
              {signingIn ? "Logging in…" : "Login"}
            </button>

            {toast && (
              <p className="mt-3 rounded-xl bg-[#fef2f2] px-3 py-2 text-center text-xs font-semibold text-[#dc2626]">
                {toast}
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
function StaffLogin({
  onClose,
  onLogin,
  notify,
}: {
  onClose: () => void;
  onLogin: (r: { state: State; user: StaffMember }) => void;
  notify: (s: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await request("/login", "cashier", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onLogin(res);
    } catch (err) {
      notify((err as Error).message);
    }
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/70 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-3xl bg-white p-6"
      >
        <h3 className="font-display text-2xl">Switch Staff</h3>
        <div className="mt-4 space-y-3">
          <label className="field-label">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="field-label">
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="secondary-button flex-1 justify-center"
          >
            Cancel
          </button>
          <button className="primary-button flex-1 justify-center">
            Switch
          </button>
        </div>
      </form>
    </div>
  );
}
