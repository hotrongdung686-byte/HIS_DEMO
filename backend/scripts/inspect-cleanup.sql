SELECT table_name, string_agg(column_name, ', ' ORDER BY ordinal_position) AS columns
FROM information_schema.columns WHERE table_schema='public' GROUP BY table_name ORDER BY table_name;
SELECT id,name,created_at,CASE WHEN insurance_number LIKE 'DEMO-%' THEN insurance_number ELSE NULL END AS seed_card,
 CASE WHEN national_id LIKE 'DEMO-%' THEN national_id ELSE NULL END AS seed_id FROM his_patient ORDER BY id;
SELECT id,code,name,warehouse,quantity,lot FROM his_stockitem;
SELECT id,patient_id,status,closed FROM his_encounter WHERE patient_id IN (27,71,85);
SELECT p.id,p.encounter_id,p.drug_code FROM his_prescription p JOIN his_encounter e ON e.id=p.encounter_id WHERE e.patient_id IN (27,71,85);
SELECT * FROM portal_account;
