import React, { useEffect, useState, useContext } from 'react';
import { useParams } from 'react-router-dom';
import '../styles/baseAIS.css';
import BaseInfoCard from '../components/baseAIS/baseInfoCard';
import CampaignSummary from '../components/baseAIS/campaignSummary';
import PhotoGallery from '../components/baseAIS/photoGallery';
import AuthContext from '../context/authContext';
import config from '../config';
import { notify, confirmAction } from '../utils/swal';
import { formatCampaignYearLabel, getCurrentCampaignStartYear } from '../utils/campaignPeriod';

const formatEventDate = (value) => {
  if (!value) return 'Sin fecha';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';

  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

const BaseAIS = () => {
  const [base, setBase] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [events, setEvents] = useState([]);
  const [newYear, setNewYear] = useState(String(getCurrentCampaignStartYear()));
  const [pageError, setPageError] = useState(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [eventForm, setEventForm] = useState({
    base_id: '',
    fecha_evento: '',
    fecha_resolucion: '',
    titulo_evento: '',
    descripcion_evento: '',
    resolucion_evento: '',
  });

  const { baseId } = useParams();
  const { authUser } = useContext(AuthContext);

  useEffect(() => {
    document.body.classList.toggle('modal-open', eventModalOpen);

    return () => {
      document.body.classList.remove('modal-open');
    };
  }, [eventModalOpen]);

  const currentCampaignStartYear = getCurrentCampaignStartYear();

  const toInputDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toISOString().slice(0, 10);
  };

  const resetEventForm = () => {
    setEventForm({
      base_id: baseId || '',
      fecha_evento: '',
      fecha_resolucion: '',
      titulo_evento: '',
      descripcion_evento: '',
      resolucion_evento: '',
    });
    setEditingEventId(null);
  };

  const openCreateEventModal = () => {
    resetEventForm();
    setEventModalOpen(true);
  };

  const openEditEventModal = (event) => {
    setEditingEventId(event._id);
    setEventForm({
      base_id: event.base_id || baseId,
      fecha_evento: toInputDate(event.fecha_evento),
      fecha_resolucion: toInputDate(event.fecha_resolucion),
      titulo_evento: event.titulo_evento || '',
      descripcion_evento: event.descripcion_evento || '',
      resolucion_evento: event.resolucion_evento || '',
    });
    setEventModalOpen(true);
  };

  const handleEventFormChange = (field, value) => {
    setEventForm((prev) => ({ ...prev, [field]: value }));
  };

  const getErrorDetails = async (response, fallbackMessage) => {
    const errorText = await response.text();
    let message = fallbackMessage;

    if (response.status === 403) {
      message = 'No tenés permisos para realizar esta acción';
    } else if (response.status === 401) {
      message = 'Tu sesión venció. Iniciá sesión nuevamente';
    } else if (errorText) {
      try {
        const parsed = JSON.parse(errorText);
        if (parsed?.message) message = parsed.message;
        else message = errorText;
      } catch {
        message = errorText;
      }
    }

    return {
      status: response.status,
      message,
    };
  };

  const createOrUpdateEvent = async () => {
    if (!baseId) {
      notify('error', 'No se pudo identificar la base');
      return;
    }

    if (!eventForm.titulo_evento.trim()) {
      notify('warning', 'El título del evento es obligatorio');
      return;
    }

    if (!eventForm.fecha_evento) {
      notify('warning', 'La fecha del evento es obligatoria');
      return;
    }

    const payload = {
      ...eventForm,
      base_id: baseId,
      titulo_evento: eventForm.titulo_evento.trim(),
      descripcion_evento: eventForm.descripcion_evento?.trim() || '',
      resolucion_evento: eventForm.resolucion_evento?.trim() || '',
      fecha_evento: new Date(`${eventForm.fecha_evento}T00:00:00`).toISOString(),
      fecha_resolucion: eventForm.fecha_resolucion
        ? new Date(`${eventForm.fecha_resolucion}T00:00:00`).toISOString()
        : undefined,
    };

    try {
      const url = editingEventId
        ? `${config.baseURL}/api/evento/${editingEventId}`
        : `${config.baseURL}/api/evento`;

      const method = editingEventId ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await getErrorDetails(response, 'No se pudo guardar el evento');
        setPageError(error);
        throw new Error(error.message);
      }

      const message = editingEventId
        ? 'Evento actualizado correctamente'
        : 'Evento creado correctamente';

      notify('success', message);
      setEventModalOpen(false);
      resetEventForm();
      fetchEvents();
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudo guardar el evento');
    }
  };

  const deleteEvent = async (eventId) => {
    const confirmed = await confirmAction('¿Seguro que querés eliminar este evento?');
    if (!confirmed) return;

    try {
      const response = await fetch(`${config.baseURL}/api/evento/${eventId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const error = await getErrorDetails(response, 'No se pudo eliminar el evento');
        setPageError(error);
        throw new Error(error.message);
      }

      setEvents((prev) => prev.filter((event) => event._id !== eventId));
      notify('success', 'Evento eliminado');
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudo eliminar el evento');
    }
  };

  const fetchEvents = async () => {
    if (!baseId) return;

    try {
      const response = await fetch(`${config.baseURL}/api/eventos/${baseId}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const error = await getErrorDetails(response, 'No se pudo cargar el historial de eventos');
        setPageError(error);
        throw new Error(error.message);
      }

      const data = await response.json();
      const sorted = [...data].sort(
        (a, b) => new Date(b.fecha_evento) - new Date(a.fecha_evento)
      );
      setEvents(sorted);
    } catch (error) {
      console.error(error);
      notify('error', 'No se pudo cargar el historial de eventos');
    }
  };

   /* CARGAR DATOS INICIALES DE BASE Y CAMPAÑAS */
  useEffect(() => {
    if (!baseId) return;

    /* Cargar la base */
    const fetchBase = async () => {
      try {
        const response = await fetch(`${config.baseURL}/api/base/${baseId}`, {
          method: 'GET',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          const error = await getErrorDetails(response, 'No se pudo cargar la base AIS');
          setPageError(error);
          throw new Error(error.message);
        }

        const data = await response.json();
        setBase(data);
      } catch (error) {
        console.error(error);
        notify('error', 'No se pudo cargar la base AIS');
      }
    };

    fetchBase();

    const fetchCampaigns = async () => {
      try {
        const response = await fetch(`${config.baseURL}/api/base-anual/${baseId}`, {
          method: 'GET',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          const error = await getErrorDetails(response, 'No se pudo cargar la base AIS');
          setPageError(error);
          throw new Error(error.message);
        }

        const data = await response.json();
        setCampaigns(data);

        // Auto-crear la campaña vigente si no hay ninguna
        if (data.length === 0) {
          try {
            const createResponse = await fetch(`${config.baseURL}/api/base-anual`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ base_id: baseId, anio: currentCampaignStartYear })
            });
            if (createResponse.ok) {
              const created = await createResponse.json();
              setCampaigns([created]);
            }
          } catch (e) {
            console.warn('No se pudo auto-crear campaña:', e);
          }
        }
      } catch (error) {
        console.error(error);
        notify('error', 'No se pudo cargar la base AIS');
      }
    };

    fetchCampaigns();
    fetchEvents();

  }, [baseId, currentCampaignStartYear]);

  /* Actualizar bases */

  const confirmSaveBase = async (updatedBase) => {
  try {
    const response = await fetch(
      `${config.baseURL}/api/base/${updatedBase._id}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedBase)
      }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `Error ${response.status}`);
    }

    const savedBase = await response.json();
    setBase(savedBase);

    notify('success', 'Base actualizada correctamente');
  } catch (error) {
    console.error(error);
    notify('error', error.message || 'No se pudieron guardar los cambios');
  }
};


  const handleSaveBase = async (updatedBase) => {
    const confirmed = await confirmAction('¿Querés guardar los cambios de la base?', {
      confirmButtonText: 'Guardar',
      confirmButtonColor: '#16a34a',
    });

    if (confirmed) {
      confirmSaveBase(updatedBase);
    }
  };


  /* Actualizar campaña */

    const handleSaveCampaign = async (updatedCampaign) => {
      try {
        const response = await fetch(
          `${config.baseURL}/api/base-anual/${updatedCampaign._id}`,
          {
            method: 'PATCH', // o PUT, ambos funcionan según tu router
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(updatedCampaign)
          }
        );

        if (!response.ok) {
          throw new Error(`Error ${response.status}`);
        }

        const savedCampaign = await response.json();

        // actualizar el estado local
        setCampaigns(prev =>
          prev.map(c =>
            c._id === savedCampaign._id ? savedCampaign : c
          )
        );

        notify('success', `Campaña ${formatCampaignYearLabel(savedCampaign.anio)} actualizada`);
      } catch (error) {
        console.error(error);
        notify('error', 'No se pudo guardar la campaña');
      }
    };

    const handleRemitosChange = (updatedCampaign) => {
      setCampaigns((previous) => previous.map((item) => (
        item._id === updatedCampaign._id ? updatedCampaign : item
      )));
    };

      /* Agregar campaña */

    const confirmAddCampaign = async () => {
      try {
        const response = await fetch(
          `${config.baseURL}/api/base-anual`,
          {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              base_id: baseId,
              anio: Number(newYear)
            })
          }
        );

        if (!response.ok) {
          throw new Error();
        }

        const createdCampaign = await response.json();

        setCampaigns(prev => [...prev, createdCampaign]);
        setNewYear('');

        notify('success', 'Campaña creada');
      } catch (error) {
        console.error(error);
        notify('error', 'No se pudo crear la campaña');
      }
    };

    /* Eliminar campaña */
    const confirmDeleteCampaign = async (campaignId) => {
      try {
        const response = await fetch(
          `${config.baseURL}/api/base-anual/${campaignId}`,
          {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
          }
        );

        if (!response.ok) {
          throw new Error();
        }

        setCampaigns(prev => prev.filter(c => c._id !== campaignId));
        notify('success', 'Campaña eliminada');
      } catch (error) {
        console.error(error);
        notify('error', 'No se pudo eliminar la campaña');
      }
    };

    const handleAddCampaign = async () => {
      const year = Number(newYear);
      const maxYear = currentCampaignStartYear + 1;

      if (!newYear) {
        notify('warning', 'Ingresá un año');
        return;
      }

      if (!Number.isInteger(year)) {
        notify('error', 'El año debe ser un número entero');
        return;
      }

      if (year < 2010 || year > maxYear) {
        notify('error', 
          `El año debe estar entre 2010 y ${maxYear}`
        );
        return;
      }

      // 🚫 evitar duplicados en frontend (opcional pero recomendable)
      const exists = campaigns.some(c => c.anio === year);
      if (exists) {
        notify('warning', `La campaña ${formatCampaignYearLabel(year)} ya existe`);
        return;
      }

      const confirmed = await confirmAction('', {
        html: `
          <p style="margin-bottom: 8px;">¿Querés crear la campaña <b>${formatCampaignYearLabel(year)}</b>?</p>
          <p style="font-size: 12px; opacity: 0.8;">⚠️ Solo un administrador podrá eliminarla.</p>`,
        confirmButtonText: 'Crear',
        confirmButtonColor: '#16a34a',
      });

      if (confirmed) {
        confirmAddCampaign();
      }
    };


  return (
    <div className="base-container">
      {pageError && (
        <div className="page-error-banner" role="alert">
          <strong>Error {pageError.status ? `(${pageError.status})` : ''}:</strong>
          <span>{pageError.message}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="base-header">
        <h2 className="search-title">
          BASE AIS – {base ? base.nombre_base : 'Cargando...'}
        </h2>

        <div className="header-buttons">
          <button type="button" className="btn btn-success" onClick={openCreateEventModal}>
            Nuevo Evento
          </button>
        </div>
      </div>

      {/* INFO BASE */}
      {base && (
        <BaseInfoCard
          base={base}
          setBase={setBase}
          onSave={handleSaveBase}
        />
      )}

      {/* RESUMEN ÚLTIMA CAMPAÑA */}
      <CampaignSummary
        key={baseId}
        campaigns={campaigns}
        onSave={handleSaveCampaign}
        onAdd={handleAddCampaign}
        onDelete={confirmDeleteCampaign}
        onRemitosChange={handleRemitosChange}
        newYear={newYear}
        setNewYear={setNewYear}
      />


      {base && <PhotoGallery baseId={baseId} />}

      {/* HISTORIAL DE EVENTOS */}
      <div className="events-panel">
        <div className="base-info-header events-header">
          <h3>Historial de eventos</h3>
          <button type="button" className="btn btn-success" onClick={openCreateEventModal}>
            Nuevo evento
          </button>
        </div>

        {events.length === 0 ? (
          <div className="events-empty">
            <p>No hay eventos registrados para esta base todavía.</p>
          </div>
        ) : (
          <div className="events-list">
            {events.map((event) => (
              <article key={event._id} className="event-item">
                <div className="event-topline">
                  <span className="event-date">
                    {formatEventDate(event.fecha_evento)}
                  </span>
                  <span
                    className={`badge badge-lg event-status ${
                      event.fecha_resolucion ? 'badge-success' : 'badge-warning'
                    }`}
                  >
                    {event.fecha_resolucion ? 'Resuelto' : 'En seguimiento'}
                  </span>
                </div>

                <h4>{event.titulo_evento || 'Evento sin título'}</h4>

                {event.descripcion_evento && (
                  <p className="event-description">{event.descripcion_evento}</p>
                )}

                {event.resolucion_evento && (
                  <div className="event-resolution">
                    <strong>Resolución:</strong>
                    <p>{event.resolucion_evento}</p>
                  </div>
                )}

                {event.fecha_resolucion && (
                  <div className="event-resolution-date">
                    <strong>Fecha de resolución:</strong>{' '}
                    {formatEventDate(event.fecha_resolucion)}
                  </div>
                )}

                <div className="event-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => openEditEventModal(event)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => deleteEvent(event._id)}
                  >
                    Borrar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {eventModalOpen && (
        <div
          className="modalOverlay"
          onMouseDown={(e) => {
            if (e.target.classList.contains('modalOverlay')) {
              setEventModalOpen(false);
              resetEventForm();
            }
          }}
        >
          <div className="modalContent event-modal">
            <button
              type="button"
              className="btn btn-secondary btn-icon event-modal-close"
              onClick={() => {
                setEventModalOpen(false);
                resetEventForm();
              }}
            >
              ×
            </button>

            <h2 className="modal-title">
              {editingEventId ? 'Editar evento' : 'Nuevo evento'}
            </h2>

            <div className="event-form-grid">
              <label className="event-form-field">
                <span>Inicio</span>
                <input
                  className="modal-text-box"
                  type="date"
                  value={eventForm.fecha_evento}
                  onChange={(e) => handleEventFormChange('fecha_evento', e.target.value)}
                />
              </label>

              <label className="event-form-field">
                <span>Fin</span>
                <input
                  className="modal-text-box"
                  type="date"
                  value={eventForm.fecha_resolucion}
                  onChange={(e) => handleEventFormChange('fecha_resolucion', e.target.value)}
                />
              </label>

              <label className="event-form-field full-width">
                <span>Título</span>
                <input
                  className="modal-text-box"
                  type="text"
                  value={eventForm.titulo_evento}
                  onChange={(e) => handleEventFormChange('titulo_evento', e.target.value)}
                />
              </label>

              <label className="event-form-field full-width">
                <span>Descripción del evento</span>
                <textarea
                  className="modal-text-box"
                  rows={4}
                  value={eventForm.descripcion_evento}
                  onChange={(e) => handleEventFormChange('descripcion_evento', e.target.value)}
                />
              </label>

              <label className="event-form-field full-width">
                <span>Resolución / seguimiento</span>
                <textarea
                  className="modal-text-box"
                  rows={4}
                  value={eventForm.resolucion_evento}
                  onChange={(e) => handleEventFormChange('resolucion_evento', e.target.value)}
                />
              </label>
            </div>

            <button type="button" className="btn btn-success event-submit-btn" onClick={createOrUpdateEvent}>
              {editingEventId ? 'Guardar cambios' : 'Crear evento'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BaseAIS;


/* 

Estructura de la pagina:

src/
 ├─ pages/
 │   └─ BaseAIS.jsx
 ├─ components/
 │   ├─ BaseInfoCard.jsx
 │   ├─ CampaignSummary.jsx
 │   ├─ CampaignYearsBar.jsx
 │   ├─ EventsBoard.jsx
 │   └─ modals/
 │       ├─ CampaignModal.jsx
 │       └─ EventModal.jsx
 └─ styles/
     └─ baseAIS.css

*/