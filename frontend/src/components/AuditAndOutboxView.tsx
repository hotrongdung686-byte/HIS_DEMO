import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Input, Space, Table, Tabs } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { api } from "../api";
import type { Audit, IntegrationEvent } from "../types";

type PageView<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

const fmt = (s: string) => new Date(s).toLocaleString("vi-VN");

export default function AuditAndOutboxView({
  events,
  fallbackAudit,
}: {
  events: IntegrationEvent[];
  fallbackAudit: Audit[];
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const auditQuery = useQuery({
    queryKey: ["audit-page", page, pageSize, q],
    queryFn: () =>
      api<PageView<Audit>>(
        `/audit/page?page=${page - 1}&size=${pageSize}&q=${encodeURIComponent(q.trim())}`,
      ),
    placeholderData: (prev) => prev,
  });

  const rows = auditQuery.data?.content || fallbackAudit.slice().reverse();
  const total = auditQuery.data?.totalElements ?? fallbackAudit.length;

  return (
    <Tabs
      items={[
        {
          key: "audit",
          label: "Nhật ký thao tác",
          children: (
            <Card
              extra={
                <Space>
                  <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    aria-label="Tìm nhật ký thao tác"
                    placeholder="Tìm tài khoản hoặc hành động…"
                    value={q}
                    onChange={(ev) => {
                      setQ(ev.target.value);
                      setPage(1);
                    }}
                    style={{ width: 260 }}
                  />
                </Space>
              }
            >
              {auditQuery.isError && (
                <Alert
                  type="warning"
                  showIcon
                  className="section"
                  message="Đang hiển thị nhật ký gần nhất từ bộ nhớ đệm"
                />
              )}
              <Table
                rowKey="id"
                loading={auditQuery.isFetching}
                scroll={{ x: "max-content" }}
                dataSource={rows}
                pagination={{
                  current: page,
                  pageSize,
                  total,
                  showSizeChanger: true,
                  pageSizeOptions: [10, 20, 50],
                  onChange: (nextPage, nextSize) => {
                    setPage(nextPage);
                    setPageSize(nextSize);
                  },
                }}
                columns={[
                  { title: "Thời gian", render: (_, a) => fmt(a.createdAt) },
                  { title: "Người thực hiện", dataIndex: "actor" },
                  { title: "Hành động", dataIndex: "action" },
                  { title: "Đợt", dataIndex: "encounterId" },
                ]}
              />
            </Card>
          ),
        },
        {
          key: "events",
          label: "Outbox tích hợp",
          children: (
            <Card>
              <Alert
                type="info"
                message="Sự kiện lưu cùng giao dịch nghiệp vụ. Bật his.integrations-enabled để gửi RabbitMQ. LIS/PACS/BHYT thật chưa được kết nối."
              />
              <Table
                rowKey="id"
                scroll={{ x: "max-content" }}
                dataSource={events}
                columns={[
                  { title: "Mã", dataIndex: "id" },
                  { title: "Loại", dataIndex: "eventType" },
                  { title: "Đợt", dataIndex: "encounterId" },
                  { title: "Trạng thái", dataIndex: "status" },
                  { title: "Số lần gửi", dataIndex: "attempts" },
                  { title: "Lỗi", dataIndex: "lastError" },
                ]}
              />
            </Card>
          ),
        },
      ]}
    />
  );
}
