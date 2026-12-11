package vn.his.inpatient;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MedicationAdministrationRepository
  extends JpaRepository<MedicationAdministration, Long>
{
  List<MedicationAdministration> findByPrescriptionId(Long prescriptionId);
}
