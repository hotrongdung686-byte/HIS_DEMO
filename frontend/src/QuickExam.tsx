import { useEffect, useRef, useState } from "react";
import { Alert, App, Button, Form, Input, Select, Space } from "antd";
import type { Encounter } from "./types";
import { labels } from "./types";
import { api } from "./api";

export default function QuickExam({
  encounter,
  pendingTests,
  onSaved,
  onDirty,
  onBusy,
  onOrders,
}: {
  encounter: Encounter;
  pendingTests: number;
  onSaved: () => Promise<void>;
  onDirty: (value: boolean) => void;
  onBusy: (value: boolean) => void;
  onOrders: () => void;
}) {
  const [form] = Form.useForm();
  const disposition = Form.useWatch("disposition", form);
  const { message } = App.useApp();
  const [saving, setSaving] = useState(false),
    [dirty, setDirty] = useState(false);
  const locked = useRef(false);
  useEffect(() => {
    if (!dirty)
      form.setFieldsValue({
        diagnosis: encounter.diagnosis,
        vitals: encounter.vitals,
        clinicalNote: encounter.clinicalNote,
        disposition: encounter.disposition || undefined,
        followup: encounter.followup,
      });
  }, [encounter, form, dirty]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function save(values: Record<string, unknown>) {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);
    onBusy(true);
    try {
      await api(`/encounters/${encounter.id}/exam`, "PUT", values);
      // Refresh before clearing dirty, so a stale encounter cannot overwrite the saved form.
      await onSaved();
      setDirty(false);
      onDirty(false);
      message.success("Đã lưu bệnh án và kết luận");
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      locked.current = false;
      setSaving(false);
      onBusy(false);
    }
  }
  return (
    <section className="quick-exam">
      <div className="workflow-section-heading">
        <h3>Ghi bệnh án tại đây</h3>
        <span>
          {dirty ? "Có nội dung chưa lưu" : "Thông tin từ hồ sơ đợt khám"}
        </span>
      </div>
      {pendingTests > 0 && (
        <Alert
          type="info"
          showIcon
          message={`Còn ${pendingTests} chỉ định chưa có kết quả. Đối chiếu trước khi kết luận.`}
        />
      )}
      {disposition === "NO_SHOW" && (
        <Alert
          type="warning"
          showIcon
          message="Người bệnh không tới khám"
          description="Lưu bệnh án sẽ đánh dấu trạng thái Không tới và không hoàn tất dịch vụ khám. Sau khi lưu, có thể hủy các chỉ định chưa thu (hoặc hoàn dịch vụ đã thu tại thu ngân) trước khi đóng đợt."
        />
      )}
      <Form
        form={form}
        layout="vertical"
        onValuesChange={() => {
          setDirty(true);
          onDirty(true);
        }}
        onFinish={save}
        disabled={saving}
      >
        <div className="quick-exam-grid">
          {disposition === "NO_SHOW" && (
        <Alert
          type="warning"
          showIcon
          message="Người bệnh không tới khám"
          description="Lưu bệnh án sẽ đánh dấu trạng thái Không tới và không hoàn tất dịch vụ khám. Sau khi lưu, có thể hủy các chỉ định chưa thu (hoặc hoàn dịch vụ đã thu tại thu ngân) trước khi đóng đợt."
        />
      )}
      <Form.Item name="clinicalNote" label="Nội dung khám / tiền sử">
            <Input.TextArea
              autoSize={{ minRows: 4, maxRows: 10 }}
              maxLength={8000}
            />
          </Form.Item>
          <div>
            {disposition === "NO_SHOW" && (
        <Alert
          type="warning"
          showIcon
          message="Người bệnh không tới khám"
          description="Lưu bệnh án sẽ đánh dấu trạng thái Không tới và không hoàn tất dịch vụ khám. Sau khi lưu, có thể hủy các chỉ định chưa thu (hoặc hoàn dịch vụ đã thu tại thu ngân) trước khi đóng đợt."
        />
      )}
      <Form.Item name="vitals" label="Sinh hiệu đã tiếp nhận">
              <Input.TextArea
                autoSize={{ minRows: 2, maxRows: 4 }}
                maxLength={1000}
              />
            </Form.Item>
            {disposition === "NO_SHOW" && (
        <Alert
          type="warning"
          showIcon
          message="Người bệnh không tới khám"
          description="Lưu bệnh án sẽ đánh dấu trạng thái Không tới và không hoàn tất dịch vụ khám. Sau khi lưu, có thể hủy các chỉ định chưa thu (hoặc hoàn dịch vụ đã thu tại thu ngân) trước khi đóng đợt."
        />
      )}
      <Form.Item
              name="diagnosis"
              label="Chẩn đoán / ICD nhập tay"
              rules={[
                { required: true, whitespace: true, message: "Nhập chẩn đoán" },
              ]}
            >
              <Input maxLength={250} />
            </Form.Item>
          </div>
          {disposition === "NO_SHOW" && (
        <Alert
          type="warning"
          showIcon
          message="Người bệnh không tới khám"
          description="Lưu bệnh án sẽ đánh dấu trạng thái Không tới và không hoàn tất dịch vụ khám. Sau khi lưu, có thể hủy các chỉ định chưa thu (hoặc hoàn dịch vụ đã thu tại thu ngân) trước khi đóng đợt."
        />
      )}
      <Form.Item
            name="disposition"
            label="Hướng xử trí"
            rules={[{ required: true, message: "Chọn hướng xử trí" }]}
          >
            <Select
              placeholder="Bác sĩ chọn hướng xử trí"
              options={[
                "COMPLETE",
                "OUTPATIENT",
                "TRANSFER_ROOM",
                "REFER",
                "ADMIT",
                "NO_SHOW",
              ].map((value) => ({ value, label: labels[value] || value }))}
            />
          </Form.Item>
          {disposition === "NO_SHOW" && (
        <Alert
          type="warning"
          showIcon
          message="Người bệnh không tới khám"
          description="Lưu bệnh án sẽ đánh dấu trạng thái Không tới và không hoàn tất dịch vụ khám. Sau khi lưu, có thể hủy các chỉ định chưa thu (hoặc hoàn dịch vụ đã thu tại thu ngân) trước khi đóng đợt."
        />
      )}
      <Form.Item name="followup" label="Hẹn khám / hướng điều trị">
            <Input maxLength={250} />
          </Form.Item>
        </div>
        <Space wrap>
          <Button type="primary" htmlType="submit" loading={saving}>
            Lưu bệnh án & kết luận
          </Button>
          <Button onClick={onOrders}>Chỉ định / xem kết quả</Button>
          <span className="workflow-help">
            Chỉ ghi nhận khi bấm Lưu. Không tự kết thúc đợt khám.
          </span>
        </Space>
      </Form>
    </section>
  );
}
