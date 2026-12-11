package vn.his.billing;

import static vn.his.shared.Workflow.check;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

@Component
public class GatewayClient {

  private final PaymentConfig config;
  private final ObjectMapper json;
  private final HttpClient http = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(5))
    .followRedirects(HttpClient.Redirect.NEVER)
    .build();
  private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern(
    "yyyyMMddHHmmss"
  ).withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

  public record Created(
    String url,
    String code,
    String message,
    boolean rejected
  ) {}

  public record Result(
    String provider,
    String id,
    long amount,
    String transactionId,
    String code,
    boolean success,
    boolean terminal
  ) {}

  public GatewayClient(PaymentConfig config, ObjectMapper json) {
    this.config = config;
    this.json = json;
  }

  public static String hmac(String algorithm, String secret, String data) {
    try {
      var mac = Mac.getInstance(algorithm);
      mac.init(
        new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), algorithm)
      );
      return HexFormat.of().formatHex(
        mac.doFinal(data.getBytes(StandardCharsets.UTF_8))
      );
    } catch (Exception ex) {
      throw new IllegalStateException("Không thể ký giao dịch", ex);
    }
  }

  public static boolean same(String a, String b) {
    return (
      a != null &&
      b != null &&
      MessageDigest.isEqual(
        a.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8),
        b.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8)
      )
    );
  }

  public static String value(Map<String, ?> data, String key) {
    var v = data.get(key);
    return v == null ? "" : v.toString();
  }

  private static String encode(String v) {
    return URLEncoder.encode(v, StandardCharsets.UTF_8);
  }

  public static String canonicalVnpay(Map<String, String> data) {
    return new TreeMap<>(data)
      .entrySet()
      .stream()
      .filter(
        e ->
          e.getKey().startsWith("vnp_") &&
          !Set.of("vnp_SecureHash", "vnp_SecureHashType").contains(
            e.getKey()
          ) &&
          e.getValue() != null &&
          !e.getValue().isEmpty()
      )
      .map(e -> encode(e.getKey()) + "=" + encode(e.getValue()))
      .collect(Collectors.joining("&"));
  }

  private static String joined(
    Map<String, ?> data,
    String separator,
    String... keys
  ) {
    return Arrays.stream(keys)
      .map(k -> value(data, k))
      .collect(Collectors.joining(separator));
  }

  private static String pairs(Map<String, ?> data, String... keys) {
    return Arrays.stream(keys)
      .map(k -> k + "=" + value(data, k))
      .collect(Collectors.joining("&"));
  }

  private String safeEndpoint(String raw, String host) {
    URI uri = URI.create(raw);
    check(
      "https".equals(uri.getScheme()) &&
        host.equals(uri.getHost()) &&
        uri.getUserInfo() == null &&
        (uri.getPort() == -1 || uri.getPort() == 443),
      "Chỉ hỗ trợ endpoint sandbox chính thức"
    );
    return raw;
  }

  public String safePayUrl(String raw, String provider) {
    return safeEndpoint(
      raw,
      provider.equals("VNPAY") ? "sandbox.vnpayment.vn" : "test-payment.momo.vn"
    );
  }

  private Map<String, Object> post(
    String url,
    Map<String, ?> body,
    String host
  ) {
    try {
      var request = HttpRequest.newBuilder(URI.create(safeEndpoint(url, host)))
        .timeout(Duration.ofSeconds(15))
        .header("Content-Type", "application/json")
        .POST(
          HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))
        )
        .build();
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      check(
        response.statusCode() >= 200 && response.statusCode() < 300,
        "Cổng thanh toán chưa phản hồi hợp lệ. Kiểm tra kết quả trước khi thử lại."
      );
      return json.readValue(
        response.body(),
        new TypeReference<Map<String, Object>>() {}
      );
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw new IllegalArgumentException(
        "Yêu cầu bị gián đoạn; cần kiểm tra kết quả giao dịch."
      );
    } catch (IllegalArgumentException ex) {
      throw ex;
    } catch (Exception ex) {
      throw new IllegalArgumentException(
        "Chưa kết nối được cổng thanh toán. Giao dịch chưa được xác nhận; hãy kiểm tra lại."
      );
    }
  }

  public Created create(OnlinePayment p, String ip) {
    check(config.configured(p.provider), "Chưa cấu hình cổng thanh toán");
    if (p.provider.equals("VNPAY")) {
      Map<String, String> fields = new TreeMap<>();
      fields.put("vnp_Version", "2.1.0");
      fields.put("vnp_Command", "pay");
      fields.put("vnp_TmnCode", config.get("VNPAY_TMN_CODE"));
      fields.put(
        "vnp_Amount",
        Long.toString(Math.multiplyExact(p.amount, 100))
      );
      fields.put("vnp_CurrCode", "VND");
      fields.put("vnp_TxnRef", p.id);
      fields.put("vnp_OrderInfo", "Thanh toan HIS " + p.id);
      fields.put("vnp_OrderType", "other");
      fields.put("vnp_Locale", "vn");
      fields.put("vnp_ReturnUrl", config.frontend() + "/payment-return");
      fields.put("vnp_IpAddr", ip);
      fields.put("vnp_CreateDate", TIME.format(p.createdAt));
      fields.put("vnp_ExpireDate", TIME.format(p.expiresAt));
      String data = canonicalVnpay(fields);
      String url =
        safeEndpoint(
          config.get(
            "VNPAY_URL",
            "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"
          ),
          "sandbox.vnpayment.vn"
        ) +
        "?" +
        data +
        "&vnp_SecureHash=" +
        hmac("HmacSHA512", config.get("VNPAY_HASH_SECRET"), data);
      return new Created(
        url,
        "",
        "Chờ người bệnh thanh toán trên VNPay",
        false
      );
    }
    var data = new LinkedHashMap<String, Object>();
    data.put("partnerCode", config.get("MOMO_PARTNER_CODE"));
    data.put("accessKey", config.get("MOMO_ACCESS_KEY"));
    data.put("requestId", p.id);
    data.put("amount", p.amount);
    data.put("orderId", p.id);
    data.put("orderInfo", "Thanh toan HIS " + p.id);
    data.put("redirectUrl", config.frontend() + "/payment-return");
    data.put("ipnUrl", config.callbackBase() + "/api/payments/callbacks/momo");
    data.put("extraData", "");
    data.put("requestType", "captureWallet");
    data.put(
      "signature",
      hmac(
        "HmacSHA256",
        config.get("MOMO_SECRET_KEY"),
        pairs(
          data,
          "accessKey",
          "amount",
          "extraData",
          "ipnUrl",
          "orderId",
          "orderInfo",
          "partnerCode",
          "redirectUrl",
          "requestId",
          "requestType"
        )
      )
    );
    data.remove("accessKey");
    data.put("lang", "vi");
    data.put("autoCapture", true);
    var response = post(
      config.get(
        "MOMO_ENDPOINT",
        "https://test-payment.momo.vn/v2/gateway/api/create"
      ),
      data,
      "test-payment.momo.vn"
    );
    String code = value(response, "resultCode");
    if (!"0".equals(code)) return new Created(
      null,
      code,
      "MoMo chưa tạo được giao dịch (mã " +
        code +
        "). Kiểm tra cấu hình tài khoản sandbox.",
      Set.of(
        "10",
        "11",
        "12",
        "13",
        "20",
        "21",
        "22",
        "43",
        "45",
        "47"
      ).contains(code)
    );
    check(
      p.id.equals(value(response, "orderId")) &&
        p.id.equals(value(response, "requestId")),
      "Phản hồi MoMo không khớp giao dịch"
    );
    return new Created(
      safePayUrl(value(response, "payUrl"), "MOMO"),
      code,
      "Chờ người bệnh thanh toán trên MoMo",
      false
    );
  }

  public Result vnpayIpn(Map<String, String> data) {
    check(
      config.configured("VNPAY") &&
        same(
          hmac(
            "HmacSHA512",
            config.get("VNPAY_HASH_SECRET"),
            canonicalVnpay(data)
          ),
          data.get("vnp_SecureHash")
        ),
      "Sai chữ ký VNPay"
    );
    check(
      config.get("VNPAY_TMN_CODE").equals(data.get("vnp_TmnCode")),
      "Sai mã đơn vị VNPay"
    );
    return vnpayResult(data);
  }

  private Result vnpayResult(Map<String, ?> data) {
    long raw = Long.parseLong(value(data, "vnp_Amount"));
    check(raw > 0 && raw % 100 == 0, "Số tiền VNPay không hợp lệ");
    String code = value(data, "vnp_ResponseCode"),
      status = value(data, "vnp_TransactionStatus");
    boolean success = "00".equals(code) && "00".equals(status);
    boolean terminal = Set.of(
      "02",
      "03",
      "04",
      "05",
      "06",
      "07",
      "09"
    ).contains(status);
    return new Result(
      "VNPAY",
      value(data, "vnp_TxnRef"),
      raw / 100,
      value(data, "vnp_TransactionNo"),
      code,
      success,
      terminal
    );
  }

  public Result momoIpn(Map<String, Object> data) {
    var signed = new HashMap<>(data);
    signed.put("accessKey", config.get("MOMO_ACCESS_KEY"));
    String signature = hmac(
      "HmacSHA256",
      config.get("MOMO_SECRET_KEY"),
      pairs(
        signed,
        "accessKey",
        "amount",
        "extraData",
        "message",
        "orderId",
        "orderInfo",
        "orderType",
        "partnerCode",
        "payType",
        "requestId",
        "responseTime",
        "resultCode",
        "transId"
      )
    );
    check(
      config.configured("MOMO") && same(signature, value(data, "signature")),
      "Sai chữ ký MoMo"
    );
    check(
      config.get("MOMO_PARTNER_CODE").equals(value(data, "partnerCode")) &&
        value(data, "orderId").equals(value(data, "requestId")),
      "Phản hồi MoMo không hợp lệ"
    );
    return momoResult(data);
  }

  private Result momoResult(Map<String, ?> data) {
    String code = value(data, "resultCode");
    return new Result(
      "MOMO",
      value(data, "orderId"),
      Long.parseLong(value(data, "amount")),
      value(data, "transId"),
      code,
      "0".equals(code),
      Set.of(
        "1001",
        "1002",
        "1003",
        "1004",
        "1005",
        "1006",
        "1007",
        "1017",
        "1026"
      ).contains(code)
    );
  }

  public Result query(OnlinePayment p, String ip) {
    check(config.configured(p.provider), "Chưa cấu hình cổng thanh toán");
    String requestId = UUID.randomUUID().toString().replace("-", "");
    if (p.provider.equals("MOMO")) {
      Map<String, Object> data = new HashMap<>();
      data.put("partnerCode", config.get("MOMO_PARTNER_CODE"));
      data.put("requestId", requestId);
      data.put("orderId", p.id);
      data.put("accessKey", config.get("MOMO_ACCESS_KEY"));
      data.put(
        "signature",
        hmac(
          "HmacSHA256",
          config.get("MOMO_SECRET_KEY"),
          pairs(data, "accessKey", "orderId", "partnerCode", "requestId")
        )
      );
      data.remove("accessKey");
      data.put("lang", "vi");
      var result = post(
        "https://test-payment.momo.vn/v2/gateway/api/query",
        data,
        "test-payment.momo.vn"
      );
      check(
        config.get("MOMO_PARTNER_CODE").equals(value(result, "partnerCode")) &&
          p.id.equals(value(result, "orderId")) &&
          requestId.equals(value(result, "requestId")),
        "Kết quả truy vấn MoMo không khớp"
      );
      return momoResult(result);
    }
    Map<String, Object> data = new HashMap<>();
    data.put("vnp_RequestId", requestId);
    data.put("vnp_Version", "2.1.0");
    data.put("vnp_Command", "querydr");
    data.put("vnp_TmnCode", config.get("VNPAY_TMN_CODE"));
    data.put("vnp_TxnRef", p.id);
    data.put("vnp_TransactionDate", TIME.format(p.createdAt));
    data.put("vnp_CreateDate", TIME.format(Instant.now()));
    data.put("vnp_IpAddr", ip);
    data.put("vnp_OrderInfo", "Tra cuu HIS " + p.id);
    data.put(
      "vnp_SecureHash",
      hmac(
        "HmacSHA512",
        config.get("VNPAY_HASH_SECRET"),
        joined(
          data,
          "|",
          "vnp_RequestId",
          "vnp_Version",
          "vnp_Command",
          "vnp_TmnCode",
          "vnp_TxnRef",
          "vnp_TransactionDate",
          "vnp_CreateDate",
          "vnp_IpAddr",
          "vnp_OrderInfo"
        )
      )
    );
    var result = post(
      "https://sandbox.vnpayment.vn/merchant_webapi/api/transaction",
      data,
      "sandbox.vnpayment.vn"
    );
    String signed = joined(
      result,
      "|",
      "vnp_ResponseId",
      "vnp_Command",
      "vnp_ResponseCode",
      "vnp_Message",
      "vnp_TmnCode",
      "vnp_TxnRef",
      "vnp_Amount",
      "vnp_BankCode",
      "vnp_PayDate",
      "vnp_TransactionNo",
      "vnp_TransactionType",
      "vnp_TransactionStatus",
      "vnp_OrderInfo"
    );
    check(
      same(
        hmac("HmacSHA512", config.get("VNPAY_HASH_SECRET"), signed),
        value(result, "vnp_SecureHash")
      ),
      "Chưa xác minh được kết quả truy vấn VNPay"
    );
    check(
      config.get("VNPAY_TMN_CODE").equals(value(result, "vnp_TmnCode")) &&
        p.id.equals(value(result, "vnp_TxnRef")) &&
        "querydr".equals(value(result, "vnp_Command")),
      "Kết quả truy vấn VNPay không khớp"
    );
    check(
      "00".equals(value(result, "vnp_ResponseCode")),
      "VNPay chưa có kết quả cuối cùng (mã " +
        value(result, "vnp_ResponseCode") +
        "). Hãy kiểm tra lại sau."
    );
    return vnpayResult(result);
  }
}
