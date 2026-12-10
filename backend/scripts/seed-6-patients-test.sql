-- Du lieu mau [TEST] cho do an: 3 NB ngoai tru + 3 NB noi tru, chia dich vu & thuoc/vat tu day du.
-- An toan & idempotent: khong sua/xoa du lieu hien co; chay lai khong bi trung lap.
-- Don sach rieng bo du lieu nay bang: scripts/cleanup-6-patients-test.sql

BEGIN;

DO $seed$
DECLARE
  pid bigint;
  eid bigint;
  rid bigint;
  bed_pick text;
  now_ts timestamptz := now();
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('HIS_TEST_6_PATIENTS_SEED'));

  -- =========================================================================
  -- 1) NGOAI TRU 1: [TEST] Nguyen Van Hung (BHYT 80%, Noi tong hop)
  --    Da kham + da thanh toan + CLS hoan tat + don thuoc cho Duoc cap
  -- =========================================================================
  IF NOT EXISTS (SELECT 1 FROM his_patient WHERE national_id = 'TEST-HIS-OP-001') THEN
    INSERT INTO his_patient(version, created_at, name, birth_year, sex, phone, allergy, insurance_number, insurance_until, address, national_id, occupation, nationality)
    VALUES (0, now_ts - interval '95 minutes', '[TEST] Nguyễn Văn Hùng', 1986, 'Nam', '0901000101', 'Không ghi nhận', 'DN4010000101001', '2027-12-31', 'Quận 1, TP. Hồ Chí Minh (Dữ liệu TEST)', 'TEST-HIS-OP-001', 'Kỹ sư', 'Việt Nam')
    RETURNING id INTO pid;

    INSERT INTO his_encounter(version, created_at, patient_id, patient_name, payer, insurance_percent, card_held, room, priority, status, diagnosis, reason, reception_note, visit_type, clinical_note, vitals, disposition, followup, deposit_balance, admission_file, archived, closed)
    VALUES (0, now_ts - interval '90 minutes', pid, '[TEST] Nguyễn Văn Hùng', 'BHYT', 80, false, 'Nội tổng hợp', false, 'EXAMINED',
      'Viêm dạ dày - tá tràng cấp, theo dõi rối loạn lipid máu',
      'Đau âm ỉ thượng vị 3 ngày, ợ chua sau ăn',
      'Dữ liệu TEST ngoại trú 1',
      'Khám mới',
      'Bệnh nhân tỉnh, tiếp xúc tốt. Bụng mềm, ấn tức nhẹ thượng vị. Đã có kết quả sinh hóa và siêu âm bụng.',
      'Mạch 78 l/p · HA 125/80 mmHg · Nhiệt 36.8°C · SpO2 99%',
      'OUTPATIENT', 'Tái khám sau 14 ngày', 0, false, false, false)
    RETURNING id INTO eid;

    -- BHYT 80% tren gia huong: EXAM(50k->40k), BIO-18(120k->96k), US(100k->80k) => BHYT 216k, BN dong 214k
    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '75 minutes', eid, 'PAYMENT', 214000, 430000, 216000, 0, 0, 0, 0, 0, 'CASH', 'Thanh toán ngoại trú [TEST]', 'TEST_6_PATIENTS')
    RETURNING id INTO rid;

    INSERT INTO his_clinicalorder(version, created_at, encounter_id, name, kind, price, insurance_price, insurance_amount, status, result_text, receipt_id, patient_paid, refunded)
    VALUES
      (0, now_ts - interval '90 minutes', eid, 'Khám nội tổng hợp', 'EXAM', 100000, 50000, 40000, 'COMPLETED', NULL, rid, 60000, false),
      (0, now_ts - interval '82 minutes', eid, 'Sinh hóa máu (Gan, Thận, Mỡ máu)', 'LAB', 180000, 120000, 96000, 'COMPLETED', 'Cholesterol TP: 5.8 mmol/L (tăng nhẹ); AST: 28 U/L; ALT: 31 U/L; Creatinin: 82 µmol/L.', rid, 84000, false),
      (0, now_ts - interval '82 minutes', eid, 'Siêu âm bụng tổng quát', 'IMAGING', 150000, 100000, 80000, 'COMPLETED', 'Gan nhiễm mỡ độ I; túi mật, tụy, lách, hai thận chưa thấy bất thường; không dịch tự do ổ bụng.', rid, 70000, false);

    INSERT INTO his_prescription(version, created_at, encounter_id, drug_code, name, quantity, instruction, status)
    VALUES
      (0, now_ts - interval '60 minutes', eid, 'OMEP-20', 'Omeprazole 20mg (Giảm tiết acid dạ dày)', 14, 'Uống 1 viên trước ăn sáng 30 phút x 14 ngày', 'PENDING');
  END IF;

  -- =========================================================================
  -- 2) NGOAI TRU 2: [TEST] Tran Thi Mai Anh (Tu chi tra SELF, Ngoai tong hop)
  --    Dang kham + 4 dich vu chua thu tien (de Thu ngan & KTV thao tac)
  -- =========================================================================
  IF NOT EXISTS (SELECT 1 FROM his_patient WHERE national_id = 'TEST-HIS-OP-002') THEN
    INSERT INTO his_patient(version, created_at, name, birth_year, sex, phone, allergy, address, national_id, occupation, nationality)
    VALUES (0, now_ts - interval '65 minutes', '[TEST] Trần Thị Mai Anh', 1994, 'Nữ', '0901000102', 'Dị ứng nhẹ phấn hoa', 'Quận 3, TP. Hồ Chí Minh (Dữ liệu TEST)', 'TEST-HIS-OP-002', 'Nhân viên văn phòng', 'Việt Nam')
    RETURNING id INTO pid;

    INSERT INTO his_encounter(version, created_at, patient_id, patient_name, payer, insurance_percent, card_held, room, priority, status, diagnosis, reason, reception_note, visit_type, clinical_note, vitals, deposit_balance, admission_file, archived, closed)
    VALUES (0, now_ts - interval '60 minutes', pid, '[TEST] Trần Thị Mai Anh', 'SELF', 0, false, 'Ngoại tổng hợp', false, 'CALLED',
      'Đau ngực phải nhẹ, kiểm tra tổng quát tiền thủ thuật',
      'Đau nhẹ vùng ngực phải khi vận động mạnh, muốn kiểm tra tổng quát',
      'Dữ liệu TEST ngoại trú 2 — chờ thu ngân thu phí CLS',
      'Khám mới',
      'Đã gọi vào phòng khám. Chỉ định công thức máu, X-quang ngực và điện tâm đồ.',
      'Mạch 82 l/p · HA 115/75 mmHg · Nhiệt 36.6°C · SpO2 99%',
      0, false, false, false)
    RETURNING id INTO eid;

    INSERT INTO his_clinicalorder(version, created_at, encounter_id, name, kind, price, insurance_price, insurance_amount, status, receipt_id, patient_paid, refunded)
    VALUES
      (0, now_ts - interval '60 minutes', eid, 'Khám ngoại tổng hợp', 'EXAM', 110000, 0, 0, 'ORDERED', NULL, 0, false),
      (0, now_ts - interval '55 minutes', eid, 'Công thức máu (CBC)', 'LAB', 50000, 0, 0, 'ORDERED', NULL, 0, false),
      (0, now_ts - interval '55 minutes', eid, 'X-quang ngực thẳng kỹ thuật số', 'IMAGING', 120000, 0, 0, 'ORDERED', NULL, 0, false),
      (0, now_ts - interval '55 minutes', eid, 'Điện tâm đồ (ECG 12 chuyển đạo)', 'IMAGING', 90000, 0, 0, 'ORDERED', NULL, 0, false);
  END IF;

  -- =========================================================================
  -- 3) NGOAI TRU 3: [TEST] Le Minh Khoi (BHYT 95%, Nhi, Uu tien)
  --    Da thu tien + CLS dang thuc hien (SAMPLE_COLLECTED/ORDERED) + don thuoc
  -- =========================================================================
  IF NOT EXISTS (SELECT 1 FROM his_patient WHERE national_id = 'TEST-HIS-OP-003') THEN
    INSERT INTO his_patient(version, created_at, name, birth_year, sex, phone, allergy, insurance_number, insurance_until, address, national_id, guardian, nationality)
    VALUES (0, now_ts - interval '50 minutes', '[TEST] Lê Minh Khôi', 2019, 'Nam', '0901000103', 'Không ghi nhận', 'TE1790000103003', '2027-08-31', 'Quận Bình Thạnh, TP. Hồ Chí Minh (Dữ liệu TEST)', 'TEST-HIS-OP-003', 'Lê Văn Minh (Cha)', 'Việt Nam')
    RETURNING id INTO pid;

    INSERT INTO his_encounter(version, created_at, patient_id, patient_name, payer, insurance_percent, card_held, room, priority, status, diagnosis, reason, reception_note, visit_type, clinical_note, vitals, disposition, followup, deposit_balance, admission_file, archived, closed)
    VALUES (0, now_ts - interval '45 minutes', pid, '[TEST] Lê Minh Khôi', 'BHYT', 95, false, 'Nhi', true, 'EXAMINED',
      'Viêm phế quản cấp / Theo dõi cúm mùa ở trẻ em',
      'Sốt 38.6°C, ho đờm nhẹ, sổ mũi 2 ngày',
      'Dữ liệu TEST ngoại trú 3 — trẻ em ưu tiên',
      'Khám mới',
      'Trẻ tỉnh, chơi được, họng đỏ nhẹ, phổi có ran ẩm rải rác. Đã khí dung, chờ kết quả test nhanh cúm & nội soi TMH.',
      'Mạch 104 l/p · Nhiệt 38.2°C · Nhịp thở 26 l/p · SpO2 98%',
      'OUTPATIENT', 'Tái khám sau 3 ngày hoặc khi sốt cao khó hạ', 0, false, false, false)
    RETURNING id INTO eid;

    -- BHYT 95%: EXAM-PED(50k->47.5k), RAPID-FLU(0->0), NEBULIZER(45k->42.75k), ENT-ENDO(120k->114k) => BHYT 204250, BN dong 325750
    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '40 minutes', eid, 'PAYMENT', 325750, 530000, 204250, 0, 0, 0, 0, 0, 'VNPAY', 'Thanh toán ngoại trú [TEST]', 'TEST_6_PATIENTS')
    RETURNING id INTO rid;

    INSERT INTO his_clinicalorder(version, created_at, encounter_id, name, kind, price, insurance_price, insurance_amount, status, result_text, receipt_id, patient_paid, refunded)
    VALUES
      (0, now_ts - interval '45 minutes', eid, 'Khám nhi khoa', 'EXAM', 110000, 50000, 47500, 'COMPLETED', NULL, rid, 62500, false),
      (0, now_ts - interval '42 minutes', eid, 'Test nhanh Cúm A/B hoặc Sốt xuất huyết', 'LAB', 120000, 0, 0, 'SAMPLE_COLLECTED', NULL, rid, 120000, false),
      (0, now_ts - interval '42 minutes', eid, 'Khí dung đường hô hấp', 'PROCEDURE', 80000, 45000, 42750, 'COMPLETED', 'Đã khí dung nước muối sinh lý 15 phút, trẻ dễ thở hơn.', rid, 37250, false),
      (0, now_ts - interval '42 minutes', eid, 'Nội soi Tai - Mũi - Họng ống mềm', 'IMAGING', 220000, 120000, 114000, 'ORDERED', NULL, rid, 106000, false);

    INSERT INTO his_prescription(version, created_at, encounter_id, drug_code, name, quantity, instruction, status)
    VALUES
      (0, now_ts - interval '30 minutes', eid, 'PARA-500', 'Paracetamol 500mg (Hạ sốt, giảm đau)', 6, 'Uống 1/2 viên khi sốt >= 38.5°C, cách mỗi 6 giờ', 'PENDING'),
      (0, now_ts - interval '30 minutes', eid, 'ORESOL', 'Oresol 245 (Gói bù nước & điện giải)', 5, 'Pha 1 gói với 200ml nước đun sôi để nguội, uống từng ngụm', 'PENDING');
  END IF;

  -- =========================================================================
  -- 4) NOI TRU 1: [TEST] Pham Quoc Bao (BHYT 80%, Khoa Noi tong hop)
  --    Tam ung 3.000.000d + giuong Noi + ECG, GLU, CT-BRAIN, IV-DRIP + thuoc/VT
  -- =========================================================================
  IF NOT EXISTS (SELECT 1 FROM his_patient WHERE national_id = 'TEST-HIS-IP-001') THEN
    SELECT b INTO bed_pick
    FROM unnest(ARRAY['Nội A-01','Nội A-02','Nội B-01','Ngoại A-01','Ngoại A-02','Nhi A-01']) b
    WHERE NOT EXISTS (SELECT 1 FROM his_encounter WHERE bed = b AND NOT closed)
    LIMIT 1;

    INSERT INTO his_patient(version, created_at, name, birth_year, sex, phone, allergy, insurance_number, insurance_until, address, national_id, occupation, nationality)
    VALUES (0, now_ts - interval '240 minutes', '[TEST] Phạm Quốc Bảo', 1972, 'Nam', '0902000201', 'Không ghi nhận', 'HT3790000201001', '2027-12-31', 'Quận 5, TP. Hồ Chí Minh (Dữ liệu TEST)', 'TEST-HIS-IP-001', 'Hưu trí', 'Việt Nam')
    RETURNING id INTO pid;

    INSERT INTO his_encounter(version, created_at, patient_id, patient_name, payer, insurance_percent, card_held, room, priority, status, diagnosis, reason, reception_note, visit_type, clinical_note, vitals, disposition, deposit_balance, bed, department, admission_file, archived, progress, closed)
    VALUES (0, now_ts - interval '230 minutes', pid, '[TEST] Phạm Quốc Bảo', 'BHYT', 80, true, 'Nội tổng hợp', false,
      CASE WHEN bed_pick IS NOT NULL THEN 'INPATIENT' ELSE 'ADMISSION_READY' END,
      'Tăng huyết áp độ II kèm theo dõi thiếu máu cơ tim cục bộ',
      'Đau đầu vùng chẩm, chóng mặt, HA đo tại nhà 170/100 mmHg',
      'Dữ liệu TEST nội trú 1 — khoa Nội tổng hợp',
      'Khám mới',
      'Chỉ định nhập viện khoa Nội theo dõi huyết áp, điện tâm đồ và chụp CT sọ não loại trừ tai biến.',
      'Mạch 88 l/p · HA 165/95 mmHg · Nhiệt 36.7°C · SpO2 97%',
      'ADMIT', 3000000, bed_pick, 'Nội tổng hợp', true, false,
      to_char(now_ts - interval '120 minutes', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || ' | nurse: Đã tiếp nhận người bệnh vào giường, thiết lập đường truyền NaCl 0.9% và theo dõi HA mỗi 4 giờ.' || E'\n' ||
      to_char(now_ts - interval '180 minutes', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || ' | doctor: Bệnh nhân tỉnh, còn đau đầu nhẹ, chỉ định chụp CT sọ não không cản quang.',
      false)
    RETURNING id INTO eid;

    -- Thu phi kham ngoai tru truoc nhap vien
    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '215 minutes', eid, 'PAYMENT', 60000, 100000, 40000, 0, 0, 0, 0, 0, 'CASH', 'Thanh toán khám ngoại trú trước nhập viện [TEST]', 'TEST_6_PATIENTS')
    RETURNING id INTO rid;

    -- Phieu tam ung nhap vien 3.000.000d
    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '200 minutes', eid, 'DEPOSIT', 3000000, 0, 0, 0, 0, 0, 0, 0, 'BANK', 'Tạm ứng nhập viện khoa Nội [TEST]', 'TEST_6_PATIENTS');

    INSERT INTO his_clinicalorder(version, created_at, encounter_id, name, kind, price, insurance_price, insurance_amount, status, result_text, receipt_id, patient_paid, refunded)
    VALUES
      (0, now_ts - interval '230 minutes', eid, 'Khám nội tổng hợp', 'EXAM', 100000, 50000, 40000, 'COMPLETED', NULL, rid, 60000, false),
      (0, now_ts - interval '185 minutes', eid, 'Điện tâm đồ (ECG 12 chuyển đạo)', 'IMAGING', 90000, 60000, 48000, 'COMPLETED', 'Nhịp xoang đều 88 l/p; ST chênh nhẹ chuyển đạo V4-V6, đề nghị theo dõi.', NULL, 0, false),
      (0, now_ts - interval '185 minutes', eid, 'Định lượng Glucose máu đói', 'LAB', 45000, 35000, 28000, 'COMPLETED', 'Glucose máu đói: 6.1 mmol/L.', NULL, 0, false),
      (0, now_ts - interval '170 minutes', eid, 'Truyền dịch tĩnh mạch theo y lệnh', 'PROCEDURE', 150000, 80000, 64000, 'COMPLETED', 'Đã truyền 500ml NaCl 0.9% tốc độ XX giọt/phút, ổn định.', NULL, 0, false),
      (0, now_ts - interval '150 minutes', eid, 'Chụp CT Scanner sọ não không cản quang', 'IMAGING', 950000, 600000, 480000, 'ORDERED', NULL, NULL, 0, false);

    INSERT INTO his_prescription(version, created_at, encounter_id, drug_code, name, quantity, instruction, status)
    VALUES
      (0, now_ts - interval '175 minutes', eid, 'NACL-09', 'Dung dịch NaCl 0.9% 500ml (Dịch truyền)', 2, 'Truyền tĩnh mạch chậm theo y lệnh', 'DISPENSED'),
      (0, now_ts - interval '175 minutes', eid, 'IV-SET', 'Bộ dây truyền dịch vô trùng (Vật tư)', 2, 'Dùng cho truyền dịch tại khoa Nội', 'DISPENSED'),
      (0, now_ts - interval '110 minutes', eid, 'PARA-500', 'Paracetamol 500mg (Hạ sốt, giảm đau)', 10, 'Uống 1 viên khi đau đầu nhiều', 'PENDING');
  END IF;

  -- =========================================================================
  -- 5) NOI TRU 2: [TEST] Hoang Thi Lan Phuong (SELF, Khoa Ngoai tong hop)
  --    Tam ung 5.000.000d + giuong Ngoai + SURGERY, DRESSING, CBC, URINE + thuoc/VT
  -- =========================================================================
  IF NOT EXISTS (SELECT 1 FROM his_patient WHERE national_id = 'TEST-HIS-IP-002') THEN
    SELECT b INTO bed_pick
    FROM unnest(ARRAY['Ngoại A-01','Ngoại A-02','Nội B-01','Nội A-02','Nội A-01','Nhi A-01']) b
    WHERE NOT EXISTS (SELECT 1 FROM his_encounter WHERE bed = b AND NOT closed)
    LIMIT 1;

    INSERT INTO his_patient(version, created_at, name, birth_year, sex, phone, allergy, address, national_id, occupation, nationality)
    VALUES (0, now_ts - interval '200 minutes', '[TEST] Hoàng Thị Lan Phương', 1989, 'Nữ', '0902000202', 'Không ghi nhận', 'TP. Thủ Đức, TP. Hồ Chí Minh (Dữ liệu TEST)', 'TEST-HIS-IP-002', 'Kế toán', 'Việt Nam')
    RETURNING id INTO pid;

    INSERT INTO his_encounter(version, created_at, patient_id, patient_name, payer, insurance_percent, card_held, room, priority, status, diagnosis, reason, reception_note, visit_type, clinical_note, vitals, disposition, deposit_balance, bed, department, admission_file, archived, progress, closed)
    VALUES (0, now_ts - interval '195 minutes', pid, '[TEST] Hoàng Thị Lan Phương', 'SELF', 0, false, 'Ngoại tổng hợp', false,
      CASE WHEN bed_pick IS NOT NULL THEN 'INPATIENT' ELSE 'ADMISSION_READY' END,
      'Hậu phẫu tiểu phẫu mô phỏng áp-xe mô mềm vùng cẳng tay phải',
      'Khối sưng nóng đỏ đau cẳng tay phải 4 ngày, hóa mủ',
      'Dữ liệu TEST nội trú 2 — khoa Ngoại tổng hợp',
      'Khám mới',
      'Đã thực hiện tiểu phẫu rạch dẫn lưu áp-xe mô phỏng, theo dõi vết mổ, kháng sinh và thay băng hàng ngày.',
      'Mạch 80 l/p · HA 118/74 mmHg · Nhiệt 37.1°C · SpO2 99%',
      'ADMIT', 5000000, bed_pick, 'Ngoại tổng hợp', true, false,
      to_char(now_ts - interval '90 minutes', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || ' | nurse: Vết mổ khô, gạc thấm ít dịch hồng, bệnh nhân giảm đau rõ.' || E'\n' ||
      to_char(now_ts - interval '150 minutes', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || ' | doctor: Hậu phẫu ngày 1 ổn định, duy trì kháng sinh uống và thay băng vô khuẩn mỗi sáng.',
      false)
    RETURNING id INTO eid;

    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '185 minutes', eid, 'PAYMENT', 110000, 110000, 0, 0, 0, 0, 0, 0, 'MOMO', 'Thanh toán khám ngoại trú trước nhập viện [TEST]', 'TEST_6_PATIENTS')
    RETURNING id INTO rid;

    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '175 minutes', eid, 'DEPOSIT', 5000000, 0, 0, 0, 0, 0, 0, 0, 'BANK', 'Tạm ứng nhập viện khoa Ngoại [TEST]', 'TEST_6_PATIENTS');

    INSERT INTO his_clinicalorder(version, created_at, encounter_id, name, kind, price, insurance_price, insurance_amount, status, result_text, receipt_id, patient_paid, refunded)
    VALUES
      (0, now_ts - interval '195 minutes', eid, 'Khám ngoại tổng hợp', 'EXAM', 110000, 0, 0, 'COMPLETED', NULL, rid, 110000, false),
      (0, now_ts - interval '165 minutes', eid, 'Công thức máu (CBC)', 'LAB', 50000, 0, 0, 'COMPLETED', 'WBC: 9.4 G/L; RBC: 4.5 T/L; Hb: 128 g/L; PLT: 245 G/L.', NULL, 0, false),
      (0, now_ts - interval '165 minutes', eid, 'Tổng phân tích nước tiểu 10 thông số', 'LAB', 55000, 0, 0, 'COMPLETED', 'Các chỉ số trong giới hạn bình thường; bạch cầu (-), nitrit (-).', NULL, 0, false),
      (0, now_ts - interval '160 minutes', eid, 'Thủ thuật tiểu phẫu mô phỏng', 'PROCEDURE', 1000000, 0, 0, 'COMPLETED', 'Rạch dẫn lưu áp-xe cẳng tay phải, bơm rửa sạch, đặt mèche dẫn lưu, cầm máu tốt.', NULL, 0, false),
      (0, now_ts - interval '80 minutes', eid, 'Thay băng, rửa vết thương & cắt chỉ', 'PROCEDURE', 120000, 0, 0, 'ORDERED', NULL, NULL, 0, false);

    INSERT INTO his_prescription(version, created_at, encounter_id, drug_code, name, quantity, instruction, status)
    VALUES
      (0, now_ts - interval '140 minutes', eid, 'GAUZE-ST', 'Gạc y tế vô trùng 10x10cm (Vật tư)', 10, 'Thay băng vô khuẩn vết mổ cẳng tay phải', 'DISPENSED'),
      (0, now_ts - interval '140 minutes', eid, 'BANDAGE', 'Băng cuộn y tế co giãn 10cm (Vật tư)', 3, 'Cố định băng vết thương sau thay băng', 'DISPENSED'),
      (0, now_ts - interval '100 minutes', eid, 'AMOX-500', 'Amoxicillin 500mg (Kháng sinh mô phỏng)', 14, 'Uống 1 viên x 2 lần/ngày sau ăn x 7 ngày', 'PENDING');
  END IF;

  -- =========================================================================
  -- 6) NOI TRU 3: [TEST] Vu Gia Han (BHYT 100%, Khoa Nhi, Uu tien)
  --    Tam ung 2.000.000d + giuong Nhi + XR, CBC, NEBULIZER, IV-DRIP + thuoc/VT
  -- =========================================================================
  IF NOT EXISTS (SELECT 1 FROM his_patient WHERE national_id = 'TEST-HIS-IP-003') THEN
    SELECT b INTO bed_pick
    FROM unnest(ARRAY['Nhi A-01','Nội B-01','Nội A-02','Ngoại A-02','Nội A-01','Ngoại A-01']) b
    WHERE NOT EXISTS (SELECT 1 FROM his_encounter WHERE bed = b AND NOT closed)
    LIMIT 1;

    INSERT INTO his_patient(version, created_at, name, birth_year, sex, phone, allergy, insurance_number, insurance_until, address, national_id, guardian, nationality)
    VALUES (0, now_ts - interval '160 minutes', '[TEST] Vũ Gia Hân', 2021, 'Nữ', '0902000203', 'Không ghi nhận', 'TE1790000203003', '2027-12-31', 'Quận 7, TP. Hồ Chí Minh (Dữ liệu TEST)', 'TEST-HIS-IP-003', 'Vũ Thị Thu (Mẹ)', 'Việt Nam')
    RETURNING id INTO pid;

    INSERT INTO his_encounter(version, created_at, patient_id, patient_name, payer, insurance_percent, card_held, room, priority, status, diagnosis, reason, reception_note, visit_type, clinical_note, vitals, disposition, deposit_balance, bed, department, admission_file, archived, progress, closed)
    VALUES (0, now_ts - interval '155 minutes', pid, '[TEST] Vũ Gia Hân', 'BHYT', 100, true, 'Nhi', true,
      CASE WHEN bed_pick IS NOT NULL THEN 'INPATIENT' ELSE 'ADMISSION_READY' END,
      'Viêm phổi thùy nhẹ ở trẻ em — theo dõi đáp ứng điều trị',
      'Ho nhiều, thở nhanh nhẹ, sốt 38.8°C kéo dài 3 ngày',
      'Dữ liệu TEST nội trú 3 — khoa Nhi ưu tiên',
      'Khám mới',
      'Nhập viện khoa Nhi theo dõi hô hấp, khí dung hỗ trợ và theo dõi đáp ứng sau 24 giờ.',
      'Mạch 112 l/p · Nhiệt 38.1°C · Nhịp thở 30 l/p · SpO2 96%',
      'ADMIT', 2000000, bed_pick, 'Nhi', true, false,
      to_char(now_ts - interval '60 minutes', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || ' | nurse: Trẻ ăn cháo được, hết sốt nhẹ (37.4°C), SpO2 98% khí trời sau khí dung.' || E'\n' ||
      to_char(now_ts - interval '120 minutes', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || ' | doctor: X-quang ngực có thâm nhiễm nhẹ đáy phổi phải, theo dõi sát nhịp thở và bù dịch.',
      false)
    RETURNING id INTO eid;

    -- BHYT 100% tren gia huong EXAM-PED (50k) => BN dong 60k
    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '145 minutes', eid, 'PAYMENT', 60000, 110000, 50000, 0, 0, 0, 0, 0, 'CASH', 'Thanh toán khám ngoại trú trước nhập viện [TEST]', 'TEST_6_PATIENTS')
    RETURNING id INTO rid;

    INSERT INTO his_receipt(version, created_at, encounter_id, type, amount, gross, insurance, discount, sponsor, other_support, deposit_used, deposit_refund, method, reason, source)
    VALUES (0, now_ts - interval '140 minutes', eid, 'DEPOSIT', 2000000, 0, 0, 0, 0, 0, 0, 0, 'CASH', 'Tạm ứng nhập viện khoa Nhi [TEST]', 'TEST_6_PATIENTS');

    INSERT INTO his_clinicalorder(version, created_at, encounter_id, name, kind, price, insurance_price, insurance_amount, status, result_text, receipt_id, patient_paid, refunded)
    VALUES
      (0, now_ts - interval '155 minutes', eid, 'Khám nhi khoa', 'EXAM', 110000, 50000, 50000, 'COMPLETED', NULL, rid, 60000, false),
      (0, now_ts - interval '135 minutes', eid, 'X-quang ngực thẳng kỹ thuật số', 'IMAGING', 120000, 80000, 80000, 'COMPLETED', 'Thâm nhiễm mờ nhẹ đáy phổi phải, bóng tim không to.', NULL, 0, false),
      (0, now_ts - interval '135 minutes', eid, 'Công thức máu (CBC)', 'LAB', 50000, 40000, 40000, 'COMPLETED', 'WBC: 12.6 G/L (tăng nhẹ); Hb: 118 g/L; PLT: 290 G/L.', NULL, 0, false),
      (0, now_ts - interval '125 minutes', eid, 'Khí dung đường hô hấp', 'PROCEDURE', 80000, 45000, 45000, 'COMPLETED', 'Khí dung hỗ trợ hô hấp 2 lần/ngày, trẻ hợp tác tốt.', NULL, 0, false),
      (0, now_ts - interval '90 minutes', eid, 'Truyền dịch tĩnh mạch theo y lệnh', 'PROCEDURE', 150000, 80000, 80000, 'ORDERED', NULL, NULL, 0, false);

    INSERT INTO his_prescription(version, created_at, encounter_id, drug_code, name, quantity, instruction, status)
    VALUES
      (0, now_ts - interval '120 minutes', eid, 'ORESOL', 'Oresol 245 (Gói bù nước & điện giải)', 6, 'Pha uống bù nước theo cân nặng', 'DISPENSED'),
      (0, now_ts - interval '120 minutes', eid, 'SYR-5ML', 'Bơm tiêm vô trùng 5ml (Vật tư)', 6, 'Vật tư lấy máu xét nghiệm & pha thuốc tại khoa Nhi', 'DISPENSED'),
      (0, now_ts - interval '85 minutes', eid, 'VITC-500', 'Vitamin C 500mg (Tăng đề kháng)', 10, 'Uống 1/2 viên/ngày sau ăn sáng', 'PENDING');
  END IF;

  INSERT INTO his_auditentry(version, created_at, actor, action)
  VALUES (0, now_ts, 'seed-6-patients-test', 'Nạp bộ dữ liệu [TEST]: 3 NB ngoại trú + 3 NB nội trú chia đầy đủ dịch vụ & thuốc/vật tư');
END $seed$;

COMMIT;

-- Tong hop ket qua sau khi nap
SELECT
  p.national_id,
  p.name,
  e.room,
  COALESCE(e.bed, 'Ngoại trú') AS loai_giuong,
  e.status,
  e.payer,
  e.deposit_balance,
  (SELECT count(*) FROM his_clinicalorder o WHERE o.encounter_id = e.id) AS so_dich_vu,
  (SELECT count(*) FROM his_prescription rx WHERE rx.encounter_id = e.id) AS so_don_thuoc_vt
FROM his_patient p
JOIN his_encounter e ON e.patient_id = p.id
WHERE p.national_id LIKE 'TEST-HIS-%'
ORDER BY p.national_id;
