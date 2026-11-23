import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/services/accountService';

export interface PasswordRule {
  label: string;
  met: boolean;
}

/** The API's rules (min 10, letters, numbers), checked as the user types. */
export function passwordRules(password: string): PasswordRule[] {
  return [
    { label: `At least ${PASSWORD_MIN_LENGTH} characters`, met: password.length >= PASSWORD_MIN_LENGTH },
    { label: 'A letter', met: /\p{L}/u.test(password) },
    { label: 'A number', met: /\d/.test(password) },
  ];
}

export function meetsPasswordRules(password: string): boolean {
  return password.length <= PASSWORD_MAX_LENGTH && passwordRules(password).every((rule) => rule.met);
}

export type PasswordStrength = { score: 0 | 1 | 2 | 3 | 4; label: string };

/**
 * A rough guide, not a guarantee: length counts most, variety a little. The
 * API's breach check is what catches common passwords.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: '' };
  if (!meetsPasswordRules(password)) return { score: 1, label: 'Too weak' };

  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;

  if (password.length >= 16 || (password.length >= 12 && variety >= 3)) return { score: 4, label: 'Strong' };
  if (password.length >= 12 || variety >= 3) return { score: 3, label: 'Good' };

  return { score: 2, label: 'Fair' };
}
