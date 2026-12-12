import { useRef, useState } from "react";
import IntakeDateInput from "./IntakeDateInput";
import BirthYearInput from "./BirthYearInput";
import {
  App,
  Button,
  Checkbox,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Table,
  type FormInstance,
} from "antd";
import {
  CameraOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  QrcodeOutlined,
  UserOutlined,
} from "@ant-design/icons";
import DateOfBirthInput from "./DateOfBirthInput";
import {
  birthAge,
  expandBirthYear,
  parseBirthDate,
  readInsuranceCard,
} from "./intake-utils";
import type { Patient } from "./types";

export const detailLabels: Record<string, string> = {
  subjectType: "Loại đối tượng",
  medicalSubject: "Mã đối tượng KCB",
  periodicGroup: "Đối tượng khám định kỳ",
  careType: "Đối tượng KCB",
  priorityType: "Phân loại ưu tiên",
  generalCheckup: "Khám SKTQ",
  emergency: "Cấp cứu",
  cardHeld: "Giữ thẻ BHYT",
  covid: "NB Covid",
  temporaryCard: "Tạo thẻ tạm",
  newborn: "Hồ sơ sinh",
  registeredAt: "Ngày đăng ký",
  counter: "Quầy tiếp đón",
  birthTime: "Giờ sinh",
  localAddress: "Phường/Xã, Tỉnh/TP",
  temporaryAddress: "Số nhà / Thôn / Xóm (tạm trú)",
  temporaryLocality: "Phường/Xã, Tỉnh/TP (tạm trú)",
  ethnicity: "Dân tộc",
  documentType: "Loại giấy tờ tùy thân",
  noDocument: "Không có giấy tờ tùy thân",
  documentIssuedAt: "Ngày cấp giấy tờ",
  referredBy: "Nơi giới thiệu",
  fiveYearAt: "TG đủ 5 năm liên tục",
  copayExemptFrom: "Miễn CCT từ ngày",
  copayExemptUntil: "Miễn CCT đến ngày",
  insuranceAddress: "Địa chỉ thẻ BHYT",
  regionCode: "Mã khu vực",
  returnVisit: "Hẹn khám",
  copayAccumulated: "Tiền lũy kế BNCCT",
  specialDisease: "Bệnh đặc hiệu",
  referralYearValid: "GCV có giá trị trong 01 năm",
  referralValidUntil: "Hiệu lực giấy chuyển",
  referralDate: "Ngày chuyển tuyến",
  referralNumber: "Số giấy chuyển",
  insuranceRegisteredAt: "Nơi đăng ký KCB ban đầu",
  insuranceFrom: "Thẻ có giá trị từ",
  guaranteeCompany: "Công ty bảo hiểm bảo lãnh",
  oldPatientCode: "Mã NB cũ",
  guardianRelation: "Mối quan hệ với NB",
  guardianSex: "Giới tính người bảo lãnh",
  guardianAddress: "Địa chỉ người bảo lãnh",
  employeeChild: "Con nhân viên",
  guardianPhone: "SĐT người bảo lãnh",
  guardianDocument: "Mã số giấy tờ người bảo lãnh",
  guardianSocialId: "Mã BHXH người bảo lãnh",
  guardianBirthDate: "Ngày sinh người bảo lãnh",
  guardianOccupation: "Nghề nghiệp người bảo lãnh",
  patientSource: "Nguồn người bệnh",
  referrer: "Người giới thiệu",
  measuredAt: "Ngày đo",
  measuredBy: "Người đo",
  glucose: "Đường huyết (mmol/l)",
  urine: "Nước tiểu (ml)",
  headCircumference: "Vòng đầu (cm)",
};
type Beneficiary = {
  name: string;
  relation: string;
  phone?: string;
  document?: string;
  address?: string;
};
const StoredValue = (_props: {
  value?: unknown;
  onChange?: (value: unknown) => void;
}) => null;
export default function ReceptionFormFields({
  form,
  selected,
  payer,
  verifyInsurance,
  checked,
  lookup,
  queuePanel,
  roomOptions,
  appointmentRoom,
}: {
  form: FormInstance;
  selected: Patient | null;
  payer: string;
  verifyInsurance: () => void;
  checked: string;
  lookup: React.ReactNode;
  queuePanel: React.ReactNode;
  roomOptions: { value: string; label: string }[];
  appointmentRoom?: string;
}) {
  const { message } = App.useApp();
  const birth = Form.useWatch("birthDate", form),
    yearOnly = Form.useWatch("birthYearOnly", form),
    year = Form.useWatch("birthYear", form),
    card = Form.useWatch("insuranceNumber", form),
    code = Form.useWatch("benefitCode", form);
  const details = Form.useWatch("details", { form, preserve: true }) || {};
  const benefit = readInsuranceCard(card, code),
    age = birthAge(parseBirthDate(birth));
  const [beneficiaryIndex, setBeneficiaryIndex] = useState<number | null>(null),
    [beneficiaryOpen, setBeneficiaryOpen] = useState(false),
    [guaranteeOpen, setGuaranteeOpen] = useState(false);
  const [beneficiaryForm] = Form.useForm<Beneficiary>();
  const photoInput = useRef<HTMLInputElement>(null);
  const beneficiaries: Beneficiary[] = details.beneficiaries || [];
  const text = (placeholder: string) => (
    <Input placeholder={placeholder} maxLength={500} />
  );
  const options = (values: string[], placeholder = "Chọn thông tin") => (
    <Select
      showSearch
      allowClear
      optionFilterProp="label"
      placeholder={placeholder}
      options={values.map((value) => ({ value, label: value }))}
    />
  );
  const dateInput = <IntakeDateInput />;
  const field = (
    name: string,
    label: string,
    node: React.ReactNode = text("Nhập " + label.toLowerCase()),
    span = 3,
    core = false,
    required = false,
  ) => (
    <Form.Item
      key={name}
      className={
        [
          "name",
          "phone",
          "reason",
          "payer",
          "room",
          "visitType",
          "sex",
          "address",
          "nationalId",
          "allergy",
          "localAddress",
          "insuranceRegisteredAt",
        ].includes(name)
          ? "intake-essential"
          : "intake-advanced"
      }
      name={core ? name : ["details", name]}
      label={label}
      style={{ gridColumn: `span ${span}` }}
      rules={
        required
          ? [
              {
                required: true,
                whitespace: true,
                message: "Nhập " + label.toLowerCase(),
              },
            ]
          : undefined
      }
    >
      {node}
    </Form.Item>
  );
  const extra = (name: string, node?: React.ReactNode, span = 3) =>
    field(name, detailLabels[name], node, span);
  const check = (name: string, label: string, core = false) => (
    <Form.Item
      name={core ? name : ["details", name]}
      valuePropName="checked"
      noStyle
    >
      <Checkbox>{label}</Checkbox>
    </Form.Item>
  );
  const heading = (label: string, key: string, action?: React.ReactNode) => (
    <header>
      <h3>{label}</h3>
      {action || (
        <span>
          Nhấn [{key}] để thêm {label.toLowerCase()}
        </span>
      )}
    </header>
  );
  async function photo(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5_000_000
    ) {
      message.error("Chọn ảnh JPG, PNG hoặc WebP dưới 5 MB");
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 180;
      canvas.height = 180;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, 180, 180);
      const scale = Math.min(180 / img.width, 180 / img.height);
      context.drawImage(
        img,
        (180 - img.width * scale) / 2,
        (180 - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      form.setFieldValue(
        ["details", "photo"],
        canvas.toDataURL("image/jpeg", 0.7),
      );
    } catch {
      message.error("Không đọc được ảnh");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return (
    <>
      <Form.Item name="insurancePercent" hidden>
        <InputNumber />
      </Form.Item>
      <Form.Item name={["details", "beneficiaries"]} hidden>
        <StoredValue />
      </Form.Item>
      <Form.Item name={["details", "photo"]} hidden>
        <StoredValue />
      </Form.Item>
      <div className="reference-top">
        <section className="reference-registration">
          <div className="reference-avatar">
            {details.photo ? (
              <img src={details.photo} alt="Ảnh người bệnh" />
            ) : (
              <UserOutlined />
            )}
            <Button
              aria-label="Chọn ảnh người bệnh"
              shape="circle"
              icon={<CameraOutlined />}
              onClick={() => photoInput.current?.click()}
            />
            <input
              ref={photoInput}
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => void photo(event.target.files?.[0])}
            />
          </div>
          <div className="reference-reason-fields">
            <div className="reference-identification">
              <label>
                Mã định danh <i>Quét QR CCCD, BHYT, mã NB, thẻ RFID</i>
              </label>
              {lookup}
            </div>
            {field(
              "reason",
              "Lý do đến khám",
              <Input.TextArea
                autoSize={{ minRows: 1, maxRows: 2 }}
                placeholder="Lý do đến khám"
              />,
              6,
              true,
              true,
            )}
            {extra(
              "medicalSubject",
              options(
                [
                  "Khám chữa bệnh dịch vụ",
                  "Khám chữa bệnh BHYT",
                  "Khám sức khỏe",
                  "Cấp cứu",
                ],
                "Mã đối tượng KCB",
              ),
              6,
            )}
            <div className="reference-two-fields">
              {extra(
                "periodicGroup",
                options(
                  ["Cá nhân", "Cơ quan / doanh nghiệp", "Học sinh / sinh viên"],
                  "Chọn đối tượng khám định kỳ",
                ),
              )}
              {extra(
                "careType",
                options(["Ngoại trú", "Khám cấp cứu", "Khám sức khỏe"]),
              )}
            </div>
            {extra(
              "priorityType",
              options(
                [
                  "Người cao tuổi",
                  "Trẻ em dưới 6 tuổi",
                  "Phụ nữ có thai",
                  "Người khuyết tật",
                  "Ưu tiên khác",
                ],
                "Chọn phân loại ưu tiên",
              ),
              6,
            )}
          </div>
          <div className="reference-subject-fields">
            {field(
              "payer",
              "Đối tượng [F10]",
              <Select
                options={[
                  { value: "SELF", label: "Không bảo hiểm" },
                  { value: "BHYT", label: "Bảo hiểm y tế" },
                ]}
              />,
              6,
              true,
              true,
            )}
            {extra(
              "subjectType",
              options(
                [
                  "Dịch vụ",
                  "BHYT đúng tuyến",
                  "BHYT chuyển tuyến",
                  "BHYT tự đến",
                  "Khám theo yêu cầu",
                ],
                "Chọn loại đối tượng",
              ),
              6,
            )}
            {field(
              "visitType",
              "Phân loại đối tượng",
              options(["Khám mới", "Tái khám", "Đặt hẹn"]),
              6,
              true,
            )}
            {field(
              "room",
              "Phòng khám tiếp nhận",
              <Select
                showSearch
                optionFilterProp="label"
                options={roomOptions}
                disabled={!!appointmentRoom}
              />,
              6,
              true,
              true,
            )}
          </div>
          <div className="reference-checks">
            <div>
              {check("priority", "Ưu tiên", true)}
              {check("generalCheckup", "Khám SKTQ")}
              {check("emergency", "Cấp cứu")}
              {check("cardHeld", "Giữ thẻ BHYT")}
              {check("covid", "NB Covid")}
              {check("temporaryCard", "Tạo thẻ tạm")}
              {check("newborn", "Hồ sơ sinh")}
            </div>
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => setGuaranteeOpen(true)}
            >
              Thông tin bảo hiểm bảo lãnh
            </Button>
          </div>
          <div className="reference-codes">
            <Form.Item label="Mã người bệnh">
              <Input
                readOnly
                value={
                  selected ? "NB" + String(selected.id).padStart(5, "0") : ""
                }
                placeholder="Tự cấp khi lưu"
              />
            </Form.Item>
            <Form.Item label="Mã hồ sơ">
              <Input disabled placeholder="Tự cấp khi lưu" />
            </Form.Item>
            {extra("registeredAt", <IntakeDateInput withTime />, 6)}
          </div>
        </section>
        {queuePanel}
      </div>
      <div className="reference-columns">
        <section className="intake-card" id="intake-personal">
          {heading("Thông tin cá nhân:", "F6")}
          <div className="reference-fields">
            {field("name", "Họ và tên", text("Nhập họ và tên"), 3, true, true)}
            {field(
              "phone",
              "Số điện thoại",
              <Input
                inputMode="tel"
                placeholder="Nhập số điện thoại"
                maxLength={30}
              />,
              3,
              true,
            )}
            <div className="reference-birth">
              <label>
                Ngày tháng năm sinh <em>*</em>
              </label>
              {yearOnly ? (
                <Form.Item
                  name="birthYear"
                  rules={[
                    { required: true, message: "Nhập năm sinh" },
                    {
                      validator: (_, v) =>
                        expandBirthYear(v ?? "")
                          ? Promise.resolve()
                          : Promise.reject(Error("Năm sinh không hợp lệ")),
                    },
                  ]}
                >
                  <BirthYearInput />
                </Form.Item>
              ) : (
                <Form.Item
                  name="birthDate"
                  rules={[
                    { required: true, message: "Nhập ngày sinh" },
                    {
                      validator: (_, v) =>
                        !v || parseBirthDate(v)
                          ? Promise.resolve()
                          : Promise.reject(Error("Ngày sinh không hợp lệ")),
                    },
                  ]}
                >
                  <DateOfBirthInput />
                </Form.Item>
              )}
            </div>
            <Form.Item
              className="intake-advanced intake-birthtime-field"
              name={["details", "birthTime"]}
              label={detailLabels.birthTime}
              style={{ gridColumn: "span 1" }}
            >
              <Input type="time" step={1} />
            </Form.Item>
            <Form.Item
              className="intake-age-field"
              label="Tuổi"
              style={{ gridColumn: "span 1" }}
            >
              <Input
                readOnly
                value={
                  age !== null && !yearOnly
                    ? age
                    : year
                      ? new Date().getFullYear() -
                        (expandBirthYear(year) || new Date().getFullYear())
                      : ""
                }
              />
            </Form.Item>
            {field(
              "sex",
              "Giới tính",
              options(["Nam", "Nữ", "Khác"]),
              2,
              true,
              true,
            )}
            <div className="reference-year-only">
              {check("birthYearOnly", "Chỉ biết năm sinh", true)}
              <small>Gõ 98 → 1998; 05 → 2005. Chọn 4 số để nhập đủ năm.</small>
            </div>
            {field(
              "address",
              "Số nhà / Thôn / Xóm",
              text("SN / Thôn / Xóm"),
              2,
              true,
            )}
            {extra("localAddress", text("Phường/Xã, Tỉnh/TP"), 4)}
            {extra("temporaryAddress", text("SN / Thôn / Xóm"), 2)}
            {extra("temporaryLocality", text("Phường/Xã, Tỉnh/Thành phố"), 4)}
            {extra(
              "ethnicity",
              options([
                "Kinh",
                "Tày",
                "Thái",
                "Mường",
                "Khmer",
                "Hoa",
                "Nùng",
                "Hmong",
                "Dao",
                "Khác",
              ]),
            )}
            {field("nationality", "Quốc tịch", text("Việt Nam"), 3, true)}
            {extra(
              "documentType",
              options([
                "Căn cước",
                "CMND",
                "Hộ chiếu",
                "Giấy khai sinh",
                "Giấy tờ khác",
              ]),
            )}
            <div className="reference-inline-check">
              {check("noDocument", "Không có giấy tờ tùy thân")}
            </div>
            {field(
              "nationalId",
              "Mã số giấy tờ tùy thân",
              <Input
                disabled={!!details.noDocument}
                placeholder="Mã số giấy tờ"
                maxLength={30}
              />,
              3,
              true,
            )}
            {extra("documentIssuedAt", dateInput)}
            {field("occupation", "Nghề nghiệp", text("Nghề nghiệp"), 3, true)}
            {field(
              "allergy",
              "Dị ứng đã ghi nhận",
              text("Chưa ghi nhận"),
              3,
              true,
            )}
          </div>
        </section>
        <section
          className={`intake-card ${payer === "BHYT" ? "insurance-needed" : "insurance-optional"}`}
          id="intake-insurance"
        >
          {heading("Thông tin BHYT", "F7")}
          <div className="reference-fields">
            {extra("referredBy", text("Chọn nơi giới thiệu"))}
            {extra("fiveYearAt", dateInput)}
            {extra("copayExemptFrom", dateInput, 2)}
            {extra("copayExemptUntil", dateInput, 2)}
            <div style={{ gridColumn: "span 2" }} />
            {extra("insuranceAddress", text("Nhập địa chỉ thẻ BHYT"), 4)}
            {extra(
              "regionCode",
              options(["K1", "K2", "K3"], "Chọn mã khu vực"),
              2,
            )}
            <div className="reference-inline-check">
              {check("returnVisit", "Hẹn khám")}
            </div>
            {extra(
              "copayAccumulated",
              <InputNumber
                min={0}
                precision={0}
                placeholder="Nhập tiền lũy kế BNCCT"
              />,
            )}
            <div className="reference-inline-check">
              {check("specialDisease", "Bệnh đặc hiệu")}
            </div>
            {extra(
              "referralYearValid",
              options(["Có", "Không"], "GCV có giá trị trong 01 năm"),
            )}
            {extra("referralValidUntil", dateInput)}
            {extra("referralDate", dateInput)}
            {extra("referralNumber", text("Số giấy chuyển"), 6)}
            <Form.Item
              name="insuranceNumber"
              label="Mã thẻ BHYT / mã số BHXH"
              style={{ gridColumn: "span 6" }}
              rules={
                payer === "BHYT"
                  ? [
                      { required: true, message: "Nhập mã thẻ BHYT" },
                      {
                        validator: (_, v) =>
                          ["legacy", "new"].includes(readInsuranceCard(v).kind)
                            ? Promise.resolve()
                            : Promise.reject(
                                Error("Mã thẻ gồm 15 ký tự hoặc 10 chữ số"),
                              ),
                      },
                    ]
                  : []
              }
            >
              <Input maxLength={30} placeholder="Mã thẻ BHYT / mã số BHXH" />
            </Form.Item>
            {benefit.kind === "new" && payer === "BHYT" && (
              <Form.Item
                name="benefitCode"
                label="Mã quyền lợi in riêng trên thẻ"
                style={{ gridColumn: "span 6" }}
                rules={[{ required: true, message: "Chọn mã quyền lợi" }]}
              >
                <Select
                  options={[1, 2, 3, 4, 5].map((value) => ({
                    value,
                    label: `Mã ${value} · ${value === 3 ? 95 : value === 4 ? 80 : 100}%`,
                  }))}
                />
              </Form.Item>
            )}
            {extra("insuranceFrom", dateInput)}
            <Form.Item
              name="insuranceUntil"
              label="Có giá trị đến"
              style={{ gridColumn: "span 3" }}
              rules={
                payer === "BHYT"
                  ? [{ required: true, message: "Nhập hạn thẻ" }]
                  : []
              }
            >
              <IntakeDateInput />
            </Form.Item>
            {extra("insuranceRegisteredAt", text("Nơi đăng ký KCB ban đầu"), 6)}
            <div className="intake-benefit reference-benefit">
              <span>Mức hưởng theo mã</span>
              <strong>
                {payer === "BHYT" && benefit.percent
                  ? `${benefit.percent}%`
                  : "—"}
              </strong>
              <Button disabled={payer !== "BHYT"} onClick={verifyInsurance}>
                Tra cứu BHYT
              </Button>
            </div>
            {checked && (
              <div className="desk-insurance-feedback reference-wide">
                {checked}
              </div>
            )}
            <small className="reference-wide reference-warning">
              Chưa xác minh với BHXH. Dữ liệu chuyển tuyến, miễn cùng chi trả và
              mức hưởng cần đối chiếu chứng từ.
            </small>
          </div>
        </section>
        <section className="intake-card" id="intake-extra">
          {heading("Thông tin bổ sung", "F8")}
          <div className="reference-fields">
            {field(
              "guardian",
              "Họ tên người bảo lãnh",
              text("Nhập họ tên người bảo lãnh"),
              3,
              true,
            )}
            {extra("guaranteeCompany", text("Công ty bảo hiểm bảo lãnh"))}
            {extra("oldPatientCode", text("Nhập mã NB cũ"))}
            {extra(
              "guardianRelation",
              options(
                [
                  "Bản thân",
                  "Cha",
                  "Mẹ",
                  "Vợ / chồng",
                  "Con",
                  "Anh / chị / em",
                  "Người giám hộ",
                  "Khác",
                ],
                "Chọn mối quan hệ với NB",
              ),
            )}
            {extra(
              "guardianSex",
              options(["Nam", "Nữ", "Khác"], "Chọn giới tính người bảo lãnh"),
            )}
            {extra("guardianAddress", text("Địa chỉ người bảo lãnh"))}
            {extra("employeeChild", text("Tên / mã nhân viên"))}
            {extra(
              "guardianPhone",
              <Input
                inputMode="tel"
                maxLength={30}
                placeholder="Nhập SĐT người bảo lãnh"
              />,
            )}
            {extra("guardianDocument", text("Mã số giấy tờ người bảo lãnh"))}
            {extra("guardianSocialId", text("Mã BHXH người bảo lãnh"))}
            {extra("guardianBirthDate", dateInput)}
            {extra("guardianOccupation", text("Nghề nghiệp người bảo lãnh"))}
            {extra(
              "patientSource",
              options(
                [
                  "Tự đến",
                  "Đặt lịch online",
                  "Chuyển tuyến",
                  "Giới thiệu",
                  "Cơ quan / doanh nghiệp",
                  "Khác",
                ],
                "Nguồn người bệnh",
              ),
            )}
            {extra("referrer", text("Người giới thiệu"))}
            {field(
              "receptionNote",
              "Ghi chú tiếp đón",
              <Input.TextArea rows={2} maxLength={1000} />,
              6,
              true,
            )}
          </div>
        </section>
      </div>
      <section className="intake-card reference-beneficiaries">
        {heading(
          "Thông tin người thụ hưởng",
          "",
          <Button
            type="primary"
            size="small"
            onClick={() => {
              setBeneficiaryIndex(null);
              beneficiaryForm.resetFields();
              setBeneficiaryOpen(true);
            }}
          >
            Thêm mới
          </Button>,
        )}
        {beneficiaries.length ? (
          <Table
            size="small"
            rowKey={(_, index) => String(index)}
            pagination={false}
            dataSource={beneficiaries}
            scroll={{ x: 650 }}
            columns={[
              { title: "Họ tên", dataIndex: "name" },
              { title: "Mối quan hệ", dataIndex: "relation" },
              { title: "Số điện thoại", dataIndex: "phone" },
              { title: "Giấy tờ", dataIndex: "document" },
              { title: "Địa chỉ", dataIndex: "address" },
              {
                title: "Thao tác",
                render: (_, row, index) => (
                  <>
                    <Button
                      type="text"
                      aria-label={`Sửa người thụ hưởng ${index + 1}`}
                      icon={<EditOutlined />}
                      onClick={() => {
                        setBeneficiaryIndex(index);
                        beneficiaryForm.setFieldsValue(row);
                        setBeneficiaryOpen(true);
                      }}
                    />
                    <Button
                      type="text"
                      danger
                      aria-label={`Xóa người thụ hưởng ${index + 1}`}
                      icon={<DeleteOutlined />}
                      onClick={() =>
                        form.setFieldValue(
                          ["details", "beneficiaries"],
                          beneficiaries.filter((_, i) => i !== index),
                        )
                      }
                    />
                  </>
                ),
              },
            ]}
          />
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Không có dữ liệu"
          />
        )}
      </section>
      <section className="intake-card intake-vitals" id="intake-vitals">
        {heading("Thông tin sinh hiệu", "F9")}
        <div className="reference-vitals">
          {extra("measuredAt", <IntakeDateInput withTime />)}
          {extra("measuredBy", text("Người đo"))}
          {(
            [
              { name: "temperature", label: "Nhiệt độ (°C)", min: 25, max: 45 },
              {
                name: "weight",
                label: "Cân nặng vào viện (kg)",
                min: 0.1,
                max: 500,
              },
              { name: "height", label: "Chiều cao (cm)", min: 10, max: 300 },
            ] as const
          ).map((f) => (
            <Form.Item
              key={f.name}
              name={f.name}
              label={f.label}
              rules={[
                {
                  type: "number",
                  min: f.min,
                  max: f.max,
                  message: `Nhập từ ${f.min} đến ${f.max}`,
                },
              ]}
            >
              <InputNumber min={f.min} max={f.max} placeholder={f.label} />
            </Form.Item>
          ))}
          <div className="reference-pressure">
            <label>Huyết áp (mmHg)</label>
            <div>
              <Form.Item name="systolic">
                <InputNumber
                  aria-label="HA tâm thu (mmHg)"
                  min={20}
                  max={300}
                  placeholder="Tâm thu"
                />
              </Form.Item>
              <span>/</span>
              <Form.Item name="diastolic">
                <InputNumber
                  aria-label="HA tâm trương (mmHg)"
                  min={10}
                  max={200}
                  placeholder="Tâm trương"
                />
              </Form.Item>
            </div>
          </div>
          <Form.Item
            name="spo2"
            label="SpO₂ (%)"
            rules={[{ type: "number", min: 0, max: 100 }]}
          >
            <InputNumber min={0} max={100} placeholder="Nhập SpO2" />
          </Form.Item>
          <Form.Item name="respiration" label="Nhịp thở (lần/phút)">
            <InputNumber min={1} max={100} placeholder="Nhịp thở" />
          </Form.Item>
          <Form.Item name="pulse" label="Nhịp mạch (lần/phút)">
            <InputNumber min={10} max={300} placeholder="Nhập nhịp mạch" />
          </Form.Item>
          {extra(
            "glucose",
            <InputNumber min={0} max={100} placeholder="Nhập đường huyết" />,
          )}
          {extra(
            "urine",
            <InputNumber min={0} max={20000} placeholder="Nhập nước tiểu" />,
          )}
          {extra(
            "headCircumference",
            <InputNumber min={0} max={100} placeholder="Nhập vòng đầu" />,
          )}
        </div>
      </section>
      <Modal
        open={beneficiaryOpen}
        title={
          beneficiaryIndex === null
            ? "Thêm người thụ hưởng"
            : "Sửa người thụ hưởng"
        }
        onCancel={() => setBeneficiaryOpen(false)}
        onOk={() => beneficiaryForm.submit()}
        okText="Lưu người thụ hưởng"
        destroyOnClose
      >
        <Form
          name="beneficiary"
          form={beneficiaryForm}
          layout="vertical"
          onFinish={(value) => {
            const next = [...beneficiaries];
            if (beneficiaryIndex === null) next.push(value);
            else next[beneficiaryIndex] = value;
            form.setFieldValue(["details", "beneficiaries"], next);
            setBeneficiaryOpen(false);
          }}
        >
          <Form.Item
            name="name"
            label="Họ tên người thụ hưởng"
            rules={[{ required: true, whitespace: true }]}
          >
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item
            name="relation"
            label="Mối quan hệ"
            rules={[{ required: true }]}
          >
            {options([
              "Cha",
              "Mẹ",
              "Vợ / chồng",
              "Con",
              "Người giám hộ",
              "Khác",
            ])}
          </Form.Item>
          <Form.Item name="phone" label="Số điện thoại">
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item name="document" label="Giấy tờ tùy thân">
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item name="address" label="Địa chỉ">
            <Input maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={guaranteeOpen}
        title="Thông tin bảo hiểm bảo lãnh"
        footer={
          <Button
            onClick={() => {
              setGuaranteeOpen(false);
              document
                .getElementById("intake-extra")
                ?.scrollIntoView({ block: "center" });
            }}
          >
            Nhập thông tin bổ sung
          </Button>
        }
        onCancel={() => setGuaranteeOpen(false)}
      >
        <p>
          Công ty: <b>{details.guaranteeCompany || "Chưa ghi nhận"}</b>
        </p>
        <p>
          Người bảo lãnh:{" "}
          <b>{form.getFieldValue("guardian") || "Chưa ghi nhận"}</b>
        </p>
        <p>SĐT: {details.guardianPhone || "—"}</p>
        <p>
          Thông tin được lưu cùng phiếu tiếp nhận; chưa có kết nối xác nhận bảo
          lãnh với công ty bảo hiểm.
        </p>
      </Modal>
    </>
  );
}
