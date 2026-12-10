-- Performance indexes for high-frequency HIS queries
CREATE INDEX IF NOT EXISTS idx_online_encounter ON his_online_payment (encounter_id);
CREATE INDEX IF NOT EXISTS idx_encounter_patient_closed ON his_encounter (patient_id, closed);
CREATE INDEX IF NOT EXISTS idx_encounter_status_room ON his_encounter (status, room);
CREATE INDEX IF NOT EXISTS idx_order_encounter ON his_clinicalorder (encounter_id);
CREATE INDEX IF NOT EXISTS idx_receipt_encounter ON his_receipt (encounter_id);
CREATE INDEX IF NOT EXISTS idx_prescription_encounter ON his_prescription (encounter_id);
CREATE INDEX IF NOT EXISTS idx_appointment_patient ON his_appointment (patient_id);
CREATE INDEX IF NOT EXISTS idx_audit_encounter ON his_auditentry (encounter_id);
CREATE INDEX IF NOT EXISTS idx_event_status ON his_integrationevent (status);
CREATE INDEX IF NOT EXISTS idx_caretask_encounter ON his_caretask (encounter_id);
