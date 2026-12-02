/**
 * SADEMY PIXEL-PERFECT 6-SCREEN FLOW, REAL MAPS (LEAFLET) & REAL DATA CONTROLLER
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
    for (let i = 0; i < 6; i++) {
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

  const TRADES_CATALOG = [
    { cat: 'plomeria', name: 'Plomería', count: '124 pros', icon: 'drop' },
    { cat: 'electricidad', name: 'Electricidad', count: '98 pros', icon: 'bolt' },
    { cat: 'gas', name: 'Gasistas', count: '76 matric.', icon: 'flame' },
    { cat: 'albanileria', name: 'Albañilería', count: '84 espec.', icon: 'brick' },
    { cat: 'pintura', name: 'Pintura', count: '115 pros', icon: 'paint' },
    { cat: 'cerrajeria', name: 'Cerrajería', count: '42 guardia', icon: 'lock' }
  ];

  const state = {
    currentScreen: 'home',
    homeMode: 'programado',
    activeNavTab: 'inicio',
    selectedTradeName: 'Electricidad',
    selectedTradeCat: 'electricidad',
    jobDescription: 'Colocar luminarias LED bajo alacena y revisar la térmica del tablero.',
    selectedDayIdx: 1,
    selectedTimeSlot: '8:00 – 10:00',
    selectedScheduleProId: null,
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
      proSubtitle: 'Electricista · ERSEPT #4982 · 4,9 (38 trabajos)',
      proLat: -32.3920,
      proLng: -63.2300,
      proPhone: '+5493534418212',
      summaryJob: 'Luminarias LED + revisión de tablero',
      priceLabor: 16500,
      insuranceFee: 1800,
      totalEscrow: 18300,
      pin: '7412',
      etaMin: 6,
      distanceKm: '0,8 km',
      trackingStep: 2
    },
    rating: 5,
    searchQuery: '',
    searchFilterCat: 'all'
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
    return Number(digits) || 18000;
  }

  function formatARS(num) {
    return '$' + Number(num || 0).toLocaleString('es-AR');
  }

  function getInitials(name) {
    return String(name || 'PR').split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase();
  }

  function getProsWithDistance(cat) {
    const list = typeof PROFESSIONALS_DATA !== 'undefined' ? PROFESSIONALS_DATA : [];
    const u = getUserCoords();
    const filtered = (!cat || cat === 'all') ? list : list.filter(p => p.category === cat);
    const source = filtered.length > 0 ? filtered : list.slice(0, 2);
    return source.map(p => {
      const km = calcDistanceKm(u.lat, u.lng, p.lat || -32.4110, p.lng || -63.2420);
      const eta = Math.max(4, Math.round(km * 4.5));
      return {
        ...p,
        distKm: km,
        distLabel: `${km.toFixed(1).replace('.', ',')} km`,
        etaMin: eta,
        numericPrice: parsePriceARS(p.priceHint),
        initials: getInitials(p.name)
      };
    }).sort((a, b) => a.distKm - b.distKm);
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
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
  }

  function createProIcon(label, bg = '#F2A629') {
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
      html: `<div class="sp-lf-home-pin"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l9 8h-3v9h-5v-6H11v6H6v-9H3l9-8z"/></svg></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  }

  function renderUrgenteMap() {
    if (typeof L === 'undefined') return;
    const el = document.getElementById('sp-leaflet-urgente');
    if (!el) return;
    const u = getUserCoords();
    const pros = getProsWithDistance('all').slice(0, 6);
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
    if (!el) return;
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
      color: '#197751',
      weight: 1.5,
      opacity: 0.3,
      fillColor: '#197751',
      fillOpacity: 0.03
    }).addTo(maps.searching);

    const innerCircle = L.circle([u.lat, u.lng], {
      radius: 1300,
      color: '#197751',
      weight: 1.5,
      opacity: 0.5,
      fillColor: '#197751',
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
    if (!el) return;
    const u = getUserCoords();
    const o = state.activeOrder;
    const startLat = o.proLat || -32.3920;
    const startLng = o.proLng || -63.2300;

    // Interpolar posición según paso actual (1..4)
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
      { color: '#197751', weight: 4.5, dashArray: '4 10', opacity: 0.9 }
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
    if (state.currentScreen === 'home' && state.homeMode === 'urgente') renderUrgenteMap();
    if (state.currentScreen === 'urgent-searching') renderUrgentSearchingScreen();
    if (state.currentScreen === 'urgent-tracking') renderTrackingScreen();
    if (state.currentScreen === 'buscar') renderBuscarScreen();
    renderDesktopProsShowcase();
  }

  function renderDesktopProsShowcase() {
    const grid = document.getElementById('sp-desktop-pros-grid');
    if (!grid) return;
    const pros = getProsWithDistance('all').slice(0, 6);
    grid.innerHTML = pros.map(p => `
      <div class="sp-desk-pro-card">
        <div class="sp-desk-pro-top">
          <img src="${p.avatar || 'assets/marcos.jpg'}" alt="${p.name}" class="sp-desk-pro-photo">
          <div style="min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <strong style="font-size:15px; color:#111C18;">${p.name}</strong>
              <span class="sp-badge-mint" style="margin-left:0;">VERIFICADO</span>
            </div>
            <div style="font-size:12.5px; color:#5C6660; margin-top:2px;">${p.trade}</div>
          </div>
        </div>
        <div style="font-size:12.5px; color:#5C6660; line-height:1.45;">
          ${p.zone || 'Villa María, Córdoba'} · <strong>${p.distLabel}</strong> · ★ ${p.rating} (${p.reviewsCount})
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; margin-top:auto; padding-top:10px; border-top:1px solid #EAE5D8;">
          <div>
            <span style="font-size:11px; color:#7A837D; display:block;">Desde</span>
            <strong style="font-size:16px; color:#111C18;">${p.priceHint}</strong>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="sp-btn-outline-pill" style="padding:7px 12px; font-size:12px;" onclick="if(typeof openProDetailModal==='function') openProDetailModal('${p.id}')">Perfil</button>
            <button type="button" class="sp-btn-green-pill" style="width:auto; padding:7px 14px; font-size:12.5px;" onclick="SademyPP.startScheduleFromHome('${p.trade}', '${p.category}')">Agendar</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  function goScreen(screenId) {
    safeFeedback();
    state.currentScreen = screenId;
    document.querySelectorAll('.sp-screen').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(`sp-screen-${screenId}`);
    if (target) target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (screenId === 'home' && state.homeMode === 'urgente') renderUrgenteMap();
    if (screenId === 'schedule') renderScheduleScreen();
    if (screenId === 'urgent-searching') renderUrgentSearchingScreen();
    if (screenId === 'urgent-tracking') renderTrackingScreen();
    if (screenId === 'completed') renderCompletedScreen();
    if (screenId === 'buscar') renderBuscarScreen();
    if (screenId === 'oficios') renderOficiosScreen();
    if (screenId === 'cuenta') renderCuentaScreen();
  }

  function setHomeMode(mode) {
    safeFeedback();
    state.homeMode = mode;
    const btnProg = document.getElementById('sp-tab-programado');
    const btnUrg = document.getElementById('sp-tab-urgente');
    const paneProg = document.getElementById('sp-pane-programado');
    const paneUrg = document.getElementById('sp-pane-urgente');

    if (mode === 'programado') {
      if (btnProg) btnProg.className = 'sp-mode-tab is-programado-active';
      if (btnUrg) btnUrg.className = 'sp-mode-tab';
      if (paneProg) paneProg.style.display = 'block';
      if (paneUrg) paneUrg.style.display = 'none';
    } else {
      if (btnProg) btnProg.className = 'sp-mode-tab';
      if (btnUrg) btnUrg.className = 'sp-mode-tab is-urgente-active';
      if (paneProg) paneProg.style.display = 'none';
      if (paneUrg) paneUrg.style.display = 'block';
      renderUrgenteMap();
    }
  }

  function switchBottomNav(tab) {
    safeFeedback();
    state.activeNavTab = tab;
    document.querySelectorAll('.sp-nav-item, .sp-desktop-nav-item').forEach(btn => {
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
    else if (tab === 'oficios') goScreen('oficios');
    else if (tab === 'cuenta') goScreen('cuenta');
  }

  function startScheduleFromHome(tradeName, tradeCat) {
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
    state.selectedScheduleProId = null;
    goScreen('schedule');
  }

  function selectEmergency(id, label, trade, btnEl) {
    safeFeedback();
    const catMap = { luz: 'electricidad', agua: 'plomeria', gas: 'gas', cerradura: 'cerrajeria' };
    state.selectedEmergency = { id, label, trade, cat: catMap[id] || 'electricidad' };
    document.querySelectorAll('.sp-emergency-chip').forEach(c => c.classList.remove('selected'));
    if (btnEl) btnEl.classList.add('selected');
  }

  function startUrgentFlow() {
    goScreen('urgent-searching');
  }

  function renderScheduleScreen() {
    const sub = document.getElementById('sp-schedule-sub');
    const cityEl = document.getElementById('sp-city-label');
    const cityShort = (cityEl ? cityEl.textContent : 'Villa María, Córdoba').split(',')[0];
    if (sub) sub.textContent = `${state.selectedTradeName} · ${cityShort}`;

    const pedidoEl = document.getElementById('sp-schedule-pedido-text');
    if (pedidoEl) pedidoEl.textContent = state.jobDescription;

    const daysEl = document.getElementById('sp-days-container');
    if (daysEl) {
      daysEl.innerHTML = DAYS.map((d, idx) => `
        <button type="button" class="sp-day-pill ${idx === state.selectedDayIdx ? 'selected' : ''}" onclick="SademyPP.pickDay(${idx})">
          <div class="sp-day-name">${d.short}</div>
          <div class="sp-day-num">${d.num}</div>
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
        <div class="sp-pro-pick-card ${pro.id === state.selectedScheduleProId ? 'selected' : ''}" onclick="SademyPP.pickSchedulePro('${pro.id}')">
          <div class="sp-pro-pick-left">
            <div class="sp-initials-circle ${idx % 2 === 1 ? 'green' : ''}">${pro.initials}</div>
            <div>
              <div class="sp-pro-pick-name">${pro.name}</div>
              <div class="sp-pro-pick-meta">${pro.trade} · ${pro.rating.toFixed(1).replace('.', ',')} · ${pro.distLabel}</div>
            </div>
          </div>
          <div>
            <div class="sp-pro-pick-price-label">Presupuesto</div>
            <div class="sp-pro-pick-price-val">${formatARS(pro.numericPrice)}</div>
          </div>
        </div>
      `).join('');
    }

    const pickedPro = pros.find(p => p.id === state.selectedScheduleProId) || pros[0];
    const labor = pickedPro ? pickedPro.numericPrice : 18000;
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
    const confirmBtn = document.getElementById('sp-schedule-confirm-btn');
    if (confirmBtn && pickedPro) {
      confirmBtn.textContent = `Confirmar con ${pickedPro.name} · ${day.full} ${day.num}, ${startHour} hs`;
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

  function renderUrgentSearchingScreen() {
    const pill = document.getElementById('sp-searching-pill-text');
    if (pill) pill.textContent = `Urgente · ${state.selectedEmergency.label}`;

    const offers = getProsWithDistance(state.selectedEmergency.cat).slice(0, 3);
    const titleEl = document.getElementById('sp-searching-count-title');
    if (titleEl) titleEl.textContent = `${offers.length} profesionales respondieron`;

    const listEl = document.getElementById('sp-searching-offers-list');
    if (listEl) {
      listEl.innerHTML = offers.map((pro, idx) => {
        if (idx === 0) {
          return `
            <div class="sp-offer-card highlighted">
              <div class="sp-offer-top">
                <div class="sp-pro-pick-left">
                  <div class="sp-initials-circle">${pro.initials}</div>
                  <div>
                    <div class="sp-pro-pick-name">${pro.name} <span class="sp-badge-mint">VERIFICADO</span></div>
                    <div class="sp-pro-pick-meta">${pro.trade} · ${pro.rating.toFixed(1).replace('.', ',')} · ${pro.distLabel}</div>
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0;">
                  <div style="font-size:17px; font-weight:800; color:#111C18; line-height:1.1;">${pro.etaMin} min</div>
                  <div style="font-size:11px; color:#5C6660;">llega en</div>
                </div>
              </div>
              <div class="sp-offer-bottom">
                <div>
                  <div style="font-size:11.5px; color:#5C6660;">Presupuesto cerrado</div>
                  <div style="font-size:15px; font-weight:800; color:#111C18;">${formatARS(pro.numericPrice)} <span style="font-size:12px; font-weight:500; color:#5C6660;">con materiales</span></div>
                </div>
                <button type="button" class="sp-btn-accept-amber" onclick="SademyPP.acceptUrgentOffer('${pro.id}')">Aceptar</button>
              </div>
            </div>
          `;
        }
        return `
          <div class="sp-offer-card" onclick="SademyPP.acceptUrgentOffer('${pro.id}')" style="cursor:pointer;">
            <div class="sp-offer-top">
              <div class="sp-pro-pick-left">
                <div class="sp-initials-circle green">${pro.initials}</div>
                <div>
                  <div class="sp-pro-pick-name">${pro.name} <span class="sp-badge-mint">PRO</span></div>
                  <div class="sp-pro-pick-meta">${pro.rating.toFixed(1).replace('.', ',')} · ${pro.distLabel} · <strong>${formatARS(pro.numericPrice)}</strong></div>
                </div>
              </div>
              <div style="text-align:right; flex-shrink:0;">
                <div style="font-size:17px; font-weight:800; color:#111C18; line-height:1.1;">${pro.etaMin} min</div>
                <div style="font-size:11px; color:#5C6660;">llega en</div>
              </div>
            </div>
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

  function persistOrderAndNotify(info) {
    try {
      const address = (document.getElementById('sp-city-label')?.textContent) || 'Villa María, Córdoba';
      const newOrderObj = {
        id: info.orderId || `ORD-2026-${Math.floor(100 + Math.random() * 900)}`,
        clientId: (typeof appState !== 'undefined' && appState.currentUser?.id) || 'usr-client-001',
        clientName: (typeof appState !== 'undefined' && appState.currentUser?.name) || 'Cliente Sademy',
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
        escrowCode: info.pin,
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

      fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrderObj)
      }).catch(() => { });

      const userPhone = localStorage.getItem('sademy_user_wa_phone');
      if (userPhone && window.SademyWhatsApp) {
        window.SademyWhatsApp.send({
          to: userPhone,
          message: `Sademy: ${info.proName} tomó tu pedido "${info.title}". Total en custodia: ${formatARS(info.amount)}. Tu PIN de conformidad es ${info.pin}.`,
          orderId: newOrderObj.id,
          event: info.event || 'order_confirmed'
        });
      }
    } catch (_) { }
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
      avatarEl.className = `sp-initials-circle ${o.proInitialsClass}`;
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
    safeFeedback();
    if (typeof openChatModal === 'function') {
      openChatModal(state.activeOrder.proName);
    }
  }

  function callTrackedPro() {
    safeFeedback();
    const phone = state.activeOrder.proPhone || '+5493534418212';
    if (typeof showToast === 'function') {
      showToast('Llamando al profesional', `${state.activeOrder.proName} · ${phone}`);
    }
    window.location.href = `tel:${phone}`;
  }

  function renderCompletedScreen() {
    const o = state.activeOrder;
    const av = document.getElementById('sp-comp-avatar');
    const title = document.getElementById('sp-comp-pro-title');
    const sub = document.getElementById('sp-comp-job-sub');
    const amount = document.getElementById('sp-comp-amount');

    if (av) {
      av.textContent = o.proInitials;
      av.className = `sp-initials-circle ${o.proInitialsClass}`;
    }
    if (title) title.textContent = `${o.proName} · ${o.proTrade}`;
    if (sub) sub.textContent = o.summaryJob;
    if (amount) amount.textContent = formatARS(o.totalEscrow);

    const digits = o.pin.split('');
    for (let i = 0; i < 4; i++) {
      const inp = document.getElementById(`sp-pin-digit-${i}`);
      if (inp) inp.value = digits[i] || '';
    }
    renderCompletedStars();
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
          <svg width="34" height="34" viewBox="0 0 24 24" fill="${filled ? '#F2A629' : '#EDE8DA'}" stroke="#1E2823" stroke-width="1.6" stroke-linejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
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
      if (typeof showToast === 'function') showToast('PIN incorrecto', `El PIN de este trabajo es ${state.activeOrder.pin}.`);
      return;
    }

    // Actualizar orden y promedio real del profesional en memoria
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
        ord.review = { stars: state.rating, comment: 'Servicio confirmado con PIN de seguridad.' };
      }
      if (typeof saveAppState === 'function') saveAppState();
    }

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
      listEl.innerHTML = `<div class="sp-list-card" style="text-align:center; color:#5C6660; font-size:13.5px;">No hay profesionales con ese filtro.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(p => `
      <div class="sp-list-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
          <div style="display:flex; align-items:center; gap:12px; min-width:0;">
            <img src="${p.avatar || 'assets/marcos.jpg'}" alt="${p.name}" style="width:48px; height:48px; border-radius:50%; object-fit:cover; border:2px solid #197751; flex-shrink:0;">
            <div style="min-width:0;">
              <div style="font-weight:800; font-size:15px; color:#111C18; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span>${p.name}</span>
                <span class="sp-badge-mint" style="margin-left:0;">VERIFICADO</span>
              </div>
              <div style="font-size:12.5px; color:#5C6660; margin-top:2px;">${p.trade} · ${p.matricula || 'Matriculado'}</div>
              <div style="font-size:12px; color:#197751; font-weight:700; margin-top:2px;">★ ${p.rating} (${p.reviewsCount}) · ${p.distLabel} · ${p.zone || 'Villa María'}</div>
            </div>
          </div>
          <div style="text-align:right; flex-shrink:0;">
            <div style="font-size:15.5px; font-weight:800; color:#111C18;">${p.priceHint}</div>
            <div style="font-size:11.5px; color:#5C6660;">llega en ~${p.etaMin} min</div>
          </div>
        </div>
        ${p.bio ? `<div style="font-size:12.5px; color:#5C6660; margin-top:9px; line-height:1.45;">${p.bio}</div>` : ''}
        <div style="display:flex; gap:8px; margin-top:12px;">
          <button type="button" class="sp-btn-green-pill" style="padding:9px 14px; font-size:13px;" onclick="SademyPP.startScheduleFromHome('${p.trade}', '${p.category}')">
            Agendar cita
          </button>
          <button type="button" class="sp-btn-outline-pill" style="padding:9px 14px; font-size:13px; flex:0 0 auto;" onclick="if(typeof openProDetailModal==='function') openProDetailModal('${p.id}')">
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

  function renderOficiosScreen() {
    const grid = document.getElementById('sp-oficios-full-grid');
    if (!grid) return;
    const all = [
      { cat: 'plomeria', name: 'Plomería y Sanitarios', count: '124 pros', price: 'Desde $15.000', desc: 'Destapes, pérdidas de agua, termofusión, griferías y bombas presurizadoras.', icon: 'drop' },
      { cat: 'electricidad', name: 'Electricidad', count: '98 pros', price: 'Desde $16.500', desc: 'Tableros seccionales, térmicas, disyuntores, luminaria LED y urgencias 24h.', icon: 'bolt' },
      { cat: 'gas', name: 'Gasistas Matriculados', count: '76 matric.', price: 'Desde $22.000', desc: 'Habilitación Ecogas, estufas tiro balanceado, calderas y pruebas de hermeticidad.', icon: 'flame' },
      { cat: 'albanileria', name: 'Albañilería y Obra', count: '84 espec.', price: 'Desde $25.000', desc: 'Refacciones integrales, revoques, porcelanatos, contrapisos e impermeabilización.', icon: 'brick' },
      { cat: 'pintura', name: 'Pintura y Revestimientos', count: '115 pros', price: 'Desde $6.500/m²', desc: 'Interiores, frentes, tratamiento antihumedad, microcemento y enduido.', icon: 'paint' },
      { cat: 'cerrajeria', name: 'Cerrajería 24h', count: '42 guardia', price: 'Desde $19.000', desc: 'Aperturas sin rotura, puertas blindadas, cambio de combinación y llaves.', icon: 'lock' },
      { cat: 'aire', name: 'Climatización y Split', count: '54 matric.', price: 'Desde $35.000', desc: 'Instalación Split e Inverter CACAAV, carga de gas R410A/R32 y service.', icon: 'wind' },
      { cat: 'carpinteria', name: 'Carpintería a medida', count: '39 espec.', price: 'Desde $20.000', desc: 'Ajuste de aberturas, placares, amoblamientos de cocina y reparaciones.', icon: 'tool' },
      { cat: 'herreria', name: 'Herrería y Rejas', count: '31 espec.', price: 'Desde $24.000', desc: 'Portones, soldaduras en domicilio, rejas de seguridad y cerramientos.', icon: 'shield' }
    ];
    grid.innerHTML = all.map(t => `
      <div class="sp-oficio-card-rich" onclick="SademyPP.startScheduleFromHome('${t.name}', '${t.cat}')">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
          <div style="display:flex; align-items:center; gap:12px;">
            <div class="sp-trade-tile-icon" style="margin:0;">${getTradeSvg(t.icon)}</div>
            <div>
              <div style="font-size:15.5px; font-weight:800; color:#111C18; line-height:1.2;">${t.name}</div>
              <div style="font-size:12px; color:#197751; font-weight:700; margin-top:2px;">${t.count} · Matrícula verificada</div>
            </div>
          </div>
        </div>
        <div style="font-size:13px; color:#5C6660; line-height:1.45;">${t.desc}</div>
        <div style="display:flex; align-items:center; justify-content:space-between; margin-top:auto; padding-top:10px; border-top:1px solid #EFECE2;">
          <strong style="font-size:13.5px; color:#111C18;">${t.price}</strong>
          <span style="font-size:13px; font-weight:700; color:#197751;">Pedir presupuesto →</span>
        </div>
      </div>
    `).join('');
  }

  function getTradeSvg(icon) {
    if (icon === 'drop') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path></svg>';
    if (icon === 'bolt') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
    if (icon === 'flame') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>';
    if (icon === 'lock') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
    if (icon === 'paint') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 11V4a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v7"></path><path d="M3 11h18v2a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-2z"></path></svg>';
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18M9 9v12"></path></svg>';
  }

  async function renderCuentaScreen() {
    const phoneInput = document.getElementById('sp-cuenta-wa-phone');
    if (phoneInput && !phoneInput.value) {
      phoneInput.value = localStorage.getItem('sademy_user_wa_phone') || '';
    }
    const userSummary = document.getElementById('sp-cuenta-user-summary');
    if (userSummary) {
      const u = typeof appState !== 'undefined' ? appState.currentUser : null;
      userSummary.textContent = u ? `Sesión activa: ${u.name} (${u.email})` : 'Ingresá como cliente o registrate como profesional';
    }
    const ordersList = document.getElementById('sp-cuenta-orders-list');
    if (ordersList) {
      const orders = (typeof appState !== 'undefined' && Array.isArray(appState.orders)) ? appState.orders.slice(0, 3) : [];
      ordersList.innerHTML = orders.length === 0
        ? '<div style="font-size:12.5px; color:#5C6660;">Todavía no hay pedidos registrados.</div>'
        : orders.map(o => `
          <div style="background:#F7F5EE; border:1px solid #E4DFD2; border-radius:12px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="min-width:0;">
              <div style="font-size:13px; font-weight:700; color:#111C18; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${o.title}</div>
              <div style="font-size:11.5px; color:#5C6660;">${o.status || 'Activo'}${o.escrowCode ? ' · PIN ' + o.escrowCode : ''}</div>
            </div>
            <button type="button" class="sp-link-green" style="flex-shrink:0;" onclick="openMyOrdersModal('activos')">Ver</button>
          </div>
        `).join('');
    }
    const waBadge = document.getElementById('sp-cuenta-wa-status');
    if (waBadge && window.SademyWhatsApp) {
      const st = window.SademyWhatsApp.state.status || await window.SademyWhatsApp.checkStatus();
      if (st && st.connected) {
        waBadge.textContent = `WhatsApp Cloud API Activa · ${st.displayPhoneNumber}`;
        waBadge.style.background = '#E3F3EB';
        waBadge.style.color = '#197751';
      } else {
        waBadge.textContent = 'WhatsApp API pendiente de verificación';
      }
    }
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

  function handleInitialHash() {
    const h = (window.location.hash || '').replace('#', '').toLowerCase();
    if (h === 'buscar') switchBottomNav('buscar');
    else if (h === 'oficios') switchBottomNav('oficios');
    else if (h === 'cuenta') switchBottomNav('cuenta');
  }

  function init() {
    document.body.classList.add('sp-shell-active');
    setHomeMode('programado');
    renderCompletedStars();
    renderDesktopProsShowcase();
    handleInitialHash();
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
    startScheduleFromHome,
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
    setSearchFilter,
    setSearchQuery,
    renderCuentaScreen,
    testCuentaWhatsApp,
    refreshMaps
  };
})();
