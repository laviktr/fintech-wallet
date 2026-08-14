import { useState } from "react";
import toast from "react-hot-toast";
import PageLayout from "../components/Layout/PageLayout.jsx";
import { walletApi } from "../api/wallet.js";
import { paymentApi } from "../api/payment.js";
import { getErrorMessage } from "../api/client.js";
import { isValidAmount, isValidEmail } from "../utils/validators.js";

export default function PaymentsPage() {
  const [mode, setMode] = useState("send"); // "send" | "add"
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  // Send money form
  const [sendForm, setSendForm] = useState({ recipient: "", amount: "", description: "" });

  // Add funds form
  const [addForm, setAddForm] = useState({ amount: "", paymentMethodToken: "tok_test_" + Date.now() });

  const handleSendChange = (e) => setSendForm({ ...sendForm, [e.target.name]: e.target.value });

  const handleSend = async (e) => {
    e.preventDefault();
    if (!sendForm.recipient || !sendForm.amount) {
      toast.error("Recipient and amount are required.");
      return;
    }
    if (!isValidAmount(sendForm.amount)) {
      toast.error("Enter a valid amount greater than 0.");
      return;
    }

    setLoading(true);
    try {
      const res = await walletApi.transfer(
        sendForm.recipient,
        parseFloat(sendForm.amount),
        sendForm.description
      );
      setResult({
        type: "send",
        reference: res.data.referenceNumber,
        amount: sendForm.amount,
        recipient: sendForm.recipient,
      });
      toast.success("Money sent successfully!");
      setSendForm({ recipient: "", amount: "", description: "" });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleAddFunds = async (e) => {
    e.preventDefault();
    if (!isValidAmount(addForm.amount)) {
      toast.error("Enter a valid amount greater than 0.");
      return;
    }

    setLoading(true);
    try {
      // Create payment intent via gateway then deposit
      const intent = await paymentApi.createDepositIntent(parseFloat(addForm.amount));
      const res = await walletApi.deposit(parseFloat(addForm.amount), addForm.paymentMethodToken);
      setResult({
        type: "add",
        reference: res.data.transactionId?.slice(0, 8),
        amount: addForm.amount,
        gatewayId: intent.data?.paymentIntentId || "simulated",
      });
      toast.success("Funds added successfully!");
      setAddForm({ ...addForm, amount: "" });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageLayout title="Payments" subtitle="Send money or add funds to your wallet">
      <div className="tabs">
        <button className={`tab ${mode === "send" ? "active" : ""}`} onClick={() => { setMode("send"); setResult(null); }}>
          💸 Send Money
        </button>
        <button className={`tab ${mode === "add" ? "active" : ""}`} onClick={() => { setMode("add"); setResult(null); }}>
          ⬇️ Add Funds
        </button>
      </div>

      {result && (
        <div className="alert alert-success">
          <strong>Success!</strong>{" "}
          {result.type === "send"
            ? `Sent $${result.amount} to ${result.recipient}. Reference: ${result.reference}`
            : `Added $${result.amount} to your wallet. Reference: ${result.reference || result.gatewayId}`}
        </div>
      )}

      <div className="card">
        {mode === "send" ? (
          <form onSubmit={handleSend} className="auth-form">
            <div className="form-group">
              <label>Recipient Email or Wallet ID</label>
              <input
                type="text"
                name="recipient"
                value={sendForm.recipient}
                onChange={handleSendChange}
                placeholder="friend@example.com"
              />
            </div>
            <div className="form-group">
              <label>Amount (USD)</label>
              <input
                type="number"
                name="amount"
                value={sendForm.amount}
                onChange={handleSendChange}
                placeholder="50.00"
                min="0.01"
                step="0.01"
              />
            </div>
            <div className="form-group">
              <label>Note (optional)</label>
              <input
                type="text"
                name="description"
                value={sendForm.description}
                onChange={handleSendChange}
                placeholder="Dinner split"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Sending…" : "Send Money"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAddFunds} className="auth-form">
            <div className="form-group">
              <label>Amount to Add (USD)</label>
              <input
                type="number"
                name="amount"
                value={addForm.amount}
                onChange={(e) => setAddForm({ ...addForm, amount: e.target.value })}
                placeholder="100.00"
                min="0.01"
                step="0.01"
              />
              <small className="form-hint">
                Demo mode: funds are added via a simulated payment gateway.
              </small>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Processing…" : "Add Funds"}
            </button>
          </form>
        )}
      </div>
    </PageLayout>
  );
}