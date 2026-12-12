import { CustomerRecord } from '../types/erp';

export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function normalizePhoneDigits(phone: string | undefined): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * Generates the next unique sequential CUST-XXX code above all existing customer codes
 * so quick-adds never overwrite seeded or existing customer records.
 */
export function generateNextCustomerCode(
  existingCustomers: Pick<CustomerRecord, 'customer_code'>[]
): string {
  const maxNum = existingCustomers.reduce((max, c) => {
    const match = /^CUST-(\d+)$/i.exec((c.customer_code || '').trim());
    const num = match ? parseInt(match[1], 10) : 0;
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  return `CUST-${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Validates Customer Master input fields (primary phone, alternate mobile, PAN, DOB, Anniversary).
 * Returns null if valid, or a clear user-facing error message if invalid.
 */
export function validateCustomerRecord(
  customer: Partial<CustomerRecord>,
  todayStr = new Date().toISOString().slice(0, 10)
): string | null {
  if (!customer.customer_name?.trim()) {
    return 'Customer Full Name is required.';
  }

  const primaryDigits = normalizePhoneDigits(customer.phone);
  if (!INDIAN_MOBILE_REGEX.test(primaryDigits)) {
    return 'Primary Mobile Number must be a valid 10-digit Indian number (starting with 6-9).';
  }

  const altRaw = (customer.alternate_phone || '').trim();
  if (altRaw) {
    const altDigits = normalizePhoneDigits(altRaw);
    if (!INDIAN_MOBILE_REGEX.test(altDigits)) {
      return 'Alternate Mobile Number must be a valid 10-digit number (starting with 6-9).';
    }
    if (altDigits === primaryDigits) {
      return 'Alternate Mobile Number must be different from the Primary Mobile Number.';
    }
  }

  const pan = (customer.pan_no || '').trim().toUpperCase();
  if (pan && !PAN_REGEX.test(pan)) {
    return 'PAN Number must follow the 10-character format ABCDE1234F.';
  }

  const dob = (customer.dob || '').trim();
  if (dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || dob > todayStr) {
      return 'Date of Birth must be a valid date and cannot be in the future.';
    }
  }

  const anniv = (customer.anniversary_date || '').trim();
  if (anniv) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(anniv) || anniv > todayStr) {
      return 'Anniversary Date must be a valid date and cannot be in the future.';
    }
    if (dob && anniv < dob) {
      return 'Anniversary Date cannot be earlier than Date of Birth.';
    }
  }

  return null;
}
