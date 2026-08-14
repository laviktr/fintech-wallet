import apiClient from "./client";

export const authApi = {
  async register(data) {
    const res = await apiClient.post("/auth/register", data);
    return res.data;
  },

  async login(data) {
    const res = await apiClient.post("/auth/login", data);
    return res.data;
  },

  async verifyRegistrationOTP(userId, otp) {
    const res = await apiClient.post("/auth/verify-otp", { userId, otp });
    return res.data;
  },

  async verifyLoginOTP(userId, otp) {
    const res = await apiClient.post("/auth/verify-login-otp", { userId, otp });
    return res.data;
  },

  async getProfile() {
    const res = await apiClient.get("/auth/profile");
    return res.data;
  },

  async enable2FA() {
    const res = await apiClient.post("/auth/2fa/enable");
    return res.data;
  },

  async confirm2FA(otp) {
    const res = await apiClient.post("/auth/2fa/confirm", { otp });
    return res.data;
  },

  async disable2FA(otp) {
    const res = await apiClient.post("/auth/2fa/disable", { otp });
    return res.data;
  },

  async forgotPassword(email) {
    const res = await apiClient.post("/auth/forgot-password", { email });
    return res.data;
  },
};