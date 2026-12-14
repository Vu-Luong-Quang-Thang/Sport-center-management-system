const GENERIC_HTTP_TITLES = new Set([
  'bad request',
  'unauthorized',
  'forbidden',
  'not found',
  'conflict',
  'internal server error',
  'service unavailable',
  'unprocessable entity',
  'one or more validation errors occurred.',
]);

const ERROR_TRANSLATION_RULES: ReadonlyArray<{ pattern: RegExp; message: string }> = [
  {
    pattern: /active membership covering this sport is required/i,
    message:
      'Hội viên chưa có gói tập đang hoạt động bao gồm bộ môn của lớp này. Vui lòng đăng ký và thanh toán gói tập phù hợp trước khi đặt lớp.',
  },
  {
    pattern: /already booked|already enrolled|already on the waitlist|duplicate booking/i,
    message: 'Hội viên đã đặt chỗ hoặc đang nằm trong danh sách chờ của lớp học này rồi.',
  },
  {
    pattern: /schedule conflict|conflicts with the member's current schedule|overlapping|time conflict/i,
    message: 'Khung giờ lớp học này bị trùng với một buổi tập khác mà hội viên đã đặt.',
  },
  {
    pattern: /already started|cannot cancel.*started|past class/i,
    message: 'Lớp học đã bắt đầu hoặc đã kết thúc nên không thể đặt hay hủy chỗ.',
  },
  {
    pattern: /booking not found|no active booking|not booked/i,
    message: 'Không tìm thấy lượt đặt chỗ đang hoạt động của hội viên cho lớp học này để hủy.',
  },
  {
    pattern: /class not found/i,
    message: 'Không tìm thấy lớp học được yêu cầu hoặc lớp đã bị hủy.',
  },
  {
    pattern: /class is not open|not approved|not available for booking/i,
    message: 'Lớp học này hiện chưa được mở đăng ký.',
  },
  {
    pattern: /class is full|capacity reached/i,
    message: 'Lớp học đã đạt sĩ số tối đa.',
  },
  {
    pattern: /invalid email or password|invalid credentials/i,
    message: 'Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.',
  },
  {
    pattern: /email.*already.*(exist|use|registered)/i,
    message: 'Địa chỉ email này đã được đăng ký. Vui lòng dùng email khác hoặc đăng nhập.',
  },
  {
    pattern: /account.*(inactive|disabled|locked|suspended)/i,
    message: 'Tài khoản hiện đang bị khóa hoặc chưa kích hoạt. Vui lòng liên hệ Quản lý trung tâm.',
  },
  {
    pattern: /invalid or expired.*(token|otp|code)/i,
    message: 'Mã xác thực OTP không đúng hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
  },
  {
    pattern: /not in a supported guid format|could not be converted to.*request|failed to read parameter/i,
    message:
      'Dữ liệu gửi lên chưa đúng định dạng hợp lệ. Vui lòng kiểm tra lại hoặc để trống nếu không bắt buộc.',
  },
];

function getStatusFallbackMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Thông tin gửi lên chưa hợp lệ. Vui lòng kiểm tra lại các trường đã nhập.';
    case 401:
      return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.';
    case 403:
      return 'Tài khoản của bạn không có quyền thực hiện thao tác này.';
    case 404:
      return 'Không tìm thấy dữ liệu hoặc bản ghi tương ứng cho thao tác này.';
    case 409:
      return 'Thao tác xung đột với trạng thái hiện tại (ví dụ đã tồn tại hoặc chưa đủ điều kiện). Vui lòng kiểm tra lại.';
    case 422:
      return 'Dữ liệu chưa đáp ứng điều kiện nghiệp vụ. Vui lòng kiểm tra lại thông tin.';
    case 500:
      return 'Hệ thống gặp sự cố khi xử lý yêu cầu. Vui lòng kiểm tra lại dữ liệu nhập hoặc thử lại sau.';
    case 503:
      return 'Dịch vụ tạm thời chưa sẵn sàng hoặc chưa được cấu hình trên máy chủ.';
    default:
      return `Yêu cầu không thành công (Mã lỗi ${status}). Vui lòng thử lại.`;
  }
}

export function normalizeApiErrorMessage(rawMessage: string | undefined, status: number): string {
  const trimmed = rawMessage?.trim() ?? '';
  if (!trimmed) {
    return getStatusFallbackMessage(status);
  }

  for (const rule of ERROR_TRANSLATION_RULES) {
    if (rule.pattern.test(trimmed)) {
      return rule.message;
    }
  }

  if (GENERIC_HTTP_TITLES.has(trimmed.toLowerCase())) {
    return getStatusFallbackMessage(status);
  }

  return trimmed;
}

