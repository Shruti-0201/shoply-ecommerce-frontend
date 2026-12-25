"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
} from "react";
import {
  User,
  RegisterPayload,
  LoginPayload,
  registerCustomer,
  loginCustomer,
  fetchCustomerProfile,
  getStoredToken,
  setStoredToken,
  getStoredUser,
  setStoredUser,
  clearAuthSession,
} from "@/services/authService";

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize authentication state on client mount
  useEffect(() => {
    async function initializeAuth() {
      const storedToken = getStoredToken();
      const storedUser = getStoredUser();

      if (storedToken) {
        setToken(storedToken);
        if (storedUser) {
          setUser(storedUser);
        }

        // Verify token with backend GET /auth/profile
        try {
          const freshUser = await fetchCustomerProfile(storedToken);
          setUser(freshUser);
          setStoredUser(freshUser);
        } catch {
          // Token expired or invalid; clear session
          clearAuthSession();
          setToken(null);
          setUser(null);
        }
      }

      setIsLoading(false);
    }

    initializeAuth();
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    setIsLoading(true);
    try {
      const response = await loginCustomer(payload);
      setStoredToken(response.accessToken);
      setStoredUser(response.user);
      setToken(response.accessToken);
      setUser(response.user);
      return response.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setIsLoading(true);
    try {
      const response = await registerCustomer(payload);
      setStoredToken(response.accessToken);
      setStoredUser(response.user);
      setToken(response.accessToken);
      setUser(response.user);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async (): Promise<User | null> => {
    const activeToken = token || getStoredToken();
    if (!activeToken) return null;

    try {
      const freshUser = await fetchCustomerProfile(activeToken);
      setUser(freshUser);
      setStoredUser(freshUser);
      return freshUser;
    } catch {
      logout();
      return null;
    }
  }, [token, logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isAdmin: !!user && user.role === "ADMIN",
        isLoading,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
