import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Typography } from "antd";
import type { Encounter, Patient } from "./types";

export default function PatientContext({
  encounter,
  patient,
  status,
}: {
  encounter: Encounter;
  patient?: Patient;
  status: ReactNode;
}) {
  const banner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = banner.current;
    if (!element) return;
    const update = () =>
      element.parentElement?.style.setProperty(
        "--patient-context-height",
        `${element.getBoundingClientRect().height}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="patient-banner" ref={banner}>
      <div className="patient-avatar" aria-hidden="true">
        {encounter.patientName.charAt(0)}
      </div>
      <div>
        <Typography.Title level={4}>{encounter.patientName}</Typography.Title>
        <div className="patient-context-details">
          <span>NB{String(encounter.patientId).padStart(5, "0")}</span>
          <span>
            {patient?.sex || "Chưa ghi nhận giới tính"} ·{" "}
            {patient?.birthYear
              ? `Sinh năm ${patient.birthYear}`
              : "Chưa ghi nhận năm sinh"}
          </span>
          <span>
            Đợt #{encounter.id} · {encounter.room}
          </span>
        </div>
        <div className="sub">Dị ứng: {patient?.allergy || "Chưa ghi nhận"}</div>
      </div>
      <div className="status">{status}</div>
    </div>
  );
}
