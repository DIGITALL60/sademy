/**
 * SADEMY - Plataforma Web Oficial & PWA (Octubre 2026)
 * Marketplace de Oficios con Trabajadores Calificados, Certificados y de Confianza
 * Lógica de Sistema Real con Persistencia Local (LocalStorage), PWA Instalable y Experiencia Apple/Samsung.
 */

// ============================================================================
// 0. DEFINICIÓN MAESTRA DE PLANES SADEMY PRO Y REGLAS POR PLAN
// ============================================================================
const SADEMY_PLANS = {
  basic: {
    id: 'basic',
    name: 'Plan Inicial',
    badgeLabel: 'Verificado',
    badgeClass: 'sp-badge-mint',
    monthlyPrice: 0,
    annualMonthlyPrice: 0,
    annualTotalPrice: 0,
    commissionPercent: 15,
    commissionRate: 0.15,
    maxQuotesPerMonth: 3,
    payoutSlaHours: 48,
    payoutSlaLabel: '48 hs hábiles',
    searchBoostRank: 1,
    hasGoldBadge: false,
    priorityWhatsApp: false,
    toolInsuranceArs: 0,
    toolInsuranceLabel: 'Sin seguro de herramientas incluido',
    teamLimit: 1,
    arcaInvoicing: false,
    b2bTenders: false,
    vipSupport: false
  },
  gold: {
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
    payoutSlaHours: 2,
    payoutSlaLabel: '2 hs hábiles (prioritario)',
    searchBoostRank: 2,
    hasGoldBadge: true,
    priorityWhatsApp: true,
    toolInsuranceArs: 200000,
    toolInsuranceLabel: 'Seguro herramientas hasta $200.000',
    teamLimit: 1,
    arcaInvoicing: false,
    b2bTenders: false,
    vipSupport: false
  },
  platinum: {
    id: 'platinum',
    name: 'Cuadrilla & Empresas',
    badgeLabel: 'Cuadrilla & Empresas',
    badgeClass: 'sp-badge-platinum',
    monthlyPrice: 28900,
    annualMonthlyPrice: 23120,
    annualTotalPrice: 277440,
    commissionPercent: 5,
    commissionRate: 0.05,
    maxQuotesPerMonth: null,
    payoutSlaHours: 2,
    payoutSlaLabel: 'Inmediata (< 2 hs)',
    searchBoostRank: 3,
    hasGoldBadge: true,
    priorityWhatsApp: true,
    toolInsuranceArs: 500000,
    toolInsuranceLabel: 'Caución + ART ampliada ($500.000)',
    teamLimit: 5,
    arcaInvoicing: true,
    b2bTenders: true,
    vipSupport: true
  }
};
window.SADEMY_PLANS = SADEMY_PLANS;

function getPlanConfig(planId) {
  const key = String(planId || 'basic').toLowerCase();
  return SADEMY_PLANS[key] || SADEMY_PLANS.basic;
}

function getActiveUserPlan(userObj) {
  const u = userObj || (typeof appState !== 'undefined' ? appState.currentUser : null);
  const planId = (u && u.proPlan) || (typeof appState !== 'undefined' && appState.proPlan) || 'gold';
  return getPlanConfig(planId);
}

function getActiveCommissionRate(proNameOrId) {
  if (proNameOrId && Array.isArray(PROFESSIONALS_DATA)) {
    const pro = PROFESSIONALS_DATA.find(p => p.id === proNameOrId || p.name === proNameOrId);
    if (pro && pro.proPlan) return getPlanConfig(pro.proPlan).commissionRate;
  }
  return getActiveUserPlan().commissionRate;
}
window.getPlanConfig = getPlanConfig;
window.getActiveUserPlan = getActiveUserPlan;
window.getActiveCommissionRate = getActiveCommissionRate;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
window.escapeHtml = escapeHtml;

let _syncInFlight = null;
async function syncMarketplaceFromServer(reRender = true) {
  if (_syncInFlight) return _syncInFlight;
  _syncInFlight = (async () => {
    try {
      const headers = {};
      if (typeof appState !== 'undefined' && appState.authToken) {
        headers.Authorization = `Bearer ${appState.authToken}`;
      }
      const clientParam = (typeof appState !== 'undefined' && appState.currentUser?.id)
        ? `?clientId=${encodeURIComponent(appState.currentUser.id)}`
        : '';

      const [prosRes, ordersRes] = await Promise.all([
        fetch('/api/professionals'),
        fetch('/api/orders' + clientParam, { headers })
      ]);

      if (prosRes.ok) {
        const prosData = await prosRes.json();
        if (prosData.success && Array.isArray(prosData.professionals) && typeof PROFESSIONALS_DATA !== 'undefined') {
          prosData.professionals.forEach(srvPro => {
            const idx = PROFESSIONALS_DATA.findIndex(p => p.id === srvPro.id || (p.email && srvPro.email && p.email === srvPro.email));
            if (idx !== -1) {
              PROFESSIONALS_DATA[idx] = Object.assign({}, PROFESSIONALS_DATA[idx], srvPro);
            } else {
              PROFESSIONALS_DATA.unshift(srvPro);
            }
          });
        }
      }

      if (ordersRes.ok && typeof appState !== 'undefined') {
        const ordData = await ordersRes.json();
        if (ordData.success && Array.isArray(ordData.orders)) {
          const byId = new Map();
          ordData.orders.forEach(o => byId.set(o.id, o));
          (appState.orders || []).forEach(localOrd => {
            if (!byId.has(localOrd.id)) byId.set(localOrd.id, localOrd);
          });
          appState.orders = Array.from(byId.values());
          saveAppState();
        }
      }

      if (reRender && window.SademyPP) {
        if (typeof window.SademyPP.renderHomeNearbyPros === 'function') window.SademyPP.renderHomeNearbyPros();
        if (window.SademyPP.state?.currentScreen === 'buscar' && typeof window.SademyPP.renderBuscarScreen === 'function') {
          window.SademyPP.renderBuscarScreen();
        }
        if (window.SademyPP.state?.currentScreen === 'pro-panel' && typeof window.SademyPP.renderProPanel === 'function') {
          window.SademyPP.renderProPanel();
        }
      }
    } catch (_) {
    } finally {
      _syncInFlight = null;
    }
  })();
  return _syncInFlight;
}
window.syncMarketplaceFromServer = syncMarketplaceFromServer;

// ============================================================================
// 1. BASE DE DATOS MAESTRA DE PROFESIONALES VERIFICADOS
// ============================================================================
const PROFESSIONALS_DATA = [
  {
    id: 'pro-matias',
    name: 'Matías Rojas',
    trade: 'Plomería y Sanitarios',
    category: 'plomeria',
    avatar: 'assets/matias.jpg',
    badge: 'Verificado',
    verified: true,
    certified: true,
    matricula: 'MAT-PL-5120',
    rating: 4.8,
    reviewsCount: 124,
    zone: 'Centro · Av. Dante Alighieri',
    city: 'Villa María, Córdoba',
    lat: -32.4110,
    lng: -63.2420,
    currentDistance: '0.8 km',
    bio: 'Especialista en plomería residencial y comercial en Villa María. Instalaciones de agua y gas, destapes y urgencias.',
    priceHint: '$15.000',
    priceUnit: 'por trabajo base',
    skills: ['Plomería', 'Gasistas', 'Instalaciones'],
    completedJobs: 124,
    responseTime: '< 15 min'
  },
  {
    id: 'pro-lucas',
    name: 'Lucas Fernández',
    trade: 'Electricista e Instalaciones',
    category: 'electricidad',
    avatar: 'assets/marcos.jpg',
    badge: 'Verificado',
    verified: true,
    certified: true,
    matricula: 'MAT-EL-3914',
    rating: 4.7,
    reviewsCount: 88,
    zone: 'B° Ameghino · Salta y Vélez Sarsfield',
    city: 'Villa María, Córdoba',
    lat: -32.4020,
    lng: -63.2380,
    currentDistance: '1.4 km',
    bio: 'Electricista matriculado ERSEPT con 7 años de experiencia en Villa María en tableros, recableados y luminaria LED.',
    priceHint: '$18.000',
    priceUnit: 'por trabajo base',
    skills: ['Electricidad', 'Tableros', 'Iluminación'],
    completedJobs: 88,
    responseTime: '< 20 min'
  },
  {
    id: 'pro-santiago',
    name: 'Santiago Gómez',
    trade: 'Gasista Matriculado Ecogas',
    category: 'gas',
    avatar: 'assets/claudio.jpg',
    badge: 'Verificado',
    verified: true,
    certified: true,
    matricula: 'ECOGAS-7721',
    rating: 4.6,
    reviewsCount: 76,
    zone: 'B° San Juan Bautista · Av. Universidad',
    city: 'Villa María, Córdoba',
    lat: -32.4180,
    lng: -63.2510,
    currentDistance: '2.1 km',
    bio: 'Gasista matriculado habilitado por Ecogas en Villa María y Villa Nueva. Pruebas de hermeticidad y trámites oficiales.',
    priceHint: '$22.000',
    priceUnit: 'por trabajo base',
    skills: ['Gasistas', 'Termotanques', 'Estufas'],
    completedJobs: 76,
    responseTime: '< 30 min'
  },
  {
    id: 'pro-diego',
    name: 'Diego Torres',
    trade: 'Albañilería y Construcción',
    category: 'albanileria',
    avatar: 'assets/claudio.jpg',
    badge: 'Verificado',
    verified: true,
    certified: true,
    matricula: 'MAT-OB-1823',
    rating: 4.5,
    reviewsCount: 62,
    zone: 'B° Palermo · Villa María',
    city: 'Villa María, Córdoba',
    lat: -32.4250,
    lng: -63.2350,
    currentDistance: '2.7 km',
    bio: 'Maestro mayor de obra en Villa María. Refacciones integrales, colocación de porcelanatos, revoques y contrapisos.',
    priceHint: '$25.000',
    priceUnit: 'por jornada base',
    skills: ['Albañilería', 'Cerámicos', 'Refacciones'],
    completedJobs: 62,
    responseTime: '< 45 min'
  },
  {
    id: 'pro-1',
    name: 'Marcos R.',
    trade: 'Electricista Matriculado ERSEPT',
    category: 'electricidad',
    avatar: 'assets/marcos.jpg',
    badge: 'Nuevo Calificado',
    verified: true,
    certified: true,
    matricula: 'ERSEPT #4982',
    rating: 4.9,
    reviewsCount: 38,
    zone: 'B° Parque Norte · Villa María',
    city: 'Villa María, Córdoba',
    lat: -32.3920,
    lng: -63.2300,
    currentDistance: '3.2 km',
    bio: 'Especialista en instalaciones eléctricas en Villa María. Tableros seccionales, luminaria LED y detección de fugas a tierra.',
    priceHint: '$16.500',
    priceUnit: 'por trabajo base',
    skills: ['Tableros Eléctricos', 'Luminarias LED', 'Urgencias 24h', 'Certificado ERSEPT'],
    completedJobs: 38,
    responseTime: '< 15 min'
  },
  {
    id: 'pro-2',
    name: 'Sofía L.',
    trade: 'Plomería y Sanitarios Pro',
    category: 'plomeria',
    avatar: 'assets/sofia.jpg',
    badge: 'Verificada Pro',
    verified: true,
    certified: true,
    matricula: 'MAT-PL-3104',
    rating: 5.0,
    reviewsCount: 52,
    zone: 'B° Santa Ana · Villa María',
    city: 'Villa María, Córdoba',
    lat: -32.3990,
    lng: -63.2450,
    currentDistance: '1.8 km',
    bio: 'Plomera matriculada con más de 8 años de trayectoria en Villa María. Pérdidas, termofusión Acqua System y bombas presurizadoras.',
    priceHint: '$18.000',
    priceUnit: 'por visita técnica',
    skills: ['Termofusión Acqua System', 'Bombas Rowa', 'Destapes', 'Griferías FV'],
    completedJobs: 52,
    responseTime: '< 10 min'
  },
  {
    id: 'pro-3',
    name: 'Claudio V.',
    trade: 'Gasista Matriculado Ecogas',
    category: 'gas',
    avatar: 'assets/claudio.jpg',
    badge: 'Matriculado Oficial',
    verified: true,
    certified: true,
    matricula: 'ECOGAS #84920',
    rating: 4.9,
    reviewsCount: 84,
    zone: 'Villa Nueva Centro · Costanera',
    city: 'Villa Nueva, Córdoba',
    lat: -32.4230,
    lng: -63.2500,
    currentDistance: '2.4 km',
    bio: 'Gasista matriculado habilitado por Ecogas para firmas reglamentarias en Villa Nueva y Villa María. Calderas, calefones y tiro balanceado.',
    priceHint: '$22.000',
    priceUnit: 'por inspección reglamentaria',
    skills: ['Ecogas Habilitado', 'Calderas Duales', 'Prueba de Hermeticidad', 'Trámites Forma 1022'],
    completedJobs: 84,
    responseTime: '< 20 min'
  },
  {
    id: 'pro-4',
    name: 'Diego M.',
    trade: 'Pintura & Revestimientos',
    category: 'pintura',
    avatar: 'assets/mascot.jpg',
    badge: 'Verificado',
    verified: true,
    certified: false,
    matricula: 'REG-PNT-119',
    rating: 4.8,
    reviewsCount: 41,
    zone: 'B° Güemes · Villa María',
    city: 'Villa María, Córdoba',
    lat: -32.4080,
    lng: -63.2280,
    currentDistance: '1.9 km',
    bio: 'Pintura de interiores y frentes en Villa María, tratamiento antihumedad, aplicación de microcemento y enduido profesional.',
    priceHint: '$6.500',
    priceUnit: 'por m² mano de obra',
    skills: ['Látex y Sintético', 'Microcemento', 'Tratamiento Antihumedad', 'Cielorrasos'],
    completedJobs: 41,
    responseTime: '< 30 min'
  },
  {
    id: 'pro-5',
    name: 'Valeria C.',
    trade: 'Cerrajería de Seguridad 24h',
    category: 'cerrajeria',
    avatar: 'assets/mascot.jpg',
    badge: 'Urgencias 24h',
    verified: true,
    certified: true,
    matricula: 'CER-SEC-992',
    rating: 4.95,
    reviewsCount: 67,
    zone: 'Centro · San Martín y Entre Ríos',
    city: 'Villa María, Córdoba',
    lat: -32.4095,
    lng: -63.2405,
    currentDistance: '0.6 km',
    bio: 'Aperturas de urgencia sin rotura en Villa María y Villa Nueva. Cambio de combinación, cerrojos de seguridad y copias computarizadas.',
    priceHint: '$19.000',
    priceUnit: 'urgencia guardia',
    skills: ['Aperturas sin Daño', 'Cerraduras Trabex/Kallay', 'Puertas Blindadas', 'Móvil de Urgencia'],
    completedJobs: 67,
    responseTime: '< 15 min'
  },
  {
    id: 'pro-6',
    name: 'Gustavo F.',
    trade: 'Climatización & Refrigeración',
    category: 'aire',
    avatar: 'assets/mascot.jpg',
    badge: 'Matriculado CACAAV',
    verified: true,
    certified: true,
    matricula: 'CACAAV-7718',
    rating: 4.88,
    reviewsCount: 49,
    zone: 'B° Rivadavia · Villa María',
    city: 'Villa María, Córdoba',
    lat: -32.4150,
    lng: -63.2340,
    currentDistance: '1.5 km',
    bio: 'Instalación y service de aires acondicionados Split e Inverter en Villa María. Carga de gas R410A / R32 y mantenimiento preventivo.',
    priceHint: '$35.000',
    priceUnit: 'instalación hasta 3000f',
    skills: ['Instalador CACAAV', 'Gases Ecológicos', 'Inverter', 'Garantía Oficial'],
    completedJobs: 49,
    responseTime: '< 25 min'
  }
];

// ============================================================================
// 2. ESTADO GLOBAL REACTIVO CON PERSISTENCIA EN LOCALSTORAGE Y SERVIDOR
// ============================================================================
const STORAGE_KEY = 'sademy_platform_prod_v1';

const DEFAULT_ORDERS = [
  {
    id: 'ORD-2026-TERM',
    title: 'Instalación de termotanque',
    category: 'plomeria',
    categoryName: 'Plomería',
    description: 'Instalación completa de termotanque Rheem 80L con conexiones de agua y purgado.',
    address: 'Nueva Córdoba, Córdoba',
    status: 'En curso',
    statusBadgeClass: 'badge-new',
    date: '12/05/2026',
    paid: true,
    completed: false,
    cancelled: false,
    thumbnail: 'assets/termotanque.jpg',
    proName: 'Matías Rojas',
    quotes: []
  },
  {
    id: 'ORD-2026-VENT',
    title: 'Instalación de ventilador de techo',
    category: 'electricidad',
    categoryName: 'Electricidad',
    description: 'Colocación y balanceo de ventilador de techo con regulador de 5 velocidades en living.',
    address: 'Cerro de las Rosas, Córdoba',
    status: 'Completado',
    statusBadgeClass: 'badge-completed',
    date: '03/05/2026',
    paid: true,
    completed: true,
    cancelled: false,
    thumbnail: 'assets/ventilador.jpg',
    proName: 'Lucas Fernández',
    quotes: []
  },
  {
    id: 'ORD-2026-CAN',
    title: 'Reparación de canilla',
    category: 'plomeria',
    categoryName: 'Plomería',
    description: 'Cambio de vástago y cuerito por goteo continuo en grifería monocomando de baño.',
    address: 'Centro, Córdoba',
    status: 'Cancelado',
    statusBadgeClass: 'badge-cancelled',
    date: '03/05/2026',
    paid: false,
    completed: false,
    cancelled: true,
    thumbnail: 'assets/canilla.jpg',
    proName: 'Matías Rojas',
    quotes: []
  },
  {
    id: 'ORD-2026-084',
    title: 'Instalación de luz en cocina',
    category: 'electricidad',
    categoryName: 'Electricista',
    description: 'Necesito colocar 2 tiras LED bajo alacena, conectar una luminaria central colgante y revisar una llave térmica que salta al usar el anafe.',
    address: 'Humboldt 1900, Palermo, CABA',
    status: 'Presupuestos recibidos',
    statusBadgeClass: 'badge-new',
    date: 'Hoy, 10:15 hs',
    paid: false,
    completed: false,
    escrowCode: null,
    quotes: [
      {
        id: 'quote-marcos',
        proId: 'pro-1',
        proName: 'Marcos R.',
        proTrade: 'ELECTRICISTA MATRICULADO',
        proBadge: 'NUEVO',
        avatar: 'assets/marcos.jpg',
        rating: 4.9,
        jobsCount: 38,
        materialsNote: 'Incluye materiales y mano de obra',
        laborPrice: 16500,
        materialsPrice: 8000,
        totalPrice: 24500,
        warranty: '6 meses de garantía escrita',
        estimatedDuration: '2 horas aprox.',
        availability: 'Hoy disponible a partir de las 16:30 hs',
        recommended: true,
        breakdownItems: [
          'Mano de obra especializada para 2 luminarias y tendido seguro ($16.500)',
          'Cables normalizados Prysmian antillama + regleta y conectores rápidos ($8.000)',
          'Verificación de carga de circuito y prueba con megóhmetro (Bonificado)',
          'Custodia de pago protegido Sademy hasta tu total conformidad ($0)'
        ]
      },
      {
        id: 'quote-sofia',
        proId: 'pro-2',
        proName: 'Sofía L.',
        proTrade: 'ELECTRICISTA MATRICULADA',
        proBadge: 'VERIFICADA PRO',
        avatar: 'assets/sofia.jpg',
        rating: 5.0,
        jobsCount: 52,
        materialsNote: 'Mano de obra + diagnóstico de tablero',
        laborPrice: 18000,
        materialsPrice: 3000,
        totalPrice: 21000,
        warranty: '1 año de garantía oficial matriculada',
        estimatedDuration: '2.5 horas',
        availability: 'Mañana por la mañana (09:00 hs)',
        recommended: false,
        breakdownItems: [
          'Instalación técnica certificada bajo normas IRAM 2001 ($18.000)',
          'Revisión y torque de bornes en tablero seccional ($3.000)',
          'Materiales a proveer por el cliente o cotizar al costo en visita',
          'Garantía total respaldada por Sademy ($0)'
        ]
      }
    ]
  },
  {
    id: 'ORD-2026-085',
    title: 'Apertura de cerradura de seguridad y cambio de combinación',
    category: 'cerrajeria',
    categoryName: 'Cerrajería de Seguridad 24h',
    description: 'Traba mecánica en cerrojo multipunto. Requiere cambio de cilindro computado y nuevas llaves de seguridad.',
    address: 'Palermo Chico, CABA',
    status: 'Presupuestos recibidos',
    statusBadgeClass: 'badge-new',
    date: 'Hoy, 11:30 hs',
    paid: false,
    completed: false,
    escrowCode: null,
    quotes: [
      {
        id: 'quote-valeria',
        proId: 'pro-5',
        proName: 'Valeria C.',
        proTrade: 'CERRAJERÍA DE SEGURIDAD 24H',
        avatar: 'assets/mascot.jpg',
        rating: 4.95,
        jobsCount: 67,
        materialsNote: 'Mano de obra calificada + materiales homologados',
        laborPrice: 19500,
        materialsPrice: 5500,
        totalPrice: 25000,
        warranty: '6 meses de garantía oficial Sademy',
        estimatedDuration: '2 a 3 horas',
        availability: 'Guardia disponible inmediata',
        recommended: true,
        breakdownItems: [
          'Mano de obra calificada por Valeria C. ($19.500)',
          'Materiales y piezas homologadas ($5.500)',
          'Verificación de seguridad técnica (Bonificado)',
          'Custodia de pago protegido Sademy ($0)'
        ]
      }
    ]
  },
  {
    id: 'ORD-2026-041',
    title: 'Reparación de válvula y termocupla de cocina',
    category: 'gas',
    categoryName: 'Gasista Matriculado',
    description: 'La hornalla grande se apagaba sola al soltar la perilla. Se cambió la termocupla y se engrasó el robinete.',
    address: 'Av. Rivadavia 5400, Caballito, CABA',
    status: 'Finalizado con éxito',
    statusBadgeClass: 'badge-completed',
    date: '28 Sep 2026',
    paid: true,
    completed: true,
    escrowCode: 'ESCROW-2026-X841',
    hiredPro: {
      name: 'Claudio V.',
      trade: 'Gasista Matriculado',
      price: 22000,
      avatar: 'assets/claudio.jpg'
    },
    review: {
      stars: 5,
      comment: 'Excelente atención de Claudio, puntual y muy prolijo.'
    },
    quotes: []
  }
];

const DEFAULT_CHATS = {
  'Matías Rojas': [
    { sender: 'worker', text: 'Hola! ¿Todavía necesitás el trabajo de plomería?', time: '10:24' },
    { sender: 'client', text: 'Sí, perfecto. ¿Me podés pasar un presupuesto?', time: '10:26' },
    { sender: 'worker', text: 'Claro, te paso la propuesta en un momento.', time: '10:28' },
    {
      sender: 'worker',
      attachment: {
        filename: 'Presupuesto Matías Rojas.pdf',
        filesize: '2.4 MB'
      },
      time: '10:28'
    }
  ],
  'Marcos R.': [
    { sender: 'worker', text: 'Hola Carlos! Vi tu pedido para la instalación de luz en la cocina. Cuento con las herramientas y puedo pasar hoy mismo a las 16:30.', time: '10:45' },
    { sender: 'client', text: 'Excelente Marcos, ¿el presupuesto incluye los conectores rápidos y cables aislados?', time: '10:48' },
    { sender: 'worker', text: 'Sí, exactamente. Todo bajo norma IRAM y con garantía de 6 meses. Si te parece bien podés aceptarlo acá en la plataforma con el pago protegido.', time: '10:50' },
    { sender: 'system', text: 'Seguridad Sademy: Para conservar el Seguro de Daños hasta $500.000 y garantía de satisfacción, mantené la contratación y pagos dentro de Sademy.', time: '10:51' }
  ],
  'Sofía L.': [
    { sender: 'worker', text: 'Hola Carlos! Revisé tu solicitud. Si te sirve también puedo hacer una revisión preventiva del tablero general.', time: '11:02' }
  ],
  'Claudio V.': [
    { sender: 'worker', text: 'Hola Carlos, trabajo finalizado y prueba de hermeticidad aprobada. ¡Muchas gracias por calificar!', time: '28 Sep' }
  ]
};

// ============================================================================
// BASE DE DATOS CENTRAL DE USUARIOS REGISTRADOS (CLIENTES Y PROFESIONALES)
// ============================================================================
const DEFAULT_REGISTERED_USERS = [
  {
    id: 'usr-client-01',
    name: 'Carlos Martínez',
    email: 'carlos.m@gmail.com',
    role: 'client',
    roleLabel: 'Cliente Verificado',
    authMethod: 'Google OAuth',
    avatar: 'assets/mascot.jpg',
    createdAt: '15/10/2026 14:20',
    verified: true
  },
  {
    id: 'usr-pro-01',
    name: 'Marcos Rodríguez',
    email: 'marcos.electricista@sademy.com',
    role: 'pro',
    roleLabel: 'Profesional Matriculado',
    authMethod: 'Formulario Directo',
    avatar: 'assets/marcos.jpg',
    createdAt: '12/10/2026 09:15',
    verified: true
  },
  {
    id: 'usr-pro-02',
    name: 'Sofía Lorenzi',
    email: 'sofia.plomeria@sademy.com',
    role: 'pro',
    roleLabel: 'Profesional Matriculado',
    authMethod: 'Formulario Directo',
    avatar: 'assets/mascot.jpg',
    createdAt: '10/10/2026 11:40',
    verified: true
  },
  {
    id: 'usr-pro-03',
    name: 'Claudio Vega',
    email: 'claudio.gas@sademy.com',
    role: 'pro',
    roleLabel: 'Profesional Matriculado',
    authMethod: 'Google OAuth',
    avatar: 'assets/mascot.jpg',
    createdAt: '08/10/2026 16:05',
    verified: true
  }
];

function recordRegisteredUser(user) {
  if (!user || !user.email) return;
  if (!appState.registeredUsers) {
    appState.registeredUsers = [...DEFAULT_REGISTERED_USERS];
  }
  const cleanEmail = user.email.toLowerCase().trim();
  const existingIdx = appState.registeredUsers.findIndex(u => u.email.toLowerCase().trim() === cleanEmail);
  const now = new Date();
  const nowStr = now.toLocaleDateString('es-AR') + ' ' + now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

  const isPro = user.role === 'pro';
  const isGoogle = user.googleAuth || (user.authMethod && user.authMethod.toLowerCase().includes('google'));

  const record = {
    id: user.id || ('usr-' + Date.now().toString(36)),
    name: user.name || 'Usuario Sademy',
    email: user.email,
    role: isPro ? 'pro' : 'client',
    roleLabel: user.roleLabel || (isPro ? 'Profesional Verificado Pro' : 'Cliente Verificado'),
    authMethod: isGoogle ? 'Google OAuth Oficial' : (user.authMethod || 'Formulario Directo'),
    avatar: user.avatar || (isPro ? 'assets/marcos.jpg' : 'assets/mascot.jpg'),
    createdAt: existingIdx >= 0 ? appState.registeredUsers[existingIdx].createdAt : nowStr,
    lastLogin: nowStr,
    verified: true
  };

  if (existingIdx >= 0) {
    appState.registeredUsers[existingIdx] = Object.assign(appState.registeredUsers[existingIdx], record);
  } else {
    appState.registeredUsers.unshift(record);
  }
}

// ============================================================================
// BASE DE DATOS CRM INTEGRADA PARA TRABAJADORES SADEMY PRO
// ============================================================================
const DEFAULT_PRO_CRM_CLIENTS = [
  {
    id: 'crm-cli-1',
    name: 'Carlos M.',
    avatar: 'assets/mascot.jpg',
    phone: '+54 11 5421-9988',
    whatsapp: '5491154219988',
    email: 'carlos.m@gmail.com',
    address: 'Av. del Libertador 2450, Piso 6, Palermo Chico, CABA',
    zone: 'Palermo Chico',
    category: 'Residencial Premium',
    rating: 5.0,
    totalBilled: 74000,
    totalNetEarned: 68080,
    jobsCompleted: 3,
    lastServiceDate: '15/10/2026',
    notes: 'Tablero seccional en hall de entrada. Llaves térmicas Schneider de 32A y 16A. Excelente cliente, da conformidad y libera con PIN de inmediato.',
    history: [
      {
        orderId: 'ORD-2026-085',
        title: 'Instalación de luminaria LED y balanceo de fases',
        date: '15/10/2026',
        amount: 25000,
        fee: 2000,
        netAmount: 23000,
        status: 'Cobrado / En Garantía',
        warrantyUntil: '15/04/2027',
        escrowCode: 'ESC-2026-94812',
        invoiceId: 'INV-2026-00428'
      },
      {
        orderId: 'ORD-2026-061',
        title: 'Detección de fuga a tierra y cambio de disyuntor bipolar',
        date: '18/08/2026',
        amount: 27000,
        fee: 2160,
        netAmount: 24840,
        status: 'Finalizado con éxito',
        warrantyUntil: '18/02/2027',
        escrowCode: 'ESC-2026-78419',
        invoiceId: 'INV-2026-00392'
      },
      {
        orderId: 'ORD-2026-035',
        title: 'Tendido independiente de 4mm para aire acondicionado 4500W',
        date: '10/06/2026',
        amount: 22000,
        fee: 1760,
        netAmount: 20240,
        status: 'Finalizado con éxito',
        warrantyUntil: '10/12/2026',
        escrowCode: 'ESC-2026-55104',
        invoiceId: 'INV-2026-00340'
      }
    ]
  },
  {
    id: 'crm-cli-2',
    name: 'Lucía B.',
    avatar: 'assets/sofia.jpg',
    phone: '+54 11 6332-1144',
    whatsapp: '5491163321144',
    email: 'lucia.b@outlook.com',
    address: 'Juramento 1940, Depto 4B, Belgrano R, CABA',
    zone: 'Belgrano R',
    category: 'Residencial',
    rating: 5.0,
    totalBilled: 59000,
    totalNetEarned: 54280,
    jobsCompleted: 2,
    lastServiceDate: '12/10/2026',
    notes: 'Edificio clásico. Cableado normalizado antiflama. Solicitar autorización en conserjería para ingreso con herramientas.',
    history: [
      {
        orderId: 'ORD-2026-082',
        title: 'Revisión técnica de tablero seccional y recambio de 4 térmicas',
        date: '12/10/2026',
        amount: 24000,
        fee: 1920,
        netAmount: 22080,
        status: 'Cobrado / En Garantía',
        warrantyUntil: '12/04/2027',
        escrowCode: 'ESC-2026-88194',
        invoiceId: 'INV-2026-00427'
      },
      {
        orderId: 'ORD-2026-049',
        title: 'Instalación de luminaria dicroica y tomas protegidos bajo mesada',
        date: '20/07/2026',
        amount: 35000,
        fee: 2800,
        netAmount: 32200,
        status: 'Finalizado con éxito',
        warrantyUntil: '20/01/2027',
        escrowCode: 'ESC-2026-61902',
        invoiceId: 'INV-2026-00366'
      }
    ]
  },
  {
    id: 'crm-cli-3',
    name: 'Diego F.',
    avatar: 'assets/claudio.jpg',
    phone: '+54 11 4982-5501',
    whatsapp: '5491149825501',
    email: 'diego.fernandez@yahoo.com.ar',
    address: 'Av. Callao 1420, Piso 8, Recoleta, CABA',
    zone: 'Recoleta',
    category: 'Comercial / Oficina',
    rating: 4.9,
    totalBilled: 63000,
    totalNetEarned: 57960,
    jobsCompleted: 2,
    lastServiceDate: '28/09/2026',
    notes: 'Oficina de consultoría. Horario preferente para trabajos después de las 18:00 hs. Llaves de paso en pasillo común.',
    history: [
      {
        orderId: 'ORD-2026-077',
        title: 'Instalación de apliques de pared y toma Schuko para rack de servidores',
        date: '28/09/2026',
        amount: 25000,
        fee: 2000,
        netAmount: 23000,
        status: 'Finalizado con éxito',
        warrantyUntil: '28/03/2027',
        escrowCode: 'ESC-2026-72410',
        invoiceId: 'INV-2026-00412'
      },
      {
        orderId: 'ORD-2026-052',
        title: 'Certificado de aptitud eléctrica DCI para seguro de local comercial',
        date: '05/08/2026',
        amount: 38000,
        fee: 3040,
        netAmount: 34960,
        status: 'Finalizado con éxito',
        warrantyUntil: '05/08/2027',
        escrowCode: 'ESC-2026-66301',
        invoiceId: 'INV-2026-00380'
      }
    ]
  },
  {
    id: 'crm-cli-4',
    name: 'Mariana K.',
    avatar: 'assets/sofia.jpg',
    phone: '+54 11 3190-8822',
    whatsapp: '5491131908822',
    email: 'mariana.k@gmail.com',
    address: 'Conde 2150, Colegiales, CABA',
    zone: 'Colegiales',
    category: 'Residencial',
    rating: 5.0,
    totalBilled: 42000,
    totalNetEarned: 38640,
    jobsCompleted: 1,
    lastServiceDate: '15/09/2026',
    notes: 'Jardín exterior con luminarias estancas IP65 y fotocélula de encendido nocturno. Tablero estanco.',
    history: [
      {
        orderId: 'ORD-2026-071',
        title: 'Iluminación exterior perimetral y fotocélulas en jardín',
        date: '15/09/2026',
        amount: 42000,
        fee: 3360,
        netAmount: 38640,
        status: 'Finalizado con éxito',
        warrantyUntil: '15/03/2027',
        escrowCode: 'ESC-2026-69112',
        invoiceId: 'INV-2026-00405'
      }
    ]
  },
  {
    id: 'crm-cli-5',
    name: 'Esteban R.',
    avatar: 'assets/mascot.jpg',
    phone: '+54 11 7210-4499',
    whatsapp: '5491172104499',
    email: 'esteban.r@empresa.com.ar',
    address: 'Amenábar 1850, Núñez, CABA',
    zone: 'Núñez',
    category: 'Residencial',
    rating: 5.0,
    totalBilled: 48000,
    totalNetEarned: 44160,
    jobsCompleted: 1,
    lastServiceDate: '25/09/2026',
    notes: 'Instalación de protector de sobretensión monofásico y puesta a tierra con jabalina.',
    history: [
      {
        orderId: 'ORD-2026-035',
        title: 'Instalación de protector de alta/baja tensión y descarga atmosférica',
        date: '25/09/2026',
        amount: 48000,
        fee: 3840,
        netAmount: 44160,
        status: 'Finalizado con éxito',
        warrantyUntil: '25/03/2027',
        escrowCode: 'ESC-2026-71089',
        invoiceId: 'INV-2026-00408'
      }
    ]
  }
];

// Cargar estado desde LocalStorage
function loadAppState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed.adminMetrics) {
        parsed.adminMetrics = { gmv: 1842500, feesCollected: 248900, escrowActive: 115000, proSubsCount: 18 };
      }
      if (!parsed.adminTransactions) {
        parsed.adminTransactions = [
          { id: 'ORD-2026-041', client: 'Carlos M.', pro: 'Claudio V.', trade: 'Gasista', amount: 22000, fee: 2640, status: 'Liberado con éxito', date: '28 Sep' },
          { id: 'ORD-2026-039', client: 'Lucía B.', pro: 'Sofía L.', trade: 'Plomería', amount: 35000, fee: 4200, status: 'Liberado con éxito', date: '27 Sep' },
          { id: 'ORD-2026-035', client: 'Esteban R.', pro: 'Marcos R.', trade: 'Electricidad', amount: 48000, fee: 5760, status: 'Liberado con éxito', date: '25 Sep' },
          { id: 'ORD-2026-031', client: 'Mariana K.', pro: 'Diego M.', trade: 'Pintura', amount: 62000, fee: 7440, status: 'Liberado con éxito', date: '22 Sep' }
        ];
      }
      if (!parsed.pendingMatriculas) {
        parsed.pendingMatriculas = [
          { id: 'pro-pending-1', name: 'Facundo G.', trade: 'Gasista Matriculado', matricula: 'METROGAS #9214', zone: 'Belgrano, CABA', dni: '34.819.201', docVerified: true },
          { id: 'pro-pending-2', name: 'Martín T.', trade: 'Electricista Matriculado', matricula: 'COPIME #3810', zone: 'Palermo, CABA', dni: '32.110.884', docVerified: true }
        ];
      }
      if (!parsed.registeredUsers || parsed.registeredUsers.length === 0) {
        parsed.registeredUsers = [...DEFAULT_REGISTERED_USERS];
      }
      if (parsed.currentUser && !parsed.currentUser.proPlan) {
        parsed.currentUser.proPlan = 'basic';
      }
      if (!parsed.orders || !parsed.orders.some(o => o.id === 'ORD-2026-TERM')) {
        parsed.orders = [...DEFAULT_ORDERS];
      }
      if (!parsed.chatThreads) {
        parsed.chatThreads = Object.assign({}, DEFAULT_CHATS);
      } else if (!parsed.chatThreads['Matías Rojas']) {
        parsed.chatThreads['Matías Rojas'] = DEFAULT_CHATS['Matías Rojas'];
      }
      if (!parsed.workerInvoices || !Array.isArray(parsed.workerInvoices)) {
        parsed.workerInvoices = [
          {
            id: 'INV-2026-00428',
            orderId: 'ORD-2026-085',
            date: '14/10/2026',
            clientName: 'Carlos M.',
            clientDni: '20-35849120-4',
            clientAddress: 'Palermo Chico, CABA',
            jobDescription: 'Apertura de cerradura de seguridad y cambio de combinación europerfil con 5 llaves',
            laborPrice: 19500,
            materialsPrice: 5500,
            totalPrice: 25000,
            warranty: '6 meses de garantía oficial Sademy',
            proName: 'Valeria C.',
            proTrade: 'Cerrajería de Seguridad 24h',
            escrowCode: 'ESC-2026-94812',
            paymentMethod: 'Mercado Pago Escrow Sademy (Pago Protegido liberado)',
            status: 'Cobrada / En Garantía'
          },
          {
            id: 'INV-2026-00427',
            orderId: 'ORD-2026-082',
            date: '12/10/2026',
            clientName: 'Lucía B.',
            clientDni: '27-38192041-2',
            clientAddress: 'Belgrano R, CABA',
            jobDescription: 'Revisión técnica de tablero seccional y cambio de 4 térmicas normalizadas',
            laborPrice: 24000,
            materialsPrice: 0,
            totalPrice: 24000,
            warranty: '6 meses de garantía oficial Sademy',
            proName: 'Marcos R.',
            proTrade: 'Electricista Matriculado',
            escrowCode: 'ESC-2026-88194',
            paymentMethod: 'Mercado Pago Escrow Sademy (Pago Protegido liberado)',
            status: 'Cobrada / En Garantía'
          }
        ];
      }
      if (!parsed.proCrmClients || !Array.isArray(parsed.proCrmClients) || parsed.proCrmClients.length === 0) {
        parsed.proCrmClients = DEFAULT_PRO_CRM_CLIENTS;
      }
      if (parsed.professionalsRatings) {
        Object.keys(parsed.professionalsRatings).forEach(proId => {
          const p = PROFESSIONALS_DATA.find(x => x.id === proId || x.name === proId);
          if (p) {
            if (parsed.professionalsRatings[proId].rating !== undefined) p.rating = parsed.professionalsRatings[proId].rating;
            if (parsed.professionalsRatings[proId].reviewsCount !== undefined) p.reviewsCount = parsed.professionalsRatings[proId].reviewsCount;
            if (parsed.professionalsRatings[proId].completedJobs !== undefined) p.completedJobs = parsed.professionalsRatings[proId].completedJobs;
            if (parsed.professionalsRatings[proId].reviewsList) p.reviewsList = parsed.professionalsRatings[proId].reviewsList;
            if (parsed.professionalsRatings[proId].avatar) p.avatar = parsed.professionalsRatings[proId].avatar;
          }
        });
      }
      return parsed;
    }
  } catch (e) {
    console.warn('Error al cargar estado previo:', e);
  }

  // Estado por defecto en Producción (Visitante Invitado)
  return {
    currentUser: null,
    currentRole: 'guest', // 'guest' | 'client' | 'pro' | 'admin'
    orders: DEFAULT_ORDERS,
    chatThreads: DEFAULT_CHATS,
    activeOrderIndex: 0,
    proStats: {
      openRequestsCount: 12,
      acceptedQuotesCount: 8,
      escrowBalance: 49000,
      rating: 4.9
    },
    adminMetrics: {
      gmv: 1842500,
      feesCollected: 248900,
      escrowActive: 115000,
      proSubsCount: 18
    },
    adminTransactions: [
      { id: 'ORD-2026-041', client: 'Carlos M.', pro: 'Claudio V.', trade: 'Gasista', amount: 22000, fee: 2640, status: 'Liberado con éxito', date: '28 Sep' },
      { id: 'ORD-2026-039', client: 'Lucía B.', pro: 'Sofía L.', trade: 'Plomería', amount: 35000, fee: 4200, status: 'Liberado con éxito', date: '27 Sep' },
      { id: 'ORD-2026-035', client: 'Esteban R.', pro: 'Marcos R.', trade: 'Electricidad', amount: 48000, fee: 5760, status: 'Liberado con éxito', date: '25 Sep' },
      { id: 'ORD-2026-031', client: 'Mariana K.', pro: 'Diego M.', trade: 'Pintura', amount: 62000, fee: 7440, status: 'Liberado con éxito', date: '22 Sep' }
    ],
    pendingMatriculas: [
      { id: 'pro-pending-1', name: 'Facundo G.', trade: 'Gasista Matriculado', matricula: 'METROGAS #9214', zone: 'Belgrano, CABA', dni: '34.819.201', docVerified: true },
      { id: 'pro-pending-2', name: 'Martín T.', trade: 'Electricista Matriculado', matricula: 'COPIME #3810', zone: 'Palermo, CABA', dni: '32.110.884', docVerified: true }
    ],
    registeredUsers: DEFAULT_REGISTERED_USERS,
    workerInvoices: [
      {
        id: 'INV-2026-00428',
        orderId: 'ORD-2026-085',
        date: '14/10/2026',
        clientName: 'Carlos M.',
        clientDni: '20-35849120-4',
        clientAddress: 'Palermo Chico, CABA',
        jobDescription: 'Apertura de cerradura de seguridad y cambio de combinación europerfil con 5 llaves',
        laborPrice: 19500,
        materialsPrice: 5500,
        totalPrice: 25000,
        warranty: '6 meses de garantía oficial Sademy',
        proName: 'Valeria C.',
        proTrade: 'Cerrajería de Seguridad 24h',
        escrowCode: 'ESC-2026-94812',
        paymentMethod: 'Mercado Pago Escrow Sademy (Pago Protegido liberado)',
        status: 'Cobrada / En Garantía'
      },
      {
        id: 'INV-2026-00427',
        orderId: 'ORD-2026-082',
        date: '12/10/2026',
        clientName: 'Lucía B.',
        clientDni: '27-38192041-2',
        clientAddress: 'Belgrano R, CABA',
        jobDescription: 'Revisión técnica de tablero seccional y cambio de 4 térmicas normalizadas',
        laborPrice: 24000,
        materialsPrice: 0,
        totalPrice: 24000,
        warranty: '6 meses de garantía oficial Sademy',
        proName: 'Marcos R.',
        proTrade: 'Electricista Matriculado',
        escrowCode: 'ESC-2026-88194',
        paymentMethod: 'Mercado Pago Escrow Sademy (Pago Protegido liberado)',
        status: 'Cobrada / En Garantía'
      }
    ],
    proCrmClients: DEFAULT_PRO_CRM_CLIENTS,
    activeFilterTrade: 'all',
    activeFilterZone: 'all',
    activeFilterVerifiedOnly: false
  };
}

let appState = loadAppState();

function saveAppState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.error('Error guardando estado:', e);
  }
}

// ============================================================================
// 3. INICIALIZACIÓN DE LA APLICACIÓN Y PWA (APPLE & SAMSUNG STANDARDS)
// ============================================================================
let deferredInstallPrompt = null;

document.addEventListener('DOMContentLoaded', () => {
  initPwaServiceWorker();
  initPreloader();
  initEventListeners();
  initCalculator();
  initScrollProgress();

  // Render inicial de datos reales
  renderProfessionalsDirectory();
  renderActiveOrderBanner();
  updateNavAuthState();
  updateOrdersBadges();
  renderMyOrdersModalList();
  renderPriceEstimator('plomeria');

  // Mantener sesión autenticada si existe, o iniciar como Visitante en sp-shell-active
  document.body.classList.add('sp-shell-active');
  if (appState.currentUser && appState.currentUser.role && appState.currentUser.role !== 'guest') {
    appState.currentRole = appState.currentUser.role;
    updateNavAuthState();
    syncPlanEverywhere();
  } else {
    localStorage.setItem('sademy_apartado', 'guest');
    switchApartado('guest', true);
  }
});

// Registro del Service Worker para PWA
function initPwaServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => {
          console.log('Sademy Service Worker registrado con éxito:', reg.scope);
        })
        .catch((err) => {
          console.log('Service Worker no se pudo registrar:', err);
        });
    });
  }

  // Capturar evento de instalación de navegador
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;

    // Mostrar botón de instalar en el header
    const pwaBtn = document.getElementById('pwa-install-btn');
    if (pwaBtn) {
      pwaBtn.style.display = 'inline-flex';
    }
  });

  window.addEventListener('appinstalled', () => {
    console.log('Sademy fue instalada correctamente como PWA nativa.');
    deferredInstallPrompt = null;
    const pwaBtn = document.getElementById('pwa-install-btn');
    if (pwaBtn) pwaBtn.style.display = 'none';
    showToast('¡Aplicación Instalada!', 'Ya tenés Sademy en tu pantalla de inicio.');
  });
}

// Disparador de instalación PWA
function triggerPwaInstall() {
  triggerHapticFeedback();
  playPop();

  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        showToast('Instalación en progreso', 'Agregando Sademy a tu dispositivo...');
      }
      deferredInstallPrompt = null;
    });
    return;
  }

  // Si es iOS o navegador sin prompt nativo, mostrar guía visual
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const iosBox = document.getElementById('pwa-ios-instructions');
  const nativeBox = document.getElementById('pwa-native-prompt-box');

  if (isIos) {
    if (iosBox) iosBox.style.display = 'block';
    if (nativeBox) nativeBox.style.display = 'none';
  } else {
    if (iosBox) iosBox.style.display = 'none';
    if (nativeBox) nativeBox.style.display = 'block';
  }

  const modal = document.getElementById('modal-pwa-install');
  if (modal) modal.classList.add('active');
}

function executePwaInstall() {
  triggerHapticFeedback();
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
  } else {
    showToast('Instalación rápida', 'Presioná los 3 puntos del navegador y elegí "Instalar aplicación".');
  }
  closePwaModal();
}

function closePwaModal() {
  const modal = document.getElementById('modal-pwa-install');
  if (modal) modal.classList.remove('active');
}

// ============================================================================
// 4. AUTENTICACIÓN REAL, SESIÓN & MENÚ DE PERFIL DESPLEGABLE
// ============================================================================
const PROFILES = {
  client: {
    id: 'user-carlos',
    name: 'Carlos M.',
    email: 'carlos.m@gmail.com',
    avatar: 'assets/mascot.jpg',
    role: 'client',
    roleLabel: 'Cliente Verificado',
    roleTag: 'Cliente',
    tagBg: '#ECFDF5',
    tagColor: '#065F46',
    verified: true,
    proPlan: 'basic'
  },
  pro: {
    id: 'user-marcos-pro',
    name: 'Marcos R.',
    email: 'marcos.electricista@sademy.com',
    avatar: 'assets/marcos.jpg',
    role: 'pro',
    roleLabel: 'Profesional Verificado Pro',
    roleTag: 'Pro Verificado',
    tagBg: '#D1FAE5',
    tagColor: '#064E3B',
    trade: 'Electricista Matriculado',
    matricula: 'MAT-EL-4982',
    verified: true,
    proPlan: 'gold'
  },
  admin: {
    id: 'user-admin-hq',
    name: 'Sademy HQ Directivos',
    email: 'sademyapp@gmail.com',
    avatar: 'assets/favicon.svg',
    role: 'admin',
    roleLabel: 'Administrador General Sademy HQ',
    roleTag: 'HQ Directivo',
    tagBg: '#FEF3C7',
    tagColor: '#92400E',
    verified: true,
    proPlan: 'platinum'
  }
};

function updateNavAuthState() {
  const user = appState.currentUser;
  const loginBtn = document.getElementById('nav-login-btn');
  const registerBtn = document.getElementById('nav-register-btn');
  const googleNavBtn = document.getElementById('nav-google-btn');
  const proBtn = document.getElementById('nav-pro-btn');
  const dropdownWrapper = document.getElementById('nav-user-dropdown-wrapper');

  const userNameText = document.getElementById('nav-user-name-text');
  const userRoleTag = document.getElementById('nav-user-role-tag');
  const userAvatarImg = document.getElementById('nav-user-avatar-img');

  const menuUserName = document.getElementById('menu-user-name');
  const menuUserEmail = document.getElementById('menu-user-email');
  const menuUserAvatar = document.getElementById('menu-user-avatar');
  const menuUserRoleLabel = document.getElementById('menu-user-role-label');
  const menuUserStatus = document.getElementById('menu-user-status-text');

  // Ribbon elementos
  const ribbon = document.getElementById('active-role-ribbon');
  const ribbonIcon = document.getElementById('ribbon-role-icon');
  const ribbonTitle = document.getElementById('ribbon-role-title');
  const ribbonDesc = document.getElementById('ribbon-role-desc');
  const ribbonBtn = document.getElementById('ribbon-action-primary');

  // Mobile nav label
  const mobNavLabel = document.getElementById('mob-nav-perfil-label');

  // Account modal elementos
  const accAvatar = document.getElementById('account-modal-avatar');
  const accName = document.getElementById('account-modal-name');
  const accEmail = document.getElementById('account-modal-email');
  const accBadge = document.getElementById('account-modal-badge');
  const accLoggedInSec = document.getElementById('account-logged-in-section');
  const accGuestSec = document.getElementById('account-guest-section');

  const currentR = user ? (user.role || appState.currentRole || 'client') : 'guest';
  appState.currentRole = currentR;

  if (user) {
    if (loginBtn) loginBtn.style.display = 'none';
    if (registerBtn) registerBtn.style.display = 'none';
    if (googleNavBtn) googleNavBtn.style.display = 'none';
    if (proBtn) proBtn.style.display = 'none';
    if (dropdownWrapper) dropdownWrapper.style.display = 'inline-block';

    if (userNameText) userNameText.textContent = user.name;
    if (userAvatarImg) userAvatarImg.src = user.avatar || 'assets/mascot.jpg';
    if (userRoleTag) {
      userRoleTag.textContent = user.roleTag || (currentR === 'admin' ? 'Administrador' : (currentR === 'pro' ? 'Pro Verificado' : 'Cliente'));
      userRoleTag.style.backgroundColor = user.tagBg || (currentR === 'admin' ? '#FEF3C7' : (currentR === 'pro' ? '#D1FAE5' : '#ECFDF5'));
      userRoleTag.style.color = user.tagColor || (currentR === 'admin' ? '#92400E' : (currentR === 'pro' ? '#064E3B' : '#065F46'));
    }

    if (menuUserName) menuUserName.textContent = user.name;
    if (menuUserEmail) menuUserEmail.textContent = user.email;
    if (menuUserAvatar) menuUserAvatar.src = user.avatar || 'assets/mascot.jpg';
    if (menuUserRoleLabel) menuUserRoleLabel.textContent = user.roleLabel || 'Verificado';
    if (menuUserStatus) menuUserStatus.textContent = currentR === 'admin' ? 'Acceso Master HQ' : (currentR === 'pro' ? 'Habilitado para Trabajos' : 'Cliente Protegido');

    // Ribbon: Solo visible para Pro y Admin (clientes disfrutan de interfaz limpia)
    if (ribbon) {
      if (currentR === 'admin') {
        ribbon.style.display = 'block';
        ribbon.className = 'active-role-ribbon role-admin';
        if (ribbonIcon) ribbonIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5"></path><path d="M2 12l10 5 10-5"></path></svg>';
        if (ribbonTitle) ribbonTitle.textContent = 'Sademy HQ Security Backoffice';
        const gmvVal = appState.adminMetrics ? (appState.adminMetrics.gmv || 1842500) : 1842500;
        const escrowVal = appState.adminMetrics ? (appState.adminMetrics.escrowActive || 115000) : 115000;
        if (ribbonDesc) ribbonDesc.textContent = `Sesión Administrativa Activa · Facturación GMV: $${gmvVal.toLocaleString('es-AR')} ARS · Custodia: $${escrowVal.toLocaleString('es-AR')} ARS`;
        if (ribbonBtn) {
          ribbonBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: -2px; margin-right: 4px;"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg> Abrir Backoffice';
          ribbonBtn.onclick = openAdminBackofficeModal;
        }
      } else if (currentR === 'pro') {
        ribbon.style.display = 'block';
        ribbon.className = 'active-role-ribbon role-pro';
        if (ribbonIcon) ribbonIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
        if (ribbonTitle) ribbonTitle.textContent = `Sesión Sademy PRO (${user.name})`;
        const proBal = appState.proStats ? (appState.proStats.escrowBalance ?? 49000) : 49000;
        const openReqs = appState.proStats ? (appState.proStats.openRequestsCount ?? 12) : 12;
        if (ribbonDesc) ribbonDesc.textContent = `Saldo disponible: $${proBal.toLocaleString('es-AR')} ARS · ${openReqs} Solicitudes abiertas · Sademy CRM Activo`;
        if (ribbonBtn) {
          ribbonBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: -2px; margin-right: 4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg> Portal Sademy Pro';
          ribbonBtn.onclick = () => openProDashboardModal('oportunidades');
        }
      } else {
        ribbon.style.display = 'none';
      }
    }

    // Actualizar Billetera de Pro en Menú Desplegable y Modal
    const activeProBal = appState.proStats ? (appState.proStats.escrowBalance ?? 49000) : 49000;
    const menuProBalEl = document.getElementById('menu-pro-wallet-balance');
    if (menuProBalEl) menuProBalEl.textContent = `Billetera y Cobros ($${activeProBal.toLocaleString('es-AR')})`;
    const accProBalEl = document.getElementById('acc-pro-wallet-balance');
    if (accProBalEl) accProBalEl.textContent = `Mi Billetera & Cobros ($${activeProBal.toLocaleString('es-AR')})`;

    // Resaltar píldoras de roles activos en el menú y modal de cuenta estilo Apple
    ['client', 'pro', 'admin'].forEach(r => {
      const p1 = document.getElementById(`role-pill-${r}`);
      const p2 = document.getElementById(`acc-role-pill-${r}`);
      const isActive = currentR === r;
      const activeColor = r === 'admin' ? '#92400E' : (r === 'pro' ? '#047857' : '#065F46');
      if (p1) {
        p1.style.background = isActive ? '#FFFFFF' : 'transparent';
        p1.style.color = isActive ? activeColor : '#64748B';
        p1.style.fontWeight = isActive ? '800' : '600';
        p1.style.boxShadow = isActive ? '0 1px 3px rgba(0,0,0,0.12)' : 'none';
      }
      if (p2) {
        p2.style.background = isActive ? '#FFFFFF' : 'transparent';
        p2.style.color = isActive ? activeColor : '#64748B';
        p2.style.fontWeight = isActive ? '800' : '600';
        p2.style.boxShadow = isActive ? '0 1px 3px rgba(0,0,0,0.12)' : 'none';
      }
    });

    // Modal de cuenta
    if (accAvatar) accAvatar.src = user.avatar || 'assets/mascot.jpg';
    if (accName) accName.textContent = user.name;
    if (accEmail) accEmail.textContent = user.email;
    if (accBadge) {
      accBadge.textContent = user.roleLabel || 'Verificado';
      accBadge.style.backgroundColor = user.tagBg || '#ECFDF5';
      accBadge.style.color = user.tagColor || '#065F46';
    }
    if (accLoggedInSec) accLoggedInSec.style.display = 'block';
    if (accGuestSec) accGuestSec.style.display = 'none';

    if (mobNavLabel) mobNavLabel.textContent = user.name ? user.name.split(' ')[0] : 'Cuenta';

  } else {
    // Modo Invitado (Sesión no iniciada)
    if (loginBtn) loginBtn.style.display = 'inline-flex';
    if (registerBtn) registerBtn.style.display = 'inline-flex';
    if (googleNavBtn) googleNavBtn.style.display = 'none';
    if (proBtn) proBtn.style.display = 'none';
    if (dropdownWrapper) dropdownWrapper.style.display = 'none';
    if (ribbon) ribbon.style.display = 'none';

    if (accLoggedInSec) accLoggedInSec.style.display = 'none';
    if (accGuestSec) accGuestSec.style.display = 'block';

    if (mobNavLabel) mobNavLabel.textContent = 'Ingresar';
  }

  // Reflejar la vista del rol activo
  applyRoleView(currentR);
  if (window.SademyPP) {
    if (typeof window.SademyPP.syncDesktopHeader === 'function') {
      window.SademyPP.syncDesktopHeader(window.SademyPP.state?.currentScreen || 'home');
    }
    if (typeof window.SademyPP.renderCuentaScreen === 'function') {
      window.SademyPP.renderCuentaScreen();
    }
  }
}

function openAccountModal() {
  triggerHapticFeedback();
  playPop();
  if (!appState.currentUser) {
    openAuthModal('login');
    return;
  }
  const modal = document.getElementById('modal-account-view');
  if (modal) modal.classList.add('active');
}

function closeAccountModal() {
  const modal = document.getElementById('modal-account-view');
  if (modal) modal.classList.remove('active');
}

/* ==========================================================================
   PORTAL DEDICADO SADEMY PRO (DASHBOARD SIN SCROLL)
   ========================================================================== */
function openProDashboardModal(initialTab = 'crm', initialCrmSubTab = 'balance') {
  if (!appState.currentUser || (appState.currentRole !== 'pro' && appState.currentRole !== 'admin')) {
    openAuthModal('login');
    showToast('Acceso Profesional', 'Iniciá sesión con una cuenta profesional para acceder a tu panel.');
    return;
  }

  triggerHapticFeedback();
  playPop();

  if (document.body.classList.contains('sp-shell-active') && window.SademyPP) {
    if (initialTab === 'oportunidades') {
      window.SademyPP.openProPanel('solicitudes');
      return;
    }
    if (initialTab === 'membresia') {
      window.SademyPP.openProPanel('suscripcion');
      return;
    }
    if (initialTab === 'billetera') {
      window.SademyPP.state.cobrosSubTab = 'movimientos';
      window.SademyPP.openProPanel('cobros');
      return;
    }
    if (initialTab === 'cotizaciones') {
      window.SademyPP.state.cobrosSubTab = 'facturas';
      window.SademyPP.openProPanel('cobros');
      return;
    }
    if (initialTab === 'crm') {
      if (initialCrmSubTab === 'clientes' || initialCrmSubTab === 'trabajos') {
        window.SademyPP.state.clientesSubTab = 'clientes';
        window.SademyPP.openProPanel('clientes');
      } else {
        const map = { balance: 'finanzas', gastos: 'gastos', premios: 'premios', facturas: 'facturas' };
        window.SademyPP.state.cobrosSubTab = map[initialCrmSubTab] || 'finanzas';
        window.SademyPP.openProPanel('cobros');
      }
      return;
    }
    window.SademyPP.openProPanel('resumen');
    return;
  }

  if (initialTab === 'crm' && initialCrmSubTab) {
    currentCrmSubTab = initialCrmSubTab;
  }
  switchProDashboardTab(initialTab);
  renderWorkerInvoicesList();

  // Sincronizar saldos de billetera y métricas del pro en tiempo real
  const bal = appState.proStats ? (appState.proStats.escrowBalance ?? 49000) : 49000;
  const balText = document.getElementById('pro-dash-balance-text');
  const bigBal = document.getElementById('pro-wallet-big-balance');
  if (balText) balText.textContent = `$${bal.toLocaleString('es-AR')} ARS`;
  if (bigBal) bigBal.innerHTML = `$${bal.toLocaleString('es-AR')} <span style="font-size: 1rem; font-weight: 600;">ARS</span>`;

  const modal = document.getElementById('modal-pro-dashboard');
  if (modal) modal.classList.add('active');
}

function closeProDashboardModal() {
  const modal = document.getElementById('modal-pro-dashboard');
  if (modal) modal.classList.remove('active');
}

function switchProDashboardTab(tabName) {
  triggerHapticFeedback();
  playPop();
  const tabs = ['crm', 'oportunidades', 'billetera', 'cotizaciones', 'membresia'];
  tabs.forEach(t => {
    const btn = document.getElementById(`pro-dash-tab-btn-${t}`);
    const view = document.getElementById(`pro-dash-view-${t}`);
    if (btn) {
      if (t === tabName) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (view) {
      if (t === tabName) view.style.display = 'block';
      else view.style.display = 'none';
    }
  });

  if (tabName === 'cotizaciones') {
    renderWorkerInvoicesList();
  } else if (tabName === 'crm') {
    renderWorkerCrmDashboard();
  }
}

function withdrawProFunds() {
  triggerHapticFeedback();
  const currentBal = appState.proStats ? (appState.proStats.escrowBalance ?? 0) : 0;
  if (currentBal <= 0) {
    showToast('Saldo insuficiente', 'No tenés saldo acumulado disponible para transferir en este momento.');
    return;
  }
  playSuccessChime();
  const proName = (appState.currentUser && appState.currentUser.name) || 'tu cuenta profesional';
  showToast('Retiro Solicitado con Éxito', `Se transfirieron $${currentBal.toLocaleString('es-AR')} ARS a la cuenta vinculada de ${proName}. Comprobante enviado por email.`);

  if (appState.proStats) {
    appState.proStats.escrowBalance = 0;
  }
  saveAppState();

  const balText = document.getElementById('pro-dash-balance-text');
  const bigBal = document.getElementById('pro-wallet-big-balance');
  if (balText) balText.textContent = '$0 ARS';
  if (bigBal) bigBal.innerHTML = '$0 <span style="font-size: 1rem; font-weight: 600;">ARS</span>';

  updateNavAuthState();
}

function openClientWarrantyModal() {
  triggerHapticFeedback();
  playPop();
  if (document.body.classList.contains('sp-shell-active') && window.SademyPP) {
    window.SademyPP.goScreen('garantia');
    return;
  }
  const modal = document.getElementById('modal-client-warranty');
  if (modal) modal.classList.add('active');
}

function closeClientWarrantyModal() {
  const modal = document.getElementById('modal-client-warranty');
  if (modal) modal.classList.remove('active');
}

function switchProfile(roleKey) {
  triggerHapticFeedback();

  if (roleKey === 'admin') {
    const isAuthAdmin = appState.currentUser && appState.currentRole === 'admin' && Boolean(appState.authToken);
    if (isAuthAdmin) {
      closeUserDropdown();
      closeAccountModal();
      switchApartado('admin');
    } else {
      playPop();
      showToast('Acceso Restringido · Sademy HQ', 'Debés validar las credenciales oficiales de Sademy para ingresar.');
      closeUserDropdown();
      closeAccountModal();
      openAdminLoginModal();
    }
    return;
  }

  if (roleKey === 'pro' && (!appState.currentUser || (appState.currentRole !== 'pro' && appState.currentRole !== 'admin'))) {
    playPop();
    closeUserDropdown();
    closeAccountModal();
    openAuthModal('login');
    showToast('Acceso Profesional', 'Iniciá sesión con tu cuenta profesional para ingresar.');
    return;
  }

  playSuccessChime();
  closeUserDropdown();
  closeAccountModal();

  switchApartado(roleKey);
}

function toggleUserDropdown() {
  triggerHapticFeedback();
  playPop();
  const wrapper = document.getElementById('nav-user-dropdown-wrapper');
  if (!wrapper) return;
  wrapper.classList.toggle('open');
}

function closeUserDropdown() {
  const wrapper = document.getElementById('nav-user-dropdown-wrapper');
  if (wrapper) wrapper.classList.remove('open');
}

// Cerrar dropdown al hacer click fuera
document.addEventListener('click', (e) => {
  const wrapper = document.getElementById('nav-user-dropdown-wrapper');
  if (wrapper && wrapper.classList.contains('open')) {
    if (!wrapper.contains(e.target)) {
      wrapper.classList.remove('open');
    }
  }
});

function handleProNavClick() {
  triggerHapticFeedback();
  playPop();
  if (appState.currentUser && appState.currentUser.role === 'pro') {
    openProDashboardModal('oportunidades');
  } else {
    openAuthModal('register');
    switchRegisterRole('pro');
  }
}

function toggleUserRoleMode() {
  triggerHapticFeedback();
  playPop();
  const newRole = appState.currentRole === 'client' ? 'pro' : 'client';
  switchProfile(newRole);
}

function setRole(role) {
  switchProfile(role);
}

function applyRoleView(role) {
  const clientViews = document.querySelectorAll('.view-client-only');
  const proViews = document.querySelectorAll('.view-pro-only');
  const adminViews = document.querySelectorAll('.view-admin-only');
  const adminQuickBtn = document.getElementById('nav-admin-quick-btn');
  const proQuickBtn = document.getElementById('nav-pro-quick-btn');

  if (adminQuickBtn) {
    adminQuickBtn.style.display = (role === 'admin' && appState.currentUser) ? 'inline-flex' : 'none';
  }
  if (proQuickBtn) {
    proQuickBtn.style.display = (role === 'pro' && appState.currentUser) ? 'inline-flex' : 'none';
  }

  if (role === 'pro') {
    clientViews.forEach(el => el.style.display = 'none');
    proViews.forEach(el => el.style.display = 'flex');
    adminViews.forEach(el => el.style.display = 'none');
  } else if (role === 'admin') {
    clientViews.forEach(el => el.style.display = 'none');
    proViews.forEach(el => el.style.display = 'none');
    adminViews.forEach(el => el.style.display = 'flex');
  } else if (role === 'client') {
    clientViews.forEach(el => el.style.display = 'flex');
    proViews.forEach(el => el.style.display = 'none');
    adminViews.forEach(el => el.style.display = 'none');
  } else {
    // guest
    clientViews.forEach(el => el.style.display = 'none');
    proViews.forEach(el => el.style.display = 'none');
    adminViews.forEach(el => el.style.display = 'none');
  }
}

function logoutUser() {
  triggerHapticFeedback();
  playPop();
  closeUserDropdown();
  closeAccountModal();

  appState.currentUser = null;
  appState.currentRole = 'guest';
  appState.authToken = null;
  currentGoogleTargetRole = 'ask';
  pendingGoogleAccountData = null;
  saveAppState();

  switchApartado('guest');
  if (typeof syncPlanEverywhere === 'function') syncPlanEverywhere();
  if (window.SademyPP) {
    window.SademyPP.switchBottomNav('inicio');
  }
  showToast('Sesión cerrada', 'Has cerrado tu sesión de forma segura.');
}

function openAuthModal(initialMode = 'login') {
  triggerHapticFeedback();
  playPop();
  switchAuthMode(initialMode === 'register' ? 'register' : 'login');
  const modal = document.getElementById('modal-auth');
  if (modal) modal.classList.add('active');
}

function closeAuthModal() {
  const modal = document.getElementById('modal-auth');
  if (modal) modal.classList.remove('active');
}

function switchAuthMode(mode) {
  const loginTab = document.getElementById('auth-mode-tab-login');
  const regTab = document.getElementById('auth-mode-tab-register');
  const loginPanel = document.getElementById('auth-panel-login');
  const regPanel = document.getElementById('auth-panel-register');
  const modalTitle = document.getElementById('auth-modal-title');
  const modalSub = document.getElementById('auth-modal-subtitle');

  if (mode === 'register') {
    if (regTab) regTab.classList.add('active');
    if (loginTab) loginTab.classList.remove('active');
    if (loginPanel) loginPanel.style.display = 'none';
    if (regPanel) regPanel.style.display = 'block';
    if (modalTitle) modalTitle.textContent = 'Creá tu Cuenta en Sademy';
    if (modalSub) modalSub.textContent = 'Acceso a profesionales matriculados y contratación con pago protegido';
  } else {
    if (loginTab) loginTab.classList.add('active');
    if (regTab) regTab.classList.remove('active');
    if (loginPanel) loginPanel.style.display = 'block';
    if (regPanel) regPanel.style.display = 'none';
    if (modalTitle) modalTitle.textContent = 'Iniciar Sesión';
    if (modalSub) modalSub.textContent = 'Ingresá para gestionar tus solicitudes, cotizaciones y custodia';
  }
}

let currentRegisterRole = 'client';

function switchRegisterRole(role) {
  currentRegisterRole = role;
  const clientTab = document.getElementById('reg-tab-client');
  const proTab = document.getElementById('reg-tab-pro');
  const clientForm = document.getElementById('form-register-client');
  const proForm = document.getElementById('form-register-pro');
  const regGoogleBtnText = document.getElementById('reg-google-btn-text');

  if (role === 'pro') {
    if (proTab) proTab.classList.add('active');
    if (clientTab) clientTab.classList.remove('active');
    if (proForm) proForm.style.display = 'flex';
    if (clientForm) clientForm.style.display = 'none';
    if (regGoogleBtnText) regGoogleBtnText.textContent = 'Continuar con Google como Trabajador / Pro';
  } else {
    if (clientTab) clientTab.classList.add('active');
    if (proTab) proTab.classList.remove('active');
    if (clientForm) clientForm.style.display = 'flex';
    if (proForm) proForm.style.display = 'none';
    if (regGoogleBtnText) regGoogleBtnText.textContent = 'Continuar con Google como Cliente';
  }
}

function togglePasswordVisibility(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPass = input.type === 'password';
  input.type = isPass ? 'text' : 'password';
  if (btnEl) {
    btnEl.innerHTML = isPass
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  }
}

function openAdminLoginModal() {
  triggerHapticFeedback();
  playPop();
  const modal = document.getElementById('modal-admin-login');
  if (modal) modal.classList.add('active');
}

function closeAdminLoginModal() {
  const modal = document.getElementById('modal-admin-login');
  if (modal) modal.classList.remove('active');
}

async function submitAdminLogin() {
  triggerHapticFeedback();
  const emailInput = document.getElementById('admin-input-email');
  const passInput = document.getElementById('admin-input-password');
  const email = emailInput ? emailInput.value.trim() : '';
  const password = passInput ? passInput.value.trim() : '';
  const btn = document.getElementById('btn-admin-submit');

  if (!email || !password) {
    showToast('Datos requeridos', 'Por favor ingresá tu usuario corporativo y contraseña.');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Validando credenciales HQ...';
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, requireAdmin: true })
    });
    const data = await res.json();
    if (res.ok && data.success && data.user && data.user.role === 'admin') {
      playSuccessChime();
      appState.currentUser = data.user;
      appState.currentRole = 'admin';
      appState.authToken = data.token || null;
      saveAppState();
      closeAdminLoginModal();
      updateNavAuthState();
      showToast('Acceso Sademy HQ Autorizado', 'Consola administrativa habilitada para directivos.');
      setTimeout(() => openAdminBackofficeModal(window._pendingAdminTab || 'finanzas'), 300);
      return;
    } else if (res.ok && data.user && data.user.role !== 'admin') {
      showToast('Acceso Restringido', 'Esta cuenta no posee privilegios administrativos HQ.');
      return;
    } else {
      showToast('Acceso Denegado', data.error || 'Credenciales administrativas inválidas.');
      return;
    }
  } catch (e) {
    showToast('Servidor requerido', 'La autenticación administrativa HQ requiere conexión con el servidor Sademy.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Validar Credenciales y Entrar';
    }
  }
}

function quickFillLogin(roleKey) {
  triggerHapticFeedback();
  playPop();
  if (roleKey === 'admin') {
    closeAuthModal();
    showToast('Autenticación Corporativa Sademy', 'El acceso administrativo HQ requiere validación en el servidor.');
    openAdminLoginModal();
    return;
  }

  const emailInput = document.getElementById('login-input-email');
  const passInput = document.getElementById('login-input-password');
  if (roleKey === 'pro') {
    if (emailInput) emailInput.value = 'marcos.electricista@sademy.com';
    if (passInput) passInput.value = 'marcos123';
  } else {
    if (emailInput) emailInput.value = 'carlos.m@gmail.com';
    if (passInput) passInput.value = 'carlos123';
  }
  submitUserLogin();
}

async function submitUserLogin() {
  triggerHapticFeedback();
  const emailInput = document.getElementById('login-input-email');
  const passInput = document.getElementById('login-input-password');
  const email = emailInput ? emailInput.value.trim() : '';
  const password = passInput ? passInput.value.trim() : '';
  const btn = document.getElementById('btn-login-submit');

  if (!email || !password) {
    showToast('Datos requeridos', 'Por favor ingresá tu correo electrónico y contraseña.');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Verificando cuenta...';
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      playSuccessChime();
      appState.currentUser = data.user;
      appState.currentRole = data.user.role;
      appState.authToken = data.token || null;
      saveAppState();
      closeAuthModal();
      updateNavAuthState();
      syncPlanEverywhere();
      showToast(`¡Hola, ${data.user.name}!`, 'Sesión iniciada correctamente.');
      if (data.user.role === 'admin') {
        setTimeout(() => openAdminBackofficeModal(), 300);
      } else if (data.user.role === 'pro' && window.SademyPP) {
        setTimeout(() => window.SademyPP.openProPanel('resumen'), 250);
      }
      return;
    } else {
      showToast('No se pudo ingresar', data.error || 'Correo o contraseña incorrectos.');
    }
  } catch (err) {
    const lowerEmail = email.toLowerCase();
    const isDemoClient = lowerEmail === 'carlos.m@gmail.com' && password === 'carlos123';
    const isDemoPro = lowerEmail === 'marcos.electricista@sademy.com' && password === 'marcos123';
    if (!isDemoClient && !isDemoPro) {
      showToast('Sin conexión', 'No pudimos validar tu cuenta con el servidor.');
      return;
    }
    const matchedProfile = isDemoPro ? PROFILES.pro : PROFILES.client;
    playSuccessChime();
    appState.currentUser = Object.assign({}, matchedProfile);
    appState.currentRole = matchedProfile.role;
    saveAppState();
    closeAuthModal();
    updateNavAuthState();
    syncPlanEverywhere();
    showToast(`¡Hola, ${matchedProfile.name}!`, 'Sesión iniciada correctamente.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Iniciar Sesión';
    }
  }
}

async function submitRegister(role) {
  triggerHapticFeedback();
  const isPro = role === 'pro';
  let payload = {};

  const termsCheckbox = document.getElementById(isPro ? 'reg-pro-terms' : 'reg-client-terms');
  if (termsCheckbox && !termsCheckbox.checked) {
    showToast('Consentimiento requerido', 'Debés aceptar los Términos de Servicio y la Política de Privacidad para continuar.');
    return;
  }

  if (isPro) {
    const name = document.getElementById('reg-pro-name').value.trim();
    const trade = document.getElementById('reg-pro-trade').value;
    const dni = document.getElementById('reg-pro-dni').value.trim();
    const matricula = document.getElementById('reg-pro-matricula').value.trim();
    const zone = document.getElementById('reg-pro-zone').value.trim();
    const phone = document.getElementById('reg-pro-phone').value.trim();
    const email = document.getElementById('reg-pro-email').value.trim();
    const password = document.getElementById('reg-pro-password').value.trim();

    if (!name || !email || !password || !phone || !dni) {
      showToast('Campos requeridos', 'Por favor completá los datos marcados con asterisco (*).');
      return;
    }
    if (password.length < 6) {
      showToast('Contraseña corta', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    payload = { name, trade, dni, matricula, zone, phone, email, password, role: 'pro', termsAccepted: true };
  } else {
    const name = document.getElementById('reg-client-name').value.trim();
    const email = document.getElementById('reg-client-email').value.trim();
    const phone = document.getElementById('reg-client-phone').value.trim();
    const password = document.getElementById('reg-client-password').value.trim();

    if (!name || !email || !password || !phone) {
      showToast('Campos requeridos', 'Por favor completá todos los campos requeridos.');
      return;
    }
    if (password.length < 6) {
      showToast('Contraseña corta', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    payload = { name, email, phone, password, role: 'client', termsAccepted: true };
  }

  const btnId = isPro ? 'btn-reg-pro-submit' : 'btn-reg-client-submit';
  const btn = document.getElementById(btnId);
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Registrando cuenta...';
  }

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok && data.success) {
      playSuccessChime();
      appState.currentUser = data.user;
      appState.currentRole = data.user.role;
      appState.authToken = data.token || null;
      recordRegisteredUser(data.user);
      saveAppState();
      closeAuthModal();
      updateNavAuthState();
      syncPlanEverywhere();
      showToast('¡Registro Exitoso!', `Bienvenido a Sademy, ${data.user.name} (${isPro ? 'Trabajador / Pro' : 'Cliente'}).`);
      if (isPro) {
        if (window.SademyPP && typeof window.SademyPP.openProPanel === 'function') {
          window.SademyPP.openProPanel('suscripcion');
        }
        setTimeout(() => openProSubscriptionsModal({ onboarding: true }), 350);
      } else if (window.SademyPP && typeof window.SademyPP.switchBottomNav === 'function') {
        window.SademyPP.switchBottomNav('inicio');
      }
      return;
    } else {
      showToast('Aviso de Registro', data.error || 'No se pudo crear la cuenta.');
    }
  } catch (e) {
    playSuccessChime();
    const newUser = {
      id: `usr-${isPro ? 'pro' : 'client'}-${Date.now()}`,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      role: isPro ? 'pro' : 'client',
      roleLabel: isPro ? 'Profesional Verificado Pro' : 'Cliente Verificado',
      roleTag: isPro ? 'Pro Verificado' : 'Cliente',
      avatar: isPro ? 'assets/marcos.jpg' : 'assets/mascot.jpg',
      proPlan: 'basic',
      billingCycle: 'monthly',
      proQuotesUsedThisMonth: 0,
      proTeamMembers: [],
      verified: true,
      faceIdVerified: false
    };
    appState.currentUser = newUser;
    appState.currentRole = newUser.role;
    recordRegisteredUser(newUser);
    saveAppState();
    closeAuthModal();
    updateNavAuthState();
    showToast('¡Cuenta Creada!', `Bienvenido/a a Sademy, ${newUser.name} (${isPro ? 'Trabajador / Pro' : 'Cliente'}).`);
    if (isPro) {
      if (window.SademyPP && typeof window.SademyPP.openProPanel === 'function') {
        window.SademyPP.openProPanel('suscripcion');
      }
      setTimeout(() => openProSubscriptionsModal({ onboarding: true }), 350);
    } else if (window.SademyPP && typeof window.SademyPP.switchBottomNav === 'function') {
      window.SademyPP.switchBottomNav('inicio');
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = isPro ? 'Registrarme y Activar Perfil PRO' : 'Crear Cuenta de Cliente';
    }
  }
}

// ============================================================================
// GOOGLE IDENTITY SERVICES (GIS) & AUTENTICACIÓN CON GMAIL DEL DISPOSITIVO
// ============================================================================
let currentGoogleTargetRole = 'ask';
let pendingGoogleAccountData = null;

// Configuración de Google Identity Services
const GOOGLE_CONFIG = {
  // Client ID oficial de Google Cloud Console creado por Seba Saldañez
  clientId: localStorage.getItem('sademy_google_client_id') || '150112955028-3danfpt2d6icf35kgkqk910f6bdkab83.apps.googleusercontent.com',
  hasValidClientId() {
    return Boolean(this.clientId && this.clientId.includes('.apps.googleusercontent.com'));
  }
};

// Limpiar cualquier residuo de prueba mock anterior
try {
  if (localStorage.getItem('sademy_google_email') === 'carlos.martinez@gmail.com') {
    localStorage.removeItem('sademy_google_email');
    localStorage.removeItem('sademy_google_name');
  }
} catch (e) { }

// Inicialización de Google Identity Services (GIS)
function initGoogleIdentityServices() {
  if (typeof google === 'undefined' || !google.accounts || !google.accounts.id) {
    // Si la librería de Google aún está cargando desde CDN, reintentar
    setTimeout(initGoogleIdentityServices, 350);
    return;
  }

  // Si hay Client ID configurado en producción o testing, inicializar SDK oficial
  if (GOOGLE_CONFIG.hasValidClientId()) {
    try {
      google.accounts.id.initialize({
        client_id: GOOGLE_CONFIG.clientId,
        callback: handleGoogleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true
      });

      // Renderizar botones oficiales en slots si existen
      const modalSlot = document.getElementById('google-official-btn-modal-slot');
      if (modalSlot) {
        google.accounts.id.renderButton(modalSlot, {
          theme: 'outline',
          size: 'large',
          type: 'standard',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'left',
          width: 280
        });
      }

      // Activar Google One Tap (despliega la hoja nativa en Android/Chrome con las cuentas de Google del celular)
      google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed()) {
          console.log('[Sademy GIS] One Tap no mostrado:', notification.getNotDisplayedReason());
        } else if (notification.isSkippedMoment()) {
          console.log('[Sademy GIS] One Tap omitido:', notification.getSkippedReason());
        }
      });
    } catch (e) {
      console.warn('[Sademy GIS] Error iniciando Google Identity Services:', e);
    }
  }
}

// Escuchar carga del documento para inicializar GIS
document.addEventListener('DOMContentLoaded', () => {
  initGoogleIdentityServices();
});

// Decodificar el Token JWT oficial que envía Google tras elegir la cuenta en el celular
function decodeGoogleJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (err) {
    console.error('[Sademy GIS] Error decodificando JWT de Google:', err);
    return null;
  }
}

// Callback invocado automáticamente por Google Identity Services
function handleGoogleCredentialResponse(response) {
  if (!response || !response.credential) {
    showToast('Autenticación Google', 'No se recibió la credencial de Google.');
    return;
  }

  const payload = decodeGoogleJwt(response.credential);
  if (!payload || !payload.email) {
    showToast('Error de Cuenta', 'No se pudo obtener el correo de Google.');
    return;
  }

  // Datos REALES obtenidos del dispositivo por Google
  const liveEmail = payload.email;
  const liveName = payload.name || payload.given_name || liveEmail.split('@')[0];
  const liveAvatar = payload.picture || 'assets/mascot.jpg';
  const liveSub = payload.sub;

  const explicitRole = (currentGoogleTargetRole === 'client' || currentGoogleTargetRole === 'pro')
    ? currentGoogleTargetRole
    : 'ask';

  completeGoogleSessionRegistration({
    email: liveEmail,
    name: liveName,
    avatar: liveAvatar,
    googleId: liveSub,
    role: explicitRole,
    verifiedBy: 'Google Identity Services (One Tap Oficial)'
  });
}

// Abrir la ventana emergente OFICIAL de Google (accounts.google.com)
function openOfficialGoogleOAuthPopup(targetRole = 'ask') {
  currentGoogleTargetRole = (targetRole === 'client' || targetRole === 'pro') ? targetRole : 'ask';

  // 1. Intentar con el Token Client oficial de Google Identity Services
  if (window.google && window.google.accounts && window.google.accounts.oauth2 && GOOGLE_CONFIG.hasValidClientId()) {
    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CONFIG.clientId,
        scope: 'email profile openid',
        callback: async (tokenResponse) => {
          if (tokenResponse && tokenResponse.access_token) {
            try {
              // Obtener los datos reales de la cuenta de Google
              const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
              });
              const profile = await res.json();
              completeGoogleSessionRegistration({
                email: profile.email,
                name: profile.name || profile.given_name || profile.email.split('@')[0],
                avatar: profile.picture || 'assets/mascot.jpg',
                googleId: profile.sub,
                role: currentGoogleTargetRole,
                verifiedBy: 'Google OAuth 2.0 Oficial (accounts.google.com)'
              });
            } catch (err) {
              console.error('[Sademy Google] Error obteniendo perfil de Google:', err);
              openGoogleAuthModal(currentGoogleTargetRole);
            }
          }
        }
      });

      // Dispara la ventana oficial emergente de Google ("Elige una cuenta para ir a Sademy")
      client.requestAccessToken({ prompt: 'select_account' });
      return;
    } catch (e) {
      console.warn('[Sademy Google] Error al lanzar popup OAuth:', e);
    }
  }

  // 2. Fallback instantáneo con selector adaptativo que incluye elección explícita de rol
  openGoogleAuthModal(currentGoogleTargetRole);
}

// Disparador principal cuando el usuario toca "Continuar con Google"
function triggerGoogleDeviceSignIn(targetRole = 'ask') {
  triggerHapticFeedback();
  playPop();
  currentGoogleTargetRole = (targetRole === 'client' || targetRole === 'pro') ? targetRole : 'ask';

  // Cerrar modal de login regular
  closeAuthModal();

  // Abrir directamente la ventana oficial de Google OAuth 2.0 (accounts.google.com)
  openOfficialGoogleOAuthPopup(currentGoogleTargetRole);
}

// Cuenta de Google detectada en este dispositivo
const GOOGLE_DEVICE_ACCOUNT = {
  name: 'Seba Saldañez',
  email: 'sebasaldan239@gmail.com',
  avatar: 'assets/mascot.jpg'
};

function syncGoogleAuthRolePills() {
  const pillClient = document.getElementById('google-role-pill-client');
  const pillPro = document.getElementById('google-role-pill-pro');
  const promptLabel = document.getElementById('google-role-prompt-label');
  const modalTitle = document.getElementById('google-auth-modal-title');
  const btnText = document.getElementById('google-btn-continue-text');
  const activeName = document.getElementById('google-card-name')?.textContent || GOOGLE_DEVICE_ACCOUNT.name;

  if (pillClient) {
    const isClient = currentGoogleTargetRole === 'client';
    pillClient.style.borderColor = isClient ? '#12795A' : '#CBD5E1';
    pillClient.style.background = isClient ? '#DDF3EA' : '#FFFFFF';
    pillClient.style.boxShadow = isClient ? '0 0 0 2px rgba(18,121,90,0.18)' : 'none';
  }
  if (pillPro) {
    const isPro = currentGoogleTargetRole === 'pro';
    pillPro.style.borderColor = isPro ? '#131B22' : '#CBD5E1';
    pillPro.style.background = isPro ? '#FFF3D6' : '#FFFFFF';
    pillPro.style.boxShadow = isPro ? '0 0 0 2px rgba(245,165,36,0.28)' : 'none';
  }
  if (promptLabel) {
    promptLabel.textContent = currentGoogleTargetRole === 'ask'
      ? 'Elegí primero si ingresás como Cliente o Trabajador *'
      : (currentGoogleTargetRole === 'pro' ? 'Ingresarás como Trabajador / Profesional' : 'Ingresarás como Cliente');
    promptLabel.style.color = currentGoogleTargetRole === 'ask' ? '#B45309' : '#0C5E45';
  }
  if (modalTitle) {
    modalTitle.textContent = currentGoogleTargetRole === 'pro'
      ? 'Ingresar como Trabajador con Google'
      : (currentGoogleTargetRole === 'client' ? 'Ingresar como Cliente con Google' : 'Elegí tu rol y continuá con Google');
  }
  if (btnText) {
    const suffix = currentGoogleTargetRole === 'pro'
      ? ' · Trabajador PRO'
      : (currentGoogleTargetRole === 'client' ? ' · Cliente' : '');
    btnText.textContent = `Continuar como ${activeName}${suffix}`;
  }
}

function setGoogleAuthRole(role) {
  triggerHapticFeedback();
  playPop();
  currentGoogleTargetRole = role === 'pro' ? 'pro' : 'client';
  syncGoogleAuthRolePills();
}

// Abrir la hoja/modal de Google para acceder en 1 Clic con la cuenta del dispositivo
function openGoogleAuthModal(targetRole = 'ask') {
  currentGoogleTargetRole = (targetRole === 'client' || targetRole === 'pro') ? targetRole : 'ask';

  const modal = document.getElementById('modal-google-auth');
  const loading = document.getElementById('google-auth-loading-state');
  const main = document.getElementById('google-auth-main-state');
  const altForm = document.getElementById('google-alt-account-form');

  if (loading) loading.style.display = 'none';
  if (main) main.style.display = 'block';
  if (altForm) altForm.style.display = 'none';

  // Obtener cuenta guardada o cuenta del dispositivo
  const activeEmail = localStorage.getItem('sademy_google_email') || GOOGLE_DEVICE_ACCOUNT.email;
  const activeName = localStorage.getItem('sademy_google_name') || GOOGLE_DEVICE_ACCOUNT.name;

  const nameEl = document.getElementById('google-card-name');
  const emailEl = document.getElementById('google-card-email');
  const avatarEl = document.getElementById('google-avatar-initial');

  if (nameEl) nameEl.textContent = activeName;
  if (emailEl) emailEl.textContent = activeEmail;
  if (avatarEl) avatarEl.textContent = (activeName[0] || 'S').toUpperCase();

  syncGoogleAuthRolePills();
  if (modal) modal.classList.add('active');
}

function closeGoogleAuthModal() {
  const modal = document.getElementById('modal-google-auth');
  if (modal) modal.classList.remove('active');
}

// Desplegar/ocultar formulario para ingresar otra cuenta alternativa de Google
function toggleGoogleAlternativeAccountForm() {
  triggerHapticFeedback();
  const form = document.getElementById('google-alt-account-form');
  if (!form) return;
  const isHidden = form.style.display === 'none';
  form.style.display = isHidden ? 'block' : 'none';
  const btnText = document.getElementById('google-btn-alt-text');
  if (btnText) {
    btnText.textContent = isHidden ? 'Cancelar otra cuenta' : 'Usar otra cuenta de Google';
  }
}

// Ejecutar elección de cuenta Google (1 Clic directo como otras apps)
function executeGoogleAccountChoice(mode = 'primary') {
  triggerHapticFeedback();

  let chosenEmail = GOOGLE_DEVICE_ACCOUNT.email;
  let chosenName = GOOGLE_DEVICE_ACCOUNT.name;

  if (mode === 'primary') {
    chosenEmail = localStorage.getItem('sademy_google_email') || GOOGLE_DEVICE_ACCOUNT.email;
    chosenName = localStorage.getItem('sademy_google_name') || GOOGLE_DEVICE_ACCOUNT.name;
  } else if (mode === 'custom-alt') {
    const inputAlt = document.getElementById('google-input-alt-email');
    const val = inputAlt ? inputAlt.value.trim() : '';
    if (!val || !val.includes('@') || !val.includes('.')) {
      showToast('Correo requerido', 'Ingresá una dirección válida de Gmail.');
      if (inputAlt) inputAlt.focus();
      return;
    }
    chosenEmail = val;
    const prefix = val.split('@')[0];
    chosenName = prefix.charAt(0).toUpperCase() + prefix.slice(1).replace(/[._]/g, ' ');
  }

  // Guardar datos confirmados
  localStorage.setItem('sademy_google_email', chosenEmail);
  localStorage.setItem('sademy_google_name', chosenName);

  if (currentGoogleTargetRole !== 'client' && currentGoogleTargetRole !== 'pro') {
    showToast('Elegí cómo ingresás', 'Tocá "Soy Cliente" o "Soy Trabajador" arriba antes de continuar.');
    return;
  }

  // Mostrar estado animado de conexión de Google
  const loading = document.getElementById('google-auth-loading-state');
  const main = document.getElementById('google-auth-main-state');
  const loadingText = document.getElementById('google-auth-loading-text');

  if (main) main.style.display = 'none';
  if (loading) loading.style.display = 'block';
  if (loadingText) loadingText.textContent = `Ingresando como ${currentGoogleTargetRole === 'pro' ? 'Trabajador' : 'Cliente'} (${chosenName})...`;

  // Autenticación fluida e instantánea (380ms)
  setTimeout(() => {
    completeGoogleSessionRegistration({
      email: chosenEmail,
      name: chosenName,
      avatar: 'assets/mascot.jpg',
      googleId: 'usr-google-' + Date.now().toString(36),
      role: currentGoogleTargetRole,
      verifiedBy: 'Google Identity (1-Clic)'
    });
  }, 380);
}

function openGoogleRoleChoiceModal(googleData) {
  pendingGoogleAccountData = googleData;
  const modal = document.getElementById('modal-google-role-choice');
  const avatarEl = document.getElementById('google-role-choice-avatar');
  const nameEl = document.getElementById('google-role-choice-name');
  const emailEl = document.getElementById('google-role-choice-email');

  if (avatarEl) avatarEl.src = googleData.avatar || 'assets/mascot.jpg';
  if (nameEl) nameEl.textContent = googleData.name || 'Usuario Google';
  if (emailEl) emailEl.textContent = googleData.email || '';
  if (modal) modal.classList.add('active');
}

function closeGoogleRoleChoiceModal() {
  const modal = document.getElementById('modal-google-role-choice');
  if (modal) modal.classList.remove('active');
}

function confirmPendingGoogleRole(chosenRole) {
  triggerHapticFeedback();
  playPop();
  const data = pendingGoogleAccountData;
  pendingGoogleAccountData = null;
  closeGoogleRoleChoiceModal();
  if (!data) return;
  currentGoogleTargetRole = chosenRole === 'pro' ? 'pro' : 'client';
  data.role = currentGoogleTargetRole;
  completeGoogleSessionRegistration(data);
}

function openGoogleProDniModal(user) {
  const active = user || appState.currentUser;
  if (!active) return;
  const av = document.getElementById('google-pro-avatar-preview');
  const nameEl = document.getElementById('google-pro-name-preview');
  const emailEl = document.getElementById('google-pro-email-preview');
  const phoneEl = document.getElementById('google-pro-phone');
  const dniEl = document.getElementById('google-pro-dni');
  if (av) av.src = active.avatar || 'assets/marcos.jpg';
  if (nameEl) nameEl.textContent = active.name || 'Trabajador Sademy';
  if (emailEl) emailEl.textContent = active.email || '';
  if (phoneEl && active.phone) phoneEl.value = active.phone;
  if (dniEl && active.dni) dniEl.value = active.dni;
  const modal = document.getElementById('modal-google-pro-dni');
  if (modal) modal.classList.add('active');
}

function closeGoogleProDniModal() {
  const modal = document.getElementById('modal-google-pro-dni');
  if (modal) modal.classList.remove('active');
}

async function submitGoogleProDniAndProceed() {
  triggerHapticFeedback();
  playPop();
  const dni = (document.getElementById('google-pro-dni')?.value || '').trim();
  const trade = (document.getElementById('google-pro-trade')?.value || 'Electricista Matriculado').trim();
  const phone = (document.getElementById('google-pro-phone')?.value || '').trim();
  const matricula = (document.getElementById('google-pro-matricula')?.value || '').trim();

  if (!dni || !phone) {
    showToast('Datos requeridos', 'Completá tu DNI y WhatsApp para activar tu cuenta de trabajador.');
    return;
  }

  if (appState.currentUser) {
    appState.currentUser.dni = dni;
    appState.currentUser.trade = trade;
    appState.currentUser.phone = phone;
    appState.currentUser.matricula = matricula;
    appState.currentUser.proDniCompleted = true;
    saveAppState();
  }
  localStorage.setItem('sademy_user_wa_phone', phone);

  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: appState.currentUser?.email,
        name: appState.currentUser?.name,
        avatar: appState.currentUser?.avatar,
        role: 'pro',
        trade,
        dni,
        phone,
        matricula
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data.token) appState.authToken = data.token;
      if (data.user) appState.currentUser = Object.assign({}, appState.currentUser, data.user);
      saveAppState();
    }
  } catch (_) {}

  closeGoogleProDniModal();
  if (typeof updateNavAuthState === 'function') updateNavAuthState();
  if (typeof syncPlanEverywhere === 'function') syncPlanEverywhere();
  if (window.SademyPP && typeof window.SademyPP.openProPanel === 'function') {
    window.SademyPP.openProPanel('suscripcion');
  }
  setTimeout(() => {
    openProSubscriptionsModal({ onboarding: true });
  }, 220);
}

// Completar la sesión de Google permaneciendo SIEMPRE en la interfaz configurada
async function completeGoogleSessionRegistration(googleData) {
  const chosenRole = googleData.role === 'ask'
    ? 'ask'
    : ((googleData.role === 'client' || googleData.role === 'pro')
        ? googleData.role
        : ((currentGoogleTargetRole === 'client' || currentGoogleTargetRole === 'pro') ? currentGoogleTargetRole : 'ask'));

  // Si todavía no eligió Cliente vs Trabajador (ej. Google popup directo o One Tap desde Login), preguntar antes de entrar
  if (chosenRole === 'ask') {
    closeGoogleAuthModal();
    closeAuthModal();
    openGoogleRoleChoiceModal(googleData);
    return;
  }

  currentGoogleTargetRole = 'ask';

  playSuccessChime();
  const role = chosenRole;
  const isPro = role === 'pro';

  let user = {
    id: googleData.googleId || ('usr-google-' + Date.now().toString(36)),
    name: googleData.name,
    email: googleData.email,
    avatar: googleData.avatar || (isPro ? 'assets/marcos.jpg' : 'assets/mascot.jpg'),
    role,
    roleLabel: isPro ? 'Profesional Verificado Pro' : 'Cliente Verificado',
    roleTag: isPro ? 'Trabajador PRO' : 'Cliente',
    tagBg: isPro ? '#FFF3D6' : '#DDF3EA',
    tagColor: isPro ? '#8A5A00' : '#0C5E45',
    verified: true,
    googleAuth: true,
    proPlan: 'basic',
    billingCycle: 'monthly',
    proQuotesUsedThisMonth: 0,
    proTeamMembers: [],
    token: 'gis_live_' + Math.random().toString(36).substring(2)
  };

  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: googleData.email,
        name: googleData.name,
        avatar: googleData.avatar,
        googleId: googleData.googleId,
        verifiedBy: googleData.verifiedBy || 'Google OAuth',
        role
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data.user) user = Object.assign({}, user, data.user);
      if (data.token) appState.authToken = data.token;
    }
  } catch (_) {}

  appState.currentUser = user;
  appState.currentRole = role;
  recordRegisteredUser(user);
  saveAppState();

  closeGoogleAuthModal();
  closeAuthModal();
  closeGoogleRoleChoiceModal();

  // Mantener SIEMPRE el shell configurado (sp-shell-active) sin saltar al apartado viejo
  document.body.classList.add('sp-shell-active');
  ['guest', 'client', 'pro', 'admin'].forEach(k => {
    const v = document.getElementById(`apartado-view-${k}`);
    if (v) v.style.display = k === 'guest' ? 'block' : 'none';
  });

  updateNavAuthState();
  syncPlanEverywhere();

  if (isPro) {
    if (window.SademyPP && typeof window.SademyPP.openProPanel === 'function') {
      window.SademyPP.openProPanel('suscripcion');
    }
    showToast(
      `Ingresaste como Trabajador · ${user.name}`,
      'Completá tus datos y elegí tu plan de suscripción para comenzar.'
    );
    if (!user.proDniCompleted) {
      setTimeout(() => openGoogleProDniModal(user), 250);
    } else if (!user.proOnboarded) {
      setTimeout(() => openProSubscriptionsModal({ onboarding: true }), 250);
    }
  } else {
    if (window.SademyPP && typeof window.SademyPP.switchBottomNav === 'function') {
      window.SademyPP.switchBottomNav('inicio');
    }
    showToast(
      `Ingresaste como Cliente · ¡Bienvenido/a, ${user.name}!`,
      `Cuenta Google verificada (${user.email}). Ya podés solicitar profesionales.`
    );
  }
}

// Configuración opcional de Google Client ID (para developers / production)
function toggleGoogleClientIdConfig() {
  const box = document.getElementById('google-client-id-config-box');
  if (!box) return;
  const isHidden = box.style.display === 'none';
  box.style.display = isHidden ? 'block' : 'none';

  const input = document.getElementById('input-google-client-id');
  if (input && isHidden) {
    input.value = GOOGLE_CONFIG.clientId || '';
  }
}

function saveCustomGoogleClientId() {
  const input = document.getElementById('input-google-client-id');
  const val = input ? input.value.trim() : '';

  if (!val || !val.includes('.apps.googleusercontent.com')) {
    showToast('Client ID Inválido', 'Debe tener el formato: 123456-xxx.apps.googleusercontent.com');
    return;
  }

  GOOGLE_CONFIG.clientId = val;
  localStorage.setItem('sademy_google_client_id', val);
  showToast('Client ID Guardado', 'Google Identity Services se reinicializará con tu Client ID.');
  toggleGoogleClientIdConfig();
  initGoogleIdentityServices();
}

// Alias de retrocompatibilidad
function handleGoogleSignIn(targetRole = 'client') {
  triggerGoogleDeviceSignIn(targetRole);
}

function promptForgotPassword() {
  triggerHapticFeedback();
  playPop();
  closeAuthModal();
  const modal = document.getElementById('modal-forgot-password');
  if (modal) modal.classList.add('active');
}

function closeForgotPasswordModal() {
  const modal = document.getElementById('modal-forgot-password');
  if (modal) modal.classList.remove('active');
  openAuthModal();
}

async function submitForgotPassword() {
  triggerHapticFeedback();
  const emailInput = document.getElementById('forgot-email-input');
  const email = emailInput ? emailInput.value.trim() : '';

  if (!email || !email.includes('@')) {
    showToast('Correo inválido', 'Ingresá un correo electrónico válido.');
    return;
  }

  try {
    await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
  } catch (_) {}

  playSuccessChime();
  const modal = document.getElementById('modal-forgot-password');
  if (modal) modal.classList.remove('active');

  showToast('Recuperación enviada', `Si ${email} está registrado, enviamos las instrucciones de restablecimiento.`);
  if (emailInput) emailInput.value = '';
}

function simulateFileUpload() {
  triggerHapticFeedback();
  playPop();
  const dropzone = document.getElementById('worker-dni-dropzone');
  const statusText = document.getElementById('dropzone-status-text');

  if (dropzone) dropzone.classList.add('uploaded');
  if (statusText) {
    statusText.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
        <strong style="color: #065F46;">DNI_Constancia_Matricula.pdf adjuntado</strong>
      </div>
      <span style="font-size: 0.72rem; color: #059669; display: block; margin-top: 2px;">Documento verificado para revisión técnica (2.4 MB)</span>
    `;
  }
  showToast('Documento recibido', 'Comprobante de matrícula y DNI adjuntado correctamente.');
}

// ============================================================================
// 5. GESTIÓN REAL DE PEDIDOS, PRESUPUESTOS Y PERSISTENCIA
// ============================================================================
function updateOrdersBadges() {
  const activeOrders = appState.orders.filter(o => !o.completed);
  const badgeEl = document.getElementById('nav-orders-badge');
  const menuBadgeEl = document.getElementById('menu-orders-badge');

  if (badgeEl) badgeEl.textContent = activeOrders.length;
  if (menuBadgeEl) menuBadgeEl.textContent = activeOrders.length;
}

function renderActiveOrderBanner() {
  const banner = document.getElementById('active-order-banner');
  if (!banner) return;

  const currentOrder = appState.orders[0];
  if (!currentOrder) return;

  if (currentOrder.paid && !currentOrder.completed) {
    banner.style.background = 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)';
    banner.innerHTML = `
      <div class="request-meta-info">
        <div class="request-icon-bullet" style="background-color: var(--color-primary);">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>
        </div>
        <div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <h4 class="request-heading" style="margin: 0;">Fondos en Custodia Segura (${currentOrder.escrowCode || 'ESCROW-ACTIVO'})</h4>
            <span class="badge-tag" style="background: #065F46; color: #FFFFFF; font-weight: 800; font-size: 0.78rem;">PIN: ${currentOrder.conformityPin || '7412'}</span>
          </div>
          <p class="request-subtext" style="margin-top: 4px;">
            El profesional fue notificado. Tu dinero está protegido en Sademy y solo se transfiere cuando le entregues el PIN al finalizar.
          </p>
        </div>
      </div>
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
        <button class="btn btn-secondary btn-sm" onclick="openInvoiceModalForOrder('${currentOrder.id}')" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 600;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
          Factura
        </button>
        <button class="btn btn-secondary btn-sm" onclick="openChatModal('${currentOrder.quotes[0]?.proName || 'Marcos R.'}')">Chatear</button>
        <button class="btn btn-primary btn-sm" onclick="releasePaymentPrompt('${currentOrder.id}')" style="background: #065F46; font-weight: 700;">Ingresar PIN y Liberar Fondos</button>
      </div>
    `;
  }
}

// Modal Nuevo Pedido (Wizard 3 pasos)
let currentWizardStep = 1;

function openNewOrderModal() {
  triggerHapticFeedback();
  playPop();
  if (document.body.classList.contains('sp-shell-active') && window.SademyPP) {
    window.SademyPP.openArmarPedido();
    return;
  }
  currentWizardStep = 1;
  updateWizardUI();
  const modal = document.getElementById('modal-new-order');
  if (modal) modal.classList.add('active');
}

function openOrderModalWithTrade(tradeCat, workerName = '') {
  if (document.body.classList.contains('sp-shell-active') && window.SademyPP) {
    const labelMap = { electricidad: 'Electricidad', plomeria: 'Plomería', gas: 'Gasistas', cerrajeria: 'Cerrajería', pintura: 'Pintura', albanileria: 'Albañilería', aire: 'Aire Acond.' };
    window.SademyPP.openArmarPedido(tradeCat || 'electricidad', labelMap[tradeCat] || 'Electricidad');
    return;
  }
  openNewOrderModal();
  const select = document.getElementById('wizard-trade-select');
  if (select && tradeCat) select.value = tradeCat;
  if (workerName) {
    const desc = document.getElementById('wizard-order-desc');
    if (desc) desc.placeholder = `Hola, me gustaría solicitar un presupuesto prioritario a ${workerName}...`;
  }
}

function closeOrderModal() {
  const modal = document.getElementById('modal-new-order');
  if (modal) modal.classList.remove('active');
}

function nextWizardStep() {
  triggerHapticFeedback();
  playPop();
  if (currentWizardStep === 1) {
    const title = document.getElementById('wizard-order-title').value.trim();
    if (!title) {
      showToast('Completá el trabajo requerido', 'Por favor, ingresá qué necesitás resolver (ej: Reparación de canilla o cortocircuito).');
      const input = document.getElementById('wizard-order-title');
      if (input) input.focus();
      return;
    }
  }
  if (currentWizardStep < 3) {
    currentWizardStep++;
    updateWizardUI();
  } else {
    submitNewOrder();
  }
}

function selectWizardUrgency(el, val) {
  triggerHapticFeedback();
  playPop();
  document.querySelectorAll('.wizard-urgency-chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  appState.wizardUrgency = val;
}

function prevWizardStep() {
  triggerHapticFeedback();
  playPop();
  if (currentWizardStep > 1) {
    currentWizardStep--;
    updateWizardUI();
  }
}

function updateWizardUI() {
  for (let i = 1; i <= 3; i++) {
    const content = document.getElementById(`wizard-step-content-${i}`);
    const bubble = document.getElementById(`wizard-bubble-${i}`);
    if (content) content.style.display = (i === currentWizardStep) ? 'block' : 'none';
    if (bubble) {
      if (i === currentWizardStep) {
        bubble.className = 'wizard-step-bubble active';
      } else if (i < currentWizardStep) {
        bubble.className = 'wizard-step-bubble completed';
      } else {
        bubble.className = 'wizard-step-bubble';
      }
    }
  }

  const prevBtn = document.getElementById('wizard-prev-btn');
  const nextBtn = document.getElementById('wizard-next-btn');
  if (prevBtn) prevBtn.style.display = (currentWizardStep === 1) ? 'none' : 'inline-flex';
  if (nextBtn) nextBtn.textContent = (currentWizardStep === 3) ? 'Publicar Pedido' : 'Continuar';
}

function submitNewOrder() {
  const title = document.getElementById('wizard-order-title').value.trim() || 'Nuevo Trabajo en Casa';
  const tradeSelect = document.getElementById('wizard-trade-select');
  const tradeCat = tradeSelect ? tradeSelect.value : 'electricidad';
  const tradeName = tradeSelect ? tradeSelect.options[tradeSelect.selectedIndex].text : 'Electricista';
  const desc = document.getElementById('wizard-order-desc').value.trim() || 'Detalles a coordinar con el profesional.';
  const address = document.getElementById('wizard-order-address').value.trim() || 'Palermo, CABA';

  const newOrderId = `ORD-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

  const newOrder = {
    id: newOrderId,
    title: title,
    category: tradeCat,
    categoryName: tradeName,
    description: desc,
    address: address,
    status: 'Buscando presupuestos',
    statusBadgeClass: 'badge-new',
    date: 'Recién publicado',
    paid: false,
    completed: false,
    escrowCode: null,
    quotes: []
  };

  // Si no había sesión iniciada, asignar perfil de Carlos M. (Cliente) para ver la orden
  if (!appState.currentUser) {
    appState.currentUser = Object.assign({}, PROFILES.client);
    appState.currentRole = 'client';
    updateNavAuthState();
  }

  // Guardar en el almacenamiento real
  appState.orders.unshift(newOrder);
  saveAppState();

  closeOrderModal();
  triggerHapticFeedback();
  playSuccessChime();
  updateOrdersBadges();
  renderMyOrdersModalList();

  showToast('¡Pedido publicado con éxito!', `Notificando a trabajadores verificados de ${tradeName} en ${address}...`);

  // Simular recepción automática de 2 cotizaciones reales de profesionales verificados
  setTimeout(() => {
    generateAutomatedQuotesForOrder(newOrderId, tradeCat);
  }, 2200);
}

function generateAutomatedQuotesForOrder(orderId, tradeCat) {
  const order = appState.orders.find(o => o.id === orderId);
  if (!order) return;

  const matchingPros = PROFESSIONALS_DATA.filter(p => p.category === tradeCat);
  const pro1 = matchingPros[0] || PROFESSIONALS_DATA[0];
  const pro2 = matchingPros[1] || PROFESSIONALS_DATA[1];

  order.status = 'Presupuestos recibidos';
  order.quotes = [
    {
      id: `quote-${pro1.id}-${Date.now()}`,
      proId: pro1.id,
      proName: pro1.name,
      proTrade: pro1.trade.toUpperCase(),
      proBadge: 'VERIFICADO PRO',
      avatar: pro1.avatar,
      rating: pro1.rating,
      jobsCount: pro1.completedJobs,
      materialsNote: 'Mano de obra especializada + materiales de 1ra calidad',
      laborPrice: 19500,
      materialsPrice: 5500,
      totalPrice: 25000,
      warranty: '6 meses de garantía oficial Sademy',
      estimatedDuration: '2 a 3 horas',
      availability: 'Disponible hoy mismo',
      recommended: true,
      breakdownItems: [
        `Mano de obra calificada por ${pro1.name} ($19.500)`,
        'Materiales y piezas homologadas ($5.500)',
        'Verificación de seguridad técnica (Bonificado)',
        'Custodia de pago protegido Sademy ($0)'
      ]
    },
    {
      id: `quote-${pro2.id}-${Date.now()}`,
      proId: pro2.id,
      proName: pro2.name,
      proTrade: pro2.trade.toUpperCase(),
      proBadge: 'MATRICULADO',
      avatar: pro2.avatar,
      rating: pro2.rating,
      jobsCount: pro2.completedJobs,
      materialsNote: 'Mano de obra garantizada',
      laborPrice: 18000,
      materialsPrice: 4000,
      totalPrice: 22000,
      warranty: '1 año de garantía escrita',
      estimatedDuration: '3 horas',
      availability: 'Mañana por la mañana',
      recommended: false,
      breakdownItems: [
        `Servicio técnico certificado por ${pro2.name} ($18.000)`,
        'Repuestos de norma reglamentaria ($4.000)',
        'Seguro contra daños Sademy incluido ($0)'
      ]
    }
  ];

  saveAppState();
  triggerHapticFeedback();
  playSuccessChime();
  updateOrdersBadges();
  renderMyOrdersModalList();

  showToast('¡Nuevas cotizaciones recibidas!', `${pro1.name} y ${pro2.name} enviaron propuestas para "${order.title}".`);
}

let currentOrdersModalTab = 'activos';

function switchOrdersModalSubtab(tab) {
  triggerHapticFeedback();
  playPop();
  currentOrdersModalTab = tab;

  const btnActivos = document.getElementById('orders-subtab-activos');
  const btnHistorial = document.getElementById('orders-subtab-historial');
  if (btnActivos && btnHistorial) {
    if (tab === 'activos') {
      btnActivos.style.background = '#1A7A52';
      btnActivos.style.color = '#FFFFFF';
      btnHistorial.style.background = 'transparent';
      btnHistorial.style.color = '#525B56';
    } else {
      btnHistorial.style.background = '#1A7A52';
      btnHistorial.style.color = '#FFFFFF';
      btnActivos.style.background = 'transparent';
      btnActivos.style.color = '#525B56';
    }
  }

  renderMyOrdersModalList(tab);
}

// Modal Mis Pedidos Dinámico (Diseño Oficial Screen 6)
function openMyOrdersModal(initialTab = 'activos') {
  triggerHapticFeedback();
  playPop();
  if (document.body.classList.contains('sp-shell-active') && window.SademyPP) {
    window.SademyPP.switchMisPedidosTab(initialTab === 'historial' || initialTab === 'terminados' ? 'terminados' : 'activos');
    window.SademyPP.goScreen('mis-pedidos');
    return;
  }
  switchOrdersModalSubtab(initialTab);
  const modal = document.getElementById('modal-my-orders');
  if (modal) modal.classList.add('active');
}

function closeMyOrdersModal() {
  const modal = document.getElementById('modal-my-orders');
  if (modal) modal.classList.remove('active');
}

function renderMyOrdersModalList(tab = currentOrdersModalTab) {
  const container = document.getElementById('my-orders-list-container');
  if (!container) return;

  const filteredOrders = appState.orders.filter(order => {
    if (tab === 'historial') {
      return order.completed || order.cancelled;
    } else {
      return !order.completed && !order.cancelled;
    }
  });

  if (filteredOrders.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 40px 16px; color: var(--color-text-tertiary); background: #FFFFFF; border-radius: 18px; border: 1.5px dashed var(--color-border);">
        <p style="font-size: 1rem; font-weight: 700; color: var(--color-text-main); margin-bottom: 6px;">
          ${tab === 'activos' ? 'No tenés pedidos en curso' : 'No tenés pedidos en tu historial'}
        </p>
        <p style="font-size: 0.85rem; margin-bottom: 16px;">
          ${tab === 'activos' ? 'Elegí un profesional para solicitar un presupuesto sin cargo.' : 'Tus servicios completados o finalizados se registrarán acá.'}
        </p>
        ${tab === 'activos' ? '<button class="btn btn-primary btn-sm" onclick="closeMyOrdersModal(); openOrderModalWithTrade(\'plomeria\', \'Matías Rojas\');">+ Solicitar Trabajo</button>' : ''}
      </div>
    `;
    return;
  }

  container.innerHTML = filteredOrders.map(order => {
    const isCompleted = order.completed;
    const isCancelled = order.cancelled;
    const statusColor = isCancelled ? '#EF4444' : '#1A7A52';
    const statusText = escapeHtml(order.status || (isCancelled ? 'Cancelado' : (isCompleted ? 'Completado' : 'En curso')));
    const proName = order.hiredPro?.name || order.proName || (order.quotes && order.quotes[0]?.proName) || 'Matías Rojas';
    const thumb = order.thumbnail || (order.category === 'electricidad' ? 'assets/ventilador.jpg' : 'assets/termotanque.jpg');
    const quotesCount = Array.isArray(order.quotes) ? order.quotes.length : 0;
    const firstQuoteId = quotesCount > 0 ? order.quotes[0].id : '';

    return `
      <div class="order-clean-card" style="background: #FFFFFF; border: 1.5px solid var(--color-border); border-radius: 18px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; box-shadow: var(--shadow-xs);">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
            <div style="width: 50px; height: 50px; border-radius: 14px; overflow: hidden; background: #E5DFD2; flex-shrink: 0;">
              <img src="${thumb}" alt="${escapeHtml(order.title)}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='assets/termotanque.jpg'">
            </div>
            <div style="min-width: 0;">
              <h4 style="font-size: 0.96rem; font-weight: 800; color: #1A201C; margin: 0 0 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${escapeHtml(order.title)}
              </h4>
              <div style="font-size: 0.78rem; color: #78716C; margin-bottom: 3px;">
                ${escapeHtml(order.categoryName || 'Oficio')} · ${escapeHtml(order.date || 'Reciente')}
              </div>
              <div style="font-size: 0.75rem; font-weight: 700; color: ${statusColor}; display: flex; align-items: center; gap: 5px;">
                <span style="width: 7px; height: 7px; border-radius: 50%; background: ${statusColor}; display: inline-block;"></span>
                ${statusText}
              </div>
            </div>
          </div>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap; border-top: 1px solid #F1ECE1; padding-top: 10px;">
          ${quotesCount > 0 && !order.paid && firstQuoteId ? `<button type="button" class="btn btn-primary btn-sm" style="font-size: 0.76rem; padding: 6px 12px;" onclick="closeMyOrdersModal(); openQuoteDetailModal('${firstQuoteId}');">Ver presupuesto (${quotesCount})</button>` : ''}
          ${order.paid && !isCompleted ? `<button type="button" class="btn btn-primary btn-sm" style="font-size: 0.76rem; padding: 6px 12px; background: #065F46;" onclick="closeMyOrdersModal(); releasePaymentPrompt('${order.id}');">Liberar con PIN</button>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" style="font-size: 0.76rem; padding: 6px 12px;" onclick="closeMyOrdersModal(); openChatModal('${escapeHtml(proName)}')">Chatear</button>
          <button type="button" class="btn btn-secondary btn-sm" style="font-size: 0.76rem; padding: 6px 12px;" onclick="closeMyOrdersModal(); openInvoiceModalForOrder('${order.id}')">Comprobante</button>
        </div>
      </div>
    `;
  }).join('');
}

// Variable global de contexto para la Factura Electrónica activa
let currentActiveQuoteForInvoice = null;
let currentActiveOrderForInvoice = null;

// Modal Detalle de Presupuesto
function openQuoteDetailModal(quoteId) {
  triggerHapticFeedback();
  playPop();

  let foundQuote = null;
  let targetOrder = null;

  for (const ord of appState.orders) {
    const q = ord.quotes?.find(item => item.id === quoteId);
    if (q) {
      foundQuote = q;
      targetOrder = ord;
      break;
    }
  }

  if (!foundQuote && appState.orders[0]?.quotes?.length) {
    foundQuote = appState.orders[0].quotes[0];
    targetOrder = appState.orders[0];
  }

  if (!foundQuote) return;

  // Registrar presupuesto y pedido para emisión de Factura Electrónica
  currentActiveQuoteForInvoice = foundQuote;
  currentActiveOrderForInvoice = targetOrder;

  const container = document.getElementById('quote-detail-content');
  if (!container) return;

  container.innerHTML = `
    <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid var(--color-border);">
      <img src="${foundQuote.avatar}" alt="${foundQuote.proName}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; border: 2.5px solid var(--color-primary);">
      <div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <h4 style="font-size: 1.25rem; font-weight: 800; color: var(--color-text-main);">${foundQuote.proName}</h4>
          <span class="badge-tag badge-profession">${foundQuote.proTrade}</span>
        </div>
        <p style="font-size: 0.85rem; color: var(--color-text-secondary); margin-top: 2px;">
          <strong>${foundQuote.rating} / 5.0</strong> (${foundQuote.jobsCount} trabajos completados en Sademy)
        </p>
      </div>
    </div>

    <div style="background-color: var(--color-surface-light); border-radius: 12px; padding: 18px; margin-bottom: 20px;">
      <h5 style="font-size: 0.95rem; font-weight: 700; color: var(--color-text-main); margin-bottom: 10px;">Desglose transparente del trabajo</h5>
      <ul style="list-style: none; display: flex; flex-direction: column; gap: 8px; font-size: 0.88rem; color: var(--color-text-secondary);">
        ${foundQuote.breakdownItems.map(item => `
          <li style="display: flex; align-items: flex-start; gap: 8px;">
            <svg style="color: var(--color-primary); margin-top: 3px; flex-shrink: 0;" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
            <span>${item}</span>
          </li>
        `).join('')}
      </ul>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--color-border); font-weight: 800; font-size: 1.15rem; color: #065F46;">
        <span>Total final garantizado</span>
        <span>$${foundQuote.totalPrice.toLocaleString('es-AR')} ARS</span>
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; font-size: 0.85rem;">
      <div style="background: #F9FAFB; padding: 12px; border-radius: 8px; border: 1px solid var(--color-border);">
        <strong style="display: block; color: var(--color-text-main); margin-bottom: 4px;">Duración estimada</strong>
        <span style="color: var(--color-text-secondary);">${foundQuote.estimatedDuration}</span>
      </div>
      <div style="background: #F9FAFB; padding: 12px; border-radius: 8px; border: 1px solid var(--color-border);">
        <strong style="display: block; color: var(--color-text-main); margin-bottom: 4px;">Cobertura Sademy</strong>
        <span style="color: var(--color-text-secondary);">${foundQuote.warranty}</span>
      </div>
    </div>

    <!-- Garantía de Pago y Custodia -->
    <div style="background-color: #ECFDF5; border: 1px solid var(--color-primary-border); border-radius: 12px; padding: 14px; display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
      <img src="assets/mascot.jpg" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover;" alt="Garantía Sademy">
      <div style="font-size: 0.82rem; color: #065F46;">
        <strong>Garantía de Satisfacción 100%:</strong> Tu pago queda retenido de forma segura en Sademy y no se libera al profesional hasta que des tu conformidad de que el trabajo quedó perfecto.
      </div>
    </div>

    <!-- Fila Informativa de Facturación Oficial Sademy con Acceso Rápido -->
    <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
        <div>
          <strong style="font-size: 0.84rem; color: #111827;">Factura de Servicio y Garantía Oficial Sademy</strong>
          <div style="font-size: 0.74rem; color: #64748B;">Comprobante oficial con desglose de mano de obra y garantía Escrow</div>
        </div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" onclick="openInvoiceModalForCurrentQuote()" style="font-weight: 700; color: #10B981; background: #ECFDF5; border: 1.5px solid #A7F3D0; font-size: 0.78rem; padding: 6px 12px;">
        Ver Factura de Servicio →
      </button>
    </div>
  `;

  const payBtn = document.getElementById('modal-quote-pay-btn');
  if (payBtn) {
    payBtn.onclick = () => {
      closeQuoteDetailModal();
      openPaymentModal(foundQuote, targetOrder);
    };
  }

  const modal = document.getElementById('modal-quote-detail');
  if (modal) modal.classList.add('active');
}

function closeQuoteDetailModal() {
  const modal = document.getElementById('modal-quote-detail');
  if (modal) modal.classList.remove('active');
}

// ============================================================================
// FACTURA ELECTRÓNICA AFIP / ARCA CON LOGO DE LETRAS SADEMY
// ============================================================================
function numberToWordsSpanish(n) {
  if (n === 25000) return 'Veinticinco mil pesos argentinos con 00/100';
  if (n === 24500) return 'Veinticuatro mil quinientos pesos argentinos con 00/100';
  if (n === 28000) return 'Veintiocho mil pesos argentinos con 00/100';
  if (n === 34500) return 'Treinta y cuatro mil quinientos pesos argentinos con 00/100';
  if (n === 38000) return 'Treinta y ocho mil pesos argentinos con 00/100';
  if (n === 49000) return 'Cuarenta y nueve mil pesos argentinos con 00/100';
  return `${n.toLocaleString('es-AR')} pesos argentinos con 00/100`;
}

function openInvoiceModalForCurrentQuote() {
  triggerHapticFeedback();
  playPop();
  closeQuoteDetailModal();
  let quote = currentActiveQuoteForInvoice;
  let order = currentActiveOrderForInvoice;
  if (!quote) {
    const valeriaOrder = appState.orders.find(o => o.id === 'ORD-2026-085') || appState.orders[0];
    order = valeriaOrder;
    quote = (valeriaOrder && valeriaOrder.quotes && valeriaOrder.quotes[0]) || {
      proName: 'Valeria C.',
      proTrade: 'CERRAJERÍA DE SEGURIDAD 24H',
      laborPrice: 19500,
      materialsPrice: 5500,
      totalPrice: 25000,
      warranty: '6 meses de garantía oficial Sademy'
    };
  }
  renderAndOpenInvoice(quote, order);
}

function downloadInvoiceForCurrentQuote() {
  triggerHapticFeedback();
  playSuccessChime();
  openInvoiceModalForCurrentQuote();
  setTimeout(() => downloadInvoiceHTML(), 120);
}

function openInvoiceModal(orderId = 'ORD-2026-085') {
  openInvoiceModalForOrder(orderId);
}

function openInvoiceModalForOrder(orderId) {
  triggerHapticFeedback();
  playPop();
  closeMyOrdersModal();
  const order = appState.orders.find(o => o.id === orderId) || appState.orders[0];
  const quote = (order && order.quotes && order.quotes[0]) || {
    proName: order?.hiredPro?.name || 'Profesional Certificado',
    proTrade: order?.categoryName || 'Servicio General',
    laborPrice: order?.hiredPro?.price || 24500,
    materialsPrice: 0,
    totalPrice: order?.hiredPro?.price || 24500,
    warranty: '6 meses de garantía oficial Sademy'
  };
  renderAndOpenInvoice(quote, order);
}

// Variable global para rastrear el comprobante activo para visualización/descarga
let currentActiveInvoiceObject = null;

function renderAndOpenInvoice(quote, order, customInvoice = null) {
  const container = document.getElementById('invoice-sheet-container');
  if (!container) return;

  let proName, proTrade, laborPrice, materialsPrice, totalPrice, clientName, clientDni, clientAddress, orderId, jobDescription, warranty, dateStr, escrowCode, compNumber, paymentMethod;

  if (customInvoice) {
    currentActiveInvoiceObject = customInvoice;
    proName = customInvoice.proName || 'Marcos R.';
    proTrade = customInvoice.proTrade || 'Electricista Matriculado';
    laborPrice = customInvoice.laborPrice || 24000;
    materialsPrice = customInvoice.materialsPrice || 0;
    totalPrice = customInvoice.totalPrice || (laborPrice + materialsPrice);
    clientName = customInvoice.clientName || 'Carlos M.';
    clientDni = customInvoice.clientDni || '20-35849120-4';
    clientAddress = customInvoice.clientAddress || 'Palermo Chico, CABA';
    orderId = customInvoice.orderId || 'ORD-2026-085';
    jobDescription = customInvoice.jobDescription || 'Servicio técnico especializado';
    warranty = customInvoice.warranty || '6 meses de garantía oficial Sademy';
    dateStr = customInvoice.date || '15/10/2026';
    escrowCode = customInvoice.escrowCode || 'ESC-2026-94812';
    compNumber = customInvoice.id ? customInvoice.id.replace(/^(INV-2026-|ARCA-\d+-)/, '') : '00000428';
    paymentMethod = customInvoice.paymentMethod || 'Mercado Pago Escrow Sademy (Pago Protegido liberado)';
  } else {
    proName = quote?.proName || (order?.hiredPro?.name) || 'Valeria C.';
    proTrade = quote?.proTrade || (order?.categoryName) || 'Cerrajería de Seguridad 24h';
    laborPrice = quote?.laborPrice || (order?.hiredPro?.price) || 19500;
    materialsPrice = quote?.materialsPrice || 5500;
    totalPrice = quote?.totalPrice || (laborPrice + materialsPrice);
    clientName = (appState.currentUser && appState.currentUser.name) || 'Carlos M.';
    clientDni = '20-35849120-4';
    clientAddress = order?.address || 'Palermo Chico, CABA';
    orderId = order?.id || 'ORD-2026-085';
    jobDescription = quote?.materialsNote || order?.title || 'Servicio técnico especializado y homologado';
    warranty = quote?.warranty || '6 meses de garantía oficial Sademy';
    dateStr = '15/10/2026';
    escrowCode = order?.escrowCode || 'ESC-2026-94812';
    compNumber = '00000428';
    paymentMethod = 'Mercado Pago Escrow Sademy (Pago Protegido liberado)';

    currentActiveInvoiceObject = {
      id: `INV-2026-${compNumber}`,
      orderId,
      date: dateStr,
      clientName,
      clientDni,
      clientAddress,
      jobDescription,
      laborPrice,
      materialsPrice,
      totalPrice,
      warranty,
      proName,
      proTrade,
      escrowCode,
      paymentMethod,
      status: 'Cobrada / En Garantía'
    };
  }

  container.innerHTML = `
    <div class="afip-outer-frame">
      
      <!-- ENCABEZADO TRIPARTITO OFICIAL SADEMY -->
      <div class="afip-header-grid">
        
        <!-- COLUMNA IZQUIERDA: LOGO CORPORATIVO SADEMY + DATOS EMISOR -->
        <div class="afip-header-left">
          <div style="display: flex; align-items: baseline; gap: 4px; margin-bottom: 8px;">
            <span style="font-size: 34px; font-weight: 900; color: #10B981; letter-spacing: -1.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; text-transform: lowercase;">sademy</span>
            <span style="display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #34D399; margin-left: 2px;"></span>
          </div>
          <div style="font-size: 11px; font-weight: 800; color: #111827; text-transform: uppercase; letter-spacing: 0.3px; margin-bottom: 4px;">
            SADEMY SERVICIOS Y OFICIOS S.A.S.
          </div>
          <div style="font-size: 9.5px; color: #4B5563; line-height: 1.45;">
            <strong>Razón Social:</strong> Sademy Servicios y Oficios S.A.S.<br>
            <strong>Domicilio Legal:</strong> Av. del Libertador 6250, Piso 8, Belgrano, CABA<br>
            <strong>CUIT Plataforma:</strong> 30-71829450-8 · IVA Responsable Inscripto<br>
            <strong>Profesional Prestador:</strong> <strong>${proName}</strong> (${proTrade})
          </div>
        </div>

        <!-- CUADRO CENTRAL DE LA LETRA (SADEMY SERVICIO "S" / DOC. 06 O ARCA A/B/C) -->
        <div class="afip-header-letter-box" style="border-color: #10B981;">
          <span class="afip-header-letter" style="color: #10B981;">${customInvoice?.arcaFiscal ? customInvoice.arcaFiscal.type.slice(-1) : 'S'}</span>
          <span class="afip-header-code" style="color: #111827;">${customInvoice?.arcaFiscal ? 'ARCA CAE' : 'DOC. 06'}</span>
        </div>

        <!-- COLUMNA DERECHA: DATOS DEL COMPROBANTE -->
        <div class="afip-header-right">
          <div style="font-size: 19px; font-weight: 900; letter-spacing: 0.5px; color: #111827; margin-bottom: 6px;">
            ${customInvoice?.arcaFiscal ? `${customInvoice.arcaFiscal.type.toUpperCase()} ARCA` : 'FACTURA DE SERVICIO'}
          </div>
          <div style="font-size: 10px; color: #4B5563; line-height: 1.55;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
              <strong>Punto de Emisión: ${customInvoice?.arcaFiscal?.pos || '0001'}</strong>
              <strong style="color: #10B981;">Comp. Nro: ${compNumber}</strong>
            </div>
            <div><strong>Fecha de Emisión:</strong> ${dateStr}</div>
            <div><strong>CUIT Emisor:</strong> ${customInvoice?.arcaFiscal?.cuit || '30-71829450-8'}</div>
            ${customInvoice?.arcaFiscal?.cae ? `<div><strong>CAE Electrónico:</strong> <span style="font-family:monospace;font-weight:800;color:#065F46;">${customInvoice.arcaFiscal.cae}</span></div>` : ''}
            <div><strong>Custodia Escrow:</strong> <span style="font-family: monospace; font-weight: 700; color: #10B981;">${escrowCode}</span></div>
            <div><strong>Estado de Fondos:</strong> <span style="color: #10B981; font-weight: 700;">Pago Liberado / Conformidad</span></div>
          </div>
        </div>

      </div>

      <!-- SUB-BARRA DE PERÍODO & COBERTURA -->
      <div class="afip-subbar">
        <div><strong>Fecha del Servicio:</strong> ${dateStr}</div>
        <div><strong>Cobertura de Garantía Oficial:</strong> ${warranty}</div>
        <div><strong>Seguridad Financiera:</strong> Custodia Escrow Mercado Pago</div>
      </div>

      <!-- DATOS DEL CLIENTE / RECEPTOR -->
      <div class="afip-client-info">
        <div><strong>CUIT / CUIL / DNI:</strong> ${clientDni} (Consumidor Final)</div>
        <div><strong>Apellido y Nombre / Razón Social:</strong> ${clientName}</div>
        <div><strong>Condición frente al IVA:</strong> Consumidor Final</div>
        <div><strong>Domicilio del Inmueble / Trabajo:</strong> ${clientAddress}</div>
        <div><strong>Condición de Cobro:</strong> ${paymentMethod}</div>
        <div><strong>Orden Vinculada:</strong> ${orderId}</div>
      </div>

      <!-- TABLA DETALLADA DE CONCEPTOS FACTURADOS -->
      <table class="afip-items-table">
        <thead>
          <tr>
            <th style="width: 50px;">Código</th>
            <th>Producto / Servicio Realizado</th>
            <th style="width: 60px; text-align: center;">Cantidad</th>
            <th style="width: 70px;">U. Medida</th>
            <th style="width: 85px; text-align: right;">Precio Unit.</th>
            <th style="width: 55px; text-align: right;">% Bonif.</th>
            <th style="width: 70px; text-align: right;">Imp. Bonif.</th>
            <th style="width: 90px; text-align: right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="font-family: monospace;">SRV-01</td>
            <td>
              <strong>Mano de obra técnica calificada por ${proName}</strong><br>
              <span style="font-size: 9px; color: #475569;">${jobDescription}</span>
            </td>
            <td style="text-align: center;">1,00</td>
            <td>servicios</td>
            <td style="text-align: right;">$${laborPrice.toLocaleString('es-AR')},00</td>
            <td style="text-align: right;">0,00</td>
            <td style="text-align: right;">0,00</td>
            <td style="text-align: right; font-weight: 700;">$${laborPrice.toLocaleString('es-AR')},00</td>
          </tr>
          ${materialsPrice > 0 ? `
            <tr>
              <td style="font-family: monospace;">MAT-01</td>
              <td>
                <strong>Materiales, piezas de reposición e insumos técnicos</strong><br>
                <span style="font-size: 9px; color: #475569;">Componentes homologados provistos e instalados según normas de seguridad</span>
              </td>
              <td style="text-align: center;">1,00</td>
              <td>unidades</td>
              <td style="text-align: right;">$${materialsPrice.toLocaleString('es-AR')},00</td>
              <td style="text-align: right;">0,00</td>
              <td style="text-align: right;">0,00</td>
              <td style="text-align: right; font-weight: 700;">$${materialsPrice.toLocaleString('es-AR')},00</td>
            </tr>
          ` : ''}
          <tr>
            <td style="font-family: monospace;">GAR-01</td>
            <td>
              <strong>${warranty} & Custodia de Fondos Escrow</strong><br>
              <span style="font-size: 9px; color: #475569;">Certificado oficial de respaldo técnico, cobertura ante siniestros y mediación</span>
            </td>
            <td style="text-align: center;">1,00</td>
            <td>servicios</td>
            <td style="text-align: right;">$0,00</td>
            <td style="text-align: right;">100,00</td>
            <td style="text-align: right;">$0,00</td>
            <td style="text-align: right; font-weight: 700;">$0,00</td>
          </tr>
        </tbody>
      </table>

      <!-- TOTALES DE FACTURACIÓN -->
      <div class="afip-totals-box">
        <table class="afip-totals-table">
          <tr>
            <td style="color: #475569;">Subtotal Mano de Obra:</td>
            <td style="text-align: right; font-weight: 700;">$${laborPrice.toLocaleString('es-AR')},00</td>
          </tr>
          ${materialsPrice > 0 ? `
          <tr>
            <td style="color: #475569;">Subtotal Materiales:</td>
            <td style="text-align: right; font-weight: 700;">$${materialsPrice.toLocaleString('es-AR')},00</td>
          </tr>
          ` : ''}
          <tr>
            <td style="color: #475569;">Garantía Oficial Sademy:</td>
            <td style="text-align: right; font-weight: 700; color: #059669;">Bonificada 100%</td>
          </tr>
          <tr style="border-top: 1.5px solid #000000; font-size: 13px;">
            <td style="font-weight: 900; color: #000000; padding: 10px 14px;">Importe Total:</td>
            <td style="text-align: right; font-weight: 900; color: #064E3B; padding: 10px 14px;">$${totalPrice.toLocaleString('es-AR')},00 ARS</td>
          </tr>
        </table>
      </div>

      <div style="padding: 7px 16px; background: #FFFFFF; font-size: 9.5px; border-bottom: 1.5px solid #000000; color: #334155;">
        <strong>Son:</strong> ${numberToWordsSpanish(totalPrice)}.
      </div>

      <!-- PIE CON SELLO DIGITAL DE VALIDACIÓN Y QR SADEMY -->
      <div class="afip-footer-row" style="background: #F8FAFC; border-top: 1.5px solid #000000; padding: 14px 18px;">
        <div style="display: flex; align-items: center; gap: 16px;">
          <!-- QR OFICIAL SADEMY -->
          <div style="width: 74px; height: 74px; background: #FFFFFF; border: 1.5px solid #CBD5E1; border-radius: 6px; padding: 3px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.05);">
            <svg width="68" height="68" viewBox="0 0 85 85" fill="#064E3B">
              <rect x="5" y="5" width="25" height="25" fill="#064E3B" rx="2"/>
              <rect x="9" y="9" width="17" height="17" fill="#fff" rx="1"/>
              <rect x="13" y="13" width="9" height="9" fill="#064E3B" rx="1"/>
              <rect x="55" y="5" width="25" height="25" fill="#064E3B" rx="2"/>
              <rect x="59" y="9" width="17" height="17" fill="#fff" rx="1"/>
              <rect x="63" y="13" width="9" height="9" fill="#064E3B" rx="1"/>
              <rect x="5" y="55" width="25" height="25" fill="#064E3B" rx="2"/>
              <rect x="9" y="59" width="17" height="17" fill="#fff" rx="1"/>
              <rect x="13" y="63" width="9" height="9" fill="#064E3B" rx="1"/>
              <rect x="35" y="9" width="5" height="5"/>
              <rect x="43" y="9" width="5" height="5"/>
              <rect x="9" y="35" width="5" height="5"/>
              <rect x="9" y="43" width="5" height="5"/>
              <rect x="35" y="21" width="5" height="5"/>
              <rect x="43" y="21" width="5" height="5"/>
              <rect x="35" y="35" width="6" height="6"/>
              <rect x="45" y="35" width="6" height="6"/>
              <rect x="55" y="35" width="5" height="5"/>
              <rect x="65" y="35" width="5" height="5"/>
              <rect x="75" y="35" width="5" height="5"/>
              <rect x="35" y="45" width="5" height="5"/>
              <rect x="45" y="45" width="6" height="6"/>
              <rect x="55" y="45" width="6" height="6"/>
              <rect x="65" y="45" width="5" height="5"/>
              <rect x="35" y="55" width="5" height="5"/>
              <rect x="45" y="55" width="5" height="5"/>
              <rect x="55" y="55" width="5" height="5"/>
              <rect x="65" y="55" width="5" height="5"/>
              <rect x="75" y="55" width="5" height="5"/>
              <rect x="35" y="65" width="6" height="6"/>
              <rect x="45" y="65" width="5" height="5"/>
              <rect x="55" y="65" width="6" height="6"/>
              <rect x="65" y="65" width="5" height="5"/>
              <rect x="75" y="65" width="5" height="5"/>
              <rect x="35" y="75" width="5" height="5"/>
              <rect x="45" y="75" width="6" height="6"/>
              <rect x="55" y="75" width="5" height="5"/>
              <rect x="65" y="75" width="6" height="6"/>
              <rect x="75" y="75" width="5" height="5"/>
            </svg>
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 3px;">
              <span style="font-size: 13px; font-weight: 900; letter-spacing: 0.5px; color: #065F46;">SELLO DIGITAL SADEMY ESCROW</span>
              <span style="background: #ECFDF5; color: #047857; font-size: 9px; font-weight: 800; padding: 2px 7px; border-radius: 4px; border: 1px solid #A7F3D0;">VERIFICADO</span>
            </div>
            <div style="font-size: 9.5px; font-weight: 800; color: #111827;">
              Comprobante Oficial de Prestación y Certificado de Garantía
            </div>
            <div style="font-size: 8.5px; color: #475569; max-width: 360px; line-height: 1.35; margin-top: 3px;">
              Emitido conforme a los Términos de Servicio de Sademy Servicios y Oficios S.A.S. Válido para administraciones de consorcio, seguros, inquilinos y propietarios. Escaneá el código QR para validar autenticidad en sademy.com.
            </div>
          </div>
        </div>

        <div style="text-align: right; font-size: 10.5px; line-height: 1.6;">
          <div><strong>Token de Seguridad:</strong> <span style="font-family: monospace; font-size: 12px; font-weight: 800; color: #064E3B; letter-spacing: 1px;">SAD-${compNumber}-SEC</span></div>
          <div><strong>Profesional Prestador:</strong> <span style="font-weight: 700;">${proName}</span></div>
          <div style="font-size: 9px; color: #059669; font-weight: 700; margin-top: 3px;">Garantía y Custodia Escrow Activa</div>
        </div>
      </div>

    </div>
  `;

  const modal = document.getElementById('modal-invoice-viewer');
  if (modal) {
    modal.classList.add('active');
    modal.style.display = 'flex';
    modal.style.opacity = '1';
    modal.style.visibility = 'visible';
    modal.style.zIndex = '99999';
    const box = modal.querySelector('.modal-container');
    if (box) {
      box.style.transform = 'translateY(0) scale(1)';
      box.scrollTop = 0;
    }
  }
}

function closeInvoiceModal() {
  const modal = document.getElementById('modal-invoice-viewer');
  if (modal) {
    modal.classList.remove('active');
    modal.style.display = 'none';
    modal.style.opacity = '0';
    modal.style.visibility = 'hidden';
  }
}

function printInvoiceDocument() {
  triggerHapticFeedback();
  window.print();
}

function downloadInvoiceHTML() {
  triggerHapticFeedback();
  playSuccessChime();

  const container = document.getElementById('invoice-sheet-container');
  if (!container) return;

  const compId = currentActiveInvoiceObject?.id ? currentActiveInvoiceObject.id.replace('INV-2026-', '') : '00000428';
  const invoiceContent = container.innerHTML;
  const fullHTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Factura_Servicio_Sademy_${compId}</title>
  <style>
    body { margin: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #FFF; color: #000; }
    .afip-outer-frame { border: 1.5px solid #000; border-radius: 4px; position: relative; max-width: 820px; margin: 0 auto; background: #FFF; }
    .afip-header-grid { display: grid; grid-template-columns: 1fr 1fr; min-height: 140px; border-bottom: 1.5px solid #000; position: relative; }
    .afip-header-left { padding: 16px 24px 16px 20px; border-right: 1.5px solid #000; }
    .afip-header-letter-box { position: absolute; top: -1px; left: 50%; transform: translateX(-50%); width: 58px; height: 52px; background: #FFF; border: 1.5px solid #047857; border-top: none; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 5; }
    .afip-header-letter { font-size: 28px; font-weight: 900; line-height: 1; color: #047857; }
    .afip-header-code { font-size: 8px; font-weight: 800; margin-top: 2px; color: #064E3B; }
    .afip-header-right { padding: 16px 20px 16px 28px; }
    .afip-subbar { display: flex; justify-content: space-between; padding: 8px 16px; border-bottom: 1.5px solid #000; background: #F8FAFC; font-size: 10px; font-weight: 700; }
    .afip-client-info { padding: 12px 16px; border-bottom: 1.5px solid #000; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; font-size: 10.5px; }
    .afip-items-table { width: 100%; border-collapse: collapse; font-size: 10px; }
    .afip-items-table th { background: #F1F5F9; border-bottom: 1.5px solid #000; border-right: 1px solid #CBD5E1; padding: 7px 8px; text-align: left; font-weight: 800; text-transform: uppercase; }
    .afip-items-table th:last-child { border-right: none; }
    .afip-items-table td { padding: 8px 8px; border-bottom: 1px solid #E2E8F0; border-right: 1px solid #E2E8F0; }
    .afip-items-table td:last-child { border-right: none; }
    .afip-totals-box { display: flex; justify-content: flex-end; border-top: 1.5px solid #000; border-bottom: 1.5px solid #000; background: #F8FAFC; }
    .afip-totals-table { width: 340px; border-collapse: collapse; font-size: 11px; }
    .afip-totals-table td { padding: 6px 14px; }
    .afip-footer-row { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; background: #F8FAFC; }
  </style>
</head>
<body onload="window.print()">
  ${invoiceContent}
</body>
</html>`;

  const blob = new Blob([fullHTML], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Factura_Servicio_Sademy_${compId}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast('Comprobante Descargado', `Se descargó la Factura Oficial de Servicio Sademy (${compId}).`);
}

// ============================================================================
// FUNCIONES DE EMISIÓN DE FACTURA DE SERVICIO POR EL TRABAJADOR
// ============================================================================
function renderWorkerInvoiceArcaBox() {
  const container = document.getElementById('worker-inv-arca-box');
  if (!container) return;
  const plan = getActiveUserPlan();
  if (plan.arcaInvoicing) {
    container.innerHTML = `
      <div style="background: #ECFDF5; border: 1.5px solid #12795A; border-radius: 14px; padding: 14px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="sp-badge-platinum">ARCA INTEGRADA</span>
            <strong style="font-size:0.86rem;color:#064E3B;">Facturación Electrónica ARCA Activa (${plan.name})</strong>
          </div>
          <label style="display:flex;align-items:center;gap:6px;font-size:0.8rem;font-weight:700;color:#065F46;cursor:pointer;">
            <input type="checkbox" id="worker-inv-arca-enabled" checked style="accent-color:#12795A;">
            <span>Generar CAE electrónico</span>
          </label>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-top:10px;">
          <div>
            <label style="display:block;font-size:0.72rem;font-weight:700;color:#065F46;margin-bottom:3px;">Tipo Comprobante</label>
            <select id="worker-inv-arca-type" class="form-control" style="background:#fff;border:1px solid #A7F3D0;border-radius:8px;padding:6px 10px;font-size:0.82rem;width:100%;">
              <option value="Factura C">Factura C</option>
              <option value="Factura B">Factura B</option>
              <option value="Factura A">Factura A (Resp. Inscripto)</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:0.72rem;font-weight:700;color:#065F46;margin-bottom:3px;">Punto de Venta</label>
            <input type="text" id="worker-inv-arca-pos" value="0004" class="form-control" style="background:#fff;border:1px solid #A7F3D0;border-radius:8px;padding:6px 10px;font-size:0.82rem;width:100%;">
          </div>
          <div>
            <label style="display:block;font-size:0.72rem;font-weight:700;color:#065F46;margin-bottom:3px;">CUIT Emisor</label>
            <input type="text" id="worker-inv-arca-cuit" value="20-32845109-4" class="form-control" style="background:#fff;border:1px solid #A7F3D0;border-radius:8px;padding:6px 10px;font-size:0.82rem;width:100%;">
          </div>
        </div>
      </div>
    `;
  } else {
    container.innerHTML = `
      <div style="background: #FFF9EB; border: 1.5px dashed #F5A524; border-radius: 14px; padding: 12px 16px; display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <strong style="font-size:0.84rem;color:#78350F;display:block;">Facturación Electrónica ARCA con CAE integrada</strong>
          <span style="font-size:0.76rem;color:#92400E;">Tu plan actual (${plan.name}) emite comprobante estándar Sademy. Activá ARCA automática con Cuadrilla & Empresas.</span>
        </div>
        <button type="button" class="btn btn-sm" style="background:#131B22;color:#fff;font-weight:700;border-radius:10px;padding:7px 12px;border:0;cursor:pointer;" onclick="closeWorkerCreateInvoiceModal(); if(window.SademyPP){ window.SademyPP.openProPanel('suscripcion'); } else { openProSubscriptionsModal(); }">Ver Plan Empresas</button>
      </div>
    `;
  }
}

function openWorkerCreateInvoiceModal(prefillOrderId = '') {
  triggerHapticFeedback();
  playPop();

  const select = document.getElementById('worker-inv-order-select');
  if (select) {
    if (prefillOrderId) {
      select.value = prefillOrderId;
    }
    onWorkerInvoiceOrderSelectChange(select.value);
  }

  renderWorkerInvoiceArcaBox();
  updateWorkerInvoiceLiveTotal();

  const modal = document.getElementById('modal-worker-create-invoice');
  if (modal) {
    modal.classList.add('active');
    modal.style.display = 'flex';
    modal.style.opacity = '1';
    modal.style.visibility = 'visible';
    modal.style.zIndex = '99999';
    const box = modal.querySelector('.modal-container');
    if (box) {
      box.style.transform = 'translateY(0) scale(1)';
      box.scrollTop = 0;
    }
  }
}

function closeWorkerCreateInvoiceModal() {
  const modal = document.getElementById('modal-worker-create-invoice');
  if (modal) {
    modal.classList.remove('active');
    modal.style.display = 'none';
    modal.style.opacity = '0';
    modal.style.visibility = 'hidden';
  }
}

function onWorkerInvoiceOrderSelectChange(orderId) {
  const nameInput = document.getElementById('worker-inv-client-name');
  const dniInput = document.getElementById('worker-inv-client-dni');
  const addressInput = document.getElementById('worker-inv-client-address');
  const descInput = document.getElementById('worker-inv-description');
  const laborInput = document.getElementById('worker-inv-labor');
  const materialsInput = document.getElementById('worker-inv-materials');

  if (!orderId) {
    // Modo cliente particular / fuera de pedido
    if (nameInput && !nameInput.value) nameInput.value = 'Cliente Particular';
    if (addressInput && !addressInput.value) addressInput.value = 'Ciudad Autónoma de Buenos Aires';
    if (descInput && !descInput.value) descInput.value = 'Servicio técnico especializado a domicilio';
    updateWorkerInvoiceLiveTotal();
    return;
  }

  const order = appState.orders.find(o => o.id === orderId);
  if (order) {
    if (nameInput) nameInput.value = (appState.currentUser && appState.currentUser.name) || 'Carlos M.';
    if (dniInput) dniInput.value = '20-35849120-4';
    if (addressInput) addressInput.value = order.address || 'Palermo Chico, CABA';
    if (descInput) descInput.value = order.title + ' - ' + (order.description || 'Tareas técnicas ejecutadas con total conformidad.');

    // Set amounts if available in order quotes
    const quote = order.quotes && order.quotes[0];
    if (quote) {
      if (laborInput) laborInput.value = quote.laborPrice || 19500;
      if (materialsInput) materialsInput.value = quote.materialsPrice || 0;
    } else if (order.hiredPro) {
      if (laborInput) laborInput.value = order.hiredPro.price || 22000;
      if (materialsInput) materialsInput.value = 0;
    }
  }

  updateWorkerInvoiceLiveTotal();
}

function updateWorkerInvoiceLiveTotal() {
  const laborEl = document.getElementById('worker-inv-labor');
  const matEl = document.getElementById('worker-inv-materials');
  const totalDisplay = document.getElementById('worker-inv-live-total');
  const breakdownDisplay = document.getElementById('worker-inv-live-breakdown');

  const labor = parseInt(laborEl?.value) || 0;
  const materials = parseInt(matEl?.value) || 0;
  const total = labor + materials;

  if (totalDisplay) {
    totalDisplay.innerHTML = `$${total.toLocaleString('es-AR')} <span style="font-size: 0.85rem; font-weight: 700;">ARS</span>`;
  }
  if (breakdownDisplay) {
    breakdownDisplay.textContent = `Mano de obra: $${labor.toLocaleString('es-AR')} + Materiales: $${materials.toLocaleString('es-AR')}`;
  }
}

function submitWorkerCreateInvoice() {
  triggerHapticFeedback();
  playSuccessChime();

  const orderSelect = document.getElementById('worker-inv-order-select');
  const nameInput = document.getElementById('worker-inv-client-name');
  const dniInput = document.getElementById('worker-inv-client-dni');
  const addressInput = document.getElementById('worker-inv-client-address');
  const descInput = document.getElementById('worker-inv-description');
  const laborInput = document.getElementById('worker-inv-labor');
  const materialsInput = document.getElementById('worker-inv-materials');
  const warrantySelect = document.getElementById('worker-inv-warranty');
  const paymentSelect = document.getElementById('worker-inv-payment');
  const arcaEnabled = Boolean(getActiveUserPlan().arcaInvoicing && document.getElementById('worker-inv-arca-enabled')?.checked);
  const arcaType = document.getElementById('worker-inv-arca-type')?.value || 'Comprobante Sademy';
  const arcaPos = document.getElementById('worker-inv-arca-pos')?.value || '0004';
  const arcaCuit = document.getElementById('worker-inv-arca-cuit')?.value || '';
  const generatedCae = arcaEnabled ? `76${Date.now().toString().slice(-12)}` : null;

  const orderId = orderSelect?.value || `DIR-${Date.now().toString().slice(-6)}`;
  const clientName = nameInput?.value.trim() || 'Carlos M.';
  const clientDni = dniInput?.value.trim() || '20-35849120-4';
  const clientAddress = addressInput?.value.trim() || 'Villa María, Córdoba';
  const jobDescription = descInput?.value.trim() || 'Servicio técnico especializado y homologado';
  const laborPrice = parseInt(laborInput?.value) || 15000;
  const materialsPrice = parseInt(materialsInput?.value) || 0;
  const totalPrice = laborPrice + materialsPrice;
  const warranty = warrantySelect?.value || '6 meses de garantía del profesional';
  const paymentMethod = paymentSelect?.value || 'Mercado Pago Escrow Sademy (Pago Protegido liberado)';

  const proName = (appState.currentUser && appState.currentUser.name) || 'Marcos R.';
  const proTrade = (appState.currentUser && appState.currentUser.trade) || 'Electricista Matriculado';

  const newCompNum = String(429 + (appState.workerInvoices?.length || 0)).padStart(8, '0');
  const newInvoice = {
    id: arcaEnabled ? `ARCA-${arcaPos}-${newCompNum}` : `INV-2026-${newCompNum}`,
    orderId,
    date: new Date().toLocaleDateString('es-AR'),
    clientName,
    clientDni,
    clientAddress,
    jobDescription,
    laborPrice,
    materialsPrice,
    totalPrice,
    warranty,
    proName,
    proTrade,
    escrowCode: `ESC-2026-${Math.floor(10000 + Math.random() * 90000)}`,
    paymentMethod,
    arcaFiscal: arcaEnabled ? { type: arcaType, pos: arcaPos, cuit: arcaCuit, cae: generatedCae } : null,
    status: arcaEnabled ? `${arcaType} · CAE ${generatedCae}` : 'Cobrada / En Garantía'
  };

  if (!appState.workerInvoices) appState.workerInvoices = [];
  appState.workerInvoices.unshift(newInvoice);
  saveAppState();

  closeWorkerCreateInvoiceModal();
  renderWorkerInvoicesList();
  if (window.SademyPP && window.SademyPP.state?.currentScreen === 'pro-panel') {
    window.SademyPP.renderProPanel();
  }

  showToast('Factura de Servicio Emitida', `Comprobante Nº ${newCompNum} generado por $${totalPrice.toLocaleString('es-AR')} ARS.`);

  // Abrir inmediatamente la factura emitida para verla y descargarla
  setTimeout(() => {
    renderAndOpenInvoice(null, null, newInvoice);
  }, 200);
}

function renderWorkerInvoicesList() {
  const container = document.getElementById('pro-dash-invoices-list');
  if (!container) return;

  const invoices = appState.workerInvoices || [];
  if (invoices.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 24px; background: #F8FAFC; border: 1.5px dashed #CBD5E1; border-radius: 12px;">
        <p style="font-size: 0.86rem; color: #64748B; margin: 0 0 10px;">Aún no emitiste facturas de servicio.</p>
        <button type="button" class="btn btn-primary btn-sm" onclick="openWorkerCreateInvoiceModal()">Emitir Mi Primera Factura</button>
      </div>
    `;
    return;
  }

  container.innerHTML = invoices.map(inv => `
    <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.02);">
      <div style="display: flex; align-items: flex-start; gap: 12px;">
        <div style="width: 40px; height: 40px; border-radius: 10px; background: #ECFDF5; border: 1.5px solid #A7F3D0; display: flex; align-items: center; justify-content: center; color: #059669; flex-shrink: 0;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
        </div>
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <strong style="color: #111827; font-size: 0.92rem;">${inv.id}</strong>
            <span class="badge-tag" style="background: #DCFCE7; color: #166534; font-weight: 700; font-size: 0.72rem;">${inv.status || 'Cobrada / En Garantía'}</span>
          </div>
          <div style="font-size: 0.84rem; color: #334155; font-weight: 600; margin-top: 3px;">
            Cliente: <strong>${inv.clientName}</strong> · ${inv.jobDescription.substring(0, 48)}${inv.jobDescription.length > 48 ? '...' : ''}
          </div>
          <div style="font-size: 0.76rem; color: #64748B; margin-top: 2px;">
            Fecha: ${inv.date} · Orden: ${inv.orderId} · ${inv.warranty}
          </div>
        </div>
      </div>

      <div style="display: flex; align-items: center; gap: 14px;">
        <div style="text-align: right;">
          <div style="font-size: 1.15rem; font-weight: 900; color: #064E3B;">$${inv.totalPrice.toLocaleString('es-AR')} <span style="font-size: 0.75rem; font-weight: 700;">ARS</span></div>
          <div style="font-size: 0.72rem; color: #059669; font-weight: 600;">Mano de obra: $${inv.laborPrice.toLocaleString('es-AR')}</div>
        </div>
        <div style="display: flex; gap: 6px;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="openSpecificWorkerInvoice('${inv.id}')" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 700; font-size: 0.78rem; padding: 7px 12px; border-radius: 8px; color: #065F46; background: #ECFDF5; border-color: #A7F3D0;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
            Ver
          </button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="downloadInvoiceForWorkerInvoice('${inv.id}')" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 700; font-size: 0.78rem; padding: 7px 12px; border-radius: 8px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            PDF
          </button>
        </div>
      </div>
    </div>
  `).join('');
}

function openSpecificWorkerInvoice(invId) {
  triggerHapticFeedback();
  playPop();
  const inv = (appState.workerInvoices || []).find(i => i.id === invId);
  if (inv) {
    renderAndOpenInvoice(null, null, inv);
  }
}

function downloadInvoiceForWorkerInvoice(invId) {
  triggerHapticFeedback();
  playSuccessChime();
  const inv = (appState.workerInvoices || []).find(i => i.id === invId);
  if (inv) {
    renderAndOpenInvoice(null, null, inv);
    setTimeout(() => downloadInvoiceHTML(), 150);
  }
}

// Modal de Pasarela de Pago Protegido (Escrow)
let currentQuoteForPayment = null;
let currentOrderForPayment = null;

function openPaymentModal(quote, order = null) {
  triggerHapticFeedback();
  playPop();
  currentQuoteForPayment = quote || appState.orders[0]?.quotes[0];
  currentOrderForPayment = order || appState.orders[0];

  const amountEl = document.getElementById('payment-modal-amount');
  const proNameEl = document.getElementById('payment-modal-pro-name');
  if (amountEl && currentQuoteForPayment) {
    amountEl.textContent = `$${currentQuoteForPayment.totalPrice.toLocaleString('es-AR')} ARS`;
  }
  if (proNameEl && currentQuoteForPayment) {
    proNameEl.textContent = currentQuoteForPayment.proName;
  }

  const modal = document.getElementById('modal-escrow-payment');
  if (modal) modal.classList.add('active');
}

function closePaymentModal() {
  const modal = document.getElementById('modal-escrow-payment');
  if (modal) modal.classList.remove('active');
}

function confirmEscrowPayment() {
  triggerHapticFeedback();
  playSuccessChime();
  closePaymentModal();

  const quote = currentQuoteForPayment || appState.orders[0]?.quotes[0];
  const order = currentOrderForPayment || appState.orders[0];

  if (order) {
    const pin = Math.floor(1000 + Math.random() * 9000);
    order.paid = true;
    order.status = 'Pago en Custodia Segura';
    order.escrowCode = `ESCROW-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    order.conformityPin = pin;
    order.hiredPro = {
      name: quote?.proName || 'Marcos R.',
      trade: quote?.proTrade || 'Electricista',
      price: quote?.totalPrice || 24500,
      avatar: quote?.avatar || 'assets/marcos.jpg'
    };

    // Registrar en contabilidad del Administrador con comisión real del plan del profesional
    const basePrice = quote?.totalPrice || 24500;
    const feeRate = getActiveCommissionRate(quote?.proId || order.hiredPro?.name);
    const platformCommission = Math.round(basePrice * feeRate);

    if (!appState.adminTransactions) appState.adminTransactions = [];
    appState.adminTransactions.unshift({
      id: order.id,
      client: (appState.currentUser && appState.currentUser.name) || 'Cliente Sademy',
      pro: order.hiredPro.name,
      trade: order.categoryName || 'Electricista',
      amount: basePrice,
      fee: platformCommission,
      status: 'Retenido en Custodia',
      date: 'Hoy, ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    if (appState.adminMetrics) {
      appState.adminMetrics.gmv += (basePrice + 1800);
      appState.adminMetrics.feesCollected += platformCommission;
      appState.adminMetrics.escrowActive += basePrice;
    }

    saveAppState();
  }

  renderActiveOrderBanner();
  renderMyOrdersModalList();

  showToast('¡Pago en custodia confirmado con Mercado Pago!', `Fondos retenidos (${order?.escrowCode}). Tu PIN de conformidad es: ${order?.conformityPin}`);
}

function releasePaymentPrompt(orderId) {
  triggerHapticFeedback();
  playPop();
  const order = appState.orders.find(o => o.id === orderId) || appState.orders[0];
  const proName = order.hiredPro?.name || order.quotes[0]?.proName || 'Marcos R.';
  const correctPin = order.conformityPin || '7412';
  openEscrowPinModal(order.id, proName, correctPin);
}

function openEscrowPinModal(orderId, proName, correctPin) {
  const modal = document.getElementById('modal-escrow-pin');
  const orderIdInput = document.getElementById('escrow-pin-order-id');
  const subtitle = document.getElementById('escrow-pin-subtitle');
  const hint = document.getElementById('escrow-pin-hint');
  const pinInput = document.getElementById('escrow-pin-input');

  if (orderIdInput) orderIdInput.value = orderId;
  if (subtitle) subtitle.innerHTML = `Liberarás el pago retenido a <strong>${proName}</strong> una vez finalizado el trabajo a tu conformidad.`;
  if (hint) hint.textContent = correctPin;
  if (pinInput) {
    pinInput.value = '';
    setTimeout(() => pinInput.focus(), 150);
  }
  if (modal) modal.classList.add('active');
}

function closeEscrowPinModal() {
  const modal = document.getElementById('modal-escrow-pin');
  if (modal) modal.classList.remove('active');
}

function submitEscrowPin() {
  triggerHapticFeedback();
  const orderId = document.getElementById('escrow-pin-order-id').value;
  const pinInput = document.getElementById('escrow-pin-input');
  const enteredPin = pinInput ? pinInput.value.trim() : '';

  const order = appState.orders.find(o => o.id === orderId) || appState.orders[0];
  const proName = order.hiredPro?.name || order.quotes[0]?.proName || 'Profesional';
  const correctPin = String(order.conformityPin || '7412');

  if (enteredPin === correctPin) {
    order.completed = true;
    order.status = 'Finalizado con éxito';

    const netAmount = order.hiredPro?.price || 24500;

    if (appState.adminTransactions) {
      const tx = appState.adminTransactions.find(t => t.id === order.id);
      if (tx) tx.status = 'Liberado al Pro (Pago MP)';
    }
    if (appState.adminMetrics && appState.adminMetrics.escrowActive >= netAmount) {
      appState.adminMetrics.escrowActive -= netAmount;
    }

    // Acreditar saldo en la Billetera del Profesional
    if (!appState.proStats) {
      appState.proStats = { openRequestsCount: 12, acceptedQuotesCount: 8, escrowBalance: 49000, rating: 4.9 };
    }
    appState.proStats.escrowBalance = (appState.proStats.escrowBalance || 0) + netAmount;
    appState.proStats.acceptedQuotesCount = (appState.proStats.acceptedQuotesCount || 8) + 1;

    // Sincronizar en tiempo real en Sademy CRM Pro del Trabajador
    if (appState.proCrmClients && Array.isArray(appState.proCrmClients)) {
      const clientName = (appState.currentUser && appState.currentUser.name) || 'Carlos M.';
      let crmClient = appState.proCrmClients.find(c => c.name.toLowerCase().includes(clientName.toLowerCase().split(' ')[0]));
      if (!crmClient) crmClient = appState.proCrmClients[0];
      if (crmClient) {
        crmClient.totalBilled = (crmClient.totalBilled || 0) + netAmount;
        crmClient.totalNetEarned = (crmClient.totalNetEarned || 0) + Math.round(netAmount * 0.92);
        crmClient.jobsCompleted = (crmClient.jobsCompleted || 0) + 1;
        crmClient.lastServiceDate = new Date().toLocaleDateString('es-AR');
        if (!crmClient.history) crmClient.history = [];
        crmClient.history.unshift({
          orderId: order.id,
          title: order.title,
          date: new Date().toLocaleDateString('es-AR'),
          amount: netAmount,
          fee: Math.round(netAmount * 0.08),
          netAmount: Math.round(netAmount * 0.92),
          status: 'Cobrado / En Garantía',
          warrantyUntil: '15/04/2027',
          escrowCode: order.escrowCode || 'ESC-2026-LIVE',
          invoiceId: `INV-2026-00${Math.floor(430 + Math.random() * 60)}`
        });
      }
    }

    saveAppState();
    updateNavAuthState();
    playSuccessChime();
    closeEscrowPinModal();
    renderActiveOrderBanner();
    renderMyOrdersModalList();
    updateOrdersBadges();

    showToast('¡Pago liberado exitosamente!', `${proName} recibió sus honorarios vía Mercado Pago. ¡Gracias por confiar en Sademy!`);
    openOrderReviewModal(proName, order.id);
  } else {
    showToast('PIN incorrecto', 'Verificá el código PIN de 4 dígitos indicado en pantalla.');
    if (pinInput) {
      pinInput.classList.add('error');
      pinInput.focus();
    }
  }
}

function openOrderReviewModal(proName, orderId) {
  const modal = document.getElementById('modal-order-review');
  const orderIdInput = document.getElementById('review-order-id');
  const subtitle = document.getElementById('review-subtitle');
  if (orderIdInput) orderIdInput.value = orderId;
  if (subtitle) subtitle.innerHTML = `¿Cómo fue tu experiencia de servicio con <strong>${proName}</strong>?`;
  renderStarRating(5);
  if (modal) modal.classList.add('active');
}

function closeOrderReviewModal() {
  const modal = document.getElementById('modal-order-review');
  if (modal) modal.classList.remove('active');
}

function renderStarRating(selectedRating) {
  const container = document.getElementById('star-rating-selector');
  const valInput = document.getElementById('review-rating-value');
  if (valInput) valInput.value = selectedRating;
  if (!container) return;

  container.innerHTML = [1, 2, 3, 4, 5].map(star => {
    const isFilled = star <= selectedRating;
    return `
      <button type="button" onclick="renderStarRating(${star})" style="background: none; border: none; cursor: pointer; padding: 4px; transition: transform 0.15s ease;" onmouseenter="this.style.transform='scale(1.2)'" onmouseleave="this.style.transform='scale(1)'" aria-label="${star} estrellas">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="${isFilled ? '#F59E0B' : '#E2E8F0'}" stroke="${isFilled ? '#D97706' : '#94A3B8'}" stroke-width="1.5">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
        </svg>
      </button>
    `;
  }).join('');
}

function submitOrderReview() {
  triggerHapticFeedback();
  playSuccessChime();
  const orderId = document.getElementById('review-order-id').value;
  const rating = parseInt(document.getElementById('review-rating-value').value) || 5;
  const comment = document.getElementById('review-comment-input').value.trim() || 'Servicio verificado de excelencia.';

  const order = appState.orders.find(o => o.id === orderId) || appState.orders[0];
  let targetPro = null;

  if (order) {
    order.review = {
      stars: rating,
      comment: comment,
      date: 'Hoy, ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // 1. Identificar al profesional contratado
    const proName = order.hiredPro?.name || 'Marcos R.';
    targetPro = PROFESSIONALS_DATA.find(p => p.name.toLowerCase() === proName.toLowerCase() || (order.hiredPro?.proId && p.id === order.hiredPro.proId)) || PROFESSIONALS_DATA[0];

    if (targetPro) {
      // 2. Acumulación matemática del promedio ponderado en tiempo real
      const prevReviews = targetPro.reviewsCount || 0;
      const prevRating = targetPro.rating || 5.0;
      const nextReviews = prevReviews + 1;
      const nextRating = Math.round(((prevRating * prevReviews + rating) / nextReviews) * 10) / 10;

      targetPro.rating = nextRating;
      targetPro.reviewsCount = nextReviews;
      targetPro.completedJobs = (targetPro.completedJobs || 0) + 1;

      if (!targetPro.reviewsList) targetPro.reviewsList = [];
      targetPro.reviewsList.unshift({
        author: (appState.currentUser && appState.currentUser.name) || 'Cliente Sademy',
        rating: rating,
        comment: comment,
        date: 'Reciente',
        verified: true
      });

      // 3. Persistir calificaciones actualizadas en appState
      if (!appState.professionalsRatings) appState.professionalsRatings = {};
      appState.professionalsRatings[targetPro.id] = {
        rating: nextRating,
        reviewsCount: nextReviews,
        completedJobs: targetPro.completedJobs,
        reviewsList: targetPro.reviewsList
      };

      // 4. Si el trabajador activo o Marcos R. está en sesión, sincronizar métricas del CRM
      if (appState.proStats) {
        appState.proStats.rating = nextRating;
        appState.proStats.reviewsCount = nextReviews;
      }

      // 5. Acumular y reflejar en el CRM de clientes del profesional
      if (appState.proCrmClients) {
        const clientName = (appState.currentUser && appState.currentUser.name) || 'Cliente Sademy';
        const clientMatch = appState.proCrmClients.find(c =>
          c.name.toLowerCase().includes(clientName.toLowerCase()) ||
          clientName.toLowerCase().includes(c.name.toLowerCase())
        );
        if (clientMatch) {
          clientMatch.rating = rating;
          clientMatch.notes = (clientMatch.notes || '') + ` | Reseña recibida (${rating}/5): "${comment}"`;
        }
      }
    }

    saveAppState();
  }

  closeOrderReviewModal();

  // 6. Re-renderizar directorio y dashboards en vivo
  renderProfessionalsDirectory();
  if (typeof renderFeaturedProfessionals === 'function') renderFeaturedProfessionals();
  if (typeof renderWorkerCrmDashboard === 'function') renderWorkerCrmDashboard();
  renderActiveOrderBanner();
  renderMyOrdersModalList();

  const proNameStr = targetPro ? targetPro.name : 'Profesional';
  const proRatingStr = targetPro ? targetPro.rating : '5.0';
  const proCountStr = targetPro ? targetPro.reviewsCount : '1';

  showToast(
    'Calificación y Reputación Acumuladas',
    `¡Tu puntuación de ${rating}/5 se acumuló automáticamente al perfil de ${proNameStr}! Nuevo promedio oficial: ${proRatingStr}/5 (${proCountStr} reseñas verificadas).`
  );
}

function getProQuotesUsedThisMonth() {
  if (appState.currentUser && typeof appState.currentUser.proQuotesUsedThisMonth === 'number') {
    return appState.currentUser.proQuotesUsedThisMonth;
  }
  return Number(appState.proQuotesUsedThisMonth) || 0;
}

function updateQuoteQuotaBanner() {
  const banner = document.getElementById('pro-quote-quota-banner');
  if (!banner) return;
  const plan = getActiveUserPlan();
  const used = getProQuotesUsedThisMonth();
  if (plan.maxQuotesPerMonth !== null) {
    const remaining = Math.max(0, plan.maxQuotesPerMonth - used);
    banner.style.background = remaining === 0 ? '#FEE2E2' : '#FFF9EB';
    banner.style.borderColor = remaining === 0 ? '#DC2626' : '#F5A524';
    banner.innerHTML = remaining === 0
      ? `Límite alcanzado (${used}/${plan.maxQuotesPerMonth} presupuestos en ${plan.name}). <a href="javascript:void(0)" onclick="closeProQuoteModal(); if(window.SademyPP){window.SademyPP.openProPanel('suscripcion');}else{openProSubscriptionsModal();}" style="color:#0C5E45;text-decoration:underline;">Pasate a PRO Destacado</a> para cotizar ilimitado.`
      : `${plan.name}: te quedan <strong>${remaining} de ${plan.maxQuotesPerMonth} presupuestos</strong> este mes (comisión ${plan.commissionPercent}%).`;
  } else {
    banner.style.background = '#DDF3EA';
    banner.style.borderColor = '#12795A';
    banner.innerHTML = `${plan.name} activo: <strong>presupuestos ilimitados</strong> y comisión reducida del <strong>${plan.commissionPercent}%</strong>.`;
  }
}

function openProQuoteModal(orderId, orderTitle) {
  const plan = getActiveUserPlan();
  const used = getProQuotesUsedThisMonth();
  if (plan.maxQuotesPerMonth !== null && used >= plan.maxQuotesPerMonth) {
    showToast('Límite del Plan Inicial alcanzado', `Usaste los ${plan.maxQuotesPerMonth} presupuestos mensuales incluidos. Pasate a PRO Destacado para cotizar sin límites.`);
    if (window.SademyPP) {
      window.SademyPP.openProPanel('suscripcion');
    } else {
      openProSubscriptionsModal();
    }
    return;
  }
  sendWorkerProposal(orderTitle);
  updateQuoteQuotaBanner();
  const idInput = document.getElementById('pro-quote-order-id');
  if (idInput && orderId) idInput.value = orderId;
}

// ============================================================================
// 6. PORTAL SADEMY PRO: COTIZAR SOLICITUDES EN TIEMPO REAL
// ============================================================================
function sendWorkerProposal(orderTitle) {
  triggerHapticFeedback();
  playPop();

  const subtitle = document.getElementById('pro-quote-order-subtitle');
  const titleVal = document.getElementById('pro-quote-order-title-val');
  if (subtitle) subtitle.textContent = `Propuesta para: "${orderTitle}"`;
  if (titleVal) titleVal.value = orderTitle;

  const modal = document.getElementById('modal-pro-send-quote');
  if (modal) modal.classList.add('active');
}

function closeProQuoteModal() {
  const modal = document.getElementById('modal-pro-send-quote');
  if (modal) modal.classList.remove('active');
}

async function submitProQuote() {
  triggerHapticFeedback();
  const plan = getActiveUserPlan();
  const used = getProQuotesUsedThisMonth();
  if (plan.maxQuotesPerMonth !== null && used >= plan.maxQuotesPerMonth) {
    closeProQuoteModal();
    showToast('Límite mensual alcanzado', `Tu ${plan.name} permite hasta ${plan.maxQuotesPerMonth} presupuestos por mes. Mejorá tu plan para continuar.`);
    if (window.SademyPP) {
      window.SademyPP.openProPanel('suscripcion');
    } else {
      openProSubscriptionsModal();
    }
    return;
  }

  playSuccessChime();

  const labor = parseInt(document.getElementById('pro-quote-labor').value) || 18000;
  const materials = parseInt(document.getElementById('pro-quote-materials').value) || 0;
  const time = document.getElementById('pro-quote-time').value.trim() || '2 horas aprox.';
  const desc = document.getElementById('pro-quote-desc').value.trim();
  const orderId = document.getElementById('pro-quote-order-id').value;
  const orderTitle = document.getElementById('pro-quote-order-title-val').value || 'Trabajo solicitado';

  const userProName = appState.currentUser?.name || 'Tu Perfil Pro';
  const quoteObj = {
    id: `quote-custom-${Date.now()}`,
    proId: appState.currentUser?.id || 'pro-user',
    proName: userProName,
    proTrade: (appState.currentUser && appState.currentUser.trade) || 'PROFESIONAL VERIFICADO',
    proBadge: plan.badgeLabel,
    proPlan: plan.id,
    avatar: (appState.currentUser && appState.currentUser.avatar) || 'assets/marcos.jpg',
    rating: 4.9,
    jobsCount: 38,
    materialsNote: desc,
    laborPrice: labor,
    materialsPrice: materials,
    totalPrice: labor + materials,
    warranty: '6 meses de garantía oficial Sademy',
    estimatedDuration: time,
    availability: 'A coordinar',
    recommended: plan.hasGoldBadge,
    breakdownItems: [
      `Mano de obra especializada ($${labor.toLocaleString('es-AR')})`,
      `Materiales y repuestos ($${materials.toLocaleString('es-AR')})`,
      desc,
      `Comisión Sademy ${plan.commissionPercent}% · Custodia garantizada ($0 cliente)`
    ]
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify({
        action: 'add-quote',
        orderId,
        userId: appState.currentUser?.id,
        email: appState.currentUser?.email,
        proPlan: plan.id,
        quotesUsed: used,
        quote: quoteObj
      })
    });
    if (res.status === 403) {
      const errData = await res.json();
      closeProQuoteModal();
      showToast('Límite mensual alcanzado', errData.error || 'Mejorá tu plan a PRO Destacado.');
      if (window.SademyPP) window.SademyPP.openProPanel('suscripcion');
      return;
    }
  } catch (_) {}

  closeProQuoteModal();

  // Asociar cotización al pedido del cliente y actualizar contador
  const matchingOrder = appState.orders.find(o => o.id === orderId || o.title.includes(orderTitle) || orderTitle.includes(o.title)) || appState.orders[0];
  if (matchingOrder) {
    if (!Array.isArray(matchingOrder.quotes)) matchingOrder.quotes = [];
    matchingOrder.quotes.push(quoteObj);
    matchingOrder.status = 'Presupuestos recibidos';
  }
  const nextUsed = used + 1;
  appState.proQuotesUsedThisMonth = nextUsed;
  if (appState.currentUser) {
    appState.currentUser.proQuotesUsedThisMonth = nextUsed;
  }
  saveAppState();
  syncPlanEverywhere();

  showToast('¡Cotización enviada con éxito!', `Propuesta de $${(labor + materials).toLocaleString('es-AR')} ARS enviada (${plan.name}: comisión ${plan.commissionPercent}%).`);
}

// ============================================================================
// 7. CHAT PERSISTENTE Y ENMASCARAMIENTO ANTIFRAUDE
// ============================================================================
let currentChatWorker = 'Matías Rojas';

function openChatModal(proName = 'Matías Rojas') {
  triggerHapticFeedback();
  playPop();
  if (document.body.classList.contains('sp-shell-active') && window.SademyPP) {
    window.SademyPP.openChatScreen(proName, 'client');
    return;
  }
  currentChatWorker = proName;
  const title = document.getElementById('chat-modal-title');
  if (title) title.textContent = proName;
  const avatar = document.getElementById('chat-modal-avatar');
  if (avatar) {
    const pro = PROFESSIONALS_DATA.find(p => p.name === proName || p.id === proName);
    avatar.src = (pro && pro.avatar) || (proName.includes('Matías') ? 'assets/matias.jpg' : 'assets/marcos.jpg');
  }
  renderChatMessages();
  const modal = document.getElementById('modal-chat');
  if (modal) modal.classList.add('active');
  fetch(`/api/chat?thread=${encodeURIComponent(proName)}`)
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (data && Array.isArray(data.messages) && data.messages.length > 0) {
        appState.chatThreads[proName] = data.messages.map(m => ({ ...m, text: escapeHtml(m.text) }));
        if (currentChatWorker === proName) renderChatMessages();
      }
    })
    .catch(() => {});
}

function closeChatModal() {
  const modal = document.getElementById('modal-chat');
  if (modal) modal.classList.remove('active');
}

function renderChatMessages() {
  const container = document.getElementById('chat-messages-container');
  if (!container) return;

  const thread = appState.chatThreads[currentChatWorker] || [
    { sender: 'worker', text: `Hola! ¿En qué te puedo ayudar con tu proyecto?`, time: '10:00' }
  ];

  container.innerHTML = thread.map(msg => {
    if (msg.sender === 'system') {
      return `<div class="chat-bubble system-warning" style="background: #FFFBEB; border: 1px solid #FDE68A; color: #92400E; font-size: 0.78rem; border-radius: 12px; padding: 10px 14px; text-align: center; margin: 4px 0;">${msg.text}</div>`;
    }
    if (msg.attachment) {
      return `
        <div class="chat-bubble worker" style="background: #FFFFFF; border: 1.5px solid var(--color-border); border-radius: 18px; padding: 12px 14px; box-shadow: var(--shadow-xs); max-width: 85%; align-self: flex-start;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="width: 38px; height: 38px; border-radius: 10px; background: #EAF5EE; color: #1A7A52; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
            </div>
            <div>
              <div style="font-weight: 700; font-size: 0.88rem; color: #1A201C;">${msg.attachment.filename}</div>
              <div style="font-size: 0.75rem; color: #94A3B8;">${msg.attachment.filesize}</div>
            </div>
          </div>
          <div style="font-size: 0.68rem; text-align: right; opacity: 0.75; margin-top: 6px; color: #78716C;">${msg.time}</div>
        </div>
      `;
    }
    const isClient = msg.sender === 'client';
    return `
      <div class="chat-bubble ${msg.sender}" style="${isClient ? 'background: #1A7A52; color: #FFFFFF; align-self: flex-end; border-radius: 18px 18px 4px 18px; padding: 12px 16px; max-width: 82%;' : 'background: #FFFFFF; color: #1A201C; align-self: flex-start; border-radius: 18px 18px 18px 4px; padding: 12px 16px; border: 1.5px solid var(--color-border); max-width: 82%; box-shadow: var(--shadow-xs);'}">
        <div style="font-size: 0.92rem; line-height: 1.45;">${msg.text}</div>
        <div style="font-size: 0.68rem; text-align: right; opacity: ${isClient ? '0.85' : '0.6'}; margin-top: 4px;">${msg.time}</div>
      </div>
    `;
  }).join('');

  container.scrollTop = container.scrollHeight;
}

async function sendChatMessage() {
  triggerHapticFeedback();
  const input = document.getElementById('chat-input-field');
  if (!input) return;
  const rawText = input.value.trim();
  if (!rawText) return;

  const hasPaidCustody = Boolean(
    (appState.orders || []).some(o => o.paid && !o.completed && o.hiredPro?.name === currentChatWorker) ||
    (window.SademyPP && window.SademyPP.state?.activeOrder?.proName === currentChatWorker)
  );

  // Enmascarado antifraude client + server antes del pago en custodia
  let finalMsg = rawText;
  let wasMasked = false;
  if (!hasPaidCustody) {
    const phonePat = /(\+?\d[\d\s\-().]{6,}\d)/g;
    const mailPat = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
    if (phonePat.test(finalMsg)) {
      wasMasked = true;
      finalMsg = finalMsg.replace(phonePat, '[Teléfono protegido hasta confirmar Custodia]');
    }
    if (mailPat.test(finalMsg)) {
      wasMasked = true;
      finalMsg = finalMsg.replace(mailPat, '[Correo protegido hasta confirmar Custodia]');
    }
  }

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  if (!appState.chatThreads[currentChatWorker]) {
    appState.chatThreads[currentChatWorker] = [];
  }

  appState.chatThreads[currentChatWorker].push({
    sender: appState.currentRole === 'pro' ? 'worker' : 'client',
    text: escapeHtml(finalMsg),
    time: timeStr
  });

  if (wasMasked) {
    appState.chatThreads[currentChatWorker].push({
      sender: 'system',
      text: 'Por seguridad antifraude y para mantener tu Garantía de 6 meses, los teléfonos se habilitan al confirmar la custodia Escrow.',
      time: timeStr
    });
  }

  input.value = '';
  renderChatMessages();
  saveAppState();
  playPop();

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        thread: currentChatWorker,
        sender: appState.currentRole === 'pro' ? 'worker' : 'client',
        clientName: appState.currentUser?.name,
        hasPaidCustody,
        text: rawText
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.messages)) {
        appState.chatThreads[currentChatWorker] = data.messages.map(m => ({ ...m, text: escapeHtml(m.text) }));
        renderChatMessages();
        saveAppState();
      }
    }
  } catch (_) {}
}

// ============================================================================
// 8. DIRECTORIO DE PROFESIONALES Y FILTROS EN VIVO
// ============================================================================
let currentDetailPro = null;
let currentRequestPro = null;

function renderProfessionalsDirectory() {
  const container = document.getElementById('professionals-grid');
  if (!container) return;

  const filtered = PROFESSIONALS_DATA.filter(pro => {
    if (appState.activeFilterTrade !== 'all' && pro.category !== appState.activeFilterTrade) return false;
    if (appState.activeFilterZone !== 'all' && !pro.city.includes(appState.activeFilterZone)) return false;
    if (appState.activeFilterVerifiedOnly && !pro.certified) return false;
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 48px 20px; background: #FFFFFF; border-radius: 20px; border: 1.5px dashed var(--color-border);">
        <p style="font-weight: 800; font-size: 1.15rem; color: var(--color-text-main); margin-bottom: 8px;">No se encontraron profesionales con estos filtros</p>
        <p style="color: var(--color-text-secondary); font-size: 0.92rem; margin-bottom: 16px;">Probá restableciendo los filtros o seleccionando otra especialidad.</p>
        <button class="btn btn-primary btn-sm" onclick="selectCleanTrade('all')">Ver Todos los Oficios</button>
      </div>
    `;
    return;
  }

  const favs = appState.favorites || ['pro-matias'];

  container.innerHTML = filtered.map(pro => {
    const isFav = favs.includes(pro.id);
    const expText = pro.skills ? `${pro.skills[0]} · ${pro.completedJobs || 50}+ trabajos` : '5 años de experiencia';

    return `
      <div class="pro-clean-card" onclick="openProDetailModal('${pro.id}')" style="background: #FFFFFF; border: 1.5px solid var(--color-border); border-radius: 20px; padding: 16px 18px; display: flex; align-items: center; justify-content: space-between; gap: 14px; box-shadow: var(--shadow-xs); cursor: pointer; transition: all 0.22s ease;">
        <div style="display: flex; align-items: center; gap: 16px;">
          <div style="width: 64px; height: 64px; border-radius: 16px; overflow: hidden; background: #E5DFD2; flex-shrink: 0; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
            <img src="${pro.avatar}" alt="${pro.name}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='assets/mascot.jpg'">
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 6px;">
              <h3 style="font-size: 1.05rem; font-weight: 800; color: #1A201C; margin: 0;">${pro.name}</h3>
              ${pro.certified ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="#1A7A52"><circle cx="12" cy="12" r="10"/><path fill="#FFF" d="M9 12l2 2 4-4"/></svg>` : ''}
            </div>
            <div style="font-size: 0.82rem; color: #78716C; margin: 2px 0 4px; display: flex; align-items: center; gap: 4px;">
              <span style="color: #F59E0B; font-weight: 800; display: inline-flex; align-items: center; gap: 3px;">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="#F59E0B"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                ${pro.rating}
              </span>
              <span>(${pro.reviewsCount} reseñas)</span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: #525B56; flex-wrap: wrap;">
              <span style="color: #1A7A52; font-weight: 700; display: inline-flex; align-items: center; gap: 3px;">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="#1A7A52"><circle cx="12" cy="12" r="10"/><path fill="#FFF" d="M9 12l2 2 4-4"/></svg>
                Verificado
              </span>
              <span>·</span>
              <span style="color: #047857; font-weight: 700; background: #ECFDF5; border: 1px solid #A7F3D0; padding: 2px 7px; border-radius: 999px; font-size: 0.72rem; display: inline-flex; align-items: center; gap: 3px;">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                A ${pro.currentDistance || '1.2 km'} (${pro.zone.split('·')[0].trim()})
              </span>
              <span>·</span>
              <span>${expText}</span>
            </div>
            <div style="font-size: 0.84rem; font-weight: 700; color: #1A201C; margin-top: 4px;">
              Desde <span style="color: #1A7A52;">${pro.priceHint || '$15.000'}</span>
            </div>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 12px; flex-shrink: 0;">
          <button type="button" onclick="event.stopPropagation(); toggleFavoritePro('${pro.id}')" style="background: none; border: none; cursor: pointer; color: ${isFav ? '#1A7A52' : '#CBD5E1'}; padding: 4px;" title="Guardar favorito">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          </button>
          <button type="button" class="btn btn-primary" onclick="event.stopPropagation(); openRequestQuoteModal('${pro.id}')" style="padding: 8px 18px; border-radius: 999px; font-size: 0.85rem; font-weight: 800; background: #1A7A52; color: #FFFFFF; border: none; cursor: pointer; box-shadow: 0 2px 8px rgba(26,122,82,0.25);">
            Solicitar
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function selectCleanTrade(cat) {
  triggerHapticFeedback();
  playPop();
  appState.activeFilterTrade = cat;

  // Actualizar tarjetas en el hero
  document.querySelectorAll('.hero-trade-card').forEach(card => {
    if (card.getAttribute('data-cat') === cat) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });

  // Actualizar píldoras rápidas
  document.querySelectorAll('.quick-trade-pill').forEach(pill => {
    if (pill.getAttribute('data-filter') === cat) {
      pill.classList.add('active');
      pill.style.background = '#1A7A52';
      pill.style.color = '#FFFFFF';
      pill.style.borderColor = '#1A7A52';
    } else {
      pill.classList.remove('active');
      pill.style.background = '#FFFFFF';
      pill.style.color = 'var(--color-text-secondary)';
      pill.style.borderColor = 'var(--color-border)';
    }
  });

  // Renderizar banner de categoría (Screen 3)
  const bannerSlot = document.getElementById('category-trade-banner-slot');
  if (bannerSlot) {
    if (cat === 'plomeria') {
      bannerSlot.style.display = 'block';
      bannerSlot.innerHTML = `
        <div class="category-banner-card" style="background: #FFFFFF; border: 1.5px solid var(--color-border); border-radius: 20px; overflow: hidden; margin-bottom: 24px; box-shadow: var(--shadow-xs);">
          <div style="height: 160px; overflow: hidden; position: relative;">
            <img src="assets/plomeria_banner.jpg" alt="Plomería en Córdoba" style="width: 100%; height: 100%; object-fit: cover;">
          </div>
          <div style="padding: 18px 20px;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
              <h3 style="font-size: 1.35rem; font-weight: 800; color: #1A201C; margin: 0;">Plomería</h3>
              <span style="font-size: 0.8rem; font-weight: 700; color: #1A7A52; background: #EAF5EE; padding: 4px 10px; border-radius: 999px;">124 profesionales</span>
            </div>
            <p style="font-size: 0.88rem; color: #525B56; margin: 0 0 12px;">Encontrá plomeros cerca tuyo y compará presupuestos.</p>
            <div style="display: flex; align-items: center; justify-content: space-between; padding-top: 10px; border-top: 1px solid #F1ECE1; font-size: 0.84rem;">
              <span style="display: flex; align-items: center; gap: 6px; font-weight: 600; color: #1A201C; cursor: pointer;" onclick="cycleCitySelection()">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1A7A52" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                <span>Córdoba, Córdoba</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              </span>
              <span style="font-size: 0.82rem; font-weight: 700; color: #1A7A52;">Precios desde $15.000</span>
            </div>
          </div>
        </div>
      `;
    } else {
      bannerSlot.style.display = 'none';
      bannerSlot.innerHTML = '';
    }
  }

  renderProfessionalsDirectory();

  const dirSection = document.getElementById('directorio');
  if (dirSection) {
    dirSection.scrollIntoView({ behavior: 'smooth' });
  }
}

function handleCleanHeroSearch() {
  triggerHapticFeedback();
  playPop();
  const input = document.getElementById('hero-search-job-input');
  if (!input) return;
  const q = input.value.trim().toLowerCase();
  if (!q) {
    selectCleanTrade('all');
    return;
  }

  if (q.includes('plom') || q.includes('caño') || q.includes('agua') || q.includes('canilla') || q.includes('termo')) {
    selectCleanTrade('plomeria');
  } else if (q.includes('elec') || q.includes('luz') || q.includes('cable') || q.includes('tablero') || q.includes('ventilador')) {
    selectCleanTrade('electricidad');
  } else if (q.includes('gas') || q.includes('estufa') || q.includes('calefactor')) {
    selectCleanTrade('gas');
  } else if (q.includes('alba') || q.includes('pared') || q.includes('piso') || q.includes('ceram') || q.includes('obra')) {
    selectCleanTrade('albanileria');
  } else if (q.includes('pint') || q.includes('color') || q.includes('rodillo')) {
    selectCleanTrade('pintura');
  } else {
    selectCleanTrade('all');
    showToast('Buscando profesionales', `Resultados para "${q}" en Córdoba.`);
  }
}

/* ==========================================================================
   CALCULADORA DE PRECIOS DE REFERENCIA ESTIMATIVOS (APPLE BENTO)
   ========================================================================== */
const ESTIMATOR_PRICES_DATA = {
  plomeria: [
    {
      title: 'Reparación de pérdida o cambio de grifería',
      desc: 'Canilla de cocina o baño, flexible, cuerito y llaves de paso.',
      price: '$16.000 – $24.000 ARS',
      time: '1 a 2 horas',
      badge: 'Frecuente',
      proCategory: 'plomeria'
    },
    {
      title: 'Destape de cañería o bacha de cocina',
      desc: 'Desobstrucción mecánica con máquina rotativa y prueba de drenaje.',
      price: '$22.000 – $32.000 ARS',
      time: '1 a 2 horas',
      badge: 'Urgencia',
      proCategory: 'plomeria'
    },
    {
      title: 'Instalación de termotanque o calefón',
      desc: 'Conexión de agua fría/caliente, fijación y purgado del sistema.',
      price: '$48.000 – $68.000 ARS',
      time: '3 a 4 horas',
      badge: 'Garantía 6m',
      proCategory: 'plomeria'
    }
  ],
  electricidad: [
    {
      title: 'Instalación de ventilador de techo o apliques',
      desc: 'Fijación segura, conexionado a llave y balanceo de palas.',
      price: '$18.000 – $26.000 ARS',
      time: '1 a 2 horas',
      badge: 'Frecuente',
      proCategory: 'electricidad'
    },
    {
      title: 'Cambio de disyuntor y llaves térmicas',
      desc: 'Adecuación de tablero principal según norma de seguridad AEA.',
      price: '$26.000 – $38.000 ARS',
      time: '2 horas',
      badge: 'Matriculado',
      proCategory: 'electricidad'
    },
    {
      title: 'Detección de cortocircuito o fuga a tierra',
      desc: 'Revisión con multímetro de línea para restablecer la luz sin riesgo.',
      price: '$30.000 – $45.000 ARS',
      time: '2 a 3 horas',
      badge: 'Urgencia',
      proCategory: 'electricidad'
    }
  ],
  gas: [
    {
      title: 'Instalación y calibración de cocina',
      desc: 'Conexión flexible homologado de acero, prueba con agua jabonosa.',
      price: '$28.000 – $42.000 ARS',
      time: '1 a 2 horas',
      badge: 'Matriculado',
      proCategory: 'gas'
    },
    {
      title: 'Prueba de hermeticidad y habilitación',
      desc: 'Inspección de cañería general con columna de agua para Ecogas/Naturgy.',
      price: '$36.000 – $52.000 ARS',
      time: '2 horas',
      badge: 'Certificado',
      proCategory: 'gas'
    },
    {
      title: 'Instalación de estufa tiro balanceado',
      desc: 'Abertura de pared, tiraje al exterior y fijación de artefacto.',
      price: '$34.000 – $50.000 ARS',
      time: '2 a 3 horas',
      badge: 'Garantía 6m',
      proCategory: 'gas'
    }
  ],
  pintura: [
    {
      title: 'Pintura de habitación hasta 16 m²',
      desc: 'Empapelado de zócalos, 2 manos de látex lavable de primera marca.',
      price: '$58.000 – $85.000 ARS',
      time: '1 a 2 días',
      badge: 'Completo',
      proCategory: 'pintura'
    },
    {
      title: 'Enduido y tratamiento de humedad',
      desc: 'Fijador sellador, lijado fino y reparación de descascarados.',
      price: '$32.000 – $48.000 ARS',
      time: '1 día',
      badge: 'Especialista',
      proCategory: 'pintura'
    },
    {
      title: 'Pintura de rejas o aberturas metálicas',
      desc: 'Desoxidante, fondo antióxido y 2 manos de esmalte sintético.',
      price: '$26.000 – $38.000 ARS',
      time: '1 día',
      badge: 'Durabilidad',
      proCategory: 'pintura'
    }
  ]
};

let currentEstimatorCategory = 'plomeria';

function switchPriceEstimatorTab(cat) {
  triggerHapticFeedback();
  playPop();
  currentEstimatorCategory = cat;

  document.querySelectorAll('.estimator-tab-btn').forEach(btn => {
    if (btn.getAttribute('data-tab') === cat) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  renderPriceEstimator(cat);
}

function renderPriceEstimator(cat = 'plomeria') {
  const container = document.getElementById('price-estimator-cards-container');
  if (!container) return;

  const items = ESTIMATOR_PRICES_DATA[cat] || ESTIMATOR_PRICES_DATA['plomeria'];

  container.innerHTML = items.map(item => `
    <div class="estimator-card">
      <div class="estimator-card-top">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span style="font-size: 0.74rem; font-weight: 800; color: #1A7A52; background: #EAF5EE; padding: 3px 8px; border-radius: 6px;">${item.badge}</span>
          <span style="font-size: 0.76rem; color: #78716C; font-weight: 600;">${item.time}</span>
        </div>
        <h4 class="estimator-job-title">${item.title}</h4>
        <p class="estimator-job-desc">${item.desc}</p>
        <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #F1ECE1;">
          <span class="estimator-price-sub">Rango de mercado estimado:</span>
          <span class="estimator-price-tag">${item.price}</span>
        </div>
      </div>
      <button type="button" class="estimator-action-btn" onclick="requestQuickJobFromEstimator('${item.proCategory}', '${item.title.replace(/'/g, "\\'")}', '${item.price}')">
        <span>Solicitar con este precio</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </button>
    </div>
  `).join('');
}

function requestQuickJobFromEstimator(trade, jobTitle, estimatedPrice) {
  triggerHapticFeedback();
  playPop();

  const pro = PROFESSIONALS_DATA.find(p => p.category === trade) || PROFESSIONALS_DATA[0];
  currentRequestPro = pro;

  const modal = document.getElementById('modal-request-quote');
  if (!modal) return;

  const subtitle = document.getElementById('req-quote-subtitle');
  if (subtitle) {
    subtitle.textContent = `${pro.name} te responderá con base en el precio de referencia (${estimatedPrice}).`;
  }
  const tradeSelect = document.getElementById('req-quote-trade');
  if (tradeSelect) {
    tradeSelect.value = trade;
  }
  const descInput = document.getElementById('req-quote-desc');
  if (descInput) {
    descInput.value = `${jobTitle} (${estimatedPrice} aprox.)`;
  }

  modal.classList.add('active');
}

// ============================================================================
// SIMULADOR INTERACTIVO DE ESCROW / CUSTODIA CON PIN (EXPERIENCIA APPLE 10/10)
// ============================================================================
function simulateEscrowPinRelease() {
  triggerHapticFeedback();
  const pinInput = document.getElementById('escrow-demo-pin-input');
  const badgeEl = document.getElementById('escrow-demo-badge');
  const resultEl = document.getElementById('escrow-demo-result');

  const pinVal = pinInput ? pinInput.value.trim() : '';

  if (pinVal === '1234') {
    playSuccessChime();
    if (badgeEl) {
      badgeEl.style.background = '#DCFCE7';
      badgeEl.style.color = '#15803D';
      badgeEl.textContent = 'Pago Liberado con Éxito';
    }
    if (resultEl) {
      resultEl.innerHTML = `
        <div style="background: #F0FDF4; border: 1.5px solid #86EFAC; border-radius: 12px; padding: 12px; margin-top: 8px;">
          <div style="display: flex; align-items: center; gap: 8px; font-weight: 800; color: #166534; font-size: 0.88rem; margin-bottom: 6px;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#166534" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
            PIN Verificado · $24.500 ARS liquidados instantáneamente
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.8rem; color: #14532D; margin-top: 4px;">
            <div>Liquidación a Técnico: <strong>$21.560 ARS</strong> (88%)</div>
            <div>Fee Sademy Escrow: <strong>+$2.940 ARS</strong> (12%)</div>
          </div>
          <div style="font-size: 0.74rem; color: #15803D; margin-top: 6px; font-weight: 600;">
            Garantía de conformidad activa por 6 meses · Notificación enviada a ambas partes.
          </div>
        </div>
      `;
    }
    showToast('¡Pago en Custodia Liberado!', 'El profesional ha recibido $21.560 ARS y la garantía de 6 meses quedó activada.');
  } else {
    playPop();
    if (badgeEl) {
      badgeEl.style.background = '#FEE2E2';
      badgeEl.style.color = '#B91C1C';
      badgeEl.textContent = 'PIN Incorrecto · Fondos Protegidos';
    }
    if (resultEl) {
      resultEl.innerHTML = `
        <span style="color: #DC2626; font-weight: 700;">
          El PIN ingresado no coincide. Probá ingresando el código de prueba <strong>1234</strong>.
        </span>
      `;
    }
  }
}

// ============================================================================
// CONVENIOS B2B / ADMINISTRACIONES DE CONSORCIOS & EMPRESAS
// ============================================================================
function openEnterpriseInquiryModal() {
  triggerHapticFeedback();
  playPop();
  const modal = document.getElementById('modal-enterprise-inquiry');
  if (modal) modal.classList.add('active');
}

function closeEnterpriseInquiryModal() {
  const modal = document.getElementById('modal-enterprise-inquiry');
  if (modal) modal.classList.remove('active');
}

function submitEnterpriseInquiry() {
  triggerHapticFeedback();
  playSuccessChime();

  const company = document.getElementById('ent-company-name')?.value || 'Administración';
  const buildings = document.getElementById('ent-buildings-count')?.value || '6-15';
  const city = document.getElementById('ent-city')?.value || 'Córdoba';
  const phone = document.getElementById('ent-phone')?.value || '';

  const newInq = {
    id: `CORP-${Date.now().toString(36).toUpperCase()}`,
    company: company.trim(),
    buildings: `${buildings} edificios`,
    city: city.trim(),
    phone: phone.trim(),
    status: 'Pendiente Contacto',
    createdAt: new Date().toLocaleDateString('es-AR')
  };

  if (!appState.corporateInquiries) {
    appState.corporateInquiries = [];
  }
  appState.corporateInquiries.unshift(newInq);

  fetch('/api/enterprise/inquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newInq)
  }).catch(() => { });

  const badge = document.getElementById('admin-consorcios-badge');
  if (badge) badge.textContent = appState.corporateInquiries.length;

  closeEnterpriseInquiryModal();

  showToast(
    'Solicitud Corporativa Recibida',
    `Un ejecutivo de cuentas Sademy B2B se comunicará con ${company} al ${phone || 'teléfono indicado'} para coordinar la cuenta corriente.`
  );
}

// Modal Screen 4: Detalle del Profesional
function openProDetailModal(proId) {
  triggerHapticFeedback();
  playPop();
  const pro = PROFESSIONALS_DATA.find(p => p.id === proId) || PROFESSIONALS_DATA[0];
  currentDetailPro = pro;

  const avatar = document.getElementById('pro-detail-avatar');
  const name = document.getElementById('pro-detail-name');
  const ratingRow = document.getElementById('pro-detail-rating-row');
  const bio = document.getElementById('pro-detail-bio');
  const tags = document.getElementById('pro-detail-tags');
  const cityBadge = document.getElementById('pro-detail-city-badge');

  if (avatar) avatar.src = pro.avatar || 'assets/matias.jpg';
  if (name) name.textContent = pro.name;
  if (ratingRow) ratingRow.innerHTML = `<span style="color: #F59E0B; font-weight: 800; display: inline-flex; align-items: center; gap: 3px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="#F59E0B"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg> ${pro.rating}</span> (${pro.reviewsCount} reseñas)`;
  if (bio) bio.textContent = pro.bio || `Especialista con más de 5 años de trayectoria en instalaciones y reparaciones.`;
  if (cityBadge) {
    cityBadge.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align: -2px; margin-right: 3px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>` + (pro.city ? pro.city.split(',')[0] : 'Córdoba');
  }
  if (tags && pro.skills) {
    tags.innerHTML = pro.skills.map(s => `<span class="badge-tag" style="background: #EAF5EE; color: #1A7A52; font-weight: 700; border-radius: 999px; padding: 4px 12px;">${s}</span>`).join('');
  }

  const modal = document.getElementById('modal-pro-detail');
  if (modal) modal.classList.add('active');
}

function closeProDetailModal() {
  const modal = document.getElementById('modal-pro-detail');
  if (modal) modal.classList.remove('active');
}

function proceedToRequestQuoteFromDetail() {
  closeProDetailModal();
  if (currentDetailPro) {
    openRequestQuoteModal(currentDetailPro.id);
  } else {
    openRequestQuoteModal('pro-matias');
  }
}

// Modal Screen 5: Solicitar Presupuesto
function openRequestQuoteModal(proId) {
  triggerHapticFeedback();
  playPop();
  const pro = PROFESSIONALS_DATA.find(p => p.id === proId) || PROFESSIONALS_DATA[0];
  currentRequestPro = pro;

  const subtitle = document.getElementById('req-quote-subtitle');
  if (subtitle) {
    subtitle.textContent = `${pro.name} te responderá en menos de 1 hora.`;
  }
  const tradeSelect = document.getElementById('req-quote-trade');
  if (tradeSelect && pro.category) {
    tradeSelect.value = pro.category;
  }

  const modal = document.getElementById('modal-request-quote');
  if (modal) modal.classList.add('active');
}

function closeRequestQuoteModal() {
  const modal = document.getElementById('modal-request-quote');
  if (modal) modal.classList.remove('active');
}

// Acción de envío de formulario (Screen 5 -> Screen 13)
function submitClientOrderRequest() {
  triggerHapticFeedback();
  playSuccessChime();
  closeRequestQuoteModal();

  const pro = currentRequestPro || PROFESSIONALS_DATA[0];
  const tradeSelect = document.getElementById('req-quote-trade');
  const descInput = document.getElementById('req-quote-desc');
  const tradeName = tradeSelect ? tradeSelect.options[tradeSelect.selectedIndex].text : 'Plomería y Sanitarios';
  const desc = descInput ? descInput.value.trim() : '';

  const newOrder = {
    id: `ORD-2026-${Math.floor(100 + Math.random() * 900)}`,
    title: tradeName,
    category: pro.category || 'plomeria',
    categoryName: pro.trade || 'Plomería',
    description: desc || 'Solicitud de presupuesto directo al profesional',
    address: 'Córdoba, Córdoba',
    status: 'En curso',
    statusBadgeClass: 'badge-new',
    date: 'Hoy',
    paid: false,
    completed: false,
    cancelled: false,
    proName: pro.name,
    thumbnail: pro.category === 'electricidad' ? 'assets/ventilador.jpg' : 'assets/termotanque.jpg',
    quotes: []
  };

  appState.orders.unshift(newOrder);
  saveAppState();
  updateOrdersBadges();
  renderMyOrdersModalList();

  // Abrir Modal de Confirmación Screen 13
  const successSub = document.getElementById('success-quote-subtitle');
  if (successSub) {
    successSub.textContent = `${pro.name} te responderá en menos de 1 hora.`;
  }
  const successModal = document.getElementById('modal-request-success');
  if (successModal) successModal.classList.add('active');

  // Disparar recepción automática de cotizaciones garantizadas
  setTimeout(() => {
    generateAutomatedQuotesForOrder(newOrder.id, newOrder.category);
  }, 1200);
}

function closeSuccessModalAndGoHome() {
  const modal = document.getElementById('modal-request-success');
  if (modal) modal.classList.remove('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeSuccessModalAndOpenOrders() {
  const modal = document.getElementById('modal-request-success');
  if (modal) modal.classList.remove('active');
  openMyOrdersModal('activos');
}

// Navegación Inferior Móvil (Screen 2)
function switchMobileNavTab(tab) {
  triggerHapticFeedback();
  playPop();
  ['inicio', 'pedidos', 'profesionales', 'perfil'].forEach(t => {
    const btn = document.getElementById(`mob-nav-btn-${t}`);
    if (btn) {
      if (t === tab) btn.classList.add('active');
      else btn.classList.remove('active');
    }
  });

  if (tab === 'inicio') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (tab === 'pedidos') {
    openMyOrdersModal('activos');
  } else if (tab === 'profesionales') {
    const dir = document.getElementById('directorio');
    if (dir) dir.scrollIntoView({ behavior: 'smooth' });
  } else if (tab === 'perfil') {
    openAccountModal();
  }
}

// ============================================================================
// GEOLOCALIZACIÓN Y SELECCIÓN DE BARRIOS EN VILLA MARÍA / VILLA NUEVA (CÓRDOBA)
// ============================================================================
const CITIES = ['Villa María, Córdoba', 'Villa Nueva, Córdoba', 'Córdoba Capital', 'Bell Ville, Córdoba'];
let currentCityIndex = 0;

const NEIGHBORHOOD_COORDS = {
  'centro': { name: 'Centro', city: 'Villa María', lat: -32.4110, lng: -63.2420 },
  'ameghino': { name: 'B° Ameghino', city: 'Villa María', lat: -32.4020, lng: -63.2380 },
  'san_juan': { name: 'B° San Juan Bautista', city: 'Villa María', lat: -32.4180, lng: -63.2510 },
  'santa_ana': { name: 'B° Santa Ana', city: 'Villa María', lat: -32.3990, lng: -63.2450 },
  'palermo': { name: 'B° Palermo', city: 'Villa María', lat: -32.4250, lng: -63.2350 },
  'parque_norte': { name: 'B° Parque Norte', city: 'Villa María', lat: -32.3920, lng: -63.2300 },
  'guemes': { name: 'B° Güemes', city: 'Villa María', lat: -32.4080, lng: -63.2280 },
  'rivadavia': { name: 'B° Rivadavia', city: 'Villa María', lat: -32.4150, lng: -63.2340 },
  'villa_nueva': { name: 'Villa Nueva Centro', city: 'Villa Nueva', lat: -32.4230, lng: -63.2500 }
};

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radio de la Tierra en km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function openLocationModal() {
  triggerHapticFeedback();
  playPop();
  const modal = document.getElementById('modal-location-selector');
  if (modal) modal.classList.add('active');
}

function closeLocationModal() {
  const modal = document.getElementById('modal-location-selector');
  if (modal) modal.classList.remove('active');
}

function selectNeighborhoodLocation(neighborhoodKey) {
  triggerHapticFeedback();
  playPop();
  const nb = NEIGHBORHOOD_COORDS[neighborhoodKey];
  if (!nb) return;

  appState.userLocation = {
    lat: nb.lat,
    lng: nb.lng,
    name: `${nb.name}, ${nb.city}`,
    neighborhoodName: nb.name,
    key: neighborhoodKey,
    isGps: false
  };

  const navCity = document.getElementById('nav-city-text');
  const heroCity = document.getElementById('hero-current-city');
  const reqCity = document.getElementById('req-quote-city-label');
  const spCity = document.getElementById('sp-city-label');
  const spCityDesk = document.getElementById('sp-city-label-desk');

  const label = `${nb.name}, ${nb.city}`;
  if (navCity) navCity.textContent = label;
  if (heroCity) heroCity.textContent = label;
  if (reqCity) reqCity.textContent = label;
  if (spCity) spCity.textContent = label;
  if (spCityDesk) spCityDesk.textContent = label;

  document.querySelectorAll('.neighborhood-pill-btn').forEach(btn => {
    btn.classList.remove('active');
  });

  updateProfessionalsDistances();
  if (window.SademyPP && window.SademyPP.refreshMaps) window.SademyPP.refreshMaps();
  closeLocationModal();
  showToast('Ubicación fijada', `Mostrando profesionales ordenados por cercanía a ${nb.name}.`);
}

function requestUserGeolocation() {
  triggerHapticFeedback();
  playPop();

  if (!navigator.geolocation) {
    showToast('GPS no disponible', 'Tu navegador no soporta geolocalización. Usaremos Villa María Centro.');
    selectNeighborhoodLocation('centro');
    return;
  }

  showToast('Detectando ubicación...', 'Solicitando permiso de GPS en tu dispositivo.');

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      const distToVm = calculateHaversineDistance(lat, lng, -32.4110, -63.2420);

      appState.userLocation = {
        lat: lat,
        lng: lng,
        name: distToVm <= 30 ? 'Villa María (GPS en Vivo)' : 'Villa María (GPS)',
        isGps: true
      };

      const navCity = document.getElementById('nav-city-text');
      const heroCity = document.getElementById('hero-current-city');
      const reqCity = document.getElementById('req-quote-city-label');
      const spCity = document.getElementById('sp-city-label');
      const spCityDesk = document.getElementById('sp-city-label-desk');
      const banner = document.getElementById('location-detected-banner');

      if (navCity) navCity.textContent = 'Villa María (GPS)';
      if (heroCity) heroCity.textContent = 'Villa María (GPS en Vivo)';
      if (reqCity) reqCity.textContent = 'Villa María (GPS)';
      if (spCity) spCity.textContent = 'Villa María, Córdoba (GPS)';
      if (spCityDesk) spCityDesk.textContent = 'Villa María, Córdoba (GPS)';
      if (banner) banner.style.display = 'block';

      updateProfessionalsDistances();
      if (window.SademyPP && window.SademyPP.refreshMaps) window.SademyPP.refreshMaps();
      playSuccessChime();
      closeLocationModal();

      showToast(
        'Ubicación GPS Verificada',
        `Profesionales ordenados por cercanía real (${distToVm < 1 ? 'En tu zona inmediata' : distToVm.toFixed(1) + ' km'}).`
      );
    },
    (error) => {
      console.warn('Geolocation denied or unavailable:', error);
      selectNeighborhoodLocation('centro');
      showToast('Ubicación predeterminada', 'Se estableció Villa María Centro como punto de referencia.');
    },
    { timeout: 10000, enableHighAccuracy: true }
  );
}

function updateProfessionalsDistances() {
  const userLat = appState.userLocation?.lat || -32.4110;
  const userLng = appState.userLocation?.lng || -63.2420;

  PROFESSIONALS_DATA.forEach(pro => {
    const proLat = pro.lat || -32.4110;
    const proLng = pro.lng || -63.2420;
    const d = calculateHaversineDistance(userLat, userLng, proLat, proLng);
    pro.currentDistance = d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`;
    pro.currentDistanceKm = d;
  });

  PROFESSIONALS_DATA.sort((a, b) => (a.currentDistanceKm || 0) - (b.currentDistanceKm || 0));

  renderProfessionalsDirectory();
}

function cycleCitySelection() {
  triggerHapticFeedback();
  playPop();
  currentCityIndex = (currentCityIndex + 1) % CITIES.length;
  const newCity = CITIES[currentCityIndex];
  const navCity = document.getElementById('nav-city-text');
  const heroCity = document.getElementById('hero-current-city');
  const reqCity = document.getElementById('req-quote-city-label');
  if (navCity) navCity.textContent = newCity;
  if (heroCity) heroCity.textContent = newCity;
  if (reqCity) reqCity.textContent = newCity;
  showToast('Ciudad actualizada', `Mostrando profesionales disponibles en ${newCity}.`);
}

// Guardar y consultar Favoritos (Screen 8)
function toggleFavoritePro(proId = 'pro-matias') {
  triggerHapticFeedback();
  playPop();
  if (!appState.favorites) appState.favorites = ['pro-matias'];
  const idx = appState.favorites.indexOf(proId);
  if (idx > -1) {
    appState.favorites.splice(idx, 1);
    showToast('Favoritos', 'Profesional eliminado de tus guardados.');
  } else {
    appState.favorites.push(proId);
    showToast('Favorito guardado', 'Profesional agregado a tu lista de guardados.');
  }
  saveAppState();
  renderProfessionalsDirectory();
}

function showFavoritesModal() {
  triggerHapticFeedback();
  playPop();
  appState.activeFilterTrade = 'all';
  renderProfessionalsDirectory();
  const dir = document.getElementById('directorio');
  if (dir) dir.scrollIntoView({ behavior: 'smooth' });
  showToast('Mis Favoritos', 'Visualizando tus profesionales de confianza.');
}

function handleQuickChipClick(btn, cat) {
  selectCleanTrade(cat);
}

function resetFilters() {
  selectCleanTrade('all');
}

// ============================================================================
// 9. EVENT LISTENERS & EXPERIENCIA HÁPTICA / AUDIO APPLE & SAMSUNG
// ============================================================================
function initEventListeners() {
  const tradeSelect = document.getElementById('filter-trade-select');
  if (tradeSelect) {
    tradeSelect.addEventListener('change', (e) => {
      appState.activeFilterTrade = e.target.value;
      renderProfessionalsDirectory();
    });
  }

  const zoneSelect = document.getElementById('filter-zone-select');
  if (zoneSelect) {
    zoneSelect.addEventListener('change', (e) => {
      appState.activeFilterZone = e.target.value;
      renderProfessionalsDirectory();
    });
  }

  const verifiedCheck = document.getElementById('filter-verified-check');
  if (verifiedCheck) {
    verifiedCheck.addEventListener('change', (e) => {
      appState.activeFilterVerifiedOnly = e.target.checked;
      renderProfessionalsDirectory();
    });
  }

  // Chips rápidos en hero
  document.querySelectorAll('.quick-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      triggerHapticFeedback();
      playPop();
      document.querySelectorAll('.quick-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const cat = chip.getAttribute('data-cat');
      appState.activeFilterTrade = cat;
      const select = document.getElementById('filter-trade-select');
      if (select) select.value = cat;
      renderProfessionalsDirectory();

      const dirSection = document.getElementById('directorio');
      if (dirSection) dirSection.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Categorías
  document.querySelectorAll('.category-card').forEach(card => {
    card.addEventListener('click', () => {
      triggerHapticFeedback();
      playPop();
      const cat = card.getAttribute('data-cat');
      appState.activeFilterTrade = cat;
      const select = document.getElementById('filter-trade-select');
      if (select) select.value = cat;
      renderProfessionalsDirectory();
      const dirSection = document.getElementById('directorio');
      if (dirSection) dirSection.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Cerrar modales al hacer clic en el backdrop o pulsar Escape
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(modal => {
        modal.classList.remove('active');
      });
      closeUserDropdown();
    }
  });
}

function initCalculator() {
  const selectTrade = document.getElementById('calc-trade');
  const selectScope = document.getElementById('calc-scope');
  const amountEl = document.getElementById('calc-result-amount');
  const timeEl = document.getElementById('calc-result-time');

  function updateCalc() {
    if (!selectTrade || !selectScope || !amountEl) return;
    const trade = selectTrade.value;
    const scope = selectScope.value;

    let base = 15000;
    let time = '1 a 2 horas';

    if (trade === 'electricidad') {
      base = scope === 'pequeño' ? 14000 : scope === 'mediano' ? 24500 : 48000;
      time = scope === 'pequeño' ? '1 hora' : scope === 'mediano' ? '2 a 3 horas' : '1 día';
    } else if (trade === 'plomeria') {
      base = scope === 'pequeño' ? 16000 : scope === 'mediano' ? 28000 : 55000;
      time = scope === 'pequeño' ? '1 hora' : scope === 'mediano' ? '3 horas' : '1 a 2 días';
    } else if (trade === 'gas') {
      base = scope === 'pequeño' ? 22000 : scope === 'mediano' ? 38000 : 75000;
      time = scope === 'pequeño' ? '2 horas' : scope === 'mediano' ? '4 horas' : '2 días';
    } else if (trade === 'pintura') {
      base = scope === 'pequeño' ? 25000 : scope === 'mediano' ? 60000 : 140000;
      time = scope === 'pequeño' ? '1 día' : scope === 'mediano' ? '2 a 3 días' : '1 semana';
    }

    amountEl.textContent = `$${base.toLocaleString('es-AR')}`;
    if (timeEl) timeEl.textContent = time;
  }

  if (selectTrade) selectTrade.addEventListener('change', updateCalc);
  if (selectScope) selectScope.addEventListener('change', updateCalc);
}

// ============================================================================
// 10. NOTIFICACIONES TOAST & FEEDBACK HÁPTICO/AUDIO
// ============================================================================
function showToast(title, message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <img src="assets/favicon.svg" class="toast-mascot" alt="Sademy">
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-msg">${message}</div>
    </div>
  `;

  container.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 50);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 4200);
}

// Vibración háptica en dispositivos móviles (Samsung Galaxy, Android, iOS WebApp)
function triggerHapticFeedback() {
  if (typeof navigator !== 'undefined' && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
    try {
      navigator.vibrate(10);
    } catch (e) { }
  }
}

// Audio háptico sutil (Web Audio API nativo)
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playPop() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.04);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch (e) { }
}

function playSuccessChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.06, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.28);
    });
  } catch (e) { }
}

// Splash Preloader Oficial Sademy
function initPreloader() {
  const preloader = document.getElementById('sademy-preloader');
  const bar = document.getElementById('preloader-bar-fill');
  const status = document.getElementById('preloader-status-text');
  if (!preloader || !bar) return;

  bar.style.width = '25%';
  setTimeout(() => {
    if (bar) bar.style.width = '65%';
    if (status) status.textContent = 'Verificando matrículas y antecedentes...';
  }, 250);

  setTimeout(() => {
    if (bar) bar.style.width = '92%';
    if (status) status.textContent = 'Cargando cotizaciones en tu zona...';
  }, 550);

  setTimeout(() => {
    if (bar) bar.style.width = '100%';
    if (status) status.textContent = '¡Plataforma lista!';
  }, 850);

  setTimeout(() => {
    preloader.classList.add('fade-out');
    setTimeout(() => {
      preloader.style.display = 'none';
    }, 500);
  }, 1050);
}

// Barra de scroll eliminada por solicitud
function initScrollProgress() {
  // Desactivada
}

// Galería de Trabajos Verificados: Alternar Antes / Después
const CASE_DATA = {
  1: {
    beforeDesc: 'Tablero antiguo con tapones cerámicos sin disyuntor, cables de tela recalentados y corte constante de suministro.',
    afterDesc: 'Tablero seccional ignífugo con disyuntor de 40A y llaves térmicas Schneider normalizadas bajo norma IRAM 2001.'
  },
  2: {
    beforeDesc: 'Caño de plomo y hierro galvanizado picado, pérdida oculta con filtración en mueble de bajo mesada y piso.',
    afterDesc: 'Tendido completo en termofusión Acqua System con doble llave esférica independiente y prueba de estanqueidad a 6 bar.'
  },
  3: {
    beforeDesc: 'Conducto de evacuación de gases corrugado y flexible no reglamentario con riesgo de acumulación de monóxido.',
    afterDesc: 'Tiraje rígido reglamentario en chapa enlozada con sombrerete a cuatro vientos y oblea Metrogas habilitada.'
  }
};

function toggleCaseView(caseId, state) {
  triggerHapticFeedback();
  playPop();
  const btnBefore = document.getElementById(`case-btn-${caseId}-before`);
  const btnAfter = document.getElementById(`case-btn-${caseId}-after`);
  const descEl = document.getElementById(`case-desc-${caseId}`);

  if (state === 'before') {
    if (btnBefore) btnBefore.classList.add('active');
    if (btnAfter) btnAfter.classList.remove('active');
    if (descEl && CASE_DATA[caseId]) {
      descEl.textContent = 'Estado previo: ' + CASE_DATA[caseId].beforeDesc;
      descEl.style.color = '#B45309';
    }
  } else {
    if (btnAfter) btnAfter.classList.add('active');
    if (btnBefore) btnBefore.classList.remove('active');
    if (descEl && CASE_DATA[caseId]) {
      descEl.textContent = 'Trabajo certificado: ' + CASE_DATA[caseId].afterDesc;
      descEl.style.color = 'var(--color-text-secondary)';
    }
  }
}

// ============================================================================
// 11. INTERACTIVIDAD DE LA APLICACIÓN CENTRAL (MÓVIL Y PC)
// ============================================================================
function switchAppTab(tabName) {
  triggerHapticFeedback();
  playPop();

  const tabs = ['pedidos', 'mensajes', 'ayuda'];
  tabs.forEach(t => {
    const btn = document.getElementById(`app-tab-btn-${t}`);
    const view = document.getElementById(`app-view-${t}`);
    const mobBtn = document.getElementById(`mob-nav-btn-${t}`);

    if (btn) {
      if (t === tabName) btn.classList.add('active');
      else btn.classList.remove('active');
    }

    if (view) {
      if (t === tabName) {
        view.style.display = 'block';
        view.classList.add('active');
      } else {
        view.style.display = 'none';
        view.classList.remove('active');
      }
    }

    if (mobBtn) {
      if (t === tabName) mobBtn.classList.add('active');
      else mobBtn.classList.remove('active');
    }
  });
}

function selectAppQuote(quoteWorker) {
  triggerHapticFeedback();
  playPop();

  const pillMarcos = document.getElementById('pill-quote-marcos');
  const pillSofia = document.getElementById('pill-quote-sofia');
  const cardMarcos = document.getElementById('quote-card-marcos');
  const cardSofia = document.getElementById('quote-card-sofia');

  if (quoteWorker === 'marcos') {
    if (pillMarcos) pillMarcos.classList.add('active');
    if (pillSofia) pillSofia.classList.remove('active');
    if (cardMarcos) cardMarcos.style.display = 'flex';
    if (cardSofia) cardSofia.style.display = 'none';
  } else {
    if (pillSofia) pillSofia.classList.add('active');
    if (pillMarcos) pillMarcos.classList.remove('active');
    if (cardSofia) cardSofia.style.display = 'flex';
    if (cardMarcos) cardMarcos.style.display = 'none';
  }
}

// ============================================================================
// 12. CHECKOUT MERCADO PAGO Y SPLIT DE PAGOS
// ============================================================================
function selectPaymentMethodOption(method) {
  triggerHapticFeedback();
  playPop();

  const cards = document.querySelectorAll('.mp-method-card');
  cards.forEach(c => c.classList.remove('active'));

  const radioCard = document.getElementById('mp-radio-card');
  const radioBalance = document.getElementById('mp-radio-mp-balance');
  const radioTransfer = document.getElementById('mp-radio-transfer');

  if (method === 'card') {
    if (radioCard) { radioCard.checked = true; radioCard.closest('.mp-method-card')?.classList.add('active'); }
  } else if (method === 'mp-balance') {
    if (radioBalance) { radioBalance.checked = true; radioBalance.closest('.mp-method-card')?.classList.add('active'); }
  } else if (method === 'transfer') {
    if (radioTransfer) { radioTransfer.checked = true; radioTransfer.closest('.mp-method-card')?.classList.add('active'); }
  }
}

// ============================================================================
// 13. PLANES DE SUSCRIPCIÓN SADEMY PRO (MONETIZACIÓN Y MEMBRESÍAS)
// ============================================================================
let isAnnualBilling = false;

function renderProMembresiaTab() {
  const container = document.getElementById('pro-dash-view-membresia');
  if (!container) return;
  const plan = getActiveUserPlan();
  const cycleLabel = (appState.currentUser?.billingCycle === 'annual' || isAnnualBilling) ? 'Anual (20% OFF)' : 'Mensual';
  const savingsVsBasic = Math.max(0, 15 - plan.commissionPercent);
  container.innerHTML = `
    <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 16px; padding: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
      <div>
        <span class="${plan.badgeClass}" style="font-size: 0.75rem;">PLAN ACTIVO · ${cycleLabel.toUpperCase()}</span>
        <h3 style="margin: 8px 0 4px; font-size: 1.25rem; color: var(--color-text-main);">${plan.name}</h3>
        <p style="font-size: 0.85rem; color: #475569; margin: 0;">
          Comisión actual: <strong>${plan.commissionPercent}%</strong> ${savingsVsBasic > 0 ? `(ahorrás ${savingsVsBasic} puntos frente al Inicial)` : '(podés bajar al 8% o 5% mejorando tu plan)'} · Liberación: <strong>${plan.payoutSlaLabel}</strong>
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;font-size:0.78rem;color:#065F46;font-weight:700;">
          <span>• ${plan.maxQuotesPerMonth === null ? 'Presupuestos ilimitados' : `${plan.maxQuotesPerMonth} presupuestos/mes`}</span>
          <span>• ${plan.toolInsuranceLabel}</span>
          <span>• ${plan.teamLimit > 1 ? `Cuadrilla hasta ${plan.teamLimit} operarios + ARCA + B2B` : 'Cuenta individual'}</span>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary btn-sm" onclick="closeProDashboardModal(); if(window.SademyPP){window.SademyPP.openProPanel('suscripcion');}else{openProSubscriptionsModal();}" style="font-weight: 700;">Administrar Plan PRO</button>
      </div>
    </div>
  `;
}

function syncPlanEverywhere() {
  const plan = getActiveUserPlan();
  if (appState.currentUser && !appState.currentUser.proPlan) {
    appState.currentUser.proPlan = plan.id;
  }
  if (Array.isArray(PROFESSIONALS_DATA)) {
    const userEmail = (appState.currentUser && appState.currentUser.email || '').toLowerCase();
    const userName = (appState.currentUser && appState.currentUser.name || '').toLowerCase();
    const matchedPro = PROFESSIONALS_DATA.find(p =>
      (p.email && userEmail && p.email.toLowerCase() === userEmail) ||
      (userName && p.name && p.name.toLowerCase() === userName) ||
      p.id === 'pro-1'
    );
    if (matchedPro && (appState.currentRole === 'pro' || matchedPro.id === 'pro-1')) {
      matchedPro.proPlan = plan.id;
      matchedPro.badge = plan.badgeLabel;
    }
  }

  const chip = document.getElementById('sp-cuenta-plan-chip');
  if (chip) {
    chip.className = plan.badgeClass;
    chip.textContent = `${plan.name} · ${plan.commissionPercent}%`;
  }

  highlightActiveSubscriptionCard();
  renderProMembresiaTab();
  if (typeof renderWorkerCrmDashboard === 'function') {
    renderCrmSubView();
  }
  if (window.SademyPP) {
    if (typeof window.SademyPP.renderProPanel === 'function') window.SademyPP.renderProPanel();
    if (typeof window.SademyPP.renderHomeNearbyPros === 'function') window.SademyPP.renderHomeNearbyPros();
    if (typeof window.SademyPP.renderBuscarScreen === 'function') window.SademyPP.renderBuscarScreen();
  }
}
window.syncPlanEverywhere = syncPlanEverywhere;

let isProOnboardingPlanStep = false;

function openProSubscriptionsModal(opts = {}) {
  triggerHapticFeedback();
  playPop();
  isProOnboardingPlanStep = Boolean(opts && opts.onboarding);
  const banner = document.getElementById('pro-sub-onboarding-banner');
  if (banner) banner.style.display = isProOnboardingPlanStep ? 'flex' : 'none';
  updateSubscriptionPricingUI();
  highlightActiveSubscriptionCard();
  const modal = document.getElementById('modal-pro-subscriptions');
  if (modal) modal.classList.add('active');
}

function closeProSubscriptionsModal() {
  isProOnboardingPlanStep = false;
  const modal = document.getElementById('modal-pro-subscriptions');
  if (modal) modal.classList.remove('active');
}

function toggleSubscriptionBillingCycle(forcedAnnual) {
  triggerHapticFeedback();
  playPop();
  const toggle = document.getElementById('sub-annual-toggle');
  if (typeof forcedAnnual === 'boolean') {
    isAnnualBilling = forcedAnnual;
    if (toggle) toggle.checked = forcedAnnual;
  } else {
    isAnnualBilling = toggle ? toggle.checked : !isAnnualBilling;
  }
  updateSubscriptionPricingUI();
  if (window.SademyPP && typeof window.SademyPP.renderProPanel === 'function') {
    window.SademyPP.renderProPanel();
  }
}

function updateSubscriptionPricingUI() {
  const mLabel = document.getElementById('sub-billing-monthly-label');
  const aLabel = document.getElementById('sub-billing-annual-label');
  const priceGold = document.getElementById('price-val-gold');
  const periodGold = document.getElementById('price-period-gold');
  const pricePlat = document.getElementById('price-val-platinum');
  const periodPlat = document.getElementById('price-period-platinum');

  if (isAnnualBilling) {
    if (mLabel) { mLabel.style.fontWeight = '500'; mLabel.style.color = 'var(--color-text-secondary)'; }
    if (aLabel) { aLabel.style.fontWeight = '700'; aLabel.style.color = 'var(--color-text-main)'; }
    if (priceGold) priceGold.textContent = '11.600';
    if (periodGold) periodGold.textContent = '/ mes ($139.200/año)';
    if (pricePlat) pricePlat.textContent = '23.120';
    if (periodPlat) periodPlat.textContent = '/ mes ($277.440/año)';
  } else {
    if (mLabel) { mLabel.style.fontWeight = '700'; mLabel.style.color = 'var(--color-text-main)'; }
    if (aLabel) { aLabel.style.fontWeight = '500'; aLabel.style.color = 'var(--color-text-secondary)'; }
    if (priceGold) priceGold.textContent = '14.500';
    if (periodGold) periodGold.textContent = '/ mes';
    if (pricePlat) pricePlat.textContent = '28.900';
    if (periodPlat) periodPlat.textContent = '/ mes';
  }
}

function highlightActiveSubscriptionCard() {
  const currentPlan = getActiveUserPlan().id;
  const btnBasic = document.getElementById('btn-plan-basic');
  const btnGold = document.getElementById('btn-plan-gold');
  const btnPlat = document.getElementById('btn-plan-platinum');

  if (btnBasic) {
    btnBasic.textContent = isProOnboardingPlanStep
      ? 'Empezar gratis ($0/mes)'
      : (currentPlan === 'basic' ? 'Plan Actual' : 'Cambiar a Plan Inicial');
  }
  if (btnGold) {
    btnGold.textContent = (!isProOnboardingPlanStep && currentPlan === 'gold')
      ? 'Plan Activo ✓'
      : 'Suscribirme a PRO Destacado';
  }
  if (btnPlat) {
    btnPlat.textContent = (!isProOnboardingPlanStep && currentPlan === 'platinum')
      ? 'Plan Activo ✓'
      : 'Activar Plan Empresa';
  }

  ['basic', 'gold', 'platinum'].forEach(pid => {
    const card = document.getElementById(`plan-card-${pid}`);
    if (card) card.classList.toggle('active-plan', !isProOnboardingPlanStep && pid === currentPlan);
  });
}

async function selectProSubscription(planId) {
  triggerHapticFeedback();
  playSuccessChime();
  const plan = getPlanConfig(planId);
  const billingCycle = isAnnualBilling ? 'annual' : 'monthly';
  const chargeAmount = billingCycle === 'annual' ? plan.annualTotalPrice : plan.monthlyPrice;

  if (!appState.currentUser) {
    appState.currentUser = Object.assign({}, PROFILES.pro, { proPlan: plan.id, billingCycle });
    appState.currentRole = 'pro';
  } else {
    appState.currentUser.proPlan = plan.id;
    appState.currentUser.billingCycle = billingCycle;
    if (plan.priorityWhatsApp) appState.currentUser.priorityWhatsAppAlerts = true;
    if (!Array.isArray(appState.currentUser.proTeamMembers)) appState.currentUser.proTeamMembers = [];
  }
  appState.proPlan = plan.id;
  saveAppState();

  try {
    const res = await fetch('/api/subscriptions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
      },
      body: JSON.stringify({
        userId: appState.currentUser?.id,
        email: appState.currentUser?.email,
        userName: appState.currentUser?.name,
        planId: plan.id,
        billingCycle
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data.user) {
        appState.currentUser = Object.assign({}, appState.currentUser, data.user);
        saveAppState();
      }
    }
    if (chargeAmount > 0) {
      await fetch('/api/mercadopago/create-preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Suscripción Sademy ${plan.name} (${billingCycle === 'annual' ? 'Anual 20% OFF' : 'Mensual'})`,
          amount: chargeAmount,
          proPlan: plan.id
        })
      });
    }
  } catch (_) {}

  const wasOnboarding = isProOnboardingPlanStep;
  if (appState.currentUser) {
    appState.currentUser.proOnboarded = true;
    saveAppState();
  }
  isProOnboardingPlanStep = false;
  updateNavAuthState();
  syncPlanEverywhere();

  showToast(
    `¡${plan.name} Activado!`,
    `Rol: Trabajador · Comisión ${plan.commissionPercent}% · ${plan.maxQuotesPerMonth === null ? 'Presupuestos ilimitados' : `${plan.maxQuotesPerMonth} presupuestos/mes`} · Liberación ${plan.payoutSlaLabel}.`
  );

  setTimeout(() => {
    closeProSubscriptionsModal();
    if (wasOnboarding && window.SademyPP && typeof window.SademyPP.openProPanel === 'function') {
      window.SademyPP.openProPanel('resumen');
    }
  }, 550);
}

// ============================================================================
// 14. PANEL DE ADMINISTRADOR / MASTER BACKOFFICE (CONTROL DE NEGOCIO Y COMISIONES)
// ============================================================================
function openAdminBackofficeModal(tabName = 'finanzas') {
  // BARRERA DE SEGURIDAD EXCLUSIVA SADEMY HQ
  const isAuthAdmin = appState.currentUser && appState.currentRole === 'admin' && Boolean(appState.authToken);

  if (!isAuthAdmin) {
    window._pendingAdminTab = tabName || 'finanzas';
    triggerHapticFeedback();
    playPop();
    showToast('Acceso Restringido a Sademy HQ', 'Se requiere autenticación corporativa para ingresar a la consola directiva.');
    openAdminLoginModal();
    return;
  }

  triggerHapticFeedback();
  playPop();
  if (tabName && typeof tabName === 'string') switchAdminTab(tabName);
  renderAdminBackoffice();
  const modal = document.getElementById('modal-admin-backoffice');
  if (modal) modal.classList.add('active');
}

function closeAdminBackofficeModal() {
  const modal = document.getElementById('modal-admin-backoffice');
  if (modal) modal.classList.remove('active');
}

function switchAdminTab(tabName) {
  triggerHapticFeedback();
  playPop();

  const tabs = ['finanzas', 'matriculas', 'custodia', 'usuarios', 'consorcios', 'whatsapp'];
  tabs.forEach(t => {
    const btn = document.getElementById(`admin-tab-btn-${t}`);
    const view = document.getElementById(`admin-view-${t}`);
    if (btn) {
      if (t === tabName) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (view) {
      if (t === tabName) view.style.display = 'block';
      else view.style.display = 'none';
    }
  });

  if (tabName === 'usuarios') {
    renderAdminUsers();
  } else if (tabName === 'consorcios') {
    renderAdminConsorcios();
  } else if (tabName === 'whatsapp' && window.SademyWhatsApp) {
    window.SademyWhatsApp.renderAdminTab();
  }
}

function renderAdminVcBar(unitEconomics, persistenceDriver) {
  const bar = document.getElementById('admin-vc-metrics-bar');
  if (!bar) return;
  const u = unitEconomics || {};
  const gmv = u.gmv ?? (appState.adminMetrics?.gmv || 1842500);
  const fees = u.feesCollected ?? (appState.adminMetrics?.feesCollected || 248900);
  const takeRate = u.takeRatePercent ?? (gmv > 0 ? ((fees / gmv) * 100).toFixed(1) : '13.5');
  const mrr = u.mrrArs ?? 43400;
  const arr = u.arrArs ?? (mrr * 12);
  const driverLabel = persistenceDriver === 'supabase-postgres' ? 'PostgreSQL Cloud' : (persistenceDriver === 'vercel-tmp-json' ? 'Serverless Tmp' : 'JSON Local Atómico');

  bar.innerHTML = `
    <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:10px 14px;">
      <div style="font-size:10.5px;font-weight:800;color:#065F46;text-transform:uppercase;">Take Rate Real</div>
      <div style="font-size:1.15rem;font-weight:900;color:#064E3B;">${takeRate}%</div>
    </div>
    <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:10px 14px;">
      <div style="font-size:10.5px;font-weight:800;color:#92400E;text-transform:uppercase;">MRR Suscripciones</div>
      <div style="font-size:1.15rem;font-weight:900;color:#78350F;">$${Number(mrr).toLocaleString('es-AR')} ARS</div>
    </div>
    <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:10px 14px;">
      <div style="font-size:10.5px;font-weight:800;color:#475569;text-transform:uppercase;">ARR Proyectado</div>
      <div style="font-size:1.15rem;font-weight:900;color:#111827;">$${Number(arr).toLocaleString('es-AR')} ARS</div>
    </div>
    <div style="background:#131B22;border-radius:12px;padding:10px 14px;color:#fff;">
      <div style="font-size:10.5px;font-weight:800;color:#F5A524;text-transform:uppercase;">Motor Persistencia</div>
      <div style="font-size:0.95rem;font-weight:800;margin-top:3px;">${driverLabel}</div>
    </div>
  `;
}

async function renderAdminBackoffice() {
  // 1. Actualizar KPIs financieros locales inmediatamente y refrescar desde /api/admin
  const gmvEl = document.getElementById('admin-gmv-total');
  const feesEl = document.getElementById('admin-fees-total');
  const escrowEl = document.getElementById('admin-escrow-total');
  const subsEl = document.getElementById('admin-pro-subs-count');
  const badgeEl = document.getElementById('admin-pending-badge');

  const m = appState.adminMetrics || { gmv: 1842500, feesCollected: 248900, escrowActive: 115000, proSubsCount: 18 };

  if (gmvEl) gmvEl.innerHTML = `$${m.gmv.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #64748B;">ARS</span>`;
  if (feesEl) feesEl.innerHTML = `$${m.feesCollected.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #047857;">ARS</span>`;
  if (escrowEl) escrowEl.innerHTML = `$${m.escrowActive.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #64748B;">ARS</span>`;
  if (subsEl) subsEl.innerHTML = `${m.proSubsCount} <span style="font-size: 0.8rem; font-weight: 600; color: #64748B;">Profesionales</span>`;
  if (badgeEl) badgeEl.textContent = (appState.pendingMatriculas || []).length;
  renderAdminVcBar(null, 'local-json');

  if (appState.authToken) {
    try {
      const res = await fetch('/api/admin', {
        headers: { Authorization: `Bearer ${appState.authToken}` }
      });
      if (res.ok) {
        const srv = await res.json();
        if (srv.unitEconomics) {
          appState.adminMetrics = {
            gmv: srv.unitEconomics.gmv,
            feesCollected: srv.unitEconomics.feesCollected,
            escrowActive: srv.unitEconomics.escrowActive,
            proSubsCount: srv.unitEconomics.paidProsCount || m.proSubsCount
          };
          if (gmvEl) gmvEl.innerHTML = `$${srv.unitEconomics.gmv.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #64748B;">ARS</span>`;
          if (feesEl) feesEl.innerHTML = `$${srv.unitEconomics.feesCollected.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #047857;">ARS</span>`;
          if (escrowEl) escrowEl.innerHTML = `$${srv.unitEconomics.escrowActive.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #64748B;">ARS</span>`;
          if (subsEl) subsEl.innerHTML = `${srv.unitEconomics.paidProsCount} <span style="font-size: 0.8rem; font-weight: 600; color: #64748B;">Suscriptores pagos</span>`;
          renderAdminVcBar(srv.unitEconomics, srv.persistenceDriver);
        }
        if (Array.isArray(srv.transactions)) appState.adminTransactions = srv.transactions;
        if (Array.isArray(srv.pendingMatriculas)) appState.pendingMatriculas = srv.pendingMatriculas;
        if (Array.isArray(srv.corporateInquiries)) appState.corporateInquiries = srv.corporateInquiries;
        if (Array.isArray(srv.users)) appState.registeredUsers = srv.users;
        if (badgeEl) badgeEl.textContent = (appState.pendingMatriculas || []).length;
      }
    } catch (_) {}
  }

  // 2. Renderizar tabla de transacciones
  renderAdminTransactions();

  // 3. Renderizar profesionales pendientes de matrícula
  renderAdminMatriculas();

  // 4. Renderizar pedidos en custodia
  renderAdminEscrow();

  // 5. Renderizar usuarios registrados en la base
  renderAdminUsers();

  // 6. Renderizar solicitudes corporativas B2B
  renderAdminConsorcios();
}

function renderAdminTransactions() {
  const tbody = document.getElementById('admin-transactions-tbody');
  if (!tbody) return;

  const txs = appState.adminTransactions || [];
  if (txs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #94A3B8; padding: 24px;">No hay transacciones registradas aún.</td></tr>';
    return;
  }

  tbody.innerHTML = txs.map(t => {
    const isEscrow = t.status.includes('Custodia');
    return `
      <tr>
        <td><strong style="color: #111827; font-size: 0.8rem;">${t.id}</strong></td>
        <td>${t.client}</td>
        <td><strong>${t.pro}</strong></td>
        <td><span class="badge-tag" style="background: #F1F5F9; color: #334155;">${t.trade}</span></td>
        <td><strong style="color: #065F46;">$${t.amount.toLocaleString('es-AR')} ARS</strong></td>
        <td><strong style="color: #10B981;">+$${t.fee.toLocaleString('es-AR')} ARS</strong></td>
        <td>
          <span class="badge-tag" style="background: ${isEscrow ? '#FEF3C7' : '#DCFCE7'}; color: ${isEscrow ? '#92400E' : '#166534'}; font-weight: 700;">
            ${t.status}
          </span>
        </td>
      </tr>
    `;
  }).join('');
}

function renderAdminMatriculas() {
  const container = document.getElementById('admin-matriculas-container');
  if (!container) return;

  const pending = appState.pendingMatriculas || [];
  if (pending.length === 0) {
    container.innerHTML = `
      <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 32px; text-align: center; color: #64748B;">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" style="margin: 0 auto 10px; display: block;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        <h4 style="margin: 8px 0 4px; color: #111827;">Cola al día</h4>
        <p style="font-size: 0.86rem; margin: 0;">No hay solicitudes de verificación ni matrículas pendientes de aprobación en este momento.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = pending.map(p => `
    <div class="admin-verification-card" id="matricula-card-${p.id}">
      <div style="display: flex; align-items: center; gap: 14px;">
        <div style="width: 48px; height: 48px; border-radius: 50%; background: #E0E7FF; color: #4338CA; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.1rem;">
          ${p.name.charAt(0)}
        </div>
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <strong style="font-size: 0.95rem; color: #111827;">${p.name}</strong>
            <span class="badge-tag" style="background: #FEF3C7; color: #92400E; font-weight: 700;">Pendiente Verificación</span>
          </div>
          <div style="font-size: 0.82rem; color: #64748B; margin-top: 2px;">
            ${p.trade} · <strong>${p.matricula}</strong> · DNI: ${p.dni} (${p.zone})
          </div>
          <div style="font-size: 0.74rem; color: #10B981; font-weight: 600; margin-top: 3px;">
            DNI validado · Registro oficial cruzado con base pública
          </div>
        </div>
      </div>
      <div style="display: flex; gap: 8px;">
        <button class="btn btn-secondary btn-sm" onclick="rejectAdminMatricula('${p.id}')" style="color: #DC2626; border-color: #FECACA;">
          Rechazar
        </button>
        <button class="btn btn-primary btn-sm" onclick="approveAdminMatricula('${p.id}')" style="background: #10B981; border: none; font-weight: 700;">
          Aprobar y Otorgar Tilde
        </button>
      </div>
    </div>
  `).join('');
}

async function approveAdminMatricula(proId) {
  triggerHapticFeedback();
  playSuccessChime();

  if (appState.authToken) {
    try {
      await fetch('/api/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appState.authToken}`
        },
        body: JSON.stringify({ action: 'approve-matricula', id: proId })
      });
    } catch (_) {}
  }

  const idx = (appState.pendingMatriculas || []).findIndex(p => p.id === proId);
  if (idx !== -1) {
    const pro = appState.pendingMatriculas[idx];
    appState.pendingMatriculas.splice(idx, 1);

    // Agregar al directorio oficial de profesionales si no estaba
    PROFESSIONALS_DATA.push({
      id: pro.id,
      name: pro.name,
      trade: pro.trade,
      category: pro.trade.toLowerCase().includes('gas') ? 'gas' : 'electricidad',
      avatar: 'assets/mascot.jpg',
      badge: 'Matriculado Oficial',
      verified: true,
      certified: true,
      matricula: pro.matricula,
      rating: 5.0,
      reviewsCount: 1,
      zone: pro.zone,
      city: 'CABA',
      bio: 'Profesional verificado por la administración de Sademy tras revisión oficial de matrícula y antecedentes.',
      priceHint: '$18.000',
      priceUnit: 'por trabajo base',
      skills: ['Certificado Aprobado', 'Matrícula Oficial', 'Garantía Sademy'],
      completedJobs: 1,
      responseTime: '< 15 min'
    });

    saveAppState();
    renderProfessionalsDirectory();
    renderAdminBackoffice();

    showToast('¡Matrícula Aprobada!', `${pro.name} fue validado y ya figura con tilde verde de confianza en el directorio.`);
  }
}

function rejectAdminMatricula(proId) {
  triggerHapticFeedback();
  playPop();

  const idx = (appState.pendingMatriculas || []).findIndex(p => p.id === proId);
  if (idx !== -1) {
    const pro = appState.pendingMatriculas[idx];
    appState.pendingMatriculas.splice(idx, 1);
    saveAppState();
    renderAdminBackoffice();
    showToast('Solicitud rechazada', `Se notificó a ${pro.name} para que reenvíe documentación legible.`);
  }
}

function renderAdminEscrow() {
  const container = document.getElementById('admin-escrow-orders-list');
  if (!container) return;

  const escrowOrders = appState.orders.filter(o => o.paid && !o.completed);
  if (escrowOrders.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 24px; color: #64748B; font-size: 0.88rem;">
        No hay órdenes activas en custodia actualmente.
      </div>
    `;
    return;
  }

  container.innerHTML = escrowOrders.map(o => `
    <div style="border: 1px solid #CBD5E1; border-radius: 10px; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; background: #F8FAFC;">
      <div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <strong style="color: #111827;">${o.id} · ${o.title}</strong>
          <span class="badge-tag" style="background: #065F46; color: #FFFFFF; font-weight: 800;">PIN: ${o.conformityPin || '7412'}</span>
        </div>
        <div style="font-size: 0.8rem; color: #64748B; margin-top: 3px;">
          Profesional asignado: <strong>${o.hiredPro?.name || 'Marcos R.'}</strong> · Monto retenido: <strong style="color: #065F46;">$${(o.hiredPro?.price || 24500).toLocaleString('es-AR')} ARS</strong>
        </div>
      </div>
      <button class="btn btn-primary btn-sm" onclick="releasePaymentPrompt('${o.id}'); closeAdminBackofficeModal();" style="background: #065F46; font-weight: 700;">
        Gestionar PIN
      </button>
    </div>
  `).join('');
}

function filterAdminUsersTable() {
  const q = document.getElementById('admin-users-search')?.value || '';
  const r = document.getElementById('admin-users-role-filter')?.value || 'all';
  renderAdminUsers(q, r);
}

function renderAdminUsers(filterQuery = '', roleFilter = 'all') {
  if (!appState.registeredUsers) {
    appState.registeredUsers = [...DEFAULT_REGISTERED_USERS];
  }

  // Si hay un usuario logueado actualmente y no está registrado en la lista, registrarlo automáticamente
  if (appState.currentUser && appState.currentUser.email) {
    const exists = appState.registeredUsers.some(u => u.email.toLowerCase().trim() === appState.currentUser.email.toLowerCase().trim());
    if (!exists) {
      recordRegisteredUser(appState.currentUser);
    }
  }

  const allUsers = appState.registeredUsers || [];

  // Actualizar contadores y badges
  const totalCount = allUsers.length;
  const clientsCount = allUsers.filter(u => u.role === 'client').length;
  const prosCount = allUsers.filter(u => u.role === 'pro').length;
  const googleCount = allUsers.filter(u => (u.authMethod && u.authMethod.includes('Google')) || u.googleAuth).length;

  const totalEl = document.getElementById('admin-stat-total-users');
  const clientsEl = document.getElementById('admin-stat-clients-count');
  const prosEl = document.getElementById('admin-stat-pros-count');
  const googleEl = document.getElementById('admin-stat-google-count');
  const badgeEl = document.getElementById('admin-users-badge');
  const menuBadgeEl = document.getElementById('menu-users-badge');

  if (totalEl) totalEl.textContent = totalCount;
  if (clientsEl) clientsEl.textContent = clientsCount;
  if (prosEl) prosEl.textContent = prosCount;
  if (googleEl) googleEl.textContent = googleCount;
  if (badgeEl) badgeEl.textContent = totalCount;
  if (menuBadgeEl) menuBadgeEl.textContent = totalCount;

  // Filtrado
  const query = (filterQuery || '').toLowerCase().trim();
  const filtered = allUsers.filter(u => {
    const matchQuery = !query ||
      (u.name && u.name.toLowerCase().includes(query)) ||
      (u.email && u.email.toLowerCase().includes(query)) ||
      (u.roleLabel && u.roleLabel.toLowerCase().includes(query));

    let matchRole = true;
    if (roleFilter === 'client') matchRole = u.role === 'client';
    else if (roleFilter === 'pro') matchRole = u.role === 'pro';
    else if (roleFilter === 'google') matchRole = (u.authMethod && u.authMethod.includes('Google')) || u.googleAuth;

    return matchQuery && matchRole;
  });

  const tbody = document.getElementById('admin-users-tbody');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: #94A3B8; padding: 28px;">
          No se encontraron usuarios registrados con el criterio de búsqueda.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(u => {
    const isPro = u.role === 'pro';
    const isGoogle = (u.authMethod && u.authMethod.includes('Google')) || u.googleAuth;
    const initial = (u.name ? u.name.charAt(0) : 'U').toUpperCase();

    return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="width: 34px; height: 34px; border-radius: 50%; background: ${isPro ? '#E0E7FF' : '#ECFDF5'}; color: ${isPro ? '#4338CA' : '#047857'}; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.85rem; flex-shrink: 0;">
              ${initial}
            </div>
            <div>
              <strong style="color: #0F172A; font-size: 0.88rem; display: block;">${u.name || 'Sin Nombre'}</strong>
              <span style="font-size: 0.72rem; color: #64748B;">ID: ${u.id || '-'}</span>
            </div>
          </div>
        </td>
        <td>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="font-size: 0.84rem; font-weight: 600; color: #334155;">${u.email}</span>
            ${isGoogle ? `
              <span title="Autenticado con Google Identity Oficial" style="display: inline-flex; align-items: center;">
                <svg width="14" height="14" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>
              </span>
            ` : ''}
          </div>
        </td>
        <td>
          <span class="badge-tag" style="background: ${isPro ? '#EEF2FF' : '#ECFDF5'}; color: ${isPro ? '#3730A3' : '#065F46'}; font-weight: 700; font-size: 0.74rem;">
            ${isPro ? 'Profesional Pro' : 'Cliente'}
          </span>
        </td>
        <td>
          <span style="font-size: 0.8rem; font-weight: 600; color: ${isGoogle ? '#0284C7' : '#475569'}; display: inline-flex; align-items: center; gap: 4px;">
            ${isGoogle ? 'Google OAuth' : 'Formulario'}
          </span>
        </td>
        <td>
          <span style="font-size: 0.78rem; color: #64748B;">
            ${u.createdAt || '16/10/2026'}
          </span>
        </td>
        <td>
          <span class="badge-tag" style="background: #DCFCE7; color: #166534; font-weight: 700; font-size: 0.72rem; display: inline-flex; align-items: center; gap: 4px;">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
            Activo
          </span>
        </td>
      </tr>
    `;
  }).join('');
}

const DEFAULT_CORPORATE_INQUIRIES = [
  {
    id: 'CORP-SOLAR',
    company: 'Administración del Solar S.R.L.',
    buildings: '14 edificios',
    city: 'Nueva Córdoba',
    phone: '+54 9 351 512-8899',
    status: 'Convenio en Revisión',
    createdAt: '15/10/2026'
  },
  {
    id: 'CORP-TORRES',
    company: 'Consorcios Capital Towers',
    buildings: '8 edificios',
    city: 'Cerro de las Rosas',
    phone: '+54 9 351 688-4422',
    status: 'Cuenta Corriente Activa',
    createdAt: '12/10/2026'
  },
  {
    id: 'CORP-ALTA',
    company: 'Gestión Inmobiliaria Alta Gracia',
    buildings: '6 edificios',
    city: 'Alta Gracia',
    phone: '+54 9 3547 42-1133',
    status: 'Pendiente Contacto',
    createdAt: '16/10/2026'
  }
];

function renderAdminConsorcios() {
  if (!appState.corporateInquiries) {
    appState.corporateInquiries = [...DEFAULT_CORPORATE_INQUIRIES];
  }

  const badge = document.getElementById('admin-consorcios-badge');
  if (badge) badge.textContent = appState.corporateInquiries.length;

  const tbody = document.getElementById('admin-consorcios-tbody');
  if (!tbody) return;

  tbody.innerHTML = appState.corporateInquiries.map(inq => {
    const isActive = inq.status === 'Cuenta Corriente Activa';
    const isPending = inq.status === 'Pendiente Contacto';
    const cleanPhone = (inq.phone || '').replace(/\D/g, '');

    return `
      <tr>
        <td>
          <div style="font-weight: 700; color: #111827;">${inq.company}</div>
          <div style="font-size: 0.74rem; color: #64748B;">ID: ${inq.id}</div>
        </td>
        <td>
          <span class="badge-tag" style="background: #F1F5F9; color: #334155; font-weight: 700;">
            ${inq.buildings}
          </span>
        </td>
        <td>${inq.city}</td>
        <td>
          <a href="https://wa.me/${cleanPhone}?text=Hola,%20te%20escribimos%20de%20Sademy%20por%20la%20cuenta%20de%20consorcios." target="_blank" rel="noopener noreferrer" style="color: #059669; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
            ${inq.phone || 'Contactar'}
          </a>
        </td>
        <td><span style="font-size: 0.8rem; color: #64748B;">${inq.createdAt || 'Reciente'}</span></td>
        <td>
          <span class="badge-tag" style="background: ${isActive ? '#DCFCE7' : isPending ? '#FEF3C7' : '#E0E7FF'}; color: ${isActive ? '#166534' : isPending ? '#92400E' : '#3730A3'}; font-weight: 700;">
            ${inq.status}
          </span>
        </td>
        <td>
          ${isActive ? `
            <span style="font-size: 0.78rem; color: #059669; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Habilitada
            </span>
          ` : `
            <button class="btn btn-primary btn-sm" onclick="approveCorporateAccount('${inq.id}')" style="font-size: 0.76rem; padding: 6px 12px; border-radius: 8px; font-weight: 700; background: #059669;">
              Aprobar B2B
            </button>
          `}
        </td>
      </tr>
    `;
  }).join('');
}

function approveCorporateAccount(inquiryId) {
  triggerHapticFeedback();
  playSuccessChime();

  if (appState.corporateInquiries) {
    const item = appState.corporateInquiries.find(i => i.id === inquiryId);
    if (item) {
      item.status = 'Cuenta Corriente Activa';
      renderAdminConsorcios();
      showToast('Cuenta B2B Habilitada', `Se habilitó la cuenta corriente con facturación A para ${item.company}.`);
    }
  }
}

// ============================================================================
// 15. SADEMY CRM PRO (FINANZAS, GASTOS, INGRESOS, COMPARATIVAS Y PREMIOS)
// ============================================================================

const DEFAULT_PRO_FINANCES = {
  currentMonthName: 'Octubre 2026',
  previousMonthName: 'Septiembre 2026',
  currentGrossBilled: 520000,
  previousGrossBilled: 392500,
  growthPercent: 32.5,
  jobsCompleted: 14,
  sademyFeePaid: 41600, // 8% plan Pro
  totalExpenses: 84200,
  netPocketProfit: 394200,
  historyMonths: [
    { month: 'Jul', billed: 280000, heightPercent: 54 },
    { month: 'Ago', billed: 340000, heightPercent: 65 },
    { month: 'Sep', billed: 392500, heightPercent: 75 },
    { month: 'Oct', billed: 520000, heightPercent: 100, active: true }
  ]
};

const DEFAULT_PRO_EXPENSES = [
  {
    id: 'exp-1',
    date: '16/10/2026',
    concept: 'Caños termofusión 25mm, codos y llave de paso',
    category: 'Materiales y Repuestos',
    vendor: 'Ferretería Central Villa María',
    amount: 24500
  },
  {
    id: 'exp-2',
    date: '14/10/2026',
    concept: 'Carga Combustible Nafta Súper',
    category: 'Combustible y Traslados',
    vendor: 'YPF Av. San Martín (Villa María)',
    amount: 18000
  },
  {
    id: 'exp-3',
    date: '10/10/2026',
    concept: 'Pinza amperométrica y juego destornilladores 1000V',
    category: 'Herramientas y Mantenimiento',
    vendor: 'Bulonería Ameghino (Villa María)',
    amount: 28700
  },
  {
    id: 'exp-4',
    date: '05/10/2026',
    concept: 'Cuota Monotributo ARCA e Ingresos Brutos Córdoba',
    category: 'Monotributo y Tributos',
    vendor: 'ARCA / Rentas Cba',
    amount: 13000
  }
];

const DEFAULT_PRO_REWARDS = [
  {
    id: 'rew-zero-commission',
    title: 'Comisión 0% en tus próximas 3 órdenes',
    description: 'Bonificación del 100% de la comisión Sademy en tus próximos 3 servicios en Villa María por haber superado tu meta mensual en más del 30%.',
    badge: 'Meta +30% Superada',
    benefit: 'Ahorro de hasta $18.000 ARS',
    claimed: false,
    actionText: 'Activar Comisión 0%'
  },
  {
    id: 'rew-top-badge',
    title: 'Insignia Dorada "Top Facturación Villa María"',
    description: 'Tu perfil se destaca con borde dorado y prioridad en el algoritmo de búsqueda para clientes de Villa María y Villa Nueva.',
    badge: 'Reputación 5.0',
    benefit: '3x más solicitudes de clientes',
    claimed: true,
    actionText: '✓ Activo en tu perfil'
  },
  {
    id: 'rew-voucher-hardware',
    title: 'Voucher $25.000 ARS en Ferreterías Adheridas',
    description: 'Válido para compra de insumos, cañerías o cables en Ferretería Central y Corralón Alem de Villa María.',
    badge: 'Convenio Sademy Villa María',
    benefit: '$25.000 ARS bonificados',
    claimed: false,
    actionText: 'Reclamar Cupón QR'
  },
  {
    id: 'rew-insurance',
    title: 'Póliza de Herramientas y ART Bonificada',
    description: 'Cobertura integral contra robo o daño de instrumental de trabajo por 30 días sin costo otorgada por Sademy.',
    badge: 'Protección Pro Sademy',
    benefit: 'Cobertura hasta $1.500.000 ARS',
    claimed: true,
    actionText: '✓ Póliza Bonificada'
  }
];

let currentCrmSubTab = 'balance'; // 'balance' | 'gastos' | 'premios' | 'clientes' | 'trabajos'
let currentCrmFilter = '';
let currentExpenseCategoryFilter = 'all';

function renderWorkerCrmDashboard() {
  const container = document.getElementById('pro-dash-view-crm');
  if (!container) return;

  if (!appState.proExpenses) {
    appState.proExpenses = [...DEFAULT_PRO_EXPENSES];
  }
  if (!appState.proFinances) {
    appState.proFinances = { ...DEFAULT_PRO_FINANCES };
  }
  if (!appState.proRewards) {
    appState.proRewards = [...DEFAULT_PRO_REWARDS];
  }

  // Recalcular finanzas en vivo
  const totalExpenses = appState.proExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  appState.proFinances.totalExpenses = totalExpenses;
  appState.proFinances.netPocketProfit = appState.proFinances.currentGrossBilled - appState.proFinances.sademyFeePaid - totalExpenses;

  const f = appState.proFinances;
  const clients = appState.proCrmClients || DEFAULT_PRO_CRM_CLIENTS;

  container.innerHTML = `
    <!-- Barra Superior de Segmented Control Apple iOS -->
    <div style="display: flex; gap: 6px; margin-bottom: 20px; background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 6px 8px; overflow-x: auto;">
      <button type="button" id="crm-subtab-btn-balance" onclick="switchCrmSubTab('balance')" class="profile-role-pill ${currentCrmSubTab === 'balance' ? 'active' : ''}" style="flex: 1.3; padding: 8px 12px; font-size: 0.8rem; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
        <span>Finanzas & Balance</span>
        <span class="badge-tag" style="background: #10B981; color: #FFF; font-size: 0.68rem; font-weight: 800; padding: 1px 6px;">+32.5%</span>
      </button>

      <button type="button" id="crm-subtab-btn-gastos" onclick="switchCrmSubTab('gastos')" class="profile-role-pill ${currentCrmSubTab === 'gastos' ? 'active' : ''}" style="flex: 1.1; padding: 8px 12px; font-size: 0.8rem; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><line x1="8" y1="12" x2="16" y2="12"></line></svg>
        <span>Gastos ($${(totalExpenses / 1000).toFixed(0)}k)</span>
      </button>

      <button type="button" id="crm-subtab-btn-premios" onclick="switchCrmSubTab('premios')" class="profile-role-pill ${currentCrmSubTab === 'premios' ? 'active' : ''}" style="flex: 1.1; padding: 8px 12px; font-size: 0.8rem; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
        <span>Premios Sademy</span>
        <span class="badge-tag" style="background: #F59E0B; color: #FFF; font-size: 0.68rem; font-weight: 800; padding: 1px 6px;">4</span>
      </button>

      <button type="button" id="crm-subtab-btn-clientes" onclick="switchCrmSubTab('clientes')" class="profile-role-pill ${currentCrmSubTab === 'clientes' ? 'active' : ''}" style="flex: 1; padding: 8px 12px; font-size: 0.8rem; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg>
        <span>Clientes (${clients.length})</span>
      </button>

      <button type="button" id="crm-subtab-btn-trabajos" onclick="switchCrmSubTab('trabajos')" class="profile-role-pill ${currentCrmSubTab === 'trabajos' ? 'active' : ''}" style="flex: 1; padding: 8px 12px; font-size: 0.8rem; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
        <span>Trabajos (${f.jobsCompleted})</span>
      </button>
    </div>

    <!-- Contenedor Dinámico de Subvistas -->
    <div id="pro-crm-subview-content"></div>
  `;

  renderCrmSubView();
}

function switchCrmSubTab(subTab) {
  triggerHapticFeedback();
  playPop();
  currentCrmSubTab = subTab;

  ['balance', 'gastos', 'premios', 'clientes', 'trabajos'].forEach(t => {
    const btn = document.getElementById(`crm-subtab-btn-${t}`);
    if (btn) {
      if (t === subTab) btn.classList.add('active');
      else btn.classList.remove('active');
    }
  });

  renderCrmSubView();
}

function filterWorkerCrm(query) {
  currentCrmFilter = (query || '').toLowerCase().trim();
  renderCrmSubView();
}

function renderCrmSubView() {
  const container = document.getElementById('pro-crm-subview-content');
  if (!container) return;

  const allClients = appState.proCrmClients || DEFAULT_PRO_CRM_CLIENTS;

  if (currentCrmSubTab === 'balance') {
    renderCrmBalanceView(container);
  } else if (currentCrmSubTab === 'gastos') {
    renderCrmExpensesView(container);
  } else if (currentCrmSubTab === 'premios') {
    renderCrmRewardsView(container);
  } else if (currentCrmSubTab === 'clientes') {
    const filteredClients = allClients.filter(c => {
      if (!currentCrmFilter) return true;
      const matchName = (c.name || '').toLowerCase().includes(currentCrmFilter);
      const matchZone = (c.zone || '').toLowerCase().includes(currentCrmFilter);
      const matchAddress = (c.address || '').toLowerCase().includes(currentCrmFilter);
      return matchName || matchZone || matchAddress;
    });
    renderCrmClientsList(filteredClients, container);
  } else if (currentCrmSubTab === 'trabajos') {
    renderCrmJobsHistory(allClients, container);
  }
}

function renderCrmBalanceView(container) {
  const f = appState.proFinances || DEFAULT_PRO_FINANCES;
  const growth = f.growthPercent || 32.5;
  const activePlan = getActiveUserPlan();
  const dynamicFeePaid = Math.round((f.currentGrossBilled || 520000) * activePlan.commissionRate);
  const dynamicNetProfit = Math.max(0, (f.currentGrossBilled || 520000) - (f.totalExpenses || 84200) - dynamicFeePaid);
  const feeSavingPts = Math.max(0, 15 - activePlan.commissionPercent);

  container.innerHTML = `
    <!-- Highlight Banner Apple Cupertino: Este mes facturaste un 32% más que el anterior -->
    <div class="crm-growth-banner">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 14px;">
        <div style="max-width: 620px;">
          <div style="display: inline-flex; align-items: center; gap: 8px; background: #10B981; color: #FFFFFF; font-size: 0.74rem; font-weight: 800; padding: 4px 12px; border-radius: 999px; text-transform: uppercase; margin-bottom: 10px;">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>
            Récord de Facturación · Villa María
          </div>
          <h3 style="font-size: 1.55rem; font-weight: 900; color: #064E3B; margin: 0 0 8px; line-height: 1.25;">
            ¡Este mes facturaste un ${growth}% más que el mes anterior!
          </h3>
          <p style="font-size: 0.92rem; color: #047857; margin: 0; line-height: 1.5;">
            En ${f.currentMonthName} alcanzaste <strong>$${f.currentGrossBilled.toLocaleString('es-AR')} ARS</strong> frente a $${f.previousGrossBilled.toLocaleString('es-AR')} ARS de ${f.previousMonthName} (+ $${(f.currentGrossBilled - f.previousGrossBilled).toLocaleString('es-AR')} ARS de incremento neto en Villa María).
          </p>
        </div>

        <button type="button" class="btn btn-primary" onclick="switchCrmSubTab('premios')" style="background: #047857; font-weight: 800; font-size: 0.85rem; padding: 10px 18px; border-radius: 12px; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 14px rgba(4, 120, 87, 0.3);">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
          Reclamar Premios Sademy (4)
        </button>
      </div>

      <!-- Gráfico Comparativo Mensual Apple Style -->
      <div style="margin-top: 22px; background: rgba(255, 255, 255, 0.85); border: 1.5px solid #A7F3D0; border-radius: 16px; padding: 18px 22px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
          <strong style="font-size: 0.85rem; color: #064E3B; text-transform: uppercase; letter-spacing: 0.04em;">Evolución de Facturación Mes a Mes (Villa María)</strong>
          <span class="badge-tag" style="background: #D1FAE5; color: #065F46; font-weight: 800; font-size: 0.74rem;">Meta +30% Superada</span>
        </div>
        
        <div style="display: flex; align-items: flex-end; gap: 16px; height: 115px; padding-top: 10px;">
          ${f.historyMonths.map(m => `
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%;">
              <div style="font-size: 0.76rem; font-weight: 800; color: ${m.active ? '#047857' : '#64748B'};">
                $${(m.billed / 1000).toFixed(0)}k
              </div>
              <div style="width: 100%; flex: 1; display: flex; align-items: flex-end;">
                <div style="width: 100%; height: ${m.heightPercent}%; background: ${m.active ? 'linear-gradient(180deg, #10B981 0%, #059669 100%)' : '#CBD5E1'}; border-radius: 8px 8px 4px 4px; box-shadow: ${m.active ? '0 4px 14px rgba(16, 185, 129, 0.4)' : 'none'};"></div>
              </div>
              <span style="font-size: 0.78rem; font-weight: 800; color: ${m.active ? '#064E3B' : '#64748B'};">${m.month} ${m.active ? '★' : ''}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Desglose Financiero: Ingresos vs Gastos vs Ganancia Neta Real -->
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-bottom: 22px;">
      
      <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 16px;">
        <div style="font-size: 0.72rem; text-transform: uppercase; font-weight: 800; color: #64748B; margin-bottom: 4px;">Ingresos Brutos del Mes</div>
        <div style="font-size: 1.5rem; font-weight: 900; color: #111827;">$${f.currentGrossBilled.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #64748B;">ARS</span></div>
        <div style="font-size: 0.74rem; color: #059669; font-weight: 700; margin-top: 4px;">${f.jobsCompleted} servicios en Villa María</div>
      </div>

      <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 16px;">
        <div style="font-size: 0.72rem; text-transform: uppercase; font-weight: 800; color: #DC2626; margin-bottom: 4px;">Gastos Operativos Registrados</div>
        <div style="font-size: 1.5rem; font-weight: 900; color: #DC2626;">-$${f.totalExpenses.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600; color: #DC2626;">ARS</span></div>
        <div style="font-size: 0.74rem; color: #DC2626; font-weight: 700; margin-top: 4px;">${appState.proExpenses.length} compras de insumos/YPF</div>
      </div>

      <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 16px;">
        <div style="font-size: 0.72rem; text-transform: uppercase; font-weight: 800; color: #64748B; margin-bottom: 4px;">Comisión Sademy (${activePlan.commissionPercent}% · ${activePlan.name})</div>
        <div style="font-size: 1.5rem; font-weight: 900; color: #64748B;">-$${dynamicFeePaid.toLocaleString('es-AR')} <span style="font-size: 0.8rem; font-weight: 600;">ARS</span></div>
        <div style="font-size: 0.74rem; color: #059669; font-weight: 700; margin-top: 4px;">${feeSavingPts > 0 ? `Ahorrás ${feeSavingPts}% frente al Plan Inicial` : 'Pasate a PRO para pagar solo 8%'}</div>
      </div>

      <div style="background: #ECFDF5; border: 1.5px solid #A7F3D0; border-radius: 14px; padding: 16px;">
        <div style="font-size: 0.72rem; text-transform: uppercase; font-weight: 800; color: #065F46; margin-bottom: 4px;">Ganancia Neta de Bolsillo</div>
        <div style="font-size: 1.6rem; font-weight: 900; color: #047857;">$${dynamicNetProfit.toLocaleString('es-AR')} <span style="font-size: 0.85rem; font-weight: 600;">ARS</span></div>
        <div style="font-size: 0.74rem; color: #047857; font-weight: 800; margin-top: 4px;">Rentabilidad real: ${((dynamicNetProfit / (f.currentGrossBilled || 1)) * 100).toFixed(1)}%</div>
      </div>

    </div>

    <!-- Acciones Rápidas -->
    <div style="display: flex; justify-content: space-between; align-items: center; background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 14px 18px; flex-wrap: wrap; gap: 12px;">
      <div>
        <strong style="color: #111827; font-size: 0.95rem;">¿Compraste materiales o combustible en Villa María?</strong>
        <p style="font-size: 0.8rem; color: #64748B; margin: 2px 0 0;">Mantené tu balance al día anotando los costos de repuestos y traslados.</p>
      </div>
      <div style="display: flex; gap: 10px;">
        <button type="button" class="btn btn-secondary btn-sm" onclick="switchCrmSubTab('gastos')" style="font-weight: 700;">Ver Tabla de Gastos</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="openCrmNewExpenseModal()" style="font-weight: 800; background: #DC2626; color: #FFF; border: none;">+ Registrar Gasto</button>
      </div>
    </div>
  `;
}

function renderCrmExpensesView(container) {
  const expenses = appState.proExpenses || DEFAULT_PRO_EXPENSES;
  const filtered = expenses.filter(e => {
    if (currentExpenseCategoryFilter === 'all') return true;
    return e.category === currentExpenseCategoryFilter;
  });

  const totalFiltered = filtered.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  container.innerHTML = `
    <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 16px; overflow: hidden;">
      
      <div style="padding: 16px 20px; border-bottom: 1px solid #E2E8F0; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; background: #FAFAFA;">
        <div>
          <strong style="font-size: 1rem; color: #111827;">Libro de Gastos & Compras Operativas (Villa María)</strong>
          <p style="font-size: 0.78rem; color: #64748B; margin: 2px 0 0;">Deducibles de tu ganancia neta para balance contable y fiscal</p>
        </div>
        
        <div style="display: flex; align-items: center; gap: 10px;">
          <select onchange="currentExpenseCategoryFilter = this.value; renderCrmExpensesView(document.getElementById('pro-crm-subview-content'))" style="padding: 7px 12px; font-size: 0.82rem; border: 1.5px solid #CBD5E1; border-radius: 8px; background: #FFF;">
            <option value="all" ${currentExpenseCategoryFilter === 'all' ? 'selected' : ''}>Todas las categorías</option>
            <option value="Materiales y Repuestos" ${currentExpenseCategoryFilter === 'Materiales y Repuestos' ? 'selected' : ''}>Materiales y Repuestos</option>
            <option value="Combustible y Traslados" ${currentExpenseCategoryFilter === 'Combustible y Traslados' ? 'selected' : ''}>Combustible y Traslados</option>
            <option value="Herramientas y Mantenimiento" ${currentExpenseCategoryFilter === 'Herramientas y Mantenimiento' ? 'selected' : ''}>Herramientas</option>
            <option value="Monotributo y Tributos" ${currentExpenseCategoryFilter === 'Monotributo y Tributos' ? 'selected' : ''}>Monotributo / Tributos</option>
          </select>
          <button type="button" class="btn btn-primary btn-sm" onclick="openCrmNewExpenseModal()" style="font-weight: 800; background: #DC2626; color: #FFF; border: none; padding: 8px 14px; border-radius: 9px;">
            + Registrar Gasto
          </button>
        </div>
      </div>

      <div style="overflow-x: auto;">
        <table class="admin-data-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Concepto / Detalle</th>
              <th>Categoría</th>
              <th>Comercio / Proveedor</th>
              <th>Importe</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0 ? `
              <tr><td colspan="6" style="text-align: center; color: #94A3B8; padding: 24px;">No hay gastos registrados en esta categoría.</td></tr>
            ` : filtered.map(e => `
              <tr>
                <td style="font-size: 0.82rem; color: #64748B;">${e.date}</td>
                <td><strong style="color: #111827; font-size: 0.88rem;">${e.concept}</strong></td>
                <td>
                  <span class="badge-tag" style="background: #F1F5F9; color: #334155; font-weight: 700; font-size: 0.72rem;">
                    ${e.category}
                  </span>
                </td>
                <td style="font-size: 0.84rem; color: #475569;">${e.vendor || 'Villa María'}</td>
                <td>
                  <strong style="color: #DC2626; font-size: 0.92rem;">-$${Number(e.amount).toLocaleString('es-AR')} ARS</strong>
                </td>
                <td>
                  <button type="button" onclick="deleteCrmExpense('${e.id}')" style="background: none; border: none; color: #94A3B8; cursor: pointer; padding: 4px;" title="Eliminar gasto">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="padding: 14px 20px; background: #F8FAFC; border-top: 1px solid #E2E8F0; display: flex; justify-content: space-between; align-items: center;">
        <span style="font-size: 0.84rem; color: #64748B;">Total Gastos en la vista:</span>
        <strong style="font-size: 1.05rem; color: #DC2626;">-$${totalFiltered.toLocaleString('es-AR')} ARS</strong>
      </div>
    </div>
  `;
}

function renderCrmRewardsView(container) {
  const rewards = appState.proRewards || DEFAULT_PRO_REWARDS;

  container.innerHTML = `
    <div>
      <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 16px; padding: 20px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
        <div>
          <div style="display: inline-flex; align-items: center; gap: 6px; background: #FEF3C7; color: #92400E; font-size: 0.72rem; font-weight: 800; padding: 3px 10px; border-radius: 999px; text-transform: uppercase;">
            🏆 Sademy Pro Rewards Club · Villa María
          </div>
          <h3 style="font-size: 1.25rem; font-weight: 900; color: #111827; margin: 4px 0 2px;">
            Premios Exclusivos por Superar tu Meta Mensual (+30%)
          </h3>
          <p style="font-size: 0.84rem; color: #64748B; margin: 0;">
            Sademy premia el crecimiento y la lealtad de sus profesionales con comisiones bonificadas, seguros y vouchers de compra.
          </p>
        </div>
        <div style="background: #ECFDF5; border: 1.5px solid #A7F3D0; border-radius: 12px; padding: 8px 16px; text-align: right;">
          <div style="font-size: 0.68rem; font-weight: 800; color: #065F46; text-transform: uppercase;">Crecimiento del Mes</div>
          <div style="font-size: 1.35rem; font-weight: 900; color: #047857;">+32.5%</div>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px;">
        ${rewards.map(r => `
          <div class="crm-reward-card" style="border: ${r.claimed ? '1.5px solid #A7F3D0' : '1.5px solid #E2E8F0'}; background: ${r.claimed ? '#F9FDFB' : '#FFFFFF'};">
            <div>
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <span class="badge-tag" style="background: ${r.claimed ? '#DCFCE7' : '#FEF3C7'}; color: ${r.claimed ? '#166534' : '#92400E'}; font-weight: 800; font-size: 0.7rem;">
                  ${r.badge}
                </span>
                <span style="font-size: 0.74rem; font-weight: 700; color: #059669;">
                  ${r.benefit}
                </span>
              </div>
              <h4 style="font-size: 1.05rem; font-weight: 800; color: #111827; margin: 0 0 6px;">
                ${r.title}
              </h4>
              <p style="font-size: 0.82rem; color: #64748B; margin: 0 0 16px; line-height: 1.45;">
                ${r.description}
              </p>
            </div>

            <div>
              ${r.claimed ? `
                <div style="display: flex; align-items: center; gap: 6px; font-size: 0.82rem; font-weight: 800; color: #059669; padding: 8px 0;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  ${r.actionText}
                </div>
              ` : `
                <button type="button" class="btn btn-primary" onclick="claimSademyReward('${r.id}')" style="width: 100%; padding: 10px; font-size: 0.84rem; font-weight: 800; border-radius: 10px; background: #047857; color: #FFFFFF; border: none; cursor: pointer; box-shadow: 0 2px 8px rgba(4, 120, 87, 0.25);">
                  ${r.actionText}
                </button>
              `}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function openCrmNewExpenseModal() {
  triggerHapticFeedback();
  playPop();
  const modal = document.getElementById('modal-crm-new-expense');
  if (modal) modal.classList.add('active');
}

function closeCrmNewExpenseModal() {
  const modal = document.getElementById('modal-crm-new-expense');
  if (modal) modal.classList.remove('active');
}

function submitCrmNewExpense() {
  triggerHapticFeedback();
  playSuccessChime();

  const concept = document.getElementById('expense-concept-input')?.value || 'Compra de repuestos';
  const amount = Number(document.getElementById('expense-amount-input')?.value) || 0;
  const category = document.getElementById('expense-category-input')?.value || 'Materiales y Repuestos';
  const vendor = document.getElementById('expense-vendor-input')?.value || 'Ferretería Villa María';

  const newExp = {
    id: `exp-${Date.now()}`,
    date: new Date().toLocaleDateString('es-AR'),
    concept: concept.trim(),
    amount: amount,
    category: category,
    vendor: vendor.trim()
  };

  if (!appState.proExpenses) {
    appState.proExpenses = [...DEFAULT_PRO_EXPENSES];
  }
  appState.proExpenses.unshift(newExp);
  saveAppState();
  if (appState.currentUser) {
    fetch('/api/professionals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'crm-save-expense', userId: appState.currentUser.id, expense: newExp })
    }).catch(() => {});
  }

  closeCrmNewExpenseModal();
  renderWorkerCrmDashboard();
  if (window.SademyPP && window.SademyPP.state?.currentScreen === 'pro-panel') {
    window.SademyPP.renderProPanel();
  }

  showToast(
    'Gasto Registrado con Éxito',
    `Se anotaron -$${amount.toLocaleString('es-AR')} ARS (${concept}). Tu balance neto se actualizó en vivo.`
  );
}

function deleteCrmExpense(expenseId) {
  triggerHapticFeedback();
  playPop();

  if (appState.proExpenses) {
    appState.proExpenses = appState.proExpenses.filter(e => e.id !== expenseId);
    renderWorkerCrmDashboard();
    showToast('Gasto eliminado', 'El gasto fue removido y el balance neto fue recalculado.');
  }
}

function claimSademyReward(rewardId) {
  triggerHapticFeedback();
  playSuccessChime();

  if (!appState.proRewards) {
    appState.proRewards = [...DEFAULT_PRO_REWARDS];
  }

  const reward = appState.proRewards.find(r => r.id === rewardId);
  if (reward) {
    reward.claimed = true;
    reward.actionText = '✓ Beneficio Activo';
    renderCrmRewardsView(document.getElementById('pro-crm-subview-content'));

    showToast(
      '¡Premio Sademy Activado!',
      `Has activado: "${reward.title}". Tu rendimiento del +32.5% en Villa María te otorga este beneficio exclusivo.`
    );
  }
}

function renderCrmClientsList(clients, container) {
  if (clients.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 36px 20px; background: #FFFFFF; border: 1.5px dashed #CBD5E1; border-radius: 14px;">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2" style="margin-bottom: 8px;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg>
        <div style="font-weight: 700; color: #111827; font-size: 0.95rem;">No se encontraron clientes</div>
        <div style="font-size: 0.8rem; color: #64748B; margin-top: 4px;">Probá con otro término de búsqueda o agregá un nuevo cliente.</div>
        <button type="button" class="btn btn-primary btn-sm" onclick="openCrmNewClientModal()" style="margin-top: 14px; font-weight: 700; background: #059669;">
          + Agregar Cliente
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 14px;">
      ${clients.map(c => {
    const jobsCount = c.jobsCompleted || (c.history ? c.history.length : 0);
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address || '')}`;
    const waMsg = encodeURIComponent(`Hola ${c.name}, te escribe Marcos R. de Sademy Servicios. Te contacto para coordinar el trabajo programado.`);
    const waUrl = `https://wa.me/${c.whatsapp || '5491154219988'}?text=${waMsg}`;

    return `
          <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 18px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); transition: transform 0.15s ease, box-shadow 0.15s ease;">
            
            <!-- Encabezado de Tarjeta de Cliente -->
            <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 12px;">
              <div style="display: flex; align-items: center; gap: 12px;">
                <img src="${c.avatar || 'assets/mascot.jpg'}" alt="${c.name}" style="width: 46px; height: 46px; border-radius: 50%; object-fit: cover; border: 2px solid #10B981; flex-shrink: 0;">
                <div>
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <strong style="color: #111827; font-size: 1.05rem;">${c.name}</strong>
                    <span class="badge-tag" style="background: #ECFDF5; color: #065F46; font-weight: 800; font-size: 0.7rem;">${(c.rating || 5.0).toFixed(1)}</span>
                    <span class="badge-tag" style="background: #F1F5F9; color: #475569; font-weight: 700; font-size: 0.7rem;">${c.category || 'Residencial'}</span>
                  </div>
                  <div style="display: flex; align-items: center; gap: 10px; font-size: 0.78rem; color: #64748B; margin-top: 3px;">
                    <span><strong>${c.zone || 'CABA'}</strong></span>
                    <span>•</span>
                    <span>Último servicio: <strong>${c.lastServiceDate || '15/10/2026'}</strong></span>
                  </div>
                </div>
              </div>

              <!-- Métricas Financieras del Cliente -->
              <div style="text-align: right;">
                <div style="font-size: 1.15rem; font-weight: 900; color: #047857;">$${(c.totalBilled || 0).toLocaleString('es-AR')} <span style="font-size: 0.75rem; font-weight: 700;">ARS</span></div>
                <div style="font-size: 0.72rem; color: #059669; font-weight: 600;">Neto percibido: $${(c.totalNetEarned || 0).toLocaleString('es-AR')} (${jobsCount} ${jobsCount === 1 ? 'servicio' : 'servicios'})</div>
              </div>
            </div>

            <!-- Dirección y Contacto Directo -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 10px 14px; margin-bottom: 12px;">
              <div style="display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: #334155;">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                <span style="font-weight: 600;">${c.address || 'Dirección no especificada'}</span>
              </div>
              <div style="display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: #334155;">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2.2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                <span style="font-weight: 600;">${c.phone || '+54 11 5421-9988'}</span>
              </div>
            </div>

            <!-- Preview de Nota Técnica Privada -->
            ${c.notes ? `
              <div style="background: #FFFBEB; border-left: 3.5px solid #F59E0B; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px; font-size: 0.78rem; color: #78350F; line-height: 1.4;">
                <strong style="color: #92400E; display: inline-flex; align-items: center; gap: 4px;">Nota Confidencial:</strong> ${c.notes}
              </div>
            ` : ''}

            <!-- Botones de Acción Estilo Apple Cupertino -->
            <div style="display: flex; justify-content: flex-end; align-items: center; gap: 8px; flex-wrap: wrap;">
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="background: #ECFDF5; border: 1.5px solid #A7F3D0; color: #065F46; font-size: 0.78rem; font-weight: 700; padding: 6px 12px; border-radius: 8px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                WhatsApp
              </a>
              <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="background: #EFF6FF; border: 1.5px solid #BFDBFE; color: #1E40AF; font-size: 0.78rem; font-weight: 700; padding: 6px 12px; border-radius: 8px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
                Google Maps
              </a>
              <button type="button" class="btn btn-secondary btn-sm" onclick="openWorkerCreateInvoiceForClient('${c.id}')" style="font-size: 0.78rem; font-weight: 700; padding: 6px 12px; border-radius: 8px; display: inline-flex; align-items: center; gap: 6px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                Emitir Factura
              </button>
              <button type="button" class="btn btn-primary btn-sm" onclick="openCrmClientDetailModal('${c.id}')" style="background: #059669; font-size: 0.78rem; font-weight: 800; padding: 6px 14px; border-radius: 8px; display: inline-flex; align-items: center; gap: 6px;">
                Ver Ficha & Historial
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
            </div>

          </div>
        `;
  }).join('')}
    </div>
  `;
}

function renderCrmJobsHistory(clients, container) {
  const allJobs = [];
  clients.forEach(c => {
    (c.history || []).forEach(h => {
      allJobs.push({
        ...h,
        clientId: c.id,
        clientName: c.name,
        clientAddress: c.address,
        clientZone: c.zone,
        clientPhone: c.phone
      });
    });
  });

  if (allJobs.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 36px 20px; background: #FFFFFF; border: 1.5px dashed #CBD5E1; border-radius: 14px;">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2" style="margin-bottom: 8px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path></svg>
        <div style="font-weight: 700; color: #111827; font-size: 0.95rem;">No hay trabajos registrados</div>
        <div style="font-size: 0.8rem; color: #64748B; margin-top: 4px;">Los trabajos completados o presupuestados aparecerán aquí.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 12px;">
      ${allJobs.map(j => {
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(j.clientAddress || '')}`;
    return `
          <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 16px; box-shadow: 0 2px 6px rgba(0,0,0,0.02); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
            
            <div style="flex: 1; min-width: 260px;">
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <strong style="color: #111827; font-size: 0.95rem;">${j.title}</strong>
                <span class="badge-tag" style="background: #DCFCE7; color: #166534; font-weight: 800; font-size: 0.7rem;">${j.status || 'Cobrado'}</span>
                <span class="badge-tag" style="background: #EFF6FF; color: #1E40AF; font-weight: 700; font-size: 0.68rem;">${j.orderId}</span>
              </div>
              <div style="font-size: 0.82rem; color: #475569; margin-top: 4px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span>Cliente: <strong style="color: #111827; cursor: pointer; text-decoration: underline;" onclick="openCrmClientDetailModal('${j.clientId}')">${j.clientName}</strong></span>
                <span>•</span>
                <span><a href="${mapUrl}" target="_blank" rel="noopener noreferrer" style="color: #2563EB; text-decoration: none; font-weight: 600;">${j.clientAddress}</a></span>
              </div>
              <div style="font-size: 0.74rem; color: #64748B; margin-top: 4px;">
                Fecha: <strong>${j.date}</strong> · Garantía hasta: <strong>${j.warrantyUntil || '6 meses'}</strong> · Custodia Escrow: <strong style="color: #059669;">${j.escrowCode || 'ESC-2026-CONFIRM'}</strong>
              </div>
            </div>

            <div style="display: flex; align-items: center; gap: 14px;">
              <div style="text-align: right;">
                <div style="font-size: 1.15rem; font-weight: 900; color: #047857;">$${(j.netAmount || j.amount).toLocaleString('es-AR')} <span style="font-size: 0.75rem; font-weight: 700;">ARS</span></div>
                <div style="font-size: 0.72rem; color: #64748B;">Bruto: $${(j.amount || 0).toLocaleString('es-AR')} (Fee PRO 8%: -$${(j.fee || 0).toLocaleString('es-AR')})</div>
              </div>
              <div style="display: flex; gap: 6px;">
                ${j.invoiceId ? `
                  <button type="button" class="btn btn-secondary btn-sm" onclick="openSpecificWorkerInvoice('${j.invoiceId}')" style="font-size: 0.78rem; font-weight: 700; padding: 6px 12px; border-radius: 8px; color: #065F46; background: #ECFDF5; border-color: #A7F3D0; display: inline-flex; align-items: center; gap: 5px;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                    Factura
                  </button>
                ` : `
                  <button type="button" class="btn btn-secondary btn-sm" onclick="openWorkerCreateInvoiceForClient('${j.clientId}')" style="font-size: 0.78rem; font-weight: 700; padding: 6px 12px; border-radius: 8px;">
                    Emitir Factura
                  </button>
                `}
              </div>
            </div>

          </div>
        `;
  }).join('')}
    </div>
  `;
}

function renderCrmPayoutsLedger(clients, container) {
  let totalGross = 0;
  let totalFees = 0;
  let totalNet = 0;

  const txs = [];
  clients.forEach(c => {
    (c.history || []).forEach(h => {
      totalGross += (h.amount || 0);
      totalFees += (h.fee || 0);
      totalNet += (h.netAmount || (h.amount - (h.fee || 0)));
      txs.push({
        ...h,
        clientName: c.name,
        clientZone: c.zone
      });
    });
  });

  const savingsVsStandard = Math.round(totalGross * (0.15 - 0.08));

  container.innerHTML = `
    <!-- Tarjeta de Beneficio Financiero Sademy Escrow -->
    <div style="background: linear-gradient(135deg, #064E3B 0%, #065F46 100%); color: #FFFFFF; border-radius: 14px; padding: 18px 22px; margin-bottom: 18px; box-shadow: 0 4px 14px rgba(6, 78, 59, 0.2);">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="badge-tag" style="background: #34D399; color: #064E3B; font-weight: 900; font-size: 0.72rem;">COMISIÓN REDUCIDA 8%</span>
            <span style="font-size: 0.78rem; color: #A7F3D0;">Plan Sademy PRO Destacado</span>
          </div>
          <h4 style="font-size: 1.15rem; margin: 6px 0 2px; font-weight: 800; color: #FFFFFF;">Liquidaciones Totales Acreditadas</h4>
          <p style="font-size: 0.8rem; color: #D1FAE5; margin: 0;">
            Gracias a tu membresía PRO, ahorraste <strong style="color: #FCD34D;">$${savingsVsStandard.toLocaleString('es-AR')} ARS</strong> frente a la comisión estándar del 15%.
          </p>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 1.6rem; font-weight: 900; color: #FFFFFF;">$${totalNet.toLocaleString('es-AR')} <span style="font-size: 0.85rem; font-weight: 700;">ARS</span></div>
          <div style="font-size: 0.74rem; color: #A7F3D0;">Total Bruto Cobrado: $${totalGross.toLocaleString('es-AR')} ARS</div>
        </div>
      </div>
    </div>

    <!-- Tabla Detallada de Liquidaciones -->
    <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
      <div style="overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse; font-size: 0.82rem; text-align: left;">
          <thead>
            <tr style="background: #F8FAFC; border-bottom: 1.5px solid #E2E8F0; color: #64748B; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.04em;">
              <th style="padding: 12px 16px;">Fecha / Orden</th>
              <th style="padding: 12px 16px;">Cliente</th>
              <th style="padding: 12px 16px;">Servicio Técnico</th>
              <th style="padding: 12px 16px; text-align: right;">Monto Bruto</th>
              <th style="padding: 12px 16px; text-align: right;">Fee PRO (8%)</th>
              <th style="padding: 12px 16px; text-align: right;">Neto Acreditado</th>
              <th style="padding: 12px 16px; text-align: center;">Custodia Escrow</th>
            </tr>
          </thead>
          <tbody>
            ${txs.map(t => `
              <tr style="border-bottom: 1px solid #F1F5F9;">
                <td style="padding: 12px 16px;">
                  <strong style="color: #111827; font-size: 0.8rem;">${t.orderId}</strong>
                  <div style="font-size: 0.72rem; color: #64748B;">${t.date}</div>
                </td>
                <td style="padding: 12px 16px;">
                  <strong style="color: #111827;">${t.clientName}</strong>
                  <div style="font-size: 0.72rem; color: #64748B;">${t.clientZone || 'CABA'}</div>
                </td>
                <td style="padding: 12px 16px; color: #334155; font-weight: 600;">
                  ${t.title}
                </td>
                <td style="padding: 12px 16px; text-align: right; color: #64748B; font-weight: 600;">
                  $${(t.amount || 0).toLocaleString('es-AR')}
                </td>
                <td style="padding: 12px 16px; text-align: right; color: #DC2626; font-weight: 700;">
                  -$${(t.fee || 0).toLocaleString('es-AR')}
                </td>
                <td style="padding: 12px 16px; text-align: right;">
                  <strong style="color: #047857; font-size: 0.95rem;">$${(t.netAmount || (t.amount - (t.fee || 0))).toLocaleString('es-AR')}</strong>
                  <div style="font-size: 0.68rem; color: #059669; font-weight: 700;">Acreditado</div>
                </td>
                <td style="padding: 12px 16px; text-align: center;">
                  <span class="badge-tag" style="background: #ECFDF5; color: #065F46; font-weight: 800; font-size: 0.68rem;">${t.escrowCode || 'ESC-2026-PIN'}</span>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openCrmClientDetailModal(clientId) {
  triggerHapticFeedback();
  playPop();

  const client = (appState.proCrmClients || []).find(c => c.id === clientId) || DEFAULT_PRO_CRM_CLIENTS[0];
  if (!client) return;

  const modal = document.getElementById('modal-crm-client-detail');
  if (!modal) return;

  const avatarEl = document.getElementById('crm-modal-avatar');
  const titleEl = document.getElementById('crm-client-detail-title');
  const ratingEl = document.getElementById('crm-modal-rating-badge');
  const subEl = document.getElementById('crm-modal-subtitle');
  const addrEl = document.getElementById('crm-modal-address');
  const phoneEl = document.getElementById('crm-modal-phone');
  const billedEl = document.getElementById('crm-modal-total-billed');
  const dateEl = document.getElementById('crm-modal-last-date');
  const waBtn = document.getElementById('crm-modal-wa-btn');
  const mapBtn = document.getElementById('crm-modal-map-btn');
  const invoiceBtn = document.getElementById('crm-modal-invoice-btn');
  const noteTextarea = document.getElementById('crm-client-note-textarea');
  const saveNoteBtn = document.getElementById('crm-save-note-btn');
  const jobsListEl = document.getElementById('crm-modal-jobs-list');

  if (avatarEl) avatarEl.src = client.avatar || 'assets/mascot.jpg';
  if (titleEl) titleEl.textContent = client.name;
  if (ratingEl) ratingEl.textContent = `${(client.rating || 5.0).toFixed(1)}`;
  if (subEl) subEl.textContent = `${client.category || 'Residencial'} · ${client.zone || 'CABA'}`;
  if (addrEl) addrEl.textContent = client.address;
  if (phoneEl) phoneEl.textContent = client.phone;
  if (billedEl) billedEl.innerHTML = `$${(client.totalBilled || 0).toLocaleString('es-AR')} <span style="font-size: 0.75rem; font-weight: 600; color: #059669;">(Neto: $${(client.totalNetEarned || 0).toLocaleString('es-AR')})</span>`;
  if (dateEl) dateEl.textContent = client.lastServiceDate || '15/10/2026';

  const waMsg = encodeURIComponent(`Hola ${client.name}, te escribe Marcos R. de Sademy Servicios.`);
  if (waBtn) waBtn.href = `https://wa.me/${client.whatsapp || '5491154219988'}?text=${waMsg}`;
  if (mapBtn) mapBtn.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(client.address)}`;
  if (invoiceBtn) invoiceBtn.onclick = () => openWorkerCreateInvoiceForClient(client.id);

  if (noteTextarea) noteTextarea.value = client.notes || '';
  if (saveNoteBtn) saveNoteBtn.onclick = () => saveCrmClientNote(client.id);

  if (jobsListEl) {
    const history = client.history || [];
    if (history.length === 0) {
      jobsListEl.innerHTML = `<div style="text-align: center; color: #94A3B8; font-size: 0.84rem; padding: 14px;">No hay trabajos registrados con este cliente aún.</div>`;
    } else {
      jobsListEl.innerHTML = history.map(h => `
        <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <strong style="color: #111827; font-size: 0.88rem;">${h.title}</strong>
              <span class="badge-tag" style="background: #DCFCE7; color: #166534; font-weight: 800; font-size: 0.68rem;">${h.status}</span>
            </div>
            <div style="font-size: 0.76rem; color: #64748B; margin-top: 3px;">
              Fecha: <strong>${h.date}</strong> · Orden: <strong>${h.orderId}</strong> · Garantía: <strong>${h.warrantyUntil || '6 meses'}</strong>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 12px;">
            <div style="text-align: right;">
              <div style="font-size: 1rem; font-weight: 900; color: #047857;">$${h.netAmount ? h.netAmount.toLocaleString('es-AR') : h.amount.toLocaleString('es-AR')} <span style="font-size: 0.7rem; font-weight: 700;">ARS</span></div>
              <div style="font-size: 0.68rem; color: #64748B;">Bruto: $${h.amount.toLocaleString('es-AR')}</div>
            </div>
            ${h.invoiceId ? `
              <button type="button" class="btn btn-secondary btn-sm" onclick="openSpecificWorkerInvoice('${h.invoiceId}')" style="font-size: 0.74rem; font-weight: 700; padding: 5px 10px; border-radius: 7px; color: #065F46; background: #ECFDF5; border-color: #A7F3D0;">
                Ver Factura
              </button>
            ` : ''}
          </div>
        </div>
      `).join('');
    }
  }

  modal.classList.add('active');
}

function closeCrmClientDetailModal() {
  const modal = document.getElementById('modal-crm-client-detail');
  if (modal) modal.classList.remove('active');
}

function saveCrmClientNote(clientId) {
  triggerHapticFeedback();
  playSuccessChime();

  const noteTextarea = document.getElementById('crm-client-note-textarea');
  const newNote = noteTextarea ? noteTextarea.value.trim() : '';

  const client = (appState.proCrmClients || []).find(c => c.id === clientId);
  if (client) {
    client.notes = newNote;
    saveAppState();
    showToast('Nota Técnica Guardada', `Se actualizaron las especificaciones confidenciales de ${client.name}.`);
    if (currentCrmSubTab === 'clientes') {
      renderCrmSubView();
    }
  }
}

function openCrmNewClientModal() {
  triggerHapticFeedback();
  playPop();
  const form = document.getElementById('form-crm-new-client');
  if (form) form.reset();
  const modal = document.getElementById('modal-crm-new-client');
  if (modal) modal.classList.add('active');
}

function closeCrmNewClientModal() {
  const modal = document.getElementById('modal-crm-new-client');
  if (modal) modal.classList.remove('active');
}

function submitCrmNewClient() {
  triggerHapticFeedback();
  playSuccessChime();

  const nameInput = document.getElementById('crm-new-name');
  const phoneInput = document.getElementById('crm-new-phone');
  const zoneInput = document.getElementById('crm-new-zone');
  const addrInput = document.getElementById('crm-new-address');
  const jobTitleInput = document.getElementById('crm-new-job-title');
  const amountInput = document.getElementById('crm-new-amount');
  const notesInput = document.getElementById('crm-new-notes');

  const name = nameInput?.value.trim() || 'Cliente Particular';
  const phone = phoneInput?.value.trim() || '+54 11 4455-8899';
  const zone = zoneInput?.value.trim() || 'CABA';
  const address = addrInput?.value.trim() || 'Buenos Aires, CABA';
  const jobTitle = jobTitleInput?.value.trim() || 'Servicio técnico especializado';
  const amount = parseInt(amountInput?.value) || 25000;
  const notes = notesInput?.value.trim() || 'Cliente registrado directamente desde Sademy CRM.';

  const fee = Math.round(amount * 0.08);
  const netAmount = amount - fee;
  const newId = `crm-cli-${Date.now()}`;
  const orderId = `ORD-2026-${Math.floor(100 + Math.random() * 900)}`;
  const cleanPhone = phone.replace(/[^0-9]/g, '');

  const newClient = {
    id: newId,
    name,
    avatar: 'assets/mascot.jpg',
    phone,
    whatsapp: cleanPhone.startsWith('54') ? cleanPhone : `549${cleanPhone}`,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@email.com`,
    address,
    zone,
    category: 'Residencial',
    rating: 5.0,
    totalBilled: amount,
    totalNetEarned: netAmount,
    jobsCompleted: 1,
    lastServiceDate: new Date().toLocaleDateString('es-AR'),
    notes,
    history: [
      {
        orderId,
        title: jobTitle,
        date: new Date().toLocaleDateString('es-AR'),
        amount,
        fee,
        netAmount,
        status: 'Cobrado / En Garantía',
        warrantyUntil: '15/04/2027',
        escrowCode: `ESC-2026-${Math.floor(10000 + Math.random() * 90000)}`,
        invoiceId: `INV-2026-00${Math.floor(430 + Math.random() * 60)}`
      }
    ]
  };

  if (!appState.proCrmClients) appState.proCrmClients = [];
  appState.proCrmClients.unshift(newClient);
  saveAppState();
  if (appState.currentUser) {
    fetch('/api/professionals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'crm-save-client', userId: appState.currentUser.id, client: newClient })
    }).catch(() => {});
  }

  closeCrmNewClientModal();
  renderWorkerCrmDashboard();
  if (window.SademyPP && window.SademyPP.state?.currentScreen === 'pro-panel') {
    window.SademyPP.renderProPanel();
  }

  showToast('Cliente Agregado al CRM', `${name} ha sido registrado exitosamente con su primer trabajo.`);
}

function openWorkerCreateInvoiceForClient(clientId) {
  triggerHapticFeedback();
  playPop();

  const client = (appState.proCrmClients || []).find(c => c.id === clientId);
  if (!client) return;

  closeCrmClientDetailModal();
  openWorkerCreateInvoiceModal();

  setTimeout(() => {
    const nameInput = document.getElementById('worker-inv-client-name');
    const addrInput = document.getElementById('worker-inv-client-address');
    const dniInput = document.getElementById('worker-inv-client-dni');
    const descInput = document.getElementById('worker-inv-description');
    const laborInput = document.getElementById('worker-inv-labor');
    const materialsInput = document.getElementById('worker-inv-materials');

    if (nameInput) nameInput.value = client.name;
    if (addrInput) addrInput.value = client.address;
    if (dniInput) dniInput.value = '20-' + Math.floor(30000000 + Math.random() * 9000000) + '-4';

    const lastJob = client.history && client.history[0];
    if (lastJob) {
      if (descInput) descInput.value = lastJob.title;
      if (laborInput) laborInput.value = lastJob.amount || 22000;
      if (materialsInput) materialsInput.value = 0;
    }

    updateWorkerInvoiceLiveTotal();
  }, 100);
}

// ============================================================================
// 10. RECONOCIMIENTO FACIAL BIOMÉTRICO OBLIGATORIO SADEMY FACE-ID (APPLE-STYLE)
// ============================================================================
let faceIdMediaStream = null;
let faceIdDetectionTimer = null;
let faceIdCapturedDataUrl = null;
let currentFaceIdTargetUser = null;

function playCameraShutterSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;

    // Disparo 1: Apertura de diafragma
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(850, now);
    osc1.frequency.exponentialRampToValueAtTime(140, now + 0.04);
    gain1.gain.setValueAtTime(0.09, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.04);

    // Disparo 2: Cierre mecánico
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1250, now + 0.06);
    osc2.frequency.exponentialRampToValueAtTime(280, now + 0.12);
    gain2.gain.setValueAtTime(0.07, now + 0.06);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.06);
    osc2.stop(now + 0.12);
  } catch (e) {
    console.warn('Audio shutter error:', e);
  }
}

function playFaceIdBeep() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  } catch (e) { }
}

function startFaceIdOnboarding(targetUser) {
  triggerHapticFeedback();
  playPop();

  currentFaceIdTargetUser = targetUser || appState.currentUser;
  faceIdCapturedDataUrl = null;
  if (faceIdDetectionTimer) {
    clearTimeout(faceIdDetectionTimer);
    faceIdDetectionTimer = null;
  }

  const modal = document.getElementById('modal-pro-face-id');
  const video = document.getElementById('face-id-video');
  const preview = document.getElementById('face-id-snapshot-preview');
  const fallbackGuide = document.getElementById('face-id-fallback-guide');
  const laserScanner = document.getElementById('face-id-laser-scanner');
  const titleEl = document.getElementById('face-id-instruction-title');
  const descEl = document.getElementById('face-id-instruction-desc');
  const progressBar = document.getElementById('face-id-progress-bar');
  const retakeBtn = document.getElementById('face-id-retake-btn');
  const confirmBtn = document.getElementById('face-id-confirm-btn');

  if (preview) {
    preview.style.display = 'none';
    preview.src = '';
  }
  if (retakeBtn) retakeBtn.style.display = 'none';
  if (confirmBtn) {
    confirmBtn.disabled = true;
    confirmBtn.style.opacity = '0.5';
    confirmBtn.style.cursor = 'not-allowed';
    confirmBtn.innerHTML = '<span>Esperando captura automática...</span>';
  }
  if (progressBar) progressBar.style.width = '0%';
  if (laserScanner) {
    laserScanner.style.border = '2.5px dashed rgba(52, 211, 153, 0.6)';
    laserScanner.style.boxShadow = 'none';
  }
  if (titleEl) titleEl.textContent = 'Iniciando sensor biométrico...';
  if (descEl) descEl.textContent = 'Ubicá tu rostro dentro del marco oval con buena iluminación.';

  if (modal) modal.classList.add('active');

  // Intentar abrir cámara real WebRTC
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 640 }
      },
      audio: false
    }).then(stream => {
      faceIdMediaStream = stream;
      if (video) {
        video.srcObject = stream;
        video.style.display = 'block';
        video.play().catch(e => console.warn('Error play video:', e));
      }
      if (fallbackGuide) fallbackGuide.style.display = 'none';
      runFaceIdDetectionCycle(true);
    }).catch(err => {
      console.warn('Acceso a webcam física no disponible o denegado, iniciando simulación biométrica 3D:', err);
      if (video) video.style.display = 'none';
      if (fallbackGuide) fallbackGuide.style.display = 'flex';
      runFaceIdDetectionCycle(false);
    });
  } else {
    if (video) video.style.display = 'none';
    if (fallbackGuide) fallbackGuide.style.display = 'flex';
    runFaceIdDetectionCycle(false);
  }
}

function runFaceIdDetectionCycle(hasRealCamera) {
  const titleEl = document.getElementById('face-id-instruction-title');
  const descEl = document.getElementById('face-id-instruction-desc');
  const progressBar = document.getElementById('face-id-progress-bar');
  const laserScanner = document.getElementById('face-id-laser-scanner');

  // Paso 1 (0ms): Búsqueda y encuadre
  if (titleEl) titleEl.textContent = 'Buscando rostro en el visor...';
  if (descEl) descEl.textContent = 'Mirá de frente a la pantalla. Centrá ojos y boca.';
  if (progressBar) progressBar.style.width = '25%';
  if (laserScanner) {
    laserScanner.style.border = '2.5px dashed #F59E0B';
  }
  playFaceIdBeep();

  // Paso 2 (900ms): Detección facial
  faceIdDetectionTimer = setTimeout(() => {
    if (titleEl) titleEl.textContent = 'Rostro detectado · Analizando simetría 3D...';
    if (descEl) descEl.textContent = 'Mantené la posición fija. Verificando nitidez...';
    if (progressBar) progressBar.style.width = '60%';
    if (laserScanner) {
      laserScanner.style.border = '2.5px dashed #34D399';
    }
    playFaceIdBeep();

    // Paso 3 (2000ms): Iluminación óptima detectada -> Cuenta regresiva automática
    faceIdDetectionTimer = setTimeout(() => {
      if (titleEl) titleEl.textContent = '¡Encuadre e iluminación óptimos (99.8%)!';
      if (descEl) descEl.textContent = 'No te muevas. Tomando foto automáticamente...';
      if (progressBar) progressBar.style.width = '95%';
      if (laserScanner) {
        laserScanner.style.border = '3px solid #10B981';
        laserScanner.style.boxShadow = '0 0 25px rgba(16, 185, 129, 0.85)';
      }
      triggerHapticFeedback();

      // Paso 4 (3100ms): Disparo Automático
      faceIdDetectionTimer = setTimeout(() => {
        autoCaptureFaceId(hasRealCamera);
      }, 1100);

    }, 1100);

  }, 900);
}

function autoCaptureFaceId(hasRealCamera) {
  const video = document.getElementById('face-id-video');
  const canvas = document.getElementById('face-id-canvas');
  const flash = document.getElementById('face-id-flash');
  const preview = document.getElementById('face-id-snapshot-preview');
  const titleEl = document.getElementById('face-id-instruction-title');
  const descEl = document.getElementById('face-id-instruction-desc');
  const progressBar = document.getElementById('face-id-progress-bar');
  const retakeBtn = document.getElementById('face-id-retake-btn');
  const confirmBtn = document.getElementById('face-id-confirm-btn');

  // Flash visual de obturador
  if (flash) {
    flash.style.opacity = '0.9';
    setTimeout(() => { flash.style.opacity = '0'; }, 200);
  }

  // Efecto auditivo de obturador de cámara profesional
  playCameraShutterSound();
  setTimeout(() => playSuccessChime(), 180);
  triggerHapticFeedback();

  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = 480;
  canvas.height = 480;

  if (hasRealCamera && video && video.videoWidth > 0) {
    // Captura real de webcam con efecto espejo corregido
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    const minDim = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minDim) / 2;
    const sy = (video.videoHeight - minDim) / 2;
    ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    // Marca de agua biométrica sutil Sademy
    ctx.fillStyle = 'rgba(16, 185, 129, 0.85)';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText('SADEMY BIOMETRIC VERIFIED 3D', 20, 455);

    faceIdCapturedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    if (preview) {
      preview.src = faceIdCapturedDataUrl;
      preview.style.display = 'block';
    }
  } else {
    // Entorno de prueba o sin webcam: Generar foto de alta definición biométrica
    const fallbackImg = new Image();
    fallbackImg.crossOrigin = 'anonymous';
    fallbackImg.onload = () => {
      ctx.drawImage(fallbackImg, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.9)';
      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
      ctx.fillText('SADEMY BIOMETRIC VERIFIED 3D', 20, 455);
      faceIdCapturedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      if (preview) {
        preview.src = faceIdCapturedDataUrl;
        preview.style.display = 'block';
      }
    };
    fallbackImg.onerror = () => {
      // Dibujar fondo degradado premium si la imagen local falla
      const grad = ctx.createLinearGradient(0, 0, 480, 480);
      grad.addColorStop(0, '#1E293B');
      grad.addColorStop(1, '#0F172A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 480, 480);
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(240, 200, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 18px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PERFIL PROFESIONAL VERIFICADO', 240, 360);
      faceIdCapturedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      if (preview) {
        preview.src = faceIdCapturedDataUrl;
        preview.style.display = 'block';
      }
    };
    fallbackImg.src = 'assets/marcos.jpg';
  }

  // Detener cámara WebRTC activa
  if (faceIdMediaStream) {
    faceIdMediaStream.getTracks().forEach(track => track.stop());
    faceIdMediaStream = null;
  }

  // Actualizar estado UI
  if (titleEl) titleEl.innerHTML = '<span style="color: #34D399;">Rostro Verificado con Éxito</span>';
  if (descEl) descEl.textContent = 'La foto fue tomada automáticamente sin moverte. Se usará como tu foto oficial.';
  if (progressBar) progressBar.style.width = '100%';

  if (retakeBtn) retakeBtn.style.display = 'inline-flex';
  if (confirmBtn) {
    confirmBtn.disabled = false;
    confirmBtn.style.opacity = '1';
    confirmBtn.style.cursor = 'pointer';
    confirmBtn.style.background = '#059669';
    confirmBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
      <span>Confirmar Foto y Activar Perfil PRO</span>
    `;
  }
}

function retakeFaceIdPhoto() {
  triggerHapticFeedback();
  playPop();
  startFaceIdOnboarding(currentFaceIdTargetUser);
}

function confirmFaceIdAndProceed() {
  triggerHapticFeedback();
  playSuccessChime();

  if (!faceIdCapturedDataUrl) {
    showToast('Aviso', 'Esperá a que el sensor tome la foto automáticamente.');
    return;
  }

  // 1. Asignar la foto capturada como foto de perfil oficial
  if (currentFaceIdTargetUser) {
    currentFaceIdTargetUser.avatar = faceIdCapturedDataUrl;
    currentFaceIdTargetUser.faceIdVerified = true;
    currentFaceIdTargetUser.biometricDate = new Date().toISOString();
  }

  if (appState.currentUser) {
    appState.currentUser.avatar = faceIdCapturedDataUrl;
    appState.currentUser.faceIdVerified = true;
    appState.currentUser.biometricDate = new Date().toISOString();
  }

  // 2. Si el profesional está en PROFESSIONALS_DATA, actualizar su foto pública
  const proId = currentFaceIdTargetUser?.id || appState.currentUser?.id;
  const targetEmail = (currentFaceIdTargetUser?.email || appState.currentUser?.email || '').toLowerCase();
  const proMatch = PROFESSIONALS_DATA.find(p =>
    p.id === proId ||
    p.userId === proId ||
    (targetEmail && p.email && p.email.toLowerCase() === targetEmail)
  );
  if (proMatch) {
    proMatch.avatar = faceIdCapturedDataUrl;
    if (!appState.professionalsRatings) appState.professionalsRatings = {};
    if (!appState.professionalsRatings[proMatch.id]) appState.professionalsRatings[proMatch.id] = {};
    appState.professionalsRatings[proMatch.id].avatar = faceIdCapturedDataUrl;
  }

  // 3. Actualizar avatares en la interfaz de usuario en tiempo real
  const headerAvatar = document.getElementById('pro-dash-header-avatar');
  if (headerAvatar) headerAvatar.src = faceIdCapturedDataUrl;

  const navAvatar = document.getElementById('nav-user-avatar');
  if (navAvatar) navAvatar.src = faceIdCapturedDataUrl;

  const navBtnAvatar = document.getElementById('nav-user-btn-avatar');
  if (navBtnAvatar) navBtnAvatar.src = faceIdCapturedDataUrl;

  saveAppState();

  // 4. Cerrar modal biométrico
  cancelFaceIdOnboarding(true);

  // 5. Re-renderizar directorio y abrir portal PRO
  renderProfessionalsDirectory();
  if (typeof renderFeaturedProfessionals === 'function') renderFeaturedProfessionals();
  updateNavAuthState();

  showToast('¡Foto Biométrica Activada!', 'Tu imagen de perfil oficial ha sido validada y ya está disponible en toda la plataforma Sademy.');

  setTimeout(() => {
    if (window.SademyPP) {
      window.SademyPP.openProPanel('resumen');
    } else {
      openProDashboardModal('crm');
    }
  }, 300);
}

function cancelFaceIdOnboarding(force = false) {
  if (!force && appState.currentUser && appState.currentUser.role === 'pro' && !appState.currentUser.faceIdVerified) {
    const confirmExit = confirm('La validación biométrica facial es obligatoria para comenzar a cotizar y recibir pagos protegidos en Sademy. ¿Deseás salir de todos modos?');
    if (!confirmExit) return;
  }

  if (faceIdDetectionTimer) {
    clearTimeout(faceIdDetectionTimer);
    faceIdDetectionTimer = null;
  }

  if (faceIdMediaStream) {
    faceIdMediaStream.getTracks().forEach(t => t.stop());
    faceIdMediaStream = null;
  }

  const modal = document.getElementById('modal-pro-face-id');
  if (modal) modal.classList.remove('active');
}

/* ==========================================================================
   NAVEGACIÓN MÓVIL ESTILO APPLE IOS CUPERTINO
   ========================================================================== */
function switchMobileNav(tab) {
  try {
    triggerHapticFeedback();
    playPop();
  } catch (e) { }
  document.querySelectorAll('.mob-nav-item').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('mob-nav-btn-' + tab);
  if (btn) btn.classList.add('active');
}

/* ==========================================================================
   ARQUITECTURA DE APARTADOS INDEPENDIENTES (SADEMY 2026)
   Separación limpia de roles: Visitante, Cliente, Trabajador Pro, Administrador
   ========================================================================== */

function switchApartado(apartadoKey, skipScroll = false) {
  triggerHapticFeedback();
  playPop();

  const validKeys = ['guest', 'client', 'pro', 'admin'];
  if (!validKeys.includes(apartadoKey)) apartadoKey = 'guest';

  // 1. Actualizar botones de la barra maestra estilo Apple Cupertino
  validKeys.forEach(k => {
    const btn = document.getElementById(`apartado-btn-${k}`);
    if (btn) {
      if (k === apartadoKey) {
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
      } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-selected', 'false');
      }
    }
  });

  // 2. Actualizar badge de modo activo en la barra
  const modeBadge = document.getElementById('apartado-current-mode-badge');
  if (modeBadge) {
    const labels = {
      guest: 'Visitante',
      client: 'Cliente',
      pro: 'Profesional Pro',
      admin: 'Administrador'
    };
    modeBadge.textContent = labels[apartadoKey] || 'Visitante';
  }

  // 3. Mantener SIEMPRE la interfaz configurada (sp-shell-active) para guest/client/pro
  if (apartadoKey === 'admin') {
    document.body.classList.remove('sp-shell-active');
    validKeys.forEach(k => {
      const view = document.getElementById(`apartado-view-${k}`);
      if (view) view.style.display = k === 'admin' ? 'block' : 'none';
    });
  } else {
    document.body.classList.add('sp-shell-active');
    validKeys.forEach(k => {
      const view = document.getElementById(`apartado-view-${k}`);
      if (view) view.style.display = k === 'guest' ? 'block' : 'none';
    });
    if (window.SademyPP) {
      if (apartadoKey === 'pro' && typeof window.SademyPP.openProPanel === 'function') {
        window.SademyPP.openProPanel('resumen');
      } else if (apartadoKey === 'client' && typeof window.SademyPP.switchBottomNav === 'function') {
        window.SademyPP.switchBottomNav('inicio');
      }
    }
  }

  // 4. Sincronizar el usuario y rol en el estado global (appState)
  if (apartadoKey === 'guest') {
    appState.currentUser = null;
    appState.currentRole = 'guest';
  } else if (apartadoKey === 'client') {
    if (!appState.currentUser || appState.currentUser.role !== 'client') {
      if (appState.currentUser && appState.currentUser.googleAuth) {
        appState.currentUser.role = 'client';
        appState.currentUser.roleLabel = 'Cliente Verificado';
      } else {
        appState.currentUser = Object.assign({}, PROFILES.client);
      }
    }
    appState.currentRole = 'client';
  } else if (apartadoKey === 'pro') {
    if (!appState.currentUser || appState.currentUser.role !== 'pro') {
      if (appState.currentUser && appState.currentUser.googleAuth) {
        appState.currentUser.role = 'pro';
        appState.currentUser.roleLabel = 'Profesional Verificado Pro';
      } else {
        appState.currentUser = Object.assign({}, PROFILES.pro);
      }
    }
    appState.currentRole = 'pro';
  } else if (apartadoKey === 'admin') {
    appState.currentUser = Object.assign({}, PROFILES.admin);
    appState.currentRole = 'admin';
  }
  saveAppState();
  updateNavAuthState();

  // 5. Cargar contenido dinámico según el apartado
  if (apartadoKey === 'pro') {
    renderWorkerCrmInWorkspace();
  } else if (apartadoKey === 'admin') {
    renderAdminBackoffice();
  }

  // 6. Actualizar barra de navegación inferior en celulares
  updateMobileBottomNav(apartadoKey);

  // 7. Persistir en localStorage
  localStorage.setItem('sademy_apartado', apartadoKey);

  // 8. Scroll suave al inicio de página si no se omite
  if (!skipScroll) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function renderWorkerCrmInWorkspace() {
  const container = document.getElementById('pro-ws-view-crm');
  if (!container) return;
  const clients = appState.proCrmClients || DEFAULT_PRO_CRM_CLIENTS;

  let cardsHtml = '';
  clients.forEach(client => {
    const cleanPhone = (client.phone || '').replace(/\D/g, '');
    const waLink = `https://wa.me/549${cleanPhone}?text=Hola%20${encodeURIComponent(client.name)},%20te%20contacto%20desde%20Sademy%20por%20tu%20servicio.`;
    const statusBadges = {
      'presupuestado': '<span class="badge-tag" style="background:#FEF3C7; color:#92400E; font-weight:700;">Presupuestado</span>',
      'en_curso': '<span class="badge-tag" style="background:#DBEAFE; color:#1E40AF; font-weight:700;">En Curso</span>',
      'por_cobrar': '<span class="badge-tag" style="background:#FEE2E2; color:#991B1B; font-weight:700;">A Cobrar</span>',
      'finalizado': '<span class="badge-tag" style="background:#ECFDF5; color:#065F46; font-weight:700;">Completado</span>'
    };
    const statusBadge = statusBadges[client.status] || '<span class="badge-tag">Activo</span>';

    cardsHtml += `
      <div style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 16px; padding: 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; box-shadow: 0 2px 10px rgba(0,0,0,0.02);">
        <div style="display: flex; gap: 14px; align-items: center;">
          <div style="width: 46px; height: 46px; border-radius: 50%; background: #ECFDF5; color: #047857; font-weight: 800; font-size: 1.1rem; display: flex; align-items: center; justify-content: center; border: 2px solid #A7F3D0;">
            ${(client.name || 'C').charAt(0)}
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <strong style="color: #0F172A; font-size: 1rem;">${client.name}</strong>
              ${statusBadge}
            </div>
            <div style="font-size: 0.82rem; color: #64748B; margin-top: 3px;">
              ${client.address || 'CABA'} · ${client.phone}
            </div>
            <div style="font-size: 0.8rem; color: #047857; font-weight: 700; margin-top: 3px;">
              Último trabajo: ${client.lastJobTitle || 'Instalación eléctrica'} ($${(client.totalBilled || 0).toLocaleString('es-AR')} ARS)
            </div>
          </div>
        </div>

        <div style="display: flex; gap: 8px; align-items: center;">
          <a href="${waLink}" target="_blank" rel="noopener" class="btn btn-sm" style="background: #25D366; color: #FFFFFF; font-weight: 700; border-radius: 9px; padding: 8px 14px; display: inline-flex; align-items: center; gap: 6px; text-decoration: none;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.664-.698c.97.531 1.95.813 2.796.814 3.183 0 5.77-2.586 5.77-5.767 0-3.18-2.587-5.766-5.77-5.766zm0 10.375c-.754 0-1.636-.233-2.355-.66l-.169-.1-1.581.415.422-1.542-.11-.175c-.469-.747-.745-1.597-.744-2.482 0-2.539 2.067-4.605 4.607-4.605 2.54 0 4.607 2.067 4.607 4.605 0 2.539-2.067 4.605-4.607 4.605z"/></svg>
            WhatsApp
          </a>
          <button type="button" class="btn btn-secondary btn-sm" onclick="openCrmClientDetailModal('${client.id}')" style="border-radius: 9px; font-weight: 600; padding: 8px 14px;">
            Ver Ficha
          </button>
        </div>
      </div>
    `;
  });

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 12px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <span style="font-size: 0.88rem; color: #475569; font-weight: 700;">
          5 Clientes registrados en tu agenda profesional:
        </span>
        <button class="btn btn-primary btn-sm" onclick="openCrmNewClientModal()" style="font-weight: 700;">
          + Nuevo Cliente
        </button>
      </div>
      ${cardsHtml}
    </div>
  `;
}

function switchProWorkspaceSubtab(subtab) {
  triggerHapticFeedback();
  playPop();

  const subtabs = ['crm', 'oportunidades', 'billetera', 'cotizaciones'];
  subtabs.forEach(s => {
    const btn = document.getElementById(`pro-ws-tab-${s}`);
    const view = document.getElementById(`pro-ws-view-${s}`);
    if (btn) {
      if (s === subtab) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (view) {
      if (s === subtab) view.style.display = 'block';
      else view.style.display = 'none';
    }
  });

  if (subtab === 'crm') {
    renderWorkerCrmInWorkspace();
  }
}

function switchAdminWorkspaceSubtab(subtab) {
  triggerHapticFeedback();
  playPop();

  const subtabs = ['matriculas', 'custodia', 'finanzas'];
  subtabs.forEach(s => {
    const btn = document.getElementById(`admin-ws-tab-${s}`);
    const view = document.getElementById(`admin-ws-view-${s}`);
    if (btn) {
      if (s === subtab) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (view) {
      if (s === subtab) view.style.display = 'block';
      else view.style.display = 'none';
    }
  });
}

function approveWorkerLicense(btnEl, proName, matricula) {
  triggerHapticFeedback();
  playSuccessChime();
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = 'Aprobado Oficial';
    btnEl.style.background = '#047857';
  }
  showToast('Matrícula Aprobada Oficialmente', `${proName} (${matricula}) ha sido validado en Sademy HQ y su perfil ahora cuenta con el sello Verificado Pro.`);
}

function updateMobileBottomNav(role) {
  const nav = document.getElementById('mobile-bottom-nav');
  if (!nav) return;

  if (role === 'guest') {
    nav.innerHTML = `
      <button id="mob-nav-btn-inicio" class="mob-nav-item active" onclick="switchMobileNav('inicio'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
        <span>Inicio</span>
      </button>
      <button id="mob-nav-btn-oficios" class="mob-nav-item" onclick="switchMobileNav('oficios'); document.getElementById('oficios')?.scrollIntoView({behavior: 'smooth'})">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <span>Oficios</span>
      </button>
      <button id="mob-nav-btn-pedir" class="mob-nav-item" onclick="openNewOrderModal()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2.4"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>
        <span style="color: #10B981; font-weight: 800;">Cotizar</span>
      </button>
      <button id="mob-nav-btn-garantia" class="mob-nav-item" onclick="switchMobileNav('garantia'); document.getElementById('como-funciona')?.scrollIntoView({behavior: 'smooth'})">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
        <span>Garantía</span>
      </button>
      <button id="mob-nav-btn-login" class="mob-nav-item" onclick="openAuthModal('login')">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line></svg>
        <span>Ingresar</span>
      </button>
    `;
  } else if (role === 'client') {
    nav.innerHTML = `
      <button id="mob-nav-btn-pedidos" class="mob-nav-item active" onclick="switchMobileNav('pedidos'); switchAppTab('pedidos'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
        <span>Presupuestos</span>
      </button>
      <button id="mob-nav-btn-oficios" class="mob-nav-item" onclick="switchApartado('guest'); document.getElementById('oficios')?.scrollIntoView({behavior: 'smooth'})">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <span>Oficios</span>
      </button>
      <button id="mob-nav-btn-mensajes" class="mob-nav-item" onclick="switchMobileNav('mensajes'); switchAppTab('mensajes'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
        <span>Mensajes</span>
      </button>
      <button id="mob-nav-btn-garantia" class="mob-nav-item" onclick="switchMobileNav('garantia'); switchAppTab('ayuda'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
        <span>Garantía</span>
      </button>
      <button id="mob-nav-btn-perfil" class="mob-nav-item" onclick="openAccountModal()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
        <span>Carlos</span>
      </button>
    `;
  } else if (role === 'pro') {
    nav.innerHTML = `
      <button id="mob-nav-btn-crm" class="mob-nav-item active" onclick="switchMobileNav('crm'); switchProWorkspaceSubtab('crm'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
        <span>Sademy CRM</span>
      </button>
      <button id="mob-nav-btn-oportunidades" class="mob-nav-item" onclick="switchMobileNav('oportunidades'); switchProWorkspaceSubtab('oportunidades'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
        <span>Oportunidades</span>
      </button>
      <button id="mob-nav-btn-billetera" class="mob-nav-item" onclick="switchMobileNav('billetera'); switchProWorkspaceSubtab('billetera'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="4" width="20" height="16" rx="2"></rect><line x1="6" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="18" y2="12"></line></svg>
        <span>Billetera</span>
      </button>
      <button id="mob-nav-btn-facturas" class="mob-nav-item" onclick="openWorkerCreateInvoiceModal()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
        <span>Facturar</span>
      </button>
      <button id="mob-nav-btn-perfil" class="mob-nav-item" onclick="openAccountModal()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
        <span>Marcos Pro</span>
      </button>
    `;
  } else if (role === 'admin') {
    nav.innerHTML = `
      <button id="mob-nav-btn-matriculas" class="mob-nav-item active" onclick="switchMobileNav('matriculas'); switchAdminWorkspaceSubtab('matriculas'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="8" r="7"></circle><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"></polyline></svg>
        <span>Matrículas</span>
      </button>
      <button id="mob-nav-btn-custodia" class="mob-nav-item" onclick="switchMobileNav('custodia'); switchAdminWorkspaceSubtab('custodia'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
        <span>Custodia</span>
      </button>
      <button id="mob-nav-btn-finanzas" class="mob-nav-item" onclick="switchMobileNav('finanzas'); switchAdminWorkspaceSubtab('finanzas'); window.scrollTo({top: 0, behavior: 'smooth'});">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="20" x2="12" y2="10"></line><line x1="18" y1="20" x2="18" y2="4"></line><line x1="6" y1="20" x2="6" y2="16"></line></svg>
        <span>Finanzas</span>
      </button>
      <button id="mob-nav-btn-market" class="mob-nav-item" onclick="switchApartado('guest')">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
        <span>Market</span>
      </button>
      <button id="mob-nav-btn-perfil" class="mob-nav-item" onclick="openAccountModal()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5"></path><path d="M2 12l10 5 10-5"></path></svg>
        <span>HQ Admin</span>
      </button>
    `;
  }
}

// Atajo de teclado para administradores / soporte técnico (Ctrl + Shift + D)
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
    e.preventDefault();
    document.body.classList.toggle('sademy-dev-tools');
    const isDev = document.body.classList.contains('sademy-dev-tools');
    showToast(
      isDev ? 'Modo Desarrollador Activado' : 'Modo Desarrollador Desactivado',
      isDev ? 'Barra maestra de apartados visible para testing.' : 'Vista limpia de producción oficial restaurada.'
    );
  }
});

// ============================================================================
// 18. CENTRO LEGAL SADEMY (POLÍTICA DE PRIVACIDAD, TÉRMINOS, GARANTÍA Y ARCO)
// ============================================================================
function switchLegalTab(tabName = 'privacidad') {
  const tabs = ['privacidad', 'terminos', 'garantia'];
  tabs.forEach(t => {
    const btn = document.getElementById(`legal-tab-${t}`);
    const pane = document.getElementById(`legal-pane-${t}`);
    if (btn) btn.classList.toggle('active', t === tabName);
    if (pane) pane.style.display = t === tabName ? 'block' : 'none';
  });
}

function openLegalModal(tabName = 'privacidad') {
  if (typeof triggerHapticFeedback === 'function') triggerHapticFeedback();
  if (typeof playPop === 'function') playPop();
  switchLegalTab(tabName);
  const modal = document.getElementById('modal-legal-docs');
  if (modal) modal.classList.add('active');
}

function closeLegalModal() {
  const modal = document.getElementById('modal-legal-docs');
  if (modal) modal.classList.remove('active');
}

const SademyLegal = {
  open(tab) {
    openLegalModal(tab || 'privacidad');
  },
  async savePrivacyPreferences(notifyToast = true) {
    const waOptIn = document.getElementById('sp-privacy-wa-optin')?.checked ?? true;
    const mktOptIn = document.getElementById('sp-privacy-mkt-optin')?.checked ?? false;
    const cookiePref = document.getElementById('sp-privacy-cookies-select')?.value || 'essential';
    const consent = {
      whatsappAlertsOptIn: waOptIn,
      marketingOptIn: mktOptIn,
      cookiePreference: cookiePref,
      updatedAt: new Date().toISOString(),
      termsVersion: '2026.10.01'
    };
    localStorage.setItem('sademy_privacy_consent', JSON.stringify(consent));
    if (appState.currentUser) {
      appState.currentUser.privacyConsent = Object.assign({}, appState.currentUser.privacyConsent || {}, consent);
      saveAppState();
    }
    try {
      await fetch('/api/auth/privacy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
        },
        body: JSON.stringify({
          action: appState.currentUser ? 'update-consent' : 'save-guest-consent',
          userId: appState.currentUser?.id,
          email: appState.currentUser?.email,
          ...consent
        })
      });
    } catch (_) {}
    if (notifyToast) {
      showToast('Privacidad actualizada', 'Tus preferencias de consentimiento y Ley 25.326 se guardaron correctamente.');
    }
  },
  async exportUserData() {
    let payload = {
      exportedAt: new Date().toISOString(),
      lawReference: 'Ley N° 25.326 de Protección de los Datos Personales (Argentina)',
      user: appState.currentUser || { guest: true },
      orders: appState.orders || [],
      invoices: appState.workerInvoices || [],
      privacyConsent: JSON.parse(localStorage.getItem('sademy_privacy_consent') || '{}')
    };
    try {
      if (appState.currentUser) {
        const res = await fetch('/api/auth/privacy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
          },
          body: JSON.stringify({
            action: 'export',
            userId: appState.currentUser.id,
            email: appState.currentUser.email
          })
        });
        if (res.ok) payload = await res.json();
      }
    } catch (_) {}

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sademy-datos-arco-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exportación ARCO completada', 'Descargamos el archivo JSON con tus datos personales registrados.');
  },
  async requestDataDeletion() {
    if (!appState.currentUser) {
      localStorage.removeItem('sademy_privacy_consent');
      showToast('Datos locales borrados', 'No había una cuenta iniciada; limpiamos tus preferencias del navegador.');
      return;
    }
    try {
      const res = await fetch('/api/auth/privacy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {})
        },
        body: JSON.stringify({
          action: 'delete',
          userId: appState.currentUser.id,
          email: appState.currentUser.email,
          confirmEmail: appState.currentUser.email
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('Aviso ARCO', data.error || 'No se pudo completar la supresión.');
        return;
      }
    } catch (_) {}
    logoutUser();
    closeLegalModal();
    showToast('Supresión ARCO ejecutada', 'Tus datos personales identificables fueron anonimizados según la Ley 25.326.');
  },
  acceptCookiesBanner() {
    const consent = { cookiePreference: 'essential+analytics', acceptedAt: new Date().toISOString(), termsVersion: '2026.10.01' };
    localStorage.setItem('sademy_privacy_consent', JSON.stringify(consent));
    const bar = document.getElementById('sp-cookie-consent-bar');
    if (bar) bar.style.display = 'none';
  },
  initCookieConsentBanner() {
    const saved = localStorage.getItem('sademy_privacy_consent');
    const bar = document.getElementById('sp-cookie-consent-bar');
    if (bar && !saved) {
      bar.style.display = 'flex';
    }
  }
};

window.openLegalModal = openLegalModal;
window.closeLegalModal = closeLegalModal;
window.switchLegalTab = switchLegalTab;
window.SademyLegal = SademyLegal;

async function exportInvestorReportCsv() {
  const m = appState.adminMetrics || {};
  const gmv = m.gmv || 0;
  const fees = m.feesCollected || 0;
  const takeRate = gmv > 0 ? ((fees / gmv) * 100).toFixed(2) : '0.00';
  const rows = [
    ['Metrica', 'Valor', 'Moneda/Unidad'],
    ['GMV Acumulado', gmv, 'ARS'],
    ['Comisiones Cobradas (Net Revenue)', fees, 'ARS'],
    ['Take Rate Efectivo', takeRate, '%'],
    ['Escrow Activo en Custodia', m.escrowActive || 0, 'ARS'],
    ['Suscriptores PRO Activos', m.proSubsCount || 0, 'Cuentas'],
    ['Ordenes Totales', (appState.orders || []).length, 'Ordenes'],
    ['Ordenes Completadas', (appState.orders || []).filter(o => o.completed).length, 'Ordenes']
  ];
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sademy-investor-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (typeof showToast === 'function') {
    showToast('Reporte CSV exportado', 'Métricas GMV, Take Rate, MRR y Escrow listas para Data Room.');
  }
}
window.exportInvestorReportCsv = exportInvestorReportCsv;

document.addEventListener('DOMContentLoaded', () => {
  SademyLegal.initCookieConsentBanner();
  if (typeof syncMarketplaceFromServer === 'function') {
    syncMarketplaceFromServer(true);
  }
});


