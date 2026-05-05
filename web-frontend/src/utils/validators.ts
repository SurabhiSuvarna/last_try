const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateName(value: string): string | null {
  if (!value.trim()) {
    return "Full name is required.";
  }

  if (value.trim().length < 2) {
    return "Full name must be at least 2 characters.";
  }

  return null;
}

export function validateEmail(value: string): string | null {
  if (!value.trim()) {
    return "Email is required.";
  }

  if (!EMAIL_PATTERN.test(value.trim())) {
    return "Enter a valid email address.";
  }

  return null;
}

export function validateOtp(value: string): string | null {
  if (!value.trim()) {
    return "OTP is required.";
  }

  if (!/^\d{6}$/.test(value.trim())) {
    return "OTP must be a 6-digit code.";
  }

  return null;
}
