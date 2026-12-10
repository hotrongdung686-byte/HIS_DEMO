export const workspaces = {
  admin: {
    title: "Quản trị hệ thống",
    subtitle: "Giám sát toàn viện và điều hành hệ thống",
    menus: [
      "overview",
      "reception",
      "appointments",
      "clinical",
      "ancillary",
      "inpatient",
      "cashier",
      "pharmacy",
      "stock",
      "support",
      "reports",
      "audit",
      "system",
      "permissions",
      "catalogs",
      "guide",
    ],
    tasks: [
      ["system", "Giám sát hệ thống"],
      ["reports", "Báo cáo toàn viện"],
      ["permissions", "Vai trò & quyền"],
    ],
  },
  reception: {
    title: "Không gian tiếp đón",
    subtitle: "Tiếp nhận, lịch hẹn và quản lý hồ sơ bệnh án",
    menus: [
      "overview",
      "reception",
      "appointments",
      "handoffs",
      "archive",
      "guide",
    ],
    tasks: [
      ["reception", "Tiếp nhận người bệnh"],
      ["appointments", "Tiếp đón lịch hẹn"],
      ["handoffs", "Lập bệnh án nhập viện"],
      ["archive", "Lưu trữ hồ sơ"],
    ],
  },
  doctor: {
    title: "Không gian bác sĩ",
    subtitle: "Khám bệnh, y lệnh và theo dõi điều trị",
    menus: [
      "overview",
      "clinical",
      "wardrounds",
      "ancillary",
      "followups",
      "discharges",
      "support",
      "guide",
    ],
    tasks: [
      ["clinical", "Khám ngoại trú / cấp cứu"],
      ["wardrounds", "Đi buồng & y lệnh"],
      ["discharges", "Tổng kết ra viện"],
    ],
  },
  nurse: {
    title: "Không gian điều dưỡng",
    subtitle: "Nhận bệnh, chăm sóc và hỗ trợ điều trị tại khoa",
    menus: [
      "overview",
      "inpatient",
      "care",
      "medications",
      "support",
      "meals",
      "guide",
    ],
    tasks: [
      ["inpatient", "Nhận bệnh & xếp giường"],
      ["care", "Ghi chăm sóc"],
      ["medications", "Thực hiện thuốc"],
      ["meals", "Quản lý suất ăn"],
    ],
  },
  technician: {
    title: "Không gian kỹ thuật viên",
    subtitle: "Cận lâm sàng và phiếu máu mô phỏng",
    menus: [
      "overview",
      "samples",
      "ancillary",
      "results",
      "bloodrequests",
      "bloodreturns",
      "guide",
    ],
    tasks: [
      ["samples", "Tiếp nhận & lấy mẫu"],
      ["ancillary", "Thực hiện chỉ định"],
      ["bloodrequests", "Lĩnh & cấp máu"],
    ],
  },
  cashier: {
    title: "Không gian thu ngân",
    subtitle: "Thu dịch vụ, tạm ứng, quyết toán và hoàn tiền",
    menus: [
      "overview",
      "cashier",
      "advances",
      "refunds",
      "reconciliation",
      "reports",
      "guide",
    ],
    tasks: [
      ["cashier", "Thu dịch vụ"],
      ["advances", "Tạm ứng & hoàn dư"],
      ["refunds", "Duyệt hoàn tiền"],
    ],
  },
  pharmacist: {
    title: "Không gian dược",
    subtitle: "Duyệt lĩnh, cấp phát và quản lý tồn kho",
    menus: ["overview", "pharmacy", "stock", "returns", "guide"],
    tasks: [
      ["pharmacy", "Cấp đơn thuốc"],
      ["stock", "Duyệt lĩnh kho"],
      ["returns", "Nhận trả thuốc"],
    ],
  },
};
export const screenLabels: Record<string, string> = {
  wardrounds: "Đi buồng & y lệnh",
  discharges: "Tổng kết & ra viện",
  followups: "Hẹn khám & chuyển tuyến",
  care: "Chăm sóc người bệnh",
  medications: "Thực hiện thuốc",
  samples: "Tiếp nhận & lấy mẫu",
  results: "Kết quả đã trả",
  advances: "Quản lý tạm ứng",
  refunds: "Yêu cầu hoàn tiền",
  reconciliation: "Đối chiếu thu chi",
  handoffs: "Tiếp nhận bệnh án",
  archive: "Lưu trữ bệnh án",
  returns: "Nhận trả thuốc",
  bloodrequests: "Lĩnh & cấp máu",
  bloodreturns: "Nhận trả máu",
  meals: "Duyệt & cấp suất ăn",
  system: "Trạng thái hệ thống",
  permissions: "Vai trò & quyền",
  catalogs: "Danh mục dịch vụ",
};

export type Workspace = keyof typeof workspaces;
export const retiredRoutes: Record<string, string> = {
  records: "reception",
  dietitian: "nurse",
  bloodbank: "technician",
  doctor_inpatient: "doctor",
};
export function rolesNormalized(roles: string[]) {
  return roles.map((r) => r.replace(/^ROLE_/, "").toLowerCase());
}
export function defaultWorkspace(roles: string[]) {
  const list = rolesNormalized(roles);
  return list.includes("patient")
    ? "client"
    : Object.keys(workspaces).find((r) => list.includes(r)) || "admin";
}
export function navigate(path: string) {
  history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
