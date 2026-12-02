/**
 * Sademy WhatsApp Cloud API Client
 * Conecta el frontend con /api/whatsapp/status, /api/whatsapp/send y /api/whatsapp/logs
 */
window.SademyWhatsApp = (function () {
  const state = {
    status: null,
    logs: [],
    lastCheckedAt: null
  };

  async function checkStatus() {
    try {
      const res = await fetch('/api/whatsapp/status');
      const data = await res.json();
      state.status = data;
      state.lastCheckedAt = new Date().toISOString();
      updateStatusBadges(data);
      return data;
    } catch (err) {
      const fallback = { connected: false, error: err.message };
      state.status = fallback;
      updateStatusBadges(fallback);
      return fallback;
    }
  }

  function updateStatusBadges(data) {
    const pill = document.getElementById('admin-wa-status-pill');
    const summaryEl = document.getElementById('admin-wa-connection-summary');
    const badgeEl = document.getElementById('admin-whatsapp-badge');

    if (data && data.connected) {
      if (pill) {
        pill.textContent = `Conectado · ${data.displayPhoneNumber || '+54 9 353 441-8212'}`;
        pill.style.background = '#DCFCE7';
        pill.style.color = '#166534';
      }
      if (badgeEl) {
        badgeEl.textContent = 'ON';
        badgeEl.style.background = '#10B981';
      }
      if (summaryEl) {
        summaryEl.innerHTML = `
          <div style="display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between;">
            <div>
              <div style="font-weight:800; color:#065F46; font-size:0.95rem;">
                WhatsApp Cloud API Activa · ${data.verifiedName || 'Sademy'}
              </div>
              <div style="font-size:0.8rem; color:#047857; margin-top:2px;">
                Número oficial: <strong>${data.displayPhoneNumber || '+54 9 353 441-8212'}</strong> · Phone ID: <code>${data.phoneNumberId || '1578572835328510'}</code>
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <span class="badge-tag" style="background:#DCFCE7; color:#166534; font-weight:800;">Estado: ${data.verificationStatus || 'VERIFIED'}</span>
              <span class="badge-tag" style="background:#ECFDF5; color:#047857; font-weight:800;">Calidad: ${data.qualityRating || 'GREEN'}</span>
            </div>
          </div>
        `;
      }
    } else {
      if (pill) {
        pill.textContent = 'Sin conexión';
        pill.style.background = '#FEE2E2';
        pill.style.color = '#991B1B';
      }
      if (badgeEl) {
        badgeEl.textContent = 'OFF';
        badgeEl.style.background = '#EF4444';
      }
      if (summaryEl) {
        summaryEl.innerHTML = `<div style="color:#991B1B; font-size:0.84rem; font-weight:600;">No se pudo validar la conexión: ${data?.error || 'Servidor no disponible'}</div>`;
      }
    }
  }

  async function send({ to, message, templateName, languageCode, orderId, event }) {
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          type: templateName ? 'template' : 'text',
          message,
          templateName,
          languageCode: languageCode || 'en_US',
          orderId,
          event
        })
      });
      const data = await res.json();
      await loadLogs();
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async function loadLogs() {
    try {
      const res = await fetch('/api/whatsapp/logs');
      const data = await res.json();
      state.logs = data.logs || [];
      renderLogsTable();
      return state.logs;
    } catch (err) {
      return [];
    }
  }

  function renderLogsTable() {
    const tbody = document.getElementById('admin-whatsapp-logs-tbody');
    if (!tbody) return;

    if (!state.logs || state.logs.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; padding:18px; color:#64748B; font-size:0.84rem;">
            Todavía no hay envíos registrados en esta sesión. Probá enviando un mensaje arriba.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = state.logs.slice(0, 15).map(log => {
      const badge = log.success
        ? '<span class="badge-tag" style="background:#DCFCE7; color:#166534; font-weight:700;">Enviado</span>'
        : '<span class="badge-tag" style="background:#FEE2E2; color:#991B1B; font-weight:700;">Error</span>';
      const time = log.createdAt ? new Date(log.createdAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : '';
      return `
        <tr>
          <td style="font-size:0.78rem; color:#64748B;">${time}</td>
          <td style="font-weight:700; font-size:0.82rem;">${log.to || log.from || '-'}</td>
          <td style="font-size:0.78rem;">${log.event || log.direction || 'manual'}</td>
          <td style="font-size:0.8rem; max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${(log.error || log.preview || '').replace(/"/g, '&quot;')}">${log.preview || log.error || '-'}</td>
          <td>${badge}</td>
        </tr>
      `;
    }).join('');
  }

  async function sendFromAdminForm() {
    const toInput = document.getElementById('admin-wa-test-phone');
    const modeSelect = document.getElementById('admin-wa-test-mode');
    const msgInput = document.getElementById('admin-wa-test-message');
    const resultBox = document.getElementById('admin-wa-test-result');

    const to = toInput ? toInput.value.trim() : '';
    const mode = modeSelect ? modeSelect.value : 'text';
    const message = msgInput ? msgInput.value.trim() : '';

    if (!to) {
      if (typeof showToast === 'function') showToast('WhatsApp API', 'Ingresá un número de teléfono destino (ej: 3534418212 o +5493534418212).');
      return;
    }

    if (resultBox) {
      resultBox.style.display = 'block';
      resultBox.style.background = '#F1F5F9';
      resultBox.style.color = '#334155';
      resultBox.textContent = 'Enviando vía Meta WhatsApp Cloud API...';
    }

    const payload = mode === 'template'
      ? { to, templateName: '3p_direct_integration_test_template', languageCode: 'en_US', event: 'admin_test_template' }
      : { to, message: message || 'Hola desde Sademy · Prueba de conexión oficial WhatsApp Cloud API.', event: 'admin_test_text' };

    const res = await send(payload);
    if (res.success) {
      if (resultBox) {
        resultBox.style.background = '#ECFDF5';
        resultBox.style.color = '#065F46';
        resultBox.innerHTML = `Enviado correctamente a <strong>+${res.to}</strong> · ID: <code>${res.messageId}</code>`;
      }
      if (typeof showToast === 'function') showToast('WhatsApp Enviado', `Mensaje entregado a +${res.to} vía Cloud API.`);
    } else {
      if (resultBox) {
        resultBox.style.background = '#FEF2F2';
        resultBox.style.color = '#991B1B';
        resultBox.innerHTML = `Error Meta API: ${res.error || 'No se pudo enviar.'}`;
      }
      if (typeof showToast === 'function') showToast('Error WhatsApp API', res.error || 'Revisá el número o plantilla.');
    }
  }

  async function renderAdminTab() {
    await Promise.all([checkStatus(), loadLogs()]);
  }

  async function sendSmartWhatsApp({ phone, text, fallbackUrl, orderId, event }) {
    if (!phone) {
      if (fallbackUrl) window.open(fallbackUrl, '_blank', 'noopener');
      return { success: false, fallback: true };
    }
    const res = await send({ to: phone, message: text, orderId, event });
    if (res.success) {
      if (typeof showToast === 'function') {
        showToast('WhatsApp Cloud API', `Mensaje enviado a +${res.to} directamente desde Sademy.`);
      }
      return res;
    }
    if (fallbackUrl) {
      window.open(fallbackUrl, '_blank', 'noopener');
    }
    return res;
  }

  return {
    state,
    checkStatus,
    send,
    loadLogs,
    sendFromAdminForm,
    renderAdminTab,
    sendSmartWhatsApp
  };
})();
