import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  App,
  AutoComplete,
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  Radio,
  Switch,
  Tag,
  Table,
  Tabs,
  Modal,
  Alert,
  Result,
  Typography,
  Space,
  Tooltip,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
  CheckCircleOutlined,
  ArrowRightOutlined,
  PrinterOutlined,
  ClockCircleOutlined,
  TeamOutlined,
  FileTextOutlined,
  ReloadOutlined,
  QrcodeOutlined,
} from "@ant-design/icons";
import { api } from "./api";
import type { State, Patient, Encounter, Appointment } from "./types";
import { labels } from "./types";
import InsuranceLookup from "./InsuranceLookup";
import ReceptionFormFields, { detailLabels } from "./ReceptionFormFields";
import { searchText } from "./workflow-utils";
import {
  expandBirthYear,
  normalizeInsuranceCard,
  parseBirthDate,
  readInsuranceCard,
} from "./intake-utils";
const rooms = [
  { name: "Nội tổng hợp", label: "Khám nội tổng hợp", code: "P.01", icon: "✚" },
  {
    name: "Ngoại tổng hợp",
    label: "Khám ngoại tổng hợp",
    code: "P.02",
    icon: "◇",
  },
  { name: "Nhi", label: "Khám nhi", code: "P.03", icon: "♡" },
];
type Intake = {
  name: string;
  sex: string;
  birthYear: number;
  birthDate?: string;
  birthYearOnly?: boolean;
  benefitCode?: number;
  phone?: string;
  address?: string;
  nationalId?: string;
  occupation?: string;
  guardian?: string;
  nationality?: string;
  allergy?: string;
  payer: "SELF" | "BHYT";
  insuranceNumber?: string;
  insuranceUntil?: string;
  insurancePercent: number;
  room: string;
  priority: boolean;
  visitType: string;
  reason: string;
  receptionNote?: string;
  details?: Record<string, any>;
  temperature?: number;
  weight?: number;
  height?: number;
  systolic?: number;
  diastolic?: number;
  spo2?: number;
  pulse?: number;
  respiration?: number;
};
const defaults = {
  sex: "Nam",
  nationality: "Việt Nam",
  payer: "SELF",
  insurancePercent: 0,
  birthYearOnly: false,
  room: "Nội tổng hợp",
  priority: false,
  visitType: "Khám mới",
  allergy: "Chưa ghi nhận",
  details: {
    ethnicity: "Kinh",
    documentType: "Căn cước",
    careType: "Ngoại trú",
    counter: "Quầy 01",
    beneficiaries: [],
    registeredAt: new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16),
  },
};
const date = (s: string) => (s ? new Date(s).toLocaleString("vi-VN") : "—");
export default function ReceptionDesk({
  data: d,
  onSaved,
  onOpen,
  onPatientModal,
}: {
  data: State;
  onSaved: () => Promise<void>;
  onOpen: (id: number, tab?: string) => void;
  onPatientModal: () => void;
}) {
  const [form] = Form.useForm<Intake>(),
    { message } = App.useApp();
  const [selected, setSelected] = useState<Patient | null>(null),
    [search, setSearch] = useState(""),
    [listSearch, setListSearch] = useState(""),
    [listStatus, setListStatus] = useState("ALL"),
    [tab, setTab] = useState("rooms"),
    [saving, setSaving] = useState(false),
    [checked, setChecked] = useState(""),
    [insuranceOpen, setInsuranceOpen] = useState(false),
    [appointment, setAppointment] = useState<Appointment | null>(null),
    [ticket, setTicket] = useState<{
      encounter: Encounter;
      patient: Patient;
    } | null>(null);
  const saveLock = useRef(false);
  const [fullForm, setFullForm] = useState(
    () => localStorage.getItem("his-intake-full") === "true",
  );
  function showFull(value: boolean) {
    setFullForm(value);
    localStorage.setItem("his-intake-full", String(value));
  }
  const [calling, setCalling] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [counterClosed, setCounterClosed] = useState(false),
    [requestedNumber, setRequestedNumber] = useState("");
  const [intakeRecord, setIntakeRecord] = useState<Encounter | null>(null),
    [scanOpen, setScanOpen] = useState(false),
    [scanText, setScanText] = useState("");
  const [lastCalled, setLastCalled] = useState<Encounter | null>(null);
  const payer = Form.useWatch("payer", form) || "SELF",
    room = Form.useWatch("room", form) || rooms[0].name,
    priority = Form.useWatch("priority", form),
    patientName = Form.useWatch("name", form);
  const counter = Form.useWatch(["details", "counter"], form) || "Quầy 01";
  const insuranceCard = Form.useWatch("insuranceNumber", form),
    benefitCode = Form.useWatch("benefitCode", form);
  useEffect(() => {
    form.setFieldValue(
      "insurancePercent",
      payer === "BHYT"
        ? readInsuranceCard(insuranceCard, benefitCode).percent
        : 0,
    );
  }, [insuranceCard, benefitCode, payer, form]);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const remotePatients = useQuery({
    queryKey: ["patients-search", debouncedSearch],
    queryFn: () =>
      api<{ content: Patient[] }>(
        `/patients/page?q=${encodeURIComponent(debouncedSearch)}&size=20`,
      ).then((r) => r.content || []),
    enabled: debouncedSearch.length >= 2,
    staleTime: 10000,
  });
  const active = d.encounters.filter((e) => !e.closed),
    query = searchText(search);
  const localMatches = d.patients
    .filter((p) =>
      searchText(
        p.name +
          " NB" +
          String(p.id).padStart(5, "0") +
          " NB" +
          p.id +
          " " +
          p.id +
          " " +
          (p.phone || "") +
          " " +
          (p.nationalId || ""),
      ).includes(query),
    )
    .sort((a, b) => b.id - a.id);
  const mergedMap = new Map<number, Patient>();
  for (const p of localMatches) mergedMap.set(p.id, p);
  if (debouncedSearch.length >= 2 && remotePatients.data) {
    for (const p of remotePatients.data) {
      if (!mergedMap.has(p.id)) mergedMap.set(p.id, p);
    }
  }
  const matches = Array.from(mergedMap.values())
    .sort((a, b) => b.id - a.id)
    .slice(0, 12);
  const today = new Date().toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  function reset() {
    const preferredRoom = form.getFieldValue("room") || defaults.room;
    const preferredCounter =
      form.getFieldValue(["details", "counter"]) || defaults.details.counter;
    form.resetFields();
    form.setFieldsValue({
      ...defaults,
      room: preferredRoom,
      details: {
        ...defaults.details,
        counter: preferredCounter,
        registeredAt: new Date(
          Date.now() - new Date().getTimezoneOffset() * 60000,
        )
          .toISOString()
          .slice(0, 16),
      },
    } as Partial<Intake>);
    setSelected(null);
    setSearch("");
    setChecked("");
    setAppointment(null);
  }
  function selectPatient(p: Patient, booked?: Appointment) {
    setSelected(p);
    setAppointment(booked || null);
    setSearch("NB" + String(p.id).padStart(5, "0") + " · " + p.name);
    form.resetFields();
    const latest = d.encounters
      .filter((e) => e.patientId === p.id)
      .sort((a, b) => b.id - a.id)[0];
    let previous: Record<string, unknown> = {};
    try {
      previous = JSON.parse(latest?.intakeDetails || "{}");
    } catch {}
    const reusable = [
      "birthTime",
      "localAddress",
      "temporaryAddress",
      "temporaryLocality",
      "ethnicity",
      "documentType",
      "noDocument",
      "documentIssuedAt",
      "guardianRelation",
      "guardianSex",
      "guardianAddress",
      "guardianPhone",
      "guardianDocument",
      "guardianSocialId",
      "guardianBirthDate",
      "guardianOccupation",
      "photo",
    ];
    form.setFieldsValue({
      ...defaults,
      details: {
        ...defaults.details,
        ...Object.fromEntries(
          reusable
            .filter((key) => key in previous)
            .map((key) => [key, previous[key]]),
        ),
      },
      ...p,
      payer: "SELF",
      birthYearOnly: !p.birthDate,
      room: booked?.room || room,
      visitType: booked ? "Đặt hẹn" : "Tái khám",
      reason: booked?.reason || "",
    } as Partial<Intake>);
    setChecked("");
    message.info("Đã tải hồ sơ " + p.name);
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        document.querySelector('.ant-modal-wrap:not([style*="display: none"])')
      )
        return;
      const sections: Record<string, string> = {
        F6: "intake-personal",
        F7: "intake-insurance",
        F8: "intake-extra",
        F9: "intake-vitals",
      };
      if (sections[e.key]) {
        e.preventDefault();
        showFull(true);
        requestAnimationFrame(() => {
          const section = document.getElementById(sections[e.key]);
          section?.scrollIntoView({ block: "center", behavior: "smooth" });
          section
            ?.querySelector<HTMLInputElement>(
              'input:not([type="hidden"]):not([disabled])',
            )
            ?.focus();
        });
      }

      if (e.key === "F10") {
        e.preventDefault();
        form.getFieldInstance("payer")?.focus?.();
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        if (!saveLock.current) reset();
      }
      if ((e.altKey && e.key.toLowerCase() === "s") || e.key === "F4") {
        e.preventDefault();
        form.submit();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [form]);
  async function verifyInsurance() {
    try {
      await form.validateFields([
        "name",
        form.getFieldValue("birthYearOnly") ? "birthYear" : "birthDate",
        "insuranceNumber",
      ]);
      setChecked("Chưa xác minh với BHXH");
      setInsuranceOpen(true);
    } catch {
      setChecked("Cần nhập họ tên, ngày hoặc năm sinh và mã thẻ để tra cứu");
    }
  }
  async function submit(v: Intake) {
    if (saveLock.current) return;
    if (counterClosed) {
      message.warning(
        "Quầy trên máy này đang đóng. Mở quầy trước khi tiếp nhận.",
      );
      return;
    }
    saveLock.current = true;
    setSaving(true);
    try {
      const birthDate = v.birthYearOnly ? "" : parseBirthDate(v.birthDate);
      const birthYear = v.birthYearOnly
        ? expandBirthYear(v.birthYear)
        : birthDate
          ? Number(birthDate.slice(0, 4))
          : null;
      if (!birthYear) throw Error("Kiểm tra ngày, tháng và năm sinh");
      if (
        v.payer === "BHYT" &&
        (!v.insuranceUntil ||
          new Date(v.insuranceUntil + "T23:59:59") < new Date())
      )
        throw Error(
          "Thẻ BHYT đã hết hạn hoặc chưa có hạn thẻ. Vui lòng kiểm tra lại.",
        );
      if (selected && active.some((e) => e.patientId === selected.id))
        throw Error(
          "Người bệnh đang có đợt khám chưa kết thúc. Mở hồ sơ trong danh sách để tiếp tục.",
        );
      const intakeDetails = JSON.stringify({
        ...v.details,
        benefitCode: v.benefitCode,
      });
      const vitals = (
        [
          ["temperature", "Nhiệt độ", "°C"],
          ["weight", "Cân nặng", "kg"],
          ["height", "Chiều cao", "cm"],
          ["systolic", "HA tâm thu", "mmHg"],
          ["diastolic", "HA tâm trương", "mmHg"],
          ["spo2", "SpO₂", "%"],
          ["pulse", "Mạch", "lần/phút"],
          ["respiration", "Nhịp thở", "lần/phút"],
        ] as const
      )
        .filter(([key]) => v[key] !== undefined && v[key] !== null)
        .map(([key, label, unit]) => `${label}: ${v[key]} ${unit}`)
        .join("; ");
      const patientBody = {
        name: v.name.trim(),
        birthYear,
        sex: v.sex,
        phone: v.phone || "",
        allergy: v.allergy || "",
        insuranceNumber: normalizeInsuranceCard(v.insuranceNumber),
        insuranceUntil: v.insuranceUntil || "",
        birthDate: birthDate || "",
        address: v.address || "",
        nationalId: v.nationalId || "",
        occupation: v.occupation || "",
        guardian: v.guardian || "",
        nationality: v.nationality || "",
      };
      let patient: Patient;
      if (selected) {
        patient = await api<Patient>(
          "/patients/" + selected.id,
          "PUT",
          patientBody,
        );
      } else {
        patient = await api<Patient>("/patients", "POST", patientBody);
        setSelected(patient);
      }
      const encounter = appointment
        ? await api<Encounter>(
            "/appointments/" + appointment.id + "/checkin",
            "POST",
            {
              payer: v.payer,
              insurancePercent: String(v.insurancePercent),
              reason: v.reason,
              receptionNote: v.receptionNote || "",
              priority: String(v.priority),
              visitType: v.visitType,
              vitals,
              intakeDetails,
            },
          )
        : await api<Encounter>("/encounters", "POST", {
            patientId: patient.id,
            payer: v.payer,
            insurancePercent: v.insurancePercent,
            room: v.room,
            priority: v.priority,
            visitType: v.visitType,
            vitals,
            intakeDetails,
            reason: v.reason,
            receptionNote: v.receptionNote || "",
          });
      await onSaved();
      setTicket({ encounter, patient });
      setTicketOpen(fullForm);
      message.success("Đã đăng ký khám thành công");
      reset();
      if (!fullForm)
        requestAnimationFrame(() => form.getFieldInstance("name")?.focus?.());
    } catch (e) {
      message.error((e as Error).message);
      await onSaved();
    } finally {
      setSaving(false);
      saveLock.current = false;
    }
  }
  const tagged = (s: string) => (
    <Tag
      color={
        ["WAITING", "CALLED", "BOOKED"].includes(s)
          ? "gold"
          : s === "CLOSED"
            ? "default"
            : "cyan"
      }
    >
      {labels[s] || s}
    </Tag>
  );
  const rows = d.encounters.filter(
    (e) =>
      (
        e.patientName +
        " NB" +
        String(e.patientId).padStart(5, "0") +
        " NB" +
        e.patientId +
        " " +
        e.patientId +
        " #" +
        e.id +
        " " +
        e.id
      )
        .toLowerCase()
        .includes(listSearch.toLowerCase()) &&
      (listStatus === "ALL" || e.status === listStatus),
  );
  const queue = (
    <>
      <div className="desk-list-tools">
        <Input
          prefix={<SearchOutlined />}
          aria-label="Tìm trong danh sách tiếp nhận"
          placeholder="Tìm tên, mã NB hoặc mã đợt khám"
          value={listSearch}
          onChange={(e) => setListSearch(e.target.value)}
        />
        <Select
          aria-label="Trạng thái tiếp nhận"
          value={listStatus}
          onChange={setListStatus}
          options={[
            "ALL",
            "WAITING",
            "CALLED",
            "EXAMINED",
            "INPATIENT",
            "CLOSED",
          ].map((value) => ({
            value,
            label: value === "ALL" ? "Tất cả trạng thái" : labels[value],
          }))}
        />
      </div>
      <Table
        size="small"
        rowKey="id"
        scroll={{ x: "max-content" }}
        dataSource={rows
          .slice()
          .sort(
            (a, b) => Number(b.priority) - Number(a.priority) || b.id - a.id,
          )}
        columns={[
          {
            title: "SỐ / NGƯỜI BỆNH",
            render: (_, e) => (
              <div className="desk-patient-cell">
                <span className="desk-number">{e.id}</span>
                <div>
                  <b>{e.patientName}</b>
                  <small>
                    NB{String(e.patientId).padStart(5, "0")}{" "}
                    {e.priority && " · Ưu tiên"}
                  </small>
                </div>
              </div>
            ),
          },
          { title: "PHÒNG KHÁM", dataIndex: "room" },
          {
            title: "ĐỐI TƯỢNG",
            render: (_, e) => (
              <Tag color={e.payer === "BHYT" ? "cyan" : "blue"}>
                {labels[e.payer]}
              </Tag>
            ),
          },
          { title: "TRẠNG THÁI", render: (_, e) => tagged(e.status) },
          {
            title: "",
            render: (_, e) => (
              <Space>
                <Button size="small" onClick={() => onOpen(e.id)}>
                  Hồ sơ
                </Button>
                <Button size="small" onClick={() => setIntakeRecord(e)}>
                  Phiếu tiếp nhận
                </Button>
                {e.status === "WAITING" && (
                  <Button
                    size="small"
                    onClick={async () => {
                      try {
                        await api("/encounters/" + e.id + "/call", "POST", {});
                        await onSaved();
                        message.success("Đã gọi số tiếp nhận #" + e.id);
                      } catch (err) {
                        message.error((err as Error).message);
                      }
                    }}
                  >
                    Gọi số
                  </Button>
                )}
              </Space>
            ),
          },
        ]}
        pagination={{ pageSize: 5, showSizeChanger: false }}
      />
    </>
  );
  const patientLookup = (
    <div className="desk-search">
      <SearchOutlined />
      <AutoComplete
        value={search}
        onChange={setSearch}
        options={
          query
            ? matches.map((p) => ({
                value: String(p.id),
                label: (
                  <div className="desk-search-option">
                    <b>{p.name}</b>
                    <small>
                      NB{String(p.id).padStart(5, "0")} · {p.birthYear} ·{" "}
                      {p.phone || "Chưa có điện thoại"}
                    </small>
                  </div>
                ),
              }))
            : []
        }
        onSelect={(value) => {
          const p =
            matches.find((item) => item.id === Number(value)) ||
            d.patients.find((item) => item.id === Number(value));
          if (p) selectPatient(p);
        }}
      >
        <Input
          aria-label="Tra cứu hồ sơ người bệnh"
          placeholder="Quét mã QR / tìm mã NB, tên, SĐT"
          onPressEnter={(event) => {
            event.preventDefault();
            applyScan(event.currentTarget.value);
          }}
          suffix={
            <Button
              type="text"
              aria-label="Quét mã định danh"
              onClick={() => {
                setScanText("");
                setScanOpen(true);
              }}
              icon={<QrcodeOutlined />}
            />
          }
        />
      </AutoComplete>
    </div>
  );
  const waitingInRoom = active
    .filter((e) => {
      let assigned = "Quầy 01";
      try {
        assigned = JSON.parse(e.intakeDetails || "{}").counter || assigned;
      } catch {}
      return e.room === room && e.status === "WAITING" && assigned === counter;
    })
    .sort((a, b) => Number(b.priority) - Number(a.priority) || a.id - b.id);
  async function callNext() {
    const next = requestedNumber
      ? waitingInRoom.find((e) => e.id === Number(requestedNumber))
      : waitingInRoom[0];
    if (counterClosed) {
      message.warning("Quầy đang đóng");
      return;
    }
    if (!next) {
      message.info("Không có số tiếp nhận đang chờ phù hợp");
      return;
    }
    if (!next || calling) return;
    setCalling(true);
    try {
      await api(`/encounters/${next.id}/call`, "POST", {});
      setLastCalled(next);
      await onSaved();
      message.success(`Đã gọi số ${next.id} · ${next.patientName}`);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setCalling(false);
    }
  }
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        event.key === "F1" &&
        !document.querySelector('.ant-modal-wrap:not([style*="display: none"])')
      ) {
        event.preventDefault();
        void callNext();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  function applyScan(raw?: string) {
    const value = (raw ?? scanText).trim();
    const parts = value.split("|");
    const existing = d.patients.find(
      (p) =>
        [
          p.nationalId,
          p.insuranceNumber,
          "NB" + String(p.id).padStart(5, "0"),
        ].some((id) => id && id === value) || p.nationalId === parts[0],
    );
    if (existing) {
      selectPatient(existing);
      setScanOpen(false);
      return;
    }
    if (
      parts.length >= 6 &&
      /^\d{12}$/.test(parts[0]) &&
      /^\d{8}$/.test(parts[3])
    ) {
      const raw = parts[3];
      const birth = parseBirthDate(
        `${raw.slice(0, 2)}/${raw.slice(2, 4)}/${raw.slice(4)}`,
      );
      if (!birth) {
        message.error("Ngày sinh trong QR không hợp lệ");
        return;
      }
      form.setFieldsValue({
        nationalId: parts[0],
        name: parts[2],
        birthDate: birth,
        birthYear: Number(birth.slice(0, 4)),
        birthYearOnly: false,
        sex: parts[4],
        address: parts[5],
      });
      setScanOpen(false);
      message.success("Đã điền dữ liệu QR. Đối chiếu giấy tờ trước khi lưu.");
      return;
    }
    if (["legacy", "new"].includes(readInsuranceCard(value).kind)) {
      form.setFieldsValue({
        insuranceNumber: normalizeInsuranceCard(value),
        payer: "BHYT",
        benefitCode: undefined,
      });
      setScanOpen(false);
      return;
    }
    setSearch(value);
    setScanOpen(false);
    message.info(
      "Đã đưa mã vào ô tìm kiếm. Chọn hồ sơ phù hợp trong danh sách.",
    );
  }
  const queuePanel = (
    <section className="reference-counter">
      <label>Chọn quầy</label>
      <div className="reference-counter-select">
        <Form.Item name={["details", "counter"]} noStyle>
          <Select
            aria-label="Chọn quầy"
            options={["Quầy 01", "Quầy 02", "Quầy cấp cứu"].map((value) => ({
              value,
              label: value,
            }))}
          />
        </Form.Item>
        <Input
          aria-label="STT tiếp đón"
          placeholder="Nhập STT tiếp đón"
          value={requestedNumber}
          onChange={(event) =>
            setRequestedNumber(event.target.value.replace(/\D/g, ""))
          }
        />
      </div>
      <div className="reference-counter-actions">
        <Button
          type="primary"
          loading={calling}
          disabled={counterClosed || saving || !waitingInRoom.length}
          onClick={callNext}
        >
          NB tiếp theo [F1] <ArrowRightOutlined />
        </Button>
        <Button onClick={() => setCounterClosed((v) => !v)}>
          {counterClosed ? "Mở quầy" : "Đóng quầy"}
        </Button>
      </div>
      <small>
        {counterClosed
          ? "Quầy trên máy này đang tạm đóng"
          : `${room} · ${waitingInRoom.length} người bệnh chờ khám`}
      </small>
      {lastCalled && (
        <div className="reference-called">
          <b>
            Đang gọi #{lastCalled.id} · {lastCalled.patientName}
          </b>
          <Button type="link" onClick={() => onOpen(lastCalled.id)}>
            Mở hồ sơ
          </Button>
        </div>
      )}
    </section>
  );
  return (
    <div
      className={`reception-desk compact-intake reception-workstation reception-reference ${fullForm ? "intake-full" : "intake-quick"}`}
    >
      <div className="workflow-toolbar">
        <div>
          <h2>{fullForm ? "Quầy tiếp đón" : "Tiếp đón nhanh"}</h2>
          <span>
            Tìm hồ sơ cũ hoặc quét mã → đối chiếu thông tin → chọn phòng → lưu
            F4
          </span>
        </div>
        <Space wrap>
          <Button onClick={reset} disabled={saving}>
            Người bệnh mới · Alt N
          </Button>
          <span>Thông tin mở rộng</span>
          <Switch
            checked={fullForm}
            onChange={showFull}
            aria-label="Hiện đầy đủ trường tiếp đón"
          />
        </Space>
      </div>
      {ticket && !ticketOpen && (
        <Alert
          className="quick-ticket"
          type="success"
          showIcon
          closable
          onClose={() => setTicket(null)}
          message={`Đã tiếp nhận #${ticket.encounter.id} · ${ticket.patient.name} → ${ticket.encounter.room}`}
          description="Form đã sẵn sàng cho người tiếp theo. Có thể xem và in phiếu khi cần."
          action={
            <Button onClick={() => setTicketOpen(true)}>Xem / in phiếu</Button>
          }
        />
      )}
      {selected && active.some((e) => e.patientId === selected.id) && (
        <Alert
          type="info"
          showIcon
          message="Người bệnh đã có đợt khám đang mở. Tiếp tục hồ sơ hiện có để tránh nhập lại."
          action={
            <Button
              onClick={() => {
                const current = active.find((e) => e.patientId === selected.id);
                if (current) onOpen(current.id);
              }}
            >
              Mở đợt đang khám
            </Button>
          }
        />
      )}
      <div className="desk-heading">
        <div>
          <div className="desk-eyebrow">PATIENT SERVICES / TIẾP NHẬN</div>
          <Typography.Title level={2}>
            Quầy tiếp đón <span>01</span>
          </Typography.Title>
          <p>Tiếp nhận người bệnh · Đối chiếu thông tin · Phân phòng khám</p>
        </div>
        <div className="desk-shift">
          <span className="desk-online" />
          Đang phục vụ<small>{today}</small>
        </div>
      </div>
      <div className="desk-commandbar">
        <Button icon={<PlusOutlined />} onClick={reset} disabled={saving}>
          Tạo mới <kbd>Alt N</kbd>
        </Button>
        <Tooltip title="Cập nhật danh sách từ máy chủ">
          <Button
            aria-label="Làm mới quầy tiếp đón"
            icon={<ReloadOutlined />}
            onClick={() => onSaved()}
          />
        </Tooltip>
        <Button
          type="primary"
          icon={<CheckCircleOutlined />}
          loading={saving}
          onClick={() => form.submit()}
        >
          Đăng ký khám <kbd>Alt S</kbd>
        </Button>
      </div>
      {appointment && (
        <Alert
          type="info"
          showIcon
          className="desk-appointment"
          message={
            "Đang tiếp đón lịch hẹn #" +
            appointment.id +
            " · " +
            date(appointment.appointmentAt) +
            " · " +
            appointment.room
          }
          action={
            <Button size="small" onClick={() => setAppointment(null)}>
              Bỏ liên kết
            </Button>
          }
        />
      )}
      <Form
        form={form}
        layout="vertical"
        scrollToFirstError={{ block: "center", behavior: "smooth" }}
        initialValues={defaults}
        onFinish={submit}
        onFinishFailed={() => showFull(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.target instanceof HTMLInputElement)
            event.preventDefault();
        }}
        onValuesChange={(changed) => {
          if (changed.details?.emergency || changed.details?.priorityType)
            form.setFieldValue("priority", true);
          if ("birthDate" in changed) {
            const date = parseBirthDate(changed.birthDate);
            form.setFieldValue(
              "birthYear",
              date ? Number(date.slice(0, 4)) : undefined,
            );
          }
          if ("insuranceNumber" in changed) {
            form.setFieldsValue({
              insuranceNumber: normalizeInsuranceCard(changed.insuranceNumber),
              ...(changed.insuranceNumber?.trim() ? { payer: "BHYT" } : {}),
              benefitCode: undefined,
            });
          }
          if (
            "insuranceNumber" in changed ||
            "insuranceUntil" in changed ||
            "payer" in changed
          )
            setChecked("");
        }}
        requiredMark
        className="desk-form"
      >
        <ReceptionFormFields
          form={form}
          selected={selected}
          payer={payer}
          verifyInsurance={verifyInsurance}
          checked={checked}
          lookup={patientLookup}
          queuePanel={queuePanel}
          roomOptions={rooms.map((r) => ({
            value: r.name,
            label: `${r.code} · ${r.label}`,
          }))}
          appointmentRoom={appointment?.room}
        />
        <div className="desk-confirmbar">
          <div>
            <span className="desk-confirm-icon">
              <FileTextOutlined />
            </span>
            <div>
              <b>{patientName || "Người bệnh mới"}</b>
              <small>
                {room} <span>·</span>{" "}
                {payer === "BHYT" ? "BHYT mô phỏng" : "Khám dịch vụ"}{" "}
                {priority ? " · Ưu tiên" : ""}
              </small>
            </div>
          </div>
          <Space>
            <Button onClick={reset} disabled={saving}>
              Nhập lại
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={saving}
              icon={<ArrowRightOutlined />}
            >
              Lưu thông tin [F4]
            </Button>
          </Space>
        </div>
      </Form>
      <Modal
        open={scanOpen}
        title="Quét mã định danh"
        onCancel={() => setScanOpen(false)}
        onOk={() => applyScan()}
        okText="Đọc mã"
      >
        <p>
          Dùng máy quét USB hoặc dán nội dung QR CCCD, mã thẻ BHYT, mã người
          bệnh. Chức năng này không đọc ảnh OCR.
        </p>
        <Input.TextArea
          aria-label="Nội dung mã QR"
          value={scanText}
          onChange={(event) => setScanText(event.target.value)}
          rows={3}
        />
      </Modal>
      <Modal
        open={!!intakeRecord}
        title={`Phiếu tiếp nhận #${intakeRecord?.id || ""}`}
        width={900}
        onCancel={() => setIntakeRecord(null)}
        footer={
          <Button onClick={() => setIntakeRecord(null)}>Đóng phiếu</Button>
        }
      >
        <h3>{intakeRecord?.patientName}</h3>
        <p>
          {intakeRecord?.room} · {intakeRecord?.reason}
        </p>
        <p>Sinh hiệu: {intakeRecord?.vitals || "Chưa đo"}</p>
        {(() => {
          let details: Record<string, any> = {};
          try {
            details = JSON.parse(intakeRecord?.intakeDetails || "{}");
          } catch {}
          return (
            <>
              <Table
                size="small"
                rowKey="key"
                pagination={false}
                dataSource={Object.entries(details)
                  .filter(
                    ([key, value]) =>
                      detailLabels[key] && value !== "" && value !== null,
                  )
                  .map(([key, value]) => ({
                    key,
                    label: detailLabels[key],
                    value:
                      typeof value === "boolean"
                        ? value
                          ? "Có"
                          : "Không"
                        : String(value),
                  }))}
                columns={[
                  { title: "Thông tin", dataIndex: "label" },
                  { title: "Nội dung đã lưu", dataIndex: "value" },
                ]}
              />
              <h4>Người thụ hưởng</h4>
              <Table
                size="small"
                rowKey={(_, i) => String(i)}
                pagination={false}
                dataSource={details.beneficiaries || []}
                columns={[
                  { title: "Họ tên", dataIndex: "name" },
                  { title: "Quan hệ", dataIndex: "relation" },
                  { title: "SĐT", dataIndex: "phone" },
                  { title: "Giấy tờ", dataIndex: "document" },
                  { title: "Địa chỉ", dataIndex: "address" },
                ]}
              />
            </>
          );
        })()}
      </Modal>
      <section className="desk-panel desk-lists">
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            {
              key: "rooms",
              label: (
                <span>
                  <TeamOutlined /> Danh sách tiếp nhận{" "}
                  <Tag>{active.length}</Tag>
                </span>
              ),
              children: queue,
            },
            {
              key: "appointments",
              label: (
                <span>
                  <ClockCircleOutlined /> Lịch hẹn{" "}
                  <Tag>
                    {d.appointments.filter((a) => a.status === "BOOKED").length}
                  </Tag>
                </span>
              ),
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  scroll={{ x: "max-content" }}
                  dataSource={d.appointments
                    .slice()
                    .sort((a, b) =>
                      a.appointmentAt.localeCompare(b.appointmentAt),
                    )}
                  columns={[
                    { title: "NGƯỜI BỆNH", dataIndex: "patientName" },
                    {
                      title: "THỜI GIAN HẸN",
                      render: (_, a) => date(a.appointmentAt),
                    },
                    { title: "PHÒNG KHÁM", dataIndex: "room" },
                    { title: "TRẠNG THÁI", render: (_, a) => tagged(a.status) },
                    {
                      title: "",
                      render: (_, a) =>
                        a.status === "BOOKED" && (
                          <Button
                            onClick={() => {
                              const p = d.patients.find(
                                (p) => p.id === a.patientId,
                              );
                              if (p) {
                                selectPatient(p, a);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }
                            }}
                          >
                            Tiếp đón lịch hẹn
                          </Button>
                        ),
                    },
                  ]}
                />
              ),
            },
            {
              key: "patients",
              label: (
                <span>
                  <UserOutlined /> Hồ sơ người bệnh
                </span>
              ),
              children: (
                <>
                  <Input
                    prefix={<SearchOutlined />}
                    placeholder="Tra cứu hồ sơ theo tên, mã hoặc điện thoại"
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    className="desk-patient-search"
                  />
                  <Table
                    size="small"
                    rowKey="id"
                    scroll={{ x: "max-content" }}
                    dataSource={d.patients
                      .filter((p) =>
                        (
                          p.name +
                          " NB" +
                          String(p.id).padStart(5, "0") +
                          " NB" +
                          p.id +
                          " " +
                          p.id +
                          " " +
                          p.phone
                        )
                          .toLowerCase()
                          .includes(listSearch.toLowerCase()),
                      )
                      .sort((a, b) => b.id - a.id)}
                    columns={[
                      {
                        title: "MÃ NB",
                        render: (_, p) => "NB" + String(p.id).padStart(5, "0"),
                      },
                      { title: "HỌ VÀ TÊN", dataIndex: "name" },
                      { title: "NĂM SINH", dataIndex: "birthYear" },
                      { title: "ĐIỆN THOẠI", dataIndex: "phone" },
                      {
                        title: "",
                        render: (_, p) => (
                          <Button
                            onClick={() => {
                              selectPatient(p);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            Chọn hồ sơ
                          </Button>
                        ),
                      },
                    ]}
                  />
                  <Button onClick={onPatientModal}>+ Hồ sơ NB</Button>
                </>
              ),
            },
          ]}
        />
      </section>
      <InsuranceLookup
        open={insuranceOpen}
        onClose={() => setInsuranceOpen(false)}
        card={form.getFieldValue("insuranceNumber") || ""}
        name={form.getFieldValue("name") || ""}
        birth={
          form.getFieldValue("birthDate")
            ? String(form.getFieldValue("birthDate"))
                .split("-")
                .reverse()
                .join("/")
            : String(form.getFieldValue("birthYear") || "")
        }
      />
      <Modal
        open={!!ticket && ticketOpen}
        title="Đăng ký khám thành công"
        onCancel={() => setTicket(null)}
        footer={
          <Space>
            <Button
              type="primary"
              onClick={() => {
                setTicket(null);
                requestAnimationFrame(() =>
                  form.getFieldInstance("name")?.focus?.(),
                );
              }}
            >
              Tiếp nhận người tiếp theo
            </Button>
            <Button
              icon={<PrinterOutlined />}
              onClick={() => {
                document.body.classList.add("printing-intake");
                window.print();
                document.body.classList.remove("printing-intake");
              }}
            >
              In phiếu tiếp nhận
            </Button>
          </Space>
        }
      >
        {ticket && (
          <div className="intake-ticket">
            <Result
              status="success"
              title={"Số tiếp nhận #" + ticket.encounter.id}
              subTitle={"Người bệnh: " + ticket.patient.name}
            />
            <div className="desk-ticket-details">
              <p>
                Mã NB <b>NB{String(ticket.patient.id).padStart(5, "0")}</b>
              </p>
              <p>
                Phòng khám <b>{ticket.encounter.room}</b>
              </p>
              <p>
                Đối tượng <b>{labels[ticket.encounter.payer]}</b>
              </p>
              <p>
                Ngày đăng ký <b>{date(ticket.encounter.createdAt)}</b>
              </p>
              <p>
                Ưu tiên <b>{ticket.encounter.priority ? "Có" : "Không"}</b>
              </p>
            </div>
            <p className="desk-ticket-note">
              Phiếu thực hành HIS demo. Số tiếp nhận dùng chung theo đợt khám,
              chưa phải số thứ tự riêng của từng phòng.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
