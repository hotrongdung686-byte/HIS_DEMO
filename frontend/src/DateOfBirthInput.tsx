import BirthYearInput from "./BirthYearInput";
import { useEffect, useRef, useState } from "react";
import { Input, type InputRef } from "antd";
import { parseBirthDate } from "./intake-utils";
function parts(value = "") {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-");
    return [d, m, y];
  }
  return value ? value.split("/") : ["", "", ""];
}
export default function DateOfBirthInput({
  value = "",
  onChange,
  id,
}: {
  value?: string;
  onChange?: (value: string) => void;
  id?: string;
}) {
  const [fields, setFields] = useState(() => parts(value));
  const emitted = useRef(value);
  const month = useRef<InputRef>(null),
    year = useRef<InputRef>(null),
    group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (value !== emitted.current) {
      setFields(parts(value));
      emitted.current = value;
    }
  }, [value]);
  function emit(next: string[]) {
    setFields(next);
    const raw = next.every((v) => !v) ? "" : next.join("/");
    emitted.current = raw;
    onChange?.(raw);
  }
  function finish() {
    const iso = parseBirthDate(fields.join("/"));
    if (iso) {
      const next = parts(iso);
      setFields(next);
      emitted.current = iso;
      onChange?.(iso);
    }
  }
  return (
    <div
      className="dob-input"
      ref={group}
      role="group"
      aria-label="Ngày tháng năm sinh"
      onBlur={(e) => {
        if (!group.current?.contains(e.relatedTarget as Node)) finish();
      }}
      onPaste={(e) => {
        const pasted = e.clipboardData.getData("text").trim();
        const parsed = parseBirthDate(pasted);
        if (parsed) {
          e.preventDefault();
          setFields(parts(parsed));
          emitted.current = parsed;
          onChange?.(parsed);
          return;
        }
        const digits = pasted.replace(/\D/g, "");
        if (digits.length === 6 || digits.length === 8) {
          e.preventDefault();
          const next = [
            digits.slice(0, 2),
            digits.slice(2, 4),
            digits.slice(4),
          ];
          const iso = parseBirthDate(next.join("/"));
          if (iso) {
            setFields(parts(iso));
            emitted.current = iso;
            onChange?.(iso);
          } else emit(next);
        }
      }}
    >
      <Input
        id={id}
        aria-label="Ngày sinh"
        onFocus={(e) => e.target.select()}
        placeholder="DD"
        inputMode="numeric"
        maxLength={2}
        value={fields[0] || ""}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "");
          emit([v, fields[1] || "", fields[2] || ""]);
          if (v.length === 2) month.current?.focus({ cursor: "all" });
        }}
      />
      <span>/</span>
      <Input
        ref={month}
        aria-label="Tháng sinh"
        onFocus={(e) => e.target.select()}
        placeholder="MM"
        inputMode="numeric"
        maxLength={2}
        value={fields[1] || ""}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "");
          emit([fields[0] || "", v, fields[2] || ""]);
          if (v.length === 2) year.current?.focus({ cursor: "all" });
        }}
      />
      <span>/</span>
      <BirthYearInput
        ref={year}
        value={fields[2] || ""}
        onChange={(value) => {
          const next = [fields[0] || "", fields[1] || "", value];
          const iso =
            value.length === 4 ? parseBirthDate(next.join("/")) : null;
          if (iso) {
            setFields(parts(iso));
            emitted.current = iso;
            onChange?.(iso);
          } else emit(next);
        }}
      />
    </div>
  );
}
