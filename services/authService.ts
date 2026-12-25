export type UserRole = "CUSTOMER" | "ADMIN";

export interface User {
  id: number;
  name: string;
  email: string;
  role?: UserRole;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

const TOKEN_KEY = "shoply_access_token";
const USER_KEY = "shoply_user";

function getBackendUrl(): string {
  return process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";
}

/**
 * Token and Session Storage Helpers
 * Security note: We store the JWT access token in browser localStorage for client-side
 * session persistence across page refreshes. Passwords are NEVER stored.
 * Tokens are never logged to console or external telemetry.
 */
export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeStoredToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredUser(user: User): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function removeStoredUser(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(USER_KEY);
}

export function clearAuthSession(): void {
  removeStoredToken();
  removeStoredUser();
}

/**
 * Register a new customer
 * Endpoint: POST /auth/register
 */
export async function registerCustomer(payload: RegisterPayload): Promise<AuthResponse> {
  const res = await fetch(`${getBackendUrl()}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg =
      Array.isArray(data.message)
        ? data.message.join(", ")
        : data.message || "Registration failed. Please try again.";
    throw new Error(errorMsg);
  }

  return data as AuthResponse;
}

/**
 * Log in an existing customer
 * Endpoint: POST /auth/login
 */
export async function loginCustomer(payload: LoginPayload): Promise<AuthResponse> {
  const res = await fetch(`${getBackendUrl()}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg =
      Array.isArray(data.message)
        ? data.message.join(", ")
        : data.message || "Invalid email or password.";
    throw new Error(errorMsg);
  }

  return data as AuthResponse;
}

/**
 * Fetch authenticated customer's profile using JWT
 * Endpoint: GET /auth/profile
 */
export async function fetchCustomerProfile(token: string): Promise<User> {
  const res = await fetch(`${getBackendUrl()}/auth/profile`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    clearAuthSession();
    throw new Error("Session expired. Please log in again.");
  }

  const data = await res.json();

  if (!res.ok) {
    const errorMsg = data.message || "Failed to load profile.";
    throw new Error(errorMsg);
  }

  return data as User;
}

/**
 * Verify administrator access against NestJS backend RBAC gateway
 * Endpoint: GET /admin/access-check
 */
export async function verifyAdminAccess(token: string): Promise<{
  success: boolean;
  message: string;
  user: {
    id: number;
    email: string;
    name: string;
    role: string;
  };
}> {
  const res = await fetch(`${getBackendUrl()}/admin/access-check`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const errorMsg =
      data.message || `Admin access denied with status ${res.status}`;
    throw new Error(errorMsg);
  }

  return data;
}
