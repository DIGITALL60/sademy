const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { SADEMY_PLANS, computeSubscriptionPrice, calculateOrderSplit } = require('../lib/plans');
const { hashPassword, verifyPassword, signToken, verifyToken, checkRateLimit, sanitizeUser } = require('../lib/store');
const { maskContactInfoIfUnpaid } = require('../lib/api-handlers');

console.log('Running Sademy Automated Core & Security Tests...');

// 1. Plan & Financial Split Math
assert.strictEqual(SADEMY_PLANS.basic.commissionRate, 0.15);
assert.strictEqual(SADEMY_PLANS.gold.commissionRate, 0.08);
assert.strictEqual(SADEMY_PLANS.platinum.commissionRate, 0.05);
assert.strictEqual(SADEMY_PLANS.basic.maxQuotesPerMonth, 3);
assert.strictEqual(SADEMY_PLANS.gold.maxQuotesPerMonth, null);
assert.strictEqual(SADEMY_PLANS.platinum.teamLimit, 5);
assert.strictEqual(SADEMY_PLANS.platinum.arcaInvoicing, true);

const splitBasic = calculateOrderSplit(100000, 'basic');
assert.strictEqual(splitBasic.platformFee, 15000);
assert.strictEqual(splitBasic.workerNet, 85000);

const splitGold = calculateOrderSplit(100000, 'gold');
assert.strictEqual(splitGold.platformFee, 8000);
assert.strictEqual(splitGold.workerNet, 92000);

const splitPlat = calculateOrderSplit(100000, 'platinum');
assert.strictEqual(splitPlat.platformFee, 5000);
assert.strictEqual(splitPlat.workerNet, 95000);

const annualGold = computeSubscriptionPrice('gold', 'annual');
assert.strictEqual(annualGold.monthlyEquivalent, 11600);
assert.strictEqual(annualGold.chargeAmount, 139200);

// 2. Scrypt Hashing & HMAC Tokens
const hash = hashPassword('ClaveSegura2026!');
assert.ok(hash.startsWith('scrypt$'), 'Password must use scrypt hash');
assert.strictEqual(verifyPassword('ClaveSegura2026!', hash), true);
assert.strictEqual(verifyPassword('WrongPass', hash), false);

const token = signToken({ id: 'usr-1', email: 'test@sademy.com.ar', role: 'pro' });
const decoded = verifyToken(token);
assert.ok(decoded && decoded.sub === 'usr-1' && decoded.role === 'pro');
assert.strictEqual(verifyToken(token + 'tampered'), null);

const sanitized = sanitizeUser({ id: 'u1', email: 'a@b.com', passwordHash: 'secret' });
assert.strictEqual('passwordHash' in sanitized, false);

// 3. Rate Limiter
const rlKey = `test-rl-${Date.now()}`;
assert.strictEqual(checkRateLimit(rlKey, 2, 10000).allowed, true);
assert.strictEqual(checkRateLimit(rlKey, 2, 10000).allowed, true);
assert.strictEqual(checkRateLimit(rlKey, 2, 10000).allowed, false);

// 4. Anti-Disintermediation Chat Masking
const masked = maskContactInfoIfUnpaid('Escribime al 3534198800 o a mi@gmail.com', false);
assert.ok(masked.masked && !masked.text.includes('3534198800') && !masked.text.includes('mi@gmail.com'));
const unmaskedPaid = maskContactInfoIfUnpaid('Te paso mi teléfono 3534198800 porque ya abonaste', true);
assert.ok(!unmaskedPaid.masked && unmaskedPaid.text.includes('3534198800'));

// 5. Security Static Hygiene (no hardcoded admin secrets in client bundle)
const clientApp = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
assert.ok(!clientApp.includes('Sadmy203024..'), 'Client JS must not contain hardcoded HQ password');
assert.ok(!clientApp.includes("password === 'admin123'"), 'Client JS must not contain hardcoded admin bypass');

const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.ok(!indexHtml.includes('Demo: simular trabajo terminado'), 'Tracking CTA must not show Demo label');
assert.ok(indexHtml.includes('modal-google-role-choice'), 'Post-Google role choice modal must exist');
assert.ok(indexHtml.includes('google-role-pill-client') && indexHtml.includes('google-role-pill-pro'), 'Google auth modal must allow choosing Cliente vs Trabajador');
assert.ok(indexHtml.includes('sp-pc-role-badge') && indexHtml.includes('sp-mob-role-pill'), 'Header must display clear active role badge');
assert.ok(indexHtml.includes('pro-sub-onboarding-banner'), 'Subscription modal must support Worker onboarding mode');
assert.ok(clientApp.includes('function submitGoogleProDniAndProceed'), 'Google Pro DNI form handler must exist');
assert.ok(clientApp.includes("document.body.classList.add('sp-shell-active')"), 'UI shell must preserve sp-shell-active');

// 6. Vercel Hobby Serverless Function Limit Guard (max 12 functions, consolidated to api/router.js)
function collectJsFiles(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results = results.concat(collectJsFiles(full));
    else if (entry.name.endsWith('.js')) results.push(full);
  }
  return results;
}
const apiDir = path.join(__dirname, '..', 'api');
const apiFiles = collectJsFiles(apiDir);
assert.ok(apiFiles.length >= 1 && apiFiles.length <= 12, `api/ has ${apiFiles.length} serverless functions (Vercel Hobby max is 12)`);
assert.strictEqual(path.basename(apiFiles[0]), 'router.js', 'Consolidated API entrypoint must be api/router.js');

// 7. Functional Router & Fallback Seed DB Test
async function testVercelRouter() {
  const router = require('../api/router');
  const { readDb } = require('../lib/store');
  const db = await readDb();
  assert.ok(Array.isArray(db.users) && db.users.length > 0, 'Seed DB should contain users');
  assert.ok(Array.isArray(db.professionals) && db.professionals.length > 0, 'Seed DB should contain professionals');

  function makeMockRes() {
    return {
      statusCode: 200,
      headers: {},
      body: null,
      setHeader(k, v) { this.headers[k] = v; },
      status(code) { this.statusCode = code; return this; },
      json(obj) { this.body = obj; return this; },
      end(str) { this.body = str; return this; }
    };
  }

  const resConfig = makeMockRes();
  await router({ method: 'GET', url: '/api/router?__path=config', query: { __path: 'config' }, headers: {} }, resConfig);
  assert.strictEqual(resConfig.statusCode, 200);
  assert.ok(resConfig.body && resConfig.body.plans && resConfig.body.plans.gold, '/api/config via router must return plans');

  const resHealth = makeMockRes();
  await router({ method: 'GET', url: '/api/router?__path=health', query: { __path: 'health' }, headers: {} }, resHealth);
  assert.strictEqual(resHealth.statusCode, 200);
  assert.strictEqual(resHealth.body && resHealth.body.ok, true, '/api/health via router must return ok: true');

  const resMissing = makeMockRes();
  await router({ method: 'GET', url: '/api/router?__path=nonexistent', query: { __path: 'nonexistent' }, headers: {} }, resMissing);
  assert.strictEqual(resMissing.statusCode, 404);

  // Google Auth endpoint check (restore database.json afterwards so repo stays clean)
  const dbPath = path.join(__dirname, '..', 'data', 'database.json');
  const dbBackup = fs.readFileSync(dbPath, 'utf8');
  try {
    const resGooglePro = makeMockRes();
    await router({
      method: 'POST',
      url: '/api/router?__path=auth/google',
      query: { __path: 'auth/google' },
      headers: { 'content-type': 'application/json' },
      body: { email: 'google-worker-test@gmail.com', name: 'Carlos Tester', role: 'pro', trade: 'Electricista Matriculado', dni: '38491204', phone: '3534112233' }
    }, resGooglePro);
    assert.ok(resGooglePro.statusCode === 200 || resGooglePro.statusCode === 201, '/api/auth/google pro must succeed');
    assert.strictEqual(resGooglePro.body.user.role, 'pro');
    assert.ok(resGooglePro.body.token, '/api/auth/google must issue JWT token');

    // Verify 67-screen shell screens & Sademy.html parity markers exist in index.html
    const requiredScreens = [
      'sp-screen-armar-pedido', 'sp-screen-pedido-urgente', 'sp-screen-presupuestos',
      'sp-screen-calificar', 'sp-screen-actividad', 'sp-screen-mis-pedidos',
      'sp-screen-chat', 'sp-screen-armar-presupuesto', 'sp-screen-garantia',
      'sp-screen-reclamo-nuevo', 'sp-screen-reclamo-detalle', 'sp-screen-reclamo-resuelto',
      'sp-screen-avisos', 'sp-screen-resenas', 'sp-screen-direcciones',
      'sp-screen-medios-pago', 'sp-screen-ayuda', 'sp-screen-pro-retirar',
      'sp-screen-pro-editar-perfil', 'sp-screen-pro-solicitud-estado'
    ];
    for (const sid of requiredScreens) {
      assert.ok(indexHtml.includes(`id="${sid}"`), `Missing screen ${sid} in index.html`);
    }
    assert.ok(indexHtml.includes('Garantía del profesional'), 'Must reflect Garantía del profesional copy');
    assert.ok(indexHtml.includes('Armar pedido'), 'Home must include Armar pedido CTA');

    // End-to-end API flow: create order -> quote -> accept quote -> open dispute -> resolve dispute + chat quote + CRM expense
    const resNewOrd = makeMockRes();
    await router({
      method: 'POST',
      url: '/api/router?__path=orders',
      query: { __path: 'orders' },
      headers: { 'content-type': 'application/json' },
      body: { id: 'ORD-TEST-67', title: 'Cambiar térmica 25A', category: 'electricidad', address: 'Av. Sarmiento 1250', pin: '4321' }
    }, resNewOrd);
    assert.strictEqual(resNewOrd.statusCode, 201);
    assert.strictEqual(resNewOrd.body.order.id, 'ORD-TEST-67');

    const resAcceptQ = makeMockRes();
    await router({
      method: 'PATCH',
      url: '/api/router?__path=orders',
      query: { __path: 'orders' },
      headers: { 'content-type': 'application/json' },
      body: { action: 'accept-quote', orderId: 'ORD-TEST-67', proName: 'Marcos R.', amount: 22800, warrantyMonths: 6, paid: true }
    }, resAcceptQ);
    assert.strictEqual(resAcceptQ.statusCode, 200);
    assert.strictEqual(resAcceptQ.body.order.paid, true);
    assert.strictEqual(resAcceptQ.body.order.warrantyMonths, 6);

    const resDispute = makeMockRes();
    await router({
      method: 'PATCH',
      url: '/api/router?__path=orders',
      query: { __path: 'orders' },
      headers: { 'content-type': 'application/json' },
      body: { action: 'open-dispute', orderId: 'ORD-TEST-67', reason: 'Sigue haciendo falso contacto' }
    }, resDispute);
    assert.strictEqual(resDispute.statusCode, 200);
    assert.strictEqual(resDispute.body.order.dispute.status, 'Esperando respuesta del profesional');

    const resResolve = makeMockRes();
    await router({
      method: 'PATCH',
      url: '/api/router?__path=orders',
      query: { __path: 'orders' },
      headers: { 'content-type': 'application/json' },
      body: { action: 'resolve-dispute', orderId: 'ORD-TEST-67', resolution: 'resolved' }
    }, resResolve);
    assert.strictEqual(resResolve.statusCode, 200);
    assert.strictEqual(resResolve.body.order.completed, true);

    const resChatQuote = makeMockRes();
    await router({
      method: 'POST',
      url: '/api/router?__path=chat',
      query: { __path: 'chat' },
      headers: { 'content-type': 'application/json' },
      body: {
        thread: 'Thread-Test-67',
        sender: 'worker',
        text: 'Te mando presupuesto',
        quote: { quoteId: 'q-test-67', title: 'Térmica 25A', totalPrice: 22800, warrantyMonths: 6 }
      }
    }, resChatQuote);
    assert.strictEqual(resChatQuote.statusCode, 201);
    assert.ok(resChatQuote.body.message.quote && resChatQuote.body.message.quote.totalPrice === 22800);

    const resCrmExp = makeMockRes();
    await router({
      method: 'POST',
      url: '/api/router?__path=professionals',
      query: { __path: 'professionals' },
      headers: { 'content-type': 'application/json' },
      body: {
        action: 'crm-save-expense',
        userId: 'usr-pro-001',
        expense: { concept: 'Disyuntor 40A', amount: 14500, category: 'Materiales y Repuestos' }
      }
    }, resCrmExp);
    assert.strictEqual(resCrmExp.statusCode, 200);
    assert.ok(Array.isArray(resCrmExp.body.proExpenses) && resCrmExp.body.proExpenses.some(e => e.concept === 'Disyuntor 40A'));
  } finally {
    fs.writeFileSync(dbPath, dbBackup, 'utf8');
  }

  console.log('ALL UNIT & SECURITY ASSERTIONS PASSED (100%)!');
}

testVercelRouter().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
