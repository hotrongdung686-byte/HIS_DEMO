import { useEffect, useState } from "react";
import { App as AntApp, Form, Input, InputNumber, Modal, Select, Switch } from "antd";
import type { Dialog } from "./types";

export default function CommandDialog({
  dialog,
  onClose,
}: {
  dialog: Dialog | null;
  onClose: () => void;
}) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const { message } = AntApp.useApp();

  useEffect(() => {
    if (!dialog) return;
    form.resetFields();
    form.setFieldsValue(
      Object.fromEntries(dialog.fields.map((f) => [f.name, f.initial])),
    );
  }, [dialog, form]);

  return (
    <Modal
      open={!!dialog}
      title={dialog?.title}
      onCancel={onClose}
      confirmLoading={saving}
      okText="Xác nhận"
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={async (v) => {
          if (!dialog) return;
          setSaving(true);
          try {
            const normalized = { ...v };
            for (const f of dialog.fields) {
              if (
                f.type === "datetime-local" &&
                typeof normalized[f.name] === "string" &&
                normalized[f.name]
              ) {
                normalized[f.name] = new Date(normalized[f.name]).toISOString();
              }
            }
            await dialog.submit(normalized);
            onClose();
            message.success("Đã lưu thao tác");
          } catch (err) {
            message.error((err as Error).message);
          } finally {
            setSaving(false);
          }
        }}
      >
        {dialog?.fields.map((f) => (
          <Form.Item
            key={f.name}
            name={f.name}
            label={f.label}
            valuePropName={f.type === "switch" ? "checked" : "value"}
            rules={
              f.required
                ? [{ required: true, message: "Vui lòng nhập " + f.label }]
                : []
            }
          >
            {f.type === "select" ? (
              <Select
                options={f.options}
                showSearch
                optionFilterProp="label"
              />
            ) : f.type === "number" ? (
              <InputNumber
                min={f.min ?? 0}
                max={f.max}
                precision={0}
                style={{ width: "100%" }}
              />
            ) : f.type === "switch" ? (
              <Switch />
            ) : f.type === "textarea" ? (
              <Input.TextArea rows={4} />
            ) : (
              <Input
                type={
                  f.type === "date"
                    ? "date"
                    : f.type === "datetime-local"
                      ? "datetime-local"
                      : "text"
                }
              />
            )}
          </Form.Item>
        ))}
      </Form>
    </Modal>
  );
}
