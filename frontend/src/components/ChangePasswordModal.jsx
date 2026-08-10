import { useState } from 'react';
import { apiJson } from '../services/api';
import './ChangePasswordModal.css';

export default function ChangePasswordModal({ onClose }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (newPassword !== confirmPassword) {
      setError('The new password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      await apiJson('/api/auth/change-password', {
        method: 'PUT',
        body: { currentPassword, newPassword },
      });
      setMessage('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="change-password-overlay" onMouseDown={onClose}>
      <div className="change-password-box" onMouseDown={(event) => event.stopPropagation()}>
        <h2>Change password</h2>

        <form onSubmit={handleSubmit}>
          <label>
            Current password
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </label>

          <label>
            New password
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={12}
              required
            />
            <span className="change-password-hint">
              At least 12 characters, with uppercase, lowercase, and a number.
            </span>
          </label>

          <label>
            Confirm new password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={12}
              required
            />
          </label>

          {error && <p className="change-password-error">{error}</p>}
          {message && <p className="change-password-success">{message}</p>}

          <div className="change-password-actions">
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Change password'}
            </button>
            <button type="button" className="change-password-cancel" onClick={onClose}>
              Close
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
