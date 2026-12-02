const fs = require('fs');
const path = require('path');

let envLoaded = false;

/**
 * Loads key=value pairs from .env into process.env without overriding existing variables.
 */
function loadLocalEnv() {
  if (envLoaded) return;
  envLoaded = true;
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getWhatsAppConfig() {
  loadLocalEnv();
  return {
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || 'sademy_wsp_verify_2026',
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v22.0'
  };
}

/**
 * Normalizes phone numbers to digits suitable for Meta WhatsApp Cloud API.
 * Defaults Argentine local numbers (10 digits) to 549 + digits.
 */
function normalizeWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('549') && digits.length >= 12) return digits;
  if (digits.startsWith('54') && !digits.startsWith('549') && digits.length >= 12) {
    return `549${digits.slice(2)}`;
  }
  if (digits.startsWith('0')) {
    const stripped = digits.replace(/^0+/, '');
    return stripped.startsWith('54') ? stripped : `549${stripped}`;
  }
  if (digits.length === 10) return `549${digits}`;
  return digits;
}

async function getWhatsAppStatus() {
  const cfg = getWhatsAppConfig();
  if (!cfg.phoneNumberId || !cfg.accessToken) {
    return {
      connected: false,
      configured: false,
      error: 'Faltan WHATSAPP_PHONE_NUMBER_ID o WHATSAPP_ACCESS_TOKEN en el entorno.'
    };
  }

  const fields = 'verified_name,display_phone_number,quality_rating,code_verification_status,platform_type,throughput';
  const url = `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}?fields=${fields}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${cfg.accessToken}` }
  });
  const data = await response.json();

  if (!response.ok || data.error) {
    return {
      connected: false,
      configured: true,
      phoneNumberId: cfg.phoneNumberId,
      error: data.error?.message || `HTTP ${response.status}`,
      raw: data
    };
  }

  return {
    connected: true,
    configured: true,
    phoneNumberId: data.id || cfg.phoneNumberId,
    verifiedName: data.verified_name || 'Sademy',
    displayPhoneNumber: data.display_phone_number || '',
    qualityRating: data.quality_rating || 'UNKNOWN',
    verificationStatus: data.code_verification_status || 'UNKNOWN',
    platformType: data.platform_type || 'CLOUD_API',
    apiVersion: cfg.apiVersion
  };
}

async function sendWhatsAppMessage(payload) {
  const cfg = getWhatsAppConfig();
  if (!cfg.phoneNumberId || !cfg.accessToken) {
    return {
      success: false,
      statusCode: 500,
      error: 'WhatsApp Cloud API no configurada en el servidor.'
    };
  }

  const to = normalizeWhatsAppPhone(payload.to);
  if (!to) {
    return {
      success: false,
      statusCode: 400,
      error: 'El número de teléfono destino es inválido o está vacío.'
    };
  }

  const type = payload.type === 'template' || payload.templateName ? 'template' : 'text';
  const body = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to
  };

  if (type === 'template') {
    body.type = 'template';
    body.template = {
      name: payload.templateName || 'hello_world',
      language: { code: payload.languageCode || 'en_US' }
    };
    if (Array.isArray(payload.components) && payload.components.length > 0) {
      body.template.components = payload.components;
    }
  } else {
    const messageText = String(payload.message || payload.text || '').trim();
    if (!messageText) {
      return {
        success: false,
        statusCode: 400,
        error: 'El contenido del mensaje es requerido.'
      };
    }
    body.type = 'text';
    body.text = {
      preview_url: Boolean(payload.previewUrl),
      body: messageText
    };
  }

  const url = `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  const data = await response.json();
  if (!response.ok || data.error) {
    return {
      success: false,
      statusCode: response.status,
      to,
      type,
      error: data.error?.message || 'Error al enviar mensaje por WhatsApp Cloud API',
      errorCode: data.error?.code,
      errorSubcode: data.error?.error_subcode,
      raw: data
    };
  }

  return {
    success: true,
    statusCode: 200,
    to,
    type,
    messageId: data.messages?.[0]?.id || null,
    waId: data.contacts?.[0]?.wa_id || to,
    raw: data
  };
}

module.exports = {
  loadLocalEnv,
  getWhatsAppConfig,
  normalizeWhatsAppPhone,
  getWhatsAppStatus,
  sendWhatsAppMessage
};
