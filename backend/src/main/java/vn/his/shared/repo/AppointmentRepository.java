package vn.his.shared.repo;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.his.shared.model.Appointment;

public interface AppointmentRepository
  extends JpaRepository<Appointment, Long>
{
  List<Appointment> findByStatus(String status);

  List<Appointment> findTop50ByOrderByIdDesc();

  List<Appointment> findByPatientIdOrderByIdDesc(Long patientId);

  List<Appointment> findByPatientIdAndStatus(Long patientId, String status);

  boolean existsByPatientIdAndAppointmentAtAndStatus(
    Long patientId,
    String appointmentAt,
    String status
  );
}
