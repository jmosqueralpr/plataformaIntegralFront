import { useState } from 'react';
import { FiCheck, FiEdit, FiX, FiTrash2, FiBell } from 'react-icons/fi';
import config from '../../src/config';
import { notify } from '../utils/swal';

const sectionCardStyle = {
  background: 'var(--color-bg-card, #1f2937)',
  border: '1px solid var(--color-border-subtle, #374151)',
  borderRadius: 'var(--radius-2xl, 16px)',
  padding: 'var(--space-5, 1.5rem)',
  boxShadow: 'var(--shadow-md, 0 4px 6px rgba(0, 0, 0, 0.1))',
  marginBottom: 'var(--space-5, 1.5rem)',
};

const PaginaPrueba = () => {
  const [isTestingNotifications, setIsTestingNotifications] = useState(false);

  const handleTestNotifications = async () => {
    setIsTestingNotifications(true);
    try {
      const response = await fetch(`${config.baseURL}/api/notifications/test`, {
        method: 'POST',
        credentials: 'include'
      });
      const data = await response.json().catch(() => ({}));
      const results = data.results;

      if (!results) {
        notify('error', data.message || 'No se pudieron probar las notificaciones.');
        return;
      }

      const formatResult = (name, result) => {
        if (result.success && result.mock) return `${name}: modo simulado (no enviado)`;
        if (result.success) return `${name}: enviado`;
        const detail = result.error || result.reason || 'error desconocido';
        return `${name}: no enviado (${detail})`;
      };
      const summary = [
        formatResult('Email', results.email),
        formatResult('Telegram', results.telegram)
      ].join(' · ');
      const sentCount = Number(results.email.success) + Number(results.telegram.success);
      const icon = sentCount === 2 ? 'success' : sentCount === 1 ? 'warning' : 'error';

      notify(icon, summary);
    } catch (error) {
      console.error('Error probando notificaciones:', error);
      notify('error', 'No se pudo conectar para probar las notificaciones.');
    } finally {
      setIsTestingNotifications(false);
    }
  };

  return (
    <div
      style={{
        padding: 'var(--space-7, 2rem) var(--space-5, 1.5rem)',
        minHeight: '100%',
        background:
          'linear-gradient(180deg, var(--color-bg-primary) 0%, var(--color-bg-secondary) 100%)',
        color: 'var(--color-text-primary)',
      }}
    >
      <header
        style={{
          maxWidth: 'var(--container-max, 1200px)',
          margin: '0 auto var(--space-6, 1.5rem)',
        }}
      >
        <p
          style={{
            margin: '0 0 var(--space-2, 0.5rem)',
            fontSize: 'var(--text-xs, 0.75rem)',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'var(--color-info, #38bdf8)',
          }}
        >
          Pruebas
        </p>
        <h1
          style={{
            margin: 0,
            fontSize: 'clamp(var(--text-2xl, 1.5rem), 3vw, var(--text-3xl, 2rem))',
            fontWeight: 'var(--font-bold, 700)',
            color: 'var(--color-text-primary)',
          }}
        >
          Página de prueba
        </h1>
      </header>

      <main
        style={{
          maxWidth: 'var(--container-max, 1200px)',
          margin: '0 auto',
        }}
      >
        <div style={sectionCardStyle}>
          <p style={{ margin: 0, color: 'var(--color-text-secondary, #d1d5db)' }}>
            Esta es una página de prueba. Solo un usuario super administrador puede verla.
          </p>
        </div>

        <section style={sectionCardStyle}>
          <h2 style={{ margin: '0 0 var(--space-2, 0.5rem)', fontSize: 'var(--text-xl, 1.25rem)' }}>
            Botones normalizados
          </h2>
          <p
            style={{
              margin: '0 0 var(--space-4, 1rem)',
              color: 'var(--color-text-secondary, #d1d5db)',
              fontSize: 'var(--text-sm, 0.875rem)',
            }}
          >
            Clase base <code>btn</code> + variante. Reutilizables en todo el sitio:
            <br />
            <code>btn btn-success</code> (Aceptar), <code>btn btn-primary</code> (Editar),
            <code>btn btn-secondary</code> (Cancelar), <code>btn btn-danger</code> (Eliminar).
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3, 0.75rem)' }}>
            <button type="button" className="btn btn-success">
              <FiCheck /> Aceptar
            </button>
            <button type="button" className="btn btn-primary">
              <FiEdit /> Editar
            </button>
            <button type="button" className="btn btn-secondary">
              <FiX /> Cancelar
            </button>
            <button type="button" className="btn btn-danger">
              <FiTrash2 /> Eliminar
            </button>
          </div>

          <h3
            style={{
              margin: 'var(--space-5, 1.5rem) 0 var(--space-2, 0.5rem)',
              fontSize: 'var(--text-md, 1rem)',
            }}
          >
            Tamaños
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3, 0.75rem)' }}>
            <button type="button" className="btn btn-success btn-sm">
              <FiCheck /> Aceptar (sm)
            </button>
            <button type="button" className="btn btn-primary btn-sm">
              <FiEdit /> Editar (sm)
            </button>
            <button type="button" className="btn btn-secondary btn-sm">
              <FiX /> Cancelar (sm)
            </button>
            <button type="button" className="btn btn-danger btn-sm">
              <FiTrash2 /> Eliminar (sm)
            </button>
          </div>

          <h3
            style={{
              margin: 'var(--space-5, 1.5rem) 0 var(--space-2, 0.5rem)',
              fontSize: 'var(--text-md, 1rem)',
            }}
          >
            Estados
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3, 0.75rem)' }}>
            <button type="button" className="btn btn-success" disabled>
              <FiCheck /> Aceptar (disabled)
            </button>
            <button type="button" className="btn btn-primary btn-loading">
              Editar
            </button>
            <button type="button" className="btn btn-secondary" disabled>
              <FiX /> Cancelar (disabled)
            </button>
            <button type="button" className="btn btn-danger" disabled>
              <FiTrash2 /> Eliminar (disabled)
            </button>
          </div>

          <h3
            style={{
              margin: 'var(--space-5, 1.5rem) 0 var(--space-2, 0.5rem)',
              fontSize: 'var(--text-md, 1rem)',
            }}
          >
            Elevados (estilo Telegram)
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3, 0.75rem)' }}>
            <button type="button" className="btn btn-elevated btn-elevated-success">
              <FiCheck /> Aceptar
            </button>
            <button type="button" className="btn btn-elevated btn-elevated-primary">
              <FiEdit /> Editar
            </button>
            <button type="button" className="btn btn-elevated btn-elevated-secondary">
              <FiX /> Cancelar
            </button>
            <button type="button" className="btn btn-elevated btn-elevated-danger">
              <FiTrash2 /> Eliminar
            </button>
          </div>
        </section>

        <section style={sectionCardStyle}>
          <h2 style={{ margin: '0 0 var(--space-2, 0.5rem)', fontSize: 'var(--text-xl, 1.25rem)' }}>
            Probar notificaciones
          </h2>
          <p
            style={{
              margin: '0 0 var(--space-4, 1rem)',
              color: 'var(--color-text-secondary, #d1d5db)',
              fontSize: 'var(--text-sm, 0.875rem)',
            }}
          >
            Envía un mensaje de prueba al email y al Telegram vinculados a tu cuenta.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleTestNotifications}
            disabled={isTestingNotifications}
          >
            <FiBell />
            {isTestingNotifications ? 'Enviando prueba...' : 'Probar email y Telegram'}
          </button>
        </section>
      </main>
    </div>
  );
};

export default PaginaPrueba;