import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiActivity, FiDownload, FiRefreshCw } from 'react-icons/fi';
import Swal from 'sweetalert2';
import { notify, confirmAction } from '../utils/swal';
import config from '../config';
import '../styles/configuration.css';

const emptyForm = {
  username: '',
  email: '',
  role: 'user',
  phone: '',
  accessExpiresOn: '',
};

const formatAccessExpiry = (date) => {
  if (!date) return '';
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
};

const getAccessPeriodLabel = (user) => {
  if (!user.accessExpiresOn) return 'Acceso sin vencimiento';
  const date = formatAccessExpiry(user.accessExpiresOn);
  if (user.accessDaysRemaining < 0) return `Acceso vencido el ${date}`;
  if (user.accessDaysRemaining === 0) return `Vence hoy (${date})`;
  return `Vence el ${date}; quedan ${user.accessDaysRemaining} días`;
};

const notifyAuditStatus = (data, successMessage) => {
  if (data.auditWarning) {
    notify('warning', data.auditWarning);
    return;
  }
  notify('success', successMessage);
};

const AUDIT_ACTION_LABELS = {
  user_created: 'Usuario creado',
  user_updated: 'Datos del usuario actualizados',
  user_password_reset: 'Contraseña restablecida',
  user_deleted: 'Usuario eliminado definitivamente',
  user_access_changed: 'Acceso general modificado',
  user_page_access_changed: 'Permiso por página modificado',
  user_page_access_profile_changed: 'Perfil de permisos aplicado',
};

const formatAuditDetails = (event) => {
  const { details = {} } = event;
  if (event.action === 'user_updated') {
    const changes = [`Campos: ${(details.changedFields || []).join(', ') || 'ninguno'}`];
    if (details.roleChange) {
      changes.push(`Rol: ${formatRole(details.roleChange.from)} → ${formatRole(details.roleChange.to)}`);
    }
    if (details.accessExpiryChange) {
      const { from, to } = details.accessExpiryChange;
      changes.push(`Vencimiento: ${from ? formatAccessExpiry(from) : 'sin límite'} → ${to ? formatAccessExpiry(to) : 'sin límite'}`);
    }
    return changes.join(' · ');
  }
  if (event.action === 'user_access_changed') {
    return details.to ? 'Cuenta habilitada' : 'Cuenta deshabilitada';
  }
  if (event.action === 'user_page_access_changed') {
    return `${details.page}: ${details.to ? 'habilitado' : 'deshabilitado'}`;
  }
  if (event.action === 'user_page_access_profile_changed') {
    return `Perfil ${details.profile}; páginas modificadas: ${(details.changedPages || []).length}`;
  }
  if (event.action === 'user_created') {
    return `Rol: ${formatRole(details.role)}`;
  }
  if (event.action === 'user_deleted') {
    return `Rol eliminado: ${formatRole(details.role)}`;
  }
  return '';
};

const showTemporaryPassword = (password) => Swal.fire({
  title: 'Contraseña temporal',
  html: '<p>Compartila por un canal seguro. No volverá a mostrarse después de cerrar este aviso.</p><input id="temporary-password-display" class="swal2-input" readonly autocomplete="off">',
  didOpen: () => {
    const input = Swal.getPopup()?.querySelector('#temporary-password-display');
    if (input) {
      input.value = password;
      input.select();
    }
  },
  confirmButtonText: 'Copiar contraseña',
  showCancelButton: true,
  cancelButtonText: 'Cerrar',
  allowOutsideClick: false,
  preConfirm: async () => {
    try {
      await navigator.clipboard.writeText(password);
      return true;
    } catch {
      Swal.showValidationMessage('No se pudo copiar automáticamente. Seleccioná y copiá la contraseña del campo.');
      return false;
    }
  },
});

const normalizeRole = (role = 'user') => {
  const value = String(role || 'user').trim();
  if (!value) return 'user';

  const sanitized = value.toLowerCase().replace(/[_\s]+/g, '');
  const map = {
    superadmin: 'superAdmin',
    admin: 'admin',
    manager: 'manager',
    coordinator: 'coordinator',
    technician: 'technician',
    user: 'user',
    guest: 'guest',
  };

  return map[sanitized] || 'user';
};

const formatRole = (role) => {
  const normalized = normalizeRole(role);

  const labels = {
    superAdmin: 'Super admin',
    admin: 'Administrador',
    manager: 'Manager',
    coordinator: 'Coordinador',
    technician: 'Técnico',
    user: 'Usuario',
    guest: 'Invitado',
  };

  return labels[normalized] || 'Usuario';
};

const isAdminRole = (role) => {
  const normalized = normalizeRole(role);
  return normalized === 'admin' || normalized === 'superAdmin';
};

const isSuperAdminRole = (role) => {
  const normalized = normalizeRole(role);
  return normalized === 'superAdmin';
};

// Todas las páginas controlables del sistema
const PAGE_ACCESS_LIST = [
  { key: 'dashboard', label: 'Dashboard', route: '/dashboard' },
  { key: 'taskManager', label: 'Task Manager', route: '/taskManager' },
  { key: 'expirationTracker', label: 'Vencimientos', route: '/expirationTracker' },
  { key: 'searchSolutions', label: 'Soluciones', route: '/searchSolutions' },
  { key: 'aisLive', label: 'AIS Live', route: '/aisLive' },
  { key: 'verificadorMGE8', label: 'Verificador MGE8', route: '/verificadorMGE8' },
  { key: 'gpsConverter', label: 'Conversor GPS', route: '/gpsConverter' },
  { key: 'dashboardBaseAIS', label: 'Base AIS', route: '/DashboardBaseAIS' },
  { key: 'dashEnlaces', label: 'Enlaces', route: '/dashEnlaces' },
  { key: 'gestionar', label: 'Gestionar', route: '/Gestionar' },
  { key: 'comprasDYB', label: 'Compras DYB', route: '/comprasDYB' },
  { key: 'comprasVNA', label: 'Compras VNA', route: '/comprasVNA' },
  { key: 'comprasEmepa', label: 'Compras Emepa', route: '/comprasEmepa' },
  { key: 'comprasHidrovia', label: 'Compras Hidrovia', route: '/comprasHidrovia' },
  { key: 'dropboxBackup', label: 'Dropbox Backup', route: '/DropboxBackup' },
  { key: 'gestorDeContraseñas', label: 'Gestor Contraseñas', route: '/gestorDeContraseñas' },
  { key: 'telegramMessages', label: 'Telegram Mensajes', route: '/telegramMessages' },
  { key: 'asistenteTelegram', label: 'Asistente Telegram', route: '/asistenteTelegram' },
];

const PAGE_ACCESS_PROFILES = [
  { key: 'operational', label: 'Operativo' },
  { key: 'full', label: 'Completo' },
];

const USERS_PER_PAGE = 20;

const UserManagement = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoadError, setAuditLoadError] = useState('');
  const [isLoadingAudit, setIsLoadingAudit] = useState(true);
  const [isExportingAudit, setIsExportingAudit] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageAccessSearch, setPageAccessSearch] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState(null);
  const [resettingPasswordId, setResettingPasswordId] = useState(null);
  const [applyingProfileId, setApplyingProfileId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [pageToggling, setPageToggling] = useState({});
  const [expandedUserId, setExpandedUserId] = useState(null);

  const filteredUsers = users.filter((user) => {
    const term = searchTerm.toLowerCase();
    const matchesTerm = user.username?.toLowerCase().includes(term)
      || user.email?.toLowerCase().includes(term);
    const matchesRole = roleFilter === 'all' || normalizeRole(user.role) === roleFilter;
    const isExpired = user.accessDaysRemaining < 0;
    const matchesStatus = statusFilter === 'all'
      || (statusFilter === 'active' && user.isActive !== false && !isExpired)
      || (statusFilter === 'disabled' && user.isActive === false)
      || (statusFilter === 'expired' && isExpired);
    return matchesTerm && matchesRole && matchesStatus;
  });
  const totalPages = Math.ceil(filteredUsers.length / USERS_PER_PAGE);
  const visibleUsers = filteredUsers.slice((currentPage - 1) * USERS_PER_PAGE, currentPage * USERS_PER_PAGE);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, roleFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, Math.max(totalPages, 1)));
  }, [totalPages]);

  useEffect(() => {
    if (!isFormOpen && !isAuditOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        setIsFormOpen(false);
        setIsAuditOpen(false);
        setEditingId(null);
        setForm(emptyForm);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isFormOpen, isAuditOpen, isSubmitting]);

  const fetchCurrentUser = useCallback(async () => {
    const response = await fetch(`${config.baseURL}/api/profile`, {
      method: 'GET',
      credentials: 'include',
    });

    const profile = await response.json();
    if (!response.ok) {
      throw new Error(profile.message || 'No se pudo cargar el perfil.');
    }

    setCurrentUser(profile);
    return profile;
  }, []);

  const loadUsers = useCallback(async () => {
    const response = await fetch(`${config.baseURL}/api/admin/users`, {
      method: 'GET',
      credentials: 'include',
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'No se pudieron cargar los usuarios.');
    }

    setUsers(data || []);
  }, []);

  const loadAuditLogs = useCallback(async () => {
    setAuditLoadError('');
    setIsLoadingAudit(true);
    try {
      const response = await fetch(`${config.baseURL}/api/admin/audit-logs?limit=50`, {
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo cargar la auditoría.');
      setAuditLogs(data.logs || []);
    } catch (error) {
      setAuditLoadError(error.message || 'No se pudo cargar la auditoría.');
    } finally {
      setIsLoadingAudit(false);
    }
  }, []);

  const refreshAdminData = useCallback(async () => {
    await loadUsers();
    await loadAuditLogs();
  }, [loadUsers, loadAuditLogs]);

  const openAuditModal = () => {
    setIsFormOpen(false);
    setIsAuditOpen(true);
    loadAuditLogs();
  };

  const handleExportAuditPdf = async () => {
    setIsExportingAudit(true);
    try {
      const { exportAuditLogPdf } = await import('../utils/exportAuditLogPdf');
      const reportEvents = auditLogs.map((event) => ({
        ...event,
        actionLabel: AUDIT_ACTION_LABELS[event.action] || event.action,
        detailsText: formatAuditDetails(event).replace(/→/g, '->').replace(/·/g, '|'),
      }));
      exportAuditLogPdf(reportEvents);
    } catch (error) {
      notify('error', error.message || 'No se pudo exportar la trazabilidad.');
    } finally {
      setIsExportingAudit(false);
    }
  };

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const profile = await fetchCurrentUser();

        if (!isAdminRole(profile.role)) {
          return;
        }

        await refreshAdminData();
      } catch (error) {
        notify('error', error.message || 'Error al cargar la administración de usuarios.');
        navigate('/');
      } finally {
        setIsLoading(false);
      }
    };

    bootstrap();
  }, [fetchCurrentUser, refreshAdminData, navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setIsFormOpen(false);
  };

  const openCreateUser = () => {
    setForm(emptyForm);
    setEditingId(null);
    setIsAuditOpen(false);
    setIsFormOpen(true);
  };

  const toggleExpand = (userId) => {
    setExpandedUserId((prev) => (prev === userId ? null : userId));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.username.trim() || !form.email.trim()) {
      notify('error', 'Completá nombre de usuario y email.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        username: form.username.trim(),
        email: form.email.trim(),
        role: normalizeRole(form.role),
        phone: form.phone.trim(),
        accessExpiresOn: form.accessExpiresOn || null,
      };

      const url = editingId
        ? `${config.baseURL}/api/admin/users/${editingId}`
        : `${config.baseURL}/api/admin/users`;

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'No se pudo guardar el usuario.');
      }

      if (editingId) {
        notifyAuditStatus(data, 'Usuario actualizado correctamente.');
      } else {
        if (typeof data.temporaryPassword !== 'string' || !data.temporaryPassword) {
          throw new Error('El usuario se creó, pero no se recibió la contraseña temporal.');
        }
        await showTemporaryPassword(data.temporaryPassword);
        notifyAuditStatus(data, 'Usuario creado correctamente.');
      }
      resetForm();
      await refreshAdminData();
    } catch (error) {
      notify('error', error.message || 'No se pudo guardar el usuario.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (user) => {
    setEditingId(user.id);
    setForm({
      username: user.username,
      email: user.email,
      role: normalizeRole(user.role),
      phone: user.phone || '',
      accessExpiresOn: user.accessExpiresOn || '',
    });
    setIsAuditOpen(false);
    setIsFormOpen(true);
  };

  const handleResetPassword = async (user) => {
    const confirmed = await confirmAction(
      `¿Generar una nueva contraseña temporal para ${user.username}? La contraseña actual dejará de funcionar inmediatamente.`
    );
    if (!confirmed) return;

    setResettingPasswordId(user.id);
    try {
      const response = await fetch(`${config.baseURL}/api/admin/users/${user.id}/reset-password`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'No se pudo restablecer la contraseña.');
      }
      if (typeof data.temporaryPassword !== 'string' || !data.temporaryPassword) {
        throw new Error('No se recibió la contraseña temporal.');
      }

      await showTemporaryPassword(data.temporaryPassword);
      notifyAuditStatus(data, 'Contraseña temporal generada. El usuario deberá cambiarla al ingresar.');
      await refreshAdminData();
    } catch (error) {
      notify('error', error.message || 'No se pudo restablecer la contraseña.');
    } finally {
      setResettingPasswordId(null);
    }
  };

  const handleDelete = async (userId, username) => {
    const confirmed = await confirmAction(
      `Esta acción es irreversible. Escribí exactamente "${username}" para confirmar la eliminación definitiva.`,
      {
        input: 'text',
        inputLabel: 'Nombre del usuario',
        inputPlaceholder: username,
        confirmButtonText: 'Borrar definitivamente',
        inputValidator: (value) => (
          value?.trim() === username ? undefined : 'El nombre debe coincidir exactamente.'
        ),
      }
    );
    if (!confirmed) return;

    setIsDeletingId(userId);

    try {
      const response = await fetch(`${config.baseURL}/api/admin/users/${userId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'No se pudo eliminar el usuario.');
      }

      notifyAuditStatus(data, 'Usuario eliminado correctamente.');
      await refreshAdminData();
      if (editingId === userId) {
        resetForm();
      }
    } catch (error) {
      notify('error', error.message || 'No se pudo eliminar el usuario.');
    } finally {
      setIsDeletingId(null);
    }
  };

  const handleToggleAccess = async (user) => {
    const currentRole = normalizeRole(currentUser?.role);
    const targetRole = normalizeRole(user.role);

    if (targetRole === 'superAdmin') {
      notify('error', 'No se puede deshabilitar al super administrador.');
      return;
    }

    if (currentRole === 'admin' && targetRole === 'admin') {
      notify('error', 'No puedes deshabilitar a otro administrador.');
      return;
    }

    if (currentUser?.id === user.id) {
      notify('error', 'No puedes deshabilitar tu propia cuenta.');
      return;
    }

    setTogglingId(user.id);

    try {
      const response = await fetch(`${config.baseURL}/api/admin/users/${user.id}/access`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !user.isActive }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'No se pudo cambiar el acceso.');
      }

      notifyAuditStatus(data, `Usuario ${data.user.isActive ? 'habilitado' : 'deshabilitado'} correctamente.`);
      await refreshAdminData();
    } catch (error) {
      notify('error', error.message || 'No se pudo cambiar el acceso del usuario.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleApplyPermissionProfile = async (user, profile) => {
    const profileLabel = PAGE_ACCESS_PROFILES.find((item) => item.key === profile)?.label || profile;
    const confirmed = await confirmAction(
      `¿Aplicar el perfil "${profileLabel}" a ${user.username}? Esto reemplazará sus permisos actuales por página.`
    );
    if (!confirmed) return;

    setApplyingProfileId(user.id);
    try {
      const response = await fetch(`${config.baseURL}/api/admin/users/${user.id}/page-access-profile`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'No se pudo aplicar el perfil de permisos.');
      }

      notifyAuditStatus(data, data.message || 'Perfil de permisos aplicado.');
      await refreshAdminData();
    } catch (error) {
      notify('error', error.message || 'No se pudo aplicar el perfil de permisos.');
    } finally {
      setApplyingProfileId(null);
    }
  };

  const handleTogglePageAccess = async (user, pageKey) => {
    const currentRole = normalizeRole(currentUser?.role);
    const targetRole = normalizeRole(user.role);

    if (targetRole === 'superAdmin') {
      notify('error', 'No se puede modificar el acceso del super administrador.');
      return;
    }

    if (currentRole === 'admin' && targetRole === 'admin') {
      notify('error', 'No puedes modificar a otro administrador.');
      return;
    }

    if (currentUser?.id === user.id) {
      notify('error', 'No puedes modificar tu propio acceso de página.');
      return;
    }

    const getAccess = (pageAccess, key) => {
      if (!pageAccess) return true;
      let entry;
      if (typeof pageAccess.get === 'function') {
        entry = pageAccess.get(key);
      } else {
        entry = pageAccess[key];
      }
      return entry && typeof entry === 'object' ? entry.access !== false : entry !== false;
    };

    const currentPageAccess = getAccess(user.pageAccess, pageKey);
    const newAccess = !currentPageAccess;
    setPageToggling((prev) => ({ ...prev, [`${user.id}:${pageKey}`]: true }));

    try {
      const response = await fetch(`${config.baseURL}/api/admin/users/${user.id}/page-access/${pageKey}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access: newAccess }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'No se pudo cambiar el acceso de la página.');
      }

      notifyAuditStatus(data, `Acceso a ${pageKey} ${newAccess ? 'habilitado' : 'deshabilitado'} correctamente.`);
      await refreshAdminData();
    } catch (error) {
      notify('error', error.message || 'No se pudo cambiar el acceso de la página.');
    } finally {
      setPageToggling((prev) => {
        const next = { ...prev };
        delete next[`${user.id}:${pageKey}`];
        return next;
      });
    }
  };

  const getPageAccess = (user, pageKey) => {
    if (!user.pageAccess) return true;
    let entry;
    if (typeof user.pageAccess.get === 'function') {
      entry = user.pageAccess.get(pageKey);
    } else {
      entry = user.pageAccess[pageKey];
    }
    return entry && typeof entry === 'object' ? entry.access !== false : entry !== false;
  };

  const activeUsersCount = users.filter(
    (user) => user.isActive !== false && user.accessDaysRemaining >= 0
  ).length;
  const disabledUsersCount = users.filter((user) => user.isActive === false).length;
  const expiredUsersCount = users.filter((user) => user.accessDaysRemaining < 0).length;

  if (isLoading) {
    return (
      <div className="configuration-container">
        <div className="config-card empty-state-card">
          <h3>Cargando administración...</h3>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="configuration-container">
        <div className="config-card empty-state-card">
          <h3>Necesitás iniciar sesión.</h3>
        </div>
      </div>
    );
  }

  if (!isAdminRole(currentUser.role)) {
    return (
      <div className="configuration-container">
        <header className="config-header config-header-locked">
          <div>
            <p className="config-kicker">Acceso</p>
            <h1 className="config-page-title">Administración de usuarios</h1>
          </div>
        </header>
        <main className="configuration-main locked-state">
          <div className="config-card empty-state-card">
            <h3>Acceso restringido</h3>
            <p>Solo un usuario administrador puede crear, editar o eliminar usuarios del sistema.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="configuration-container">
      <header className="config-header user-management-header">
        <div>
          <p className="config-kicker">Administración</p>
          <h1 className="config-page-title">Usuarios del sistema</h1>
          <p className="config-header-description">Gestioná cuentas, permisos y períodos de acceso desde un solo lugar.</p>
        </div>

        <div className="config-header-actions user-management-header-actions">
          <button type="button" className="save-button secondary" onClick={() => navigate('/configuration')}>
            Volver a perfil
          </button>
          <button type="button" className="save-button secondary audit-open-button" onClick={openAuditModal}>
            <FiActivity aria-hidden="true" />
            Trazabilidad
            <span className="audit-open-count">{auditLogs.length}</span>
          </button>
          <button type="button" className="save-button" onClick={openCreateUser}>
            + Crear usuario
          </button>
        </div>
      </header>

      <main className="configuration-main user-management-main">
        <section className="user-stats-grid" aria-label="Resumen de usuarios">
          <div className="user-stat-card">
            <span className="user-stat-label">Total de usuarios</span>
            <strong>{users.length}</strong>
            <small>cuentas registradas</small>
          </div>
          <div className="user-stat-card user-stat-active">
            <span className="user-stat-label">Activos</span>
            <strong>{activeUsersCount}</strong>
            <small>con acceso habilitado</small>
          </div>
          <div className="user-stat-card user-stat-disabled">
            <span className="user-stat-label">Deshabilitados</span>
            <strong>{disabledUsersCount}</strong>
            <small>sin acceso al sistema</small>
          </div>
          <div className="user-stat-card user-stat-expired">
            <span className="user-stat-label">Acceso vencido</span>
            <strong>{expiredUsersCount}</strong>
            <small>requieren renovación</small>
          </div>
        </section>

        <section className="config-card user-directory-card">
          <div className="config-card-header user-directory-header">
            <div>
              <p className="config-section-label">Listado</p>
              <h3>Usuarios registrados</h3>
              <p>Desactivar conserva el historial; solo superadministradores pueden borrar definitivamente.</p>
            </div>
            <span className="user-result-count">{filteredUsers.length} de {users.length} usuarios</span>
          </div>

          <div className="user-filter-bar">
            <input
              type="search"
              className="user-search-input"
              placeholder="Buscar por usuario o correo..."
              aria-label="Buscar por usuario o correo"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <select
              className="admin-select user-filter-select"
              aria-label="Filtrar por rol"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="all">Todos los roles</option>
              <option value="superAdmin">Super admin</option>
              <option value="admin">Administrador</option>
              <option value="manager">Manager</option>
              <option value="coordinator">Coordinador</option>
              <option value="technician">Técnico</option>
              <option value="user">Usuario</option>
              <option value="guest">Invitado</option>
            </select>
            <select
              className="admin-select user-filter-select"
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">Todos los estados</option>
              <option value="active">Activos</option>
              <option value="disabled">Deshabilitados</option>
              <option value="expired">Acceso vencido</option>
            </select>
          </div>

          <div className="user-list">
            {visibleUsers.length === 0 ? (
              <div className="empty-state-card no-border">
                <h3>{searchTerm || roleFilter !== 'all' || statusFilter !== 'all' ? 'No se encontraron usuarios con esos filtros.' : 'No hay usuarios cargados.'}</h3>
              </div>
            ) : (
              visibleUsers.map((user) => {
                const targetRole = normalizeRole(user.role);
                const isSuperAdmin = targetRole === 'superAdmin';
                const isCurrentUser = currentUser?.id === user.id;
                const isAccessExpired = user.accessDaysRemaining < 0;
                const canEdit = !isSuperAdmin
                  && !isCurrentUser
                  && (isSuperAdminRole(currentUser.role) || targetRole !== 'admin');
                const isExpanded = expandedUserId === user.id;
                const visiblePages = PAGE_ACCESS_LIST.filter((page) => {
                  const search = pageAccessSearch.trim().toLowerCase();
                  return !search
                    || page.label.toLowerCase().includes(search)
                    || page.key.toLowerCase().includes(search);
                });

                return (
                  <div key={user.id} className={`user-list-item ${isExpanded ? 'expanded' : ''}`}>
                    <div className="user-list-main">
                      <div className="user-card-top">
                        <div className="user-card-identity">
                          <span className="user-avatar-initials" aria-hidden="true">
                            {user.username.slice(0, 2).toUpperCase()}
                          </span>
                          <button
                            type="button"
                            className="user-list-header"
                            onClick={() => toggleExpand(user.id)}
                            aria-expanded={isExpanded}
                            aria-controls={`user-details-${user.id}`}
                          >
                            <span className="user-list-username">{user.username}</span>
                            <span className="user-card-email">{user.email}</span>
                          </button>
                        </div>
                        <div className="user-card-side">
                          <div className="user-meta">
                            <span className={`role-pill ${isSuperAdmin ? 'role-superadmin' : ''}`}>{formatRole(user.role)}</span>
                            <span className={`status-pill ${user.isActive === false ? 'status-inactive' : isAccessExpired ? 'status-expired' : ''}`}>
                              {user.isActive === false ? 'Deshabilitado' : isAccessExpired ? 'Vencido' : 'Activo'}
                            </span>
                            {user.mustChangePassword && <span className="status-pill user-password-pending">Cambio pendiente</span>}
                          </div>
                          <button
                            type="button"
                            className="user-manage-button"
                            onClick={() => toggleExpand(user.id)}
                            aria-expanded={isExpanded}
                            aria-controls={`user-details-${user.id}`}
                          >
                            {isExpanded ? 'Cerrar gestión' : 'Gestionar'}
                            <span className={`user-list-chevron ${isExpanded ? 'open' : ''}`} aria-hidden="true">▾</span>
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="user-list-detail" id={`user-details-${user.id}`}>
                          <div className="user-main-info">
                            <span>{getAccessPeriodLabel(user)}</span>
                          </div>

                          <div className="admin-action-row compact-actions user-account-actions">
                            {canEdit && (
                              <button type="button" className="save-button secondary" onClick={() => handleEdit(user)}>
                                Editar
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                className="save-button secondary"
                                onClick={() => handleResetPassword(user)}
                                disabled={resettingPasswordId === user.id}
                              >
                                {resettingPasswordId === user.id ? 'Generando…' : 'Restablecer contraseña'}
                              </button>
                            )}
                            {canEdit && isSuperAdminRole(currentUser?.role) && !isSuperAdmin && (
                              <button
                                type="button"
                                className="delete-button"
                                onClick={() => handleDelete(user.id, user.username)}
                                disabled={isDeletingId === user.id}
                              >
                                {isDeletingId === user.id ? 'Eliminando...' : 'Borrar definitivamente'}
                              </button>
                            )}
                            {!canEdit && <span className="no-permissions-badge">Sin permisos</span>}
                          </div>

                          <div className="user-access-toggle">
                            <div className="access-toggle-label">
                              <span className="access-toggle-text">Acceso general</span>
                              <button
                                type="button"
                                className={`access-toggle-btn ${user.isActive === false ? 'active' : ''} ${!canEdit ? 'disabled' : ''}`}
                                onClick={() => handleToggleAccess(user)}
                                disabled={!canEdit || togglingId === user.id}
                                title={!canEdit ? 'No tienes permisos para modificar este usuario' : user.isActive === false ? 'Habilitar acceso' : 'Deshabilitar acceso'}
                                aria-label={user.isActive === false ? 'Habilitar acceso general' : 'Deshabilitar acceso general'}
                                aria-pressed={user.isActive !== false}
                              >
                                {togglingId === user.id ? <span className="toggle-loading">…</span> : null}
                              </button>
                            </div>
                          </div>

                          <div className="user-page-access">
                            <div className="page-access-header">Acceso por página</div>
                            <div className="user-search">
                              <input
                                type="search"
                                aria-label={`Buscar permisos de ${user.username}`}
                                placeholder="Buscar página..."
                                value={pageAccessSearch}
                                onChange={(event) => setPageAccessSearch(event.target.value)}
                              />
                              {PAGE_ACCESS_PROFILES.map((profile) => (
                                <button
                                  key={profile.key}
                                  type="button"
                                  className="save-button secondary"
                                  onClick={() => handleApplyPermissionProfile(user, profile.key)}
                                  disabled={!canEdit || applyingProfileId === user.id}
                                >
                                  {applyingProfileId === user.id ? 'Aplicando…' : `Perfil ${profile.label}`}
                                </button>
                              ))}
                            </div>
                            <div className="page-access-grid">
                              {visiblePages.map((page) => {
                                const pageAccess = getPageAccess(user, page.key);
                                const isDisabled = !canEdit || isSuperAdmin || isCurrentUser;
                                const toggleId = `${user.id}:${page.key}`;

                                return (
                                  <div key={page.key} className="page-access-item">
                                    <span className="page-access-label" title={page.label}>
                                      {page.label}
                                    </span>
                                    <button
                                      type="button"
                                      className={`page-toggle-btn ${pageAccess ? 'active' : ''} ${isDisabled ? 'disabled' : ''}`}
                                      onClick={() => handleTogglePageAccess(user, page.key)}
                                      disabled={isDisabled || pageToggling[toggleId]}
                                      title={isDisabled ? 'No tienes permisos para modificar este acceso' : pageAccess ? 'Deshabilitar acceso' : 'Habilitar acceso'}
                                      aria-label={pageAccess ? `Deshabilitar acceso a ${page.label}` : `Habilitar acceso a ${page.label}`}
                                    >
                                      {pageToggling[toggleId] ? <span className="toggle-loading">…</span> : null}
                                    </button>
                                  </div>
                                );
                              })}
                              {visiblePages.length === 0 && <span>No se encontraron páginas.</span>}
                            </div>
                          </div>

                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {filteredUsers.length > USERS_PER_PAGE && (
            <div className="admin-action-row" aria-label="Paginación de usuarios">
              <button
                type="button"
                className="save-button secondary"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage <= 1}
              >
                Anterior
              </button>
              <span>Página {currentPage} de {totalPages} · {filteredUsers.length} usuarios</span>
              <button
                type="button"
                className="save-button secondary"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={currentPage >= totalPages}
              >
                Siguiente
              </button>
            </div>
          )}
        </section>

      </main>

      {isFormOpen && (
        <div
          className="user-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSubmitting) resetForm();
          }}
        >
          <section
            className="user-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-form-title"
          >
            <header className="user-modal-header">
              <div>
                <p className="config-section-label">{editingId ? 'Editar cuenta' : 'Nueva cuenta'}</p>
                <h2 id="user-form-title">{editingId ? 'Editar usuario' : 'Crear usuario'}</h2>
                <p>Completá los datos básicos y definí el rol y la vigencia de acceso.</p>
              </div>
              <button
                type="button"
                className="user-modal-close"
                onClick={resetForm}
                disabled={isSubmitting}
                aria-label="Cerrar formulario"
              >
                ×
              </button>
            </header>

            <form onSubmit={handleSubmit} className="user-modal-form">
              <div className="user-modal-body">
                <div className="user-modal-grid">
                  <label className="user-modal-field">
                    <span>Usuario</span>
                    <input
                      name="username"
                      autoComplete="username"
                      value={form.username}
                      onChange={handleChange}
                      placeholder="Nombre de usuario"
                      required
                    />
                  </label>

                  <label className="user-modal-field">
                    <span>Email</span>
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="usuario@ejemplo.com"
                      required
                    />
                  </label>

                  <label className="user-modal-field">
                    <span>Teléfono <small>Opcional</small></span>
                    <input
                      name="phone"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+54 11 1234 5678"
                    />
                  </label>

                  <label className="user-modal-field">
                    <span>Rol</span>
                    <select name="role" value={form.role} onChange={handleChange}>
                      <option value="admin">Administrador</option>
                      {isSuperAdminRole(currentUser?.role) && <option value="superAdmin">Super admin</option>}
                      <option value="manager">Manager</option>
                      <option value="coordinator">Coordinador</option>
                      <option value="technician">Técnico</option>
                      <option value="user">Usuario</option>
                      <option value="guest">Invitado</option>
                    </select>
                  </label>

                  <label className="user-modal-field user-modal-field-full">
                    <span>Vencimiento de acceso <small>Opcional</small></span>
                    <input
                      type="date"
                      name="accessExpiresOn"
                      value={form.accessExpiresOn}
                      onChange={handleChange}
                    />
                    <small>Dejalo vacío para que el acceso no tenga fecha de vencimiento.</small>
                  </label>
                </div>
              </div>

              <footer className="user-modal-footer">
                <button type="button" className="save-button secondary" onClick={resetForm} disabled={isSubmitting}>
                  Cancelar
                </button>
                <button type="submit" className="save-button" disabled={isSubmitting}>
                  {isSubmitting ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear usuario'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {isAuditOpen && (
        <div
          className="user-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsAuditOpen(false);
          }}
        >
          <section
            className="user-modal audit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-audit-title"
          >
            <header className="user-modal-header audit-modal-header">
              <div>
                <p className="config-section-label">Trazabilidad</p>
                <h2 id="user-audit-title">Actividad administrativa</h2>
                <p>Historial de cambios en cuentas, accesos y permisos. Las contraseñas no se registran.</p>
              </div>
              <div className="audit-modal-actions">
                <button
                  type="button"
                  className="save-button secondary"
                  onClick={loadAuditLogs}
                  disabled={isLoadingAudit}
                >
                  <FiRefreshCw aria-hidden="true" />
                  {isLoadingAudit ? 'Cargando…' : 'Actualizar'}
                </button>
                <button
                  type="button"
                  className="save-button"
                  onClick={handleExportAuditPdf}
                  disabled={isLoadingAudit || isExportingAudit || auditLogs.length === 0}
                >
                  <FiDownload aria-hidden="true" />
                  {isExportingAudit ? 'Preparando PDF…' : 'Exportar PDF'}
                </button>
                <button
                  type="button"
                  className="user-modal-close"
                  onClick={() => setIsAuditOpen(false)}
                  aria-label="Cerrar trazabilidad"
                >
                  ×
                </button>
              </div>
            </header>

            <div className="user-modal-body audit-modal-body">
              <div className="audit-summary-bar">
                <span className="audit-summary-mark"><FiActivity aria-hidden="true" /></span>
                <div>
                  <strong>{auditLogs.length} {auditLogs.length === 1 ? 'registro' : 'registros'}</strong>
                  <span>Se muestran las acciones administrativas más recientes.</span>
                </div>
              </div>

              {auditLoadError ? (
                <div className="audit-empty-state" role="alert">
                  <strong>No se pudo cargar el historial</strong>
                  <p>{auditLoadError}</p>
                </div>
              ) : isLoadingAudit ? (
                <div className="audit-empty-state" role="status">
                  <strong>Cargando actividad…</strong>
                  <p>Estamos buscando los cambios administrativos recientes.</p>
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="audit-empty-state">
                  <strong>Todavía no hay actividad registrada</strong>
                  <p>Los cambios de usuarios y permisos aparecerán en este historial.</p>
                </div>
              ) : (
                <div className="audit-log-list" role="list">
                  {auditLogs.map((event) => (
                    <article key={event.id} className="audit-log-card" role="listitem">
                      <div className="audit-log-topline">
                        <span className="audit-action-pill">
                          {AUDIT_ACTION_LABELS[event.action] || event.action}
                        </span>
                        <time dateTime={event.createdAt}>
                          {new Date(event.createdAt).toLocaleString('es-AR')}
                        </time>
                      </div>
                      <div className="audit-log-parties">
                        <strong>{event.actorUsername}</strong>
                        <span aria-hidden="true">→</span>
                        <strong>{event.targetUsername || 'usuario eliminado'}</strong>
                      </div>
                      {formatAuditDetails(event) && (
                        <p className="audit-log-details">{formatAuditDetails(event)}</p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
