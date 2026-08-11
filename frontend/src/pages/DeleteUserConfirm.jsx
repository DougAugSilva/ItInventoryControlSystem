import { useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { apiJson } from '../services/api';
import './DeleteUserConfirm.css';

export default function DeleteUserConfirm() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const username = location.state?.username;

  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setDeleting(true);

    try {
      await apiJson(`/api/users/${id}`, {
        method: 'DELETE',
        body: { adminPassword: password },
      });
      navigate('/users');
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="delete-user-page page-box">
      <div className="page-box-header">
        <h1>Delete User{username ? `: ${username}` : ''}</h1>
      </div>

      <div className="page-box-body">
        <form className="delete-user-form" onSubmit={handleSubmit}>
          <label>
            Enter your administrator password here.
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoFocus
            />
          </label>

          {error && <p className="delete-user-error">{error}</p>}

          <div className="delete-user-actions">
            <button type="button" className="delete-user-back" onClick={() => navigate('/')}>
              Back to home
            </button>
            <button type="submit" className="delete-user-confirm" disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
