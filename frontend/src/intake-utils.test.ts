import { expect, test } from "vitest";
import {
  expandBirthYear,
  parseBirthDate,
  readInsuranceCard,
} from "./intake-utils";
const now = new Date(2026, 10, 6);
test("two-digit birth years roll within the last 100 calendar years", () => {
  expect(expandBirthYear("90", now)).toBe(1990);
  expect(expandBirthYear("05", now)).toBe(2005);
  expect(expandBirthYear("00", now)).toBe(2000);
  expect(expandBirthYear("26", now)).toBe(2026);
  expect(expandBirthYear("27", now)).toBe(1927);
  expect(expandBirthYear("1920", now)).toBe(1920);
});
test("date input validates leap days and rejects future or impossible birthdays", () => {
  expect(parseBirthDate("29/02/00", now)).toBe("2000-02-29");
  expect(parseBirthDate("29/02/01", now)).toBeNull();
  expect(parseBirthDate("31/04/90", now)).toBeNull();
  expect(parseBirthDate("30/12/26", now)).toBeNull();
  expect(parseBirthDate("20/05/98", now)).toBe("1998-05-20");
});
test("legacy card benefit codes map to 100, 95 and 80 without asserting validity", () => {
  for (const [code, percent] of [
    [1, 100],
    [2, 100],
    [3, 95],
    [4, 80],
    [5, 100],
  ])
    expect(readInsuranceCard(`dn ${code} 79 0000000001`).percent).toBe(percent);
  expect(readInsuranceCard("DN6790000000001").kind).toBe("invalid");
  expect(readInsuranceCard("DN4000000000001").kind).toBe("invalid");
});
test("ten-digit identifiers cannot reveal benefit percentage without printed benefit code", () => {
  expect(readInsuranceCard("1234567890").percent).toBeUndefined();
  expect(readInsuranceCard("1234567890", 3).percent).toBe(95);
  expect(readInsuranceCard("1234567890", 6).percent).toBeUndefined();
  expect(readInsuranceCard("123").percent).toBeUndefined();
});
