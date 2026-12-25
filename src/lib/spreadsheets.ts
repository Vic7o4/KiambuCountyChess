import * as XLSX from "@e965/xlsx";
import type { ParticipantDraft } from "@/lib/registrations";
import { participantKey } from "@/lib/registrations";

const normalizeHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const aliases = {
  name: new Set(["name", "fullname", "playername", "participantname"]),
  email: new Set(["email", "emailaddress", "playeremail"]),
  age: new Set(["age", "playerage"]),
  clubSchool: new Set(["clubschool", "club", "school"]),
};

export const createRegistrationTemplate = () => {
  const worksheet = XLSX.utils.aoa_to_sheet([
    ["Player Number", "Name", "Email", "Age", "Club/School"],
    [1, "", "", "", ""],
    [2, "", "", "", ""],
    [3, "", "", "", ""],
  ]);
  worksheet["!cols"] = [{ wch: 16 }, { wch: 28 }, { wch: 32 }, { wch: 10 }, { wch: 28 }];
  worksheet["!freeze"] = { xSplit: 0, ySplit: 1 };

  const instructions = XLSX.utils.aoa_to_sheet([
    ["Fill in one participant per row. Keep the header row unchanged."],
    ["Required columns: Name, Email, Age. Club/School can be provided in a column or in the form."],
    ["Player Number is optional; participants are re-numbered in row order."],
    ["Upload as .xlsx. Duplicate Name + Email pairs for the same event are skipped."],
  ]);
  instructions["!cols"] = [{ wch: 95 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Participants");
  XLSX.utils.book_append_sheet(workbook, instructions, "Instructions");
  return XLSX.write(workbook, { bookType: "xlsx", type: "array" });
};

export const parseRegistrationSpreadsheet = (
  data: ArrayBuffer,
  defaultClubSchool: string,
): { participants: ParticipantDraft[]; errors: string[] } => {
  const workbook = XLSX.read(data, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("The workbook has no worksheets.");

  const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    raw: false,
    defval: "",
  });
  let columns: Partial<Record<keyof typeof aliases, number>> = {};
  let headerRow = -1;

  for (let rowNumber = 0; rowNumber < Math.min(rows.length, 10); rowNumber += 1) {
    const found: Partial<Record<keyof typeof aliases, number>> = {};
    rows[rowNumber].forEach((value, columnNumber) => {
      const header = normalizeHeader(String(value).trim());
      (Object.keys(aliases) as (keyof typeof aliases)[]).forEach((key) => {
        if (aliases[key].has(header)) found[key] = columnNumber;
      });
    });
    if (found.name !== undefined && found.email !== undefined && found.age !== undefined) {
      columns = found;
      headerRow = rowNumber;
      break;
    }
  }

  if (headerRow < 0) {
    throw new Error("Could not find Name, Email, and Age column headers in the first 10 rows.");
  }

  const participants: ParticipantDraft[] = [];
  const errors: string[] = [];
  for (let rowNumber = headerRow + 1; rowNumber < rows.length; rowNumber += 1) {
    const row = rows[rowNumber];
    const read = (column?: number) => column === undefined ? "" : String(row[column] ?? "").trim();
    const values = [read(columns.name), read(columns.email), read(columns.age), read(columns.clubSchool)];
    if (values.every((value) => !value)) continue;

    const [name, email, rawAge, rowClubSchool] = values;
    const age = Number(rawAge);
    const clubSchool = rowClubSchool || defaultClubSchool.trim();
    const issues: string[] = [];
    if (!name) issues.push("name is missing");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) issues.push("email is invalid");
    if (!Number.isInteger(age) || age < 1 || age > 120) issues.push("age must be 1-120");
    if (!clubSchool) issues.push("club/school is missing");

    if (issues.length) {
      errors.push(`Row ${rowNumber + 1}: ${issues.join(", ")}.`);
    } else {
      participants.push({ name, email, age, clubSchool });
    }
  }

  if (participants.length > 500) errors.push("A single group registration is limited to 500 players.");
  return { participants: participants.slice(0, 500), errors };
};

export const exportRegistrationRows = (rows: unknown[][]) => {
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet["!cols"] = [
    { wch: 14 }, { wch: 34 }, { wch: 28 }, { wch: 32 }, { wch: 10 },
    { wch: 14 }, { wch: 28 }, { wch: 20 }, { wch: 18 }, { wch: 24 },
    { wch: 18 }, { wch: 16 }, { wch: 24 },
  ];
  worksheet["!autofilter"] = { ref: `A1:M${rows.length}` };
  worksheet["!freeze"] = { xSplit: 0, ySplit: 1 };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Registrations");
  return XLSX.write(workbook, { bookType: "xlsx", type: "array" });
};

export const uniqueRegistrationRows = <T extends {
  event_id: string;
  player_name: string;
  email: string;
}>(registrations: T[]) => {
  const seen = new Set<string>();
  const unique: T[] = [];
  const duplicateIds: string[] = [];
  for (const registration of registrations) {
    const key = `${registration.event_id}|${participantKey(registration.player_name, registration.email)}`;
    if (seen.has(key)) {
      if ("id" in registration && typeof registration.id === "string") duplicateIds.push(registration.id);
    } else {
      seen.add(key);
      unique.push(registration);
    }
  }
  return { unique, duplicateIds };
};
