import { useState } from "react";
import toast from "react-hot-toast";
import PageLayout from "../components/Layout/PageLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { authApi } from "../api/auth.js";
import { getErrorMessage } from "../api/client.js";
import { isValidOTP } from "../utils/validators.js";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [otp, setOtp] = useState("");
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [action, setAction] = useState(null); // "enable" | "disable"
  const [loading, setLoading] = useState(false);

  const handleEnable2FA = async () => {
    setLoading(true);
    try {
      await authApi.enable2FA();
      setAction("enable");
      setShowOtpInput(true);
      setOtp("");
      toast.success("OTP sent to your email to enable 2FA.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDisable2FA = async () => {
    setLoading(true);
    try {
      setAction("disable");
      setShowOtpInput(true);
      setOtp("");
      toast.success("Enter your current OTP to disable 2FA.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOTP = async (e) => {
    e.preventDefault();
    if (!isValidOTP(otp)) {
      toast.error("Enter a valid 6-digit OTP.");
      return;
    }
    setLoading(true);
    try {
      if (action === "enable") {
        await authApi.confirm2FA(otp);
        setUser({ ...user, is_2fa_enabled: true });
        toast.success("Two-factor authentication enabled!");
      } else {
        await authApi.disable2FA(otp);
        setUser({ ...user, is_2fa_enabled: false });
        toast.success("Two-factor authentication disabled.");
      }
      setShowOtpInput(false);
      setAction(null);
      setOtp("");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageLayout title="Profile" subtitle="Manage your account and security">
      <div className="dashboard-grid-2">
        <div className="card">
          <h2>Account Information</h2>
          <div className="profile-info">
            <div className="profile-avatar">
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            <div>
              <h3>{user?.firstName} {user?.lastName}</h3>
              <p>{user?.email}</p>
              <p className="mono">{user?.id}</p>
            </div>
          </div>
          <div className="profile-details">
            <div className="detail-row">
              <span>Account Status</span>
              <span className="badge badge-status-active">{user?.status}</span>
            </div>
            <div className="detail-row">
              <span>Member Since</span>
              <span>{user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Security</h2>
          <div className="security-section">
            <div className="detail-row">
              <div>
                <strong>Two-Factor Authentication</strong>
                <p className="muted">Add an extra layer of security with email OTP.</p>
              </div>
              <span className={`badge ${user?.is_2fa_enabled ? "badge-status-active" : "badge-status-failed"}`}>
                {user?.is_2fa_enabled ? "Enabled" : "Disabled"}
              </span>
            </div>

            {!showOtpInput ? (
              <div className="security-actions">
                {user?.is_2fa_enabled ? (
                  <button className="btn btn-danger" onClick={handleDisable2FA} disabled={loading}>
                    Disable 2FA
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={handleEnable2FA} disabled={loading}>
                    Enable 2FA
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleConfirmOTP} className="auth-form inline-otp">
                <div className="form-group">
                  <label>Enter OTP from your email</label>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    maxLength={6}
                    inputMode="numeric"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? "Verifying…" : "Confirm"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </PageLayout>
  );
}