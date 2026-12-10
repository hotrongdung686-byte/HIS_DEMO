export function expandBirthYear(
  value: string | number,
  now = new Date(),
): number | null {
  const text = String(value).trim();
  if (!/^\d{2}$|^\d{4}$/.test(text)) return null;
  let year = Number(text);
  if (text.length === 2) {
    year = Math.floor(now.getFullYear() / 100) * 100 + year;
    if (year > now.getFullYear()) year -= 100;
  }
  return year >= 1900 && year <= now.getFullYear() ? year : null;
}
export function parseBirthDate(
  value: string | undefined,
  now = new Date(),
): string | null {
  if (!value) return null;
  let day: string, month: string, year: string;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    [year, month, day] = value.split("-");
  } else {
    const parts = value.trim().split(/[/.\-]/);
    if (parts.length !== 3) return null;
    [day, month, year] = parts;
  }
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month)) return null;
  const fullYear = expandBirthYear(year, now);
  if (fullYear === null) return null;
  const date = new Date(fullYear, Number(month) - 1, Number(day));
  if (
    date.getFullYear() !== fullYear ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day) ||
    date > now
  )
    return null;
  return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}
export function birthAge(iso: string | null, now = new Date()): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return (
    now.getFullYear() -
    y -
    (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)
      ? 1
      : 0)
  );
}
export function normalizeInsuranceCard(raw: string = "") {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}
export const benefitPercent: Record<number, number> = {
  1: 100,
  2: 100,
  3: 95,
  4: 80,
  5: 100,
};
export function readInsuranceCard(raw: string = "", printedCode?: number) {
  const card = normalizeInsuranceCard(raw);
  if (/^[A-Z]{2}[1-5]\d{12}$/.test(card) && card.slice(3, 5) !== "00") {
    const code = Number(card[2]);
    return {
      kind: "legacy" as const,
      card,
      code,
      percent: benefitPercent[code],
      group: card.slice(0, 2),
      note: `Mã quyền lợi ${code} · mức hưởng cơ bản ${benefitPercent[code]}% theo mã thẻ.`,
    };
  }
  if (/^\d{10}$/.test(card)) {
    const code =
      printedCode && benefitPercent[printedCode] ? printedCode : undefined;
    return {
      kind: "new" as const,
      card,
      code,
      percent: code ? benefitPercent[code] : undefined,
      group: undefined,
      note: code
        ? `Mã quyền lợi ${code} do tiếp đón đối chiếu trên thẻ · ${benefitPercent[code]}%.`
        : "Mã 10 chữ số không chứa mức hưởng. Chọn mã quyền lợi in riêng trên thẻ hoặc tra cứu BHXH.",
    };
  }
  return {
    kind: card ? ("invalid" as const) : ("empty" as const),
    card,
    code: undefined,
    percent: undefined,
    group: undefined,
    note: card
      ? "Nhập mã thẻ 15 ký tự hoặc mã số BHXH 10 chữ số."
      : "Nhập thẻ để tự đọc mức hưởng.",
  };
}
