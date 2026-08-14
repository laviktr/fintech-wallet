import apiClient from "./client";

export const walletApi = {
  async getBalance() {
    const res = await apiClient.get("/wallet/balance");
    return res.data;
  },

  async getTransactions(params = {}) {
    const res = await apiClient.get("/wallet/transactions", { params });
    return res.data;
  },

  async getTransaction(id) {
    const res = await apiClient.get(`/wallet/transactions/${id}`);
    return res.data;
  },

  async transfer(recipient, amount, description = "") {
    const res = await apiClient.post("/wallet/transfer", { recipient, amount, description });
    return res.data;
  },

  async deposit(amount, paymentMethodToken) {
    const res = await apiClient.post("/wallet/deposit", { amount, paymentMethodToken });
    return res.data;
  },

  async getPaymentMethods() {
    const res = await apiClient.get("/wallet/payment-methods");
    return res.data;
  },
};