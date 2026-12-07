import { dialog, ipcMain, shell } from 'electron';
import { UserRole } from '@prisma/client';
import { ZodError, type ZodType, type ZodTypeDef } from 'zod';
import {
  adjustStockSchema,
  createCashClosingSchema,
  createProductSchema,
  createSaleSchema,
  createUserSchema,
  generatePdfSchema,
  importExcelRowsSchema,
  importExcelSchema,
  listInventoryLogsSchema,
  listLimitSchema,
  listProductsSchema,
  listSalesSchema,
  loginSchema,
  previewPricingSchema,
  saleIdSchema,
  setParallelRateSchema,
  updateConfigSchema,
  updateProductPricingSchema,
  voidSaleSchema,
} from '../../shared/schemas';
import { IPC_CHANNELS, type ApiResponse, type SessionUser } from '../../shared/types';
import { getAnalyticsDashboard } from '../services/analytics.service';
import { listAuditLogs } from '../services/audit.service';
import {
  AuthError,
  createUser,
  getCurrentSession,
  listUsers,
  login,
  logout,
  requireAuth,
} from '../services/auth.service';
import {
  createCashClosing,
  getOpenCashClosingSummary,
  listCashClosings,
} from '../services/cash-closing.service';
import {
  getOrCreateAppConfig,
  setParallelRate,
  syncOfficialBcvRate,
  updateAppConfig,
} from '../services/config.service';
import {
  importProductRows,
  importProductsFromExcel,
  parseExcelWorkbookFile,
} from '../services/excel-import.service';
import { previewProductPricing } from '../services/finance.service';
import {
  adjustProductStock,
  createProduct,
  getInventoryValuation,
  listInventoryLogs,
  listProducts,
  updateProductPricing,
} from '../services/inventory.service';
import { generateDeliveryNotePdf } from '../services/pdf.service';
import { createSale, getSaleById, listSales, voidSale } from '../services/sales.service';

interface SecureHandlerOptions<TInput, TOutput> {
  channel: string;
  schema?: ZodType<TInput, ZodTypeDef, unknown>;
  auth?: 'PUBLIC' | 'AUTHENTICATED' | UserRole[];
  handler: (input: TInput, session: SessionUser | null) => Promise<TOutput>;
}

/**
 * Envoltorio Zero Trust para IPC:
 * 1. Verifica sesión y roles (RBAC) en proceso principal.
 * 2. Valida estrictamente el payload con Zod ANTES de tocar Prisma.
 * 3. Devuelve respuestas uniformes sin filtrar trazas internas.
 */
function registerSecureIpc<TInput, TOutput>(options: SecureHandlerOptions<TInput, TOutput>): void {
  ipcMain.handle(options.channel, async (_event, rawPayload: unknown): Promise<ApiResponse<TOutput>> => {
    try {
      let session: SessionUser | null = getCurrentSession();
      if (options.auth === 'AUTHENTICATED') {
        session = requireAuth();
      } else if (Array.isArray(options.auth)) {
        session = requireAuth(options.auth);
      }

      const parsedInput = options.schema ? options.schema.parse(rawPayload) : (rawPayload as TInput);
      const data = await options.handler(parsedInput, session);
      return { ok: true, data };
    } catch (error) {
      if (error instanceof ZodError) {
        const message = error.issues
          .map((i) => `${i.path.join('.') || 'payload'}: ${i.message}`)
          .join('; ');
        return { ok: false, error: `Datos inválidos: ${message}`, code: 'VALIDATION_ERROR' };
      }
      if (error instanceof AuthError) {
        return { ok: false, error: error.message, code: error.code };
      }
      const message = error instanceof Error ? error.message : 'Error interno del sistema.';
      return { ok: false, error: message, code: 'INTERNAL_ERROR' };
    }
  });
}

export function registerIpcHandlers(): void {
  // --- AUTH ---
  registerSecureIpc({
    channel: IPC_CHANNELS.AUTH_LOGIN,
    schema: loginSchema,
    auth: 'PUBLIC',
    handler: async (input) => login(input.username, input.password),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.AUTH_LOGOUT,
    auth: 'PUBLIC',
    handler: async () => {
      await logout();
      return null;
    },
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.AUTH_ME,
    auth: 'PUBLIC',
    handler: async () => getCurrentSession(),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.AUTH_CREATE_USER,
    schema: createUserSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => createUser(input, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.AUTH_LIST_USERS,
    auth: [UserRole.ADMIN],
    handler: async () => listUsers(),
  });

  // --- CONFIG & TASAS ---
  registerSecureIpc({
    channel: IPC_CHANNELS.CONFIG_GET,
    auth: 'AUTHENTICATED',
    handler: async () => getOrCreateAppConfig(),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.CONFIG_UPDATE,
    schema: updateConfigSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => updateAppConfig(input, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.RATES_SYNC_BCV,
    auth: [UserRole.ADMIN],
    handler: async (_input, session) => syncOfficialBcvRate(session ?? undefined),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.RATES_SET_PARALLEL,
    schema: setParallelRateSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => setParallelRate(input.parallelRate, session!),
  });

  // --- PRODUCTOS E INVENTARIO ---
  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_LIST,
    schema: listProductsSchema,
    auth: 'AUTHENTICATED',
    handler: async (input, session) => listProducts(input, session?.role ?? 'CASHIER'),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_CREATE,
    schema: createProductSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => createProduct(input, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_UPDATE_PRICING,
    schema: updateProductPricingSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => updateProductPricing(input, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_ADJUST_STOCK,
    schema: adjustStockSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => adjustProductStock(input, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_PREVIEW_PRICING,
    schema: previewPricingSchema,
    auth: 'AUTHENTICATED',
    handler: async (input) => {
      const config = await getOrCreateAppConfig();
      return previewProductPricing({
        realCostUsd: input.realCostUsd,
        bcvRate: config.bcvRate,
        parallelRate: config.parallelRate,
        priceCurrency: input.priceCurrency,
        manualPriceBs: input.manualPriceBs,
        manualPriceUsd: input.manualPriceUsd,
      });
    },
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_IMPORT_EXCEL,
    schema: importExcelSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => importProductsFromExcel(input.filePath, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_PICK_PARSE_EXCEL,
    auth: [UserRole.ADMIN],
    handler: async () => {
      const result = await dialog.showOpenDialog({
        title: 'Seleccionar archivo Excel o CSV de proveedores',
        properties: ['openFile'],
        filters: [
          { name: 'Hojas de cálculo', extensions: ['xlsx', 'xls', 'csv'] },
        ],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }
      return parseExcelWorkbookFile(result.filePaths[0]);
    },
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.PRODUCTS_IMPORT_ROWS,
    schema: importExcelRowsSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => importProductRows(input.rows, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.INVENTORY_VALUATION,
    auth: [UserRole.ADMIN],
    handler: async () => getInventoryValuation(),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.INVENTORY_LOGS,
    schema: listInventoryLogsSchema,
    auth: [UserRole.ADMIN],
    handler: async (input) => listInventoryLogs(input),
  });

  // --- VENTAS Y NOTA DE ENTREGA PDF ---
  registerSecureIpc({
    channel: IPC_CHANNELS.SALES_CREATE,
    schema: createSaleSchema,
    auth: 'AUTHENTICATED',
    handler: async (input, session) => createSale(input, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.SALES_LIST,
    schema: listSalesSchema,
    auth: 'AUTHENTICATED',
    handler: async (input) => listSales(input),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.SALES_GET,
    schema: saleIdSchema,
    auth: 'AUTHENTICATED',
    handler: async (input) => getSaleById(input.saleId),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.SALES_VOID,
    schema: voidSaleSchema,
    auth: [UserRole.ADMIN],
    handler: async (input, session) => voidSale(input.saleId, input.reason, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.SALES_GENERATE_PDF,
    schema: generatePdfSchema,
    auth: 'AUTHENTICATED',
    handler: async (input) => {
      const generated = await generateDeliveryNotePdf(input.saleId, input.outputPath);
      if (input.openAfterGenerate) {
        await shell.openPath(generated.filePath);
      }
      return generated;
    },
  });

  // --- CIERRE DE CAJA ---
  registerSecureIpc({
    channel: IPC_CHANNELS.CASH_CLOSING_OPEN_SUMMARY,
    auth: 'AUTHENTICATED',
    handler: async () => getOpenCashClosingSummary(),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.CASH_CLOSING_CREATE,
    schema: createCashClosingSchema,
    auth: 'AUTHENTICATED',
    handler: async (input, session) => createCashClosing(input, session!),
  });

  registerSecureIpc({
    channel: IPC_CHANNELS.CASH_CLOSING_LIST,
    schema: listLimitSchema,
    auth: [UserRole.ADMIN],
    handler: async (input) => listCashClosings(input?.limit),
  });

  // --- PANEL ANALÍTICO (SOLO ADMIN) ---
  registerSecureIpc({
    channel: IPC_CHANNELS.ANALYTICS_DASHBOARD,
    auth: [UserRole.ADMIN],
    handler: async () => getAnalyticsDashboard(),
  });

  // --- AUDITORÍA ---
  registerSecureIpc({
    channel: IPC_CHANNELS.AUDIT_LIST,
    schema: listLimitSchema,
    auth: [UserRole.ADMIN],
    handler: async (input) => listAuditLogs(input?.limit),
  });
}
