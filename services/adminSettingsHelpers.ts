/**
 * Pure helper utilities for Stage 7.9C: Admin Account Settings UI.
 * Kept free of Next.js/browser globals so they can be unit-tested in Node.
 */

export interface AdminProfileValidationInput {
  currentName: string;
  currentEmail: string;
  name: string;
  email: string;
  currentPassword: string;
}

export interface AdminPasswordValidationInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface SanitizedAdminProfilePayload {
  name?: string;
  email?: string;
  currentPassword?: string;
}

export interface SanitizedAdminPasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const ADMIN_PASSWORD_MIN_LENGTH = 8;

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeAdminEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isEmailChanging(
  originalEmail: string,
  nextEmail: string
): boolean {
  return normalizeAdminEmail(originalEmail) !== normalizeAdminEmail(nextEmail);
}

export function hasProfileChanges(
  originalName: string,
  originalEmail: string,
  nextName: string,
  nextEmail: string
): boolean {
  return (
    nextName.trim() !== originalName.trim() ||
    isEmailChanging(originalEmail, nextEmail)
  );
}

export function validateAdminProfileForm(
  input: AdminProfileValidationInput
): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedName = input.name.trim();
  const nonWhitespaceNameLength = trimmedName.replace(/\s+/g, "").length;
  const normalizedEmail = normalizeAdminEmail(input.email);
  const nameChanged = trimmedName !== input.currentName.trim();
  const emailChanged = isEmailChanging(input.currentEmail, input.email);

  if (!trimmedName) {
    errors.name = "Administrator name is required.";
  } else if (nonWhitespaceNameLength < 2) {
    errors.name =
      "Administrator name must contain at least 2 non-whitespace characters.";
  }

  if (!normalizedEmail) {
    errors.email = "Administrator email is required.";
  } else if (!SIMPLE_EMAIL_REGEX.test(normalizedEmail)) {
    errors.email = "Please enter a valid email address.";
  }

  if (emailChanged && !input.currentPassword) {
    errors.currentPassword =
      "Current password is required to verify an email address change.";
  }

  if (
    Object.keys(errors).length === 0 &&
    !nameChanged &&
    !emailChanged
  ) {
    errors.form = "No changes detected to update.";
  }

  return errors;
}

export function buildUpdateAdminProfilePayload(
  input: AdminProfileValidationInput
): SanitizedAdminProfilePayload {
  const payload: SanitizedAdminProfilePayload = {};
  const trimmedName = input.name.trim();
  const normalizedEmail = normalizeAdminEmail(input.email);
  const nameChanged = trimmedName !== input.currentName.trim();
  const emailChanged = isEmailChanging(input.currentEmail, input.email);

  if (nameChanged) {
    payload.name = trimmedName;
  }

  if (emailChanged) {
    payload.email = normalizedEmail;
    payload.currentPassword = input.currentPassword;
  }

  return payload;
}

export function validateAdminPasswordForm(
  input: AdminPasswordValidationInput
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.currentPassword) {
    errors.currentPassword = "Current password is required.";
  }

  if (!input.newPassword) {
    errors.newPassword = "New password is required.";
  } else if (input.newPassword.length < ADMIN_PASSWORD_MIN_LENGTH) {
    errors.newPassword = `New password must be at least ${ADMIN_PASSWORD_MIN_LENGTH} characters.`;
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = "Please confirm your new password.";
  } else if (input.newPassword !== input.confirmPassword) {
    errors.confirmPassword = "New password and confirmation password do not match.";
  }

  return errors;
}

export function buildChangeAdminPasswordPayload(
  input: AdminPasswordValidationInput
): SanitizedAdminPasswordPayload {
  return {
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
    confirmPassword: input.confirmPassword,
  };
}

export function formatAdminAccountDate(
  dateStr: string | null | undefined
): string {
  if (!dateStr) return "—";
  try {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return "—";
    return parsed.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export function formatAdminApiErrorMessage(
  data: { message?: unknown } | null | undefined,
  fallback: string
): string {
  const raw = data?.message;
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((item) => String(item)).join(", ");
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw;
  }
  return fallback;
}

export interface AdminProfileResponseDto {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateAdminProfileRequestDto {
  name?: string;
  email?: string;
  currentPassword?: string;
}

export interface ChangeAdminPasswordRequestDto {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangeAdminPasswordResponseDto {
  success: boolean;
  message: string;
}

export async function parseAdminSettingsApiResponse<T>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { message?: unknown };
  if (!res.ok) {
    const errorMsg = formatAdminApiErrorMessage(data, fallbackError);
    const error = new Error(errorMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as T;
}

export function buildTokenAuthHeaders(token: string): Record<string, string> {
  if (!token) {
    throw new Error(
      "Authentication required. Please sign in as an administrator."
    );
  }
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function requestGetAdminProfile(
  baseUrl: string,
  token: string
): Promise<AdminProfileResponseDto> {
  const res = await fetch(`${baseUrl}/admin/profile`, {
    method: "GET",
    headers: buildTokenAuthHeaders(token),
  });
  return parseAdminSettingsApiResponse<AdminProfileResponseDto>(
    res,
    `Failed to fetch administrator profile (${res.status})`
  );
}

export async function requestUpdateAdminProfile(
  baseUrl: string,
  token: string,
  input: UpdateAdminProfileRequestDto
): Promise<AdminProfileResponseDto> {
  const safeBody: UpdateAdminProfileRequestDto = {};

  if (input.name !== undefined) {
    safeBody.name = input.name.trim();
  }
  if (input.email !== undefined) {
    safeBody.email = normalizeAdminEmail(input.email);
  }
  if (input.currentPassword !== undefined && input.currentPassword !== "") {
    safeBody.currentPassword = input.currentPassword;
  }

  const res = await fetch(`${baseUrl}/admin/profile`, {
    method: "PATCH",
    headers: buildTokenAuthHeaders(token),
    body: JSON.stringify(safeBody),
  });
  return parseAdminSettingsApiResponse<AdminProfileResponseDto>(
    res,
    `Failed to update administrator profile (${res.status})`
  );
}

export async function requestChangeAdminPassword(
  baseUrl: string,
  token: string,
  input: ChangeAdminPasswordRequestDto
): Promise<ChangeAdminPasswordResponseDto> {
  const safeBody: ChangeAdminPasswordRequestDto = {
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
    confirmPassword: input.confirmPassword,
  };

  const res = await fetch(`${baseUrl}/admin/profile/password`, {
    method: "PATCH",
    headers: buildTokenAuthHeaders(token),
    body: JSON.stringify(safeBody),
  });
  return parseAdminSettingsApiResponse<ChangeAdminPasswordResponseDto>(
    res,
    `Failed to change administrator password (${res.status})`
  );
}
