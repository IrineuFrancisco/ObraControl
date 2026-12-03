/**
 * Gerenciador de Estado e Cálculos Financeiros em Tempo Real (ObraControl Pro)
 * Integrado com Banco de Dados em Nuvem (Supabase PostgreSQL) + Cache Offline (localStorage)
 */

const STORAGE_KEY = "obracontrol_pro_state_v1";

// IDs fictícios inseridos na concepção inicial do projeto para remoção automática
const LEGACY_FICTITIOUS_IDS = new Set([
  "comp-011", "comp-012",
  "eq-001", "eq-002", "eq-003", "eq-004",
  "mo-001", "mo-002", "mo-003", "mo-004", "mo-005",
  "etapa-fundacao", "etapa-alvenaria", "etapa-cobertura", "etapa-mao-de-obra", "etapa-equipamentos", "etapa-taxas",
  "demo-comp-01", "demo-comp-02", "demo-comp-03",
  "demo-eq-01", "demo-eq-02",
  "demo-mo-01", "demo-mo-02",
  "demo-cot-01",
  "demo-fundacao", "demo-alvenaria", "demo-cobertura", "demo-mao-de-obra", "demo-equipamentos", "demo-taxas"
]);

window.ObraStore = {
  state: null,

  isFictitiousId(id) {
    if (!id) return false;
    return LEGACY_FICTITIOUS_IDS.has(id) || String(id).startsWith("demo-");
  },

  purgeFictitiousData() {
    if (!this.state) return;
    if (Array.isArray(this.state.budgets)) {
      this.state.budgets = this.state.budgets.filter(x => !this.isFictitiousId(x.id));
    }
    if (Array.isArray(this.state.purchases)) {
      this.state.purchases = this.state.purchases.filter(x => !this.isFictitiousId(x.id));
    }
    if (Array.isArray(this.state.equipments)) {
      this.state.equipments = this.state.equipments.filter(x => !this.isFictitiousId(x.id));
    }
    if (Array.isArray(this.state.labor)) {
      this.state.labor = this.state.labor.filter(x => !this.isFictitiousId(x.id));
    }
    if (Array.isArray(this.state.quotations)) {
      this.state.quotations = this.state.quotations.filter(x => !this.isFictitiousId(x.id));
    }
  },

  init() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        this.state = JSON.parse(saved);
        this.purgeFictitiousData();
        this.saveLocalOnly();
      } else {
        this.resetToDefault(false);
      }
    } catch (e) {
      console.error("Erro ao carregar localStorage, usando dados iniciais:", e);
      this.resetToDefault(false);
    }
    return this.state;
  },

  saveLocalOnly() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error("Erro ao salvar no localStorage:", e);
    }
  },

  save() {
    this.saveLocalOnly();
  },

  resetToDefault(shouldSave = true) {
    this.state = JSON.parse(JSON.stringify(window.OBRA_INITIAL_DATA));
    if (shouldSave) {
      this.saveLocalOnly();
      if (window.ObraDB && window.ObraDB.isConfigured()) {
        window.ObraDB.pushAllToCloud();
      }
    }
    return this.state;
  },

  // Utilitário de data: calcula diferença em dias entre data alvo e data de referência (2026-11-10)
  getEquipmentAlertInfo(equipment) {
    if (equipment.rentalStatus === "Devolvido" || equipment.actualReturnDate) {
      return {
        code: "RETURNED",
        label: "Devolvido",
        daysDiff: 0,
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        rowClass: "",
        icon: "check-circle-2",
        description: equipment.actualReturnDate
          ? `Devolvido em ${this.formatDateBR(equipment.actualReturnDate)}`
          : "Equipamento já devolvido"
      };
    }

    const refDateStr = (this.state && this.state.projectInfo && this.state.projectInfo.referenceDate) || "2026-11-10";
    const today = new Date(refDateStr + "T00:00:00");
    const due = new Date(equipment.expectedReturnDate + "T00:00:00");
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const overdueDays = Math.abs(diffDays);
      return {
        code: "OVERDUE",
        label: `Atrasado (${overdueDays}d)`,
        daysDiff: diffDays,
        badgeClass: "bg-red-100 text-red-800 border-red-300 font-semibold alert-overdue-pulse",
        rowClass: "bg-red-50/60 hover:bg-red-50",
        icon: "alert-octagon",
        description: `Devolução venceu há ${overdueDays} ${overdueDays === 1 ? "dia" : "dias"}!`
      };
    } else if (diffDays <= 3) {
      return {
        code: "DUE_SOON",
        label: diffDays === 0 ? "Vence Hoje!" : `Vence em ${diffDays}d`,
        daysDiff: diffDays,
        badgeClass: "bg-amber-100 text-amber-800 border-amber-300 font-semibold",
        rowClass: "bg-amber-50/40 hover:bg-amber-50/80",
        icon: "alert-triangle",
        description: diffDays === 0 ? "Devolução prevista para hoje" : `Devolução próxima (${diffDays} dias)`
      };
    } else {
      return {
        code: "ON_TIME",
        label: `No prazo (${diffDays}d)`,
        daysDiff: diffDays,
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        rowClass: "",
        icon: "clock",
        description: `${diffDays} dias restantes de locação`
      };
    }
  },

  // Consolida todos os indicadores financeiros em tempo real
  getFinancialSummary() {
    const budgets = this.state.budgets || [];
    const purchases = this.state.purchases || [];
    const equipments = this.state.equipments || [];
    const labor = this.state.labor || [];

    const stagesPlanned = budgets.reduce((acc, b) => acc + Number(b.plannedAmount || 0), 0);
    const customBudget = Number(this.state.projectInfo?.customTotalBudget || 0);
    const totalPlanned = customBudget > 0 ? customBudget : stagesPlanned;

    const materialsSpent = purchases
      .filter(p => p.category !== "Taxas")
      .reduce((acc, p) => acc + Number(p.totalPrice || 0), 0);

    const taxesSpent = purchases
      .filter(p => p.category === "Taxas")
      .reduce((acc, p) => acc + Number(p.totalPrice || 0), 0);

    const equipmentSpent = equipments.reduce((acc, e) => acc + Number(e.totalPrice || 0), 0);
    const laborSpent = labor.reduce((acc, l) => acc + Number(l.totalPrice || 0), 0);

    const totalSpent = materialsSpent + taxesSpent + equipmentSpent + laborSpent;

    const paidPurchases = purchases.filter(p => p.status === "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);
    const pendingPurchases = purchases.filter(p => p.status !== "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);

    const paidEquip = equipments.filter(e => e.paymentStatus === "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);
    const pendingEquip = equipments.filter(e => e.paymentStatus !== "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);

    const paidLabor = labor.filter(l => l.status === "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);
    const pendingLabor = labor.filter(l => l.status !== "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);

    const totalPaid = paidPurchases + paidEquip + paidLabor;
    const totalPending = pendingPurchases + pendingEquip + pendingLabor;

    const remainingBalance = totalPlanned - totalSpent;
    const progressPercent = totalPlanned > 0 ? (totalSpent / totalPlanned) * 100 : 0;

    const byCategory = {
      Materiais: materialsSpent,
      "Mão de Obra": laborSpent,
      Equipamentos: equipmentSpent,
      Taxas: taxesSpent
    };

    const stageDetails = budgets.map(b => {
      const stageName = b.stage;
      const stagePurchases = purchases
        .filter(p => p.stage === stageName)
        .reduce((a, p) => a + Number(p.totalPrice || 0), 0);

      let stageEquip = 0;
      if (b.category === "Equipamentos") {
        stageEquip = equipmentSpent;
      } else {
        stageEquip = equipments
          .filter(e => e.stage === stageName && !budgets.some(bg => bg.category === "Equipamentos"))
          .reduce((a, e) => a + Number(e.totalPrice || 0), 0);
      }

      let stageLabor = 0;
      if (b.category === "Mão de Obra") {
        stageLabor = labor
          .filter(l => !b.stage || b.stage === "Geral" || b.stage === "Mão de Obra" || l.stage === stageName)
          .reduce((a, l) => a + Number(l.totalPrice || 0), 0);
      } else {
        stageLabor = labor
          .filter(l => l.stage === stageName && !budgets.some(bg => bg.category === "Mão de Obra" && bg.stage === stageName))
          .reduce((a, l) => a + Number(l.totalPrice || 0), 0);
      }

      const actual = stagePurchases + stageEquip + stageLabor;
      const diff = b.plannedAmount - actual;
      const pct = b.plannedAmount > 0 ? (actual / b.plannedAmount) * 100 : 0;

      return {
        ...b,
        actualAmount: actual,
        balance: diff,
        percent: pct
      };
    });

    const equipmentAlerts = equipments
      .map(eq => ({ equipment: eq, alert: this.getEquipmentAlertInfo(eq) }))
      .filter(item => item.alert.code === "OVERDUE" || item.alert.code === "DUE_SOON");

    return {
      totalPlanned,
      stagesPlanned,
      totalSpent,
      totalPaid,
      totalPending,
      remainingBalance,
      progressPercent,
      byCategory,
      stageDetails,
      equipmentAlerts
    };
  },

  getDefaultLaborSchedule() {
    return {
      totalContract: 56746,
      phase1Target: 40000,
      firstPaymentDate: "2026-11-20",
      intervalDays: 15,
      alertLeadDays: 4,
      monthlyPlan: [
        { key: "2026-11", label: "Nov/2026", min: 10000, max: 10000, target: 10000, note: "R$ 3.500 recebidos + R$ 6.500 p/ completar o mês" },
        { key: "2026-12", label: "Dez/2026", min: 8000, max: 10000, target: 10000, note: "Previsão: R$ 8.000 a R$ 10.000 (confirmar no pagamento)" },
        { key: "2027-01", label: "Jan/2027", min: 8000, max: 10000, target: 10000, note: "Previsão: R$ 8.000 a R$ 10.000 (confirmar no pagamento)" },
        { key: "2027-02", label: "Fev/2027", min: 8000, max: 10000, target: 10000, note: "Previsão: R$ 8.000 a R$ 10.000 (fechamento Etapa 1)" }
      ]
    };
  },

  getLaborScheduleConfig() {
    const defaults = this.getDefaultLaborSchedule();
    const info = this.state.projectInfo || {};
    const saved = info.laborSchedule || {};
    const totalContract = Number(info.laborBudget || saved.totalContract || defaults.totalContract);
    const phase1Target = Number(saved.phase1Target || defaults.phase1Target);
    return {
      ...defaults,
      ...saved,
      totalContract,
      phase1Target: Math.min(phase1Target, totalContract),
      finalRetention: Math.max(0, totalContract - Math.min(phase1Target, totalContract)),
      firstPaymentDate: saved.firstPaymentDate || defaults.firstPaymentDate,
      intervalDays: Math.max(1, Number(saved.intervalDays || defaults.intervalDays)),
      alertLeadDays: Math.max(1, Number(saved.alertLeadDays || defaults.alertLeadDays)),
      monthlyPlan: Array.isArray(saved.monthlyPlan) && saved.monthlyPlan.length > 0
        ? saved.monthlyPlan
        : defaults.monthlyPlan
    };
  },

  addDaysISO(isoDateStr, days) {
    if (!isoDateStr) return "";
    const [y, m, d] = isoDateStr.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    dt.setDate(dt.getDate() + days);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  },

  getTodayISO() {
    const now = new Date();
    const yy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  },

  getLaborScheduleAnalysis() {
    const config = this.getLaborScheduleConfig();
    const labor = this.state.labor || [];
    const paidEntries = labor.filter(l => l.status === "Pago");
    const totalPaid = paidEntries.reduce((acc, l) => acc + Number(l.totalPrice || 0), 0);

    // Data de hoje no fuso local (YYYY-MM-DD)
    const todayISO = this.getTodayISO();
    const [ty, tm, td] = todayISO.split("-").map(Number);
    const todayDate = new Date(ty, tm - 1, td);

    // Definição das 8 parcelas quinzenais (a cada N dias a partir do 1º pagamento em 20/11/2026)
    // 1ª parcela (20/11): R$ 3.500 | 2ª parcela (+15d): R$ 6.500 (completa R$ 10.000 de Nov)
    // 3ª a 8ª parcelas (+15d cada): distribuem o restante da Etapa 1 (R$ 30.000 / 6 = R$ 5.000 cada)
    const phase1 = config.phase1Target;
    const firstAmount = Math.min(3500, phase1);
    const secondAmount = Math.min(6500, Math.max(0, phase1 - firstAmount));
    const remainingAfterNov = Math.max(0, phase1 - firstAmount - secondAmount);
    const laterCount = 6;
    const laterAmount = laterCount > 0 ? Number((remainingAfterNov / laterCount).toFixed(2)) : 0;

    const installmentTemplates = [
      { index: 1, title: "1ª Quinzena (Entrada Nov/26)", monthRef: "Nov/2026", planned: firstAmount },
      { index: 2, title: "2ª Quinzena (Fechamento Nov/26)", monthRef: "Nov/2026", planned: secondAmount },
      { index: 3, title: "3ª Quinzena (Dez/2026)", monthRef: "Dez/2026", planned: laterAmount },
      { index: 4, title: "4ª Quinzena (Dez/26 - Jan/27)", monthRef: "Dez/2026", planned: laterAmount },
      { index: 5, title: "5ª Quinzena (Jan/2027)", monthRef: "Jan/2027", planned: laterAmount },
      { index: 6, title: "6ª Quinzena (Jan/27 - Fev/27)", monthRef: "Jan/2027", planned: laterAmount },
      { index: 7, title: "7ª Quinzena (Fev/2027)", monthRef: "Fev/2027", planned: laterAmount },
      { index: 8, title: "8ª Quinzena (Conclusão Etapa 1)", monthRef: "Fev/2027", planned: Number((phase1 - firstAmount - secondAmount - laterAmount * 5).toFixed(2)) }
    ];

    let remainingPaidPool = totalPaid;
    let cumulativePlanned = 0;

    const installments = installmentTemplates.map((tpl, idx) => {
      const dueDate = this.addDaysISO(config.firstPaymentDate, idx * config.intervalDays);
      cumulativePlanned += tpl.planned;

      const allocatedPaid = Math.min(tpl.planned, Math.max(0, remainingPaidPool));
      remainingPaidPool = Math.max(0, remainingPaidPool - allocatedPaid);
      const remainingDue = Math.max(0, Number((tpl.planned - allocatedPaid).toFixed(2)));

      const [dy, dm, dd] = dueDate.split("-").map(Number);
      const dueObj = new Date(dy, dm - 1, dd);
      const diffDays = Math.round((dueObj - todayDate) / (1000 * 60 * 60 * 24));

      let statusCode = "SCHEDULED";
      let statusLabel = `Em ${diffDays} dias`;
      let alertPriority = 0; // 0 = normal, 1 = aviso breve, 2 = hoje, 3 = atrasado

      if (remainingDue <= 0.01 && tpl.planned > 0) {
        statusCode = "PAID";
        statusLabel = "Quitada";
      } else if (diffDays < 0) {
        statusCode = "OVERDUE";
        statusLabel = `Atrasada há ${Math.abs(diffDays)} dia(s)`;
        alertPriority = 3;
      } else if (diffDays === 0) {
        statusCode = "DUE_TODAY";
        statusLabel = "Vence HOJE";
        alertPriority = 2;
      } else if (diffDays <= config.alertLeadDays) {
        statusCode = "DUE_SOON";
        statusLabel = `Vence em ${diffDays} dia(s)`;
        alertPriority = 1;
      } else if (allocatedPaid > 0) {
        statusCode = "PARTIAL";
        statusLabel = `Parcial • Faltam ${diffDays}d`;
      }

      return {
        ...tpl,
        dueDate,
        cumulativePlanned,
        allocatedPaid,
        remainingDue,
        diffDays,
        statusCode,
        statusLabel,
        alertPriority
      };
    });

    // Próxima quinzena pendente (para alerta e destaque)
    const nextPending = installments.find(i => i.statusCode !== "PAID") || null;
    const urgentAlerts = installments.filter(i => i.alertPriority >= 1);

    // Cruzamento mensal (Nov/2026 a Fev/2027) com pagamentos reais por mês (YYYY-MM)
    let cumPlanMonth = 0;
    let cumPaidMonth = 0;
    const monthlyComparison = config.monthlyPlan.map(m => {
      const actualMonthPaid = paidEntries
        .filter(p => p.date && p.date.startsWith(m.key))
        .reduce((acc, p) => acc + Number(p.totalPrice || 0), 0);

      cumPlanMonth += Number(m.target || 0);
      cumPaidMonth += actualMonthPaid;
      const monthBalance = Math.max(0, Number(m.target || 0) - actualMonthPaid);
      const pctMonth = m.target > 0 ? Math.min(100, (actualMonthPaid / m.target) * 100) : 0;

      return {
        ...m,
        actualPaid: actualMonthPaid,
        monthBalance,
        pctMonth,
        cumPlanned: cumPlanMonth,
        cumPaid: cumPaidMonth
      };
    });

    const phase1Paid = Math.min(config.phase1Target, totalPaid);
    const phase1Remaining = Math.max(0, config.phase1Target - totalPaid);
    const phase1Percent = config.phase1Target > 0 ? Math.min(100, (totalPaid / config.phase1Target) * 100) : 0;

    return {
      config,
      todayISO,
      totalPaid,
      phase1Paid,
      phase1Remaining,
      phase1Percent,
      finalRetention: config.finalRetention,
      installments,
      nextPending,
      urgentAlerts,
      monthlyComparison
    };
  },

  // =========================================================================
  // LEVANTAMENTO DE MATERIAIS (DO BALDRAME PARA CIMA) & PREVISÃO FINANCEIRA
  // =========================================================================
  getDefaultMaterialSurvey() {
    return {
      title: "Levantamento de Materiais — Do Baldrame para Cima",
      obraName: "Obra: Irineu e Mayara",
      premises: [
        "Sem laje",
        "Aço e tijolos já disponíveis",
        "Fundação e baldrame fora do levantamento"
      ],
      cementBreakdown: [
        { id: "cim-paredes", label: "Assentamento das paredes", qty: 25, color: "bg-blue-600" },
        { id: "cim-pilares", label: "Pilares e vigas de fechamento", qty: 20, color: "bg-indigo-600" },
        { id: "cim-contrapiso", label: "Contrapiso", qty: 25, color: "bg-amber-500" },
        { id: "cim-reboco", label: "Chapisco e reboco", qty: 30, color: "bg-emerald-600" }
      ],
      items: [
        {
          id: "mat-cimento",
          name: "Cimento (sacos de 50 kg)",
          spec: "Sacos de 50 kg — distribuídos em 4 frentes",
          unit: "sc",
          plannedMin: 100,
          plannedMax: 100,
          defaultUnitPrice: 39.50,
          stage: "Estrutura e Alvenaria",
          keywords: ["cimento"]
        },
        {
          id: "mat-cal",
          name: "Cal Hidratada (sacos de 20 kg)",
          spec: "Aproximadamente 40 sacos de 20 kg",
          unit: "sc",
          plannedMin: 40,
          plannedMax: 40,
          defaultUnitPrice: 16.50,
          stage: "Estrutura e Alvenaria",
          keywords: ["cal hidratada", "cal ch", "cal "]
        },
        {
          id: "mat-areia",
          name: "Areia Média",
          spec: "Faixa prevista: 8 a 10 m³",
          unit: "m³",
          plannedMin: 8,
          plannedMax: 10,
          defaultUnitPrice: 155.00,
          stage: "Estrutura e Alvenaria",
          keywords: ["areia"]
        },
        {
          id: "mat-pedra",
          name: "Pedra Britada",
          spec: "Faixa prevista: 4 a 6 m³",
          unit: "m³",
          plannedMin: 4,
          plannedMax: 6,
          defaultUnitPrice: 167.50,
          stage: "Estrutura e Alvenaria",
          keywords: ["brita", "pedra britada", "pedra "]
        },
        {
          id: "mat-contrapiso",
          name: "Contrapiso Usinado (5 cm)",
          spec: "Espessura de 5 cm — aproximadamente 4,5 m³",
          unit: "m³",
          plannedMin: 4.5,
          plannedMax: 4.5,
          defaultUnitPrice: 430.00,
          stage: "Acabamento e Piso",
          keywords: ["contrapiso", "concreto usinado"]
        },
        {
          id: "mat-piso",
          name: "Piso / Revestimento (com sobra)",
          spec: "Aproximadamente 175 m² conforme projeto",
          unit: "m²",
          plannedMin: 175,
          plannedMax: 175,
          defaultUnitPrice: 48.00,
          stage: "Acabamento e Piso",
          keywords: ["piso", "revestimento", "porcelanato", "ceramica", "cerâmica"]
        },
        {
          id: "mat-argamassa",
          name: "Argamassa Colante (sacos de 20 kg)",
          spec: "Para revestimento — aproximadamente 60 sacos de 20 kg",
          unit: "sc",
          plannedMin: 60,
          plannedMax: 60,
          defaultUnitPrice: 28.00,
          stage: "Acabamento e Piso",
          keywords: ["argamassa", "ac-ii", "ac-iii", "ac2", "ac3", "cola piso"]
        }
      ]
    };
  },

  getMaterialSurveyConfig() {
    const defaults = this.getDefaultMaterialSurvey();
    const info = this.state.projectInfo || {};
    const saved = info.materialSurvey || {};
    const customPrices = saved.customPrices || {};
    const customQuantities = saved.customQuantities || {};

    return {
      ...defaults,
      ...saved,
      items: defaults.items.map(item => ({
        ...item,
        customUnitPrice: customPrices[item.id] !== undefined ? Number(customPrices[item.id]) : null,
        plannedMax: customQuantities[item.id]?.max !== undefined ? Number(customQuantities[item.id].max) : item.plannedMax,
        plannedMin: customQuantities[item.id]?.min !== undefined ? Number(customQuantities[item.id].min) : item.plannedMin
      }))
    };
  },

  updateMaterialSurveyPrice(itemId, newPrice) {
    const info = this.state.projectInfo || {};
    const saved = info.materialSurvey || {};
    const customPrices = { ...(saved.customPrices || {}) };
    const val = parseFloat(newPrice);
    if (!isNaN(val) && val >= 0) {
      customPrices[itemId] = val;
    } else {
      delete customPrices[itemId];
    }
    this.saveProjectInfo({
      materialSurvey: {
        ...saved,
        customPrices
      }
    });
  },

  extractMaterialContribution(purchase, surveyItem) {
    const itemText = String(purchase.item || "").toLowerCase();
    const fullText = `${purchase.item || ""} ${purchase.notes || ""}`.toLowerCase();
    const unit = String(purchase.unit || "").toLowerCase();
    const qty = Number(purchase.quantity || 0);
    const total = Number(purchase.totalPrice || 0);

    // Faz o cruzamento exclusivamente pelo nome do item comprado (evita falso positivo quando `notes` cita outro item da mesma NF-e)
    let matched = false;
    if (surveyItem.id === "mat-cal") {
      matched = /\bcal\b/.test(itemText) || itemText.includes("cal hidratada");
    } else if (surveyItem.id === "mat-piso") {
      const cleanText = itemText.replace(/contrapiso/g, "");
      matched = surveyItem.keywords.some(k => cleanText.includes(k));
    } else {
      matched = surveyItem.keywords.some(k => itemText.includes(k));
    }

    if (!matched) return null;

    // Caso especial 1: Compra combinada contendo Areia + Brita na mesma linha
    const hasAreia = itemText.includes("areia");
    const hasBrita = itemText.includes("brita") || itemText.includes("pedra britada");
    if ((surveyItem.id === "mat-areia" || surveyItem.id === "mat-pedra") && hasAreia && hasBrita) {
      const m3Matches = [...itemText.matchAll(/(\d+(?:[.,]\d+)?)\s*m[³3]/gi)].map(m => parseFloat(m[1].replace(",", ".")));
      if (m3Matches.length >= 2) {
        const areiaQty = m3Matches[0];
        const britaQty = m3Matches[1];
        const sumQty = areiaQty + britaQty;
        const itemQty = surveyItem.id === "mat-areia" ? areiaQty : britaQty;
        const itemCost = sumQty > 0 ? total * (itemQty / sumQty) : total / 2;
        return { qty: itemQty, cost: itemCost };
      }
      return { qty: qty / 2, cost: total / 2 };
    }

    // Caso especial 2: Areia ou Pedra comprada em toneladas (tn), mas descrição informa m³ (ex: "(2m³ / 2,880 TN)")
    if ((surveyItem.id === "mat-areia" || surveyItem.id === "mat-pedra") && (unit === "tn" || unit === "t" || unit === "kg")) {
      const m3Match = fullText.match(/(\d+(?:[.,]\d+)?)\s*m[³3]/i);
      if (m3Match) {
        return { qty: parseFloat(m3Match[1].replace(",", ".")), cost: total };
      }
      if (unit === "tn" || unit === "t") {
        return { qty: Number((qty / 1.45).toFixed(2)), cost: total };
      }
    }

    return { qty, cost: total };
  },

  getMaterialSurveyAnalysis() {
    const config = this.getMaterialSurveyConfig();
    const purchases = this.state.purchases || [];

    let totalSpentMatched = 0;
    let totalRemainingMinCost = 0;
    let totalRemainingMaxCost = 0;
    let totalForecastMinCost = 0;
    let totalForecastMaxCost = 0;
    let completedCount = 0;
    let progressSum = 0;

    const rows = config.items.map(item => {
      let boughtQty = 0;
      let spentAmount = 0;
      const matchedPurchases = [];

      purchases.forEach(p => {
        const contrib = this.extractMaterialContribution(p, item);
        if (contrib && contrib.qty > 0) {
          boughtQty += contrib.qty;
          spentAmount += contrib.cost;
          matchedPurchases.push({
            id: p.id,
            date: p.date,
            item: p.item,
            supplier: p.supplier,
            qty: contrib.qty,
            cost: contrib.cost,
            status: p.status
          });
        }
      });

      boughtQty = Number(boughtQty.toFixed(2));
      spentAmount = Number(spentAmount.toFixed(2));

      const avgPaidUnitPrice = boughtQty > 0 ? Number((spentAmount / boughtQty).toFixed(2)) : 0;
      // Preço unitário usado na previsão: se o usuário editou manualmente, usa o manual;
      // senão, se já houve compra real do material, usa o preço médio real pago; senão, usa o padrão de mercado.
      let effectiveUnitPrice = item.defaultUnitPrice;
      let priceSource = "Estimado";
      if (item.customUnitPrice !== null && item.customUnitPrice >= 0) {
        effectiveUnitPrice = item.customUnitPrice;
        priceSource = "Manual";
      } else if (avgPaidUnitPrice > 0) {
        effectiveUnitPrice = avgPaidUnitPrice;
        priceSource = "Média Real";
      }

      const remainingMin = Math.max(0, Number((item.plannedMin - boughtQty).toFixed(2)));
      const remainingMax = Math.max(0, Number((item.plannedMax - boughtQty).toFixed(2)));

      const remainingMinCost = Number((remainingMin * effectiveUnitPrice).toFixed(2));
      const remainingMaxCost = Number((remainingMax * effectiveUnitPrice).toFixed(2));

      const forecastMinCost = Number((spentAmount + remainingMinCost).toFixed(2));
      const forecastMaxCost = Number((spentAmount + remainingMaxCost).toFixed(2));

      const progressPercent = item.plannedMax > 0
        ? Math.min(100, Number(((boughtQty / item.plannedMax) * 100).toFixed(1)))
        : 0;

      if (boughtQty >= item.plannedMin && item.plannedMin > 0) {
        completedCount++;
      }
      progressSum += progressPercent;

      totalSpentMatched += spentAmount;
      totalRemainingMinCost += remainingMinCost;
      totalRemainingMaxCost += remainingMaxCost;
      totalForecastMinCost += forecastMinCost;
      totalForecastMaxCost += forecastMaxCost;

      return {
        ...item,
        boughtQty,
        spentAmount,
        avgPaidUnitPrice,
        effectiveUnitPrice,
        priceSource,
        remainingMin,
        remainingMax,
        remainingMinCost,
        remainingMaxCost,
        forecastMinCost,
        forecastMaxCost,
        progressPercent,
        matchedPurchases
      };
    });

    // Cruzamento do detalhamento dos 100 sacos de cimento
    const cementRow = rows.find(r => r.id === "mat-cimento") || { boughtQty: 0, effectiveUnitPrice: 39.5, remainingMax: 100, remainingMaxCost: 3950 };
    let cementPool = cementRow.boughtQty;
    const cementBreakdown = config.cementBreakdown.map(step => {
      const covered = Math.min(step.qty, Math.max(0, cementPool));
      cementPool = Math.max(0, cementPool - covered);
      const missing = Math.max(0, Number((step.qty - covered).toFixed(2)));
      const pct = step.qty > 0 ? Math.min(100, (covered / step.qty) * 100) : 0;
      return {
        ...step,
        covered: Number(covered.toFixed(2)),
        missing,
        pct,
        estMissingCost: Number((missing * cementRow.effectiveUnitPrice).toFixed(2))
      };
    });

    const overallProgress = rows.length > 0 ? Number((progressSum / rows.length).toFixed(1)) : 0;

    return {
      config,
      rows,
      cementRow,
      cementBreakdown,
      totalSpentMatched: Number(totalSpentMatched.toFixed(2)),
      totalRemainingMinCost: Number(totalRemainingMinCost.toFixed(2)),
      totalRemainingMaxCost: Number(totalRemainingMaxCost.toFixed(2)),
      totalForecastMinCost: Number(totalForecastMinCost.toFixed(2)),
      totalForecastMaxCost: Number(totalForecastMaxCost.toFixed(2)),
      completedCount,
      totalItems: rows.length,
      overallProgress
    };
  },

  getLaborSummary() {
    const labor = this.state.labor || [];
    const budgets = this.state.budgets || [];
    const info = this.state.projectInfo || {};
    const scheduleConfig = this.getLaborScheduleConfig();

    const budgetStagesPlanned = budgets
      .filter(b => b.category === "Mão de Obra")
      .reduce((acc, b) => acc + Number(b.plannedAmount || 0), 0);

    const customLaborBudget = Number(info.laborBudget || 0);
    const totalPlanned = customLaborBudget > 0
      ? customLaborBudget
      : (budgetStagesPlanned > 0 ? budgetStagesPlanned : scheduleConfig.totalContract);

    // Total de pagamentos já realizados via PIX / recibos (status === "Pago")
    const totalPaid = labor
      .filter(l => l.status === "Pago")
      .reduce((acc, l) => acc + Number(l.totalPrice || 0), 0);

    // Total de pendências lançadas como linhas na tabela
    const totalPendingInTable = labor
      .filter(l => l.status !== "Pago")
      .reduce((acc, l) => acc + Number(l.totalPrice || 0), 0);

    // Saldo restante a pagar:
    // Se o usuário estipulou o Contrato / Orçamento Total, o valor a pagar é exatamente
    // Contrato Total - Já Pago (ex: 56.746 - 3.500 = 53.246)!
    const remainingToPay = totalPlanned > 0
      ? Math.max(0, totalPlanned - totalPaid)
      : totalPendingInTable;

    const progressPercent = totalPlanned > 0 ? Math.min(100, (totalPaid / totalPlanned) * 100) : 0;

    const byContractType = { Diária: 0, Empreitada: 0, Mensal: 0 };
    let withReceiptCount = 0;
    let withoutReceiptCount = 0;

    labor.forEach(l => {
      byContractType[l.contractType] = (byContractType[l.contractType] || 0) + Number(l.totalPrice || 0);
      if (l.receiptUrl && String(l.receiptUrl).trim().length > 0) {
        withReceiptCount++;
      } else {
        withoutReceiptCount++;
      }
    });

    const workerNames = [...new Set(labor.map(l => l.workerName).filter(Boolean))];
    const roles = [...new Set(labor.map(l => l.role).filter(Boolean))];

    return {
      totalPlanned,
      totalSpent: totalPaid,
      totalPaid,
      totalPending: remainingToPay,
      totalPendingInTable,
      remainingToPay,
      remainingBalance: remainingToPay,
      progressPercent,
      byContractType,
      withReceiptCount,
      withoutReceiptCount,
      workerNames,
      roles,
      count: labor.length
    };
  },

  formatCurrency(value) {
    const num = Number(value) || 0;
    return num.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  formatDateBR(dateStr) {
    if (!dateStr) return "—";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  },

  // =========================================================================
  // CRUD COM SINCRONIZAÇÃO AUTOMÁTICA NO BANCO DE DADOS (SUPABASE)
  // =========================================================================

  // 0. Dados Gerais da Obra (Nome da Obra, Cliente, Orçamento Global)
  updateProjectInfo(infoData) {
    return this.saveProjectInfo(infoData);
  },

  saveProjectInfo(infoData) {
    this.state.projectInfo = {
      ...(this.state.projectInfo || {}),
      ...infoData
    };
    this.saveLocalOnly();
    if (window.ObraDB) {
      window.ObraDB.syncRecordUpsert("obra_quotations", {
        id: "__project_info__",
        qty: "META",
        material: "PROJECT_INFO",
        prices: this.state.projectInfo,
        winner: "",
        status: "ACTIVE",
        updated_at: new Date().toISOString()
      });
    }
  },

  // 1. Orçamentos
  saveBudget(budgetData) {
    let savedItem = null;
    if (budgetData.id) {
      const idx = this.state.budgets.findIndex(b => b.id === budgetData.id);
      if (idx !== -1) {
        this.state.budgets[idx] = { ...this.state.budgets[idx], ...budgetData };
        savedItem = this.state.budgets[idx];
      }
    } else {
      budgetData.id = "etapa-" + Date.now();
      this.state.budgets.push(budgetData);
      savedItem = budgetData;
    }
    this.saveLocalOnly();
    if (savedItem && window.ObraDB) {
      window.ObraDB.syncRecordUpsert("obra_budgets", window.ObraDB.mapBudgetToRow(savedItem));
    }
  },

  deleteBudget(id) {
    this.state.budgets = this.state.budgets.filter(b => b.id !== id);
    this.saveLocalOnly();
    if (window.ObraDB) {
      window.ObraDB.syncRecordDelete("obra_budgets", id);
    }
  },

  // 2. Compras
  savePurchase(purchaseData) {
    let savedItem = null;
    if (purchaseData.id) {
      const idx = this.state.purchases.findIndex(p => p.id === purchaseData.id);
      if (idx !== -1) {
        this.state.purchases[idx] = { ...this.state.purchases[idx], ...purchaseData };
        savedItem = this.state.purchases[idx];
      }
    } else {
      purchaseData.id = "comp-" + Date.now();
      this.state.purchases.unshift(purchaseData);
      savedItem = purchaseData;
    }
    this.saveLocalOnly();
    if (savedItem && window.ObraDB) {
      window.ObraDB.syncRecordUpsert("obra_purchases", window.ObraDB.mapPurchaseToRow(savedItem));
    }
  },

  togglePurchaseStatus(id) {
    const item = this.state.purchases.find(p => p.id === id);
    if (item) {
      item.status = item.status === "Pago" ? "Pendente" : "Pago";
      this.saveLocalOnly();
      if (window.ObraDB) {
        window.ObraDB.syncRecordUpsert("obra_purchases", window.ObraDB.mapPurchaseToRow(item));
      }
    }
  },

  deletePurchase(id) {
    this.state.purchases = this.state.purchases.filter(p => p.id !== id);
    this.saveLocalOnly();
    if (window.ObraDB) {
      window.ObraDB.syncRecordDelete("obra_purchases", id);
    }
  },

  // 3. Equipamentos
  saveEquipment(equipData) {
    let savedItem = null;
    if (equipData.id) {
      const idx = this.state.equipments.findIndex(e => e.id === equipData.id);
      if (idx !== -1) {
        this.state.equipments[idx] = { ...this.state.equipments[idx], ...equipData };
        savedItem = this.state.equipments[idx];
      }
    } else {
      equipData.id = "eq-" + Date.now();
      this.state.equipments.unshift(equipData);
      savedItem = equipData;
    }
    this.saveLocalOnly();
    if (savedItem && window.ObraDB) {
      window.ObraDB.syncRecordUpsert("obra_equipments", window.ObraDB.mapEquipmentToRow(savedItem));
    }
  },

  markEquipmentReturned(id) {
    const item = this.state.equipments.find(e => e.id === id);
    if (item) {
      const refDate = (this.state.projectInfo && this.state.projectInfo.referenceDate) || "2026-11-10";
      item.rentalStatus = "Devolvido";
      item.actualReturnDate = refDate;
      this.saveLocalOnly();
      if (window.ObraDB) {
        window.ObraDB.syncRecordUpsert("obra_equipments", window.ObraDB.mapEquipmentToRow(item));
      }
    }
  },

  deleteEquipment(id) {
    this.state.equipments = this.state.equipments.filter(e => e.id !== id);
    this.saveLocalOnly();
    if (window.ObraDB) {
      window.ObraDB.syncRecordDelete("obra_equipments", id);
    }
  },

  // 4. Mão de Obra
  saveLabor(laborData) {
    let savedItem = null;
    if (laborData.id) {
      const idx = this.state.labor.findIndex(l => l.id === laborData.id);
      if (idx !== -1) {
        this.state.labor[idx] = { ...this.state.labor[idx], ...laborData };
        savedItem = this.state.labor[idx];
      }
    } else {
      laborData.id = "mo-" + Date.now();
      this.state.labor.unshift(laborData);
      savedItem = laborData;
    }
    this.saveLocalOnly();
    if (savedItem && window.ObraDB) {
      window.ObraDB.syncRecordUpsert("obra_labor", window.ObraDB.mapLaborToRow(savedItem));
    }
  },

  toggleLaborStatus(id) {
    const item = this.state.labor.find(l => l.id === id);
    if (item) {
      item.status = item.status === "Pago" ? "Pendente" : "Pago";
      this.saveLocalOnly();
      if (window.ObraDB) {
        window.ObraDB.syncRecordUpsert("obra_labor", window.ObraDB.mapLaborToRow(item));
      }
    }
  },

  deleteLabor(id) {
    this.state.labor = this.state.labor.filter(l => l.id !== id);
    this.saveLocalOnly();
    if (window.ObraDB) {
      window.ObraDB.syncRecordDelete("obra_labor", id);
    }
  },

  // 5. Galeria de Fotos da Obra (Diário Fotográfico)
  savePhoto(photoData) {
    if (!Array.isArray(this.state.photos)) {
      this.state.photos = [];
    }
    let savedItem = null;
    if (photoData.id) {
      const idx = this.state.photos.findIndex(p => p.id === photoData.id);
      if (idx !== -1) {
        this.state.photos[idx] = { ...this.state.photos[idx], ...photoData };
        savedItem = this.state.photos[idx];
      }
    } else {
      photoData.id = "foto-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6);
      this.state.photos.unshift(photoData);
      savedItem = photoData;
    }
    this.saveLocalOnly();
    if (savedItem && window.ObraDB) {
      window.ObraDB.syncRecordUpsert("obra_photos", window.ObraDB.mapPhotoToRow(savedItem));
    }
    return savedItem;
  },

  deletePhoto(id) {
    if (!Array.isArray(this.state.photos)) return;
    const target = this.state.photos.find(p => p.id === id);
    this.state.photos = this.state.photos.filter(p => p.id !== id);
    this.saveLocalOnly();
    if (window.ObraDB) {
      window.ObraDB.syncRecordDelete("obra_photos", id);
      if (target) {
        window.ObraDB.deleteGalleryPhotoFromStorage(target);
      }
    }
  }
};
