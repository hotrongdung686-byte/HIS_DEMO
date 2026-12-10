package vn.his.shared;

import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class ApiErrors {

  @ExceptionHandler(IllegalArgumentException.class)
  ResponseEntity<?> bad(IllegalArgumentException e) {
    return ResponseEntity.badRequest().body(
      java.util.Map.of("message", e.getMessage() == null ? "Yêu cầu không hợp lệ" : e.getMessage())
    );
  }

  @ExceptionHandler(java.util.NoSuchElementException.class)
  ResponseEntity<?> missing(Exception e) {
    return ResponseEntity.status(404).body(
      java.util.Map.of("message", "Không tìm thấy dữ liệu")
    );
  }

  @ExceptionHandler(java.time.DateTimeException.class)
  ResponseEntity<?> date(Exception e) {
    return ResponseEntity.badRequest().body(
      java.util.Map.of("message", "Ngày giờ không hợp lệ")
    );
  }

  @ExceptionHandler({
    HttpMessageNotReadableException.class,
    MethodArgumentTypeMismatchException.class,
  })
  ResponseEntity<?> unreadable(Exception e) {
    return ResponseEntity.badRequest().body(
      java.util.Map.of("message", "Dữ liệu gửi lên không đúng định dạng")
    );
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<?> invalid(MethodArgumentNotValidException e) {
    return ResponseEntity.badRequest().body(
      java.util.Map.of(
        "message",
        e
          .getBindingResult()
          .getFieldErrors()
          .stream()
          .map(x -> x.getField() + ": " + x.getDefaultMessage())
          .toList()
      )
    );
  }

  @ExceptionHandler({
    OptimisticLockingFailureException.class,
    org.springframework.dao.DataIntegrityViolationException.class,
  })
  ResponseEntity<?> conflict(Exception e) {
    return ResponseEntity.status(409).body(
      java.util.Map.of(
        "message",
        "Dữ liệu đã thay đổi, vui lòng tải lại"
      )
    );
  }
}
