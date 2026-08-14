import apiClient from "./client";

export const fraudApi = {
  async getAlerts(params = {}) {
    const res = await apiClient.get("/fraud/alerts", { params });
    return res.data;
  },

  async getAlert(id) {
    const res = await apiClient.get(`/fraud/alerts/${id}`);
    return res.data;
  },

  async acknowledgeAlert(id, action) {
    const res = await apiClient.post(`/fraud/alerts/${id}/acknowledge`, { action });
    return res.data;
  },

  async getStats() {
    const res = await apiClient.get("/fraud/stats");
    return res.data;
  },
};