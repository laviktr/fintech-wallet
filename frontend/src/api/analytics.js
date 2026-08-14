import apiClient from "./client";

export const analyticsApi = {
  async getDashboard() {
    const res = await apiClient.get("/analytics/dashboard");
    return res.data;
  },

  async getSpendingByCategory(period = "monthly") {
    const res = await apiClient.get("/analytics/spending-by-category", { params: { period } });
    return res.data;
  },

  async getSpendingOverTime(period = "daily") {
    const res = await apiClient.get("/analytics/spending-over-time", { params: { period } });
    return res.data;
  },

  async getTopRecipients(limit = 10) {
    const res = await apiClient.get("/analytics/top-recipients", { params: { limit } });
    return res.data;
  },

  async getTopTransactions(limit = 10) {
    const res = await apiClient.get("/analytics/top-transactions", { params: { limit } });
    return res.data;
  },

  async getBalanceHistory(period = "daily") {
    const res = await apiClient.get("/analytics/balance-history", { params: { period } });
    return res.data;
  },

  async getSummary(period = "monthly") {
    const res = await apiClient.get("/analytics/summary", { params: { period } });
    return res.data;
  },
};