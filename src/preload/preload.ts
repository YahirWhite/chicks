import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS, type ChiksApi } from '../shared/types';

/**
 * Zero Trust Preload Bridge:
 * - contextIsolation: true, nodeIntegration: false, sandbox: true
 * - NEVER exposes ipcRenderer directly.
 * - Exposes only explicit, allow-listed, typed API methods.
 */
const chiksApi: ChiksApi = {
  auth: {
    login: (payload) => ipcRenderer.invoke(IPC_CHANNELS.AUTH_LOGIN, payload),
    logout: () => ipcRenderer.invoke(IPC_CHANNELS.AUTH_LOGOUT),
    me: () => ipcRenderer.invoke(IPC_CHANNELS.AUTH_ME),
    createUser: (payload) => ipcRenderer.invoke(IPC_CHANNELS.AUTH_CREATE_USER, payload),
    listUsers: () => ipcRenderer.invoke(IPC_CHANNELS.AUTH_LIST_USERS),
  },
  config: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.CONFIG_GET),
    update: (payload) => ipcRenderer.invoke(IPC_CHANNELS.CONFIG_UPDATE, payload),
    syncBcvRate: () => ipcRenderer.invoke(IPC_CHANNELS.RATES_SYNC_BCV),
    setParallelRate: (payload) => ipcRenderer.invoke(IPC_CHANNELS.RATES_SET_PARALLEL, payload),
  },
  products: {
    list: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_LIST, payload),
    create: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_CREATE, payload),
    updatePricing: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_UPDATE_PRICING, payload),
    adjustStock: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_ADJUST_STOCK, payload),
    previewPricing: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_PREVIEW_PRICING, payload),
    importExcel: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_IMPORT_EXCEL, payload),
    pickAndParseExcel: () => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_PICK_PARSE_EXCEL),
    importRows: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PRODUCTS_IMPORT_ROWS, payload),
  },
  inventory: {
    getValuation: () => ipcRenderer.invoke(IPC_CHANNELS.INVENTORY_VALUATION),
    listLogs: (payload) => ipcRenderer.invoke(IPC_CHANNELS.INVENTORY_LOGS, payload),
  },
  sales: {
    create: (payload) => ipcRenderer.invoke(IPC_CHANNELS.SALES_CREATE, payload),
    list: (payload) => ipcRenderer.invoke(IPC_CHANNELS.SALES_LIST, payload),
    get: (payload) => ipcRenderer.invoke(IPC_CHANNELS.SALES_GET, payload),
    voidSale: (payload) => ipcRenderer.invoke(IPC_CHANNELS.SALES_VOID, payload),
    generateDeliveryNotePdf: (payload) =>
      ipcRenderer.invoke(IPC_CHANNELS.SALES_GENERATE_PDF, payload),
  },
  cashClosing: {
    getOpenSummary: () => ipcRenderer.invoke(IPC_CHANNELS.CASH_CLOSING_OPEN_SUMMARY),
    create: (payload) => ipcRenderer.invoke(IPC_CHANNELS.CASH_CLOSING_CREATE, payload),
    list: (payload) => ipcRenderer.invoke(IPC_CHANNELS.CASH_CLOSING_LIST, payload),
  },
  analytics: {
    getDashboard: () => ipcRenderer.invoke(IPC_CHANNELS.ANALYTICS_DASHBOARD),
  },
  audit: {
    list: (payload) => ipcRenderer.invoke(IPC_CHANNELS.AUDIT_LIST, payload),
  },
};

contextBridge.exposeInMainWorld('chiksApi', chiksApi);
