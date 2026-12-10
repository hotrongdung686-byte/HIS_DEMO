export interface Patient {
  birthDate?: string;
  address?: string;
  nationalId?: string;
  occupation?: string;
  guardian?: string;
  nationality?: string;
  id: number;
  name: string;
  birthYear: number;
  sex: string;
  phone: string;
  allergy: string;
  insuranceNumber: string;
  insuranceUntil: string;
}
export interface Encounter {
  intakeDetails?: string;
  reason?: string;
  receptionNote?: string;
  visitType?: string;
  id: number;
  patientId: number;
  patientName: string;
  payer: string;
  insurancePercent: number;
  cardHeld: boolean;
  room: string;
  priority: boolean;
  status: string;
  diagnosis: string;
  clinicalNote: string;
  vitals: string;
  disposition: string;
  followup: string;
  depositBalance: number;
  bed: string | null;
  department: string;
  admissionFile: boolean;
  archived: boolean;
  outcome: string;
  progress: string;
  closed: boolean;
  createdAt: string;
}
export interface Order {
  id: number;
  encounterId: number;
  name: string;
  kind: string;
  price: number;
  insurancePrice: number;
  insuranceAmount: number;
  status: string;
  resultText: string;
  receiptId: number | null;
  patientPaid: number;
  refunded: boolean;
}
export interface Receipt {
  id: number;
  encounterId: number;
  type: string;
  amount: number;
  gross: number;
  insurance: number;
  discount: number;
  sponsor: number;
  otherSupport: number;
  depositUsed: number;
  depositRefund: number;
  method: string;
  reason: string;
  source: string;
  createdAt: string;
}
export interface Refund {
  id: number;
  encounterId: number;
  orderId: number;
  amount: number;
  reason: string;
  status: string;
}
export interface Prescription {
  id: number;
  encounterId: number;
  name: string;
  quantity: number;
  instruction: string;
  status: string;
}
export interface Stock {
  id: number;
  code: string;
  name: string;
  unit: string;
  warehouse: string;
  quantity: number;
  lot: string;
  expires: string;
}
export interface Transfer {
  id: number;
  fromItemId: number;
  toItemId: number;
  quantity: number;
  status: string;
}
export interface Appointment {
  id: number;
  patientId: number;
  patientName: string;
  room: string;
  appointmentAt: string;
  reason: string;
  status: string;
}
export interface Audit {
  id: number;
  actor: string;
  action: string;
  encounterId: number;
  createdAt: string;
}
export interface IntegrationEvent {
  id: number;
  eventType: string;
  encounterId: number;
  status: string;
  attempts: number;
  lastError: string;
}
export interface State {
  patients: Patient[];
  encounters: Encounter[];
  orders: Order[];
  receipts: Receipt[];
  refunds: Refund[];
  prescriptions: Prescription[];
  stock: Stock[];
  transfers: Transfer[];
  appointments: Appointment[];
  audit: Audit[];
  events: IntegrationEvent[];
}
export const money = (n: number = 0) => n.toLocaleString("vi-VN") + " ₫";
export const labels: Record<string, string> = {
  WAITING: "Chờ khám",
  CALLED: "Đã gọi số",
  EXAMINED: "Đã khám",
  ADMISSION_ORDERED: "Chỉ định nhập viện",
  ADMISSION_READY: "Đã lập bệnh án",
  INPATIENT: "Đang nội trú",
  CLOSED: "Đã kết thúc",
  ORDERED: "Chờ thực hiện",
  SAMPLED: "Đã lấy mẫu",
  PROCESSING: "Đang thực hiện",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REQUESTED: "Chờ duyệt",
  ISSUED: "Đã cấp / chờ nhận",
  DISPENSED: "Đã cấp",
  IN_TRANSIT: "Đang chuyển",
  RECEIVED: "Đã nhập",
  BOOKED: "Đã đặt",
  CHECKED_IN: "Đã tiếp đón",
  SELF: "Dịch vụ",
  BHYT: "BHYT",
  MAIN: "Kho chính",
  PHARMACY: "Kho phát thuốc",
  WARD: "Tủ trực",
  PAYMENT: "Thu dịch vụ",
  DEPOSIT: "Thu tạm ứng",
  DEPOSIT_REFUND: "Hoàn tạm ứng",
  SERVICE_REFUND: "Hoàn dịch vụ",
  COMPLETE: "Hoàn thành khám",
  OUTPATIENT: "Điều trị ngoại trú",
  TRANSFER_ROOM: "Chuyển phòng khám",
  REFER: "Chuyển tuyến",
  ADMIT: "Nhập viện",
  NO_SHOW: "Người bệnh không tới",
  CASH: "Tiền mặt",
  BANK: "Chuyển khoản",
  MOMO: "MoMo",
  VNPAY: "VNPay",
  EXAM: "Khám bệnh",
  LAB: "Xét nghiệm",
  IMAGING: "CĐHA / Thăm dò",
  PROCEDURE: "Thủ thuật",
  DRUG: "Thuốc",
  SUPPLY: "Vật tư y tế",
};
export const beds = [
  "Nội A-01",
  "Nội A-02",
  "Nội B-01",
  "Ngoại A-01",
  "Ngoại A-02",
  "Nhi A-01",
];
export const catalog = [
  { code: "EXAM", name: "Khám nội tổng hợp", kind: "EXAM", price: 100000, covered: 50000 },
  { code: "EXAM-SURG", name: "Khám ngoại tổng hợp", kind: "EXAM", price: 110000, covered: 50000 },
  { code: "EXAM-PED", name: "Khám nhi khoa", kind: "EXAM", price: 110000, covered: 50000 },
  { code: "EXAM-ENT", name: "Khám Tai - Mũi - Họng", kind: "EXAM", price: 120000, covered: 55000 },
  { code: "EXAM-OB", name: "Khám Sản - Phụ khoa", kind: "EXAM", price: 130000, covered: 60000 },
  { code: "CBC", name: "Công thức máu (CBC)", kind: "LAB", price: 50000, covered: 40000 },
  { code: "BIO-18", name: "Sinh hóa máu (Gan, Thận, Mỡ máu)", kind: "LAB", price: 180000, covered: 120000 },
  { code: "GLU", name: "Định lượng Glucose máu đói", kind: "LAB", price: 45000, covered: 35000 },
  { code: "URINE", name: "Tổng phân tích nước tiểu 10 thông số", kind: "LAB", price: 55000, covered: 40000 },
  { code: "RAPID-FLU", name: "Test nhanh Cúm A/B hoặc Sốt xuất huyết", kind: "LAB", price: 120000, covered: 0 },
  { code: "US", name: "Siêu âm bụng tổng quát", kind: "IMAGING", price: 150000, covered: 100000 },
  { code: "XR", name: "X-quang ngực thẳng kỹ thuật số", kind: "IMAGING", price: 120000, covered: 80000 },
  { code: "ECG", name: "Điện tâm đồ (ECG 12 chuyển đạo)", kind: "IMAGING", price: 90000, covered: 60000 },
  { code: "ENT-ENDO", name: "Nội soi Tai - Mũi - Họng ống mềm", kind: "IMAGING", price: 220000, covered: 120000 },
  { code: "CT-BRAIN", name: "Chụp CT Scanner sọ não không cản quang", kind: "IMAGING", price: 950000, covered: 600000 },
  { code: "SURGERY", name: "Thủ thuật tiểu phẫu mô phỏng", kind: "PROCEDURE", price: 1000000, covered: 600000 },
  { code: "DRESSING", name: "Thay băng, rửa vết thương & cắt chỉ", kind: "PROCEDURE", price: 120000, covered: 70000 },
  { code: "IV-DRIP", name: "Truyền dịch tĩnh mạch theo y lệnh", kind: "PROCEDURE", price: 150000, covered: 80000 },
  { code: "NEBULIZER", name: "Khí dung đường hô hấp", kind: "PROCEDURE", price: 80000, covered: 45000 },
];
export const pharmacyCatalog = [
  { code: "PARA-500", name: "Paracetamol 500mg (Hạ sốt, giảm đau)", category: "DRUG", unit: "viên" },
  { code: "AMOX-500", name: "Amoxicillin 500mg (Kháng sinh mô phỏng)", category: "DRUG", unit: "viên" },
  { code: "OMEP-20", name: "Omeprazole 20mg (Giảm tiết acid dạ dày)", category: "DRUG", unit: "viên" },
  { code: "CETI-10", name: "Cetirizine 10mg (Kháng dị ứng)", category: "DRUG", unit: "viên" },
  { code: "ORESOL", name: "Oresol 245 (Gói bù nước & điện giải)", category: "DRUG", unit: "gói" },
  { code: "VITC-500", name: "Vitamin C 500mg (Tăng đề kháng)", category: "DRUG", unit: "viên" },
  { code: "NACL-09", name: "Dung dịch NaCl 0.9% 500ml (Dịch truyền)", category: "DRUG", unit: "chai" },
  { code: "DEMO-A", name: "Thuốc mô phỏng A (Paracetamol cơ bản)", category: "DRUG", unit: "viên" },
  { code: "SYR-5ML", name: "Bơm tiêm vô trùng 5ml (Vật tư)", category: "SUPPLY", unit: "cái" },
  { code: "GAUZE-ST", name: "Gạc y tế vô trùng 10x10cm (Vật tư)", category: "SUPPLY", unit: "gói" },
  { code: "GLOVE-M", name: "Găng tay y tế không bột size M (Vật tư)", category: "SUPPLY", unit: "đôi" },
  { code: "IV-SET", name: "Bộ dây truyền dịch vô trùng (Vật tư)", category: "SUPPLY", unit: "bộ" },
  { code: "BANDAGE", name: "Băng cuộn y tế co giãn 10cm (Vật tư)", category: "SUPPLY", unit: "cuộn" },
];
export function bill(orders: Order[], discount = 0, sponsor = 0, other = 0) {
  const gross = orders.reduce((s, o) => s + o.price, 0),
    insurance = orders.reduce((s, o) => s + o.insuranceAmount, 0),
    reduction = Math.floor(((gross - insurance) * discount) / 100);
  return {
    gross,
    insurance,
    reduction,
    net: gross - insurance - reduction - sponsor - other,
  };
}
