package vn.his.shared.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.his.shared.model.Appointment;

public interface AppointmentRepository
  extends JpaRepository<Appointment, Long> {}
