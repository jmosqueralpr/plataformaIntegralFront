import { useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { FiTrash2 } from 'react-icons/fi';
import config from '../../config';
import { confirmAction, notify } from '../../utils/swal';
import { formatCampaignYearLabel, getCurrentCampaignStartYear } from '../../utils/campaignPeriod';

const CAMPAIGN_STATUS_LABELS = {
  planificada: 'Planificada',
  enviada: 'Enviada',
  recibida: 'Recibida',
  cerrada: 'Cerrada'
};

const CAMPAIGN_STATUS_BADGE_CLASSES = {
  planificada: 'badge-warning',
  enviada: 'badge-success',
  recibida: 'badge-info',
  cerrada: 'badge-success'
};

const getCampaignStatus = (value) => (
  value?.estado_campania || (value?.enviado ? 'enviada' : 'planificada')
);

const formatDateForInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

const normalizeAEnviar = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    return trimmed.split(/[\n;]+/).map(line => {
      const clean = line.trim();
      if (!clean) return null;
      return { nombre: clean, cantidad: 1, preparado: false };
    }).filter(Boolean);
  }
  return [];
};

const buildCampaignPayload = (campaign, aEnviarItems, deliveredItems) => {
  const campaignStatus = getCampaignStatus(campaign);
  return {
    ...campaign,
    necesidades_campania: campaign.necesidades_campania ?? campaign.tareas_a_realizar ?? '',
    a_enviar: aEnviarItems,
    elementos_entregados: deliveredItems,
    estado_campania: campaignStatus,
    tareas_ejecutadas: campaign.tareas_ejecutadas ?? '',
    tareas_pendientes: campaign.tareas_pendientes ?? campaign.tareas_proxima_campania ?? '',
    enviado: campaignStatus !== 'planificada',
    fecha_envio: campaign.fecha_envio || null,
    referencia_envio: campaign.referencia_envio || '',
    fecha_recepcion: campaign.fecha_recepcion || null,
    tareas_a_realizar: campaign.necesidades_campania ?? campaign.tareas_a_realizar ?? '',
    tareas_proxima_campania: campaign.tareas_pendientes ?? campaign.tareas_proxima_campania ?? ''
  };
};

const CampaignSummary = ({
  campaigns,
  campaignDrafts = {},
  onSave,
  onAdd,
  onDelete,
  onRemitosChange,
  onDraftChange,
  isSavingChanges,
  newYear,
  setNewYear
}) => {
  const [campaign, setCampaign] = useState(null);
  const [savingCurrentCampaign, setSavingCurrentCampaign] = useState(false);
  const [uploadingRemitoType, setUploadingRemitoType] = useState('');
  const [deletingRemitoId, setDeletingRemitoId] = useState('');
  const [aEnviarItems, setAEnviarItems] = useState([]);
  const [deliveredItems, setDeliveredItems] = useState([]);
  const [newItemNombre, setNewItemNombre] = useState('');
  const [newItemCantidad, setNewItemCantidad] = useState(1);
  const [newDeliveredNombre, setNewDeliveredNombre] = useState('');
  const [newDeliveredCantidad, setNewDeliveredCantidad] = useState(1);
  const isInitialLoad = useRef(true);
  const prevCampaignsLength = useRef(0);
  const deliveryRemitosInput = useRef(null);
  const receiptRemitosInput = useRef(null);
  const onDraftChangeRef = useRef(onDraftChange);

  useEffect(() => {
    onDraftChangeRef.current = onDraftChange;
  }, [onDraftChange]);

  const selectCampaign = useCallback((selectedCampaign) => {
    setCampaign(selectedCampaign);
    setAEnviarItems(normalizeAEnviar(selectedCampaign?.a_enviar));
    setDeliveredItems(
      normalizeAEnviar(selectedCampaign?.elementos_entregados)
        .map(({ nombre, cantidad }) => ({ nombre, cantidad }))
    );
  }, []);

  useEffect(() => {
    const sorted = [...(campaigns || [])].sort((a, b) => b.anio - a.anio);
    const currentCampaignStartYear = getCurrentCampaignStartYear();
    
    // Reset ref when campaigns becomes available (new base loaded)
    if (prevCampaignsLength.current === 0 && sorted.length > 0) {
      isInitialLoad.current = true;
    }
    prevCampaignsLength.current = sorted.length;

    if (isInitialLoad.current) {
      const selectedCampaign = sorted.find((item) => item.anio === currentCampaignStartYear)
        || sorted[0]
        || null;
      selectCampaign(
        selectedCampaign
          ? campaignDrafts[selectedCampaign._id] || selectedCampaign
          : null
      );
      isInitialLoad.current = false;
    }
  }, [campaigns, campaignDrafts, selectCampaign]);

  useEffect(() => {
    if (campaign) {
      onDraftChangeRef.current(buildCampaignPayload(campaign, aEnviarItems, deliveredItems));
    }
  }, [campaign, aEnviarItems, deliveredItems]);

  // Si hay campañas pero campaign es null (estado inicial), no renderizar aún
  if (campaigns?.length && !campaign) {
    return <div className="base-info-card campaign-card">Cargando campaña...</div>;
  }

  const addCampaignButtonLabel = newYear
    ? `+ Agregar campaña ${formatCampaignYearLabel(Number(newYear))}`
    : '+ Agregar campaña';
  const currentCampaignStartYear = getCurrentCampaignStartYear();

  if (!campaigns?.length) {
    return (
      <div className="base-info-card campaign-card campaign-empty">
        <div className="campaign-header-row">
          <div className="campaign-title-wrap">
            <span className="campaign-eyebrow">Resumen anual</span>
            <h3>Sin campañas creadas</h3>
          </div>
        </div>

        <div className="campaign-empty-content">
          <p>Esta base no tiene campañas registradas todavía.</p>
          <div className="campaign-empty-actions">
            <select
              value={newYear}
              onChange={(e) => setNewYear(e.target.value)}
              className="year-select"
            >
              {Array.from({ length: currentCampaignStartYear + 2 - 2010 }, (_, i) => 2010 + i)
                .reverse()
                .map(year => (
                  <option key={year} value={year}>
                    {formatCampaignYearLabel(year)}
                  </option>
                ))}
            </select>
            <button type="button" className="btn btn-success btn-sm campaign-add-button" onClick={onAdd}>
              {addCampaignButtonLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const getValue = (field, fallback = '') => {
    const value = campaign?.[field];
    if (value === undefined || value === null) return fallback;
    return value;
  };

  const sortedCampaigns = [...(campaigns || [])].sort((a, b) => b.anio - a.anio);

  const handleChange = (field, value) => {
    setCampaign((prev) => ({ ...prev, [field]: value }));
  };

  const handleAEnviarChange = (index, field, value) => {
    setAEnviarItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const handleDeliveredChange = (index, field, value) => {
    setDeliveredItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const removeAEnviarItem = (index) => {
    setAEnviarItems(prev => prev.filter((_, i) => i !== index));
  };

  const removeDeliveredItem = (index) => {
    setDeliveredItems(prev => prev.filter((_, i) => i !== index));
  };

  const addAEnviarItem = (e) => {
    if (e) e.preventDefault();
    const nombre = newItemNombre.trim();
    if (!nombre) return;
    setAEnviarItems(prev => [...prev, { nombre, cantidad: Number(newItemCantidad) || 1, preparado: false }]);
    setNewItemNombre('');
    setNewItemCantidad(1);
  };

  const addDeliveredItem = (e) => {
    if (e) e.preventDefault();
    const nombre = newDeliveredNombre.trim();
    if (!nombre) return;
    setDeliveredItems(prev => [...prev, { nombre, cantidad: Number(newDeliveredCantidad) || 1 }]);
    setNewDeliveredNombre('');
    setNewDeliveredCantidad(1);
  };

  const handleNewItemKeyDown = (e) => {
    if (e.key === 'Enter') {
      addAEnviarItem(e);
    }
  };

  const handleNewDeliveredItemKeyDown = (e) => {
    if (e.key === 'Enter') {
      addDeliveredItem(e);
    }
  };

  const handleShipmentStatusChange = async (event) => {
    const nextStatus = event.target.value;
    const currentStatus = getCampaignStatus(campaign);
    if (nextStatus === currentStatus) return;

    if (nextStatus !== 'planificada' && !campaign.fecha_envio) {
      notify('warning', 'Ingresá la fecha de envío antes de avanzar el estado.');
      return;
    }
    const confirmed = await confirmAction(
      `¿Cambiar el estado de la campaña a "${CAMPAIGN_STATUS_LABELS[nextStatus]}"?`,
      {
        confirmButtonText: 'Cambiar estado',
        confirmButtonColor: '#16a34a',
      }
    );

    if (confirmed) {
      setCampaign((previous) => ({
        ...previous,
        estado_campania: nextStatus,
        enviado: nextStatus !== 'planificada'
      }));
    }
  };

  const buildPayload = () => {
    return buildCampaignPayload(campaign, aEnviarItems, deliveredItems);
  };

  const handleSave = async () => {
    if (!onSave) return;
    setSavingCurrentCampaign(true);
    try {
      await onSave(buildPayload());
    } finally {
      setSavingCurrentCampaign(false);
    }
  };

  const handleRemitoUpload = async (event, type) => {
    const input = event.currentTarget;
    const files = Array.from(input.files || []);
    if (!files.length || !campaign?._id) return;

    setUploadingRemitoType(type);
    try {
      const body = new FormData();
      files.forEach((file) => body.append('remitos', file));
      const response = await fetch(
        `${config.baseURL}/api/base-anual/${campaign._id}/remitos/${type}`,
        {
          method: 'POST',
          credentials: 'include',
          body
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || 'No se pudieron subir los remitos.');
      }

      setCampaign((previous) => ({
        ...previous,
        remitos_entrega: result.remitos_entrega || [],
        remitos_recepcion: result.remitos_recepcion || []
      }));
      onRemitosChange(result);
      notify('success', `${files.length === 1 ? 'Remito subido' : 'Remitos subidos'} correctamente`);
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudieron subir los remitos.');
    } finally {
      setUploadingRemitoType('');
      input.value = '';
    }
  };

  const downloadRemito = async (type, remito) => {
    try {
      const response = await fetch(
        `${config.baseURL}/api/base-anual/${campaign._id}/remitos/${type}/${remito._id}`,
        { credentials: 'include' }
      );
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || 'No se pudo descargar el remito.');
      }

      const fileUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = fileUrl;
      link.download = remito.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudo descargar el remito.');
    }
  };

  const deleteRemito = async (type, remito) => {
    const confirmed = await confirmAction(`¿Eliminar el remito ${remito.filename}?`, {
      text: 'Esta acción no se puede deshacer.'
    });
    if (!confirmed) return;

    setDeletingRemitoId(remito._id);
    try {
      const response = await fetch(
        `${config.baseURL}/api/base-anual/${campaign._id}/remitos/${type}/${remito._id}`,
        {
          method: 'DELETE',
          credentials: 'include'
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || 'No se pudo eliminar el remito.');
      }

      setCampaign((previous) => ({
        ...previous,
        remitos_entrega: result.campaign.remitos_entrega || [],
        remitos_recepcion: result.campaign.remitos_recepcion || []
      }));
      onRemitosChange(result.campaign);
      if (result.cleanupWarning) {
        notify('warning', result.cleanupWarning);
      } else {
        notify('success', 'Remito eliminado');
      }
    } catch (error) {
      console.error(error);
      notify('error', error.message || 'No se pudo eliminar el remito.');
    } finally {
      setDeletingRemitoId('');
    }
  };

  const campaignStatus = getCampaignStatus(campaign);
  const isCurrentCampaign = campaign.anio === currentCampaignStartYear;
  const formDisabled = isSavingChanges || savingCurrentCampaign;

  return (
    <fieldset className="base-info-card campaign-card" disabled={formDisabled}>
      <div className="campaign-header-row">
        <div className="campaign-title-wrap">
          <span className="campaign-eyebrow">Resumen anual</span>
          <h3>Campaña {formatCampaignYearLabel(campaign.anio)}</h3>
          {isCurrentCampaign && <span className="badge badge-sm badge-info">Campaña actual</span>}
        </div>

        <span className={`badge badge-lg campaign-status-pill ${CAMPAIGN_STATUS_BADGE_CLASSES[campaignStatus]}`}>
          {CAMPAIGN_STATUS_LABELS[campaignStatus]}
        </span>
      </div>

      <div className="campaign-panels-grid">
        <div className="campaign-panel-column">
          <div className="campaign-panel">
            <label>Tareas a realizar</label>
            <textarea
              rows={3}
              value={getValue('necesidades_campania', getValue('tareas_a_realizar'))}
              onChange={(e) => handleChange('necesidades_campania', e.target.value)}
            />
          </div>

          <div className="campaign-panel">
            <label>Tareas realizadas</label>
            <textarea
              rows={3}
              value={getValue('tareas_ejecutadas')}
              onChange={(e) => handleChange('tareas_ejecutadas', e.target.value)}
            />
          </div>

          <div className="campaign-panel">
            <label>Tareas pendientes</label>
            <textarea
              rows={3}
              value={getValue('tareas_pendientes', getValue('tareas_proxima_campania'))}
              onChange={(e) => handleChange('tareas_pendientes', e.target.value)}
            />
          </div>
        </div>

        <div className="campaign-panel-column">
          <div className="campaign-panel a-enviar-panel">
            <div className="campaign-panel-header">
              <label>A enviar en {formatCampaignYearLabel(campaign.anio + 1)}</label>
            </div>
            <div className="a-enviar-list">
              {aEnviarItems.length === 0 && (
                <div className="a-enviar-empty">No hay ítems para enviar</div>
              )}
              {aEnviarItems.map((item, index) => (
                <div key={index} className="a-enviar-item">
                  <input
                    type="checkbox"
                    className="a-enviar-preparado"
                    checked={item.preparado}
                    onChange={(e) => handleAEnviarChange(index, 'preparado', e.target.checked)}
                  />
                  <input
                    type="text"
                    className="a-enviar-nombre"
                    value={item.nombre}
                    onChange={(e) => handleAEnviarChange(index, 'nombre', e.target.value)}
                    onKeyDown={handleNewItemKeyDown}
                  />
                  <input
                    type="number"
                    className="a-enviar-cantidad"
                    min="1"
                    value={item.cantidad}
                    onChange={(e) => handleAEnviarChange(index, 'cantidad', Number(e.target.value) || 1)}
                    onKeyDown={handleNewItemKeyDown}
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-icon"
                    onClick={() => removeAEnviarItem(index)}
                    aria-label="Eliminar ítem"
                  >
                    ×
                  </button>
                </div>
              ))}
              <div className="a-enviar-add-row">
                <input
                  type="text"
                  className="a-enviar-add-nombre"
                  placeholder="Nombre del ítem"
                  value={newItemNombre}
                  onChange={(e) => setNewItemNombre(e.target.value)}
                  onKeyDown={handleNewItemKeyDown}
                />
                <input
                  type="number"
                  className="a-enviar-add-cantidad"
                  min="1"
                  placeholder="Cant."
                  value={newItemCantidad}
                  onChange={(e) => setNewItemCantidad(Number(e.target.value) || 1)}
                  onKeyDown={handleNewItemKeyDown}
                />
                <button type="button" className="btn btn-success btn-sm" onClick={addAEnviarItem}>
                  + Agregar
                </button>
              </div>
            </div>
          </div>

          <div className="campaign-panel delivered-panel" aria-hidden="true">
            <div className="campaign-panel-header">
              <label>Elementos recibidos</label>
            </div>
            <p className="campaign-panel-hint">
              Registrá lo que llegó a la base; esta lista es independiente de los elementos planificados.
            </p>
            <div className="a-enviar-list">
              {deliveredItems.length === 0 && (
                <div className="a-enviar-empty">Todavía no hay elementos recibidos registrados</div>
              )}
              {deliveredItems.map((item, index) => (
                <div key={index} className="a-enviar-item delivered-item">
                  <input
                    type="text"
                    className="a-enviar-nombre"
                    aria-label={`Elemento recibido ${index + 1}`}
                    value={item.nombre}
                    onChange={(e) => handleDeliveredChange(index, 'nombre', e.target.value)}
                  />
                  <input
                    type="number"
                    className="a-enviar-cantidad"
                    aria-label={`Cantidad recibida ${index + 1}`}
                    min="1"
                    value={item.cantidad}
                    onChange={(e) => handleDeliveredChange(index, 'cantidad', Number(e.target.value) || 1)}
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-icon"
                    onClick={() => removeDeliveredItem(index)}
                    aria-label="Eliminar elemento recibido"
                  >
                    ×
                  </button>
                </div>
              ))}
              <div className="a-enviar-add-row">
                <input
                  type="text"
                  className="a-enviar-add-nombre"
                  placeholder="Nombre del elemento recibido"
                  value={newDeliveredNombre}
                  onChange={(e) => setNewDeliveredNombre(e.target.value)}
                  onKeyDown={handleNewDeliveredItemKeyDown}
                />
                <input
                  type="number"
                  className="a-enviar-add-cantidad"
                  min="1"
                  placeholder="Cant."
                  value={newDeliveredCantidad}
                  onChange={(e) => setNewDeliveredCantidad(Number(e.target.value) || 1)}
                  onKeyDown={handleNewDeliveredItemKeyDown}
                />
                <button type="button" className="btn btn-success btn-sm" onClick={addDeliveredItem}>
                  + Agregar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="campaign-panel campaign-shipment-panel">
        <div className="campaign-panel-header">
          <label>Envío y recepción de la campaña</label>
        </div>
        <div className="campaign-shipment-fields">
          <div className="campaign-shipment-field">
            <label htmlFor="campaign-status">Estado</label>
            <select
              id="campaign-status"
              className="campaign-status-select"
              value={campaignStatus}
              onChange={handleShipmentStatusChange}
            >
              {Object.entries(CAMPAIGN_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="campaign-shipment-field">
            <label htmlFor="campaign-shipment-date">Fecha de envío</label>
            <input
              id="campaign-shipment-date"
              type="date"
              value={formatDateForInput(campaign.fecha_envio)}
              onChange={(e) => handleChange('fecha_envio', e.target.value || null)}
            />
          </div>
          <div className="campaign-shipment-field">
            <label htmlFor="campaign-shipment-reference">Referencia del envío</label>
            <input
              id="campaign-shipment-reference"
              type="text"
              maxLength={200}
              placeholder="Guía, transporte o referencia"
              value={getValue('referencia_envio')}
              onChange={(e) => handleChange('referencia_envio', e.target.value)}
            />
          </div>
          <div className="campaign-shipment-field campaign-receipt-field" aria-hidden="true">
            <label htmlFor="campaign-receipt-date">Fecha de recepción</label>
            <input
              id="campaign-receipt-date"
              type="date"
              value={formatDateForInput(campaign.fecha_recepcion)}
              onChange={(e) => handleChange('fecha_recepcion', e.target.value || null)}
            />
          </div>
        </div>
        <div className="campaign-remitos-grid">
          {[
            {
              type: 'entrega',
              title: 'Remitos de entrega',
              inputRef: deliveryRemitosInput,
              documents: campaign.remitos_entrega || []
            },
            {
              type: 'recepcion',
              title: 'Remitos de recepción',
              inputRef: receiptRemitosInput,
              documents: campaign.remitos_recepcion || []
            }
          ].map(({ type, title, inputRef, documents }) => (
            <section className="campaign-remitos-section" key={type} aria-label={title}>
              <h4>{title}</h4>
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                className="campaign-remitos-input"
                onChange={(event) => handleRemitoUpload(event, type)}
                aria-label={`Seleccionar PDF para ${title.toLowerCase()}`}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => inputRef.current?.click()}
                disabled={Boolean(uploadingRemitoType || deletingRemitoId)}
              >
                {uploadingRemitoType === type ? 'Subiendo…' : 'Agregar PDF'}
              </button>
              {documents.length > 0 ? (
                <ul className="campaign-remitos-list">
                  {documents.map((remito) => (
                    <li key={remito._id}>
                      <div className="campaign-remito-row">
                        <button
                          type="button"
                          className="campaign-remito-link"
                          onClick={() => downloadRemito(type, remito)}
                        >
                          {remito.filename}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-icon campaign-remito-delete"
                          onClick={() => deleteRemito(type, remito)}
                          disabled={Boolean(deletingRemitoId)}
                          aria-label={`Eliminar remito ${remito.filename}`}
                          title="Eliminar remito"
                        >
                          <FiTrash2 aria-hidden="true" size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="campaign-remitos-empty">Todavía no hay remitos cargados.</p>
              )}
            </section>
          ))}
        </div>
      </div>

      <div className="base-info-actions campaign-actions">
        <div className="actions-left">
          <select
            value={newYear}
            onChange={(e) => setNewYear(e.target.value)}
            className="year-select"
          >
            {Array.from({ length: new Date().getFullYear() + 1 - 2010 }, (_, i) => 2010 + i)
              .reverse()
              .map(year => (
                <option key={year} value={year}>
                  {formatCampaignYearLabel(year)}
                </option>
              ))}
          </select>

          <button type="button" className="btn btn-success btn-sm campaign-add-button" onClick={onAdd}>
            {addCampaignButtonLabel}
          </button>

          {onDelete && (
            <button
              type="button"
              className="btn btn-danger btn-sm campaign-delete-button"
              onClick={async () => {
                const confirmed = await confirmAction('', {
                  html: `
                    <p style="margin-bottom: 8px;"><strong>¿Eliminar campaña ${formatCampaignYearLabel(campaign.anio)}?</strong></p>
                    <p style="font-size: 13px; opacity: 0.85; margin-bottom: 12px;">
                      ⚠️ Se perderán <strong>todos los datos</strong> de esta campaña:
                      tareas, elementos, remitos y datos del envío y recepción.
                    </p>
                    <p style="font-size: 12px; opacity: 0.7;">
                      Esta acción <strong>no se puede deshacer</strong>.
                    </p>`,
                  confirmButtonText: 'Eliminar',
                });
                if (confirmed) {
                  onDelete(campaign._id);
                }
              }}
            >
              Eliminar campaña
            </button>
          )}
        </div>

      </div>

      <div className="campaign-years">
        <div className="campaign-years-title">Seleccionar año de campaña</div>

        <div className="years-bar">
          {sortedCampaigns.map((c) => (
            <button
              key={c._id}
              type="button"
              className={`btn btn-sm ${campaign._id === c._id ? 'btn-primary' : 'btn-secondary'} year-btn-small`}
              onClick={() => selectCampaign(campaignDrafts[c._id] || c)}
              aria-label={`Campaña ${formatCampaignYearLabel(c.anio)}${c.anio === currentCampaignStartYear ? ', campaña actual' : ''}`}
              title={c.anio === currentCampaignStartYear ? 'Campaña actual' : undefined}
            >
              {formatCampaignYearLabel(c.anio)}{c.anio === currentCampaignStartYear ? ' · Actual' : ''}
            </button>
          ))}
        </div>
      </div>

      <div className="base-info-actions">
        <button type="button" className="btn btn-success" onClick={handleSave}>
          Guardar cambios
        </button>
      </div>
    </fieldset>
  );
};

CampaignSummary.propTypes = {
  campaignDrafts: PropTypes.objectOf(PropTypes.object),
  campaigns: PropTypes.arrayOf(PropTypes.shape({
    _id: PropTypes.string,
    anio: PropTypes.number.isRequired
  })),
  onSave: PropTypes.func,
  onAdd: PropTypes.func,
  onDelete: PropTypes.func,
  newYear: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  setNewYear: PropTypes.func.isRequired,
  onRemitosChange: PropTypes.func.isRequired,
  onDraftChange: PropTypes.func.isRequired,
  isSavingChanges: PropTypes.bool
};

export default CampaignSummary;
