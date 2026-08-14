import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authApi } from "../api/auth.js";
import { getErrorMessage } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem("accessToken"));
  const [pending2FA, setPending2FA] = useState(null);
  const [loading, setLoading] = useState(true);

  // Validate token on initial load
  useEffect(() => {
    const validateSession = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await authApi.getProfile();
        setUser(res.data.data);
        localStorage.setItem("user", JSON.stringify(res.data.data));
      } catch {
        setUser(null);
        setToken(null);
        localStorage.removeItem("accessToken");
        localStorage.removeItem("user");
      } finally {
        setLoading(false);
      }
    };

    validateSession();
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const res = await authApi.login({ email, password });

      if (res.requires2FA) {
        setPending2FA({ email });
        return { requires2FA: true, message: res.message };
      }

      setToken(res.data.accessToken);
      setUser(res.data.user);
      localStorage.setItem("accessToken", res.data.accessToken);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setPending2FA(null);
      return { success: true };
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const verifyLoginOTP = useCallback(async (otp) => {
    if (!pending2FA?.email) throw new Error("No pending login session");
    try {
      const res = await authApi.verifyLoginOTP(null, otp);
      setToken(res.data.accessToken);
      setUser(res.data.user);
      localStorage.setItem("accessToken", res.data.accessToken);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setPending2FA(null);
      return { success: true };
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, [pending2FA]);

  const register = useCallback(async (data) => {
    try {
      const res = await authApi.register(data);
      return { success: true, userId: res.data.userId, email: res.data.email };
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const verifyRegistration = useCallback(async (userId, otp) => {
    try {
      await authApi.verifyRegistrationOTP(userId, otp);
      return { success: true };
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    setPending2FA(null);
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
  }, []);

  const value = {
    user,
    token,
    loading,
    pending2FA,
    login,
    verifyLoginOTP,
    register,
    verifyRegistration,
    logout,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}