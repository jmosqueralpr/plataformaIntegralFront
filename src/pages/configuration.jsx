import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthContext from '../context/authContext';
import '../styles/configuration.css';
import config from '../../src/config';
import { notify } from '../utils/swal';

const CONFIG_STORAGE_AVATAR_KEY = 'dyb-user-avatar';

const Configuration = () => {
  const navigate = useNavigate();
  const { isAuthenticated, authUser, setUserAvatar, preferences, setPreferences } = useContext(AuthContext);
  const [newEmail, setNewEmail] = useState('');
  const [currentProfile, setCurrentProfile] = useState(null);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [rNewPassword, setRNewPassword] = useState('');
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [isLoadingEmailAlerts, setIsLoadingEmailAlerts] = useState(true);
  const [isSavingEmailAlerts, setIsSavingEmailAlerts] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);

  const displayName = authUser && authUser !== 'invitado' ? authUser : (currentProfile?.username || 'Usuario');
  const profileRole = currentProfile?.role || 'user';
  const roleLabel = profileRole.toLowerCase().includes('admin') ? 'Administrador' : 'Usuario';
  const isAdminUser = profileRole.toLowerCase().includes('admin');
  const initials = displayName
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';

  useEffect(() => {
    const savedAvatar = localStorage.getItem(CONFIG_STORAGE_AVATAR_KEY) || '';
    if (savedAvatar) {
      setAvatarPreview(savedAvatar);
    }

    if (!isAuthenticated) {
      setIsLoadingPreferences(false);
      return;
    }

    const fetchUserPreferences = async () => {
      setIsLoadingPreferences(true);
      try {
        const response = await fetch(`${config.baseURL}/api/profile/preferences`, {
          credentials: 'include',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'No se pudieron cargar las preferencias.');
        setPreferences(data.preferences);
      } catch (error) {
        notify('error', error.message || 'No se pudieron cargar las preferencias.');
      } finally {
        setIsLoadingPreferences(false);
      }
    };

    const fetchNotificationPreferences = async () => {
      setIsLoadingEmailAlerts(true);
      try {
        const response = await fetch(`${config.baseURL}/api/users/me/notification-preferences`, {
          credentials: 'include',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'No se pudieron cargar las preferencias de notificación.');
        setEmailAlerts(data.email !== false);
      } catch (error) {
        notify('error', error.message || 'No se pudieron cargar las preferencias de notificación.');
      } finally {
        setIsLoadingEmailAlerts(false);
      }
    };

    const fetchProfile = async () => {
      try {
        const response = await fetch(`${config.baseURL}/api/profile`, {
          method: 'GET',
          credentials: 'include',
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'No se pudo cargar el perfil.');

        setCurrentProfile(data);
        if (data.email) {
          setNewEmail(data.email);
        }
        if (data.avatar) {
          localStorage.setItem(CONFIG_STORAGE_AVATAR_KEY, data.avatar);
          setAvatarPreview(data.avatar);
        }
      } catch (error) {
        notify('error', error.message || 'No se pudo cargar el perfil.');
      }
    };

    fetchProfile();
    fetchNotificationPreferences();
    fetchUserPreferences();
  }, [isAuthenticated, setPreferences]);

  const togglePreference = async (key) => {
    setIsSavingPreferences(true);
    try {
      const response = await fetch(`${config.baseURL}/api/profile/preferences`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: !preferences[key] }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo actualizar la preferencia.');
      setPreferences(data.preferences);
    } catch (error) {
      notify('error', error.message || 'No se pudo actualizar la preferencia.');
    } finally {
      setIsSavingPreferences(false);
    }
  };

  const handleToggleEmailAlerts = async () => {
    setIsSavingEmailAlerts(true);
    try {
      const response = await fetch(`${config.baseURL}/api/users/me/notification-preferences`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: !emailAlerts }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo actualizar la preferencia de email.');
      setEmailAlerts(data.email !== false);
    } catch (error) {
      notify('error', error.message || 'No se pudo actualizar la preferencia de email.');
    } finally {
      setIsSavingEmailAlerts(false);
    }
  };

  const handleTestEmail = async () => {
    setIsTestingEmail(true);
    try {
      const response = await fetch(`${config.baseURL}/api/notifications/test-email`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        notify('error', data.message || 'No se pudo enviar el correo de prueba');
        return;
      }

      if (data.messageId) {
        console.log('[TEST EMAIL] Message ID:', data.messageId, '→', data.to);
      }
      notify('success', data.message || 'Correo de prueba enviado');
    } catch (error) {
      console.error('Error probando notificación:', error);
      notify('error', 'No se pudo conectar para probar la notificación');
    } finally {
      setIsTestingEmail(false);
    }
  };

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      notify('error', 'Seleccioná un archivo de imagen válido.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || '');

      try {
        const response = await fetch(`${config.baseURL}/api/profile/avatar`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ avatar: result }),
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'No se pudo guardar la foto.');

        localStorage.setItem(CONFIG_STORAGE_AVATAR_KEY, result);
        setAvatarPreview(result);
        setUserAvatar(result);
        notify('success', 'Foto de perfil actualizada.');
      } catch (error) {
        notify('error', error.message || 'No se pudo guardar la foto.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    try {
      const response = await fetch(`${config.baseURL}/api/profile/avatar`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: '' }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo quitar la foto.');

      localStorage.removeItem(CONFIG_STORAGE_AVATAR_KEY);
      setAvatarPreview('');
      setUserAvatar('');
      notify('info', 'Se eliminó la foto de perfil.');
    } catch (error) {
      notify('error', error.message || 'No se pudo quitar la foto.');
    }
  };

  const handleChangeEmail = async (e) => {
    e.preventDefault();
    const trimmedEmail = newEmail.trim();

    if (!trimmedEmail || !/\S+@\S+\.\S+/.test(trimmedEmail)) {
      notify('error', 'Ingresá un email válido antes de guardar.');
      return;
    }

    setIsSavingEmail(true);

    try {
      const response = await fetch(`${config.baseURL}/api/change-email`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newEmail: trimmedEmail }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo cambiar el email.');

      notify('success', 'El correo electrónico se actualizó correctamente.');
    } catch (error) {
      notify('error', error.message || 'No se pudo cambiar el email.');
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (!oldPassword || !newPassword || !rNewPassword) {
      notify('error', 'Completá la contraseña actual, la nueva y la confirmación.');
      return;
    }

    if (newPassword.length < 12) {
      notify('error', 'La nueva contraseña debe tener al menos 12 caracteres.');
      return;
    }

    if (newPassword !== rNewPassword) {
      notify('error', 'Las contraseñas nuevas no coinciden.');
      return;
    }

    setIsSavingPassword(true);

    try {
      const response = await fetch(`${config.baseURL}/api/change-password`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo cambiar la contraseña.');

      notify('success', 'La contraseña se actualizó correctamente.');
      setOldPassword('');
      setNewPassword('');
      setRNewPassword('');
    } catch (error) {
      notify('error', error.message || 'No se pudo cambiar la contraseña.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="configuration-container">
        <header className="config-header config-header-locked">
          <div>
            <p className="config-kicker">Acceso</p>
            <h1 className="config-page-title">Configuración de la cuenta</h1>
          </div>
        </header>
        <main className="configuration-main locked-state">
          <div className="config-card empty-state-card">
            <h3>Iniciá sesión para continuar</h3>
            <p>Necesitás una sesión activa para ver y modificar los datos de tu cuenta.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="configuration-container">
      <header className="config-header">
        <div>
          <p className="config-kicker">Cuenta</p>
          <h1 className="config-page-title">Configuración de la cuenta</h1>
        </div>

        <div className="config-header-actions">
          {isAdminUser && (
            <button type="button" className="btn btn-elevated btn-elevated-primary" onClick={() => navigate('/userManagement')}>
              Administración de usuarios
            </button>
          )}
          <div className="config-user-badge">
            <span className="config-user-dot" aria-hidden="true" />
            <span>{displayName}</span>
          </div>
        </div>
      </header>

      <main className="configuration-main">
        <section className="config-card config-profile-summary">
          <div className="config-profile-hero">
            <div className="config-avatar" aria-label="Avatar del usuario">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar del usuario" className="config-avatar-image" />
              ) : (
                initials
              )}
            </div>
            <div className="config-profile-copy">
              <p className="config-section-label">Perfil</p>
              <h2>{displayName}</h2>
              <div className="config-role-row">
                <span className="role-pill">{roleLabel}</span>
                <span className="status-pill">Sesión activa</span>
              </div>
              <div className="avatar-actions">
                <label className="avatar-upload-button">
                  <input type="file" accept="image/*" onChange={handleAvatarChange} />
                  Cambiar foto
                </label>
                {avatarPreview && (
                  <button type="button" className="avatar-remove-button" onClick={handleRemoveAvatar}>
                    Quitar foto
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="config-summary-grid">
            <div className="summary-stat">
              <span className="summary-label">Correo</span>
              <strong>{newEmail || 'No cargado'}</strong>
            </div>
            <div className="summary-stat">
              <span className="summary-label">Acceso</span>
              <strong>{roleLabel}</strong>
            </div>
            <div className="summary-stat">
              <span className="summary-label">Estado</span>
              <strong>Online</strong>
            </div>
          </div>
        </section>

        <section className="config-card">
          <div className="config-card-header">
            <div>
              <p className="config-section-label">Perfil</p>
              <h3>Datos personales</h3>
            </div>
          </div>

          <form onSubmit={handleChangeEmail} className="user-form">
            <div className="form-group">
              <label htmlFor="email">Correo electrónico</label>
              <input
                type="email"
                id="email"
                name="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="usuario@ejemplo.com"
                required
              />
            </div>

            <button type="submit" className="btn btn-elevated btn-elevated-primary" disabled={isSavingEmail}>
              {isSavingEmail ? 'Guardando...' : 'Guardar email'}
            </button>
          </form>
        </section>

        <section className="config-card">
          <div className="config-card-header">
            <div>
              <p className="config-section-label">Seguridad</p>
              <h3>Cambiar contraseña</h3>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="user-form">
            <div className="form-group">
              <label htmlFor="oldPassword">Contraseña actual</label>
              <input
                type="password"
                id="oldPassword"
                name="oldPassword"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="••••••••"
              />

              <label htmlFor="newPassword">Nueva contraseña</label>
              <input
                type="password"
                id="newPassword"
                name="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 12 caracteres"
                minLength={12}
              />

              <label htmlFor="rNewPassword">Confirmar contraseña</label>
              <input
                type="password"
                id="rNewPassword"
                name="rNewPassword"
                value={rNewPassword}
                onChange={(e) => setRNewPassword(e.target.value)}
                placeholder="Repetir contraseña"
              />
            </div>

            <button type="submit" className="btn btn-elevated btn-elevated-primary" disabled={isSavingPassword}>
              {isSavingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </form>
        </section>

        <section className="config-card">
          <div className="config-card-header">
            <div>
              <p className="config-section-label">Preferencias</p>
              <h3>Notificaciones</h3>
            </div>
          </div>

          <div className="preferences-list">
            <button
              type="button"
              className={`pref-toggle ${emailAlerts ? 'active' : ''}`}
              onClick={handleToggleEmailAlerts}
              disabled={isLoadingEmailAlerts || isSavingEmailAlerts}
            >
              <span>{isLoadingEmailAlerts ? 'Cargando alertas por email...' : 'Alertas por email'}</span>
              <span className="toggle-indicator" aria-hidden="true" />
            </button>

            <button
              type="button"
              className={`pref-toggle ${preferences.taskReminders ? 'active' : ''}`}
              onClick={() => togglePreference('taskReminders')}
              disabled={isLoadingPreferences || isSavingPreferences}
            >
              <span>{isLoadingPreferences ? 'Cargando recordatorios...' : 'Recordatorios de tareas'}</span>
              <span className="toggle-indicator" aria-hidden="true" />
            </button>

            <button
              type="button"
              className={`pref-toggle ${preferences.dashboardTips ? 'active' : ''}`}
              onClick={() => togglePreference('dashboardTips')}
              disabled={isLoadingPreferences || isSavingPreferences}
            >
              <span>Tips del panel</span>
              <span className="toggle-indicator" aria-hidden="true" />
            </button>
          </div>

          <div style={{ marginTop: 'var(--space-4)' }}>
            <button
              type="button"
              className="btn btn-elevated btn-elevated-primary"
              onClick={handleTestEmail}
              disabled={isTestingEmail}
            >
              {isTestingEmail ? 'Enviando...' : 'Probar notificación por correo'}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Configuration;