import { useState } from "react";
import { App as AntApp, Button, Input, Modal, Select, Typography } from "antd";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "../api";
import { labels } from "../types";
import type { components } from "../generated/api";

const { Text } = Typography;

const schema = z.object({
  name: z.string().trim().min(2, "Nhập ít nhất 2 ký tự").max(120),
  birthYear: z.coerce.number().int().min(1900).max(new Date().getFullYear()),
  sex: z.string().min(1),
  phone: z.string().max(30),
  allergy: z.string().max(500),
  insuranceNumber: z.string(),
  insuranceUntil: z.string(),
});

type PatientForm = z.infer<typeof schema>;

export default function PatientCreateModal({
  onDone,
  onCancel,
}: {
  onDone: () => void;
  onCancel: () => void;
}) {
  const { message } = AntApp.useApp();
  const [saving, setSaving] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PatientForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      birthYear: 1990,
      sex: "Nam",
      phone: "",
      allergy: "Chưa ghi nhận",
      insuranceNumber: "",
      insuranceUntil: "",
    },
  });

  return (
    <Modal open title="Tạo hồ sơ người bệnh" footer={null} onCancel={onCancel}>
      <form
        onSubmit={handleSubmit(async (v) => {
          setSaving(true);
          try {
            await api(
              "/patients",
              "POST",
              v satisfies components["schemas"]["PatientInput"],
            );
            message.success("Đã tạo hồ sơ");
            onDone();
          } catch (e) {
            message.error((e as Error).message);
          } finally {
            setSaving(false);
          }
        })}
      >
        {Object.entries({
          name: "Họ và tên",
          birthYear: "Năm sinh",
          sex: "Giới tính",
          phone: "Điện thoại",
          allergy: "Dị ứng đã ghi nhận",
          insuranceNumber: "Mã thẻ BHYT",
          insuranceUntil: "Hạn thẻ BHYT",
        }).map(([key, label]) => (
          <div className="field" key={key}>
            <label htmlFor={key}>{label}</label>
            <Controller
              control={control}
              name={key as keyof PatientForm}
              render={({ field }) =>
                key === "sex" ? (
                  <Select
                    {...field}
                    id={key}
                    options={["Nam", "Nữ", "Khác"].map((v) => ({
                      value: v,
                      label: labels[v] || v,
                    }))}
                  />
                ) : (
                  <Input
                    {...field}
                    id={key}
                    type={
                      key === "birthYear"
                        ? "number"
                        : key === "insuranceUntil"
                          ? "date"
                          : "text"
                    }
                  />
                )
              }
            />
            <Text type="danger">
              {errors[key as keyof PatientForm]?.message}
            </Text>
          </div>
        ))}
        <Button type="primary" htmlType="submit" loading={saving}>
          Lưu hồ sơ
        </Button>
      </form>
    </Modal>
  );
}
