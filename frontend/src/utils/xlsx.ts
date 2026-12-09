import type { ExportRow } from "../api/finance";

export async function exportTransactionsXlsx(
  rows: ExportRow[],
  filename: string,
) {
  // Nạp động để exceljs (khá nặng) không làm phình bundle chính
  const ExcelJS = (await import("exceljs")).default;

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Giao dịch", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  ws.columns = [
    { header: "Ngày", key: "date", width: 13, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Loại", key: "type", width: 12 },
    { header: "Danh mục", key: "category", width: 20 },
    { header: "Ví", key: "wallet", width: 18 },
    { header: "Số tiền", key: "amount", width: 16, style: { numFmt: "#,##0" } },
    { header: "Ghi chú", key: "description", width: 40 },
  ];

  ws.addRows(
    rows.map((r) => {
      const [y, m, d] = r.date.slice(0, 10).split("-").map(Number);
      return {
        date: new Date(Date.UTC(y, m - 1, d)), // UTC để không lệch ngày theo múi giờ
        type: r.type === "income" ? "Thu nhập" : "Chi tiêu",
        category: r.category,
        wallet: r.wallet,
        amount: r.amount,
        description: r.description,
      };
    }),
  );

  const head = ws.getRow(1);
  head.font = { bold: true };
  head.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE3EDE7" },
  };
  ws.autoFilter = { from: "A1", to: "F1" };

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
