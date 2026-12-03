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
  }
};
