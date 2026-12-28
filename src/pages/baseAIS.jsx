import { useCallback, useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../styles/baseAIS.css';
import BaseInfoCard from '../components/baseAIS/baseInfoCard';
import CampaignSummary from '../components/baseAIS/campaignSummary';
import PhotoGallery from '../components/baseAIS/photoGallery';
import config from '../config';
import { notify, confirmAction } from '../utils/swal';
import { formatCampaignYearLabel, getCurrentCampaignStartYear } from '../utils/campaignPeriod';

const BASE_EDITABLE_FIELDS = [
  'nombre_base',
  'tipo_base',
  'descripcion_base',
  'nombre_comunicante',
  'tel_comunicante',
  'descripcion_ais_rx',
  'descripcion_ais_tx'
];

const normalizeCampaignItems = (value) => {
  const items = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[\n;]+/).map((nombre) => ({ nombre, cantidad: 1 }))
      : [];

  return items.map((item) => ({
    nombre: String(item.nombre || '').trim(),
    cantidad: Number(item.cantidad) || 1,
    preparado: Boolean(item.preparado)
  }));
};

const campaignDateKey = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString().slice(0, 10);
};

const getCampaignComparable = (campaign) => JSON.stringify({
  necesidades_campania: campaign.necesidades_campania ?? campaign.tareas_a_realizar ?? '',
  a_enviar: normalizeCampaignItems(campaign.a_enviar),
  elementos_entregados: normalizeCampaignItems(campaign.elementos_entregados),
  estado_campania: campaign.estado_campania || (campaign.enviado ? 'enviada' : 'planificada'),
  tareas_ejecutadas: campaign.tareas_ejecutadas ?? '',
  tareas_pendientes: campaign.tareas_pendientes ?? campaign.tareas_proxima_campania ?? '',
  fecha_envio: campaignDateKey(campaign.fecha_envio),
  referencia_envio: campaign.referencia_envio || '',
  fecha_recepcion: campaignDateKey(campaign.fecha_recepcion)
});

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
  const [baseHasUnsavedChanges, setBaseHasUnsavedChanges] = useState(false);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignDrafts, setCampaignDrafts] = useState({});
  const [dirtyCampaignIds, setDirtyCampaignIds] = useState([]);
  const [savingChanges, setSavingChanges] = useState(false);
  const [events, setEvents] = useState([]);
  const [newYear, setNewYear] = useState(String(getCurrentCampaignStartYear()));
  const [pageError, setPageError] = useState(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [eventHasUnsavedChanges, setEventHasUnsavedChanges] = useState(false);
  const [eventForm, setEventForm] = useState({
    base_id: '',
    fecha_evento: '',
    fecha_resolucion: '',
    titulo_evento: '',
    descripcion_evento: '',
    resolucion_evento: '',
  });

  const { baseId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const baseSnapshotRef = useRef(null);
  const eventSnapshotRef = useRef(null);
  const hasUnsavedChangesRef = useRef(false);
  const leavePromptOpenRef = useRef(false);
  const allowNavigationRef = useRef(false);
  const saveAllChangesRef = useRef(null);
  const currentRouteRef = useRef('');
  currentRouteRef.current = `${location.pathname}${location.search}${location.hash}`;
  hasUnsavedChangesRef.current = baseHasUnsavedChanges
    || dirtyCampaignIds.length > 0
    || eventHasUnsavedChanges;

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
    const emptyForm = {
      base_id: baseId || '',
      fecha_evento: '',
      fecha_resolucion: '',
      titulo_evento: '',
      descripcion_evento: '',
      resolucion_evento: '',
    };
    eventSnapshotRef.current = emptyForm;
    setEventForm(emptyForm);
    setEventHasUnsavedChanges(false);
    setEditingEventId(null);
  };

  const openCreateEventModal = () => {
    resetEventForm();
    setEventModalOpen(true);
  };

  const openEditEventModal = (event) => {
    setEditingEventId(event._id);
    const form = {
      base_id: event.base_id || baseId,
      fecha_evento: toInputDate(event.fecha_evento),
      fecha_resolucion: toInputDate(event.fecha_resolucion),
      titulo_evento: event.titulo_evento || '',
      descripcion_evento: event.descripcion_evento || '',
      resolucion_evento: event.resolucion_evento || '',
    };
    eventSnapshotRef.current = form;
    setEventForm(form);
    setEventHasUnsavedChanges(false);
    setEventModalOpen(true);
  };

  const handleEventFormChange = (field, value) => {
    const updatedForm = { ...eventForm, [field]: value };
    setEventForm(updatedForm);
    setEventHasUnsavedChanges(
      JSON.stringify(updatedForm) !== JSON.stringify(eventSnapshotRef.current)
    );
  };

  const closeEventModal = async () => {
    if (eventHasUnsavedChanges) {
      const confirmed = await confirmAction('¿Descartar los cambios del evento?');
      if (!confirmed) return;
    }

    setEventModalOpen(false);
    resetEventForm();
  };

  const getErrorDetails = useCallback(async (response, fallbackMessage) => {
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
  }, []);

  const createOrUpdateEvent = async () => {
    if (!baseId) {
      notify('error', 'No se pudo identificar la base');
      return false;
    }

    if (!eventForm.titulo_evento.trim()) {
      notify('warning', 'El título del evento es obligatorio');
      return false;
    }

    if (!eventForm.fecha_evento) {
      notify('warning', 'La fecha del evento es obligatoria');
      return false;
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
      await fetchEvents();
      return true;
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudo guardar el evento');
      return false;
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

  const fetchEvents = useCallback(async () => {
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
  }, [baseId, getErrorDetails]);

   /* CARGAR DATOS INICIALES DE BASE Y CAMPAÑAS */
  useEffect(() => {
    if (!baseId) return;

    setBaseHasUnsavedChanges(false);
    setCampaignDrafts({});
    setDirtyCampaignIds([]);
    baseSnapshotRef.current = null;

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
        baseSnapshotRef.current = data;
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

  }, [baseId, currentCampaignStartYear, fetchEvents, getErrorDetails]);

  /* Actualizar bases */

  const saveBaseChanges = async (updatedBase) => {
    try {
      const response = await fetch(`${config.baseURL}/api/base/${updatedBase._id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedBase)
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || `Error ${response.status}`);
      }

      const savedBase = await response.json();
      baseSnapshotRef.current = savedBase;
      setBase(savedBase);
      setBaseHasUnsavedChanges(false);
      notify('success', 'Base actualizada correctamente');
      return savedBase;
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudieron guardar los cambios');
      return null;
    }
  };

  const handleBaseDraftChange = (updatedBase) => {
    const savedBase = baseSnapshotRef.current;
    const isDirty = Boolean(savedBase && BASE_EDITABLE_FIELDS.some(
      (field) => String(updatedBase[field] ?? '') !== String(savedBase[field] ?? '')
    ));
    setBaseHasUnsavedChanges(isDirty);
  };

  const handleSaveBase = async (updatedBase) => {
    const confirmed = await confirmAction('¿Querés guardar los cambios de la base?', {
      confirmButtonText: 'Guardar',
      confirmButtonColor: '#16a34a',
    });

    if (confirmed) return saveBaseChanges(updatedBase);
    return null;
  };

  const handleSaveCampaign = async (updatedCampaign) => {
    try {
      const response = await fetch(
        `${config.baseURL}/api/base-anual/${updatedCampaign._id}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedCampaign)
        }
      );

      if (!response.ok) {
        const error = await getErrorDetails(response, 'No se pudo guardar la campaña');
        throw new Error(error.message);
      }

      const savedCampaign = await response.json();
      setCampaigns((previous) => previous.map((item) => (
        item._id === savedCampaign._id ? savedCampaign : item
      )));
      setCampaignDrafts((previous) => {
        const next = { ...previous };
        delete next[savedCampaign._id];
        return next;
      });
      setDirtyCampaignIds((previous) => previous.filter((id) => id !== savedCampaign._id));
      notify('success', `Campaña ${formatCampaignYearLabel(savedCampaign.anio)} actualizada`);
      return savedCampaign;
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudo guardar la campaña');
      return null;
    }
  };

  const handleCampaignDraftChange = (draft) => {
    setCampaignDrafts((previous) => ({ ...previous, [draft._id]: draft }));

    const savedCampaign = campaigns.find((campaign) => campaign._id === draft._id);
    const isDirty = savedCampaign
      ? getCampaignComparable(draft) !== getCampaignComparable(savedCampaign)
      : false;
    setDirtyCampaignIds((previous) => {
      if (isDirty && !previous.includes(draft._id)) return [...previous, draft._id];
      if (!isDirty) return previous.filter((id) => id !== draft._id);
      return previous;
    });
  };

  const handleRemitosChange = (updatedCampaign) => {
    setCampaigns((previous) => previous.map((item) => (
      item._id === updatedCampaign._id ? updatedCampaign : item
    )));
  };

  const saveAllChanges = async () => {
    if (savingChanges) return false;
    setSavingChanges(true);

    try {
      if (baseHasUnsavedChanges && base) {
        const savedBase = await saveBaseChanges(base);
        if (!savedBase) return false;
      }

      for (const campaignId of dirtyCampaignIds) {
        const draft = campaignDrafts[campaignId];
        if (!draft) continue;
        const savedCampaign = await handleSaveCampaign(draft);
        if (!savedCampaign) return false;
      }

      if (eventHasUnsavedChanges) {
        const savedEvent = await createOrUpdateEvent();
        if (!savedEvent) return false;
      }

      return true;
    } finally {
      setSavingChanges(false);
    }
  };

  saveAllChangesRef.current = saveAllChanges;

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

  useEffect(() => {
    const requestLeave = async (replayNavigation) => {
      if (leavePromptOpenRef.current) return;
      leavePromptOpenRef.current = true;

      try {
        const result = await Swal.fire({
          icon: 'warning',
          title: 'Hay cambios sin guardar',
          text: '¿Qué querés hacer antes de salir de esta página?',
          showDenyButton: true,
          showCancelButton: true,
          confirmButtonText: 'Salir y guardar',
          denyButtonText: 'Salir sin guardar',
          cancelButtonText: 'Cancelar',
          confirmButtonColor: '#16a34a',
          denyButtonColor: '#dc2626',
          cancelButtonColor: '#6b7280',
          allowOutsideClick: false
        });

        if (result.isConfirmed) {
          const saved = await saveAllChangesRef.current?.();
          if (!saved) return;
        } else if (!result.isDenied) {
          return;
        }

        allowNavigationRef.current = true;
        replayNavigation();
        window.setTimeout(() => {
          allowNavigationRef.current = false;
        }, 0);
      } finally {
        leavePromptOpenRef.current = false;
      }
    };

    const handleDocumentClick = (event) => {
      if (allowNavigationRef.current || !hasUnsavedChangesRef.current) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const anchor = target.closest('a[href]');
      const navigationControl = anchor || target.closest(
        '.back-button, .logoContainer, .tw-followCard-button-following'
      );
      if (!navigationControl) return;

      if (anchor) {
        if (anchor.hasAttribute('download') || anchor.target === '_blank') return;
        const destination = new URL(anchor.href, window.location.href);
        if (destination.protocol !== 'http:' && destination.protocol !== 'https:') return;
        if (
          destination.origin === window.location.origin
          && destination.pathname === window.location.pathname
          && destination.search === window.location.search
        ) return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      void requestLeave(() => navigationControl.click());
    };

    const handleBeforeUnload = (event) => {
      if (!hasUnsavedChangesRef.current || allowNavigationRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };

    const handlePopState = (event) => {
      if (allowNavigationRef.current || !hasUnsavedChangesRef.current) return;

      const destination = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const currentRoute = currentRouteRef.current;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.history.pushState(window.history.state, '', currentRoute);
      navigate(currentRoute, { replace: true });
      void requestLeave(() => navigate(destination));
    };

    document.addEventListener('click', handleDocumentClick, true);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState, true);
    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState, true);
    };
  }, [navigate]);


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
          onDirtyChange={handleBaseDraftChange}
          isSavingChanges={savingChanges}
        />
      )}

      {/* RESUMEN ÚLTIMA CAMPAÑA */}
      <CampaignSummary
        key={baseId}
        campaigns={campaigns}
        campaignDrafts={campaignDrafts}
        onSave={handleSaveCampaign}
        onDraftChange={handleCampaignDraftChange}
        onAdd={handleAddCampaign}
        onDelete={confirmDeleteCampaign}
        onRemitosChange={handleRemitosChange}
        isSavingChanges={savingChanges}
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
              void closeEventModal();
            }
          }}
        >
          <div className="modalContent event-modal">
            <button
              type="button"
              className="btn btn-secondary btn-icon event-modal-close"
              onClick={closeEventModal}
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

      {(baseHasUnsavedChanges || dirtyCampaignIds.length > 0 || eventHasUnsavedChanges) && (
        <button
          type="button"
          className="btn btn-success base-floating-save"
          onClick={saveAllChanges}
          disabled={savingChanges}
        >
          {savingChanges ? 'Guardando cambios…' : 'Guardar cambios'}
        </button>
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