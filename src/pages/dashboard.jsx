import { useContext, useEffect, useMemo, useState } from 'react';
import '../styles/dashboard.css';
import { DashboardCard } from '../components/dashboardCard';
import AuthContext from '../context/authContext';
import { useNavigate } from 'react-router-dom';
import {
  FiSend,
  FiSliders,
  FiZap,
  FiRadio,
  FiLink,
  FiCheckSquare,
  FiClock,
  FiTool,
} from 'react-icons/fi';
import config from '../../src/config';

const dashboardTips = [
  'Tip: revisá primero el historial de eventos antes de hacer cambios importantes.',
  'Tip: configurá tus alertas para no perder tareas ni vencimientos clave.',
  'Tip: desde configuración podés activar o desactivar tus ayudas del panel.',
  'Tip: usá el dashboard para entrar rápidamente a los módulos que más usás.',
  'Tip: desde Dashboard Base AIS podés exportar la información general de las bases y los materiales de cada campaña a Excel.',
  'Tip: en Vencimientos podés exportar todos los registros, solo los vencidos o un rango de fechas.',
  'Tip: en el Centro de soluciones técnicas buscá por título, contenido, documento o notas, y filtrá por categoría.',
  'Tip: compartí tareas asignándolas a otros usuarios; también podés activar la notificación a los asignados.',
];

const Dashboard = () => {
  const { authUser, expirationSummary, setExpirationSummary, dismissedExpirationNotice, setDismissedExpirationNotice } = useContext(AuthContext);
  const navigate = useNavigate();
  const [tipsEnabled, setTipsEnabled] = useState(false);
  const [showFloating, setShowFloating] = useState(false);
  const [urgentExpiration, setUrgentExpiration] = useState(null);
  const [isVencido, setIsVencido] = useState(false);
  const [currentRole, setCurrentRole] = useState(null);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);

  const expirationSlides = useMemo(() => [
    ...(expirationSummary?.vencidos || []).map((expiration, index) => ({
      id: `expired-${expiration._id || index}`,
      type: 'expiration',
      expiration,
      expired: true,
    })),
    ...(expirationSummary?.proximos || []).map((expiration, index) => ({
      id: `upcoming-${expiration._id || index}`,
      type: 'expiration',
      expiration,
      expired: false,
    })),
  ], [expirationSummary]);

  const bannerSlides = useMemo(() => {
    const tipSlides = tipsEnabled
      ? dashboardTips.map((text, index) => ({ id: `tip-${index}`, type: 'tip', text }))
      : [];
    const slides = [];
    const count = Math.max(tipSlides.length, expirationSlides.length);

    for (let index = 0; index < count; index += 1) {
      if (tipSlides[index]) slides.push(tipSlides[index]);
      if (expirationSlides[index]) slides.push(expirationSlides[index]);
    }

    return slides;
  }, [expirationSlides, tipsEnabled]);
  const bannerSlideCount = bannerSlides.length;

  useEffect(() => {
    const loadRole = async () => {
      try {
        const res = await fetch(`${config.baseURL}/api/profile`, {
          method: 'GET',
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json();
          setCurrentRole(data.role || null);
        }
      } catch (error) {
        console.error('Error al cargar el rol del usuario:', error);
      }
    };

    loadRole();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });

    const readPreferences = () => {
      try {
        const savedPreferences = JSON.parse(localStorage.getItem('dyb-user-preferences') || '{}');
        setTipsEnabled(Boolean(savedPreferences.dashboardTips));
      } catch {
        setTipsEnabled(false);
      }
    };

    readPreferences();
    window.addEventListener('storage', readPreferences);

    return () => {
      window.removeEventListener('storage', readPreferences);
    };
  }, []);

  useEffect(() => {
    const loadExpirations = async () => {
      let summary = expirationSummary;

      if (!summary) {
        try {
          const res = await fetch(`${config.baseURL}/api/expirations/resumen`, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
          });
          if (res.ok) {
            const data = await res.json();
            summary = {
              vencidos: data.vencidos || [],
              proximos: data.proximos || [],
              proximoMasUrgente:
                (data.vencidos?.length ? data.vencidos[0] : data.proximos?.[0]) || null,
            };
            setExpirationSummary(summary);
          }
        } catch (error) {
          console.error('Error al cargar vencimientos:', error);
        }
      }

      const vencidos = summary?.vencidos || [];
      const proximos = summary?.proximos || [];
      const vencido = vencidos.length > 0;
      const urgent = vencido ? vencidos[0] : proximos.length > 0 ? proximos[0] : null;

      setIsVencido(vencido);
      setUrgentExpiration(urgent);
      // Solo mostrar el flotante si el usuario no lo ha descartado previamente
      setShowFloating(Boolean(urgent) && !dismissedExpirationNotice);
    };

    loadExpirations();
  }, [expirationSummary, setExpirationSummary, dismissedExpirationNotice]);

  useEffect(() => {
    setActiveBannerIndex(0);
    if (bannerSlideCount <= 1) return undefined;

    const interval = window.setInterval(() => {
      setActiveBannerIndex((index) => (index + 1) % bannerSlideCount);
    }, 25000);

    return () => window.clearInterval(interval);
  }, [bannerSlideCount]);

  // Cierre automático del aviso flotante tras 7 segundos (y se guarda el descarte)
  useEffect(() => {
    if (!showFloating) return;
    const timer = setTimeout(() => {
      setShowFloating(false);
      localStorage.setItem('dyb-dismissed-expiration-notice', 'true');
      setDismissedExpirationNotice(true);
    }, 7000);
    return () => clearTimeout(timer);
  }, [showFloating, setDismissedExpirationNotice, dismissedExpirationNotice]);

  const goToExpirations = () => {
    navigate('/expirationTracker');
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const activeBanner = bannerSlides[activeBannerIndex] || bannerSlides[0] || null;

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div className="dashboard-header-title">
          <p className="dashboard-kicker">Workspace</p>
          <h1 className="dashboard-title">Dashboard</h1>
        </div>

        <div className="header-right">
          <span>Bienvenido, {authUser}</span>
        </div>
      </header>

      {activeBanner && (
        <div
          key={activeBanner.id}
          className={`dashboard-tip-banner ${activeBanner.type === 'expiration' ? 'dashboard-tip-banner--expiration' : ''}`}
          role="status"
          aria-live="polite"
          onClick={activeBanner.type === 'expiration' ? goToExpirations : undefined}
          style={activeBanner.type === 'expiration' ? { cursor: 'pointer' } : undefined}
        >
          <span className="dashboard-tip-icon">
            {activeBanner.type === 'expiration' ? (activeBanner.expired ? '⚠️' : '📆') : '✦'}
          </span>
          <span>
            {activeBanner.type === 'expiration'
              ? `${activeBanner.expired ? 'Vencido' : 'Próximo vencimiento'}: ${activeBanner.expiration.title} (${formatDate(activeBanner.expiration.expirationDate)})`
              : activeBanner.text}
          </span>
          {activeBanner.type === 'expiration' && (
            <span className="dashboard-tip-action" onClick={(event) => {
              event.stopPropagation();
              goToExpirations();
            }}>
              Ir a vencimientos →
            </span>
          )}
        </div>
      )}

      <main className="dashboard-grid">
        <DashboardCard
          icon={FiSend}
          title="Asistente de Telegram"
          link="AsistenteTelegram"
          text="Acceso al asistente de Telegram."
        />
        <DashboardCard
          icon={FiSliders}
          title="Configuración de usuario"
          link="Configuration"
          text="Configurar los parámetros generales del usuario."
        />
        <DashboardCard
          icon={FiZap}
          title="Centro de soluciones"
          link="searchSolutions"
          text="Herramienta para ver y crear soluciones rápidas a tus problemas diarios."
        />
        <DashboardCard
          icon={FiRadio}
          title="Herramientas AIS"
          link="HerramientasAIS"
          text="Herramientas varias para sistemas AIS."
        />
        <DashboardCard
          icon={FiLink}
          title="Enlaces y Accesos"
          link="DashEnlaces"
          text="Enlaces y accesos a los diferentes sistemas de DYB."
        />
        <DashboardCard
          icon={FiCheckSquare}
          title="Task Manager"
          link="TaskManager"
          text="Herramienta para administrar tus tareas diarias."
        />
        <DashboardCard
          icon={FiClock}
          title="Registro de Vencimientos"
          link="ExpirationTracker"
          text="Gestionar vencimientos y avisos por Telegram."
        />
        {String(currentRole || '').toLowerCase().replace(/[_\s]+/g, '') === 'superadmin' && (
          <DashboardCard
            icon={FiTool}
            title="Página de prueba"
            link="paginaPrueba"
            text="Página exclusiva para super administradores."
          />
        )}
      </main>

      {/* Aviso flotante inferior derecho (una vez por sesión) */}
      {showFloating && urgentExpiration && (
        <div
          className="expiration-notice"
          onClick={goToExpirations}
          role="alert"
          aria-label="Vencimiento próximo"
          style={{ cursor: 'pointer' }}
        >
          <div className="expiration-notice-content">
            <span className="expiration-notice-icon">{isVencido ? '⚠️' : '📆'}</span>
            <div className="expiration-notice-text">
              <strong>{isVencido ? 'Vencimiento pendiente' : 'Próximo vencimiento'}</strong>
              <span>{urgentExpiration.title}</span>
              <span>{formatDate(urgentExpiration.expirationDate)}</span>
            </div>
          </div>
          <button
            className="expiration-notice-close"
            onClick={(e) => {
              e.stopPropagation();
              localStorage.setItem('dyb-dismissed-expiration-notice', 'true');
              setDismissedExpirationNotice(true);
              setShowFloating(false);
            }}
            aria-label="Cerrar aviso"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

