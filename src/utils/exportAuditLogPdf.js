import { jsPDF } from 'jspdf';

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('es-AR');
};

const asText = (value) => (value === null || value === undefined || value === '' ? '-' : String(value));

export const createAuditLogPdf = (events) => {
  if (!Array.isArray(events) || events.length === 0) {
    throw new Error('No hay registros para exportar.');
  }

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const columnWidths = [35, 36, 39, 50, contentWidth - 160];
  const columnTitles = ['FECHA', 'REALIZÓ', 'USUARIO', 'ACCIÓN', 'DETALLES'];
  const exportedAt = formatDate(new Date());
  const headerRowHeight = 9;

  pdf.setProperties({
    title: 'Trazabilidad administrativa - Plataforma DYB',
    subject: 'Historial de acciones administrativas',
  });

  const drawPageHeader = () => {
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, pageWidth, 31, 'F');
    pdf.setFillColor(37, 99, 235);
    pdf.rect(0, 31, pageWidth, 2, 'F');

    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(19);
    pdf.text('DYB', margin, 14);
    pdf.setFontSize(13);
    pdf.text('Trazabilidad administrativa', margin, 23);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text(`Exportado: ${exportedAt}`, pageWidth - margin, 17, { align: 'right' });

    pdf.setTextColor(51, 65, 85);
    pdf.setFontSize(9);
    pdf.text(`${events.length} registros recientes · Las contraseñas no se incluyen en este informe.`, margin, 40);

    const headerY = 45;
    pdf.setFillColor(37, 99, 235);
    pdf.roundedRect(margin, headerY, contentWidth, headerRowHeight, 1.5, 1.5, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);

    let x = margin;
    columnTitles.forEach((title, index) => {
      pdf.text(title, x + 3, headerY + 6);
      x += columnWidths[index];
    });

    return headerY + headerRowHeight;
  };

  let y = drawPageHeader();
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);

  events.forEach((event, index) => {
    const row = [
      formatDate(event.createdAt),
      asText(event.actorUsername),
      asText(event.targetUsername || 'Usuario eliminado'),
      asText(event.actionLabel || event.action),
      asText(event.detailsText),
    ];
    const wrappedCells = row.map((text, cellIndex) => (
      pdf.splitTextToSize(text, columnWidths[cellIndex] - 6)
    ));
    const lineCount = Math.max(...wrappedCells.map((lines) => lines.length));
    const rowHeight = Math.max(14, lineCount * 4.2 + 6);

    if (y + rowHeight > pageHeight - margin - 8) {
      pdf.addPage();
      y = drawPageHeader();
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
    }

    pdf.setFillColor(...(index % 2 === 0 ? [248, 250, 252] : [255, 255, 255]));
    pdf.setDrawColor(226, 232, 240);
    pdf.rect(margin, y, contentWidth, rowHeight, 'FD');

    let x = margin;
    wrappedCells.forEach((lines, cellIndex) => {
      if (cellIndex > 0) {
        pdf.line(x, y, x, y + rowHeight);
      }
      pdf.setTextColor(cellIndex === 3 ? 30 : 51, cellIndex === 3 ? 41 : 65, cellIndex === 3 ? 59 : 85);
      pdf.text(lines, x + 3, y + 5, { lineHeightFactor: 1.15 });
      x += columnWidths[cellIndex];
    });

    y += rowHeight;
  });

  const totalPages = pdf.getNumberOfPages();
  for (let currentPage = 1; currentPage <= totalPages; currentPage += 1) {
    pdf.setPage(currentPage);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Página ${currentPage} de ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  return pdf;
};

export const exportAuditLogPdf = (events) => {
  const pdf = createAuditLogPdf(events);
  const fileDate = new Date().toISOString().slice(0, 10);
  pdf.save(`trazabilidad-administrativa_${fileDate}.pdf`);
};
