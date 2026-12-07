export type UserRole = 'ADMIN' | 'CASHIER';
export type PriceCurrency = 'BS_BCV' | 'USD';
export type SaleStatus = 'COMPLETED' | 'VOIDED';
export type PaymentMethod =
  | 'EFECTIVO'
  | 'BINANCE'
  | 'PAGO_MOVIL'
  | 'PUNTO_DE_VENTA'
  | 'CREDITO'
  | 'BIOPAGO';
export type PaymentCurrency = 'USD' | 'BS';
export type AuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
}

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export interface AppConfigDTO {
  id: string;
  companyName: string;
  rif: string | null;
  address: string;
  phone: string;
  instagram: string | null;
  bcvRate: number;
  bcvRateUpdatedAt: string | null;
  parallelRate: number;
  parallelRateUpdatedAt: string | null;
  wholesaleEnabled: boolean;
  wholesaleMinUnits: number;
  wholesaleMinAmountUsd: number;
  wholesaleRequireBoth: boolean;
}

export interface ProductPricingPreview {
  realCostUsd: number;
  bcvRate: number;
  parallelRate: number;
  baseCostBcvUsd: number;
  baseCostBs: number;
  salePriceBs: number | null;
  salePriceUsdBcv: number | null;
  salePriceUsdReal: number | null;
  netProfitBs: number | null;
  netProfitBcvUsd: number | null;
  netProfitRealUsd: number | null;
  marginPercentBcv: number | null;
}

export interface ProductDTO {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  brand: string | null;
  description: string | null;
  category: string | null;
  promoTag: string | null;
  isCombo: boolean;
  isActive: boolean;
  stock: number;
  minStock: number;
  realCostUsd: number | null;
  priceCurrency: PriceCurrency;
  manualPriceBs: number | null;
  manualPriceUsd: number | null;
  wholesalePriceBs: number | null;
  wholesalePriceUsd: number | null;
  comboItems?: Array<{
    id: string;
    componentProductId: string;
    quantity: number;
    componentProduct: {
      id: string;
      sku: string;
      name: string;
      stock: number;
      realCostUsd: number | null;
    };
  }>;
  pricing: ProductPricingPreview | null;
}

export interface InventoryValuationReport {
  generatedAt: string;
  bcvRate: number;
  parallelRate: number;
  totalActiveSkus: number;
  totalUnitsInStock: number;
  /** a) Inventario a Costo Real Pagado (USD) */
  realPaidCostUsd: number;
  /** b) Inventario a Costo Base BCV convertido a USD */
  bcvBaseCostUsd: number;
  /** c) Inventario a Precio de Venta Proyectado (USD) */
  projectedSaleValueUsd: number;
  /** Ganancia bruta proyectada sobre Costo Base BCV (USD) */
  projectedProfitOverBcvUsd: number;
  /** Ganancia proyectada sobre Costo Real Pagado (USD) */
  projectedProfitOverRealUsd: number;
}

export interface ExcelImportSummary {
  batchId: string;
  createdCount: number;
  updatedCount: number;
  totalUnitsAdded: number;
  errors: Array<{ row: number; sku?: string; message: string }>;
}

export interface ParsedExcelRowDTO {
  sku: string;
  name: string;
  brand: string;
  category: string;
  stock: number;
  realCostUsd: number;
  manualPriceBs?: number;
  manualPriceUsd?: number;
}

export interface ParsedExcelWorkbookDTO {
  fileName: string;
  sheets: Record<string, ParsedExcelRowDTO[]>;
}

export interface OpenCashClosingSummaryDTO {
  salesCount: number;
  totalSalesUsd: number;
  totalSalesBs: number;
  byMethod: Array<{
    method: PaymentMethod;
    txCount: number;
    amountUsd: number;
    amountBs: number;
  }>;
}

export interface AnalyticsDashboardDTO {
  valuation: InventoryValuationReport;
  weeklySalesUsd: number;
  weeklyProfitUsd: number;
  salesEvolution: Array<{
    day: string;
    usd: number;
    profit: number;
  }>;
  brandDistribution: Array<{
    name: string;
    share: number;
    amountUsd: number;
  }>;
}

export const IPC_CHANNELS = {
  AUTH_LOGIN: 'auth:login',
  AUTH_LOGOUT: 'auth:logout',
  AUTH_ME: 'auth:me',
  AUTH_CREATE_USER: 'auth:createUser',
  AUTH_LIST_USERS: 'auth:listUsers',

  CONFIG_GET: 'config:get',
  CONFIG_UPDATE: 'config:update',
  RATES_SYNC_BCV: 'rates:syncBcv',
  RATES_SET_PARALLEL: 'rates:setParallel',

  PRODUCTS_LIST: 'products:list',
  PRODUCTS_CREATE: 'products:create',
  PRODUCTS_UPDATE_PRICING: 'products:updatePricing',
  PRODUCTS_ADJUST_STOCK: 'products:adjustStock',
  PRODUCTS_PREVIEW_PRICING: 'products:previewPricing',
  PRODUCTS_IMPORT_EXCEL: 'products:importExcel',
  PRODUCTS_PICK_PARSE_EXCEL: 'products:pickAndParseExcel',
  PRODUCTS_IMPORT_ROWS: 'products:importRows',

  INVENTORY_VALUATION: 'inventory:valuation',
  INVENTORY_LOGS: 'inventory:logs',

  SALES_CREATE: 'sales:create',
  SALES_LIST: 'sales:list',
  SALES_GET: 'sales:get',
  SALES_VOID: 'sales:void',
  SALES_GENERATE_PDF: 'sales:generatePdf',

  CASH_CLOSING_OPEN_SUMMARY: 'cashClosing:openSummary',
  CASH_CLOSING_CREATE: 'cashClosing:create',
  CASH_CLOSING_LIST: 'cashClosing:list',

  ANALYTICS_DASHBOARD: 'analytics:dashboard',

  AUDIT_LIST: 'audit:list',
} as const;

export interface ChiksApi {
  auth: {
    login: (payload: { username: string; password: string }) => Promise<ApiResponse<SessionUser>>;
    logout: () => Promise<ApiResponse<null>>;
    me: () => Promise<ApiResponse<SessionUser | null>>;
    createUser: (payload: {
      username: string;
      fullName: string;
      password: string;
      role: UserRole;
    }) => Promise<ApiResponse<SessionUser>>;
    listUsers: () => Promise<ApiResponse<SessionUser[]>>;
  };
  config: {
    get: () => Promise<ApiResponse<AppConfigDTO>>;
    update: (
      payload: Partial<Omit<AppConfigDTO, 'id' | 'bcvRateUpdatedAt' | 'parallelRateUpdatedAt'>>,
    ) => Promise<ApiResponse<AppConfigDTO>>;
    syncBcvRate: () => Promise<ApiResponse<{ bcvRate: number; updatedAt: string }>>;
    setParallelRate: (payload: { parallelRate: number }) => Promise<ApiResponse<AppConfigDTO>>;
  };
  products: {
    list: (payload?: { search?: string; includeInactive?: boolean }) => Promise<ApiResponse<ProductDTO[]>>;
    create: (payload: unknown) => Promise<ApiResponse<ProductDTO>>;
    updatePricing: (payload: unknown) => Promise<ApiResponse<unknown>>;
    adjustStock: (payload: unknown) => Promise<ApiResponse<unknown>>;
    previewPricing: (payload: {
      realCostUsd: number;
      manualPriceBs?: number;
      manualPriceUsd?: number;
      priceCurrency?: PriceCurrency;
    }) => Promise<ApiResponse<ProductPricingPreview>>;
    importExcel: (payload: { filePath: string }) => Promise<ApiResponse<ExcelImportSummary>>;
    pickAndParseExcel: () => Promise<ApiResponse<ParsedExcelWorkbookDTO | null>>;
    importRows: (payload: {
      rows: Array<{
        sku: string;
        name: string;
        brand?: string;
        category?: string;
        stock: number;
        realCostUsd: number;
        manualPriceBs?: number;
        manualPriceUsd?: number;
      }>;
    }) => Promise<ApiResponse<ExcelImportSummary>>;
  };
  inventory: {
    getValuation: () => Promise<ApiResponse<InventoryValuationReport>>;
    listLogs: (payload?: { productId?: string; limit?: number }) => Promise<ApiResponse<unknown[]>>;
  };
  sales: {
    create: (payload: unknown) => Promise<ApiResponse<{
      id: string;
      invoiceNumber: string;
      totalUsd: number;
      totalBs: number;
      bcvRateAtSale: number;
      createdAt: string;
    }>>;
    list: (payload?: { limit?: number; status?: SaleStatus }) => Promise<ApiResponse<unknown[]>>;
    get: (payload: { saleId: string }) => Promise<ApiResponse<unknown>>;
    voidSale: (payload: { saleId: string; reason: string }) => Promise<ApiResponse<unknown>>;
    generateDeliveryNotePdf: (payload: {
      saleId: string;
      outputPath?: string;
      openAfterGenerate?: boolean;
    }) => Promise<ApiResponse<{ filePath: string }>>;
  };
  cashClosing: {
    getOpenSummary: () => Promise<ApiResponse<OpenCashClosingSummaryDTO>>;
    create: (payload: {
      declaredCashUsd: number;
      declaredCashBs: number;
      notes?: string;
    }) => Promise<ApiResponse<unknown>>;
    list: (payload?: { limit?: number }) => Promise<ApiResponse<unknown[]>>;
  };
  analytics: {
    getDashboard: () => Promise<ApiResponse<AnalyticsDashboardDTO>>;
  };
  audit: {
    list: (payload?: { limit?: number }) => Promise<ApiResponse<unknown[]>>;
  };
}
