-- Synthetic records only. Existing patients/payments are never updated.
-- Re-running on the same Vietnam calendar day does not duplicate this dataset.
BEGIN;
DO $seed$
DECLARE
  today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  batch text := 'DEMO-RPT-' || to_char(today,'YYYYMMDD') || '-';
  names text[] := ARRAY['Minh An','Ngọc Bình','Thanh Châu','Gia Duy','Hải Giang','Thu Hà','Khánh Linh','Hoàng Nam','Bảo Phúc','Mai Quỳnh','Đức Sơn','Anh Tú'];
  rooms text[] := ARRAY['Nội tổng hợp','Ngoại tổng hợp','Nhi'];
  methods text[] := ARRAY['CASH','MOMO','VNPAY','BANK'];
  i integer; pid bigint; eid bigint; rid bigint; fullname text; event_at timestamptz;
  paid boolean; room_name text; method_name text; bed_name text; visit_status text; inserted integer := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('HIS_REPORT_SAMPLE_SEED'));
  FOR i IN 1..36 LOOP
    IF EXISTS (SELECT 1 FROM his_patient WHERE national_id=batch || lpad(i::text,3,'0')) THEN CONTINUE; END IF;
    fullname := '[MẪU] ' || names[((i-1)%12)+1] || ' ' || i;
    event_at := greatest(today::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',now()-make_interval(mins=>360-i*8));
    INSERT INTO his_patient(version,created_at,name,birth_year,sex,phone,allergy,address,national_id,nationality)
      VALUES(0,event_at,fullname,CASE WHEN i%3=0 THEN 2018 ELSE 1980+i%25 END,CASE WHEN i%2=0 THEN 'Nữ' ELSE 'Nam' END,'','Chưa ghi nhận','Dữ liệu giả lập cho đồ án, không phải người bệnh thật',batch || lpad(i::text,3,'0'),'Việt Nam') RETURNING id INTO pid;
    room_name := rooms[((i-1)%3)+1]; paid := i>20;
    visit_status := CASE WHEN i<=12 THEN 'WAITING' WHEN i<=16 THEN 'CALLED' ELSE 'EXAMINED' END;
    bed_name := NULL;
    IF i IN (17,18) THEN
      SELECT b INTO bed_name FROM unnest(ARRAY['Nội A-01','Nội A-02','Nội B-01','Ngoại A-01','Ngoại A-02','Nhi A-01']) b
        WHERE NOT EXISTS(SELECT 1 FROM his_encounter WHERE bed=b) LIMIT 1;
      IF bed_name IS NOT NULL THEN visit_status:='INPATIENT'; END IF;
    END IF;
    INSERT INTO his_encounter(version,created_at,patient_id,patient_name,payer,insurance_percent,card_held,room,priority,status,reason,reception_note,visit_type,deposit_balance,bed,department,admission_file,archived,closed)
      VALUES(0,event_at,pid,fullname,'SELF',0,false,room_name,i%7=0,visit_status,'Hồ sơ mẫu minh họa quy trình HIS','MẪU BÁO CÁO: không phải giao dịch hay người bệnh thực','Khám mới',0,bed_name,CASE WHEN bed_name IS NOT NULL THEN room_name END,bed_name IS NOT NULL,false,false) RETURNING id INTO eid;
    rid:=NULL;
    IF paid THEN
      method_name:=methods[((i-21)%4)+1];
      INSERT INTO his_receipt(version,created_at,encounter_id,type,amount,gross,insurance,discount,sponsor,other_support,deposit_used,deposit_refund,method,reason,source)
        VALUES(0,event_at+interval '1 minute',eid,'PAYMENT',270000,270000,0,0,0,0,0,0,method_name,'MẪU BÁO CÁO — mô phỏng, không có giao dịch tại cổng thanh toán','DEMO_REPORT_SEED') RETURNING id INTO rid;
    END IF;
    INSERT INTO his_clinicalorder(version,created_at,encounter_id,name,kind,price,insurance_price,insurance_amount,status,receipt_id,patient_paid,refunded)
      VALUES(0,event_at,eid,'Khám nội tổng hợp','EXAM',100000,0,0,CASE WHEN i>16 THEN 'COMPLETED' ELSE 'ORDERED' END,rid,CASE WHEN paid THEN 100000 ELSE 0 END,false),
            (0,event_at,eid,'Công thức máu','LAB',50000,0,0,CASE WHEN paid THEN 'COMPLETED' WHEN i%2=0 THEN 'PROCESSING' ELSE 'ORDERED' END,rid,CASE WHEN paid THEN 50000 ELSE 0 END,false),
            (0,event_at,eid,'X-quang ngực','IMAGING',120000,0,0,CASE WHEN paid THEN 'COMPLETED' ELSE 'ORDERED' END,rid,CASE WHEN paid THEN 120000 ELSE 0 END,false);
    IF bed_name IS NOT NULL THEN
      UPDATE his_encounter SET deposit_balance=1000000 WHERE id=eid;
      INSERT INTO his_receipt(version,created_at,encounter_id,type,amount,gross,insurance,discount,sponsor,other_support,deposit_used,deposit_refund,method,reason,source)
        VALUES(0,event_at,eid,'DEPOSIT',1000000,0,0,0,0,0,0,0,'CASH','MẪU BÁO CÁO — tạm ứng giả lập','DEMO_REPORT_SEED');
    END IF;
    IF i<=6 THEN
      INSERT INTO his_appointment(version,created_at,patient_id,patient_name,room,appointment_at,reason,status)
        VALUES(0,now(),pid,fullname,room_name,to_char((today+1)::timestamp+make_interval(hours=>8+i%4),'YYYY-MM-DD"T"HH24:MI:SS')||'+07:00','Lịch hẹn mẫu cho đồ án','BOOKED');
    END IF;
    inserted:=inserted+1;
  END LOOP;
  INSERT INTO his_auditentry(version,created_at,actor,action) VALUES(0,now(),'demo-data-seed','Nạp '||inserted||' hồ sơ giả lập cho báo cáo, mã lô '||batch);
  RAISE NOTICE 'Created % synthetic patients/visits for %', inserted,today;
END $seed$;
COMMIT;
SELECT method,count(*) AS sample_receipts,sum(amount) AS sample_amount_vnd FROM his_receipt WHERE source='DEMO_REPORT_SEED' AND type='PAYMENT' GROUP BY method ORDER BY method;
