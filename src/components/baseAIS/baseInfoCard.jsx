import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';

const BaseInfoCard = ({
  base,
  setBase,
  onSave,
  onDirtyChange,
  isSavingChanges
}) => {
  const [savingBase, setSavingBase] = useState(false);
  const descripcionBaseRef = useRef(null);
  const descripcionAisRxRef = useRef(null);
  const descripcionAisTxRef = useRef(null);

  const handleChange = (field, value) => {
    const updatedBase = { ...base, [field]: value };
    setBase(updatedBase);
    onDirtyChange(updatedBase);
  };

  const resizeTextarea = (ref) => {
    if (ref.current) {
      ref.current.style.height = 'auto';
      const scrollHeight = ref.current.scrollHeight;
      ref.current.style.height = `${Math.max(50, scrollHeight)}px`;
    }
  };

  const autoResize = (e) => {
    const el = e.target;
    el.style.height = 'auto';
    const scrollHeight = el.scrollHeight;
    el.style.height = `${Math.max(50, scrollHeight)}px`;
  };

  const handleSave = async () => {
    setSavingBase(true);
    try {
      await onSave(base);
    } finally {
      setSavingBase(false);
    }
  };

  useEffect(() => {
    resizeTextarea(descripcionBaseRef);
    resizeTextarea(descripcionAisRxRef);
    resizeTextarea(descripcionAisTxRef);
  }, [base]);

  if (!base) return null;

  const status = base.activa || base.estado || 'Activa';

  return (
    <fieldset
      className="base-info-card base-details-card"
      disabled={isSavingChanges || savingBase}
    >
      <div className="base-details-header">
        <div>
          <span className="base-details-eyebrow">Información general</span>
          <h3>{base.nombre_base || 'Base AIS'}</h3>
        </div>

        <span className="badge badge-lg badge-success base-status-badge">{status}</span>
      </div>

      <div className="base-details-section">
        <div className="section-title">Datos principales</div>

        <div className="base-info-grid">
          <div className="field">
            <label>Nombre</label>
            <input
              value={base.nombre_base || ''}
              onChange={e => handleChange('nombre_base', e.target.value)}
            />
          </div>

          <div className="field">
            <label>Tipo</label>
            <input
              value={base.tipo_base || ''}
              onChange={e => handleChange('tipo_base', e.target.value)}
            />
          </div>

          <div className="field full">
            <label>Descripción</label>
            <textarea
              ref={descripcionBaseRef}
              rows={2}
              value={base.descripcion_base || ''}
              onChange={e => { handleChange('descripcion_base', e.target.value); autoResize(e); }}
            />
          </div>
        </div>
      </div>

      <div className="base-details-section">
        <div className="section-title">Contacto</div>

        <div className="base-info-grid">
          <div className="field">
            <label>Comunicante</label>
            <input
              value={base.nombre_comunicante || ''}
              onChange={e => handleChange('nombre_comunicante', e.target.value)}
            />
          </div>

          <div className="field">
            <label>Teléfono</label>
            <input
              value={base.tel_comunicante || ''}
              onChange={e => handleChange('tel_comunicante', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="base-details-section">
        <div className="section-title">Sistema AIS</div>

        <div className="base-info-grid">
          <div className="field full">
            <label>AIS RX</label>
            <textarea
              ref={descripcionAisRxRef}
              rows={2}
              value={base.descripcion_ais_rx || ''}
              onChange={e => { handleChange('descripcion_ais_rx', e.target.value); autoResize(e); }}
            />
          </div>

          <div className="field full">
            <label>AIS TX</label>
            <textarea
              ref={descripcionAisTxRef}
              rows={2}
              value={base.descripcion_ais_tx || ''}
              onChange={e => { handleChange('descripcion_ais_tx', e.target.value); autoResize(e); }}
            />
          </div>
        </div>
      </div>

      <div className="base-info-actions">
        <button
          type="button"
          className="btn btn-success"
          onClick={handleSave}
        >
          Guardar cambios
        </button>
      </div>
    </fieldset>
  );
};

BaseInfoCard.propTypes = {
  base: PropTypes.shape({
    activa: PropTypes.oneOfType([PropTypes.bool, PropTypes.string]),
    estado: PropTypes.string,
    nombre_base: PropTypes.string,
    tipo_base: PropTypes.string,
    descripcion_base: PropTypes.string,
    nombre_comunicante: PropTypes.string,
    tel_comunicante: PropTypes.string,
    descripcion_ais_rx: PropTypes.string,
    descripcion_ais_tx: PropTypes.string
  }).isRequired,
  setBase: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  onDirtyChange: PropTypes.func.isRequired,
  isSavingChanges: PropTypes.bool
};

export default BaseInfoCard;
