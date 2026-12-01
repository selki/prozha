// Client-side Iranian National ID (کد ملی) & Mobile Number validation helpers
// Mirrors the server-side validation rules in server.ts.

export function normalizeIranDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\s\-+]/g, '')
    .trim();
}

export interface NationalIdValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateIranianNationalId(raw: string): NationalIdValidationResult {
  const digits = normalizeIranDigits(raw);
  if (!digits) {
    return { valid: false, normalized: '', error: 'کد ملی ۱۰ رقمی خود را وارد کنید.' };
  }
  if (!/^\d{10}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: 'کد ملی باید دقیقاً ۱۰ رقم عددی باشد.',
    };
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: 'کد ملی با ارقام یکسان و تکراری معتبر نیست.',
    };
  }

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  const remainder = sum % 11;
  const checkDigit = Number(digits[9]);
  const expected = remainder < 2 ? remainder : 11 - remainder;

  if (checkDigit !== expected) {
    return {
      valid: false,
      normalized: digits,
      error: 'کد ملی واردشده با الگوریتم صحت‌سنجی ثبت احوال مطابقت ندارد.',
    };
  }

  return { valid: true, normalized: digits };
}

export function detectIranianMobileOperator(mobile: string): string {
  const prefix3 = mobile.slice(0, 3);
  const prefix4 = mobile.slice(0, 4);
  if (['091', '099'].includes(prefix3)) {
    if (prefix4 === '0998') return 'شاتل موبایل';
    if (prefix4 === '0999') return 'سامانتل / آپتل';
    return 'همراه اول';
  }
  if (['090', '093'].includes(prefix3)) {
    if (prefix4 === '0932') return 'تالیا';
    return 'ایرانسل';
  }
  if (prefix3 === '092') {
    return 'رایتل';
  }
  return 'اپراتور موبایل ایران';
}

export interface MobileValidationResult {
  valid: boolean;
  normalized: string;
  operatorName: string;
  error?: string;
}

export function validateIranianMobile(raw: string): MobileValidationResult {
  let digits = normalizeIranDigits(raw);
  if (digits.startsWith('0098') && digits.length === 14) {
    digits = '0' + digits.slice(4);
  } else if (digits.startsWith('98') && digits.length === 12) {
    digits = '0' + digits.slice(2);
  } else if (digits.startsWith('9') && digits.length === 10) {
    digits = '0' + digits;
  }

  if (!digits) {
    return {
      valid: false,
      normalized: '',
      operatorName: '',
      error: 'شماره موبایل ۱۱ رقمی خود را وارد کنید.',
    };
  }
  if (!/^09\d{9}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      operatorName: '',
      error: 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (مثلاً 09123456789).',
    };
  }

  return {
    valid: true,
    normalized: digits,
    operatorName: detectIranianMobileOperator(digits),
  };
}

// Valid mod-11 test fixtures for testing the Mock Shahkar API
export const MOCK_SHAHKAR_TEST_CASES = {
  matched: {
    label: 'نمونه تطابق موفق (تایید شاهکار)',
    nationalId: '0012345679',
    mobileNumber: '09123456789',
  },
  mismatched: {
    label: 'نمونه عدم تطابق مالکیت (رد شاهکار)',
    nationalId: '0010000003',
    mobileNumber: '09120000000',
  },
};
