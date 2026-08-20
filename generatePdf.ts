import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface PdfItem {
  productName: string;
  quantity: number;
  unitSalePrice: string;
  totalSalePrice: string;
}

export interface PdfData {
  ocNumber: string;
  clientQuotationRef?: string;
  clientName?: string;
  clientCnpj?: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  buyerName: string;
  deliveryDate?: string;
  paymentMethod?: string;
  notes?: string;
  items: PdfItem[];
  totalSale: number;
  supplierName?: string;
  paymentCondition?: string;
  deliveryDays?: string;
}

// Carrega uma imagem de URL e retorna como base64 dataURL
async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateQuotationPDF(data: PdfData): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const FOOTER_H = 26;
  const date = new Date().toLocaleDateString("pt-BR");

  // ── Helper: desenha rodapé institucional numa página ──────────────────────
  const drawFooter = (pageNum: number) => {
    const ph = doc.internal.pageSize.getHeight();
    const pw = doc.internal.pageSize.getWidth();
    doc.setFillColor(15, 28, 60);
    doc.rect(0, ph - FOOTER_H, pw, FOOTER_H, "F");
    doc.setFillColor(201, 168, 76);
    doc.rect(0, ph - FOOTER_H, pw, 1.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("ALTPREST Distribuidora Farmacêutica e Hospitalar", pw / 2, ph - FOOTER_H + 7, { align: "center" });
    doc.setTextColor(180, 195, 220);
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "normal");
    doc.text("CNPJ: 07.830.549/0001-52   ·   Tel: (21) 99841-6424   ·   altprestcompras@gmail.com", pw / 2, ph - FOOTER_H + 13, { align: "center" });
    doc.text("Av. das Américas, 2480, Bloco 2, Sala 120 Térreo — Lead Américas Business — Barra da Tijuca, RJ", pw / 2, ph - FOOTER_H + 19, { align: "center" });
    doc.setTextColor(180, 195, 220);
    doc.setFontSize(7);
    doc.text(`Pág. ${pageNum}`, pw - margin, ph - FOOTER_H + 13, { align: "right" });
  };

  // ── Cabeçalho ─────────────────────────────────────────────────────────────
  doc.setFillColor(15, 28, 60);
  doc.rect(0, 0, pageWidth, 46, "F");
  doc.setFillColor(201, 168, 76);
  doc.rect(0, 46, pageWidth, 1.5, "F");

  // Logo / nome empresa
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("ALTPREST", margin, 22);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(180, 195, 220);
  doc.text("Distribuidora Farmacêutica e Hospitalar", margin, 30);
  doc.text("CNPJ: 07.830.549/0001-52", margin, 37);

  // Badge cotação
  doc.setFillColor(201, 168, 76);
  doc.roundedRect(pageWidth - margin - 50, 14, 48, 20, 3, 3, "F");
  doc.setTextColor(15, 28, 60);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("COTAÇÃO", pageWidth - margin - 26, 21, { align: "center" });
  doc.setFontSize(10);
  doc.text(data.ocNumber, pageWidth - margin - 26, 29, { align: "center" });

  let y = 56;

  // Data emissão
  doc.setTextColor(107, 114, 128);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Emitida em: ${date}   ·   Válida por 15 dias úteis`, margin, y);
  y += 8;

  // ── Blocos Cliente / Detalhes ─────────────────────────────────────────────
  const halfW = (contentWidth - 6) / 2;
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(margin, y, halfW, 46, 2, 2, "FD");
  doc.setTextColor(107, 114, 128);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("CLIENTE", margin + 4, y + 7);
  doc.setDrawColor(201, 168, 76);
  doc.line(margin + 4, y + 9, margin + halfW - 4, y + 9);
  doc.setTextColor(15, 28, 60);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  const clientNameLines = doc.splitTextToSize(data.clientName ?? "", halfW - 8);
  doc.text(clientNameLines, margin + 4, y + 15);
  let clientY = y + 15 + clientNameLines.length * 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(75, 85, 99);
  if (data.clientCnpj) { doc.text(`CNPJ: ${data.clientCnpj}`, margin + 4, clientY); clientY += 5; }
  if (data.clientAddress) {
    const addrLines = doc.splitTextToSize(data.clientAddress, halfW - 8);
    doc.text(addrLines, margin + 4, clientY);
  }
  if (data.clientPhone) { doc.text(`Tel: ${data.clientPhone}`, margin + 4, clientY); }

  // Bloco direito
  const detailsX = margin + halfW + 6;
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(detailsX, y, halfW, 46, 2, 2, "FD");
  doc.setTextColor(107, 114, 128);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("DETALHES DA COTAÇÃO", detailsX + 4, y + 7);
  doc.setDrawColor(201, 168, 76);
  doc.line(detailsX + 4, y + 9, detailsX + halfW - 4, y + 9);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(75, 85, 99);
  let detY = y + 15;
  if (data.buyerName) { doc.text(`Comprador: ${data.buyerName}`, detailsX + 4, detY); detY += 6; }
  if (data.supplierName) { doc.text(`Fornecedor: ${data.supplierName}`, detailsX + 4, detY); detY += 6; }
  if (data.paymentCondition) { doc.text(`Pagamento: ${data.paymentCondition}`, detailsX + 4, detY); detY += 6; }
  if (data.deliveryDays) { doc.text(`Entrega: ${data.deliveryDays} dias`, detailsX + 4, detY); detY += 6; }
  if (data.clientQuotationRef) { doc.text(`Ref. Cliente: ${data.clientQuotationRef}`, detailsX + 4, detY); }
  y += 52;

  // ── Tabela de Produtos ────────────────────────────────────────────────────
  doc.setTextColor(107, 114, 128);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("PRODUTOS / SERVIÇOS", margin, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [["Descrição do Produto", "Qtde", "Un.", "Preço Unit. (R$)", "Total (R$)"]],
    body: data.items.map((item) => [
      item.productName,
      String(item.quantity),
      "UN",
      parseFloat(item.unitSalePrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
      parseFloat(item.totalSalePrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
    ]),
    foot: [["", "", "", "TOTAL GERAL", data.totalSale.toLocaleString("pt-BR", { minimumFractionDigits: 2 })]],
    headStyles: {
      fillColor: [15, 28, 60],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: "bold",
      cellPadding: 4,
    },
    bodyStyles: { fontSize: 9, textColor: [30, 42, 74], cellPadding: 4 },
    footStyles: {
      fillColor: [201, 168, 76],
      textColor: [15, 28, 60],
      fontSize: 10,
      fontStyle: "bold",
      cellPadding: 4,
    },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { cellWidth: 16, halign: "center" },
      2: { cellWidth: 14, halign: "center" },
      3: { cellWidth: 38, halign: "right" },
      4: { cellWidth: 38, halign: "right" },
    },
    alternateRowStyles: { fillColor: [248, 249, 251] },
    tableLineColor: [229, 231, 235],
    tableLineWidth: 0.1,
    margin: { left: margin, right: margin, bottom: FOOTER_H + 4 },
    didDrawPage: (hookData: any) => {
      drawFooter(hookData.pageNumber);
    },
  });

  const finalY = (doc as any).lastAutoTable?.finalY ?? y + 40;
  const usableBottom = pageHeight - FOOTER_H - 6;

  // ── Observações ───────────────────────────────────────────────────────────
  let notesExtra = 0;
  if (data.notes) {
    let notesY = finalY + 6;
    if (notesY + 22 > usableBottom) {
      doc.addPage();
      drawFooter((doc as any).internal.getCurrentPageInfo().pageNumber);
      notesY = 20;
    }
    notesExtra = 26;
    doc.setFillColor(248, 249, 251);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(margin, notesY, contentWidth, 18, 2, 2, "FD");
    doc.setTextColor(107, 114, 128);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.text("OBSERVAÇÕES", margin + 4, notesY + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(75, 85, 99);
    const noteLines = doc.splitTextToSize(data.notes, contentWidth - 8);
    doc.text(noteLines, margin + 4, notesY + 12);
  }

  // ── Assinatura / Responsável ──────────────────────────────────────────────
  let sigY = finalY + notesExtra + 14;
  if (sigY + 20 > usableBottom) {
    doc.addPage();
    drawFooter((doc as any).internal.getCurrentPageInfo().pageNumber);
    sigY = 30;
  }
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, sigY, margin + 70, sigY);
  doc.setTextColor(107, 114, 128);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(data.buyerName, margin + 35, sigY + 5, { align: "center" });
  doc.text("Responsável Comercial", margin + 35, sigY + 10, { align: "center" });

  // Salvar
  doc.save(`cotacao-${data.ocNumber}-${date.replace(/\//g, "-")}.pdf`);
}

// ─── Tipos para o relatório de vencimentos ─────────────────────────────────
export interface ExpiryItem {
  productName: string;
  batchNumber?: string;
  expiryDate: string;
  quantity?: number;
  urgency: "expired" | "1m" | "2m" | "6m";
}

export async function generateExpiryPDF(items: ExpiryItem[]): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const date = new Date().toLocaleDateString("pt-BR");

  const logoUrl = "/manus-storage/altprest-logo-v2_a6353a20.png";
  const logoBase64 = await loadImageAsBase64(logoUrl);

  const HEADER_H = 52;
  const LOGO_ASPECT = 1536 / 1024;
  const logoRenderW = HEADER_H * LOGO_ASPECT;
  const logoX = (pageWidth - logoRenderW) / 2;

  doc.setFillColor(1, 7, 27);
  doc.rect(0, 0, pageWidth, HEADER_H, "F");
  doc.setFillColor(201, 168, 76);
  doc.rect(0, HEADER_H, pageWidth, 2, "F");

  if (logoBase64) {
    doc.addImage(logoBase64, "PNG", logoX, 0, logoRenderW, HEADER_H);
  } else {
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("ALTPREST", pageWidth / 2, 22, { align: "center" });
  }

  doc.setFillColor(201, 168, 76);
  doc.roundedRect(pageWidth - margin - 56, 14, 54, 20, 3, 3, "F");
  doc.setTextColor(15, 28, 60);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("RELATÓRIO", pageWidth - margin - 29, 21, { align: "center" });
  doc.setFontSize(9);
  doc.text("VENCIMENTOS", pageWidth - margin - 29, 29, { align: "center" });

  let y = HEADER_H + 8;

  doc.setTextColor(107, 114, 128);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Emitido em: ${date}   ·   Total de alertas: ${items.length}`, margin, y);
  y += 10;

  const expired = items.filter((i) => i.urgency === "expired");
  const m1 = items.filter((i) => i.urgency === "1m");
  const m2 = items.filter((i) => i.urgency === "2m");
  const m6 = items.filter((i) => i.urgency === "6m");

  const summaryBoxW = (contentWidth - 9) / 4;
  const summaryData = [
    { label: "Vencidos", count: expired.length, r: 220, g: 38, b: 38 },
    { label: "Critico (< 1 mes)", count: m1.length, r: 239, g: 68, b: 68 },
    { label: "Atencao (< 2 meses)", count: m2.length, r: 234, g: 88, b: 12 },
    { label: "Aviso (< 6 meses)", count: m6.length, r: 202, g: 138, b: 4 },
  ];

  summaryData.forEach((s, idx) => {
    const bx = margin + idx * (summaryBoxW + 3);
    doc.setFillColor(s.r, s.g, s.b);
    doc.roundedRect(bx, y, summaryBoxW, 18, 2, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.text(s.label, bx + summaryBoxW / 2, y + 6, { align: "center" });
    doc.setFontSize(14);
    doc.text(String(s.count), bx + summaryBoxW / 2, y + 14, { align: "center" });
  });
  y += 26;

  const urgencyLabel: Record<string, string> = {
    expired: "VENCIDO",
    "1m": "< 1 MES",
    "2m": "< 2 MESES",
    "6m": "< 6 MESES",
  };
  const urgencyColor: Record<string, [number, number, number]> = {
    expired: [220, 38, 38],
    "1m": [239, 68, 68],
    "2m": [234, 88, 12],
    "6m": [202, 138, 4],
  };

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Produto", "Lote", "Validade", "Qtde", "Status"]],
    body: items.map((item) => [
      item.productName,
      item.batchNumber ?? "-",
      item.expiryDate,
      item.quantity != null ? String(item.quantity) : "-",
      urgencyLabel[item.urgency],
    ]),
    headStyles: {
      fillColor: [15, 28, 60],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: "bold",
      cellPadding: 4,
    },
    bodyStyles: { fontSize: 8, textColor: [30, 42, 74], cellPadding: 3.5 },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { cellWidth: 28 },
      2: { cellWidth: 26, halign: "center" },
      3: { cellWidth: 18, halign: "center" },
      4: { cellWidth: 28, halign: "center" },
    },
    alternateRowStyles: { fillColor: [248, 249, 251] },
    tableLineColor: [229, 231, 235],
    tableLineWidth: 0.1,
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        const urgency = items[data.row.index]?.urgency;
        const [r, g, b] = urgencyColor[urgency] ?? [107, 114, 128];
        doc.setTextColor(r, g, b);
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.text(
          urgencyLabel[urgency] ?? "",
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2 + 1,
          { align: "center" }
        );
      }
    },
  });

  const FOOTER_H = 22;
  doc.setFillColor(15, 28, 60);
  doc.rect(0, pageHeight - FOOTER_H, pageWidth, FOOTER_H, "F");
  doc.setFillColor(201, 168, 76);
  doc.rect(0, pageHeight - FOOTER_H, pageWidth, 1.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("ALTPREST Distribuidora Farmaceutica e Hospitalar", pageWidth / 2, pageHeight - FOOTER_H + 7, { align: "center" });
  doc.setTextColor(180, 195, 220);
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text(
    "CNPJ: 07.830.549/0001-52   .   Tel: (21) 99841-6424   .   altprestcompras@gmail.com",
    pageWidth / 2, pageHeight - FOOTER_H + 13, { align: "center" }
  );
  doc.text(
    "Av. das Americas, 2480, Bloco 2, Sala 120 Terreo - Lead Americas Business - Barra da Tijuca, Rio de Janeiro/RJ",
    pageWidth / 2, pageHeight - FOOTER_H + 19, { align: "center" }
  );

  doc.save(`relatorio-vencimentos-${date.replace(/\//g, "-")}.pdf`);
}

// ─── Tipos para o relatório de movimentações ──────────────────────────────
export interface MovementPdfItem {
  type: "in" | "out";
  productName: string;
  quantity: number;
  reason?: string;
  reference?: string;
  userName?: string;
  createdAt: number;
}

export interface MovementPdfOptions {
  dateFrom?: string;
  dateTo?: string;
  filterType?: "all" | "in" | "out";
}

export async function generateMovementsPDF(
  items: MovementPdfItem[],
  options: MovementPdfOptions = {}
): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const date = new Date().toLocaleDateString("pt-BR");

  const logoUrl = "/manus-storage/altprest-logo-v2_a6353a20.png";
  const logoBase64 = await loadImageAsBase64(logoUrl);

  const HEADER_H = 52;
  const LOGO_ASPECT = 1536 / 1024;
  const logoRenderW = HEADER_H * LOGO_ASPECT;
  const logoX = (pageWidth - logoRenderW) / 2;

  doc.setFillColor(1, 7, 27);
  doc.rect(0, 0, pageWidth, HEADER_H, "F");
  doc.setFillColor(201, 168, 76);
  doc.rect(0, HEADER_H, pageWidth, 2, "F");

  if (logoBase64) {
    doc.addImage(logoBase64, "PNG", logoX, 0, logoRenderW, HEADER_H);
  } else {
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("ALTPREST", pageWidth / 2, 22, { align: "center" });
  }

  doc.setFillColor(201, 168, 76);
  doc.roundedRect(pageWidth - margin - 56, 14, 54, 20, 3, 3, "F");
  doc.setTextColor(15, 28, 60);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("RELATORIO", pageWidth - margin - 29, 21, { align: "center" });
  doc.setFontSize(9);
  doc.text("MOVIMENTACOES", pageWidth - margin - 29, 29, { align: "center" });

  let y = HEADER_H + 8;

  // Linha de filtros aplicados
  const periodLabel = options.dateFrom || options.dateTo
    ? `${options.dateFrom ? new Date(options.dateFrom + "T12:00:00").toLocaleDateString("pt-BR") : "inicio"} ate ${options.dateTo ? new Date(options.dateTo + "T12:00:00").toLocaleDateString("pt-BR") : "hoje"}`
    : "Todos os periodos";
  const typeLabel = options.filterType === "in" ? "Entradas" : options.filterType === "out" ? "Saidas" : "Entradas e Saidas";

  doc.setTextColor(107, 114, 128);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Emitido em: ${date}   |   Periodo: ${periodLabel}   |   Tipo: ${typeLabel}   |   Total: ${items.length} registros`, margin, y);
  y += 10;

  // Cards de resumo
  const totalIn = items.filter((i) => i.type === "in").reduce((s, i) => s + i.quantity, 0);
  const totalOut = items.filter((i) => i.type === "out").reduce((s, i) => s + i.quantity, 0);
  const countIn = items.filter((i) => i.type === "in").length;
  const countOut = items.filter((i) => i.type === "out").length;

  const boxW = (pageWidth - margin * 2 - 6) / 3;
  const summaryBoxes = [
    { label: "Total Registros", value: String(items.length), sub: "movimentacoes", r: 15, g: 28, b: 60 },
    { label: "Entradas", value: `+${totalIn}`, sub: `${countIn} registros`, r: 22, g: 101, b: 52 },
    { label: "Saidas", value: `-${totalOut}`, sub: `${countOut} registros`, r: 185, g: 28, b: 28 },
  ];
  summaryBoxes.forEach((s, idx) => {
    const bx = margin + idx * (boxW + 3);
    doc.setFillColor(s.r, s.g, s.b);
    doc.roundedRect(bx, y, boxW, 20, 2, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.text(s.label, bx + boxW / 2, y + 6, { align: "center" });
    doc.setFontSize(13);
    doc.text(s.value, bx + boxW / 2, y + 14, { align: "center" });
    doc.setFontSize(6);
    doc.setFont("helvetica", "normal");
    doc.text(s.sub, bx + boxW / 2, y + 19, { align: "center" });
  });
  y += 28;

  // Tabela
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Tipo", "Produto", "Qtde", "Motivo", "Referencia", "Responsavel", "Data"]],
    body: items.map((item) => [
      item.type === "in" ? "Entrada" : "Saida",
      item.productName,
      (item.type === "in" ? "+" : "-") + item.quantity,
      item.reason ?? "-",
      item.reference ?? "-",
      item.userName ?? "-",
      new Date(item.createdAt).toLocaleDateString("pt-BR") + " " +
        new Date(item.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    ]),
    headStyles: {
      fillColor: [15, 28, 60],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: "bold",
      cellPadding: 3.5,
    },
    bodyStyles: { fontSize: 7.5, textColor: [30, 42, 74], cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 18, halign: "center" },
      1: { cellWidth: "auto" },
      2: { cellWidth: 14, halign: "center" },
      3: { cellWidth: 28 },
      4: { cellWidth: 24 },
      5: { cellWidth: 28 },
      6: { cellWidth: 24, halign: "center" },
    },
    alternateRowStyles: { fillColor: [248, 249, 251] },
    tableLineColor: [229, 231, 235],
    tableLineWidth: 0.1,
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 0) {
        const isIn = items[data.row.index]?.type === "in";
        doc.setTextColor(isIn ? 22 : 185, isIn ? 101 : 28, isIn ? 52 : 28);
        doc.setFontSize(7.5);
        doc.setFont("helvetica", "bold");
        doc.text(
          isIn ? "Entrada" : "Saida",
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2 + 1,
          { align: "center" }
        );
      }
      if (data.section === "body" && data.column.index === 2) {
        const isIn = items[data.row.index]?.type === "in";
        const qty = items[data.row.index]?.quantity ?? 0;
        doc.setTextColor(isIn ? 22 : 185, isIn ? 101 : 28, isIn ? 52 : 28);
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.text(
          (isIn ? "+" : "-") + qty,
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2 + 1,
          { align: "center" }
        );
      }
    },
  });

  // Rodape
  const FOOTER_H = 22;
  doc.setFillColor(15, 28, 60);
  doc.rect(0, pageHeight - FOOTER_H, pageWidth, FOOTER_H, "F");
  doc.setFillColor(201, 168, 76);
  doc.rect(0, pageHeight - FOOTER_H, pageWidth, 1.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("ALTPREST Distribuidora Farmaceutica e Hospitalar", pageWidth / 2, pageHeight - FOOTER_H + 7, { align: "center" });
  doc.setTextColor(180, 195, 220);
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text(
    "CNPJ: 07.830.549/0001-52   .   Tel: (21) 99841-6424   .   altprestcompras@gmail.com",
    pageWidth / 2, pageHeight - FOOTER_H + 13, { align: "center" }
  );
  doc.text(
    "Av. das Americas, 2480, Bloco 2, Sala 120 Terreo - Lead Americas Business - Barra da Tijuca, Rio de Janeiro/RJ",
    pageWidth / 2, pageHeight - FOOTER_H + 19, { align: "center" }
  );

  const safePeriod = periodLabel.replace(/\//g, "-").replace(/\s/g, "_");
  doc.save(`movimentacoes-${safePeriod}.pdf`);
}

// ── Relatório de Estoque ──────────────────────────────────────────────────────
export interface InventoryPdfItem {
  name: string;
  manufacturer?: string | null;
  categoryName?: string | null;
  unit: string;
  currentStock: number;
  minStock: number;
  status: "ok" | "low" | "critical";
}

export async function generateInventoryPDF(items: InventoryPdfItem[]): Promise<void> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Cabeçalho
  doc.setFillColor(15, 28, 60);
  doc.rect(0, 0, pageWidth, 28, "F");
  doc.setFillColor(201, 168, 76);
  doc.rect(0, 26.5, pageWidth, 1.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("ALTPREST", 14, 12);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(180, 195, 220);
  doc.text("Distribuidora Farmaceutica e Hospitalar", 14, 19);
  doc.setTextColor(201, 168, 76);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("RELATORIO DE ESTOQUE", pageWidth - 14, 12, { align: "right" });
  doc.setTextColor(180, 195, 220);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  const now = new Date();
  doc.text(`Gerado em: ${now.toLocaleDateString("pt-BR")} as ${now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`, pageWidth - 14, 20, { align: "right" });

  // Resumo
  const total = items.length;
  const ok = items.filter((i) => i.status === "ok").length;
  const low = items.filter((i) => i.status === "low").length;
  const critical = items.filter((i) => i.status === "critical").length;
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  const summaryY = 36;
  doc.text(`Total de produtos: ${total}`, 14, summaryY);
  doc.setTextColor(22, 101, 52);
  doc.text(`Normal: ${ok}`, 70, summaryY);
  doc.setTextColor(180, 83, 9);
  doc.text(`Estoque baixo: ${low}`, 110, summaryY);
  doc.setTextColor(185, 28, 28);
  doc.text(`Critico: ${critical}`, 160, summaryY);

  // Tabela
  autoTable(doc, {
    startY: summaryY + 6,
    head: [["Produto", "Fabricante", "Categoria", "Unidade", "Estoque Atual", "Estoque Min.", "Status"]],
    body: items.map((i) => [
      i.name,
      i.manufacturer ?? "—",
      i.categoryName ?? "—",
      i.unit,
      i.currentStock,
      i.minStock,
      i.status === "ok" ? "Normal" : i.status === "low" ? "Baixo" : "Critico",
    ]),
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 28, 60], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 75 },
      1: { cellWidth: 40 },
      2: { cellWidth: 35 },
      3: { cellWidth: 22, halign: "center" },
      4: { cellWidth: 28, halign: "center" },
      5: { cellWidth: 28, halign: "center" },
      6: { cellWidth: 24, halign: "center" },
    },
    alternateRowStyles: { fillColor: [248, 249, 251] },
    tableLineColor: [229, 231, 235],
    tableLineWidth: 0.1,
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 6) {
        const status = items[data.row.index]?.status;
        if (status === "ok") doc.setTextColor(22, 101, 52);
        else if (status === "low") doc.setTextColor(180, 83, 9);
        else doc.setTextColor(185, 28, 28);
        doc.setFontSize(7.5);
        doc.setFont("helvetica", "bold");
        const label = status === "ok" ? "Normal" : status === "low" ? "Baixo" : "Critico";
        doc.text(label, data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 1, { align: "center" });
      }
    },
  });

  // Rodapé em todas as páginas
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const FOOTER_H = 22;
    doc.setFillColor(15, 28, 60);
    doc.rect(0, pageHeight - FOOTER_H, pageWidth, FOOTER_H, "F");
    doc.setFillColor(201, 168, 76);
    doc.rect(0, pageHeight - FOOTER_H, pageWidth, 1.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("ALTPREST Distribuidora Farmaceutica e Hospitalar", pageWidth / 2, pageHeight - FOOTER_H + 7, { align: "center" });
    doc.setTextColor(180, 195, 220);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text(
      "CNPJ: 07.830.549/0001-52   .   Tel: (21) 99841-6424   .   altprestcompras@gmail.com",
      pageWidth / 2, pageHeight - FOOTER_H + 13, { align: "center" }
    );
    doc.text(
      "Av. das Americas, 2480, Bloco 2, Sala 120 Terreo - Lead Americas Business - Barra da Tijuca, Rio de Janeiro/RJ",
      pageWidth / 2, pageHeight - FOOTER_H + 19, { align: "center" }
    );
    doc.setTextColor(180, 195, 220);
    doc.setFontSize(7);
    doc.text(`Pagina ${i} de ${totalPages}`, pageWidth - 14, pageHeight - FOOTER_H + 13, { align: "right" });
  }

  const dateStr = new Date().toISOString().split("T")[0];
  doc.save(`estoque-${dateStr}.pdf`);
}

// ── Relatório de Lotes ────────────────────────────────────────────────────────
export interface BatchPdfItem {
  productName: string;
  batchNumber: string;
  quantity: number;
  manufactureDate?: string | null;
  expiryDate: string;
  status: "valid" | "expiring" | "expired";
  supplierName?: string | null;
}

export async function generateBatchesPDF(items: BatchPdfItem[], filterLabel?: string): Promise<void> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const FOOTER_H = 24;
  const margin = 14;

  const statusLabel: Record<string, string> = { valid: "Válido", expiring: "Vencendo", expired: "Vencido" };
  const statusColors: Record<string, [number, number, number]> = {
    valid: [16, 185, 129],
    expiring: [245, 158, 11],
    expired: [239, 68, 68],
  };

  const totalPages = Math.ceil(items.length / 30) || 1;

  for (let i = 1; i <= totalPages; i++) {
    if (i > 1) doc.addPage();
    const pageItems = items.slice((i - 1) * 30, i * 30);

    // Cabeçalho
    doc.setFillColor(15, 28, 60);
    doc.rect(0, 0, pageWidth, 28, "F");
    doc.setFillColor(201, 168, 76);
    doc.rect(0, 26.5, pageWidth, 1.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("ALTPREST", margin, 12);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(180, 195, 220);
    doc.text("Distribuidora Farmaceutica e Hospitalar", margin, 19);
    doc.setTextColor(201, 168, 76);
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text("RELATÓRIO DE LOTES", pageWidth - margin, 12, { align: "right" });
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(180, 195, 220);
    const dateStr = new Date().toLocaleDateString("pt-BR");
    doc.text(`Emitido em: ${dateStr}`, pageWidth - margin, 19, { align: "right" });

    // Filtro aplicado
    let y = 36;
    if (filterLabel) {
      doc.setFontSize(8);
      doc.setTextColor(107, 114, 128);
      doc.setFont("helvetica", "italic");
      doc.text(`Filtros: ${filterLabel}`, margin, y);
      y += 6;
    }

    // Resumo
    const valid = items.filter((b) => b.status === "valid").length;
    const expiring = items.filter((b) => b.status === "expiring").length;
    const expired = items.filter((b) => b.status === "expired").length;
    const totalQty = items.reduce((s, b) => s + b.quantity, 0);

    if (i === 1) {
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(margin, y, pageWidth - margin * 2, 16, 2, 2, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(15, 28, 60);
      const colW = (pageWidth - margin * 2) / 4;
      const summaries = [
        { label: "Total de Lotes", value: String(items.length) },
        { label: "Válidos", value: String(valid) },
        { label: "Vencendo (30d)", value: String(expiring) },
        { label: "Vencidos", value: String(expired) },
      ];
      summaries.forEach((s, idx) => {
        const cx = margin + colW * idx + colW / 2;
        doc.setTextColor(15, 28, 60);
        doc.text(s.value, cx, y + 7, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setTextColor(107, 114, 128);
        doc.text(s.label, cx, y + 13, { align: "center" });
        doc.setFont("helvetica", "bold");
      });
      y += 22;
    }

    // Cabeçalho da tabela
    doc.setFillColor(15, 28, 60);
    doc.rect(margin, y, pageWidth - margin * 2, 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    const cols = [
      { label: "PRODUTO", x: margin + 2, w: 70 },
      { label: "Nº LOTE", x: margin + 74, w: 30 },
      { label: "QUANTIDADE", x: margin + 106, w: 24 },
      { label: "FABRICAÇÃO", x: margin + 132, w: 24 },
      { label: "VALIDADE", x: margin + 158, w: 24 },
      { label: "STATUS", x: margin + 184, w: 22 },
      { label: "FORNECEDOR", x: margin + 208, w: 50 },
    ];
    cols.forEach((c) => doc.text(c.label, c.x, y + 5.5));
    y += 8;

    // Linhas da tabela
    pageItems.forEach((b, idx) => {
      const rowY = y + idx * 9;
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, rowY, pageWidth - margin * 2, 9, "F");
      }
      doc.setTextColor(15, 28, 60);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      const truncate = (s: string, max: number) => s.length > max ? s.slice(0, max - 1) + "…" : s;
      doc.text(truncate(b.productName, 40), cols[0].x, rowY + 6);
      doc.text(b.batchNumber, cols[1].x, rowY + 6);
      doc.text(b.quantity.toLocaleString("pt-BR"), cols[2].x, rowY + 6);
      doc.text(b.manufactureDate ?? "—", cols[3].x, rowY + 6);
      doc.text(b.expiryDate, cols[4].x, rowY + 6);
      const sc = statusColors[b.status] ?? [107, 114, 128];
      doc.setTextColor(sc[0], sc[1], sc[2]);
      doc.setFont("helvetica", "bold");
      doc.text(statusLabel[b.status] ?? b.status, cols[5].x, rowY + 6);
      doc.setTextColor(107, 114, 128);
      doc.setFont("helvetica", "normal");
      doc.text(truncate(b.supplierName ?? "—", 28), cols[6].x, rowY + 6);
    });

    // Rodapé
    doc.setFillColor(15, 28, 60);
    doc.rect(0, pageHeight - FOOTER_H, pageWidth, FOOTER_H, "F");
    doc.setFillColor(201, 168, 76);
    doc.rect(0, pageHeight - FOOTER_H, pageWidth, 1, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("ALTPREST Distribuidora Farmaceutica e Hospitalar", pageWidth / 2, pageHeight - FOOTER_H + 7, { align: "center" });
    doc.setTextColor(180, 195, 220);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text("CNPJ: 07.830.549/0001-52   .   Tel: (21) 99841-6424   .   altprestcompras@gmail.com", pageWidth / 2, pageHeight - FOOTER_H + 13, { align: "center" });
    doc.text("Av. das Americas, 2480, Bloco 2, Sala 120 Terreo - Lead Americas Business - Barra da Tijuca, Rio de Janeiro/RJ", pageWidth / 2, pageHeight - FOOTER_H + 19, { align: "center" });
    doc.setTextColor(180, 195, 220);
    doc.setFontSize(7);
    doc.text(`Pagina ${i} de ${totalPages}`, pageWidth - margin, pageHeight - FOOTER_H + 13, { align: "right" });
  }

  const dateStr2 = new Date().toISOString().split("T")[0];
  doc.save(`lotes-${dateStr2}.pdf`);
}

// ─── OC PDF ────────────────────────────────────────────────────────────────
export interface OcPdfItem {
  productName: string;
  quantity: number;
  unitCostPrice: string;
  unitSalePrice: string;
  totalCostPrice: string;
  totalSalePrice: string;
}

export interface OcPdfData {
  ocNumber: string;
  status: string;
  buyerName: string;
  clientName?: string;
  clientCnpj?: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  supplierName?: string;
  paymentMethod?: string;
  deliveryDate?: string;
  notes?: string;
  items: OcPdfItem[];
  totalCost: number;
  totalSale: number;
}

const STATUS_LABELS_OC: Record<string, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  a_pagar: "A Pagar",
  faturado: "Faturado",
  finalizado: "Finalizado",
  rejeitado: "Rejeitado",
};

export async function generateOcPDF(data: OcPdfData): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  // ── Cabeçalho ──────────────────────────────────────────────────────────
  doc.setFillColor(15, 52, 96);
  doc.rect(0, 0, pageWidth, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("ALTPREST", margin, 14);

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("Distribuidora de Medicamentos e Materiais Hospitalares", margin, 20);
  doc.text("CNPJ: 07.830.549/0001-52  |  (21) 99841-6424  |  altprestcompras@gmail.com", margin, 25);

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("ORDEM DE COMPRA", pageWidth - margin, 14, { align: "right" });
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Nº ${data.ocNumber}`, pageWidth - margin, 21, { align: "right" });
  doc.text(`Status: ${STATUS_LABELS_OC[data.status] ?? data.status}`, pageWidth - margin, 27, { align: "right" });

  // ── Informações da OC ──────────────────────────────────────────────────
  let y = 42;
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(9);

  // Box esquerdo: cliente
  doc.setFillColor(245, 247, 250);
  doc.roundedRect(margin, y, contentWidth / 2 - 3, 38, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text("CLIENTE", margin + 4, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(9);
  doc.text(data.clientName ?? "—", margin + 4, y + 13);
  if (data.clientCnpj) doc.text(`CNPJ: ${data.clientCnpj}`, margin + 4, y + 19);
  if (data.clientEmail) doc.text(`E-mail: ${data.clientEmail}`, margin + 4, y + 25);
  if (data.clientPhone) doc.text(`Tel: ${data.clientPhone}`, margin + 4, y + 31);

  // Box direito: fornecedor / detalhes
  const rx = margin + contentWidth / 2 + 3;
  const rw = contentWidth / 2 - 3;
  doc.setFillColor(245, 247, 250);
  doc.roundedRect(rx, y, rw, 38, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text("DETALHES", rx + 4, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(9);
  doc.text(`Fornecedor: ${data.supplierName ?? "—"}`, rx + 4, y + 13);
  doc.text(`Comprador: ${data.buyerName}`, rx + 4, y + 19);
  if (data.paymentMethod) doc.text(`Pagamento: ${data.paymentMethod}`, rx + 4, y + 25);
  if (data.deliveryDate) doc.text(`Entrega: ${data.deliveryDate}`, rx + 4, y + 31);

  y += 45;

  // ── Tabela de itens ────────────────────────────────────────────────────
  const tableBody = data.items.map((item, i) => [
    String(i + 1),
    item.productName,
    String(item.quantity),
    `R$ ${parseFloat(item.unitCostPrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    `R$ ${parseFloat(item.unitSalePrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    `R$ ${parseFloat(item.totalCostPrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    `R$ ${parseFloat(item.totalSalePrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
  ]);

  autoTable(doc, {
    startY: y,
    head: [["#", "Produto", "Qtd", "Custo Unit.", "Venda Unit.", "Total Custo", "Total Venda"]],
    body: tableBody,
    margin: { left: margin, right: margin },
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [15, 52, 96], textColor: 255, fontStyle: "bold", fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: "auto" },
      2: { cellWidth: 12, halign: "center" },
      3: { cellWidth: 25, halign: "right" },
      4: { cellWidth: 25, halign: "right" },
      5: { cellWidth: 25, halign: "right" },
      6: { cellWidth: 25, halign: "right" },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const afterTable = (doc as any).lastAutoTable.finalY + 6;

  // ── Totais ─────────────────────────────────────────────────────────────
  const totalsY = afterTable;
  doc.setFillColor(245, 247, 250);
  doc.roundedRect(pageWidth - margin - 90, totalsY, 90, 22, 2, 2, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text("Total de Compra:", pageWidth - margin - 86, totalsY + 8);
  doc.text("Total de Venda:", pageWidth - margin - 86, totalsY + 16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 30, 30);
  doc.text(`R$ ${data.totalCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`, pageWidth - margin - 4, totalsY + 8, { align: "right" });
  doc.setTextColor(15, 52, 96);
  doc.text(`R$ ${data.totalSale.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`, pageWidth - margin - 4, totalsY + 16, { align: "right" });

  // ── Observações ────────────────────────────────────────────────────────
  if (data.notes) {
    const notesY = totalsY + 28;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text("OBSERVAÇÕES:", margin, notesY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(50, 50, 50);
    const lines = doc.splitTextToSize(data.notes, contentWidth);
    doc.text(lines, margin, notesY + 6);
  }

  // ── Rodapé ─────────────────────────────────────────────────────────────
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(15, 52, 96);
    doc.rect(0, pageHeight - 14, pageWidth, 14, "F");
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(200, 210, 230);
    doc.text("ALTPREST — CNPJ: 07.830.549/0001-52 | (21) 99841-6424 | altprestcompras@gmail.com", margin, pageHeight - 7);
    doc.text("Av. das Américas, 2480 Bloco 2 Sala 120 Térreo — Lead Américas Business — Barra da Tijuca — RJ", margin, pageHeight - 3);
    doc.setTextColor(255, 255, 255);
    doc.text(`Página ${i} / ${totalPages}`, pageWidth - margin, pageHeight - 5, { align: "right" });
  }

  doc.save(`OC-${data.ocNumber.replace(/\//g, "-")}.pdf`);
}
