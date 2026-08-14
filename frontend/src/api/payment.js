import apiClient from "./client";

export const paymentApi = {
  async createDepositIntent(amount) {
    const res = await apiClient.post("/payments/intent", { amount });
    return res.data;
  },

  async refund(gatewayTransactionId, amount) {
    const res = await apiClient.post("/payments/refund", { gatewayTransactionId, amount });
    return res.data;
  },
};