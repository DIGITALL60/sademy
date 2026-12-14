// Catalogo maestro de planes Sademy Pro y reglas de comision / beneficios

const SADEMY_PLANS = {
  basic: {
    id: 'basic',
    name: 'Plan Inicial',
    tagline: 'Para empezar a recibir trabajos',
    badgeLabel: 'Verificado',
    monthlyPrice: 0,
    annualDiscountPercent: 0,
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
    toolInsuranceLabel: 'Sin seguro incluido',
    teamLimit: 1,
    arcaInvoicing: false,
    b2bTenders: false,
    vipSupport: false,
    features: [
      'Comisión del 15% por trabajo completado',
      'Hasta 3 presupuestos por mes',
      'Posicionamiento estándar en el directorio',
      'Liberación de fondos en 48 hs hábiles'
    ]
  },
  gold: {
    id: 'gold',
    name: 'PRO Destacado',
    tagline: 'El más elegido para escalar ingresos',
    badgeLabel: 'PRO Destacado',
    monthlyPrice: 14500,
    annualDiscountPercent: 20,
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
    vipSupport: false,
    features: [
      'Comisión preferencial reducida al 8%',
      'Presupuestos ilimitados en toda la ciudad',
      'Insignia dorada PRO y prioridad en búsquedas',
      'Alertas instantáneas prioritarias por WhatsApp',
      'Liberación rápida en 2 hs hábiles',
      'Seguro de herramientas hasta $200.000'
    ]
  },
  platinum: {
    id: 'platinum',
    name: 'Cuadrilla & Empresas',
    tagline: 'Para estudios técnicos y cuadrillas',
    badgeLabel: 'Cuadrilla & Empresas',
    monthlyPrice: 28900,
    annualDiscountPercent: 20,
    annualMonthlyPrice: 23120,
    annualTotalPrice: 277440,
    commissionPercent: 5,
    commissionRate: 0.05,
    maxQuotesPerMonth: null,
    payoutSlaHours: 2,
    payoutSlaLabel: 'Inmediata (menos de 2 hs)',
    searchBoostRank: 3,
    hasGoldBadge: true,
    priorityWhatsApp: true,
    toolInsuranceArs: 500000,
    toolInsuranceLabel: 'Caución + ART ampliada hasta $500.000',
    teamLimit: 5,
    arcaInvoicing: true,
    b2bTenders: true,
    vipSupport: true,
    features: [
      'Comisión mínima del 5% por servicio',
      'Hasta 5 operarios matriculados en tu cuadrilla',
      'Facturación electrónica ARCA integrada',
      'Seguro de caución y ART ampliada hasta $500.000',
      'Licitaciones B2B de consorcios y empresas',
      'Ejecutivo comercial y soporte VIP 24/7'
    ]
  }
};

function getPlanById(planId) {
  const key = String(planId || 'basic').toLowerCase();
  return SADEMY_PLANS[key] || SADEMY_PLANS.basic;
}

function computeSubscriptionPrice(planId, billingCycle = 'monthly') {
  const plan = getPlanById(planId);
  const cycle = billingCycle === 'annual' ? 'annual' : 'monthly';
  return {
    planId: plan.id,
    billingCycle: cycle,
    monthlyEquivalent: cycle === 'annual' ? plan.annualMonthlyPrice : plan.monthlyPrice,
    chargeAmount: cycle === 'annual' ? plan.annualTotalPrice : plan.monthlyPrice,
    currency: 'ARS'
  };
}

function calculateOrderSplit(amount, proPlan = 'basic') {
  const plan = getPlanById(proPlan);
  const grossAmount = Math.max(0, Math.round(Number(amount) || 0));
  const platformFee = Math.round(grossAmount * plan.commissionRate);
  const workerNet = Math.max(0, grossAmount - platformFee);
  return {
    grossAmount,
    platformFee,
    workerNet,
    feePercent: plan.commissionPercent,
    commissionRate: plan.commissionRate,
    planId: plan.id,
    payoutSlaLabel: plan.payoutSlaLabel,
    currency: 'ARS'
  };
}

module.exports = {
  SADEMY_PLANS,
  getPlanById,
  computeSubscriptionPrice,
  calculateOrderSplit
};
