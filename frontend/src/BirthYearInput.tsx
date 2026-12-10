import { forwardRef, useState } from "react";
import { Checkbox, Input, type InputRef } from "antd";
import { expandBirthYear } from "./intake-utils";
/** Two digits expand immediately; explicit four-digit mode supports centenarians. */
export default forwardRef<
  InputRef,
  { value?: string | number; onChange?: (value: string) => void; id?: string }
>(function BirthYearInput({ value, onChange, id }, ref) {
  const [full, setFull] = useState(false);
  return (
    <div className="birth-year-entry">
      <Input
        ref={ref}
        id={id}
        aria-label="Năm sinh"
        inputMode="numeric"
        autoComplete="off"
        placeholder={full ? "YYYY" : "YY → YYYY"}
        value={value ?? ""}
        maxLength={4}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
          const deleting = (e.nativeEvent as InputEvent).inputType?.startsWith(
            "delete",
          );
          const expanded =
            !full && !deleting && raw.length === 2
              ? expandBirthYear(raw)
              : null;
          onChange?.(expanded ? String(expanded) : raw);
        }}
        onBlur={() => {
          const expanded = expandBirthYear(value ?? "");
          if (expanded) onChange?.(String(expanded));
        }}
      />
      <Checkbox
        checked={full}
        onChange={(e) => setFull(e.target.checked)}
        title="Bật để gõ đủ bốn chữ số, ví dụ người bệnh trên 100 tuổi"
      >
        4 số
      </Checkbox>
    </div>
  );
});
