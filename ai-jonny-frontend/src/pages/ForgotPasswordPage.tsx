import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Mail, CheckCircle2, ArrowLeft } from 'lucide-react';
import './AuthPages.css';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setNoticeMessage(
      'Automated password recovery emails are not configured in this environment. Please contact your workspace administrator to reset your password.'
    );
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <NavLink to="/" className="auth-brand-logo">
            <img src="/zunme_logo.png" alt="Zunme AI" style={{ height: '36px', width: 'auto', display: 'block' }} />
          </NavLink>
          <h1 className="auth-title">Reset Your Password</h1>
          <p className="auth-subtitle">
            Enter your email and we'll send you recovery instructions
          </p>
        </div>

        {noticeMessage ? (
          <div style={{ textAlign: 'center', padding: '12px 0' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                backgroundColor: '#FEF3C7',
                color: '#D97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px'
              }}
            >
              <Mail size={24} />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: '600', marginBottom: '8px' }}>
              Password Reset Unavailable
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--color-text-secondary)', marginBottom: '24px' }}>
              {noticeMessage}
            </p>
            <NavLink to="/login" className="btn btn-primary w-full">
              Back to Sign In
            </NavLink>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="recovery-email">
                Email Address
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="recovery-email"
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full">
              Request Password Reset
            </button>

            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <NavLink
                to="/login"
                className="auth-link"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <ArrowLeft size={14} />
                <span>Return to Sign In</span>
              </NavLink>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
