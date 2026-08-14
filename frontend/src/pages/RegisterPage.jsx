import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";
import { isValidEmail, isValidPassword, isValidOTP } from "../utils/validators.js";

export default function RegisterPage() {
  const { register, verifyRegistration } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    phoneNumber: "",
  });
  const [showOTP, setShowOTP] = useState(false);
  const [userId, setUserId] = useState(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.firstName || !form.lastName) {
      setError("First and last names are required.");
      return;
    }
    if (!isValidEmail(form.email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!isValidPassword(form.password)) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const result = await register(form);
      setUserId(result.userId);
      setShowOTP(true);
      toast.success("Account created! Check your email for the verification OTP.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOTPSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isValidOTP(otp)) {
      setError("Please enter the 6-digit OTP from your email.");
      return;
    }

    setLoading(true);
    try {
      await verifyRegistration(userId, otp);
      toast.success("Email verified! You can now log in.");
      navigate("/login");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo"><span>💰</span></div>
        <h1 className="auth-title">Create Your Account</h1>
        <p className="auth-subtitle">Start sending money securely</p>

        {error && <div className="alert alert-error">{error}</div>}

        {!showOTP ? (
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-row">
              <div className="form-group">
                <label>First Name</label>
                <input type="text" name="firstName" value={form.firstName} onChange={handleChange} placeholder="John" />
              </div>
              <div className="form-group">
                <label>Last Name</label>
                <input type="text" name="lastName" value={form.lastName} onChange={handleChange} placeholder="Doe" />
              </div>
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="you@example.com" />
            </div>
            <div className="form-group">
              <label>Phone (optional)</label>
              <input type="tel" name="phoneNumber" value={form.phoneNumber} onChange={handleChange} placeholder="+1 555 000 0000" />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input type="password" name="password" value={form.password} onChange={handleChange} placeholder="At least 8 characters" />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {loading ? "Creating…" : "Create Account"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOTPSubmit} className="auth-form">
            <div className="form-group">
              <label>Enter 6-digit OTP</label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                maxLength={6}
                inputMode="numeric"
              />
              <small className="form-hint">Verification code sent to {form.email}</small>
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {loading ? "Verifying…" : "Verify OTP"}
            </button>
          </form>
        )}

        <div className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}