import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAuditLogPdf } from './exportAuditLogPdf.js';

test('rejects empty audit histories', () => {
  assert.throws(() => createAuditLogPdf([]), /No hay registros para exportar/);
});

test('creates a readable multi-page PDF for long histories', () => {
  const events = Array.from({ length: 40 }, (_, index) => ({
    createdAt: '2026-12-23T12:00:00.000Z',
    actorUsername: `admin-${index}`,
    targetUsername: `user-${index}`,
    actionLabel: 'Permisos actualizados',
    detailsText: 'Páginas modificadas: Dashboard, Task Manager, Vencimientos, Soluciones. '.repeat(5),
  }));
  const pdf = createAuditLogPdf(events);
  const bytes = new Uint8Array(pdf.output('arraybuffer'));

  assert.equal(String.fromCharCode(...bytes.slice(0, 5)), '%PDF-');
  assert.ok(pdf.getNumberOfPages() > 1);
});
