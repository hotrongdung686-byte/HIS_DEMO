package vn.his.inpatient;

import org.springframework.data.jpa.repository.JpaRepository;

public interface MedicationAdministrationRepository
  extends JpaRepository<MedicationAdministration, Long> {}
