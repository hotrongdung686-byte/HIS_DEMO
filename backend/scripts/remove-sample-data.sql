-- Run only through run-local-sql.ps1 -Backup after reviewing the selection.
-- Keep catalogs, configuration, users, and every patient without a known seed signature.
BEGIN;
SET LOCAL lock_timeout = '10s';
LOCK TABLE his_patient, his_encounter IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE sample_patients ON COMMIT DROP AS
SELECT id FROM his_patient WHERE
 (national_id ~ '^DEMO-RPT-[0-9]{8}-[0-9]{3}$' AND name LIKE '[MẪU] %')
 OR name ~ '^(TEST (FLOW|CASH|VNPAY|QUẦY THU|FORM ĐẦY ĐỦ)|E2E DEMO|UI QUẦY TIẾP ĐÓN) [0-9]{13}$'
 OR (name IN ('DEMO — Người bệnh nội trú','DEMO — Chờ lập bệnh án','DEMO — Chờ lưu trữ','DEMO — Yêu cầu hoàn dịch vụ') AND allergy='Dữ liệu thực hành')
 OR (name='Nguyễn Minh An' AND insurance_number='DEMO--1735284899')
 OR (name='Trần Hoài Thương' AND insurance_number='DEMO-627846483')
 OR (name='Lê Quang Huy' AND insurance_number='DEMO-456386400');
CREATE TEMP TABLE sample_encounters ON COMMIT DROP AS
SELECT id FROM his_encounter WHERE patient_id IN (SELECT id FROM sample_patients);
CREATE TEMP TABLE kept_patients ON COMMIT DROP AS SELECT * FROM his_patient WHERE id NOT IN (SELECT id FROM sample_patients);
CREATE TEMP TABLE kept_encounters ON COMMIT DROP AS SELECT * FROM his_encounter WHERE id NOT IN (SELECT id FROM sample_encounters);
CREATE TEMP TABLE sample_stock ON COMMIT DROP AS SELECT id FROM his_stockitem s
WHERE code='DEMO-A' AND lot='DEMO-2026' AND name='Thuốc mô phỏng A'
AND NOT EXISTS (SELECT 1 FROM his_prescription p WHERE p.drug_code=s.code AND p.encounter_id NOT IN (SELECT id FROM sample_encounters));
SELECT (SELECT count(*) FROM sample_patients) AS patients_to_remove,
       (SELECT count(*) FROM sample_encounters) AS visits_to_remove,
       (SELECT count(*) FROM kept_patients) AS patients_to_keep;
DELETE FROM medication_administration WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_caretask WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_online_payment WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_refundrequest WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_clinicalorder WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_prescription WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_receipt WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_integrationevent WHERE encounter_id IN (SELECT id FROM sample_encounters);
DELETE FROM his_auditentry WHERE encounter_id IN (SELECT id FROM sample_encounters) OR actor='demo-data-seed';
DELETE FROM his_appointment WHERE patient_id IN (SELECT id FROM sample_patients);
DELETE FROM portal_account WHERE patient_id IN (SELECT id FROM sample_patients);
DELETE FROM his_encounter WHERE id IN (SELECT id FROM sample_encounters);
DELETE FROM his_patient WHERE id IN (SELECT id FROM sample_patients);
DELETE FROM his_stocktransfer WHERE from_item_id IN (SELECT id FROM sample_stock) OR to_item_id IN (SELECT id FROM sample_stock);
DELETE FROM his_stockitem WHERE id IN (SELECT id FROM sample_stock);
DO $$ BEGIN
 IF EXISTS ((SELECT * FROM kept_patients EXCEPT SELECT * FROM his_patient) UNION ALL (SELECT * FROM his_patient EXCEPT SELECT * FROM kept_patients))
 OR EXISTS ((SELECT * FROM kept_encounters EXCEPT SELECT * FROM his_encounter) UNION ALL (SELECT * FROM his_encounter EXCEPT SELECT * FROM kept_encounters))
 THEN RAISE EXCEPTION 'Retained records changed; rolling back cleanup'; END IF;
END $$;
INSERT INTO his_auditentry(version,created_at,actor,action)
SELECT 0,now(),'data-maintenance','Theo yêu cầu chủ hệ thống: xóa ' || count(*) || ' hồ sơ mẫu/kiểm thử và dữ liệu liên quan; đã sao lưu trước khi xóa.' FROM sample_patients;
COMMIT;
SELECT id,name FROM his_patient ORDER BY id DESC;
