import { describe, expect, it } from "vitest";
import {
  findDuplicateParticipantIndexes,
  removeExistingParticipants,
  type ParticipantDraft,
} from "./registrations";
import {
  createRegistrationTemplate,
  parseRegistrationSpreadsheet,
  uniqueRegistrationRows,
} from "./spreadsheets";
import * as XLSX from "@e965/xlsx";

const participant = (name: string, email: string): ParticipantDraft => ({
  name,
  email,
  age: 12,
  clubSchool: "Kiambu Chess Club",
});

describe("registration duplicate checks", () => {
  it("detects repeated names and emails regardless of case or whitespace", () => {
    const duplicates = findDuplicateParticipantIndexes([
      participant("Amina Njeri", "amina@example.com"),
      participant(" amina njeri ", " AMINA@example.com "),
      participant("Brian Kamau", "brian@example.com"),
    ]);

    expect([...duplicates]).toEqual([1]);
  });

  it("filters both prior registrations and repeats within an import", () => {
    const result = removeExistingParticipants(
      [
        participant("Amina Njeri", "amina@example.com"),
        participant("Brian Kamau", "brian@example.com"),
        participant(" brian kamau ", "BRIAN@example.com"),
      ],
      [{ player_name: "amina njeri", email: "AMINA@example.com" }],
    );

    expect(result.unique.map(({ name }) => name)).toEqual(["Brian Kamau"]);
    expect(result.skipped).toBe(2);
  });

  it("parses reordered spreadsheet columns and supplies the default club", () => {
    const worksheet = XLSX.utils.aoa_to_sheet([
      ["Player Number", "Email Address", "Full Name", "Age"],
      [1, "amina@example.com", "Amina Njeri", 12],
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Players");
    const file = XLSX.write(workbook, { bookType: "xlsx", type: "array" }) as ArrayBuffer;

    expect(parseRegistrationSpreadsheet(file, "Kiambu Chess Club")).toEqual({
      participants: [{
        name: "Amina Njeri",
        email: "amina@example.com",
        age: 12,
        clubSchool: "Kiambu Chess Club",
      }],
      errors: [],
    });
  });

  it("creates the standard template and removes duplicates from event exports", () => {
    const template = XLSX.read(createRegistrationTemplate(), { type: "array" });
    expect(template.SheetNames).toEqual(["Participants", "Instructions"]);

    const result = uniqueRegistrationRows([
      { id: "1", event_id: "event-a", player_name: "Amina Njeri", email: "amina@example.com" },
      { id: "2", event_id: "event-a", player_name: " amina njeri ", email: "AMINA@example.com" },
      { id: "3", event_id: "event-b", player_name: "Amina Njeri", email: "amina@example.com" },
    ]);
    expect(result.unique.map(({ id }) => id)).toEqual(["1", "3"]);
    expect(result.duplicateIds).toEqual(["2"]);
  });
});
