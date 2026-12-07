import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { getPrisma } from '../db/prisma';
import { getOrCreateAppConfig } from './config.service';
import { toExact2 } from './finance.service';

function fmt2(value: number): string {
  return toExact2(value).toFixed(2);
}

/**
 * Genera la Nota de Entrega en PDF con los datos confirmados de Grupo Chiks 2026, C.A.
 * Omite RIF e Instagram si aún no han sido configurados en AppConfig.
 */
export async function generateDeliveryNotePdf(
  saleId: string,
  outputPath?: string,
): Promise<{ filePath: string }> {
  const db = getPrisma();
  const [config, sale] = await Promise.all([
    getOrCreateAppConfig(),
    db.sale.findUnique({
      where: { id: saleId },
      include: {
        user: { select: { fullName: true, username: true } },
        items: true,
        payments: true,
      },
    }),
  ]);

  if (!sale) {
    throw new Error('Venta no encontrada para generar la Nota de Entrega.');
  }

  const targetDir = outputPath
    ? path.dirname(outputPath)
    : path.join(os.tmpdir(), 'chiks-pos-notas');
  fs.mkdirSync(targetDir, { recursive: true });

  const filePath = outputPath ?? path.join(targetDir, `NotaEntrega-${sale.invoiceNumber}.pdf`);

  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const stream = fs.createWriteStream(filePath);

    stream.on('finish', resolve);
    stream.on('error', reject);
    doc.on('error', reject);

    doc.pipe(stream);

    // Encabezado comercial / fiscal
    doc.fontSize(16).font('Helvetica-Bold').text(config.companyName, { align: 'center' });
    doc.moveDown(0.2);
    doc.fontSize(10).font('Helvetica');

    if (config.rif && config.rif.trim().length > 0) {
      doc.text(`RIF: ${config.rif}`, { align: 'center' });
    }
    doc.text(config.address, { align: 'center' });
    doc.text(`Teléfono: ${config.phone}`, { align: 'center' });
    if (config.instagram && config.instagram.trim().length > 0) {
      doc.text(`Instagram: ${config.instagram}`, { align: 'center' });
    }

    doc.moveDown(0.8);
    doc.fontSize(13).font('Helvetica-Bold').text(`NOTA DE ENTREGA N° ${sale.invoiceNumber}`, {
      align: 'center',
    });
    doc.moveDown(0.6);

    // Metadatos de venta
    doc.fontSize(9.5).font('Helvetica');
    doc.text(`Fecha: ${sale.createdAt.toLocaleString('es-VE')}`);
    doc.text(`Atendido por: ${sale.user.fullName} (${sale.user.username})`);
    if (sale.customerName) {
      doc.text(
        `Cliente: ${sale.customerName}${sale.customerDoc ? ` | Doc: ${sale.customerDoc}` : ''}`,
      );
    }
    if (sale.customerPhone) {
      doc.text(`Teléfono Cliente: ${sale.customerPhone}`);
    }
    doc.text(
      `Tasa BCV congelada: Bs. ${fmt2(Number(sale.bcvRateAtSale))} / USD` +
        (sale.isWholesale ? '   |   Modalidad: VENTA AL MAYOR' : ''),
    );

    doc.moveDown(0.8);

    // Tabla de ítems
    const tableTop = doc.y;
    doc.font('Helvetica-Bold').fontSize(9);
    doc.text('SKU', 45, tableTop, { width: 70 });
    doc.text('Descripción', 120, tableTop, { width: 175 });
    doc.text('Cant.', 300, tableTop, { width: 35, align: 'right' });
    doc.text('P.U. (USD)', 340, tableTop, { width: 65, align: 'right' });
    doc.text('Total USD', 410, tableTop, { width: 65, align: 'right' });
    doc.text('Total Bs.', 480, tableTop, { width: 70, align: 'right' });

    doc
      .moveTo(45, tableTop + 14)
      .lineTo(550, tableTop + 14)
      .stroke();

    let y = tableTop + 20;
    doc.font('Helvetica').fontSize(9);

    for (const item of sale.items) {
      doc.text(item.sku, 45, y, { width: 70 });
      doc.text(item.productName, 120, y, { width: 175 });
      doc.text(String(item.quantity), 300, y, { width: 35, align: 'right' });
      doc.text(`$${fmt2(Number(item.unitPriceUsd))}`, 340, y, { width: 65, align: 'right' });
      doc.text(`$${fmt2(Number(item.lineTotalUsd))}`, 410, y, { width: 65, align: 'right' });
      doc.text(`Bs. ${fmt2(Number(item.lineTotalBs))}`, 480, y, { width: 70, align: 'right' });
      y += 18;
    }

    doc.moveTo(45, y + 4).lineTo(550, y + 4).stroke();
    y += 14;

    // Totales exactos a 2 decimales
    doc.font('Helvetica').fontSize(10);
    doc.text(`Subtotal USD: $${fmt2(Number(sale.subtotalUsd))}`, 340, y, {
      width: 210,
      align: 'right',
    });
    y += 15;
    if (Number(sale.discountUsd) > 0) {
      doc.text(`Descuento USD: -$${fmt2(Number(sale.discountUsd))}`, 340, y, {
        width: 210,
        align: 'right',
      });
      y += 15;
    }
    doc.font('Helvetica-Bold').fontSize(11);
    doc.text(`TOTAL USD: $${fmt2(Number(sale.totalUsd))}`, 340, y, {
      width: 210,
      align: 'right',
    });
    y += 16;
    doc.text(`TOTAL BS.: Bs. ${fmt2(Number(sale.totalBs))}`, 340, y, {
      width: 210,
      align: 'right',
    });

    y += 28;
    doc.font('Helvetica-Bold').fontSize(10).text('Desglose de Pagos:', 45, y);
    y += 15;
    doc.font('Helvetica').fontSize(9);

    for (const payment of sale.payments) {
      const refText = payment.reference ? ` | Ref: ${payment.reference}` : '';
      doc.text(
        `- ${payment.method} (${payment.currency}): ${fmt2(Number(payment.amountOriginal))} ${payment.currency} ` +
          `[Eq. $${fmt2(Number(payment.amountUsd))} / Bs. ${fmt2(Number(payment.amountBs))}]${refText}`,
        45,
        y,
      );
      y += 14;
    }

    if (sale.notes) {
      y += 12;
      doc.font('Helvetica-Oblique').fontSize(9).text(`Notas: ${sale.notes}`, 45, y);
    }

    doc.end();
  });

  return { filePath };
}
