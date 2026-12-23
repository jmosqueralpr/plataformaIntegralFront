import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthContext from '../context/authContext';
import config from '../config';
import { notify } from '../utils/swal';
import '../styles/configuration.css';

const MIN_PASSWORD_LENGTH = 12;

const RequiredPasswordChange = () => {
  const { login, setAuthUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (newPassword.trim().length < MIN_PASSWORD_LENGTH) {
      notify('error', `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres no vacíos.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('error', 'Las contraseñas nuevas no coinciden.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${config.baseURL}/api/change-password`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'No se pudo cambiar la contraseña.');
      }

      setAuthUser(data.username);
      login();
      notify('success', 'Contraseña actualizada correctamente.');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      notify('error', error.message || 'No se pudo cambiar la contraseña.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="configuration-container">
      <main className="configuration-main">
        <section className="config-card">
          <div className="config-card-header">
            <div>
              <p className="config-section-label">Seguridad de la cuenta</p>
              <h1>Cambiá tu contraseña temporal</h1>
              <p>Para continuar, ingresá la contraseña temporal y elegí una nueva de al menos 12 caracteres.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="user-form">
            <div className="form-group">
              <label htmlFor="temporary-password">Contraseña temporal</label>
              <input
                id="temporary-password"
                type="password"
                autoComplete="current-password"
                value={oldPassword}
                onChange={(event) => setOldPassword(event.target.value)}
                required
              />

              <label htmlFor="new-password">Nueva contraseña</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />

              <label htmlFor="confirm-password">Confirmar nueva contraseña</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </div>

            <button type="submit" className="save-button" disabled={isSubmitting}>
              {isSubmitting ? 'Actualizando…' : 'Cambiar contraseña y continuar'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};

export default RequiredPasswordChange;
