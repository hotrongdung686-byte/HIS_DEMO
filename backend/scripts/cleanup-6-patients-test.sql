-- Don sach RIENG bo du lieu [TEST] (national_id LIKE 'TEST-HIS-%').
-- Khong anh huong toi bat ky du lieu nguoi benh hay giao dich nao khac.
BEGIN;
DELETE FROM his_prescription WHERE encounter_id IN (SELECT e.id FROM his_encounter e JOIN his_patient p ON p.id = e.patient_id WHERE p.national_id LIKE 'TEST-HIS-%');
DELETE FROM his_clinicalorder WHERE encounter_id IN (SELECT e.id FROM his_encounter e JOIN his_patient p ON p.id = e.patient_id WHERE p.national_id LIKE 'TEST-HIS-%');
DELETE FROM his_receipt WHERE encounter_id IN (SELECT e.id FROM his_encounter e JOIN his_patient p ON p.id = e.patient_id WHERE p.national_id LIKE 'TEST-HIS-%');
DELETE FROM his_encounter WHERE patient_id IN (SELECT id FROM his_patient WHERE national_id LIKE 'TEST-HIS-%');
DELETE FROM his_patient WHERE national_id LIKE 'TEST-HIS-%';
INSERT INTO his_auditentry(version, created_at, actor, action)
VALUES (0, now(), 'cleanup-6-patients-test', 'Dọn sạch bộ dữ liệu [TEST] (TEST-HIS-*)');
COMMIT;
