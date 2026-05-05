import ExcelJS from "exceljs";
import fs from "fs";
import { parse } from "csv-parse/sync";

export async function parseFile(
  filePath: string,
  ext: string
): Promise<Record<string, any>[]> {

  if (ext === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);

    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      throw new Error("No worksheet found in Excel file");
    }

    const headerRow = worksheet.getRow(1);

    if (!headerRow?.values || !Array.isArray(headerRow.values)) {
      throw new Error("Invalid header row in Excel file");
    }

    const headers: string[] = headerRow.values
      .slice(1)
      .map((h: any) => String(h).trim())
      .filter(Boolean);

    if (headers.length === 0) {
      throw new Error("No headers detected in Excel file");
    }

    const rows: Record<string, any>[] = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const rowObject: Record<string, any> = {};

      row.eachCell((cell, colNumber) => {
        const header = headers[colNumber - 1];
        if (header) {
          rowObject[header] = cell.value ?? null;
        }
      });

      // Skip completely empty rows
      const hasValue = Object.values(rowObject).some(
        (v) => v !== null && v !== ""
      );

      if (hasValue) {
        rows.push(rowObject);
      }
    });

    return rows;
  }

  /* ---------------- CSV ---------------- */

  if (ext === "csv") {
    const content = fs.readFileSync(filePath, "utf8");

    const records: Record<string, any>[] = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    if (!records || records.length === 0) {
      throw new Error("CSV contains no valid rows");
    }

    return records;
  }

  throw new Error("Unsupported file type");
}
