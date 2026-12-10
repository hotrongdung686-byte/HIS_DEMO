import { DatePicker } from "antd";
import dayjs from "dayjs";

export default function IntakeDateInput({
  value,
  onChange,
  id,
  withTime = false,
}: {
  value?: string;
  onChange?: (value: string) => void;
  id?: string;
  withTime?: boolean;
}) {
  const parsed = value ? dayjs(value) : null;
  return (
    <DatePicker
      id={id}
      style={{ width: "100%" }}
      value={parsed?.isValid() ? parsed : null}
      showTime={withTime ? { format: "HH:mm" } : false}
      format={
        withTime
          ? ["DD/MM/YYYY HH:mm", "YYYY-MM-DDTHH:mm"]
          : ["DD/MM/YYYY", "YYYY-MM-DD"]
      }
      placeholder={withTime ? "Chọn thời gian" : "Chọn ngày"}
      onChange={(date) =>
        onChange?.(
          date ? date.format(withTime ? "YYYY-MM-DDTHH:mm" : "YYYY-MM-DD") : "",
        )
      }
    />
  );
}
