/**
 * SADEMY · CONTROLADOR UNIFICADO (18 PANTALLAS MÓVIL & PC + LEAFLET + DATOS REALES)
 */
window.SademyPP = (function () {
  const DEFAULT_CENTER = { lat: -32.4110, lng: -63.2420, name: 'Villa María, Córdoba' };

  const maps = {
    urgente: null,
    urgenteMarkers: [],
    searching: null,
    searchingLayers: [],
    tracking: null,
    trackingLayers: [],
    buscar: null,
    buscarLayers: []
  };

  function buildUpcomingDays() {
    const shortNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const fullNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const out = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      out.push({
        short: i === 0 ? 'Hoy' : shortNames[d.getDay()],
        full: fullNames[d.getDay()],
        num: String(d.getDate()),
        iso: d.toISOString().slice(0, 10)
      });
    }
    return out;
  }

  const DAYS = buildUpcomingDays();
  const TIME_SLOTS = ['8:00 – 10:00', '10:00 – 12:00', '16:00 – 18:00', '18:00 – 20:00'];

  const DEFAULT_PORTFOLIO = [
    { bg: '#DDF3EA', stroke: '#12795A', icon: 'bolt', title: 'Tablero nuevo y disyuntor', date: 'Oct 2026' },
    { bg: '#EFE9D3', stroke: '#131B22', icon: 'home', title: 'Luminarias LED en cocina', date: 'Oct 2026' },
    { bg: '#131B22', stroke: '#FFFFFF', icon: 'shield', title: 'Tomacorrientes en dormitorios', date: 'Sep 2026' },
    { bg: '#FFF1D6', stroke: '#8A5A00', icon: 'pin', title: 'Cableado de quincho', date: 'Ago 2026' }
  ];

  const DEFAULT_REVIEWS = [
    { ini: 'AP', name: 'Ana P.', meta: 'Cambio de térmica · hace 2 semanas', stars: 5, text: 'Llegó puntual y dejó todo prolijo. Me explicó cada paso del presupuesto.' },
    { ini: 'LG', name: 'Lucas G.', meta: 'Urgente · hace 1 mes', stars: 5, text: 'Vino de urgencia un domingo y resolvió la falla del tablero en una hora.' },
    { ini: 'MS', name: 'Marta S.', meta: 'Instalación de tomacorrientes · hace 2 meses', stars: 4, text: 'Muy buen trabajo y prolijo. Solo se demoró un poco en llegar a la visita.' }
  ];

  const state = {
    currentScreen: 'home',
    previousScreen: 'home',
    homeMode: 'programado',
    activeNavTab: 'inicio',
    selectedTradeName: 'Electricidad',
    selectedTradeCat: 'electricidad',
    jobDescription: 'Colocar luminarias LED bajo alacena y revisar la térmica del tablero.',
    schedulePhotos: [],
    selectedDayIdx: 1,
    selectedTimeSlot: '8:00 – 10:00',
    selectedScheduleProId: null,
    urgenteAddress: 'Av. Sarmiento 1250, Villa María',
    selectedEmergency: {
      id: 'luz',
      label: 'Sin luz o chispas',
      trade: 'Electricidad',
      cat: 'electricidad'
    },
    activeOrder: {
      orderId: 'ORD-2026-LIVE',
      proId: 'pro-1',
      proName: 'Marcos R.',
      proInitials: 'MR',
      proInitialsClass: '',
      proTrade: 'Electricista',
      proBadge: 'VERIFICADO',
      proSubtitle: 'Electricista · COPIME #4829 · 4,9 (38 trabajos)',
      proLat: -32.3920,
      proLng: -63.2300,
      proPhone: '+5493534418212',
      summaryJob: 'Luminarias LED + revisión de tablero',
      priceLabor: 24500,
      insuranceFee: 1800,
      totalEscrow: 26300,
      pin: '7412',
      etaMin: 6,
      distanceKm: '0,8 km',
      trackingStep: 2
    },
    rating: 5,
    searchQuery: '',
    searchFilterCat: 'all',
    publicProId: 'pro-1',
    publicProTab: 'sobre',
    proPanel: {
      activeTab: 'resumen',
      guardia: true,
      urgStatus: 'pending',
      withdrawable: 118000,
      insuranceUploaded: false,
      profileName: 'Marcos R.',
      profileTrade: 'Electricista',
      profileBio: 'Electricista con 12 años de experiencia en instalaciones domiciliarias, tableros y luminarias LED. Paso presupuesto por escrito antes de empezar y dejo todo limpio.',
      profileZone: 'Villa María · hasta 8 km',
      profileHours: 'Lunes a sábado · 8 a 20 hs',
      warrantyMonths: 6,
      warrantyTerms: 'Mano de obra e instalación eléctrica sin costo de visita por fallas del trabajo.'
    },
    armarPedido: {
      cat: 'electricidad',
      trade: 'Electricidad',
      desc: '',
      mode: 'programado',
      when: 'Mañana por la tarde (14 a 18 hs)',
      address: 'Av. Sarmiento 1250, Villa María',
      photos: []
    },
    pendingQuotesOrderId: null,
    actividadTab: 'pedidos',
    misPedidosTab: 'activos',
    chatState: {
      threadKey: 'Marcos R.',
      perspective: 'client',
      attachOpen: false
    },
    reclamoState: {
      orderId: null,
      reason: 'El problema volvió a aparecer o no quedó resuelto',
      detail: '',
      pref: 'fix'
    },
    resenasFilter: 'all',
    cobrosSubTab: 'movimientos',
    clientesSubTab: 'clientes',
    solicitudesFilter: 'nuevas',
    calificarTags: ['Prolijo y limpio', 'Puntual'],
    ayudaSlug: 'custodia',
    avisos: [
      { id: 'av-1', unread: true, icon: 'quote', title: 'Marcos R. te envió un presupuesto', sub: 'Luminarias LED + térmica · $22.800 · Garantía 6 meses', time: 'Hace 12 min', targetScreen: 'presupuestos' },
      { id: 'av-2', unread: true, icon: 'pin', title: 'Recordatorio de custodia con PIN', sub: 'Nunca compartas tu PIN de 4 dígitos antes de revisar el trabajo terminado.', time: 'Hoy 10:15', targetScreen: 'garantia' },
      { id: 'av-3', unread: false, icon: 'chat', title: 'Nuevo mensaje de Sofía L.', sub: '"Llevo repuestos y disyuntor por si hace falta cambiarlo."', time: 'Ayer', targetScreen: 'chat' }
    ]
  };

  function getUserCoords() {
    if (typeof appState !== 'undefined' && appState.userLocation && appState.userLocation.lat && appState.userLocation.lng) {
      return {
        lat: Number(appState.userLocation.lat),
        lng: Number(appState.userLocation.lng),
        name: appState.userLocation.name || DEFAULT_CENTER.name
      };
    }
    return DEFAULT_CENTER;
  }

  function calcDistanceKm(lat1, lng1, lat2, lng2) {
    if (typeof calculateHaversineDistance === 'function') {
      return calculateHaversineDistance(lat1, lng1, lat2, lng2);
    }
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function parsePriceARS(priceHint) {
    const digits = String(priceHint || '').replace(/[^0-9]/g, '');
    return Number(digits) || 21000;
  }

  function formatARS(num) {
    return '$' + Number(num || 0).toLocaleString('es-AR');
  }

  function getInitials(name) {
    return String(name || 'PR').split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase();
  }

  function getProPlan(pro) {
    const planId = (pro && pro.proPlan) || (pro && pro.id === 'pro-1' && typeof getActiveUserPlan === 'function' ? getActiveUserPlan().id : 'basic');
    if (typeof getPlanConfig === 'function') return getPlanConfig(planId);
    return { id: planId || 'basic', badgeLabel: 'Verificado', badgeClass: 'sp-badge-mint', searchBoostRank: 1 };
  }

  function getProsWithDistance(cat) {
    const list = typeof PROFESSIONALS_DATA !== 'undefined' ? PROFESSIONALS_DATA : [];
    const u = getUserCoords();
    const filtered = (!cat || cat === 'all') ? list : list.filter(p => p.category === cat);
    const source = filtered.length > 0 ? filtered : list.slice(0, 3);
    return source.map(p => {
      const km = calcDistanceKm(u.lat, u.lng, p.lat || -32.4110, p.lng || -63.2420);
      const eta = Math.max(4, Math.round(km * 4.5));
      const plan = getProPlan(p);
      return {
        ...p,
        proPlan: plan.id,
        planRank: plan.searchBoostRank || 1,
        planBadgeLabel: plan.hasGoldBadge ? plan.badgeLabel : 'VERIFICADO',
        planBadgeClass: plan.badgeClass || 'sp-badge-mint',
        distKm: km,
        distLabel: `${km.toFixed(1).replace('.', ',')} km`,
        etaMin: eta,
        numericPrice: parsePriceARS(p.priceHint),
        initials: getInitials(p.name)
      };
    }).sort((a, b) => {
      if ((b.planRank || 1) !== (a.planRank || 1)) return (b.planRank || 1) - (a.planRank || 1);
      return a.distKm - b.distKm;
    });
  }

  function getFeaturedPros() {
    const all = getProsWithDistance('all');
    const marcos = all.find(p => p.id === 'pro-1');
    const sofia = all.find(p => p.id === 'pro-2');
    const third = all.find(p => p.id !== 'pro-1' && p.id !== 'pro-2');
    const out = [marcos, sofia, third].filter(Boolean);
    return out.length >= 3 ? out : all.slice(0, 3);
  }

  function safeFeedback() {
    if (typeof triggerHapticFeedback === 'function') triggerHapticFeedback();
    if (typeof playPop === 'function') playPop();
  }

  function inferTradeFromText(text) {
    const t = String(text || '').toLowerCase();
    if (/agua|canilla|cañ|plom|inodoro|bomba|filtr/.test(t)) return { name: 'Plomería', cat: 'plomeria' };
    if (/gas|estufa|calef|termotanque|horno|perdida de gas/.test(t)) return { name: 'Gasistas', cat: 'gas' };
    if (/cerradura|llave|puerta|traba|candado/.test(t)) return { name: 'Cerrajería', cat: 'cerrajeria' };
    if (/pint|pared|humedad|látex|latex|frente/.test(t)) return { name: 'Pintura', cat: 'pintura' };
    if (/albañ|revoque|piso|cerámic|paredón|ladrillo/.test(t)) return { name: 'Albañilería', cat: 'albanileria' };
    if (/aire|split|clima|frío|refriger/.test(t)) return { name: 'Aire Acond.', cat: 'aire' };
    return { name: 'Electricidad', cat: 'electricidad' };
  }

  function starsHtml(count, size) {
    const s = size || 14;
    let out = '';
    for (let i = 1; i <= 5; i++) {
      const filled = i <= Math.round(count);
      out += `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${filled ? '#F59E0B' : 'none'}" stroke="#F59E0B" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`;
    }
    return out;
  }

  function portfolioIconSvg(type, stroke) {
    if (type === 'bolt') return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>`;
    if (type === 'home') return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg>`;
    if (type === 'shield') return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>`;
    return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>`;
  }

  /* ========================================================================
     MAPAS REALES LEAFLET (VILLA MARÍA, CÓRDOBA)
     ======================================================================== */
  function addTileLayer(map) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19
    }).addTo(map);
  }

  function createUserIcon() {
    return L.divIcon({
      className: '',
      html: '<div class="sp-lf-user-pin"></div>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
  }

  function createProIcon(label, bg = '#F5A524') {
    return L.divIcon({
      className: '',
      html: `<div class="sp-lf-pro-pin" style="background:${bg};">${label}</div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    });
  }

  function createHomeIcon() {
    return L.divIcon({
      className: '',
      html: '<div class="sp-lf-home-pin"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l9 8h-3v9h-5v-6H11v6H6v-9H3l9-8z"/></svg></div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  }

  function renderUrgenteMap() {
    if (typeof L === 'undefined') return;
    const el = document.getElementById('sp-leaflet-urgente');
    if (!el || el.offsetParent === null) return;
    const u = getUserCoords();
    const pros = getProsWithDistance('all').slice(0, 5);
    const countEl = document.getElementById('sp-urgente-avail-count');
    if (countEl) countEl.textContent = `${pros.length} profesionales disponibles ahora`;

    if (!maps.urgente) {
      maps.urgente = L.map(el, { zoomControl: false, attributionControl: false }).setView([u.lat, u.lng], 13);
      addTileLayer(maps.urgente);
    } else {
      maps.urgente.setView([u.lat, u.lng], 13);
    }

    maps.urgenteMarkers.forEach(m => maps.urgente.removeLayer(m));
    maps.urgenteMarkers = [];

    const userMarker = L.marker([u.lat, u.lng], { icon: createUserIcon() }).addTo(maps.urgente).bindPopup('Tu ubicación');
    maps.urgenteMarkers.push(userMarker);

    pros.forEach(p => {
      const m = L.marker([p.lat || u.lat, p.lng || u.lng], { icon: createProIcon('⚡') })
        .addTo(maps.urgente)
        .bindPopup(`<strong>${p.name}</strong><br>${p.trade}<br>${p.distLabel} · ★ ${p.rating}`);
      maps.urgenteMarkers.push(m);
    });

    setTimeout(() => maps.urgente && maps.urgente.invalidateSize(), 120);
  }

  function renderSearchingMap(offers) {
    if (typeof L === 'undefined') return;
    const el = document.getElementById('sp-leaflet-searching');
    if (!el || el.offsetParent === null) return;
    const u = getUserCoords();

    if (!maps.searching) {
      maps.searching = L.map(el, { zoomControl: false, attributionControl: false }).setView([u.lat, u.lng], 13);
      addTileLayer(maps.searching);
    } else {
      maps.searching.setView([u.lat, u.lng], 13);
    }

    maps.searchingLayers.forEach(l => maps.searching.removeLayer(l));
    maps.searchingLayers = [];

    const outerCircle = L.circle([u.lat, u.lng], {
      radius: 2600,
      color: '#12795A',
      weight: 1.5,
      opacity: 0.3,
      fillColor: '#12795A',
      fillOpacity: 0.03
    }).addTo(maps.searching);

    const innerCircle = L.circle([u.lat, u.lng], {
      radius: 1300,
      color: '#12795A',
      weight: 1.5,
      opacity: 0.5,
      fillColor: '#12795A',
      fillOpacity: 0.08
    }).addTo(maps.searching);

    const userM = L.marker([u.lat, u.lng], { icon: createUserIcon() }).addTo(maps.searching).bindPopup('Tu domicilio');
    maps.searchingLayers.push(outerCircle, innerCircle, userM);

    const bounds = [[u.lat, u.lng]];
    offers.forEach(p => {
      const lat = p.lat || u.lat;
      const lng = p.lng || u.lng;
      bounds.push([lat, lng]);
      const m = L.marker([lat, lng], { icon: createProIcon(p.initials) })
        .addTo(maps.searching)
        .bindPopup(`<strong>${p.name}</strong><br>${formatARS(p.numericPrice)} · ${p.etaMin} min`);
      maps.searchingLayers.push(m);
    });

    if (bounds.length > 1) {
      maps.searching.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
    }
    setTimeout(() => maps.searching && maps.searching.invalidateSize(), 120);
  }

  function renderTrackingMap() {
    if (typeof L === 'undefined') return;
    const el = document.getElementById('sp-leaflet-tracking');
    if (!el || el.offsetParent === null) return;
    const u = getUserCoords();
    const o = state.activeOrder;
    const startLat = o.proLat || -32.3920;
    const startLng = o.proLng || -63.2300;

    const progressMap = { 1: 0.12, 2: 0.65, 3: 0.95, 4: 1.0 };
    const ratio = progressMap[o.trackingStep] || 0.65;
    const curLat = startLat + (u.lat - startLat) * ratio;
    const curLng = startLng + (u.lng - startLng) * ratio;

    if (!maps.tracking) {
      maps.tracking = L.map(el, { zoomControl: false, attributionControl: false }).setView([u.lat, u.lng], 14);
      addTileLayer(maps.tracking);
    }

    maps.trackingLayers.forEach(l => maps.tracking.removeLayer(l));
    maps.trackingLayers = [];

    const routeLine = L.polyline(
      [
        [startLat, startLng],
        [startLat, u.lng],
        [u.lat, u.lng]
      ],
      { color: '#12795A', weight: 4.5, dashArray: '4 10', opacity: 0.92 }
    ).addTo(maps.tracking);

    const homeM = L.marker([u.lat, u.lng], { icon: createHomeIcon() }).addTo(maps.tracking).bindPopup('Tu domicilio');
    const proM = L.marker([curLat, curLng], { icon: createProIcon(o.proInitials) })
      .addTo(maps.tracking)
      .bindPopup(`<strong>${o.proName}</strong><br>${o.proTrade}`);

    maps.trackingLayers.push(routeLine, homeM, proM);
    maps.tracking.fitBounds([[startLat, startLng], [u.lat, u.lng]], { padding: [50, 50], maxZoom: 15 });
    setTimeout(() => maps.tracking && maps.tracking.invalidateSize(), 120);
  }

  function refreshMaps() {
    renderHomeNearbyPros();
    if (state.currentScreen === 'home' && state.homeMode === 'urgente') renderUrgenteMap();
    if (state.currentScreen === 'urgent-searching') renderUrgentSearchingScreen();
    if (state.currentScreen === 'urgent-tracking') renderTrackingScreen();
    if (state.currentScreen === 'buscar') renderBuscarScreen();
  }

  /* ========================================================================
     HOME: PROFESIONALES CERCA TUYO (MÓVIL 2 + PC 3 TARJETAS)
     ======================================================================== */
  function renderHomeNearbyPros() {
    const list = document.getElementById('sp-home-nearby-list');
    if (!list) return;
    const pros = getFeaturedPros();
    const circleClasses = ['', 'green', 'amber'];
    list.innerHTML = pros.map((p, idx) => `
      <button type="button" class="sp-nearby-card${idx >= 2 ? ' sp-nearby-card-extra' : ''}" onclick="SademyPP.openPublicProProfile('${p.id}')">
        <div class="sp-nearby-card-top" style="display:flex;align-items:center;gap:12px;width:100%;">
          <div class="sp-av-circle ${circleClasses[idx] || ''}" style="width:52px;height:52px;font-size:17px;">${p.initials}</div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:16px;flex-wrap:wrap;">
              <span>${p.name}</span>
              <span class="${p.planBadgeClass || 'sp-badge-mint'} sp-mobile-only">${p.planBadgeLabel || 'VERIFICADO'}</span>
            </div>
            <div style="font-size:12.5px;color:#5B6670;font-weight:600;margin-top:2px;">
              ${p.trade.split(' ')[0]} · ${p.rating.toFixed(1).replace('.', ',')} · ${p.completedJobs || 38} trabajos
            </div>
          </div>
          <div class="sp-mobile-only" style="text-align:right;font-size:12px;font-weight:700;color:#12795A;flex-shrink:0;">${p.distLabel}</div>
        </div>
        <div class="sp-desktop-flex" style="margin-top:14px;gap:8px;flex-wrap:wrap;">
          <span class="${p.planBadgeClass || 'sp-badge-mint'}" style="font-size:11px;padding:4px 9px;">${p.planBadgeLabel || 'VERIFICADO'}</span>
          <span class="sp-badge-mint" style="font-size:11px;padding:4px 9px;background:#EFE9D3;color:#131B22;">${p.rating.toFixed(1).replace('.', ',')} · ${p.completedJobs || 38} trabajos · ${p.distLabel}</span>
        </div>
        <div class="sp-nearby-desc">${p.bio || 'Profesional matriculado disponible esta semana en Villa María.'}</div>
      </button>
    `).join('');
  }

  /* ========================================================================
     NAVEGACIÓN Y HEADER CONTEXTUAL PC
     ======================================================================== */
  function syncDesktopHeader(screenId) {
    const header = document.getElementById('sp-pc-header');
    const navLinks = document.getElementById('sp-pc-nav-links');
    const headDefault = document.getElementById('sp-pc-head-default');
    const headSearching = document.getElementById('sp-pc-head-searching');
    const headTracking = document.getElementById('sp-pc-head-tracking');
    const headCompleted = document.getElementById('sp-pc-head-completed');

    if (!header) return;
    const hideHeaderScreens = ['pro-panel', 'pro-retirar', 'pro-editar-perfil', 'pro-solicitud-estado'];
    header.classList.toggle('is-hidden', hideHeaderScreens.includes(screenId));

    const isContextualFlow = ['urgent-searching', 'urgent-tracking', 'completed'].includes(screenId);
    if (navLinks) navLinks.style.display = isContextualFlow ? 'none' : '';

    if (headDefault) headDefault.style.display = isContextualFlow ? 'none' : '';
    if (headSearching) headSearching.style.display = screenId === 'urgent-searching' ? 'flex' : 'none';
    if (headTracking) headTracking.style.display = screenId === 'urgent-tracking' ? 'flex' : 'none';
    if (headCompleted) headCompleted.style.display = screenId === 'completed' ? 'flex' : 'none';

    const ordersBtn = document.getElementById('sp-pc-orders-btn');
    const proBtn = document.getElementById('sp-pc-pro-btn');
    const adminBtn = document.getElementById('sp-pc-admin-btn');
    const loginBtn = document.getElementById('sp-pc-login-btn');
    const regBtn = document.getElementById('sp-pc-register-btn');
    const pcRoleBadge = document.getElementById('sp-pc-role-badge');
    const mobRolePill = document.getElementById('sp-mob-role-pill');
    const currentUser = typeof appState !== 'undefined' ? appState.currentUser : null;
    const role = typeof appState !== 'undefined' ? appState.currentRole : 'guest';
    const hasUser = Boolean(currentUser);
    const isPro = hasUser && (role === 'pro' || role === 'admin');
    const isAdmin = hasUser && role === 'admin' && Boolean(appState.authToken);
    const activePlan = typeof getActiveUserPlan === 'function' ? getActiveUserPlan() : { name: 'Plan Inicial', id: 'basic' };

    if (pcRoleBadge) {
      if (hasUser && !isContextualFlow) {
        pcRoleBadge.style.display = 'inline-flex';
        if (isAdmin) {
          pcRoleBadge.textContent = 'Admin HQ';
          pcRoleBadge.style.background = '#131B22';
          pcRoleBadge.style.color = '#F5A524';
        } else if (role === 'pro') {
          pcRoleBadge.textContent = `Trabajador · ${activePlan.name}`;
          pcRoleBadge.style.background = activePlan.id === 'basic' ? '#EFE9D3' : '#FFF3D6';
          pcRoleBadge.style.color = activePlan.id === 'basic' ? '#131B22' : '#8A5A00';
        } else {
          pcRoleBadge.textContent = 'Cliente';
          pcRoleBadge.style.background = '#DDF3EA';
          pcRoleBadge.style.color = '#0C5E45';
        }
      } else {
        pcRoleBadge.style.display = 'none';
      }
    }

    if (mobRolePill) {
      if (hasUser) {
        mobRolePill.style.display = 'inline-flex';
        if (role === 'pro') {
          mobRolePill.textContent = `Trabajador · ${activePlan.id === 'gold' ? 'PRO' : (activePlan.id === 'platinum' ? 'Empresa' : 'Inicial')}`;
          mobRolePill.style.background = '#FFF3D6';
          mobRolePill.style.color = '#8A5A00';
        } else if (role === 'admin') {
          mobRolePill.textContent = 'Admin';
          mobRolePill.style.background = '#131B22';
          mobRolePill.style.color = '#F5A524';
        } else {
          mobRolePill.textContent = 'Cliente';
          mobRolePill.style.background = '#DDF3EA';
          mobRolePill.style.color = '#0C5E45';
        }
      } else {
        mobRolePill.style.display = 'none';
      }
    }

    if (ordersBtn) ordersBtn.style.display = hasUser && !isContextualFlow ? 'inline-flex' : 'none';
    if (proBtn) proBtn.style.display = isPro && !isContextualFlow ? 'inline-flex' : 'none';
    if (adminBtn) adminBtn.style.display = isAdmin && !isContextualFlow ? 'inline-flex' : 'none';

    if (loginBtn) {
      loginBtn.textContent = hasUser ? currentUser.name : 'Iniciar sesión';
      loginBtn.onclick = hasUser ? () => switchBottomNav('cuenta') : () => openAuthModal('login');
    }
    if (regBtn) {
      if (hasUser) {
        regBtn.textContent = 'Mi cuenta';
        regBtn.onclick = () => switchBottomNav('cuenta');
      } else {
        regBtn.textContent = 'Registrarme';
        regBtn.onclick = () => openAuthModal('register');
      }
    }
  }

  function goScreen(screenId) {
    safeFeedback();
    if (screenId !== state.currentScreen && state.currentScreen !== 'pro-public') {
      state.previousScreen = state.currentScreen;
    }
    state.currentScreen = screenId;
    document.querySelectorAll('.sp-screen').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(`sp-screen-${screenId}`);
    if (target) target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' });

    syncDesktopHeader(screenId);

    if (screenId === 'home' && state.homeMode === 'urgente') renderUrgenteMap();
    if (screenId !== 'home' || state.homeMode !== 'programado') pauseMascotGreetIfOffscreen();
    if (screenId === 'schedule') renderScheduleScreen();
    if (screenId === 'urgent-searching') renderUrgentSearchingScreen();
    if (screenId === 'urgent-tracking') renderTrackingScreen();
    if (screenId === 'completed') renderCompletedScreen();
    if (screenId === 'buscar') {
      renderBuscarScreen();
      if (typeof syncMarketplaceFromServer === 'function') syncMarketplaceFromServer(true);
    }
    if (screenId === 'oficios') renderOficiosScreen();
    if (screenId === 'cuenta') renderCuentaScreen();
    if (screenId === 'pro-public') renderPublicProProfile();
    if (screenId === 'pro-panel') {
      renderProPanel();
      if (typeof syncMarketplaceFromServer === 'function') syncMarketplaceFromServer(true);
    }
    if (screenId === 'armar-pedido') renderArmarPedidoScreen();
    if (screenId === 'presupuestos') renderPresupuestosScreen();
    if (screenId === 'calificar') renderCalificarScreen();
    if (screenId === 'actividad') renderActividadScreen();
    if (screenId === 'mis-pedidos') renderMisPedidosScreen();
    if (screenId === 'chat') renderChatScreen();
    if (screenId === 'armar-presupuesto') updateQuoteBuildTotal();
    if (screenId === 'garantia') renderGarantiaScreen();
    if (screenId === 'reclamo-nuevo') renderReclamoNuevoScreen();
    if (screenId === 'reclamo-detalle') renderReclamoDetalleScreen();
    if (screenId === 'avisos') renderAvisosScreen();
    if (screenId === 'resenas') renderResenasScreen();
    if (screenId === 'direcciones') renderDireccionesScreen();
    if (screenId === 'medios-pago') renderMediosPagoScreen();
    if (screenId === 'ayuda') renderAyudaScreen();
    if (screenId === 'ayuda-articulo') renderAyudaArticleScreen();
    if (screenId === 'pro-retirar') renderProRetirarScreen();
    if (screenId === 'pro-editar-perfil') renderProEditPublicScreen();
  }

  function setHomeMode(mode) {
    safeFeedback();
    state.homeMode = mode;
    const paneProg = document.getElementById('sp-pane-programado');
    const paneUrg = document.getElementById('sp-pane-urgente');

    document.querySelectorAll('[data-sp-mode="programado"]').forEach(btn => {
      btn.className = 'sp-mode-tab' + (mode === 'programado' ? ' is-programado-active' : '');
    });
    document.querySelectorAll('[data-sp-mode="urgente"]').forEach(btn => {
      btn.className = 'sp-mode-tab' + (mode === 'urgente' ? ' is-urgente-active' : '');
    });

    if (mode === 'programado') {
      if (paneProg) paneProg.style.display = 'block';
      if (paneUrg) paneUrg.style.display = 'none';
      if (!mascotGreet.hasPlayedOnce) startInitialMascotGreet();
    } else {
      if (paneProg) paneProg.style.display = 'none';
      if (paneUrg) paneUrg.style.display = 'block';
      pauseMascotGreetIfOffscreen();
      renderUrgenteMap();
    }
  }

  function switchBottomNav(tab) {
    safeFeedback();
    state.activeNavTab = tab;
    document.querySelectorAll('.sp-nav-item, .sp-pc-links button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    try {
      const targetHash = tab === 'inicio' ? '#inicio' : `#${tab}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    } catch (_) {}
    if (tab === 'inicio') goScreen('home');
    else if (tab === 'buscar') goScreen('buscar');
    else if (tab === 'actividad') goScreen('actividad');
    else if (tab === 'oficios') goScreen('oficios');
    else if (tab === 'cuenta') goScreen('cuenta');
  }

  function goHowItWorks() {
    switchBottomNav('inicio');
    setHomeMode('programado');
    setTimeout(() => {
      const el = document.getElementById('sp-how-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  /* ========================================================================
     AGENDAR CITA (MÓVIL 3 & PC 3)
     ======================================================================== */
  function startScheduleFromHome(tradeName, tradeCat, proId) {
    const input = document.getElementById('sp-home-job-input');
    const typed = input ? input.value.trim() : '';
    if (typed) {
      state.jobDescription = typed;
      if (!tradeCat) {
        const inferred = inferTradeFromText(typed);
        tradeName = inferred.name;
        tradeCat = inferred.cat;
      }
    } else if (!state.jobDescription) {
      state.jobDescription = 'Colocar luminarias LED bajo alacena y revisar la térmica del tablero.';
    }

    if (tradeName) state.selectedTradeName = tradeName;
    if (tradeCat) state.selectedTradeCat = tradeCat;
    state.selectedScheduleProId = proId || null;
    goScreen('schedule');
  }

  function updateJobDescription(val) {
    state.jobDescription = val;
  }

  function handleSchedulePhotos(inputEl) {
    const files = Array.from(inputEl.files || []).slice(0, 4);
    const wrap = document.getElementById('sp-schedule-photo-thumbs');
    if (!wrap) return;
    if (files.length === 0) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }
    state.schedulePhotos = files.map(f => URL.createObjectURL(f));
    wrap.style.display = 'flex';
    wrap.innerHTML = state.schedulePhotos.map(url => `<img src="${url}" alt="Foto del trabajo" class="sp-photo-thumb">`).join('');
    if (typeof showToast === 'function') {
      showToast('Fotos adjuntadas', `${files.length} foto(s) sumadas para presupuestar con precisión.`);
    }
  }

  function selectEmergency(id, label, trade, btnEl) {
    safeFeedback();
    const catMap = { luz: 'electricidad', agua: 'plomeria', gas: 'gas', cerradura: 'cerrajeria' };
    state.selectedEmergency = { id, label, trade, cat: catMap[id] || 'electricidad' };
    document.querySelectorAll('.sp-prob-btn').forEach(c => c.classList.remove('selected'));
    if (btnEl) btnEl.classList.add('selected');
    const gasBanner = document.getElementById('sp-gas-safety-banner');
    if (gasBanner) gasBanner.style.display = id === 'gas' ? 'block' : 'none';
  }

  function startUrgentFlow() {
    const addrEl = document.getElementById('sp-urgente-address-input');
    if (addrEl && addrEl.value.trim()) {
      state.urgenteAddress = addrEl.value.trim();
    }
    goScreen('urgent-searching');
  }

  function renderScheduleScreen() {
    const sub = document.getElementById('sp-schedule-sub');
    const subDesk = document.getElementById('sp-schedule-sub-desk');
    const cityEl = document.getElementById('sp-city-label');
    const fullCity = cityEl ? cityEl.textContent : 'Villa María, Córdoba';
    const cityShort = fullCity.split(',')[0];
    if (sub) sub.textContent = `${state.selectedTradeName} · ${cityShort}`;
    if (subDesk) subDesk.textContent = `${state.selectedTradeName} · ${fullCity}`;

    const ta = document.getElementById('sp-schedule-job-textarea');
    if (ta && ta.value !== state.jobDescription) ta.value = state.jobDescription;

    const daysEl = document.getElementById('sp-days-container');
    if (daysEl) {
      daysEl.innerHTML = DAYS.map((d, idx) => `
        <button type="button" class="sp-day-pill ${idx === state.selectedDayIdx ? 'selected' : ''}" onclick="SademyPP.pickDay(${idx})">
          <span style="font-size:12px;font-weight:700;opacity:${idx === state.selectedDayIdx ? '0.92' : '0.72'};">${d.short}</span>
          <span style="font-size:21px;font-weight:800;">${d.num}</span>
        </button>
      `).join('');
    }

    const slotsEl = document.getElementById('sp-slots-container');
    if (slotsEl) {
      slotsEl.innerHTML = TIME_SLOTS.map(slot => `
        <button type="button" class="sp-slot-pill ${slot === state.selectedTimeSlot ? 'selected' : ''}" onclick="SademyPP.pickTime('${slot}')">
          ${slot}
        </button>
      `).join('');
    }

    const pros = getProsWithDistance(state.selectedTradeCat);
    if (!state.selectedScheduleProId || !pros.some(p => p.id === state.selectedScheduleProId)) {
      state.selectedScheduleProId = pros[0]?.id || 'pro-1';
    }

    const prosEl = document.getElementById('sp-schedule-pros');
    if (prosEl) {
      prosEl.innerHTML = pros.map((pro, idx) => `
        <button type="button" class="sp-pro-pick-card ${pro.id === state.selectedScheduleProId ? 'selected' : ''}" onclick="SademyPP.pickSchedulePro('${pro.id}')">
          <span class="sp-av-circle ${idx % 2 === 1 ? 'green' : ''}" style="width:52px;height:52px;font-size:16px;">${pro.initials}</span>
          <span style="flex:1;text-align:left;min-width:0;">
            <span style="display:block;font-weight:800;font-size:16px;">${pro.name}</span>
            <span style="display:block;font-size:12.5px;font-weight:600;color:#5B6670;margin-top:2px;">${pro.trade} · ${pro.rating.toFixed(1).replace('.', ',')} · a ${pro.distLabel}</span>
          </span>
          <span style="text-align:right;flex-shrink:0;">
            <span style="display:block;font-size:11px;font-weight:700;color:#5B6670;">Presupuesto</span>
            <span style="display:block;font-size:18px;font-weight:800;">${formatARS(pro.numericPrice)}</span>
          </span>
        </button>
      `).join('');
    }

    const pickedPro = pros.find(p => p.id === state.selectedScheduleProId) || pros[0];
    const pickedIdx = Math.max(0, pros.findIndex(p => p.id === pickedPro?.id));
    const labor = pickedPro ? pickedPro.numericPrice : 21000;
    const insurance = 1800;
    const total = labor + insurance;

    const laborEl = document.getElementById('sp-breakdown-labor');
    const insEl = document.getElementById('sp-breakdown-ins');
    const totalEl = document.getElementById('sp-breakdown-total');
    if (laborEl) laborEl.textContent = formatARS(labor);
    if (insEl) insEl.textContent = formatARS(insurance);
    if (totalEl) totalEl.textContent = formatARS(total);

    const day = DAYS[state.selectedDayIdx] || DAYS[1];
    const startHour = state.selectedTimeSlot.split('–')[0].trim();

    const sumAv = document.getElementById('sp-sum-pro-av');
    const sumName = document.getElementById('sp-sum-pro-name');
    const sumWhen = document.getElementById('sp-sum-pro-when');
    if (pickedPro) {
      if (sumAv) {
        sumAv.textContent = pickedPro.initials;
        sumAv.className = `sp-av-circle ${pickedIdx % 2 === 1 ? 'green' : ''}`;
      }
      if (sumName) sumName.textContent = pickedPro.name;
      if (sumWhen) sumWhen.textContent = `${day.full} ${day.num}, ${startHour} hs`;
    }

    const mobCta = document.getElementById('sp-schedule-confirm-mob');
    if (mobCta && pickedPro) {
      mobCta.textContent = `Confirmar con ${pickedPro.name} · ${day.full} ${day.num}, ${startHour} hs`;
    }
  }

  function pickDay(idx) {
    safeFeedback();
    state.selectedDayIdx = idx;
    renderScheduleScreen();
  }

  function pickTime(slot) {
    safeFeedback();
    state.selectedTimeSlot = slot;
    renderScheduleScreen();
  }

  function pickSchedulePro(proId) {
    safeFeedback();
    state.selectedScheduleProId = proId;
    renderScheduleScreen();
  }

  function generatePin() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function confirmScheduledOrder() {
    const pros = getProsWithDistance(state.selectedTradeCat);
    const pickedPro = pros.find(p => p.id === state.selectedScheduleProId) || pros[0];
    const insurance = 1800;
    const pin = generatePin();
    const total = pickedPro.numericPrice + insurance;

    state.activeOrder = {
      orderId: `ORD-2026-${Math.floor(100 + Math.random() * 900)}`,
      proId: pickedPro.id,
      proName: pickedPro.name,
      proInitials: pickedPro.initials,
      proInitialsClass: 'green',
      proTrade: pickedPro.trade,
      proBadge: pickedPro.certified ? 'VERIFICADO' : 'PRO',
      proSubtitle: `${pickedPro.matricula} · ${pickedPro.rating.toFixed(1).replace('.', ',')} (${pickedPro.reviewsCount} trabajos)`,
      proLat: pickedPro.lat,
      proLng: pickedPro.lng,
      proPhone: '+5493534418212',
      summaryJob: state.jobDescription.length > 44 ? state.jobDescription.slice(0, 44) + '...' : state.jobDescription,
      priceLabor: pickedPro.numericPrice,
      insuranceFee: insurance,
      totalEscrow: total,
      pin,
      etaMin: pickedPro.etaMin,
      distanceKm: pickedPro.distLabel,
      trackingStep: 2
    };

    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') {
      showToast('Cita confirmada en custodia', `${pickedPro.name} asignado · PIN de seguridad ${pin}.`);
    }
    persistOrderAndNotify({
      orderId: state.activeOrder.orderId,
      proId: pickedPro.id,
      title: state.jobDescription,
      category: state.selectedTradeCat,
      categoryName: state.selectedTradeName,
      proName: pickedPro.name,
      proTrade: pickedPro.trade,
      avatar: pickedPro.avatar,
      amount: total,
      pin,
      event: 'scheduled_confirmed'
    });
    goScreen('urgent-tracking');
  }

  /* ========================================================================
     URGENTE: BUSCANDO & TRACKING (MÓVIL 4-5 & PC 4-5)
     ======================================================================== */
  function renderUrgentSearchingScreen() {
    const pill = document.getElementById('sp-searching-pill-text');
    const pillDesk = document.getElementById('sp-searching-pill-text-desk');
    const addrDesk = document.getElementById('sp-searching-address-pill');
    const labelText = `Urgente · ${state.selectedEmergency.label}`;
    if (pill) pill.textContent = labelText;
    if (pillDesk) pillDesk.textContent = labelText;
    if (addrDesk) addrDesk.textContent = `Buscando los más cercanos a ${state.urgenteAddress.split(',')[0]}`;

    const offers = getProsWithDistance(state.selectedEmergency.cat).slice(0, 2);
    const titleEl = document.getElementById('sp-searching-count-title');
    if (titleEl) titleEl.textContent = `${offers.length} profesionales respondieron`;

    const listEl = document.getElementById('sp-searching-offers-list');
    if (listEl) {
      listEl.innerHTML = offers.map((pro, idx) => {
        if (idx === 0) {
          return `
            <div class="sp-offer-card highlighted">
              <div style="display:flex;align-items:center;gap:12px;">
                <div class="sp-av-circle" style="width:52px;height:52px;font-size:17px;">${pro.initials}</div>
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:17px;flex-wrap:wrap;">
                    <span>${pro.name}</span>
                    <span class="${pro.planBadgeClass || 'sp-badge-mint'}">${pro.planBadgeLabel || 'VERIFICADO'}</span>
                  </div>
                  <div style="font-size:12.5px;font-weight:600;color:#5B6670;margin-top:2px;">${pro.trade} · ${pro.rating.toFixed(1).replace('.', ',')} · ${pro.distLabel}</div>
                </div>
                <div style="text-align:right;flex-shrink:0;">
                  <div style="font-size:24px;font-weight:800;letter-spacing:-0.02em;line-height:1;">${pro.etaMin} min</div>
                  <div style="font-size:11.5px;font-weight:700;color:#5B6670;">llega en</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <div style="font-size:12.5px;font-weight:600;color:#5B6670;line-height:1.35;">
                  Presupuesto cerrado<br>
                  <b style="font-size:19px;color:#131B22;font-weight:800;">${formatARS(pro.numericPrice)}</b> con materiales
                </div>
                <button type="button" class="sp-btn-accept-amber" onclick="SademyPP.acceptUrgentOffer('${pro.id}')">Aceptar</button>
              </div>
            </div>
          `;
        }
        return `
          <div class="sp-offer-card" onclick="SademyPP.acceptUrgentOffer('${pro.id}')" style="cursor:pointer;flex-direction:row;align-items:center;gap:12px;">
            <div class="sp-av-circle green" style="width:52px;height:52px;font-size:17px;">${pro.initials}</div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:17px;flex-wrap:wrap;">
                <span>${pro.name}</span>
                <span class="sp-badge-mint">PRO</span>
              </div>
              <div style="font-size:12.5px;font-weight:600;color:#5B6670;margin-top:2px;">${pro.rating.toFixed(1).replace('.', ',')} · ${pro.distLabel} · <b style="color:#131B22;">${formatARS(pro.numericPrice)}</b></div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:24px;font-weight:800;letter-spacing:-0.02em;line-height:1;">${pro.etaMin} min</div>
              <div style="font-size:11.5px;font-weight:700;color:#5B6670;">llega en</div>
            </div>
            <button type="button" class="sp-pc-btn sp-desktop-flex" style="min-height:44px;font-size:14px;padding:0 18px;">Elegir</button>
          </div>
        `;
      }).join('');
    }

    renderSearchingMap(offers);
  }

  function acceptUrgentOffer(proId) {
    const pros = getProsWithDistance(state.selectedEmergency.cat);
    const pro = pros.find(p => p.id === proId) || pros[0];
    const insuranceFee = 1800;
    const totalEscrow = pro.numericPrice + insuranceFee;
    const pin = generatePin();

    state.activeOrder = {
      orderId: `ORD-2026-${Math.floor(100 + Math.random() * 900)}`,
      proId: pro.id,
      proName: pro.name,
      proInitials: pro.initials,
      proInitialsClass: pro.category === 'plomeria' ? 'green' : '',
      proTrade: pro.trade,
      proBadge: pro.certified ? 'VERIFICADO' : 'PRO',
      proSubtitle: `${pro.matricula} · ${pro.rating.toFixed(1).replace('.', ',')} (${pro.reviewsCount} trabajos)`,
      proLat: pro.lat,
      proLng: pro.lng,
      proPhone: '+5493534418212',
      summaryJob: `Urgente · ${state.selectedEmergency.label}`,
      priceLabor: pro.numericPrice,
      insuranceFee,
      totalEscrow,
      pin,
      etaMin: pro.etaMin,
      distanceKm: pro.distLabel,
      trackingStep: 2
    };

    if (typeof playSuccessChime === 'function') playSuccessChime();
    persistOrderAndNotify({
      orderId: state.activeOrder.orderId,
      proId: pro.id,
      title: `Urgente · ${state.selectedEmergency.label}`,
      category: state.selectedEmergency.cat,
      categoryName: state.selectedEmergency.trade || 'Servicio Urgente',
      proName: pro.name,
      proTrade: pro.trade,
      avatar: pro.avatar,
      amount: totalEscrow,
      pin,
      event: 'urgent_accepted'
    });
    goScreen('urgent-tracking');
  }

  function esc(val) {
    return typeof window.escapeHtml === 'function' ? window.escapeHtml(val) : String(val ?? '');
  }

  function persistOrderAndNotify(info) {
    try {
      const address = (document.getElementById('sp-city-label')?.textContent) || 'Villa María, Córdoba';
      const escrowCode = `ESCROW-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const newOrderObj = {
        id: info.orderId || `ORD-2026-${Math.floor(100 + Math.random() * 900)}`,
        clientId: (typeof appState !== 'undefined' && appState.currentUser?.id) || 'usr-client-001',
        clientName: (typeof appState !== 'undefined' && appState.currentUser?.name) || 'Cliente Sademy',
        proId: info.proId || null,
        title: info.title,
        category: info.category || 'electricidad',
        categoryName: info.categoryName || 'Electricidad',
        description: info.title,
        address,
        status: 'En custodia · Asignado',
        statusBadgeClass: 'badge-new',
        date: 'Hoy, ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) + ' hs',
        paid: true,
        completed: false,
        escrowCode,
        conformityPin: info.pin,
        pin: info.pin,
        totalEscrow: info.amount,
        amount: info.amount,
        hiredPro: {
          name: info.proName,
          trade: info.proTrade,
          price: info.amount,
          avatar: info.avatar || 'assets/marcos.jpg'
        },
        quotes: []
      };

      if (typeof appState !== 'undefined' && Array.isArray(appState.orders)) {
        appState.orders.unshift(newOrderObj);
        if (typeof saveAppState === 'function') saveAppState();
      }

      const headers = { 'Content-Type': 'application/json' };
      if (typeof appState !== 'undefined' && appState.authToken) {
        headers.Authorization = `Bearer ${appState.authToken}`;
      }
      fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify(newOrderObj)
      }).catch(() => {});

      const userPhone = localStorage.getItem('sademy_user_wa_phone');
      if (userPhone && window.SademyWhatsApp) {
        window.SademyWhatsApp.send({
          to: userPhone,
          message: `Sademy: ${info.proName} tomó tu pedido "${info.title}". Total en custodia: ${formatARS(info.amount)}. Tu PIN de conformidad es ${info.pin}.`,
          orderId: newOrderObj.id,
          event: info.event || 'order_confirmed'
        });
      }
    } catch (_) {}
  }

  function renderTrackingScreen() {
    const o = state.activeOrder;
    const firstName = o.proName.split(' ')[0];

    const stepSubtitles = {
      1: `${firstName} aceptó tu pedido`,
      2: `${firstName} va camino a tu casa`,
      3: `${firstName} llegó a tu domicilio`,
      4: `${firstName} está trabajando en tu hogar`
    };
    const stepEtas = {
      1: `Sale en ${o.etaMin + 2} min`,
      2: `Llega en ${o.etaMin} min`,
      3: 'En la puerta',
      4: 'Trabajo en curso'
    };

    const homePill = document.getElementById('sp-track-home-pill');
    if (homePill) homePill.textContent = `Tu casa · ${state.urgenteAddress.split(',')[0]}`;

    const statusLine = document.getElementById('sp-track-status-line');
    const etaLine = document.getElementById('sp-track-eta-line');
    const distLine = document.getElementById('sp-track-dist-line');
    const avatarEl = document.getElementById('sp-track-pro-avatar');
    const nameEl = document.getElementById('sp-track-pro-name');
    const badgeEl = document.getElementById('sp-track-pro-badge');
    const subEl = document.getElementById('sp-track-pro-sub');
    const pinEl = document.getElementById('sp-track-pin');
    const escrowEl = document.getElementById('sp-track-escrow');

    if (statusLine) statusLine.textContent = stepSubtitles[o.trackingStep] || stepSubtitles[2];
    if (etaLine) etaLine.textContent = stepEtas[o.trackingStep] || stepEtas[2];
    if (distLine) distLine.textContent = o.trackingStep >= 3 ? '0,0 km' : o.distanceKm;
    if (avatarEl) {
      avatarEl.textContent = o.proInitials;
      avatarEl.className = `sp-av-circle ${o.proInitialsClass}`;
    }
    if (nameEl) nameEl.textContent = o.proName;
    if (badgeEl) badgeEl.textContent = o.proBadge;
    if (subEl) subEl.textContent = o.proSubtitle;
    if (pinEl) pinEl.textContent = o.pin.split('').join(' ');
    if (escrowEl) escrowEl.textContent = formatARS(o.totalEscrow);

    for (let i = 1; i <= 4; i++) {
      const bar = document.getElementById(`sp-step-bar-${i}`);
      const lbl = document.getElementById(`sp-step-lbl-${i}`);
      if (bar) bar.classList.toggle('done', i <= o.trackingStep);
      if (lbl) lbl.classList.toggle('done', i <= o.trackingStep);
    }

    renderTrackingMap();
  }

  function setTrackingStep(step) {
    safeFeedback();
    state.activeOrder.trackingStep = step;
    renderTrackingScreen();
  }

  function openTrackChat() {
    openChatScreen(state.activeOrder.proName, 'client', state.activeOrder.orderId);
  }

  function callTrackedPro() {
    safeFeedback();
    const phone = state.activeOrder.proPhone || '+5493534418212';
    if (typeof showToast === 'function') {
      showToast('Llamando al profesional', `${state.activeOrder.proName} · ${phone}`);
    }
    window.location.href = `tel:${phone}`;
  }

  /* ========================================================================
     TRABAJO TERMINADO (MÓVIL 6 & PC 6)
     ======================================================================== */
  function renderCompletedScreen() {
    const o = state.activeOrder;
    const av = document.getElementById('sp-comp-avatar');
    const title = document.getElementById('sp-comp-pro-title');
    const sub = document.getElementById('sp-comp-job-sub');
    const amount = document.getElementById('sp-comp-amount');

    if (av) {
      av.textContent = o.proInitials;
      av.className = `sp-av-circle ${o.proInitialsClass}`;
    }
    if (title) title.textContent = `${o.proName} · ${o.proTrade}`;
    if (sub) sub.textContent = o.summaryJob;
    if (amount) amount.textContent = formatARS(o.totalEscrow);

    for (let i = 0; i < 4; i++) {
      const inp = document.getElementById(`sp-pin-digit-${i}`);
      if (inp) {
        inp.value = '';
        inp.classList.remove('is-last-active');
      }
    }
    const secretBanner = document.getElementById('sp-comp-pin-secret-banner');
    if (secretBanner) {
      secretBanner.style.display = 'none';
      secretBanner.textContent = '';
    }
    renderCompletedStars();
  }

  function toggleClientPinReveal() {
    safeFeedback();
    const banner = document.getElementById('sp-comp-pin-secret-banner');
    if (!banner) return;
    const isHidden = banner.style.display === 'none' || !banner.style.display;
    if (isHidden) {
      banner.style.display = 'block';
      banner.innerHTML = `Tu PIN de cliente para liberar este trabajo es: <strong style="letter-spacing:3px;font-size:14px;">${state.activeOrder.pin}</strong>`;
    } else {
      banner.style.display = 'none';
    }
  }

  function handlePinInput(idx, el) {
    const val = el.value.replace(/[^0-9]/g, '').slice(-1);
    el.value = val;
    if (val && idx < 3) {
      const next = document.getElementById(`sp-pin-digit-${idx + 1}`);
      if (next) next.focus();
    }
    document.querySelectorAll('.sp-pin-box-input').forEach((box, bIdx) => {
      box.classList.toggle('is-last-active', bIdx === idx || (idx === 3 && bIdx === 3));
    });
  }

  function handlePinKeydown(idx, e) {
    if (e.key === 'Backspace' && !e.target.value && idx > 0) {
      const prev = document.getElementById(`sp-pin-digit-${idx - 1}`);
      if (prev) prev.focus();
    }
  }

  function setRating(stars) {
    safeFeedback();
    state.rating = stars;
    renderCompletedStars();
  }

  function renderCompletedStars() {
    const row = document.getElementById('sp-stars-container');
    if (!row) return;
    row.innerHTML = [1, 2, 3, 4, 5].map(n => {
      const filled = n <= state.rating;
      return `
        <button type="button" class="sp-star-btn" onclick="SademyPP.setRating(${n})" aria-label="${n} estrellas">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="${filled ? '#F5A524' : '#EFE9D3'}" stroke="#131B22" stroke-width="1.6" stroke-linejoin="round">
            <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.2 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"></path>
          </svg>
        </button>
      `;
    }).join('');
  }

  function releaseEscrowAndReview() {
    let entered = '';
    for (let i = 0; i < 4; i++) {
      const inp = document.getElementById(`sp-pin-digit-${i}`);
      entered += (inp ? inp.value.trim() : '');
    }

    if (entered.length < 4) {
      if (typeof showToast === 'function') showToast('PIN incompleto', 'Ingresá los 4 dígitos de tu PIN de conformidad.');
      return;
    }

    if (entered !== state.activeOrder.pin) {
      if (typeof showToast === 'function') showToast('PIN incorrecto', 'El código ingresado no coincide. Revisá tu comprobante o tocá "Ver mi PIN".');
      return;
    }

    const reviewTextEl = document.getElementById('sp-completed-review-text');
    const comment = (reviewTextEl && reviewTextEl.value.trim()) || 'Servicio confirmado con PIN de seguridad.';

    if (typeof PROFESSIONALS_DATA !== 'undefined') {
      const pro = PROFESSIONALS_DATA.find(p => p.id === state.activeOrder.proId);
      if (pro) {
        const totalReviews = (pro.reviewsCount || 10) + 1;
        pro.rating = Number((((pro.rating || 4.8) * (totalReviews - 1) + state.rating) / totalReviews).toFixed(2));
        pro.reviewsCount = totalReviews;
        pro.completedJobs = (pro.completedJobs || 10) + 1;
      }
    }

    if (typeof appState !== 'undefined' && Array.isArray(appState.orders)) {
      const ord = appState.orders.find(o => o.id === state.activeOrder.orderId);
      if (ord) {
        ord.completed = true;
        ord.status = 'Finalizado con éxito';
        ord.statusBadgeClass = 'badge-completed';
        ord.review = { stars: state.rating, comment };
      }
      if (typeof saveAppState === 'function') saveAppState();
    }

    // Persistir liberación Escrow + reseña en servidor
    fetch('/api/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(typeof appState !== 'undefined' && appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify({
        action: 'release-escrow',
        orderId: state.activeOrder.orderId,
        pin: entered,
        amount: state.activeOrder.totalEscrow,
        proId: state.activeOrder.proId,
        proPlan: typeof getActiveCommissionRate === 'function' ? undefined : 'basic',
        rating: state.rating,
        comment
      })
    }).catch(() => {});

    if (typeof triggerHapticFeedback === 'function') triggerHapticFeedback();
    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') {
      showToast(
        '¡Pago liberado y reseña publicada!',
        `${formatARS(state.activeOrder.totalEscrow)} acreditados a ${state.activeOrder.proName} (${state.rating}★).`
      );
    }

    const userPhone = localStorage.getItem('sademy_user_wa_phone');
    if (userPhone && window.SademyWhatsApp) {
      window.SademyWhatsApp.send({
        to: userPhone,
        message: `Sademy: Liberaste ${formatARS(state.activeOrder.totalEscrow)} a ${state.activeOrder.proName} con PIN ${state.activeOrder.pin}. ¡Gracias por calificar con ${state.rating} estrellas!`,
        orderId: state.activeOrder.orderId,
        event: 'escrow_released'
      });
    }

    setTimeout(() => {
      switchBottomNav('inicio');
      setHomeMode('programado');
    }, 900);
  }

  function openOrderDispute() {
    openReportProblem(state.activeOrder.orderId);
  }

  /* ========================================================================
     PERFIL PÚBLICO DEL PROFESIONAL (MÓVIL 7 & 8 + PC 8)
     ======================================================================== */
  function openPublicProProfile(proId, initialTab) {
    state.publicProId = proId || 'pro-1';
    state.publicProTab = initialTab || 'sobre';
    goScreen('pro-public');
  }

  function goBackFromProProfile() {
    const fallback = ['home', 'buscar', 'oficios', 'schedule', 'pro-panel'].includes(state.previousScreen)
      ? state.previousScreen
      : 'home';
    goScreen(fallback);
  }

  function switchPublicProTab(tab) {
    safeFeedback();
    state.publicProTab = tab;
    renderPublicProTabsVisibility();
  }

  function renderPublicProTabsVisibility() {
    const tab = state.publicProTab || 'sobre';
    document.querySelectorAll('.sp-pub-tab').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.pubTab === tab);
    });

    const isMobile = window.innerWidth < 768;
    const heroWrap = document.getElementById('sp-pub-hero-wrap');
    const pSobre = document.getElementById('sp-pub-panel-sobre');
    const pTrabajos = document.getElementById('sp-pub-panel-trabajos');
    const pResenas = document.getElementById('sp-pub-panel-resenas');

    if (!isMobile) {
      if (heroWrap) heroWrap.style.display = 'block';
      if (pSobre) pSobre.style.display = 'flex';
      if (pTrabajos) pTrabajos.style.display = 'block';
      if (pResenas) pResenas.style.display = 'block';
      return;
    }

    if (tab === 'sobre') {
      if (heroWrap) heroWrap.style.display = 'block';
      if (pSobre) pSobre.style.display = 'flex';
      if (pTrabajos) pTrabajos.style.display = 'none';
      if (pResenas) pResenas.style.display = 'none';
    } else if (tab === 'trabajos') {
      // Móvil 8 (07): Trabajos realizados + Reseñas debajo
      if (heroWrap) heroWrap.style.display = 'none';
      if (pSobre) pSobre.style.display = 'none';
      if (pTrabajos) pTrabajos.style.display = 'block';
      if (pResenas) pResenas.style.display = 'block';
    } else {
      if (heroWrap) heroWrap.style.display = 'none';
      if (pSobre) pSobre.style.display = 'none';
      if (pTrabajos) pTrabajos.style.display = 'none';
      if (pResenas) pResenas.style.display = 'block';
    }
  }

  function renderPublicProProfile() {
    const list = typeof PROFESSIONALS_DATA !== 'undefined' ? PROFESSIONALS_DATA : [];
    const pro = list.find(p => p.id === state.publicProId) || list[0] || {
      id: 'pro-1',
      name: 'Marcos R.',
      trade: 'Electricista matriculado',
      category: 'electricidad',
      matricula: 'COPIME #4829',
      rating: 4.9,
      reviewsCount: 38,
      completedJobs: 38,
      responseTime: '15 min',
      zone: 'Villa María · hasta 8 km',
      city: 'Villa María, Córdoba',
      bio: 'Electricista con 12 años de experiencia en instalaciones domiciliarias, tableros y luminarias LED. Paso presupuesto por escrito antes de empezar y dejo todo limpio.',
      skills: ['Instalación de luz', 'Tableros y térmicas', 'Tomacorrientes', 'Luminarias LED', 'Urgencias eléctricas']
    };

    const ini = getInitials(pro.name);
    const ratingStr = Number(pro.rating || 4.9).toFixed(1).replace('.', ',');
    const reviewsCount = pro.reviewsCount || 31;
    const jobsCount = pro.completedJobs || reviewsCount;
    const respClean = String(pro.responseTime || '15 min').replace('< ', '');

    const mobTitle = document.getElementById('sp-pub-mob-title');
    if (mobTitle) mobTitle.textContent = state.publicProTab === 'trabajos' ? pro.name : 'Perfil';

    const bc = document.getElementById('sp-pub-breadcrumb');
    if (bc) bc.innerHTML = `Profesionales › ${pro.trade.split(' ')[0]} › <b style="color:#131B22;">${pro.name}</b>`;

    const av = document.getElementById('sp-pub-avatar');
    if (av) av.textContent = ini;

    const nm = document.getElementById('sp-pub-name');
    if (nm) nm.textContent = pro.name;

    const badgeEl = document.getElementById('sp-pub-badge');
    if (badgeEl) {
      const pInfo = getProPlan(pro);
      badgeEl.className = pInfo.badgeClass || 'sp-badge-mint';
      badgeEl.textContent = pInfo.hasGoldBadge ? pInfo.badgeLabel.toUpperCase() : 'VERIFICADO';
    }

    const tr = document.getElementById('sp-pub-trade');
    if (tr) tr.textContent = pro.trade;

    const loc = document.getElementById('sp-pub-location');
    if (loc) loc.textContent = pro.city || 'Villa María, Córdoba';

    const inlRat = document.getElementById('sp-pub-inline-rating');
    if (inlRat) inlRat.innerHTML = `${starsHtml(pro.rating || 4.9, 15)} <b style="color:#131B22;">${ratingStr}</b> (${reviewsCount} reseñas)`;

    const sRat = document.getElementById('sp-pub-stat-rating');
    const sJobs = document.getElementById('sp-pub-stat-jobs');
    const sResp = document.getElementById('sp-pub-stat-resp');
    if (sRat) sRat.textContent = `${ratingStr} ★`;
    if (sJobs) sJobs.textContent = String(jobsCount);
    if (sResp) sResp.textContent = respClean;

    const bio = document.getElementById('sp-pub-bio');
    if (bio) bio.textContent = pro.bio;

    const skills = document.getElementById('sp-pub-skills');
    if (skills) {
      const skList = pro.skills || ['Instalación de luz', 'Tableros y térmicas', 'Urgencias'];
      skills.innerHTML = skList.map(s => `<span class="sp-chip">${s}</span>`).join('');
    }

    const matText = pro.matricula ? `Matrícula ${pro.matricula} vigente` : 'Matrícula profesional vigente';
    const mobMat = document.getElementById('sp-pub-mob-matricula');
    const deskMat = document.getElementById('sp-pub-desk-matricula');
    if (mobMat) mobMat.textContent = matText;
    if (deskMat) deskMat.textContent = matText;

    const ctaTitle = document.getElementById('sp-pub-cta-title');
    if (ctaTitle) ctaTitle.textContent = `Pedile un presupuesto a ${pro.name.split(' ')[0]}`;

    const respHint = document.getElementById('sp-pub-resp-hint');
    if (respHint) respHint.textContent = `Suele responder en unos ${respClean}`;

    const zoneText = document.getElementById('sp-pub-zone-text');
    if (zoneText) zoneText.textContent = pro.zone ? `${pro.zone} · hasta 8 km` : 'Villa María · hasta 8 km';

    const jTot = document.getElementById('sp-pub-jobs-total');
    if (jTot) jTot.textContent = `${jobsCount} en total`;

    const gal = document.getElementById('sp-pub-portfolio');
    if (gal) {
      gal.innerHTML = DEFAULT_PORTFOLIO.map(item => `
        <div class="sp-gal-item">
          <div class="sp-gal-thumb" style="background:${item.bg};">${portfolioIconSvg(item.icon, item.stroke)}</div>
          <div style="margin:8px 4px 2px;font-size:13px;font-weight:800;line-height:1.25;">${item.title}</div>
          <div style="margin:0 4px 4px;font-size:11.5px;color:#5B6670;font-weight:600;">${item.date}</div>
        </div>
      `).join('');
    }

    const rAll = document.getElementById('sp-pub-reviews-all');
    const rBig = document.getElementById('sp-pub-rating-big');
    const rStars = document.getElementById('sp-pub-rating-stars');
    const rCount = document.getElementById('sp-pub-rating-count');
    if (rAll) rAll.textContent = `Ver las ${reviewsCount}`;
    if (rBig) rBig.textContent = ratingStr;
    if (rStars) rStars.innerHTML = starsHtml(pro.rating || 4.9, 15);
    if (rCount) rCount.textContent = `${reviewsCount} reseñas`;

    const rList = document.getElementById('sp-pub-reviews-list');
    if (rList) {
      const liveRevs = Array.isArray(pro.reviewsList) ? pro.reviewsList.map(r => ({
        ini: getInitials(r.author || 'CL'),
        name: esc(r.author || 'Cliente Sademy'),
        meta: esc(r.date || 'Reciente'),
        stars: Number(r.rating || 5),
        text: esc(r.text || 'Servicio verificado con PIN.')
      })) : [];
      const mergedRevs = [...liveRevs, ...DEFAULT_REVIEWS];
      rList.innerHTML = mergedRevs.map(rev => `
        <div style="display:flex;align-items:flex-start;gap:14px;padding:16px 0;border-top:1px solid #EFE9D3;">
          <div class="sp-av-circle green" style="width:40px;height:40px;font-size:13px;">${rev.ini}</div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <b style="font-size:15px;">${rev.name}</b>
              <span style="display:flex;">${starsHtml(rev.stars, 13)}</span>
            </div>
            <div style="font-size:12px;color:#5B6670;font-weight:600;margin-top:1px;">${rev.meta}</div>
            <p style="margin:8px 0 0;font-size:14.5px;line-height:1.5;font-weight:500;color:#131B22;">${rev.text}</p>
          </div>
        </div>
      `).join('');
    }

    renderPublicProTabsVisibility();
  }

  function bookPublicPro(mode) {
    const list = typeof PROFESSIONALS_DATA !== 'undefined' ? PROFESSIONALS_DATA : [];
    const pro = list.find(p => p.id === state.publicProId) || list[0];
    if (!pro) return;
    if (mode === 'urgente') {
      state.selectedEmergency = { id: 'custom', label: pro.trade.split(' ')[0], trade: pro.trade, cat: pro.category };
      goScreen('urgent-searching');
      return;
    }
    startScheduleFromHome(pro.trade, pro.category, pro.id);
  }

  function shareProProfile() {
    safeFeedback();
    if (navigator.share) {
      navigator.share({ title: 'Sademy · Profesional Verificado', url: window.location.href }).catch(() => {});
    } else if (typeof showToast === 'function') {
      showToast('Enlace copiado', 'Podés compartir este perfil verificado de Sademy.');
    }
  }

  /* ========================================================================
     PANEL & MI PERFIL DEL PROFESIONAL (MÓVIL 9 + PC 7 + PC 9 + PLANES)
     ======================================================================== */
  function getActiveProPlanData() {
    if (typeof getActiveUserPlan === 'function') return getActiveUserPlan();
    return {
      id: 'gold',
      name: 'PRO Destacado',
      badgeLabel: 'PRO Destacado',
      badgeClass: 'sp-badge-gold',
      monthlyPrice: 14500,
      annualMonthlyPrice: 11600,
      annualTotalPrice: 139200,
      commissionPercent: 8,
      commissionRate: 0.08,
      maxQuotesPerMonth: null,
      payoutSlaLabel: '2 hs hábiles (prioritario)',
      hasGoldBadge: true,
      priorityWhatsApp: true,
      toolInsuranceArs: 200000,
      toolInsuranceLabel: 'Seguro herramientas hasta $200.000',
      teamLimit: 1,
      arcaInvoicing: false,
      b2bTenders: false,
      vipSupport: false
    };
  }

  function getProTeamMembers() {
    if (typeof appState !== 'undefined' && appState.currentUser && Array.isArray(appState.currentUser.proTeamMembers)) {
      return appState.currentUser.proTeamMembers;
    }
    if (typeof appState !== 'undefined' && Array.isArray(appState.proTeamMembers)) {
      return appState.proTeamMembers;
    }
    return [];
  }

  function setProTeamMembers(members) {
    if (typeof appState === 'undefined') return;
    appState.proTeamMembers = members;
    if (appState.currentUser) appState.currentUser.proTeamMembers = members;
    if (typeof saveAppState === 'function') saveAppState();
  }

  function getSubmittedB2BBids() {
    if (typeof appState !== 'undefined' && Array.isArray(appState.b2bBids)) return appState.b2bBids;
    return [];
  }

  function openProPanel(initialTab) {
    const user = typeof appState !== 'undefined' ? appState.currentUser : null;
    const role = typeof appState !== 'undefined' ? appState.currentRole : 'guest';
    if (!user) {
      if (typeof showToast === 'function') {
        showToast('Acceso Profesional', 'Iniciá sesión con tu cuenta profesional para entrar a tu panel.');
      }
      if (typeof openAuthModal === 'function') openAuthModal('login');
      return;
    }
    if (role !== 'pro' && role !== 'admin') {
      if (typeof showToast === 'function') {
        showToast('Cuenta de Cliente', 'El panel profesional es exclusivo para prestadores verificados. Podés registrarte gratis en "Ofrezco Servicios".');
      }
      if (typeof openAuthModal === 'function') {
        openAuthModal('register');
        if (typeof switchRegisterRole === 'function') switchRegisterRole('pro');
      }
      return;
    }
    state.proPanel.activeTab = initialTab || 'resumen';
    goScreen('pro-panel');
  }

  function openOwnPublicProProfile() {
    const user = typeof appState !== 'undefined' ? appState.currentUser : null;
    const list = typeof PROFESSIONALS_DATA !== 'undefined' ? PROFESSIONALS_DATA : [];
    const match = user && list.find(p =>
      (p.email && user.email && p.email.toLowerCase() === user.email.toLowerCase()) ||
      (user.name && p.name && p.name.toLowerCase() === user.name.toLowerCase())
    );
    openPublicProProfile(match ? match.id : 'pro-1');
  }

  function switchProTab(tab) {
    safeFeedback();
    state.proPanel.activeTab = tab || 'resumen';
    renderProPanel();
  }

  function togglePriorityWhatsAppAlerts() {
    safeFeedback();
    const plan = getActiveProPlanData();
    if (!plan.priorityWhatsApp) {
      if (typeof showToast === 'function') {
        showToast('Función PRO Destacado', 'Activá PRO Destacado para recibir alertas instantáneas prioritarias por WhatsApp.');
      }
      switchProTab('suscripcion');
      return;
    }
    const next = !(typeof appState !== 'undefined' && appState.currentUser && appState.currentUser.priorityWhatsAppAlerts === false ? false : true);
    const toggled = typeof appState !== 'undefined' && appState.currentUser ? !appState.currentUser.priorityWhatsAppAlerts : !state.proPanel.priorityWa;
    if (typeof appState !== 'undefined' && appState.currentUser) {
      appState.currentUser.priorityWhatsAppAlerts = toggled;
      if (typeof saveAppState === 'function') saveAppState();
    }
    state.proPanel.priorityWa = toggled;
    fetch('/api/professionals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
        email: typeof appState !== 'undefined' ? appState.currentUser?.email : null,
        priorityWhatsAppAlerts: toggled
      })
    }).catch(() => {});
    renderProPanel();
    if (typeof showToast === 'function') {
      showToast(toggled ? 'WhatsApp Prioritario Activado' : 'WhatsApp Prioritario Pausado', toggled ? 'Vas a recibir alertas antes que los planes gratuitos.' : 'Pausaste temporalmente tus alertas prioritarias.');
    }
  }

  async function sendPriorityWhatsAppTest() {
    safeFeedback();
    const plan = getActiveProPlanData();
    if (!plan.priorityWhatsApp) {
      switchProTab('suscripcion');
      return;
    }
    const phone = localStorage.getItem('sademy_user_wa_phone') || '5493534000000';
    if (window.SademyWhatsApp) {
      const res = await window.SademyWhatsApp.send({
        to: phone,
        templateName: '3p_direct_integration_test_template',
        languageCode: 'en_US',
        event: 'pro_priority_alert'
      });
      if (typeof showToast === 'function') {
        showToast(res.success ? 'Alerta prioritaria enviada' : 'WhatsApp Cloud API', res.success ? `Alerta prioritaria enviada a +${res.to}.` : (res.error || 'Configurá tu número en Cuenta para probar envío real.'));
      }
    }
  }

  async function addProTeamMember() {
    safeFeedback();
    const plan = getActiveProPlanData();
    if (plan.teamLimit <= 1) {
      switchProTab('suscripcion');
      return;
    }
    const members = getProTeamMembers();
    if (members.length >= plan.teamLimit) {
      if (typeof showToast === 'function') showToast('Límite de cuadrilla', `Tu plan permite hasta ${plan.teamLimit} operarios matriculados.`);
      return;
    }
    const name = document.getElementById('sp-team-name')?.value.trim();
    const dni = document.getElementById('sp-team-dni')?.value.trim();
    const matricula = document.getElementById('sp-team-matricula')?.value.trim() || 'MAT-EN-TRAMITE';
    const specialty = document.getElementById('sp-team-specialty')?.value.trim() || 'Operario Técnico';
    if (!name || !dni) {
      if (typeof showToast === 'function') showToast('Campos obligatorios', 'Ingresá nombre y DNI del operario.');
      return;
    }
    let created = { id: `op-${Date.now().toString(36)}`, name, dni, matricula, specialty, verified: true };
    try {
      const res = await fetch('/api/professionals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'team-add',
          userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
          email: typeof appState !== 'undefined' ? appState.currentUser?.email : null,
          proPlan: plan.id,
          member: created
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.teamMembers)) {
          setProTeamMembers(data.teamMembers);
          renderProPanel();
          if (typeof playSuccessChime === 'function') playSuccessChime();
          if (typeof showToast === 'function') showToast('Operario sumado', `${name} ya integra tu cuadrilla verificada.`);
          return;
        }
      }
    } catch (_) {}
    setProTeamMembers([...members, created]);
    renderProPanel();
    if (typeof showToast === 'function') showToast('Operario sumado', `${name} ya integra tu cuadrilla (${members.length + 1}/${plan.teamLimit}).`);
  }

  async function removeProTeamMember(memberId) {
    safeFeedback();
    const next = getProTeamMembers().filter(m => m.id !== memberId);
    setProTeamMembers(next);
    try {
      await fetch('/api/professionals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'team-remove',
          memberId,
          userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
          email: typeof appState !== 'undefined' ? appState.currentUser?.email : null
        })
      });
    } catch (_) {}
    renderProPanel();
    if (typeof showToast === 'function') showToast('Cuadrilla actualizada', 'Operario desvinculado de tu equipo.');
  }

  async function submitB2BBid(tenderId, tenderTitle, defaultBudget) {
    safeFeedback();
    const plan = getActiveProPlanData();
    if (!plan.b2bTenders) {
      switchProTab('suscripcion');
      return;
    }
    const existing = getSubmittedB2BBids();
    if (existing.some(b => b.tenderId === tenderId)) {
      if (typeof showToast === 'function') showToast('Propuesta ya enviada', 'El consorcio ya recibió tu oferta para esta licitación.');
      return;
    }
    const bid = {
      id: `BID-${Date.now().toString(36).toUpperCase()}`,
      tenderId,
      tenderTitle,
      budget: defaultBudget,
      createdAt: new Date().toLocaleDateString('es-AR')
    };
    try {
      await fetch('/api/enterprise/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit-bid',
          tenderId,
          tenderTitle,
          budget: defaultBudget,
          proPlan: plan.id,
          userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
          proName: typeof appState !== 'undefined' ? appState.currentUser?.name : 'Marcos R.'
        })
      });
    } catch (_) {}
    if (typeof appState !== 'undefined') {
      if (!Array.isArray(appState.b2bBids)) appState.b2bBids = [];
      appState.b2bBids.unshift(bid);
      if (typeof saveAppState === 'function') saveAppState();
    }
    renderProPanel();
    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') showToast('Licitación B2B postulada', `Enviaste propuesta corporativa por ${formatARS(defaultBudget)} (${tenderTitle}).`);
  }

  function renderProSolicitudesSubview(plan, usedQuotes) {
    const el = document.getElementById('sp-pro-view-solicitudes');
    if (!el) return;
    const quotaPercent = plan.maxQuotesPerMonth ? Math.min(100, Math.round((usedQuotes / plan.maxQuotesPerMonth) * 100)) : 100;
    const waActive = plan.priorityWhatsApp && (typeof appState === 'undefined' || appState.currentUser?.priorityWhatsAppAlerts !== false);
    const allOrders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const filt = state.solicitudesFilter || 'nuevas';
    const filteredOrders = allOrders.filter(o => {
      if (filt === 'terminados') return Boolean(o.completed || o.cancelled);
      if (filt === 'encurso') return !o.completed && !o.cancelled && (o.paid || String(o.status || '').toLowerCase().includes('camino') || String(o.status || '').toLowerCase().includes('confirm'));
      return !o.completed && !o.cancelled;
    });

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-top:8px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:#5B6670;">Bandeja de Oportunidades · Comisión actual ${plan.commissionPercent}%</div>
          <h1 style="margin:4px 0 0;font-size:30px;letter-spacing:-0.03em;font-weight:800;">Solicitudes</h1>
        </div>
        <div class="sp-seg-pills">
          <button type="button" class="sp-seg-pill ${filt === 'nuevas' ? 'active' : ''}" onclick="SademyPP.setSolicitudesFilter('nuevas')">Nuevas</button>
          <button type="button" class="sp-seg-pill ${filt === 'encurso' ? 'active' : ''}" onclick="SademyPP.setSolicitudesFilter('encurso')">En curso</button>
          <button type="button" class="sp-seg-pill ${filt === 'terminados' ? 'active' : ''}" onclick="SademyPP.setSolicitudesFilter('terminados')">Terminados</button>
        </div>
      </div>

      <div class="sp-pro-box" style="margin-top:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:800;font-size:16px;">Cuota mensual de presupuestos</div>
            <div style="font-size:13px;color:#5B6670;font-weight:600;margin-top:2px;">
              ${plan.maxQuotesPerMonth === null ? `Tenés <strong>presupuestos ilimitados</strong> en tu plan ${plan.name}.` : `Usaste <strong>${usedQuotes} de ${plan.maxQuotesPerMonth} presupuestos</strong> incluidos en ${plan.name}.`}
            </div>
          </div>
          ${plan.maxQuotesPerMonth !== null ? `<button type="button" class="sp-pc-btn verde" style="min-height:40px;font-size:13px;" onclick="SademyPP.switchProTab('suscripcion')">Pasar a ilimitados →</button>` : '<span class="sp-badge-mint">ILIMITADOS</span>'}
        </div>
        <div class="sp-rating-bar" style="margin-top:10px;height:8px;display:block;"><i style="width:${quotaPercent}%;background:${plan.maxQuotesPerMonth && usedQuotes >= plan.maxQuotesPerMonth ? '#DC2626' : '#12795A'}"></i></div>
      </div>

      <div class="sp-pro-box" style="margin-top:14px;${plan.priorityWhatsApp ? 'border-color:#12795A;background:#F5FCF9;' : 'background:#FFF9EB;border-style:dashed;border-color:#F5A524;'}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:800;font-size:16px;">Alertas instantáneas prioritarias por WhatsApp</div>
            <div style="font-size:13px;color:#5B6670;font-weight:600;margin-top:2px;">
              ${plan.priorityWhatsApp ? 'Recibís pedidos urgentes y programados segundos antes que los perfiles gratuitos.' : 'Exclusivo de PRO Destacado y Cuadrilla & Empresas.'}
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${plan.priorityWhatsApp ? `
              <button type="button" class="sp-pc-btn" style="min-height:38px;font-size:12.5px;" onclick="SademyPP.togglePriorityWhatsAppAlerts()">${waActive ? 'Activas ✓ (Pausar)' : 'Activar alertas'}</button>
              <button type="button" class="sp-pc-btn verde" style="min-height:38px;font-size:12.5px;" onclick="SademyPP.sendPriorityWhatsAppTest()">Enviar prueba WA</button>
            ` : `
              <button type="button" class="sp-pc-btn" style="background:#131B22;color:#fff;min-height:38px;font-size:12.5px;" onclick="SademyPP.switchProTab('suscripcion')">Desbloquear en PRO →</button>
            `}
          </div>
        </div>
      </div>

      <div class="sp-pro-box" style="margin-top:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h2 style="margin:0;font-size:19px;font-weight:800;">Pedidos en tu zona (${filteredOrders.length})</h2>
          <button type="button" class="sp-sec-link" style="font-size:12.5px;" onclick="SademyPP.openChatScreen('Cliente · Sofía P.', 'pro')">Abrir Chat Pro →</button>
        </div>
        ${filteredOrders.length === 0 ? '<div style="font-size:13.5px;color:#5B6670;">No hay pedidos en esta categoría por ahora.</div>' : filteredOrders.slice(0, 8).map((o, idx) => `
          <div class="sp-pro-row ${idx === 0 ? 'first' : ''}" style="flex-wrap:wrap;gap:10px;">
            <div style="flex:1 1 240px;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-weight:800;font-size:15px;">${esc(o.title)}</span>
                <span class="${o.mode === 'urgente' ? 'sp-badge-amber-soft' : 'sp-badge-mint'}">${o.mode === 'urgente' ? '⚡ Urgente' : esc(o.status || 'Abierto')}</span>
              </div>
              <div style="font-size:12.5px;color:#5B6670;font-weight:600;margin-top:2px;">${esc(o.address || 'Villa María')} · ${esc(o.clientName || 'Vecino Sademy')}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${!o.completed && !o.cancelled ? `
                <button type="button" class="sp-pc-btn" style="min-height:38px;font-size:12.5px;padding:0 12px;" onclick="SademyPP.openChatScreen('${esc(o.clientName || 'Cliente Sademy').replace(/'/g, '')}', 'pro', '${o.id}')">Chatear</button>
                <button type="button" class="sp-pc-btn" style="min-height:38px;font-size:12.5px;padding:0 12px;" onclick="SademyPP.proRespondOrder('${o.id}', 'accept-request')">Aceptar</button>
                <button type="button" class="sp-pc-btn verde" style="min-height:38px;font-size:12.5px;padding:0 14px;" onclick="SademyPP.openChatQuoteBuilder('${o.id}', '${esc(o.clientName || 'Cliente Sademy').replace(/'/g, '')}', '${esc(o.title || '').replace(/'/g, '')}')">Presupuestar</button>
              ` : `<span style="font-size:12.5px;font-weight:800;color:#12795A;">${formatARS(o.totalEscrow || 24500)}</span>`}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderProAgendaSubview(plan) {
    const el = document.getElementById('sp-pro-view-agenda');
    if (!el) return;
    const allOrders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const activeJobs = allOrders.filter(o => !o.completed && !o.cancelled);

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-top:8px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:#5B6670;">Turnos confirmados, visitas técnicas y guardia 24h</div>
          <h1 style="margin:4px 0 0;font-size:30px;letter-spacing:-0.03em;font-weight:800;">Agenda semanal</h1>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="sp-pc-btn" style="min-height:40px;font-size:13px;" onclick="SademyPP.toggleProGuardia()">${state.proPanel.guardia ? '⚡ Guardia ACTIVA' : 'Guardia pausada'}</button>
          <button type="button" class="sp-pc-btn verde" style="min-height:40px;font-size:13px;" onclick="openWorkerCreateInvoiceModal()">+ Emitir Factura</button>
        </div>
      </div>

      <div class="sp-agenda-week-grid" style="margin-top:14px;">
        ${DAYS.map((d, idx) => {
          const dayOrder = activeJobs[idx] || null;
          return `
            <div class="sp-agenda-col ${idx === 0 ? 'today' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:12px;font-weight:800;color:${idx === 0 ? '#12795A' : '#5B6670'};text-transform:uppercase;">${d.short}</span>
                <span style="font-size:15px;font-weight:800;color:#131B22;">${d.num}</span>
              </div>
              ${idx === 0 ? `
                <div class="sp-agenda-slot confirmed">
                  <b>16:00 hs</b>
                  <span>Luminarias LED · B° Centro</span>
                </div>
              ` : ''}
              ${dayOrder ? `
                <div class="sp-agenda-slot ${dayOrder.mode === 'urgente' ? 'urgent' : 'confirmed'}" style="cursor:pointer;" onclick="SademyPP.openChatScreen('${esc(dayOrder.clientName || 'Cliente Sademy').replace(/'/g, '')}', 'pro', '${dayOrder.id}')">
                  <b>${esc(dayOrder.scheduledSlot || '10:00 – 12:00')}</b>
                  <span>${esc(dayOrder.title).slice(0, 32)}</span>
                </div>
              ` : `
                <div class="sp-agenda-slot" style="border-style:dashed;color:#5B6670;">
                  <span>Horario disponible</span>
                  <small>Listo para tomar pedidos</small>
                </div>
              `}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderProCobrosSubview(plan) {
    const el = document.getElementById('sp-pro-view-cobros');
    if (!el) return;
    const sub = state.cobrosSubTab || 'movimientos';
    const gross = state.proPanel.withdrawable;
    const fee = Math.round(gross * plan.commissionRate);
    const net = Math.max(0, gross - fee);
    const expenses = (typeof appState !== 'undefined' && Array.isArray(appState.proExpenses) && appState.proExpenses.length > 0)
      ? appState.proExpenses
      : (typeof DEFAULT_PRO_EXPENSES !== 'undefined' ? DEFAULT_PRO_EXPENSES : []);
    const finances = typeof DEFAULT_PRO_FINANCES !== 'undefined' ? DEFAULT_PRO_FINANCES : { currentGrossBilled: 520000, previousGrossBilled: 392500, growthPercent: 32.5, jobsCompleted: 14, historyMonths: [] };
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const feePaid = Math.round(finances.currentGrossBilled * plan.commissionRate);
    const netProfit = Math.max(0, finances.currentGrossBilled - feePaid - totalExpenses);
    const rewards = (typeof appState !== 'undefined' && Array.isArray(appState.proRewards) && appState.proRewards.length > 0)
      ? appState.proRewards
      : (typeof DEFAULT_PRO_REWARDS !== 'undefined' ? DEFAULT_PRO_REWARDS : []);
    const invoices = (typeof appState !== 'undefined' && Array.isArray(appState.workerInvoices)) ? appState.workerInvoices : [];
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];

    let bodyHtml = '';
    if (sub === 'movimientos') {
      bodyHtml = `
        <div class="sp-pro-two-cols" style="margin-top:14px;">
          <div class="sp-pro-box">
            <div style="font-size:12px;font-weight:800;color:#5B6670;text-transform:uppercase;">Disponible para retirar</div>
            <div style="font-size:32px;font-weight:800;margin:6px 0;">${formatARS(net)} <span style="font-size:13px;font-weight:700;color:#12795A;">Neto (${plan.commissionPercent}% com.)</span></div>
            <div style="background:#FAF7EA;border-radius:14px;padding:12px 14px;font-size:13px;font-weight:600;display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;justify-content:space-between;"><span>En custodia esperando PIN</span><b style="color:#12795A;">$26.300</b></div>
              <div style="display:flex;justify-content:space-between;"><span>Ganado este mes (bruto)</span><b>${formatARS(finances.currentGrossBilled)}</b></div>
              <div style="display:flex;justify-content:space-between;color:#0C5E45;border-top:1px solid #E5DFCA;padding-top:6px;"><span>Acreditación</span><b>${plan.payoutSlaLabel}</b></div>
            </div>
            <button type="button" class="sp-btn-pill-green" style="margin-top:14px;" onclick="SademyPP.goScreen('pro-retirar')">Retirar dinero →</button>
          </div>
          <div class="sp-pro-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
              <h2 style="margin:0;font-size:18px;font-weight:800;">Últimos movimientos</h2>
              <span class="${plan.badgeClass}">${plan.name}</span>
            </div>
            ${orders.slice(0, 4).map((o, i) => `
              <div class="sp-pro-row ${i === 0 ? 'first' : ''}">
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:800;font-size:14px;">${esc(o.title)}</div>
                  <div style="font-size:12px;color:#5B6670;font-weight:600;">${o.completed ? 'Liberado por PIN' : 'En custodia Escrow'} · ${esc(o.clientName || 'Cliente')}</div>
                </div>
                <b style="color:${o.completed ? '#12795A' : '#8A5A00'};">${formatARS(o.totalEscrow || 24500)}</b>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (sub === 'finanzas') {
      const maxVal = Math.max(finances.currentGrossBilled, ...((finances.historyMonths || []).map(h => h.billed)), 1);
      bodyHtml = `
        <div class="sp-kpis-4" style="margin-top:14px;">
          <div class="sp-kpi-card"><div class="k-lbl">Facturación Bruta Mes</div><div class="k-val">${formatARS(finances.currentGrossBilled)}</div><div class="k-sub">+${finances.growthPercent}% vs mes ant.</div></div>
          <div class="sp-kpi-card"><div class="k-lbl">Gastos Operativos</div><div class="k-val" style="color:#B45309;">-${formatARS(totalExpenses)}</div><div class="k-sub">${expenses.length} ítems cargados</div></div>
          <div class="sp-kpi-card"><div class="k-lbl">Comisión Sademy (${plan.commissionPercent}%)</div><div class="k-val">-${formatARS(feePaid)}</div><div class="k-sub">${plan.name}</div></div>
          <div class="sp-kpi-card" style="background:#131B22;border-color:#131B22;"><div class="k-lbl" style="color:#C9D1D6;">Ganancia Neta Real</div><div class="k-val" style="color:#FFFFFF;">${formatARS(netProfit)}</div><div class="k-sub" style="color:#8FD9BD;">Libre de gastos y com.</div></div>
        </div>
        <div class="sp-crm-chart-box" style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <h2 style="margin:0;font-size:18px;font-weight:800;">Evolución mensual de ingresos</h2>
            <span class="sp-badge-mint">Comparativa real Villa María</span>
          </div>
          <div class="sp-crm-bars-grid">
            ${(finances.historyMonths || []).map(m => {
              const hPct = Math.max(18, Math.round((m.billed / maxVal) * 100));
              return `
                <div class="sp-crm-bar-col">
                  <span style="font-size:12px;font-weight:800;color:#131B22;">${formatARS(m.billed)}</span>
                  <div class="sp-crm-bar-track"><div class="sp-crm-bar gross" style="height:${hPct}%;opacity:${m.active ? 1 : 0.6};"></div></div>
                  <span style="font-size:12.5px;font-weight:800;color:#5B6670;">${m.month}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (sub === 'gastos') {
      bodyHtml = `
        <div class="sp-pro-box" style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <h2 style="margin:0;font-size:19px;font-weight:800;">Libro de Gastos Operativos</h2>
              <div style="font-size:13px;color:#5B6670;font-weight:600;">Total deducible: <b>${formatARS(totalExpenses)}</b></div>
            </div>
            <button type="button" class="sp-pc-btn verde" onclick="openCrmNewExpenseModal()">+ Registrar gasto</button>
          </div>
          <div class="sp-crm-table-wrap">
            <table class="sp-crm-table">
              <thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th>Monto</th><th></th></tr></thead>
              <tbody>
                ${expenses.map(e => `
                  <tr>
                    <td>${esc(e.date)}</td>
                    <td><b>${esc(e.concept)}</b><div style="font-size:11.5px;color:#5B6670;">${esc(e.vendor)}</div></td>
                    <td><span class="sp-badge-amber-soft">${esc(e.category)}</span></td>
                    <td style="font-weight:800;">-${formatARS(e.amount)}</td>
                    <td><button type="button" class="sp-sec-link" style="color:#DC2626;" onclick="SademyPP.deleteProExpense('${e.id}')">Eliminar</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (sub === 'premios') {
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:14px;">
          ${rewards.map(r => `
            <div class="sp-pro-box" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;${r.claimed ? 'border-color:#12795A;background:#F4FAF7;' : ''}">
              <div>
                <span class="${r.claimed ? 'sp-badge-mint' : 'sp-badge-amber-soft'}">${esc(r.badge)}</span>
                <h3 style="margin:8px 0 4px;font-size:16.5px;font-weight:800;">${esc(r.title)}</h3>
                <p style="margin:0;font-size:13px;color:#5B6670;line-height:1.45;">${esc(r.description)}</p>
              </div>
              <div style="border-top:1px solid #EFE9D3;padding-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span style="font-size:12.5px;font-weight:800;color:#12795A;">${esc(r.benefit)}</span>
                ${r.claimed
                  ? '<span class="sp-badge-mint">Activo ✓</span>'
                  : `<button type="button" class="sp-pc-btn verde" style="min-height:36px;font-size:12.5px;" onclick="SademyPP.claimProReward('${r.id}')">${esc(r.actionText)}</button>`}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="sp-pro-box" style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <h2 style="margin:0;font-size:19px;font-weight:800;">Comprobantes y Facturación ARCA</h2>
              <div style="font-size:13px;color:#5B6670;font-weight:600;">${plan.arcaInvoicing ? 'Emisión directa con CAE electrónico habilitada.' : 'Podés emitir recibos C y activar CAE automático en Cuadrilla & Empresas.'}</div>
            </div>
            <button type="button" class="sp-pc-btn verde" onclick="openWorkerCreateInvoiceModal()">+ Emitir factura</button>
          </div>
          ${invoices.length === 0 ? '<div style="font-size:13.5px;color:#5B6670;">No hay facturas emitidas aún. Usá "+ Emitir factura" para generar tu primer comprobante.</div>' : invoices.map((inv, idx) => `
            <div class="sp-pro-row ${idx === 0 ? 'first' : ''}">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:800;font-size:14.5px;">${esc(inv.clientName || 'Cliente Sademy')} · ${esc(inv.status || inv.type || 'Comprobante')}</div>
                <div style="font-size:12px;color:#5B6670;">N° ${esc(inv.number || inv.id)} · ${esc(inv.date || 'Hoy')}</div>
              </div>
              <b style="margin-right:8px;">${formatARS(inv.totalPrice || inv.total || inv.amount || 0)}</b>
              <button type="button" class="sp-pc-btn" style="min-height:36px;font-size:12.5px;" onclick="if(typeof openSpecificWorkerInvoice==='function') openSpecificWorkerInvoice('${inv.id}')">Ver CAE</button>
            </div>
          `).join('')}
        </div>
      `;
    }

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-top:8px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:#5B6670;">Billetera Escrow y CRM Financiero · Plan ${plan.name}</div>
          <h1 style="margin:4px 0 0;font-size:30px;letter-spacing:-0.03em;font-weight:800;">Cobros y Finanzas</h1>
        </div>
        <button type="button" class="sp-pc-btn verde" style="min-height:42px;font-size:13px;" onclick="SademyPP.goScreen('pro-retirar')">Retirar dinero →</button>
      </div>

      <div class="sp-seg-pills" style="margin-top:14px;">
        <button type="button" class="sp-seg-pill ${sub === 'movimientos' ? 'active' : ''}" onclick="SademyPP.switchCobrosSubTab('movimientos')">Movimientos</button>
        <button type="button" class="sp-seg-pill ${sub === 'finanzas' ? 'active' : ''}" onclick="SademyPP.switchCobrosSubTab('finanzas')">Finanzas & Balance</button>
        <button type="button" class="sp-seg-pill ${sub === 'gastos' ? 'active' : ''}" onclick="SademyPP.switchCobrosSubTab('gastos')">Gastos</button>
        <button type="button" class="sp-seg-pill ${sub === 'premios' ? 'active' : ''}" onclick="SademyPP.switchCobrosSubTab('premios')">Premios</button>
        <button type="button" class="sp-seg-pill ${sub === 'facturas' ? 'active' : ''}" onclick="SademyPP.switchCobrosSubTab('facturas')">Facturas ARCA</button>
      </div>

      ${bodyHtml}
    `;
  }

  function renderProClientesSubview(plan) {
    const el = document.getElementById('sp-pro-view-clientes');
    if (!el) return;
    const sub = state.clientesSubTab || 'clientes';
    const team = getProTeamMembers();
    const bids = getSubmittedB2BBids();
    const clients = (typeof appState !== 'undefined' && Array.isArray(appState.proCrmClients)) ? appState.proCrmClients : [];
    const filterQ = (state.clientesSearch || '').toLowerCase();
    const visibleClients = clients.filter(c =>
      !filterQ ||
      String(c.name || '').toLowerCase().includes(filterQ) ||
      String(c.zone || c.address || '').toLowerCase().includes(filterQ)
    );

    const tenders = [
      { id: 'LIC-VM-01', title: 'Abono mensual mantenimiento eléctrico Consorcio Torre Belgrano', budget: 185000, units: '24 departamentos' },
      { id: 'LIC-VM-02', title: 'Adecuación de tableros y luces de emergencia Edificio Centro III', budget: 310000, units: 'Consorcio corporativo' }
    ];

    let bodyHtml = '';
    if (sub === 'clientes') {
      bodyHtml = `
        <div class="sp-pro-box" style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <label class="sp-cream-input-row" style="flex:1 1 240px;background:#FAF7EA;min-height:44px;">
              <input type="text" value="${esc(state.clientesSearch || '')}" placeholder="Buscar cliente por nombre o barrio..." oninput="SademyPP.setClientesSearch(this.value)">
            </label>
            <button type="button" class="sp-pc-btn verde" onclick="if(typeof openCrmNewClientModal==='function') openCrmNewClientModal()">+ Nuevo cliente</button>
          </div>
          ${visibleClients.length === 0 ? '<div style="font-size:13.5px;color:#5B6670;">Sin clientes encontrados. Sumá tu primer cliente o completá un pedido.</div>' : visibleClients.map((c, idx) => `
            <div class="sp-pro-row ${idx === 0 ? 'first' : ''}" style="flex-wrap:wrap;gap:10px;">
              <div class="sp-av-circle green" style="width:44px;height:44px;font-size:14px;">${getInitials(c.name)}</div>
              <div style="flex:1 1 200px;min-width:0;">
                <div style="font-weight:800;font-size:15px;">${esc(c.name)} <span class="sp-badge-mint">${Number(c.rating || 5).toFixed(1).replace('.', ',')} ★</span></div>
                <div style="font-size:12.5px;color:#5B6670;font-weight:600;margin-top:2px;">${(c.history && c.history.length) || 1} trabajo(s) · Último: ${esc(c.lastServiceDate || 'Reciente')} · ${esc(c.zone || c.address || 'Villa María')}</div>
              </div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <b style="color:#12795A;margin-right:4px;">${formatARS(c.totalBilled || c.totalSpent || 25000)}</b>
                <button type="button" class="sp-pc-btn" style="min-height:36px;font-size:12.5px;" onclick="SademyPP.openChatScreen('${esc(c.name).replace(/'/g, '')}', 'pro')">Chatear</button>
                <button type="button" class="sp-pc-btn verde" style="min-height:36px;font-size:12.5px;" onclick="if(typeof openCrmClientDetailModal==='function') openCrmClientDetailModal('${c.id}')">Ficha e historial</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (sub === 'cuadrilla') {
      bodyHtml = `
        <div class="sp-pro-box" style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div>
              <h2 style="margin:0;font-size:19px;font-weight:800;">Mi Cuadrilla de Operarios (${team.length}/${plan.teamLimit})</h2>
              <div style="font-size:13px;color:#5B6670;font-weight:600;">Sumá operarios matriculados para delegar trabajos y facturar bajo tu empresa.</div>
            </div>
            ${plan.teamLimit > 1 ? '<span class="sp-badge-platinum">HASTA 5 OPERARIOS</span>' : '<span class="sp-badge-warn">CUENTA INDIVIDUAL</span>'}
          </div>
          ${plan.teamLimit > 1 ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:12px;">
              <input id="sp-team-name" type="text" placeholder="Nombre del operario *" style="border:1.5px solid #DDD6BE;border-radius:12px;padding:9px 12px;font-size:13.5px;">
              <input id="sp-team-dni" type="text" placeholder="DNI / CUIL *" style="border:1.5px solid #DDD6BE;border-radius:12px;padding:9px 12px;font-size:13.5px;">
              <input id="sp-team-matricula" type="text" placeholder="Matrícula (ej. MAT-104)" style="border:1.5px solid #DDD6BE;border-radius:12px;padding:9px 12px;font-size:13.5px;">
              <input id="sp-team-specialty" type="text" placeholder="Especialidad" value="Electricista Auxiliar" style="border:1.5px solid #DDD6BE;border-radius:12px;padding:9px 12px;font-size:13.5px;">
              <button type="button" class="sp-pc-btn verde" style="min-height:40px;font-size:13.5px;" onclick="SademyPP.addProTeamMember()">+ Agregar operario</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${team.length === 0 ? '<div style="font-size:13px;color:#5B6670;">Todavía no agregaste operarios. Podés sumar hasta 5 técnicos matriculados.</div>' : team.map(m => `
                <div class="sp-team-member-card">
                  <div>
                    <div style="font-weight:800;font-size:14.5px;">${m.name} <span class="sp-badge-mint">${m.matricula}</span></div>
                    <div style="font-size:12.5px;color:#5B6670;font-weight:600;">DNI ${m.dni} · ${m.specialty}</div>
                  </div>
                  <button type="button" class="sp-pc-btn" style="min-height:34px;font-size:12px;color:#DC2626;border-color:#FCA5A5;" onclick="SademyPP.removeProTeamMember('${m.id}')">Quitar</button>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="sp-lock-banner">
              <div>
                <strong style="font-size:14.5px;">Gestión de hasta 5 operarios matriculados</strong>
                <div style="font-size:13px;color:#5B6670;margin-top:2px;">Disponible con el Plan Cuadrilla & Empresas ($28.900/mes) junto con comisión mínima del 5%.</div>
              </div>
              <button type="button" class="sp-pc-btn" style="background:#131B22;color:#fff;min-height:40px;font-size:13px;" onclick="SademyPP.switchProTab('suscripcion')">Activar Cuadrilla →</button>
            </div>
          `}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="sp-pro-two-cols" style="margin-top:14px;">
          <div class="sp-pro-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <h2 style="margin:0;font-size:18px;font-weight:800;">Licitaciones B2B y Consorcios</h2>
              ${plan.b2bTenders ? '<span class="sp-badge-platinum">ACCESO TOTAL</span>' : '<span class="sp-badge-warn">PLAN EMPRESAS</span>'}
            </div>
            ${tenders.map((t, i) => {
              const bidSent = bids.some(b => b.tenderId === t.id);
              return `
                <div class="sp-pro-row ${i === 0 ? 'first' : ''}">
                  <div style="flex:1;min-width:0;">
                    <div style="font-weight:800;font-size:14px;">${t.title}</div>
                    <div style="font-size:12px;color:#5B6670;font-weight:600;">${t.units} · Presupuesto ref. ${formatARS(t.budget)}</div>
                  </div>
                  ${plan.b2bTenders
                    ? `<button type="button" class="sp-pc-btn ${bidSent ? '' : 'verde'}" style="min-height:38px;font-size:12.5px;" onclick="SademyPP.submitB2BBid('${t.id}', '${t.title}', ${t.budget})">${bidSent ? 'Postulado ✓' : 'Postular cuadrilla'}</button>`
                    : `<button type="button" class="sp-sec-link" style="font-size:12.5px;" onclick="SademyPP.switchProTab('suscripcion')">Desbloquear</button>`}
                </div>
              `;
            }).join('')}
          </div>
          <div class="sp-pro-box">
            <h2 style="margin:0 0 10px;font-size:18px;font-weight:800;">Soporte VIP 24/7 y Ejecutivo</h2>
            ${plan.vipSupport ? `
              <div style="background:#DDF3EA;border-radius:16px;padding:14px;">
                <div style="font-size:11px;font-weight:800;color:#0C5E45;">EJECUTIVO DE CUENTAS ASIGNADO</div>
                <div style="font-size:16px;font-weight:800;margin-top:4px;">Lic. Sofía Méndez · Soporte VIP 24/7</div>
                <div style="font-size:13px;color:#0C5E45;font-weight:600;margin-top:2px;">Atención prioritaria para licitaciones, CAE ARCA y altas de operarios.</div>
                <button type="button" class="sp-pc-btn verde" style="margin-top:10px;min-height:38px;font-size:13px;" onclick="SademyPP.openChatScreen('Ejecutivo VIP Sademy', 'pro')">Chatear con mi ejecutivo →</button>
              </div>
            ` : `
              <div class="sp-lock-banner">
                <div style="font-size:13px;font-weight:600;">El ejecutivo de cuentas asignado y soporte VIP 24/7 están incluidos en Cuadrilla & Empresas.</div>
                <button type="button" class="sp-pc-btn" style="min-height:36px;font-size:12.5px;" onclick="SademyPP.switchProTab('suscripcion')">Ver Plan →</button>
              </div>
            `}
          </div>
        </div>
      `;
    }

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-top:8px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:#5B6670;">CRM de Clientes, Cuadrilla y Consorcios</div>
          <h1 style="margin:4px 0 0;font-size:30px;letter-spacing:-0.03em;font-weight:800;">Mis clientes</h1>
        </div>
        <span class="${plan.badgeClass}">${plan.name}</span>
      </div>

      <div class="sp-seg-pills" style="margin-top:14px;">
        <button type="button" class="sp-seg-pill ${sub === 'clientes' ? 'active' : ''}" onclick="SademyPP.switchClientesSubTab('clientes')">Clientes & Historial</button>
        <button type="button" class="sp-seg-pill ${sub === 'cuadrilla' ? 'active' : ''}" onclick="SademyPP.switchClientesSubTab('cuadrilla')">Mi Cuadrilla (${team.length}/${plan.teamLimit})</button>
        <button type="button" class="sp-seg-pill ${sub === 'b2b' ? 'active' : ''}" onclick="SademyPP.switchClientesSubTab('b2b')">Licitaciones B2B & VIP</button>
      </div>

      ${bodyHtml}
    `;
  }

  function renderProSuscripcionSubview(plan, usedQuotes) {
    const el = document.getElementById('sp-pro-view-suscripcion');
    if (!el) return;
    const annual = typeof isAnnualBilling !== 'undefined' && isAnnualBilling;
    const plansMap = (typeof SADEMY_PLANS !== 'undefined') ? SADEMY_PLANS : null;
    if (!plansMap) return;

    const exampleGross = 100000;
    const exampleNet = exampleGross - Math.round(exampleGross * plan.commissionRate);

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-top:8px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:#5B6670;">Membresías Sademy PRO · Cancelás cuando quieras</div>
          <h1 style="margin:4px 0 0;font-size:30px;letter-spacing:-0.03em;font-weight:800;">Tu Suscripción y Extras</h1>
        </div>
        <div style="display:flex;align-items:center;gap:8px;background:#FFFFFF;border:1.5px solid #131B22;border-radius:999px;padding:4px;">
          <button type="button" onclick="toggleSubscriptionBillingCycle(false)" style="border:0;border-radius:999px;padding:7px 14px;font-size:12.5px;font-weight:800;cursor:pointer;background:${!annual ? '#131B22' : 'transparent'};color:${!annual ? '#fff' : '#131B22'};">Mensual</button>
          <button type="button" onclick="toggleSubscriptionBillingCycle(true)" style="border:0;border-radius:999px;padding:7px 14px;font-size:12.5px;font-weight:800;cursor:pointer;background:${annual ? '#12795A' : 'transparent'};color:${annual ? '#fff' : '#131B22'};">Anual · 20% OFF</button>
        </div>
      </div>

      <!-- Resumen del plan actual y extras activos -->
      <div class="sp-pro-box" style="margin-top:14px;background:#131B22;color:#FFFFFF;border-color:#131B22;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
          <div>
            <span style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:#F5A524;">PLAN ACTIVO ACTUAL (${annual ? 'FACTURACIÓN ANUAL' : 'FACTURACIÓN MENSUAL'})</span>
            <h2 style="margin:4px 0 4px;font-size:24px;font-weight:800;color:#FFFFFF;">${plan.name} · Comisión ${plan.commissionPercent}%</h2>
            <p style="margin:0;font-size:13.5px;color:#C9D1D6;font-weight:500;">
              En $100.000 facturados te quedan <strong>${formatARS(exampleNet)}</strong> limpios · Presupuestos: <strong>${plan.maxQuotesPerMonth === null ? 'Ilimitados' : `${usedQuotes}/${plan.maxQuotesPerMonth} usados`}</strong> · Liberación: <strong>${plan.payoutSlaLabel}</strong>
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="sp-badge-mint">${plan.toolInsuranceLabel}</span>
            ${plan.arcaInvoicing ? '<span class="sp-badge-gold">ARCA + 5 Operarios + B2B</span>' : ''}
          </div>
        </div>
      </div>

      <!-- 3 Tarjetas interactivas de planes -->
      <div class="sp-sub-grid" style="margin-top:16px;">
        ${['basic', 'gold', 'platinum'].map(pid => {
          const item = plansMap[pid];
          const isCurrent = plan.id === pid;
          const isPop = pid === 'gold';
          const priceShown = annual ? item.annualMonthlyPrice : item.monthlyPrice;
          const featuresList = pid === 'basic'
            ? [
                { text: 'Comisión del 15% por trabajo cerrado', ok: true },
                { text: 'Hasta 3 presupuestos por mes', ok: true },
                { text: 'Liberación de fondos en 48 hs', ok: true },
                { text: 'Alertas prioritarias por WhatsApp', ok: false },
                { text: 'Insignia dorada PRO y prioridad', ok: false },
                { text: 'Operarios múltiples y ARCA', ok: false }
              ]
            : pid === 'gold'
              ? [
                  { text: 'Comisión reducida al 8%', ok: true },
                  { text: 'Presupuestos ILIMITADOS', ok: true },
                  { text: 'Insignia Dorada + prioridad búsqueda', ok: true },
                  { text: 'Alertas prioritarias por WhatsApp', ok: true },
                  { text: 'Liberación acelerada en 2 hs', ok: true },
                  { text: 'Seguro herramientas hasta $200.000', ok: true }
                ]
              : [
                  { text: 'Comisión mínima del 5%', ok: true },
                  { text: 'Hasta 5 operarios matriculados', ok: true },
                  { text: 'Facturación electrónica ARCA integrada', ok: true },
                  { text: 'Seguro caución + ART ($500.000)', ok: true },
                  { text: 'Licitaciones B2B y consorcios', ok: true },
                  { text: 'Soporte VIP 24/7 + ejecutivo asignado', ok: true }
                ];
          return `
            <div class="sp-sub-card ${isPop ? 'is-popular' : ''} ${isCurrent ? 'is-current' : ''}">
              ${isPop ? '<div class="sp-sub-ribbon">MÁS ELEGIDO · 84% PROS</div>' : ''}
              <div>
                <div style="font-size:18px;font-weight:800;">${item.name}</div>
                <div style="margin-top:6px;display:flex;align-items:baseline;gap:4px;">
                  <span style="font-size:28px;font-weight:800;letter-spacing:-0.03em;">${formatARS(priceShown)}</span>
                  <span style="font-size:12.5px;color:#5B6670;font-weight:700;">/ mes${annual && priceShown > 0 ? ' (anual)' : ''}</span>
                </div>
                <div style="margin-top:6px;font-size:12.5px;font-weight:800;color:#0C5E45;">Comisión ${item.commissionPercent}% por servicio</div>
              </div>
              <ul class="sp-sub-feat-list">
                ${featuresList.map(f => `<li class="${f.ok ? '' : 'is-locked'}"><span>${f.ok ? '✓' : '✕'}</span><span>${f.text}</span></li>`).join('')}
              </ul>
              <button type="button" id="sp-sub-btn-${pid}" class="${isCurrent ? 'sp-btn-pill-outline' : (isPop ? 'sp-btn-pill-green' : 'sp-btn-pill-dark')}" style="margin-top:auto;min-height:46px;font-size:14px;" onclick="selectProSubscription('${pid}')">
                ${isCurrent ? 'Plan Activo Actual ✓' : `Activar ${item.name}`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderProPanel() {
    const p = state.proPanel;
    const plan = getActiveProPlanData();
    const user = typeof appState !== 'undefined' ? appState.currentUser : null;
    if (user) {
      if (user.name) p.profileName = user.name;
      if (user.trade) p.profileTrade = user.trade;
      if (user.zone) p.profileZone = user.zone;
    }
    const firstName = String(p.profileName || 'Profesional').split(' ')[0];
    const helloEl = document.getElementById('sp-pro-hello-title');
    if (helloEl) helloEl.textContent = `Hola, ${firstName}`;
    const zoneSub = document.getElementById('sp-pro-resumen-zone');
    if (zoneSub) zoneSub.textContent = `Panel del profesional · ${p.profileZone || 'Villa María'}`;
    const mobName = document.getElementById('sp-pro-mob-name');
    const mobSub = document.getElementById('sp-pro-mob-sub');
    const mobAv = document.getElementById('sp-pro-mob-avatar');
    const deskAv = document.getElementById('sp-pro-desk-avatar');
    const ini = getInitials(p.profileName || 'PR');
    if (mobName) mobName.textContent = p.profileName || 'Profesional';
    if (mobSub) mobSub.textContent = `${p.profileTrade || 'Oficio'} · ${p.profileZone || 'Villa María'}`;
    if (mobAv) mobAv.textContent = ini;
    if (deskAv) deskAv.textContent = ini;
    const inName = document.getElementById('sp-pro-input-name');
    const inTrade = document.getElementById('sp-pro-input-trade');
    const inZone = document.getElementById('sp-pro-input-zone');
    if (inName && user && user.name) inName.value = user.name;
    if (inTrade && user && user.trade) inTrade.value = user.trade;
    if (inZone && user && user.zone) inZone.value = user.zone;

    const resOrdersEl = document.getElementById('sp-pro-resumen-orders-list');
    if (resOrdersEl) {
      const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders.slice(0, 3) : [];
      resOrdersEl.innerHTML = orders.length === 0
        ? '<div style="font-size:13px;color:#5B6670;">No hay solicitudes abiertas todavía.</div>'
        : orders.map((o, idx) => `
          <div class="sp-pro-row ${idx === 0 ? 'first' : ''}">
            <div style="width:46px;height:46px;border-radius:14px;background:#DDF3EA;display:flex;align-items:center;justify-content:center;flex:none;"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#12795A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"></path></svg></div>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:800;font-size:15.5px;">${o.title}</div>
              <div style="font-size:12.5px;font-weight:600;color:#5B6670;margin-top:2px;">${o.address || 'Villa María'} · ${o.status || 'Abierto'}</div>
            </div>
            <button type="button" class="sp-pc-btn" style="min-height:40px;font-size:13.5px;padding:0 16px;" onclick="openProQuoteModal('${o.id}', '${String(o.title || '').replace(/'/g, '')}')">Presupuestar</button>
          </div>
        `).join('');
    }
    const usedQuotes = typeof appState !== 'undefined' && appState.currentUser && typeof appState.currentUser.proQuotesUsedThisMonth === 'number'
      ? appState.currentUser.proQuotesUsedThisMonth
      : (typeof appState !== 'undefined' ? (Number(appState.proQuotesUsedThisMonth) || 0) : 0);

    document.querySelectorAll('[data-pro-tab]').forEach(btn => {
      const isMatch = btn.dataset.proTab === p.activeTab;
      btn.classList.toggle('on', isMatch);
      btn.classList.toggle('active', isMatch);
    });

    const views = ['resumen', 'solicitudes', 'agenda', 'cobros', 'clientes', 'suscripcion', 'perfil'];
    views.forEach(v => {
      const el = document.getElementById(`sp-pro-view-${v}`);
      if (el) el.style.display = p.activeTab === v ? 'flex' : 'none';
    });

    // Sincronizar badges de plan en sidebar, móvil y resumen
    const sideBadge = document.getElementById('sp-pro-sidebar-plan-badge');
    if (sideBadge) {
      sideBadge.textContent = plan.id === 'basic' ? 'INICIAL' : (plan.id === 'gold' ? 'PRO' : 'EMPRESA');
      sideBadge.style.background = plan.id === 'platinum' ? '#12795A' : (plan.id === 'gold' ? '#F5A524' : '#64748B');
      sideBadge.style.color = plan.id === 'gold' ? '#131B22' : '#FFFFFF';
    }
    const mobPill = document.getElementById('sp-pro-mob-plan-pill');
    if (mobPill) {
      mobPill.className = plan.badgeClass;
      mobPill.textContent = plan.badgeLabel;
    }
    const statusBadge = document.getElementById('sp-pro-plan-status-badge');
    if (statusBadge) {
      statusBadge.className = plan.badgeClass;
      statusBadge.textContent = `${plan.name} · ${plan.commissionPercent}%`;
    }
    const quotaPill = document.getElementById('sp-pro-quote-quota-pill');
    if (quotaPill) {
      quotaPill.textContent = plan.maxQuotesPerMonth === null ? 'Presupuestos ilimitados' : `${usedQuotes}/${plan.maxQuotesPerMonth} presupuestos mes`;
    }
    const slaSpan = document.getElementById('sp-pro-resumen-sla');
    if (slaSpan) slaSpan.textContent = plan.payoutSlaLabel;
    const summaryBox = document.getElementById('sp-pro-resumen-plan-summary');
    if (summaryBox) {
      summaryBox.innerHTML = `
        <span style="font-size:12.5px;font-weight:700;color:#131B22;">Comisión actual: <strong>${plan.commissionPercent}%</strong> · ${plan.toolInsuranceLabel}</span>
        <button type="button" class="sp-sec-link" style="font-size:12.5px;" onclick="SademyPP.switchProTab('suscripcion')">Cambiar / ver extras →</button>
      `;
    }

    // Guardia toggle state
    const gBtn = document.getElementById('sp-pro-guardia-btn');
    const gDot = document.getElementById('sp-pro-guardia-dot');
    const gTitle = document.getElementById('sp-pro-guardia-title');
    const gSub = document.getElementById('sp-pro-guardia-sub');
    const pToggle = document.getElementById('sp-pro-profile-toggle');
    if (gBtn) gBtn.style.background = p.guardia ? '#F5A524' : '#FFFFFF';
    if (gDot) gDot.style.background = p.guardia ? '#131B22' : '#B9B190';
    if (gTitle) gTitle.textContent = p.guardia ? 'De guardia: recibís urgencias' : 'Fuera de guardia';
    if (gSub) gSub.textContent = p.guardia ? 'Tocá para pausar' : 'Tocá para activar';
    if (pToggle) pToggle.classList.toggle('is-off', !p.guardia);

    // Urgent order card state
    const uPend = document.getElementById('sp-pro-urg-pending');
    const uAcc = document.getElementById('sp-pro-urg-accepted');
    const uRej = document.getElementById('sp-pro-urg-rejected');
    if (uPend) uPend.style.display = p.urgStatus === 'pending' ? 'flex' : 'none';
    if (uAcc) uAcc.style.display = p.urgStatus === 'accepted' ? 'flex' : 'none';
    if (uRej) uRej.style.display = p.urgStatus === 'rejected' ? 'block' : 'none';

    const withdrawEl = document.getElementById('sp-pro-withdrawable');
    if (withdrawEl) withdrawEl.textContent = formatARS(p.withdrawable);

    const kpiInc = document.getElementById('sp-pro-kpi-income');
    const kpiEsc = document.getElementById('sp-pro-kpi-escrow');
    const kpiJobs = document.getElementById('sp-pro-kpi-jobs');
    const kpiRat = document.getElementById('sp-pro-kpi-rating');
    const ordersAll = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const paidInEscrow = ordersAll.filter(o => o.paid && !o.completed).reduce((s, o) => s + Number(o.totalEscrow || 24500), 0) || 26300;
    const completedCount = ordersAll.filter(o => o.completed).length + 12;
    if (kpiInc) kpiInc.textContent = formatARS((typeof DEFAULT_PRO_FINANCES !== 'undefined' ? DEFAULT_PRO_FINANCES.currentGrossBilled : 386500));
    if (kpiEsc) kpiEsc.textContent = formatARS(paidInEscrow);
    if (kpiJobs) kpiJobs.textContent = String(completedCount);
    if (kpiRat) kpiRat.textContent = '4,9 ★';

    const inWM = document.getElementById('sp-pro-input-warranty-months');
    const inWT = document.getElementById('sp-pro-input-warranty-terms');
    if (inWM && user && user.warrantyMonths !== undefined) inWM.value = String(user.warrantyMonths);
    if (inWT && user && user.warrantyTerms) inWT.value = user.warrantyTerms;

    // Render subviews dynamically
    if (p.activeTab === 'solicitudes') renderProSolicitudesSubview(plan, usedQuotes);
    if (p.activeTab === 'agenda') renderProAgendaSubview(plan);
    if (p.activeTab === 'cobros') renderProCobrosSubview(plan);
    if (p.activeTab === 'clientes') renderProClientesSubview(plan);
    if (p.activeTab === 'suscripcion') renderProSuscripcionSubview(plan, usedQuotes);

    // Portfolio in PC 9 edit
    const editGal = document.getElementById('sp-pro-edit-gal');
    if (editGal) {
      editGal.innerHTML = DEFAULT_PORTFOLIO.map(item => `
        <div class="sp-gal-item">
          <div class="sp-gal-thumb" style="background:${item.bg};">${portfolioIconSvg(item.icon, item.stroke)}</div>
          <div style="margin:8px 4px 2px;font-size:13px;font-weight:800;line-height:1.25;">${item.title}</div>
          <div style="margin:0 4px 4px;font-size:11.5px;color:#5B6670;font-weight:600;">${item.date}</div>
        </div>
      `).join('');
    }

    // Verification & completion
    const compTitle = document.getElementById('sp-pro-completion-title');
    const compSteps = document.getElementById('sp-pro-completion-steps');
    const compBar = document.getElementById('sp-pro-completion-bar');
    const compHint = document.getElementById('sp-pro-completion-hint');
    const insIc = document.getElementById('sp-pro-ins-ic');
    const insBadge = document.getElementById('sp-pro-ins-badge');
    const uploadBtn = document.getElementById('sp-pro-upload-ins-btn');

    if (p.insuranceUploaded) {
      if (compTitle) compTitle.textContent = 'Tu perfil está al 100%';
      if (compSteps) compSteps.textContent = '5 de 5 pasos';
      if (compBar) compBar.style.width = '100%';
      if (compHint) compHint.textContent = '¡Perfil completo! Destacás primero en búsquedas urgentes y programadas.';
      if (insIc) {
        insIc.className = 'sp-pro-check-ic';
        insIc.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#12795A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4 10-10"></path></svg>';
      }
      if (insBadge) {
        insBadge.className = 'sp-badge-mint';
        insBadge.textContent = 'Listo';
      }
      if (uploadBtn) uploadBtn.style.display = 'none';
    }
  }

  function toggleProGuardia() {
    safeFeedback();
    state.proPanel.guardia = !state.proPanel.guardia;
    renderProPanel();
    if (typeof showToast === 'function') {
      showToast(
        state.proPanel.guardia ? 'Guardia activada' : 'Guardia pausada',
        state.proPanel.guardia ? 'Recibís pedidos urgentes cerca tuyo.' : 'No vas a recibir alertas urgentes hasta activarla.'
      );
    }
  }

  function setProUrgentState(status) {
    safeFeedback();
    state.proPanel.urgStatus = status;
    renderProPanel();
    if (status === 'accepted' && typeof playSuccessChime === 'function') playSuccessChime();
  }

  function withdrawProPanel() {
    safeFeedback();
    if (state.proPanel.withdrawable <= 0) {
      if (typeof showToast === 'function') showToast('Saldo retirado', 'Ya transferiste todo el saldo disponible.');
      return;
    }
    const plan = getActiveProPlanData();
    const amt = state.proPanel.withdrawable;
    const fee = Math.round(amt * plan.commissionRate);
    const net = Math.max(0, amt - fee);
    const alias = document.getElementById('sp-pro-cbu-input')?.value.trim() || (typeof appState !== 'undefined' && appState.currentUser?.payoutAlias) || 'sademy.mp';
    state.proPanel.withdrawable = 0;
    if (typeof appState !== 'undefined' && appState.currentUser) {
      appState.currentUser.payoutAlias = alias;
      if (typeof saveAppState === 'function') saveAppState();
    }
    fetch('/api/professionals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(typeof appState !== 'undefined' && appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify({
        action: 'withdraw',
        userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
        email: typeof appState !== 'undefined' ? appState.currentUser?.email : null,
        proPlan: plan.id,
        payoutAlias: alias,
        amount: amt
      })
    }).catch(() => {});
    renderProPanel();
    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') {
      showToast(`Retiro a ${alias} (${plan.payoutSlaLabel})`, `Bruto ${formatARS(amt)} · Comisión ${plan.commissionPercent}% (-${formatARS(fee)}) · Neto ${formatARS(net)} programado.`);
    }
  }

  function uploadProInsurance() {
    safeFeedback();
    state.proPanel.insuranceUploaded = true;
    if (typeof appState !== 'undefined' && appState.currentUser) {
      appState.currentUser.insuranceVerified = true;
      if (typeof saveAppState === 'function') saveAppState();
    }
    fetch('/api/professionals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
        email: typeof appState !== 'undefined' ? appState.currentUser?.email : null,
        insuranceVerified: true
      })
    }).catch(() => {});
    renderProPanel();
    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') {
      showToast('Seguro verificado', 'Tu perfil llegó al 100% y ya destacás en búsquedas.');
    }
  }

  function saveProProfileChanges() {
    safeFeedback();
    const n = document.getElementById('sp-pro-input-name')?.value.trim();
    const t = document.getElementById('sp-pro-input-trade')?.value.trim();
    const b = document.getElementById('sp-pro-input-bio')?.value.trim();
    const z = document.getElementById('sp-pro-input-zone')?.value.trim();
    const h = document.getElementById('sp-pro-input-hours')?.value.trim();
    const wm = Number(document.getElementById('sp-pro-input-warranty-months')?.value ?? state.proPanel.warrantyMonths ?? 6);
    const wt = document.getElementById('sp-pro-input-warranty-terms')?.value.trim();
    if (n) state.proPanel.profileName = n;
    if (t) state.proPanel.profileTrade = t;
    if (b) state.proPanel.profileBio = b;
    if (z) state.proPanel.profileZone = z;
    if (h) state.proPanel.profileHours = h;
    state.proPanel.warrantyMonths = wm;
    if (wt) state.proPanel.warrantyTerms = wt;

    if (typeof appState !== 'undefined' && appState.currentUser) {
      if (n) appState.currentUser.name = n;
      if (t) appState.currentUser.trade = t;
      if (b) appState.currentUser.bio = b;
      if (z) appState.currentUser.zone = z;
      if (h) appState.currentUser.hours = h;
      appState.currentUser.warrantyMonths = wm;
      if (wt) appState.currentUser.warrantyTerms = wt;
      if (typeof saveAppState === 'function') saveAppState();
    }
    fetch('/api/professionals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(typeof appState !== 'undefined' && appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify({
        userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
        email: typeof appState !== 'undefined' ? appState.currentUser?.email : null,
        name: n,
        trade: t,
        bio: b,
        zone: z,
        hours: h,
        warrantyMonths: wm,
        warrantyTerms: wt
      })
    }).catch(() => {});

    const mobName = document.getElementById('sp-pro-mob-name');
    const mobSub = document.getElementById('sp-pro-mob-sub');
    if (mobName) mobName.textContent = state.proPanel.profileName;
    if (mobSub) mobSub.textContent = `${state.proPanel.profileTrade} · ${state.proPanel.profileZone || 'Villa María'}`;

    if (typeof PROFESSIONALS_DATA !== 'undefined') {
      const targetEmail = (typeof appState !== 'undefined' && appState.currentUser?.email || '').toLowerCase();
      const targetPro = PROFESSIONALS_DATA.find(item => (targetEmail && item.email === targetEmail) || item.id === 'pro-1');
      if (targetPro) {
        if (n) targetPro.name = n;
        if (t) targetPro.trade = t;
        if (b) targetPro.bio = b;
        if (z) targetPro.zone = z;
      }
    }
    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') {
      showToast('Cambios guardados', 'Tu perfil público profesional ya está actualizado.');
    }
  }

  /* ========================================================================
     BUSCAR, OFICIOS Y CUENTA
     ======================================================================== */
  function renderBuscarScreen() {
    const listEl = document.getElementById('sp-buscar-list');
    const chipsEl = document.getElementById('sp-buscar-chips');
    if (!listEl) return;

    const cats = [
      { cat: 'all', label: 'Todos' },
      { cat: 'electricidad', label: 'Electricidad' },
      { cat: 'plomeria', label: 'Plomería' },
      { cat: 'gas', label: 'Gasistas' },
      { cat: 'cerrajeria', label: 'Cerrajería' },
      { cat: 'pintura', label: 'Pintura' },
      { cat: 'albanileria', label: 'Albañilería' },
      { cat: 'aire', label: 'Climatización' }
    ];

    if (chipsEl) {
      chipsEl.innerHTML = cats.map(c => `
        <button type="button" class="sp-filter-pill ${state.searchFilterCat === c.cat ? 'active' : ''}" onclick="SademyPP.setSearchFilter('${c.cat}')">
          ${c.label}
        </button>
      `).join('');
    }

    const q = state.searchQuery.toLowerCase();
    const filtered = getProsWithDistance(state.searchFilterCat).filter(p => {
      return !q || p.name.toLowerCase().includes(q) || p.trade.toLowerCase().includes(q) || (p.zone || '').toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="sp-pub-card" style="text-align:center;color:#5B6670;font-size:14px;">No hay profesionales con ese filtro.</div>';
      return;
    }

    listEl.innerHTML = filtered.map((p, idx) => `
      <div class="sp-pub-card" style="padding:16px;border-radius:22px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div style="display:flex;align-items:center;gap:12px;min-width:0;">
            <div class="sp-av-circle ${idx % 2 === 1 ? 'green' : ''}" style="width:50px;height:50px;font-size:16px;">${p.initials}</div>
            <div style="min-width:0;">
              <div style="font-weight:800;font-size:16px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span>${p.name}</span>
                <span class="${p.planBadgeClass || 'sp-badge-mint'}">${p.planBadgeLabel || 'VERIFICADO'}</span>
              </div>
              <div style="font-size:12.5px;color:#5B6670;font-weight:600;margin-top:2px;">${p.trade} · ${p.matricula || 'Matriculado'}</div>
              <div style="font-size:12px;color:#12795A;font-weight:700;margin-top:2px;">★ ${p.rating} (${p.reviewsCount}) · ${p.distLabel} · ${p.zone || 'Villa María'}</div>
            </div>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <div style="font-size:16px;font-weight:800;">${p.priceHint}</div>
            <div style="font-size:11.5px;color:#5B6670;font-weight:600;">llega en ~${p.etaMin} min</div>
          </div>
        </div>
        ${p.bio ? `<div style="font-size:13px;color:#5B6670;margin-top:10px;line-height:1.45;">${p.bio}</div>` : ''}
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button type="button" class="sp-btn-pill-green" style="min-height:42px;font-size:13.5px;" onclick="SademyPP.startScheduleFromHome('${p.trade}', '${p.category}', '${p.id}')">
            Agendar cita
          </button>
          <button type="button" class="sp-btn-pill-outline" style="min-height:42px;font-size:13.5px;width:auto;flex:0 0 auto;" onclick="SademyPP.openPublicProProfile('${p.id}')">
            Ver perfil
          </button>
        </div>
      </div>
    `).join('');

    renderBuscarMap(filtered);
  }

  function renderBuscarMap(pros) {
    if (typeof L === 'undefined') return;
    const el = document.getElementById('sp-leaflet-buscar');
    if (!el || el.offsetParent === null) return;
    const u = getUserCoords();
    if (!maps.buscar) {
      maps.buscar = L.map(el, { zoomControl: true, attributionControl: false }).setView([u.lat, u.lng], 13);
      addTileLayer(maps.buscar);
    }
    maps.buscarLayers.forEach(l => maps.buscar.removeLayer(l));
    maps.buscarLayers = [];

    const userM = L.marker([u.lat, u.lng], { icon: createUserIcon() }).addTo(maps.buscar).bindPopup('Tu ubicación');
    maps.buscarLayers.push(userM);

    const bounds = [[u.lat, u.lng]];
    pros.forEach(p => {
      const lat = p.lat || u.lat;
      const lng = p.lng || u.lng;
      bounds.push([lat, lng]);
      const m = L.marker([lat, lng], { icon: createProIcon(p.initials) })
        .addTo(maps.buscar)
        .bindPopup(`<strong>${p.name}</strong><br>${p.trade}<br>${p.distLabel} · ${p.priceHint}`);
      maps.buscarLayers.push(m);
    });
    if (bounds.length > 1) maps.buscar.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    setTimeout(() => maps.buscar && maps.buscar.invalidateSize(), 120);
  }

  function setSearchFilter(cat) {
    safeFeedback();
    state.searchFilterCat = cat;
    renderBuscarScreen();
  }

  function setSearchQuery(val) {
    state.searchQuery = val || '';
    renderBuscarScreen();
  }

  function getTradeSvg(icon) {
    if (icon === 'drop') return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"></path></svg>';
    if (icon === 'bolt') return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"></path></svg>';
    if (icon === 'flame') return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c4 0 7-2.7 7-6.5 0-3-2-5-3-7-1 1.5-2 2-3 2 0-3-1-6-4-8 0 4-4 6-4 12.5C5 19.3 8 22 12 22z"></path></svg>';
    if (icon === 'lock') return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V8a4 4 0 0 1 8 0v3"></path></svg>';
    if (icon === 'paint') return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="14" height="6" rx="2"></rect><path d="M17 6h3v6h-9v3M11 15v6"></path></svg>';
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="1"></rect><path d="M3 12h18M9 4v8M15 12v8"></path></svg>';
  }

  function renderOficiosScreen() {
    const grid = document.getElementById('sp-oficios-full-grid');
    if (!grid) return;
    const all = [
      { cat: 'plomeria', name: 'Plomería y Sanitarios', count: '124 pros', price: 'Desde $15.000', desc: 'Destapes, pérdidas de agua, termofusión, griferías y bombas presurizadoras.', icon: 'drop' },
      { cat: 'electricidad', name: 'Electricidad', count: '98 pros', price: 'Desde $16.500', desc: 'Tableros seccionales, térmicas, disyuntores, luminaria LED y urgencias 24h.', icon: 'bolt' },
      { cat: 'gas', name: 'Gasistas Matriculados', count: '76 matric.', price: 'Desde $22.000', desc: 'Habilitación Ecogas, estufas tiro balanceado, calderas y pruebas de hermeticidad.', icon: 'flame' },
      { cat: 'albanileria', name: 'Albañilería y Obra', count: '84 pros', price: 'Desde $25.000', desc: 'Refacciones integrales, revoques, porcelanatos, contrapisos e impermeabilización.', icon: 'brick' },
      { cat: 'pintura', name: 'Pintura y Revestimientos', count: '115 pros', price: 'Desde $6.500/m²', desc: 'Interiores, frentes, tratamiento antihumedad, microcemento y enduido.', icon: 'paint' },
      { cat: 'cerrajeria', name: 'Cerrajería 24h', count: '42 guardia', price: 'Desde $19.000', desc: 'Aperturas sin rotura, puertas blindadas, cambio de combinación y llaves.', icon: 'lock' },
      { cat: 'aire', name: 'Climatización y Split', count: '54 matric.', price: 'Desde $35.000', desc: 'Instalación Split e Inverter CACAAV, carga de gas R410A/R32 y service.', icon: 'wind' },
      { cat: 'carpinteria', name: 'Carpintería a medida', count: '39 espec.', price: 'Desde $20.000', desc: 'Ajuste de aberturas, placares, amoblamientos de cocina y reparaciones.', icon: 'tool' },
      { cat: 'herreria', name: 'Herrería y Rejas', count: '31 espec.', price: 'Desde $24.000', desc: 'Portones, soldaduras en domicilio, rejas de seguridad y cerramientos.', icon: 'shield' }
    ];
    grid.innerHTML = all.map(t => `
      <div class="sp-oficio-card-rich" onclick="SademyPP.startScheduleFromHome('${t.name}', '${t.cat}')">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="sp-trade-ic" style="margin:0;flex-shrink:0;">${getTradeSvg(t.icon)}</div>
          <div>
            <div style="font-size:16px;font-weight:800;line-height:1.2;">${t.name}</div>
            <div style="font-size:12px;color:#12795A;font-weight:700;margin-top:2px;">${t.count} · Matrícula verificada</div>
          </div>
        </div>
        <div style="font-size:13.5px;color:#5B6670;line-height:1.45;">${t.desc}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:10px;border-top:1px solid #EFE9D3;">
          <strong style="font-size:14px;">${t.price}</strong>
          <span style="font-size:13px;font-weight:700;color:#12795A;">Pedir presupuesto →</span>
        </div>
      </div>
    `).join('');
  }

  async function renderCuentaScreen() {
    const phoneInput = document.getElementById('sp-cuenta-wa-phone');
    if (phoneInput && !phoneInput.value) {
      phoneInput.value = localStorage.getItem('sademy_user_wa_phone') || '';
    }
    const u = typeof appState !== 'undefined' ? appState.currentUser : null;
    const role = typeof appState !== 'undefined' ? appState.currentRole : 'guest';
    const isLoggedIn = Boolean(u);
    const isPro = isLoggedIn && (role === 'pro' || role === 'admin');
    const isAdmin = isLoggedIn && role === 'admin' && Boolean(appState.authToken);

    const userSummary = document.getElementById('sp-cuenta-user-summary');
    if (userSummary) {
      const roleWord = isAdmin ? 'Administrador HQ' : (isPro ? 'Trabajador / Profesional' : 'Cliente');
      userSummary.textContent = u ? `Ingresaste como ${roleWord} · ${u.name} (${u.email})` : 'Ingresá con tu cuenta o registrate como cliente o trabajador';
    }
    const guestActs = document.getElementById('sp-cuenta-guest-actions');
    const authActs = document.getElementById('sp-cuenta-auth-actions');
    if (guestActs) guestActs.style.display = isLoggedIn ? 'none' : 'grid';
    if (authActs) authActs.style.display = isLoggedIn ? 'flex' : 'none';

    const mobAction = document.getElementById('sp-cuenta-mob-action-btn');
    if (mobAction) {
      if (isPro) {
        mobAction.style.display = 'inline-flex';
        mobAction.textContent = 'Panel Pro';
        mobAction.onclick = () => openProPanel('resumen');
      } else if (isLoggedIn) {
        mobAction.style.display = 'inline-flex';
        mobAction.textContent = 'Salir';
        mobAction.onclick = () => typeof logoutUser === 'function' && logoutUser();
      } else {
        mobAction.style.display = 'none';
      }
    }

    const proCard = document.getElementById('sp-cuenta-pro-card');
    if (proCard) proCard.style.display = isPro ? 'block' : 'none';
    const adminCard = document.getElementById('sp-cuenta-admin-card');
    if (adminCard) adminCard.style.display = isAdmin ? 'block' : 'none';

    const ordersList = document.getElementById('sp-cuenta-orders-list');
    if (ordersList) {
      const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders.slice(0, 3) : [];
      ordersList.innerHTML = orders.length === 0
        ? '<div style="font-size:13px;color:#5B6670;">Todavía no hay pedidos registrados.</div>'
        : orders.map(o => `
          <div style="background:#FAF7EA;border:1px solid #E6DFC4;border-radius:14px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="min-width:0;">
              <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${o.title}</div>
              <div style="font-size:11.5px;color:#5B6670;">${o.status || 'Activo'}${o.escrowCode ? ' · Custodia ' + o.escrowCode : ''}</div>
            </div>
            <button type="button" class="sp-sec-link" style="flex-shrink:0;" onclick="openMyOrdersModal('activos')">Ver</button>
          </div>
        `).join('');
    }
    const chip = document.getElementById('sp-cuenta-plan-chip');
    if (chip && typeof getActiveUserPlan === 'function') {
      const plan = getActiveUserPlan();
      chip.className = plan.badgeClass;
      chip.textContent = `${plan.name} · ${plan.commissionPercent}%`;
    }
    const savedConsent = JSON.parse(localStorage.getItem('sademy_privacy_consent') || '{}');
    const waOpt = document.getElementById('sp-privacy-wa-optin');
    const mktOpt = document.getElementById('sp-privacy-mkt-optin');
    const ckSel = document.getElementById('sp-privacy-cookies-select');
    if (waOpt && typeof savedConsent.whatsappAlertsOptIn === 'boolean') waOpt.checked = savedConsent.whatsappAlertsOptIn;
    if (mktOpt && typeof savedConsent.marketingOptIn === 'boolean') mktOpt.checked = savedConsent.marketingOptIn;
    if (ckSel && savedConsent.cookiePreference) ckSel.value = savedConsent.cookiePreference;
  }

  async function testCuentaWhatsApp() {
    safeFeedback();
    const phoneInput = document.getElementById('sp-cuenta-wa-phone');
    const phone = phoneInput ? phoneInput.value.trim() : '';
    if (!phone) {
      if (typeof showToast === 'function') showToast('Falta tu número', 'Ingresá tu número de WhatsApp primero.');
      return;
    }
    localStorage.setItem('sademy_user_wa_phone', phone);
    if (!window.SademyWhatsApp) return;
    const res = await window.SademyWhatsApp.send({
      to: phone,
      templateName: '3p_direct_integration_test_template',
      languageCode: 'en_US',
      event: 'cuenta_test'
    });
    if (res.success) {
      if (typeof playSuccessChime === 'function') playSuccessChime();
      if (typeof showToast === 'function') showToast('WhatsApp enviado', `Notificación enviada a +${res.to}.`);
    } else if (typeof showToast === 'function') {
      showToast('WhatsApp API', res.error || 'No se pudo enviar el mensaje.');
    }
  }

  /* ========================================================================
     67-SCREEN CLIENT & PRO CONTROLLERS (REAL STATE + API PERSISTENCE)
     ======================================================================== */
  const TRADE_CATALOG = [
    { cat: 'electricidad', name: 'Electricidad' },
    { cat: 'plomeria', name: 'Plomería' },
    { cat: 'gas', name: 'Gasistas' },
    { cat: 'cerrajeria', name: 'Cerrajería' },
    { cat: 'pintura', name: 'Pintura' },
    { cat: 'albanileria', name: 'Albañilería' },
    { cat: 'aire', name: 'Aire Acond.' }
  ];

  const ARMAR_CHIPS = {
    electricidad: ['Tomacorrientes sin luz', 'Salta la térmica', 'Colocar luminarias LED', 'Instalar ventilador'],
    plomeria: ['Canilla o flexible que gotea', 'Destapar cañería', 'Instalar termotanque', 'Cambio de bomba de agua'],
    gas: ['Revisión por olor / pérdida', 'Limpiar calefactor', 'Conectar cocina / horno', 'Certificación gasista'],
    cerrajeria: ['Cambiar combinación', 'Cerradura trabada', 'Abrir puerta blindada', 'Colocar cerrojo'],
    pintura: ['Pintar habitación / living', 'Arreglar humedad', 'Esmaltar aberturas', 'Frente exterior'],
    albanileria: ['Arreglar revoque', 'Colocar cerámicos', 'Impermeabilizar techo', 'Reparar pared'],
    aire: ['Limpieza y carga de gas', 'Instalar Split nuevo', 'No enfría bien', 'Pierde agua adentro']
  };

  function openArmarPedido(catOverride, tradeOverride) {
    safeFeedback();
    const homeInput = document.getElementById('sp-home-job-input');
    const typed = homeInput ? homeInput.value.trim() : '';
    if (typed) {
      state.armarPedido.desc = typed;
      if (!catOverride) {
        const inf = inferTradeFromText(typed);
        catOverride = inf.cat;
        tradeOverride = inf.name;
      }
    }
    if (catOverride) state.armarPedido.cat = catOverride;
    if (tradeOverride) state.armarPedido.trade = tradeOverride;
    const savedAddrs = getSavedAddresses();
    if (savedAddrs.length > 0 && !state.armarPedido.address) {
      state.armarPedido.address = `${savedAddrs[0].street}, Villa María`;
    }
    goScreen('armar-pedido');
  }

  function renderArmarPedidoScreen() {
    const grid = document.getElementById('sp-armar-trade-grid');
    if (grid) {
      grid.innerHTML = TRADE_CATALOG.map(t => `
        <button type="button" class="sp-trade-choice ${state.armarPedido.cat === t.cat ? 'active' : ''}" onclick="SademyPP.selectArmarTrade('${t.cat}', '${t.name}')">
          ${getTradeSvg(t.cat)}
          <span>${t.name}</span>
        </button>
      `).join('');
    }
    const chips = document.getElementById('sp-armar-quick-chips');
    if (chips) {
      const list = ARMAR_CHIPS[state.armarPedido.cat] || ARMAR_CHIPS.electricidad;
      chips.innerHTML = list.map(lbl => `
        <button type="button" class="sp-qchip" onclick="SademyPP.appendArmarChip('${lbl.replace(/'/g, '')}', this)">+ ${lbl}</button>
      `).join('');
    }
    const descEl = document.getElementById('sp-armar-desc-input');
    if (descEl) descEl.value = state.armarPedido.desc || '';
    const whenEl = document.getElementById('sp-armar-when-input');
    if (whenEl) whenEl.value = state.armarPedido.when || 'Mañana por la tarde (14 a 18 hs)';
    const addrEl = document.getElementById('sp-armar-addr-input');
    if (addrEl) addrEl.value = state.armarPedido.address || 'Av. Sarmiento 1250, Villa María';

    const pBtn = document.getElementById('sp-armar-mode-prog');
    const uBtn = document.getElementById('sp-armar-mode-urg');
    if (pBtn) pBtn.className = `sp-rd ${state.armarPedido.mode === 'programado' ? 'on' : ''}`;
    if (uBtn) uBtn.className = `sp-rd urgent ${state.armarPedido.mode === 'urgente' ? 'on' : ''}`;
    renderArmarPhotoTiles();
  }

  function selectArmarTrade(cat, trade) {
    safeFeedback();
    state.armarPedido.cat = cat;
    state.armarPedido.trade = trade;
    renderArmarPedidoScreen();
  }

  function appendArmarChip(text, btn) {
    safeFeedback();
    const descEl = document.getElementById('sp-armar-desc-input');
    const cur = (descEl ? descEl.value.trim() : '');
    const next = cur ? `${cur}. ${text}` : text;
    state.armarPedido.desc = next;
    if (descEl) descEl.value = next;
    if (btn) btn.classList.add('on');
  }

  function setArmarMode(mode) {
    safeFeedback();
    state.armarPedido.mode = mode;
    if (mode === 'urgente') state.armarPedido.when = 'Hoy lo antes posible (guardia)';
    else state.armarPedido.when = 'Mañana por la tarde (14 a 18 hs)';
    renderArmarPedidoScreen();
  }

  function renderArmarPhotoTiles() {
    const wrap = document.getElementById('sp-armar-photo-tiles');
    if (!wrap) return;
    const photos = state.armarPedido.photos || [];
    let html = photos.map((name, idx) => `
      <div class="sp-tl filled">
        <span style="font-size:18px;">📷</span>
        <span style="word-break:break-word;font-size:10.5px;">${esc(name).slice(0, 14)}</span>
        <button type="button" onclick="SademyPP.removeArmarPhoto(${idx})" style="border:0;background:transparent;color:#DC2626;font-size:11px;font-weight:800;cursor:pointer;">Quitar</button>
      </div>
    `).join('');
    if (photos.length < 3) {
      html += `
        <button type="button" class="sp-tl" onclick="document.getElementById('sp-armar-photo-file')?.click()">
          <span style="font-size:20px;">+</span>
          <span>Sumar foto</span>
        </button>
      `;
    }
    wrap.innerHTML = html;
  }

  function handleArmarPhotos(inputEl) {
    const files = Array.from(inputEl.files || []).slice(0, 3);
    state.armarPedido.photos = [...(state.armarPedido.photos || []), ...files.map(f => f.name)].slice(0, 3);
    renderArmarPhotoTiles();
  }

  function removeArmarPhoto(idx) {
    state.armarPedido.photos = (state.armarPedido.photos || []).filter((_, i) => i !== idx);
    renderArmarPhotoTiles();
  }

  async function submitArmarPedido() {
    safeFeedback();
    const desc = (document.getElementById('sp-armar-desc-input')?.value || '').trim() || `Trabajo de ${state.armarPedido.trade}`;
    const when = (document.getElementById('sp-armar-when-input')?.value || '').trim() || 'A coordinar';
    const address = (document.getElementById('sp-armar-addr-input')?.value || '').trim() || 'Villa María, Córdoba';
    state.armarPedido.desc = desc;
    state.armarPedido.when = when;
    state.armarPedido.address = address;
    state.jobDescription = desc;

    if (state.armarPedido.mode === 'urgente') {
      state.selectedEmergency = { id: 'custom', label: desc.slice(0, 34), trade: state.armarPedido.trade, cat: state.armarPedido.cat };
      state.urgenteAddress = address;
      goScreen('urgent-searching');
      return;
    }

    const matchingPros = getProsWithDistance(state.armarPedido.cat).slice(0, 3);
    const basePrices = [21500, 23800, 19900];
    const quotes = matchingPros.map((p, idx) => ({
      id: `quote-${Date.now()}-${idx}`,
      proId: p.id,
      proName: p.name,
      trade: p.trade,
      matricula: p.matricula || 'Verificada',
      rating: p.rating || 4.9,
      reviewsCount: p.reviewsCount || 24,
      totalPrice: basePrices[idx] || 22000,
      warrantyMonths: Number(p.warrantyMonths || (idx === 1 ? 12 : 6)),
      warrantyTerms: idx === 1 ? 'Garantía escrita de 12 meses en instalación y materiales.' : 'Garantía escrita de 6 meses sobre mano de obra.',
      scheduleSlot: idx === 0 ? when : (idx === 1 ? 'Pasado mañana · 9:00 hs' : 'Hoy después de las 18:00 hs'),
      note: p.bio || 'Llevo herramientas completas y repuestos homologados.'
    }));

    const orderId = `ORD-2026-${Math.floor(100 + Math.random() * 899)}`;
    const clientName = (typeof appState !== 'undefined' && appState.currentUser?.name) || 'Cliente Sademy';
    const newOrder = {
      id: orderId,
      clientId: (typeof appState !== 'undefined' && appState.currentUser?.id) || 'usr-client-001',
      clientName,
      title: desc.slice(0, 68),
      category: state.armarPedido.cat,
      categoryName: state.armarPedido.trade,
      description: desc,
      address,
      mode: 'programado',
      scheduledDay: when,
      photos: state.armarPedido.photos || [],
      status: 'Presupuestos recibidos',
      paid: false,
      completed: false,
      pin: generatePin(),
      quotes
    };

    if (typeof appState !== 'undefined') {
      if (!Array.isArray(appState.orders)) appState.orders = [];
      appState.orders.unshift(newOrder);
      if (typeof saveAppState === 'function') saveAppState();
    }

    fetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(typeof appState !== 'undefined' && appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify(newOrder)
    }).catch(() => {});

    state.pendingQuotesOrderId = orderId;
    if (typeof showToast === 'function') showToast('¡Pedido publicado!', `${quotes.length} profesionales verificados enviaron presupuesto.`);
    goScreen('presupuestos');
  }

  function selectEmergencyChip(text, trade, btn) {
    safeFeedback();
    const ta = document.getElementById('sp-urg-detail-text');
    if (ta) ta.value = text;
    document.querySelectorAll('#sp-screen-pedido-urgente .sp-qchip').forEach(c => c.classList.remove('on'));
    if (btn) btn.classList.add('on');
    const inf = inferTradeFromText(text);
    state.selectedEmergency = { id: 'custom', label: text.slice(0, 32), trade: trade || inf.name, cat: inf.cat };
  }

  function submitDetailedUrgent() {
    safeFeedback();
    const txt = (document.getElementById('sp-urg-detail-text')?.value || '').trim();
    const addr = (document.getElementById('sp-urg-detail-addr')?.value || '').trim();
    if (txt) {
      const inf = inferTradeFromText(txt);
      state.selectedEmergency = { id: 'custom', label: txt.slice(0, 32), trade: inf.name, cat: inf.cat };
      state.jobDescription = txt;
    }
    if (addr) state.urgenteAddress = addr;
    goScreen('urgent-searching');
  }

  function renderPresupuestosScreen() {
    const headEl = document.getElementById('sp-presupuestos-header');
    const listEl = document.getElementById('sp-presupuestos-list');
    if (!listEl) return;
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const order = orders.find(o => o.id === state.pendingQuotesOrderId) || orders.find(o => Array.isArray(o.quotes) && o.quotes.length > 0) || orders[0];
    if (!order) {
      if (headEl) headEl.innerHTML = '<h2>Todavía no hay presupuestos</h2>';
      listEl.innerHTML = `<button type="button" class="sp-btn-pill-green" onclick="SademyPP.openArmarPedido()">Armar mi primer pedido →</button>`;
      return;
    }
    state.pendingQuotesOrderId = order.id;
    const quotes = Array.isArray(order.quotes) && order.quotes.length > 0 ? order.quotes : getFeaturedPros().map((p, idx) => ({
      id: `q-auto-${idx}`,
      proId: p.id,
      proName: p.name,
      trade: p.trade,
      matricula: p.matricula || 'Verificada',
      rating: p.rating || 4.9,
      reviewsCount: p.reviewsCount || 32,
      totalPrice: 21500 + idx * 2400,
      warrantyMonths: idx === 1 ? 12 : 6,
      warrantyTerms: 'Garantía escrita del profesional sobre mano de obra.',
      scheduleSlot: 'Mañana 15:00 hs',
      note: p.bio
    }));

    if (headEl) {
      headEl.innerHTML = `
        <div class="sp-pub-card" style="padding:18px 20px;border-radius:22px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="sp-badge-mint">${esc(order.categoryName || 'Oficio')} · ${quotes.length} presupuestos</span>
            <h1 style="margin:6px 0 2px;font-size:24px;font-weight:800;">${esc(order.title)}</h1>
            <div style="font-size:13px;color:#5B6670;font-weight:600;">${esc(order.address || 'Villa María')} · Pago protegido con PIN</div>
          </div>
          <button type="button" class="sp-pc-btn" onclick="SademyPP.openArmarPedido()">Editar pedido</button>
        </div>
      `;
    }

    listEl.innerHTML = quotes.map((q, idx) => `
      <div class="sp-quote-card ${idx === 0 ? 'featured' : ''}">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="sp-av-circle ${idx === 1 ? 'green' : ''}" style="width:46px;height:46px;font-size:15px;">${getInitials(q.proName)}</div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <b style="font-size:16px;">${esc(q.proName)}</b>
              ${idx === 0 ? '<span class="sp-badge-mint">RECOMENDADO</span>' : ''}
            </div>
            <div style="font-size:12.5px;color:#5B6670;font-weight:600;">${esc(q.trade || 'Matriculado')} · ${Number(q.rating || 4.9).toFixed(1).replace('.', ',')} ★</div>
          </div>
        </div>
        <div style="background:#FAF7EA;border-radius:16px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:#5B6670;">PRESUPUESTO TOTAL</div>
            <div style="font-size:26px;font-weight:800;color:#131B22;">${formatARS(q.totalPrice)}</div>
          </div>
          <span class="sp-badge-mint">Garantía ${q.warrantyMonths || 6} meses</span>
        </div>
        <div style="font-size:13px;color:#2A343C;line-height:1.45;"><b>Disponible:</b> ${esc(q.scheduleSlot || 'A coordinar')}<br>${esc(q.warrantyTerms || q.note || 'Incluye revisión completa y prueba final.')}</div>
        <div style="display:flex;gap:8px;margin-top:auto;">
          <button type="button" class="sp-btn-pill-green" style="flex:1;min-height:46px;font-size:14px;" onclick="SademyPP.acceptQuoteFromList('${order.id}', '${q.id}')">Elegir y pagar protegido</button>
          <button type="button" class="sp-pc-btn" style="min-height:46px;padding:0 14px;" onclick="SademyPP.openChatScreen('${esc(q.proName).replace(/'/g, '')}', 'client', '${order.id}')">Chat</button>
        </div>
      </div>
    `).join('');
  }

  async function acceptQuoteFromList(orderId, quoteId) {
    safeFeedback();
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const order = orders.find(o => o.id === orderId);
    const quote = order && Array.isArray(order.quotes) ? (order.quotes.find(q => q.id === quoteId) || order.quotes[0]) : null;
    const price = Number((quote && quote.totalPrice) || 22800);
    const proName = (quote && quote.proName) || 'Marcos R.';
    const warrantyMonths = Number((quote && quote.warrantyMonths) || 6);
    const pin = (order && order.pin) || generatePin();

    state.activeOrder = {
      ...state.activeOrder,
      orderId,
      proId: (quote && quote.proId) || 'pro-1',
      proName,
      proInitials: getInitials(proName),
      proTrade: (quote && quote.trade) || 'Matriculado',
      summaryJob: (order && order.title) || 'Trabajo confirmado',
      priceLabor: price,
      insuranceFee: 0,
      totalEscrow: price,
      warrantyMonths,
      pin,
      trackingStep: 2
    };

    if (order) {
      order.hiredPro = { id: state.activeOrder.proId, name: proName, trade: state.activeOrder.proTrade, price };
      order.totalEscrow = price;
      order.warrantyMonths = warrantyMonths;
      order.warrantyTerms = quote && quote.warrantyTerms;
      order.paid = true;
      order.pin = pin;
      order.escrowCode = order.escrowCode || `ESCROW-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      order.status = 'En camino · Pago en custodia';
      if (typeof saveAppState === 'function') saveAppState();
    }

    fetch('/api/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(typeof appState !== 'undefined' && appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify({ action: 'accept-quote', orderId, quoteId, proName, amount: price, warrantyMonths, paid: true })
    }).catch(() => {});

    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') showToast('¡Presupuesto aceptado!', `Pago de ${formatARS(price)} en custodia. Tu PIN de liberación es ${pin}.`);
    goScreen('urgent-tracking');
  }

  /* ---- CALIFICÁ EL TRABAJO (M39 / P25) ---- */
  function openRateWork(orderId) {
    safeFeedback();
    if (orderId) state.activeOrder.orderId = orderId;
    goScreen('calificar');
  }

  function renderCalificarScreen() {
    const chip = document.getElementById('sp-cal-pro-chip');
    if (chip) {
      chip.innerHTML = `<span class="sp-av-circle green" style="width:30px;height:30px;font-size:11px;">${getInitials(state.activeOrder.proName)}</span><span>${esc(state.activeOrder.proName)} · ${esc(state.activeOrder.summaryJob)}</span>`;
    }
    const row = document.getElementById('sp-cal-stars-row');
    if (row) {
      row.innerHTML = [1, 2, 3, 4, 5].map(n => `
        <button type="button" class="sp-rate-star-btn ${n <= state.rating ? 'on' : ''}" onclick="SademyPP.setCalRating(${n})">★</button>
      `).join('');
    }
    const tags = ['Prolijo y limpio', 'Puntual', 'Precio justo', 'Explicó todo', 'Resolvió rápido'];
    const tagsEl = document.getElementById('sp-cal-tags');
    if (tagsEl) {
      tagsEl.innerHTML = tags.map(t => `
        <button type="button" class="sp-qchip ${(state.calificarTags || []).includes(t) ? 'on' : ''}" onclick="SademyPP.toggleCalTag('${t}')">${t}</button>
      `).join('');
    }
  }

  function setCalRating(n) {
    safeFeedback();
    state.rating = n;
    renderCalificarScreen();
    renderCompletedStars();
  }

  function toggleCalTag(tag) {
    safeFeedback();
    const list = state.calificarTags || [];
    state.calificarTags = list.includes(tag) ? list.filter(x => x !== tag) : [...list, tag];
    renderCalificarScreen();
  }

  function submitCalificar() {
    safeFeedback();
    const comment = (document.getElementById('sp-cal-comment')?.value || '').trim() || 'Excelente atención y trabajo terminado según presupuesto.';
    if (typeof PROFESSIONALS_DATA !== 'undefined') {
      const pro = PROFESSIONALS_DATA.find(p => p.id === state.activeOrder.proId) || PROFESSIONALS_DATA[0];
      if (pro) {
        const nextCount = (pro.reviewsCount || 30) + 1;
        pro.rating = Number((((pro.rating || 4.9) * (nextCount - 1) + state.rating) / nextCount).toFixed(2));
        pro.reviewsCount = nextCount;
        if (!Array.isArray(pro.reviewsList)) pro.reviewsList = [];
        pro.reviewsList.unshift({
          author: (typeof appState !== 'undefined' && appState.currentUser?.name) || 'Cliente Sademy',
          rating: state.rating,
          text: comment,
          date: 'Hoy'
        });
      }
    }
    if (typeof appState !== 'undefined' && Array.isArray(appState.orders)) {
      const ord = appState.orders.find(o => o.id === state.activeOrder.orderId);
      if (ord) {
        ord.completed = true;
        ord.status = 'Finalizado y calificado';
        ord.review = { stars: state.rating, comment, tags: state.calificarTags || [] };
        if (typeof saveAppState === 'function') saveAppState();
      }
    }
    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') showToast('¡Gracias por tu reseña!', 'Tu calificación ayuda a toda la comunidad Sademy.');
    goScreen('mis-pedidos');
  }

  /* ---- ACTIVIDAD (M40) & MIS PEDIDOS (M21 / P16) ---- */
  function switchActividadTab(tab) {
    safeFeedback();
    state.actividadTab = tab;
    document.querySelectorAll('[data-act-tab]').forEach(b => b.classList.toggle('active', b.dataset.actTab === tab));
    renderActividadScreen();
  }

  function renderActividadScreen() {
    const el = document.getElementById('sp-actividad-content');
    if (!el) return;
    const tab = state.actividadTab || 'pedidos';
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];

    if (tab === 'mensajes') {
      const threads = Object.keys((typeof appState !== 'undefined' && appState.chatThreads) || { 'Marcos R.': [], 'Sofía L.': [] });
      el.innerHTML = threads.map(name => `
        <button type="button" class="sp-help-card" onclick="SademyPP.openChatScreen('${esc(name).replace(/'/g, '')}', 'client')">
          <div style="display:flex;align-items:center;gap:12px;">
            <span class="sp-av-circle green" style="width:44px;height:44px;font-size:14px;">${getInitials(name)}</span>
            <div>
              <b style="font-size:15.5px;display:block;">${esc(name)}</b>
              <span style="font-size:13px;color:#5B6670;">Tocar para abrir conversación y presupuestos</span>
            </div>
          </div>
          <span style="font-weight:800;color:#12795A;">Chat →</span>
        </button>
      `).join('');
      return;
    }

    if (tab === 'avisos') {
      el.innerHTML = (state.avisos || []).map(a => `
        <button type="button" class="sp-help-card" style="${a.unread ? 'border-color:#12795A;background:#F4FAF7;' : ''}" onclick="SademyPP.openAvisoTarget('${a.id}', '${a.targetScreen}')">
          <div>
            <b style="font-size:15px;display:block;">${esc(a.title)}</b>
            <span style="font-size:13px;color:#5B6670;">${esc(a.sub)} · ${esc(a.time)}</span>
          </div>
          ${a.unread ? '<span class="sp-badge-mint">Nuevo</span>' : '<span style="color:#5B6670;">›</span>'}
        </button>
      `).join('');
      return;
    }

    el.innerHTML = orders.length === 0
      ? `<div class="sp-pub-card" style="padding:26px;text-align:center;"><h3>Todavía no tenés actividad</h3><button type="button" class="sp-btn-pill-green" style="margin-top:12px;" onclick="SademyPP.openArmarPedido()">+ Armar mi primer pedido</button></div>`
      : orders.map(o => renderOrderCardHtml(o)).join('');
  }

  function renderOrderCardHtml(o) {
    const proName = (o.hiredPro && o.hiredPro.name) || (o.quotes && o.quotes[0]?.proName) || 'Profesional asignado';
    const hasQuotes = !o.paid && Array.isArray(o.quotes) && o.quotes.length > 0;
    const isClaim = String(o.status || '').toLowerCase().includes('mediación') || String(o.status || '').toLowerCase().includes('reclamo');
    return `
      <div class="sp-order-row-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="${o.completed ? 'sp-badge-mint' : (isClaim ? 'sp-badge-amber-soft' : 'sp-badge-dark-soft')}">${esc(o.status || 'Activo')}</span>
            <h3 style="margin:6px 0 2px;font-size:17px;font-weight:800;">${esc(o.title)}</h3>
            <div style="font-size:13px;color:#5B6670;font-weight:600;">${esc(proName)} · ${esc(o.address || 'Villa María')} · Garantía ${o.warrantyMonths || 6} meses</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:19px;font-weight:800;">${formatARS(o.totalEscrow || (o.quotes && o.quotes[0]?.totalPrice) || 22800)}</div>
            ${o.paid && o.pin && !o.completed ? `<div style="font-size:12px;font-weight:800;color:#12795A;">PIN custodia: ${esc(o.pin)}</div>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:6px;border-top:1px solid #EFE9D3;">
          ${hasQuotes ? `<button type="button" class="sp-pc-btn verde" style="min-height:38px;font-size:13px;" onclick="SademyPP.openOrderQuotes('${o.id}')">Ver ${o.quotes.length} presupuestos</button>` : ''}
          ${o.paid && !o.completed ? `<button type="button" class="sp-pc-btn verde" style="min-height:38px;font-size:13px;" onclick="SademyPP.openOrderCompletion('${o.id}')">Ingresar PIN y pagar</button>` : ''}
          ${isClaim ? `<button type="button" class="sp-pc-btn" style="min-height:38px;font-size:13px;background:#FFF3D6;" onclick="SademyPP.openClaimDetail('${o.id}')">Seguimiento reclamo</button>` : `<button type="button" class="sp-pc-btn" style="min-height:38px;font-size:13px;" onclick="SademyPP.openReportProblem('${o.id}')">Garantía / Reclamo</button>`}
          <button type="button" class="sp-pc-btn" style="min-height:38px;font-size:13px;" onclick="SademyPP.openChatScreen('${esc(proName).replace(/'/g, '')}', 'client', '${o.id}')">Chat</button>
          ${o.completed ? `<button type="button" class="sp-sec-link" onclick="SademyPP.openArmarPedido('${esc(o.category || 'electricidad')}', '${esc(o.categoryName || 'Electricidad')}')">Volver a pedir →</button>` : ''}
        </div>
      </div>
    `;
  }

  function openOrderQuotes(orderId) {
    state.pendingQuotesOrderId = orderId;
    goScreen('presupuestos');
  }

  function openOrderCompletion(orderId) {
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const o = orders.find(x => x.id === orderId);
    if (o) {
      state.activeOrder.orderId = o.id;
      state.activeOrder.proName = (o.hiredPro && o.hiredPro.name) || 'Marcos R.';
      state.activeOrder.proInitials = getInitials(state.activeOrder.proName);
      state.activeOrder.summaryJob = o.title;
      state.activeOrder.totalEscrow = Number(o.totalEscrow || 24500);
      if (o.pin) state.activeOrder.pin = String(o.pin);
    }
    goScreen('completed');
  }

  function switchMisPedidosTab(tab) {
    safeFeedback();
    state.misPedidosTab = tab;
    document.querySelectorAll('[data-orders-tab]').forEach(b => b.classList.toggle('active', b.dataset.ordersTab === tab));
    renderMisPedidosScreen();
  }

  function renderMisPedidosScreen() {
    const el = document.getElementById('sp-mis-pedidos-list');
    if (!el) return;
    const tab = state.misPedidosTab || 'activos';
    const all = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const list = all.filter(o => tab === 'terminados' ? Boolean(o.completed || o.cancelled) : (!o.completed && !o.cancelled));
    el.innerHTML = list.length === 0
      ? `<div class="sp-pub-card" style="padding:26px;text-align:center;"><b>No hay pedidos en esta pestaña</b><div style="margin-top:10px;"><button type="button" class="sp-btn-pill-green" style="width:auto;" onclick="SademyPP.openArmarPedido()">+ Armar nuevo pedido</button></div></div>`
      : list.map(o => renderOrderCardHtml(o)).join('');
  }

  /* ---- CHAT 2-COL CLIENTE & PRO + ARMAR PRESUPUESTO INLINE (M14 / M41 / M42 / P13) ---- */
  function openChatScreen(threadKey, perspective, orderId) {
    safeFeedback();
    if (threadKey) state.chatState.threadKey = threadKey;
    if (perspective) state.chatState.perspective = perspective;
    if (orderId) state.chatState.orderId = orderId;
    goScreen('chat');
  }

  function goBackFromChat() {
    goScreen(state.chatState.perspective === 'pro' ? 'pro-panel' : 'actividad');
  }

  function toggleChatPerspective() {
    safeFeedback();
    state.chatState.perspective = state.chatState.perspective === 'pro' ? 'client' : 'pro';
    renderChatScreen();
  }

  function toggleChatAttachDrawer() {
    safeFeedback();
    state.chatState.attachOpen = !state.chatState.attachOpen;
    const d = document.getElementById('sp-chat-attach-drawer');
    if (d) d.style.display = state.chatState.attachOpen ? 'grid' : 'none';
  }

  function renderChatScreen() {
    const key = state.chatState.threadKey || 'Marcos R.';
    const isProView = state.chatState.perspective === 'pro';
    const modeBtn = document.getElementById('sp-chat-mob-mode-btn');
    if (modeBtn) modeBtn.textContent = isProView ? 'Vista Cliente' : 'Vista Pro';
    const mobTitle = document.getElementById('sp-chat-mob-title');
    if (mobTitle) mobTitle.textContent = key;

    const threadsMap = (typeof appState !== 'undefined' && appState.chatThreads) || {};
    const names = Array.from(new Set([key, 'Marcos R.', 'Sofía L.', ...Object.keys(threadsMap)]));
    const side = document.getElementById('sp-chat-threads-list');
    if (side) {
      side.innerHTML = `<div style="font-size:12px;font-weight:800;color:#5B6670;padding:2px 4px;">CONVERSACIONES</div>` + names.slice(0, 6).map(n => `
        <button type="button" class="sp-chat-thread-btn ${n === key ? 'active' : ''}" onclick="SademyPP.openChatScreen('${esc(n).replace(/'/g, '')}', '${state.chatState.perspective}')">
          <span class="sp-av-circle green" style="width:38px;height:38px;font-size:13px;">${getInitials(n)}</span>
          <div style="flex:1;min-width:0;">
            <b style="font-size:14px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(n)}</b>
            <span style="font-size:11.5px;color:#5B6670;">Sademy · Custodia y presupuestos</span>
          </div>
        </button>
      `).join('');
    }

    const head = document.getElementById('sp-chat-head');
    if (head) {
      head.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="sp-av-circle green" style="width:42px;height:42px;font-size:14px;">${getInitials(key)}</span>
          <div>
            <b style="font-size:16px;">${esc(key)}</b>
            <div style="font-size:12px;color:#12795A;font-weight:700;">Verificado en Sademy · ${isProView ? 'Respondiendo como Profesional' : 'Chat protegido'}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="sp-pc-btn" style="min-height:36px;font-size:12.5px;" onclick="SademyPP.toggleChatPerspective()">${isProView ? 'Cambiar a Cliente' : 'Modo Profesional'}</button>
          <button type="button" class="sp-pc-btn verde" style="min-height:36px;font-size:12.5px;" onclick="SademyPP.goScreen('armar-presupuesto')">+ Armar presupuesto</button>
        </div>
      `;
    }

    const hasPaid = (typeof appState !== 'undefined' && Array.isArray(appState.orders))
      ? appState.orders.some(o => o.paid && !o.completed && (o.hiredPro?.name === key || o.clientName === key))
      : false;
    const bar = document.getElementById('sp-chat-custody-bar');
    if (bar) {
      bar.className = `sp-chat-custody-bar ${hasPaid ? 'paid' : ''}`;
      bar.innerHTML = hasPaid
        ? '<span>✓ Custodia Escrow confirmada · Tu contacto está habilitado y la garantía escrita activa.</span>'
        : '<span>🔒 Para tu seguridad y garantía, no pases teléfonos ni pagues por fuera antes de aceptar el presupuesto.</span>';
    }

    fetch(`/api/chat?thread=${encodeURIComponent(key)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data && Array.isArray(data.messages) && data.messages.length > 0 && typeof appState !== 'undefined') {
          appState.chatThreads[key] = data.messages;
        }
        renderChatFeedItems(key);
      })
      .catch(() => renderChatFeedItems(key));
  }

  function renderChatFeedItems(key) {
    const feed = document.getElementById('sp-chat-feed');
    if (!feed) return;
    const list = (typeof appState !== 'undefined' && appState.chatThreads && appState.chatThreads[key]) || [
      { sender: 'worker', text: `Hola! Vi tu solicitud en Villa María. Contame si querés coordinar visita o te paso presupuesto por acá.`, time: '10:05' }
    ];
    feed.innerHTML = list.map(m => {
      if (m.sender === 'system') return `<div class="sp-msg-bubble system">${esc(m.text)}</div>`;
      if (m.quote) {
        const q = m.quote;
        const accepted = q.status === 'accepted';
        return `
          <div class="sp-msg-quote-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="sp-badge-mint">PRESUPUESTO FORMAL</span>
              <span style="font-size:11.5px;font-weight:800;color:#5B6670;">${esc(m.time || 'Ahora')}</span>
            </div>
            <b style="font-size:15px;">${esc(q.title || 'Trabajo presupuestado')}</b>
            <div style="font-size:12.5px;color:#5B6670;">Mano de obra ${formatARS(q.labor || 0)} · Mat. ${formatARS(q.materials || 0)}<br><b>Garantía ${q.warrantyMonths || 6} meses</b> · ${esc(q.scheduleSlot || 'A coordinar')}</div>
            <div style="font-size:21px;font-weight:800;color:#12795A;">Total: ${formatARS(q.totalPrice || 22800)}</div>
            ${accepted
              ? '<div class="sp-badge-mint" style="justify-content:center;">✓ Aceptado y en custodia</div>'
              : `<button type="button" class="sp-btn-pill-green" style="min-height:42px;font-size:13.5px;" onclick="SademyPP.acceptChatQuote('${q.quoteId}', ${q.totalPrice}, ${q.warrantyMonths || 6})">Aceptar y pagar protegido →</button>`}
          </div>
        `;
      }
      if (m.attachment) {
        return `<div class="sp-msg-bubble worker"><b>📎 ${esc(m.attachment.filename)}</b><div style="font-size:11.5px;color:#5B6670;">${esc(m.attachment.filesize || 'Adjunto')} · ${esc(m.time || '')}</div></div>`;
      }
      return `
        <div class="sp-msg-bubble ${m.sender === 'client' ? 'client' : 'worker'}">
          <div>${esc(m.text)}</div>
          <div style="font-size:10.5px;opacity:.72;text-align:right;margin-top:4px;">${esc(m.time || 'Ahora')}</div>
        </div>
      `;
    }).join('');
    feed.scrollTop = feed.scrollHeight;
  }

  async function sendChatMessageScreen() {
    const input = document.getElementById('sp-chat-input');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    input.value = '';
    const key = state.chatState.threadKey || 'Marcos R.';
    const sender = state.chatState.perspective === 'pro' ? 'worker' : 'client';
    const hasPaid = (typeof appState !== 'undefined' && Array.isArray(appState.orders))
      ? appState.orders.some(o => o.paid && !o.completed && (o.hiredPro?.name === key || o.clientName === key))
      : false;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thread: key, sender, text, hasPaidCustody: hasPaid })
      });
      const data = await res.json();
      if (data && Array.isArray(data.messages) && typeof appState !== 'undefined') {
        appState.chatThreads[key] = data.messages;
        if (data.masked && typeof showToast === 'function') {
          showToast('Contacto protegido', 'No se permiten teléfonos ni emails antes de pagar en custodia.');
        }
        renderChatFeedItems(key);
        return;
      }
    } catch (_) {}
    if (typeof appState !== 'undefined') {
      if (!appState.chatThreads[key]) appState.chatThreads[key] = [];
      appState.chatThreads[key].push({ sender, text, time: 'Ahora' });
      renderChatFeedItems(key);
    }
  }

  async function sendChatAttachment(kind) {
    safeFeedback();
    toggleChatAttachDrawer();
    const map = {
      foto: { filename: 'Foto_del_trabajo.jpg', filesize: '1.4 MB · Imagen adjunta' },
      camara: { filename: 'Video_revision_tablero.mp4', filesize: '3.2 MB · Video corto' },
      ubicacion: { filename: `Ubicación: ${state.armarPedido.address || 'Villa María, Córdoba'}`, filesize: 'Punto aproximado de visita' }
    };
    const key = state.chatState.threadKey || 'Marcos R.';
    const sender = state.chatState.perspective === 'pro' ? 'worker' : 'client';
    await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ thread: key, sender, text: `📎 ${map[kind]?.filename || 'Adjunto'}`, attachment: map[kind] })
    }).then(r => r.ok ? r.json() : null).then(data => {
      if (data && Array.isArray(data.messages) && typeof appState !== 'undefined') {
        appState.chatThreads[key] = data.messages;
        renderChatFeedItems(key);
      }
    }).catch(() => {});
  }

  function openChatQuoteBuilder(orderId, clientName, title) {
    if (orderId) state.chatState.orderId = orderId;
    if (clientName) state.chatState.threadKey = clientName;
    state.chatState.perspective = 'pro';
    const dEl = document.getElementById('sp-quote-build-desc');
    if (dEl && title) dEl.value = title;
    goScreen('armar-presupuesto');
  }

  function updateQuoteBuildTotal() {
    const l = Number(document.getElementById('sp-quote-build-labor')?.value || 0);
    const m = Number(document.getElementById('sp-quote-build-mat')?.value || 0);
    const el = document.getElementById('sp-quote-build-total');
    if (el) el.textContent = formatARS(l + m);
  }

  async function sendQuoteFromChatBuilder() {
    safeFeedback();
    const desc = document.getElementById('sp-quote-build-desc')?.value.trim() || 'Trabajo técnico profesional';
    const labor = Number(document.getElementById('sp-quote-build-labor')?.value || 18000);
    const materials = Number(document.getElementById('sp-quote-build-mat')?.value || 0);
    const totalPrice = labor + materials;
    const warrantyMonths = Number(document.getElementById('sp-quote-build-warranty')?.value || 6);
    const warrantyTerms = document.getElementById('sp-quote-build-wterms')?.value.trim() || 'Cobertura escrita sobre mano de obra.';
    const scheduleSlot = document.getElementById('sp-quote-build-slot')?.value.trim() || 'Mañana 16:00 hs';
    const key = state.chatState.threadKey || 'Marcos R.';
    const quoteId = `q-${Date.now()}`;

    const plan = getActiveProPlanData();
    const targetOrderId = state.chatState.orderId || ((typeof appState !== 'undefined' && appState.orders?.[0]?.id) || 'ORD-2026-101');
    const quotePayload = { id: quoteId, proName: state.proPanel.profileName || 'Marcos R.', totalPrice, laborPrice: labor, materialsPrice: materials, warrantyMonths, warrantyTerms, scheduleSlot };

    const resOrder = await fetch('/api/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(typeof appState !== 'undefined' && appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify({
        action: 'add-quote',
        orderId: targetOrderId,
        userId: typeof appState !== 'undefined' ? appState.currentUser?.id : null,
        proPlan: plan.id,
        quote: quotePayload
      })
    }).then(r => r.json()).catch(() => null);

    if (resOrder && resOrder.quotaExceeded) {
      if (typeof showToast === 'function') showToast('Límite mensual alcanzado', resOrder.error || 'Actualizá a PRO Destacado para cotizar sin límites.');
      openProPanel('suscripcion');
      return;
    }

    await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        thread: key,
        sender: 'worker',
        text: `Presupuesto enviado: ${desc} por ${formatARS(totalPrice)}`,
        quote: { quoteId, title: desc, labor, materials, totalPrice, warrantyMonths, warrantyTerms, scheduleSlot, status: 'pending' }
      })
    }).catch(() => {});

    if (typeof playSuccessChime === 'function') playSuccessChime();
    if (typeof showToast === 'function') showToast('Presupuesto enviado', 'El cliente ya puede aceptarlo y pagar protegido en el chat.');
    goScreen('chat');
  }

  async function acceptChatQuote(quoteId, totalPrice, warrantyMonths) {
    safeFeedback();
    const key = state.chatState.threadKey || 'Marcos R.';
    const orderId = state.chatState.orderId || ((typeof appState !== 'undefined' && appState.orders?.[0]?.id) || 'ORD-2026-101');
    await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'accept-quote-msg', thread: key, quoteId })
    }).catch(() => {});
    await acceptQuoteFromList(orderId, quoteId);
  }

  /* ---- GARANTÍA & RECLAMOS (M10 / M11 / M12 / M27 / P10 / P11) ---- */
  function renderGarantiaScreen() {
    const el = document.getElementById('sp-garantia-active-list');
    if (!el) return;
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    el.innerHTML = orders.slice(0, 3).map(o => `
      <div style="background:#FAF7EA;border:1px solid #E6DFC4;border-radius:14px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="min-width:0;">
          <b style="font-size:13.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(o.title)}</b>
          <span style="font-size:12px;color:#5B6670;">Garantía ${o.warrantyMonths || 6} meses · ${esc(o.hiredPro?.name || 'Profesional')}</span>
        </div>
        <button type="button" class="sp-sec-link" style="font-size:12.5px;" onclick="SademyPP.openReportProblem('${o.id}')">Reclamar</button>
      </div>
    `).join('');
  }

  function openReportProblem(orderId) {
    safeFeedback();
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const target = orders.find(o => o.id === orderId) || orders[0];
    state.reclamoState.orderId = (target && target.id) || state.activeOrder.orderId;
    goScreen('reclamo-nuevo');
  }

  function renderReclamoNuevoScreen() {
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const ord = orders.find(o => o.id === state.reclamoState.orderId) || { title: state.activeOrder.summaryJob, hiredPro: { name: state.activeOrder.proName }, warrantyMonths: 6 };
    const ban = document.getElementById('sp-reclamo-order-banner');
    if (ban) {
      ban.textContent = `Pedido: ${ord.title} · Profesional: ${ord.hiredPro?.name || 'Marcos R.'} · Garantía escrita ${ord.warrantyMonths || 6} meses`;
    }
    const reasons = [
      'El problema volvió a aparecer o no quedó resuelto',
      'Faltó terminar parte del trabajo presupuestado',
      'Hubo algún daño o filtración luego de la visita',
      'Diferencia en el importe o materiales'
    ];
    const rEl = document.getElementById('sp-reclamo-reasons');
    if (rEl) {
      rEl.innerHTML = reasons.map(r => `
        <button type="button" class="sp-rd ${state.reclamoState.reason === r ? 'on' : ''}" onclick="SademyPP.setReclamoReason('${r.replace(/'/g, '')}')">
          <span class="sp-rd-dot"></span>
          <span style="font-size:13.5px;font-weight:700;">${r}</span>
        </button>
      `).join('');
    }
  }

  function setReclamoReason(reason) {
    state.reclamoState.reason = reason;
    renderReclamoNuevoScreen();
  }

  function setReclamoPref(pref, btn) {
    state.reclamoState.pref = pref;
    document.querySelectorAll('#sp-screen-reclamo-nuevo .sp-qchip').forEach(c => c.classList.remove('on'));
    if (btn) btn.classList.add('on');
  }

  async function submitReclamo() {
    safeFeedback();
    const orderId = state.reclamoState.orderId || state.activeOrder.orderId;
    const detail = (document.getElementById('sp-reclamo-detail')?.value || '').trim() || 'El trabajo necesita revisión dentro del plazo de garantía.';
    if (typeof appState !== 'undefined' && Array.isArray(appState.orders)) {
      const ord = appState.orders.find(o => o.id === orderId);
      if (ord) {
        ord.status = 'En mediación · Fondos retenidos';
        ord.dispute = { id: `REC-${Math.floor(100 + Math.random() * 899)}`, reason: state.reclamoState.reason, detail, status: 'Esperando respuesta del profesional' };
        if (typeof saveAppState === 'function') saveAppState();
      }
    }
    await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'open-dispute', orderId, reason: state.reclamoState.reason, detail, preference: state.reclamoState.pref })
    }).catch(() => {});
    if (typeof showToast === 'function') showToast('Reclamo enviado', 'El profesional fue notificado y tus fondos permanecen protegidos.');
    goScreen('reclamo-detalle');
  }

  function openClaimDetail(orderId) {
    state.reclamoState.orderId = orderId;
    goScreen('reclamo-detalle');
  }

  function renderReclamoDetalleScreen() {
    const card = document.getElementById('sp-reclamo-detalle-card');
    if (!card) return;
    const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders : [];
    const ord = orders.find(o => o.id === state.reclamoState.orderId) || orders[0] || { id: state.activeOrder.orderId, title: state.activeOrder.summaryJob };
    const disp = ord.dispute || { id: 'REC-412', reason: 'Revisión técnica solicitada', status: 'Esperando respuesta del profesional', proProposal: null };
    const hasProp = Boolean(disp.proProposal);
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <span class="sp-badge-amber-soft">${esc(disp.id || 'RECLAMO')} · ${esc(disp.status)}</span>
        <span style="font-size:12.5px;color:#5B6670;font-weight:700;">${esc(ord.title)}</span>
      </div>
      <div class="sp-stepper" style="margin-top:8px;">
        <div class="sp-step-row"><div class="sp-step-rail"><div class="sp-step-mk done">✓</div><div class="sp-step-ln"></div></div><div class="sp-step-body"><b>1. Reclamo abierto</b><div style="font-size:13px;color:#5B6670;">${esc(disp.reason)}</div></div></div>
        <div class="sp-step-row"><div class="sp-step-rail"><div class="sp-step-mk ${hasProp ? 'done' : 'warn'}">${hasProp ? '✓' : '2'}</div><div class="sp-step-ln"></div></div><div class="sp-step-body"><b>2. Respuesta del profesional (24 hs)</b><div style="font-size:13px;color:#5B6670;">${hasProp ? esc(disp.proProposal) : 'El profesional recibió fotos y detalle para ofrecer solución sin costo.'}</div></div></div>
        <div class="sp-step-row"><div class="sp-step-rail"><div class="sp-step-mk">3</div></div><div class="sp-step-body" style="padding-bottom:2px;"><b>3. Confirmación y cierre</b><div style="font-size:13px;color:#5B6670;">Confirmás cuando esté solucionado o pedís intervención de Sademy.</div></div></div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${!hasProp ? `<button type="button" class="sp-pc-btn" onclick="SademyPP.proposeReclamoSolution('${ord.id}')">Registrar propuesta del profesional</button>` : ''}
        <button type="button" class="sp-btn-pill-green" style="flex:1;" onclick="SademyPP.resolveReclamo('${ord.id}', 'resolved')">¡Listo, se resolvió!</button>
        <button type="button" class="sp-pc-btn" onclick="SademyPP.resolveReclamo('${ord.id}', 'escalate')">Pedir mediación Sademy</button>
      </div>
    `;
  }

  async function proposeReclamoSolution(orderId) {
    safeFeedback();
    const proposal = 'Paso mañana a la mañana entre 9 y 11 hs para revisarlo y corregirlo sin cargo bajo garantía.';
    if (typeof appState !== 'undefined' && Array.isArray(appState.orders)) {
      const ord = appState.orders.find(o => o.id === orderId);
      if (ord) {
        ord.dispute = { ...(ord.dispute || {}), status: 'El profesional propuso una solución', proProposal: proposal };
      }
    }
    await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'propose-claim-solution', orderId, proposal })
    }).catch(() => {});
    renderReclamoDetalleScreen();
  }

  async function resolveReclamo(orderId, resolution) {
    safeFeedback();
    if (typeof appState !== 'undefined' && Array.isArray(appState.orders)) {
      const ord = appState.orders.find(o => o.id === orderId);
      if (ord && resolution !== 'escalate') {
        ord.completed = true;
        ord.status = 'Reclamo resuelto · Trabajo finalizado';
        if (typeof saveAppState === 'function') saveAppState();
      }
    }
    await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'resolve-dispute', orderId, resolution })
    }).catch(() => {});
    if (resolution === 'escalate') {
      if (typeof showToast === 'function') showToast('Mediación activada', 'Un especialista de Sademy revisará tu caso en menos de 24 hs.');
      renderReclamoDetalleScreen();
      return;
    }
    if (typeof playSuccessChime === 'function') playSuccessChime();
    goScreen('reclamo-resuelto');
  }

  /* ---- AVISOS (M16 / P14) ---- */
  function renderAvisosScreen() {
    const el = document.getElementById('sp-avisos-list');
    if (!el) return;
    el.innerHTML = (state.avisos || []).map(a => `
      <button type="button" class="sp-help-card" style="${a.unread ? 'border-color:#12795A;background:#F4FAF7;' : ''}" onclick="SademyPP.openAvisoTarget('${a.id}', '${a.targetScreen}')">
        <div>
          <b style="font-size:15px;display:block;">${esc(a.title)}</b>
          <span style="font-size:13px;color:#5B6670;">${esc(a.sub)} · ${esc(a.time)}</span>
        </div>
        ${a.unread ? '<span class="sp-badge-mint">Nuevo</span>' : '<span style="font-size:12px;color:#5B6670;">Leído</span>'}
      </button>
    `).join('');
  }

  function openAvisoTarget(id, targetScreen) {
    state.avisos = (state.avisos || []).map(a => a.id === id ? { ...a, unread: false } : a);
    const dot = document.getElementById('sp-pc-avisos-dot');
    if (dot && !state.avisos.some(a => a.unread)) dot.style.display = 'none';
    goScreen(targetScreen || 'actividad');
  }

  function markAllAvisosRead() {
    safeFeedback();
    state.avisos = (state.avisos || []).map(a => ({ ...a, unread: false }));
    const dot = document.getElementById('sp-pc-avisos-dot');
    if (dot) dot.style.display = 'none';
    renderAvisosScreen();
  }

  /* ---- TODAS LAS RESEÑAS (M25 / P15) ---- */
  function openAllReviews() {
    goScreen('resenas');
  }

  function renderResenasScreen() {
    const body = document.getElementById('sp-resenas-screen-body');
    if (!body) return;
    const list = typeof PROFESSIONALS_DATA !== 'undefined' ? PROFESSIONALS_DATA : [];
    const pro = list.find(p => p.id === state.publicProId) || list[0] || { name: 'Marcos R.', rating: 4.9, reviewsCount: 38, reviewsList: [] };
    const allRevs = [...(Array.isArray(pro.reviewsList) ? pro.reviewsList : []).map(r => ({
      name: r.author || 'Cliente Sademy',
      meta: r.date || 'Reciente',
      stars: Number(r.rating || 5),
      text: r.text || 'Excelente trabajo.'
    })), ...DEFAULT_REVIEWS];
    const filt = state.resenasFilter || 'all';
    const filtered = allRevs.filter(r => filt === 'all' || String(Math.round(r.stars)) === filt);

    body.innerHTML = `
      <div class="sp-pub-card" style="padding:22px;border-radius:26px;margin-bottom:14px;">
        <div style="font-size:13px;font-weight:700;color:#12795A;">${esc(pro.name)} · REPUTACIÓN VERIFICADA POR PIN</div>
        <div style="display:grid;grid-template-columns:140px minmax(0,1fr);gap:20px;margin-top:10px;align-items:center;">
          <div>
            <div style="font-size:44px;font-weight:800;line-height:1;">${Number(pro.rating || 4.9).toFixed(1).replace('.', ',')}</div>
            <div style="display:flex;margin:6px 0;">${starsHtml(pro.rating || 4.9, 16)}</div>
            <div style="font-size:12.5px;color:#5B6670;font-weight:600;">${pro.reviewsCount || allRevs.length} reseñas</div>
          </div>
          <div class="sp-review-bars">
            ${[[5, 88], [4, 9], [3, 3], [2, 0], [1, 0]].map(([st, pct]) => `
              <div class="sp-review-bar-row"><span style="width:28px;">${st} ★</span><div class="sp-review-bar-track"><i style="width:${pct}%"></i></div><span style="width:34px;color:#5B6670;">${pct}%</span></div>
            `).join('')}
          </div>
        </div>
        <div class="sp-quick-chips" style="margin-top:16px;">
          <button type="button" class="sp-qchip ${filt === 'all' ? 'on' : ''}" onclick="SademyPP.setResenasFilter('all')">Todas</button>
          <button type="button" class="sp-qchip ${filt === '5' ? 'on' : ''}" onclick="SademyPP.setResenasFilter('5')">5 estrellas</button>
          <button type="button" class="sp-qchip ${filt === '4' ? 'on' : ''}" onclick="SademyPP.setResenasFilter('4')">4 estrellas</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${filtered.map(r => `
          <div class="sp-pub-card" style="padding:18px;border-radius:20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${esc(r.name)}</b>
              <span style="display:flex;">${starsHtml(r.stars, 14)}</span>
            </div>
            <div style="font-size:12px;color:#5B6670;margin-top:2px;">${esc(r.meta)}</div>
            <p style="margin:8px 0 0;font-size:14.5px;line-height:1.5;">${esc(r.text)}</p>
          </div>
        `).join('')}
      </div>
    `;
  }

  function setResenasFilter(filt) {
    state.resenasFilter = filt;
    renderResenasScreen();
  }

  /* ---- DIRECCIONES (M22 / M29) & MEDIOS DE PAGO (M23 / M30) ---- */
  function getSavedAddresses() {
    if (typeof appState !== 'undefined' && appState.currentUser && Array.isArray(appState.currentUser.addresses) && appState.currentUser.addresses.length > 0) {
      return appState.currentUser.addresses;
    }
    try {
      const local = JSON.parse(localStorage.getItem('sademy_saved_addresses') || '[]');
      if (Array.isArray(local) && local.length > 0) return local;
    } catch (_) {}
    return [
      { id: 'addr-1', label: 'Casa', street: 'Av. Sarmiento 1250', notes: 'Timbre 2 · Centro, Villa María', primary: true },
      { id: 'addr-2', label: 'Estudio / Local', street: 'Corrientes 840', notes: 'Portón verde · Parque Norte', primary: false }
    ];
  }

  function saveAddresses(list) {
    localStorage.setItem('sademy_saved_addresses', JSON.stringify(list));
    if (typeof appState !== 'undefined' && appState.currentUser) {
      appState.currentUser.addresses = list;
      if (typeof saveAppState === 'function') saveAppState();
      fetch('/api/auth/privacy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
        },
        body: JSON.stringify({ action: 'update-account-data', userId: appState.currentUser.id, addresses: list })
      }).catch(() => {});
    }
  }

  function renderDireccionesScreen() {
    const el = document.getElementById('sp-direcciones-list');
    if (!el) return;
    const list = getSavedAddresses();
    el.innerHTML = list.map(a => `
      <div class="sp-order-row-card" style="flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <b style="font-size:16px;">${esc(a.label)}</b>
            ${a.primary ? '<span class="sp-badge-mint">Principal</span>' : ''}
          </div>
          <div style="font-size:13.5px;color:#5B6670;margin-top:2px;">${esc(a.street)} ${a.notes ? '· ' + esc(a.notes) : ''}</div>
        </div>
        <div style="display:flex;gap:8px;">
          ${!a.primary ? `<button type="button" class="sp-pc-btn" style="min-height:36px;font-size:12.5px;" onclick="SademyPP.setDefaultAddress('${a.id}')">Usar principal</button>` : ''}
          <button type="button" class="sp-sec-link" style="color:#DC2626;" onclick="SademyPP.deleteAddress('${a.id}')">Quitar</button>
        </div>
      </div>
    `).join('');
  }

  function saveNewAddress() {
    const label = document.getElementById('sp-new-addr-label')?.value.trim() || 'Casa';
    const street = document.getElementById('sp-new-addr-street')?.value.trim();
    const notes = document.getElementById('sp-new-addr-notes')?.value.trim() || '';
    if (!street) {
      if (typeof showToast === 'function') showToast('Falta la calle', 'Ingresá calle y altura para guardar tu dirección.');
      return;
    }
    const list = getSavedAddresses();
    list.unshift({ id: `addr-${Date.now()}`, label, street, notes, primary: list.length === 0 });
    saveAddresses(list);
    if (typeof showToast === 'function') showToast('Dirección guardada', `${label}: ${street}`);
    goScreen('direcciones');
  }

  function setDefaultAddress(id) {
    const list = getSavedAddresses().map(a => ({ ...a, primary: a.id === id }));
    saveAddresses(list);
    renderDireccionesScreen();
  }

  function deleteAddress(id) {
    const list = getSavedAddresses().filter(a => a.id !== id);
    saveAddresses(list);
    renderDireccionesScreen();
  }

  function getSavedPaymentMethods() {
    if (typeof appState !== 'undefined' && appState.currentUser && Array.isArray(appState.currentUser.paymentMethods) && appState.currentUser.paymentMethods.length > 0) {
      return appState.currentUser.paymentMethods;
    }
    try {
      const local = JSON.parse(localStorage.getItem('sademy_saved_payments') || '[]');
      if (Array.isArray(local) && local.length > 0) return local;
    } catch (_) {}
    return [
      { id: 'pay-1', type: 'Mercado Pago', detail: 'Cuenta vinculada · Custodia instantánea', primary: true },
      { id: 'pay-2', type: 'Visa Débito', detail: 'Terminada en 4829 · Banco Córdoba', primary: false }
    ];
  }

  function savePaymentMethods(list) {
    localStorage.setItem('sademy_saved_payments', JSON.stringify(list));
    if (typeof appState !== 'undefined' && appState.currentUser) {
      appState.currentUser.paymentMethods = list;
      if (typeof saveAppState === 'function') saveAppState();
      fetch('/api/auth/privacy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
        },
        body: JSON.stringify({ action: 'update-account-data', userId: appState.currentUser.id, paymentMethods: list })
      }).catch(() => {});
    }
  }

  function renderMediosPagoScreen() {
    const el = document.getElementById('sp-medios-pago-list');
    if (!el) return;
    const list = getSavedPaymentMethods();
    el.innerHTML = list.map(m => `
      <div class="sp-order-row-card" style="flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <b style="font-size:16px;">${esc(m.type)}</b>
            ${m.primary ? '<span class="sp-badge-mint">Predeterminado</span>' : ''}
          </div>
          <div style="font-size:13.5px;color:#5B6670;margin-top:2px;">${esc(m.detail)}</div>
        </div>
        <div style="display:flex;gap:8px;">
          ${!m.primary ? `<button type="button" class="sp-pc-btn" style="min-height:36px;font-size:12.5px;" onclick="SademyPP.setDefaultPaymentMethod('${m.id}')">Usar predeterminado</button>` : ''}
          <button type="button" class="sp-sec-link" style="color:#DC2626;" onclick="SademyPP.deletePaymentMethod('${m.id}')">Quitar</button>
        </div>
      </div>
    `).join('');
  }

  function saveNewPaymentMethod() {
    const type = document.getElementById('sp-new-pay-type')?.value || 'Mercado Pago';
    const label = document.getElementById('sp-new-pay-label')?.value.trim() || 'Cuenta verificada';
    const list = getSavedPaymentMethods();
    list.unshift({ id: `pay-${Date.now()}`, type, detail: `Identificador: ${label}`, primary: list.length === 0 });
    savePaymentMethods(list);
    if (typeof showToast === 'function') showToast('Medio de pago guardado', `${type} listo para pagos protegidos.`);
    goScreen('medios-pago');
  }

  function setDefaultPaymentMethod(id) {
    const list = getSavedPaymentMethods().map(p => ({ ...p, primary: p.id === id }));
    savePaymentMethods(list);
    renderMediosPagoScreen();
  }

  function deletePaymentMethod(id) {
    const list = getSavedPaymentMethods().filter(p => p.id !== id);
    savePaymentMethods(list);
    renderMediosPagoScreen();
  }

  /* ---- AYUDA & ARTÍCULOS (M24 / M32..M34 / P18) ---- */
  const AYUDA_ARTICLES = [
    { slug: 'custodia', title: 'Cómo funciona el pago en custodia y el PIN', summary: 'Tu plata queda resguardada y el profesional recién cobra cuando le das tu PIN de 4 dígitos.', body: 'Cuando abonás en Sademy, el dinero ingresa en una cuenta de custodia protegida. Al finalizar el trabajo y verificar que todo quedó en condiciones, le entregás tu PIN de 4 dígitos al profesional para liberar los fondos. Si no estás conforme, podés abrir un reclamo antes de dar el PIN y el dinero permanece retenido.' },
    { slug: 'garantia', title: 'Qué cubre la garantía del profesional', summary: 'La garantía la ofrece cada profesional y figura por escrito en el presupuesto.', body: 'Sademy exige a cada profesional indicar por escrito los meses de garantía (3, 6 o 12 meses) y qué tareas cubre dentro del presupuesto formal. Si el problema vuelve dentro de ese plazo, podés abrir un reclamo desde Mis pedidos para que el profesional coordine una solución sin costo o medie nuestro equipo.' },
    { slug: 'urgente', title: 'Cómo funciona el modo Urgente 24h', summary: 'Prioridad con profesionales matriculados de guardia cerca de tu dirección.', body: 'Al pedir una urgencia, notificamos en segundos a profesionales verificados con guardia activa en tu zona. Comparás su tiempo estimado de llegada y precio antes de confirmar, y luego seguís el recorrido en el mapa en vivo.' }
  ];

  function renderAyudaScreen() {
    const el = document.getElementById('sp-ayuda-list');
    if (!el) return;
    el.innerHTML = AYUDA_ARTICLES.map(a => `
      <button type="button" class="sp-help-card" onclick="SademyPP.openAyudaArticle('${a.slug}')">
        <div>
          <b style="font-size:16px;display:block;">${esc(a.title)}</b>
          <span style="font-size:13px;color:#5B6670;">${esc(a.summary)}</span>
        </div>
        <span style="font-weight:800;color:#12795A;">Leer →</span>
      </button>
    `).join('');
  }

  function openAyudaArticle(slug) {
    state.ayudaSlug = slug || 'custodia';
    goScreen('ayuda-articulo');
  }

  function renderAyudaArticleScreen() {
    const art = AYUDA_ARTICLES.find(a => a.slug === state.ayudaSlug) || AYUDA_ARTICLES[0];
    const tEl = document.getElementById('sp-ayuda-art-title');
    const bEl = document.getElementById('sp-ayuda-art-body');
    if (tEl) tEl.textContent = 'Centro de ayuda';
    if (bEl) {
      bEl.innerHTML = `
        <span class="sp-badge-mint">GUÍA OFICIAL SADEMY</span>
        <h1 style="margin:10px 0 8px;font-size:24px;font-weight:800;">${esc(art.title)}</h1>
        <p style="font-size:15px;line-height:1.6;color:#2A343C;margin:0 0 18px;">${esc(art.body)}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="sp-btn-pill-green" style="width:auto;" onclick="SademyPP.openArmarPedido()">Armar un pedido →</button>
          <button type="button" class="sp-pc-btn" onclick="SademyPP.goScreen('garantia')">Ver Garantía y Reclamos</button>
        </div>
      `;
    }
  }

  /* ---- PRO RETIRAR (M31), EDITAR PERFIL (M15), SOLICITUD ESTADO (M26/M35) & CRM HELPERS ---- */
  function renderProRetirarScreen() {
    const card = document.getElementById('sp-pro-retirar-card');
    if (!card) return;
    const plan = getActiveProPlanData();
    const gross = state.proPanel.withdrawable;
    const fee = Math.round(gross * plan.commissionRate);
    const net = Math.max(0, gross - fee);
    const alias = (typeof appState !== 'undefined' && appState.currentUser?.payoutAlias) || 'marcos.electricista.mp';
    card.innerHTML = `
      <div>
        <div style="font-size:12px;font-weight:800;color:#5B6670;">SALDO NETO DISPONIBLE</div>
        <div style="font-size:36px;font-weight:800;color:#12795A;margin-top:4px;">${formatARS(net)}</div>
        <div style="font-size:13px;color:#5B6670;margin-top:2px;">Bruto ${formatARS(gross)} · Comisión ${plan.commissionPercent}% (-${formatARS(fee)}) · Acreditación: <b>${plan.payoutSlaLabel}</b></div>
      </div>
      <div>
        <label style="font-size:12.5px;font-weight:800;color:#131B22;display:block;margin-bottom:6px;">CBU / CVU / Alias destino</label>
        <label class="sp-cream-input-row"><input id="sp-retirar-alias-input" type="text" value="${esc(alias)}"></label>
      </div>
      <button type="button" class="sp-btn-pill-green" style="min-height:54px;" onclick="SademyPP.confirmProWithdrawScreen()">Confirmar retiro ahora →</button>
    `;
  }

  function confirmProWithdrawScreen() {
    const aliasVal = document.getElementById('sp-retirar-alias-input')?.value.trim();
    const inp = document.getElementById('sp-pro-cbu-input');
    if (inp && aliasVal) inp.value = aliasVal;
    if (typeof appState !== 'undefined' && appState.currentUser && aliasVal) {
      appState.currentUser.payoutAlias = aliasVal;
    }
    withdrawProPanel();
    openProPanel('cobros');
  }

  function openProEditPublicProfile() {
    goScreen('pro-editar-perfil');
  }

  function renderProEditPublicScreen() {
    const p = state.proPanel;
    const fields = {
      'sp-edit-pub-name': p.profileName,
      'sp-edit-pub-trade': p.profileTrade,
      'sp-edit-pub-bio': p.profileBio,
      'sp-edit-pub-zone': p.profileZone,
      'sp-edit-pub-hours': p.profileHours
    };
    Object.keys(fields).forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = fields[id] || '';
    });
  }

  function saveProPublicEditScreen() {
    const map = [
      ['sp-edit-pub-name', 'sp-pro-input-name'],
      ['sp-edit-pub-trade', 'sp-pro-input-trade'],
      ['sp-edit-pub-bio', 'sp-pro-input-bio'],
      ['sp-edit-pub-zone', 'sp-pro-input-zone'],
      ['sp-edit-pub-hours', 'sp-pro-input-hours']
    ];
    map.forEach(([src, dst]) => {
      const sEl = document.getElementById(src);
      const dEl = document.getElementById(dst);
      if (sEl && dEl && sEl.value.trim()) dEl.value = sEl.value.trim();
    });
    saveProProfileChanges();
    openProPanel('perfil');
  }

  function openProUrgentDetail(kind) {
    const card = document.getElementById('sp-pro-solicitud-estado-card');
    if (card) {
      const accepted = kind !== 'rejected';
      card.innerHTML = accepted ? `
        <span class="sp-badge-mint" style="align-self:flex-start;">✓ SOLICITUD URGENTE ACEPTADA</span>
        <h2 style="margin:0;font-size:24px;font-weight:800;">El cliente ya ve que vas en camino</h2>
        <p style="margin:0;font-size:14px;color:#5B6670;">Dirección: <b>Av. Sarmiento 1250</b> · Tarifa acordada: <b>$24.500</b> en custodia. Al finalizar pedile el PIN de 4 dígitos para liberar el pago.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="sp-btn-pill-green" style="flex:1;" onclick="SademyPP.openChatScreen('Cliente · Av. Sarmiento 1250', 'pro')">Chatear con el cliente</button>
          <button type="button" class="sp-pc-btn" onclick="SademyPP.goScreen('urgent-tracking')">Ver mapa en vivo</button>
        </div>
      ` : `
        <span class="sp-badge-amber-soft" style="align-self:flex-start;">SOLICITUD RECHAZADA</span>
        <h2 style="margin:0;font-size:24px;font-weight:800;">Pedido derivado al siguiente profesional</h2>
        <p style="margin:0;font-size:14px;color:#5B6670;">No afecta tu reputación. Si necesitás descansar, podés pausar tu guardia hasta retomar.</p>
        <button type="button" class="sp-btn-pill-dark" onclick="SademyPP.openProPanel('resumen')">Volver al panel →</button>
      `;
    }
    goScreen('pro-solicitud-estado');
  }

  async function proRespondOrder(orderId, action) {
    safeFeedback();
    if (typeof appState !== 'undefined' && Array.isArray(appState.orders)) {
      const ord = appState.orders.find(o => o.id === orderId);
      if (ord) {
        ord.status = action === 'accept-request' ? 'Confirmado por profesional' : 'Rechazada';
        if (typeof saveAppState === 'function') saveAppState();
      }
    }
    await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, orderId, proName: state.proPanel.profileName })
    }).catch(() => {});
    if (action === 'accept-request') {
      if (typeof playSuccessChime === 'function') playSuccessChime();
      openProUrgentDetail('accepted');
    } else {
      renderProPanel();
    }
  }

  function switchCobrosSubTab(sub) {
    safeFeedback();
    state.cobrosSubTab = sub;
    renderProCobrosSubview(getActiveProPlanData());
  }

  function switchClientesSubTab(sub) {
    safeFeedback();
    state.clientesSubTab = sub;
    renderProClientesSubview(getActiveProPlanData());
  }

  function setSolicitudesFilter(filt) {
    safeFeedback();
    state.solicitudesFilter = filt;
    const usedQuotes = typeof appState !== 'undefined' && appState.currentUser ? (Number(appState.currentUser.proQuotesUsedThisMonth) || 0) : 0;
    renderProSolicitudesSubview(getActiveProPlanData(), usedQuotes);
  }

  function setClientesSearch(val) {
    state.clientesSearch = val;
    renderProClientesSubview(getActiveProPlanData());
  }

  function deleteProExpense(id) {
    if (typeof deleteCrmExpense === 'function') deleteCrmExpense(id);
    if (typeof appState !== 'undefined' && appState.currentUser) {
      fetch('/api/professionals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'crm-delete-expense', userId: appState.currentUser.id, expenseId: id })
      }).catch(() => {});
    }
    renderProCobrosSubview(getActiveProPlanData());
  }

  function claimProReward(id) {
    if (typeof claimSademyReward === 'function') claimSademyReward(id);
    renderProCobrosSubview(getActiveProPlanData());
  }

  function handleInitialHash() {
    const h = (window.location.hash || '').replace('#', '').toLowerCase();
    if (h === 'buscar') switchBottomNav('buscar');
    else if (h === 'actividad') switchBottomNav('actividad');
    else if (h === 'oficios') switchBottomNav('oficios');
    else if (h === 'cuenta') switchBottomNav('cuenta');
    else if (h === 'mis-pedidos') goScreen('mis-pedidos');
    else if (h === 'ayuda') goScreen('ayuda');
    else if (h === 'garantia') goScreen('garantia');
    else if (h === 'armar') openArmarPedido();
    else if (h === 'pro' || h === 'sademy-pro') openProPanel('resumen');
  }

  function toggleMobProEdit() {
    safeFeedback();
    const card = document.getElementById('sp-pro-edit-card');
    const lbl = document.getElementById('sp-mob-edit-profile-lbl');
    if (!card) return;
    const isOpen = card.classList.toggle('is-mob-open');
    if (isOpen) {
      if (lbl) lbl.textContent = 'Guardar perfil público';
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      saveProProfileChanges();
      if (lbl) lbl.textContent = 'Editar perfil público';
    }
  }

  /* ========================================================================
     MASCOTA HERO PC · SALUDO SILENCIOSO (WEBGL + FALLBACK 2D) -> LOGO ORIGINAL
     ======================================================================== */
  const mascotGreet = {
    initialized: false,
    hasPlayedOnce: false,
    rafId: null,
    gl: null,
    glTex: null,
    ctx2d: null,
    offCanvas: null,
    offCtx: null,
    safetyTimer: null
  };

  function setupMascotRenderer(canvas) {
    if (mascotGreet.gl || mascotGreet.ctx2d) return true;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (gl) {
      const vsSrc = 'attribute vec2 a_pos; varying vec2 v_uv; void main(){ gl_Position=vec4(a_pos,0.0,1.0); v_uv=vec2((a_pos.x+1.0)*0.5, (1.0-a_pos.y)*0.5); }';
      const fsSrc = [
        'precision mediump float;',
        'uniform sampler2D u_tex;',
        'varying vec2 v_uv;',
        'void main(){',
        '  vec3 rgb = texture2D(u_tex, vec2(v_uv.x, v_uv.y * 0.5)).rgb;',
        '  float a = texture2D(u_tex, vec2(v_uv.x, 0.5 + v_uv.y * 0.5)).r;',
        '  a = smoothstep(0.03, 0.98, a);',
        '  vec3 keyBg = vec3(0.7765, 0.9216, 0.8588);',
        '  vec3 fg = a > 0.02 ? clamp((rgb - (1.0 - a) * keyBg) / a, 0.0, 1.0) : vec3(0.0);',
        '  gl_FragColor = vec4(fg * a, a);',
        '}'
      ].join('\n');

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
      };
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (vs && fs) {
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, 1, 1, -1, -1, 1, -1]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(prog, 'a_pos');
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

          mascotGreet.gl = gl;
          mascotGreet.glTex = tex;
          return true;
        }
      }
    }

    // 2D Canvas fallback
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const off = document.createElement('canvas');
    off.width = 256;
    off.height = 512;
    mascotGreet.ctx2d = ctx;
    mascotGreet.offCanvas = off;
    mascotGreet.offCtx = off.getContext('2d', { willReadFrequently: true });
    return true;
  }

  function drawMascotVideoFrame(video, canvas, stage) {
    if (video.readyState < 2) return false;
    if (mascotGreet.gl) {
      const gl = mascotGreet.gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, mascotGreet.glTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      stage.classList.add('is-canvas-active');
      return true;
    }
    if (mascotGreet.ctx2d && mascotGreet.offCtx) {
      const w = 256;
      const h = 256;
      mascotGreet.offCtx.drawImage(video, 0, 0, w, h * 2);
      const topImg = mascotGreet.offCtx.getImageData(0, 0, w, h);
      const botImg = mascotGreet.offCtx.getImageData(0, h, w, h);
      const tData = topImg.data;
      const bData = botImg.data;
      for (let i = 0; i < tData.length; i += 4) {
        tData[i + 3] = bData[i];
      }
      mascotGreet.ctx2d.putImageData(topImg, 0, 0);
      stage.classList.add('is-canvas-active');
      return true;
    }
    return false;
  }

  function stopMascotRenderLoop() {
    if (mascotGreet.rafId) {
      cancelAnimationFrame(mascotGreet.rafId);
      mascotGreet.rafId = null;
    }
  }

  function runMascotRenderLoop() {
    stopMascotRenderLoop();
    const video = document.getElementById('sp-mascot-greet-video');
    const canvas = document.getElementById('sp-mascot-greet-canvas');
    const stage = document.getElementById('sp-mascot-greet-stage');
    if (!video || !canvas || !stage) return;

    const tick = () => {
      drawMascotVideoFrame(video, canvas, stage);
      if (!video.paused && !video.ended) {
        mascotGreet.rafId = requestAnimationFrame(tick);
      } else {
        mascotGreet.rafId = null;
      }
    };
    mascotGreet.rafId = requestAnimationFrame(tick);
  }

  function settleMascotAtEnd() {
    stopMascotRenderLoop();
    if (mascotGreet.safetyTimer) {
      clearTimeout(mascotGreet.safetyTimer);
      mascotGreet.safetyTimer = null;
    }
    const video = document.getElementById('sp-mascot-greet-video');
    if (video && !video.paused) video.pause();
    const card = document.getElementById('sp-pc-hero-visual');
    if (card) card.classList.add('is-greet-done');
  }

  function pauseMascotGreetIfOffscreen() {
    settleMascotAtEnd();
  }

  function initMascotGreetOnce() {
    if (mascotGreet.initialized) return;
    const video = document.getElementById('sp-mascot-greet-video');
    const canvas = document.getElementById('sp-mascot-greet-canvas');
    const stage = document.getElementById('sp-mascot-greet-stage');
    if (!video || !canvas || !stage) return;

    mascotGreet.initialized = true;
    setupMascotRenderer(canvas);
    video.addEventListener('ended', settleMascotAtEnd);
    video.addEventListener('error', settleMascotAtEnd);
    video.addEventListener('playing', () => {
      runMascotRenderLoop();
      if (mascotGreet.safetyTimer) clearTimeout(mascotGreet.safetyTimer);
      mascotGreet.safetyTimer = setTimeout(settleMascotAtEnd, 1350);
    });
  }

  function startInitialMascotGreet() {
    const stage = document.getElementById('sp-mascot-greet-stage');
    const video = document.getElementById('sp-mascot-greet-video');
    const card = document.getElementById('sp-pc-hero-visual');
    if (!stage || !video || window.innerWidth < 768) return;

    initMascotGreetOnce();
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      mascotGreet.hasPlayedOnce = true;
      settleMascotAtEnd();
      return;
    }

    mascotGreet.hasPlayedOnce = true;
    if (card) card.classList.remove('is-greet-done');
    video.muted = true;
    video.currentTime = 0;
    mascotGreet.safetyTimer = setTimeout(settleMascotAtEnd, 1900);
    const p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch(settleMascotAtEnd);
    }
  }

  function init() {
    document.body.classList.add('sp-shell-active');
    setHomeMode('programado');
    renderHomeNearbyPros();
    renderCompletedStars();
    syncDesktopHeader('home');
    handleInitialHash();
    if (typeof syncPlanEverywhere === 'function') syncPlanEverywhere();
    startInitialMascotGreet();
    window.addEventListener('resize', () => {
      if (state.currentScreen === 'pro-public') renderPublicProTabsVisibility();
      if (window.innerWidth >= 768 && state.currentScreen === 'home' && state.homeMode === 'programado' && !mascotGreet.hasPlayedOnce) {
        startInitialMascotGreet();
      }
    });
    if (window.SademyWhatsApp) {
      window.SademyWhatsApp.checkStatus();
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    state,
    goScreen,
    setHomeMode,
    switchBottomNav,
    goHowItWorks,
    startScheduleFromHome,
    updateJobDescription,
    handleSchedulePhotos,
    selectEmergency,
    startUrgentFlow,
    pickDay,
    pickTime,
    pickSchedulePro,
    confirmScheduledOrder,
    acceptUrgentOffer,
    setTrackingStep,
    openTrackChat,
    callTrackedPro,
    handlePinInput,
    handlePinKeydown,
    setRating,
    releaseEscrowAndReview,
    openOrderDispute,
    openPublicProProfile,
    goBackFromProProfile,
    switchPublicProTab,
    bookPublicPro,
    shareProProfile,
    openProPanel,
    openOwnPublicProProfile,
    switchProTab,
    renderProPanel,
    renderHomeNearbyPros,
    renderBuscarScreen,
    togglePriorityWhatsAppAlerts,
    sendPriorityWhatsAppTest,
    addProTeamMember,
    removeProTeamMember,
    submitB2BBid,
    toggleClientPinReveal,
    toggleProGuardia,
    setProUrgentState,
    withdrawProPanel,
    uploadProInsurance,
    saveProProfileChanges,
    toggleMobProEdit,
    setSearchFilter,
    setSearchQuery,
    syncDesktopHeader,
    renderCuentaScreen,
    testCuentaWhatsApp,
    refreshMaps,
    openArmarPedido,
    selectArmarTrade,
    appendArmarChip,
    setArmarMode,
    handleArmarPhotos,
    removeArmarPhoto,
    submitArmarPedido,
    selectEmergencyChip,
    submitDetailedUrgent,
    acceptQuoteFromList,
    openRateWork,
    setCalRating,
    toggleCalTag,
    submitCalificar,
    switchActividadTab,
    openOrderQuotes,
    openOrderCompletion,
    switchMisPedidosTab,
    openChatScreen,
    goBackFromChat,
    toggleChatPerspective,
    toggleChatAttachDrawer,
    sendChatMessageScreen,
    sendChatAttachment,
    openChatQuoteBuilder,
    updateQuoteBuildTotal,
    sendQuoteFromChatBuilder,
    acceptChatQuote,
    openReportProblem,
    setReclamoReason,
    setReclamoPref,
    submitReclamo,
    openClaimDetail,
    proposeReclamoSolution,
    resolveReclamo,
    openAvisoTarget,
    markAllAvisosRead,
    openAllReviews,
    setResenasFilter,
    saveNewAddress,
    setDefaultAddress,
    deleteAddress,
    saveNewPaymentMethod,
    setDefaultPaymentMethod,
    deletePaymentMethod,
    openAyudaArticle,
    confirmProWithdrawScreen,
    openProEditPublicProfile,
    saveProPublicEditScreen,
    openProUrgentDetail,
    proRespondOrder,
    switchCobrosSubTab,
    switchClientesSubTab,
    setSolicitudesFilter,
    setClientesSearch,
    deleteProExpense,
    claimProReward
  };
})();
