/**
 * Controlador Principal de UI/UX - ObraControl Pro
 */

window.ObraApp = {
  currentTab: "dashboard",
  budgetSubTab: "etapas", // 'etapas' | 'cotacoes'
  laborSubTab: "pagamentos", // 'pagamentos' | 'cronograma'
  categoryChartType: "doughnut", // 'doughnut' | 'bar'
  laborChartMode: "accumulated", // 'accumulated' | 'monthly'
  charts: {
    categoryChart: null,
    stageChart: null,
    laborEvolutionChart: null,
    surveyFinanceChart: null
  },

  // Estado de Filtros e Paginação das Tabelas
  filters: {
    purchases: { search: "", stage: "ALL", status: "ALL", category: "ALL", page: 1, perPage: 6 },
    equipments: { search: "", status: "ALL", page: 1, perPage: 6 },
    labor: { search: "", contractType: "ALL", status: "ALL", hasReceipt: "ALL", page: 1, perPage: 8 },
    photos: { search: "", stage: "ALL", area: "ALL", sort: "DESC", groupBy: "DATE" }
  },
  galleryModalList: [],
  galleryModalIndex: -1,

  init() {
    window.ObraStore.init();
    this.bindGlobalEvents();
    this.updateHeaderContext();
    this.renderAll();
    if (window.ObraDB) {
      window.ObraDB.init();
    }
  },

  bindGlobalEvents() {
    // Atalhos de teclado (ESC fecha modal/drawer, setas navegam na galeria)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closeDrawer();
        this.closeReceiptModal();
        this.closeMobileMoreSheet();
      } else if (e.key === "ArrowLeft" && this.galleryModalIndex >= 0) {
        this.stepGalleryLightbox(-1);
      } else if (e.key === "ArrowRight" && this.galleryModalIndex >= 0) {
        this.stepGalleryLightbox(1);
      }
    });
  },

  switchTab(tabName) {
    if (tabName === "admin" && (!window.ObraDB || !window.ObraDB.isMasterAdmin())) {
      this.openLoginDrawer();
      return;
    }
    this.currentTab = tabName;
    // Atualiza navegação lateral (Desktop) e inferior (Mobile)
    document.querySelectorAll("[data-nav-tab]").forEach(btn => {
      const isTarget = btn.getAttribute("data-nav-tab") === tabName;
      const isMasterBtn = btn.classList.contains("master-admin-only");
      const hiddenClass = (isMasterBtn && (!window.ObraDB || !window.ObraDB.isMasterAdmin())) ? " hidden" : "";
      if (btn.classList.contains("desktop-nav-btn")) {
        const hasBetween = btn.querySelector(".equip-alert-badge, .labor-alert-badge") || isMasterBtn;
        const alignClass = hasBetween ? "justify-between" : "gap-3";
        btn.className = (isTarget
          ? `desktop-nav-btn w-full flex items-center ${alignClass} px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-amber-500 text-slate-950 shadow-sm transition-all`
          : `desktop-nav-btn w-full flex items-center ${alignClass} px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all`) + (isMasterBtn ? " master-admin-only" : "") + hiddenClass;
      } else if (btn.classList.contains("mobile-nav-btn")) {
        btn.className = (isTarget
          ? "mobile-nav-btn relative flex flex-col items-center justify-center py-2 px-1 text-amber-600 font-semibold border-t-2 border-amber-500 transition-all"
          : "mobile-nav-btn relative flex flex-col items-center justify-center py-2 px-1 text-slate-500 hover:text-slate-800 border-t-2 border-transparent transition-all") + (isMasterBtn ? " master-admin-only" : "") + hiddenClass;
      }
    });

    // Exibe a view correspondente
    document.querySelectorAll("[data-view-section]").forEach(sec => {
      if (sec.getAttribute("data-view-section") === tabName) {
        sec.classList.remove("hidden");
      } else {
        sec.classList.add("hidden");
      }
    });

    this.updateHeaderContext();
    this.renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  updateHeaderContext() {
    const map = {
      dashboard: { badge: "Visão Geral", action: "Nova Compra" },
      orcamentos: { badge: "Orçamentos & Cotações", action: "Nova Etapa" },
      compras: { badge: "Controle de Compras", action: "Nova Compra" },
      levantamento: { badge: "Levantamento Materiais", action: "Nova Compra" },
      equipamentos: { badge: "Aluguel Equipamentos", action: "Nova Locação" },
      "mao-de-obra": { badge: "Mão de Obra", action: "Inserir PIX" },
      galeria: { badge: "Galeria de Fotos", action: "Enviar Fotos" },
      admin: { badge: "Admin & Banco BD", action: "Nova Compra" }
    };
    const cfg = map[this.currentTab] || map.dashboard;
    const badgeEl = document.getElementById("header-current-tab-badge");
    const actionLabelEl = document.getElementById("header-primary-action-label");
    if (badgeEl) badgeEl.textContent = cfg.badge;
    if (actionLabelEl) actionLabelEl.textContent = cfg.action;
  },

  runHeaderPrimaryAction() {
    if (this.currentTab === "mao-de-obra") return this.openLaborDrawer();
    if (this.currentTab === "galeria") return this.openPhotoUploadDrawer();
    if (this.currentTab === "equipamentos") return this.openEquipmentDrawer();
    if (this.currentTab === "orcamentos") return this.openBudgetDrawer();
    return this.openPurchaseDrawer();
  },

  openMobileMoreSheet() {
    const el = document.getElementById("mobile-more-sheet");
    if (el) el.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
  },

  closeMobileMoreSheet() {
    const el = document.getElementById("mobile-more-sheet");
    if (el) el.classList.add("hidden");
  },

  switchLaborSubTab(sub) {
    this.laborSubTab = sub;
    const pPag = document.getElementById("labor-subpanel-pagamentos");
    const pCro = document.getElementById("labor-subpanel-cronograma");
    const bPag = document.getElementById("labor-subtab-btn-pagamentos");
    const bCro = document.getElementById("labor-subtab-btn-cronograma");

    if (pPag && pCro && bPag && bCro) {
      if (sub === "pagamentos") {
        pPag.classList.remove("hidden");
        pCro.classList.add("hidden");
        bPag.className = "flex-1 sm:flex-none px-4 py-2 text-xs sm:text-sm font-bold rounded-lg bg-slate-900 text-white shadow-2xs transition-all cursor-pointer";
        bCro.className = "flex-1 sm:flex-none px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg text-slate-600 hover:text-slate-900 transition-all cursor-pointer";
      } else {
        pCro.classList.remove("hidden");
        pPag.classList.add("hidden");
        bCro.className = "flex-1 sm:flex-none px-4 py-2 text-xs sm:text-sm font-bold rounded-lg bg-slate-900 text-white shadow-2xs transition-all cursor-pointer";
        bPag.className = "flex-1 sm:flex-none px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg text-slate-600 hover:text-slate-900 transition-all cursor-pointer";
        const analysis = window.ObraStore.getLaborScheduleAnalysis();
        this.renderLaborEvolutionChart(analysis);
      }
    }
    if (window.lucide) window.lucide.createIcons();
  },

  showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const styles = {
      success: "bg-slate-900 text-white border-emerald-500/60",
      error: "bg-red-950 text-red-50 border-red-500",
      warning: "bg-amber-950 text-amber-50 border-amber-500",
      info: "bg-slate-900 text-slate-100 border-blue-500/60"
    };
    const icons = {
      success: "check-circle-2",
      error: "alert-triangle",
      warning: "bell-ring",
      info: "info"
    };
    const iconColors = {
      success: "text-emerald-400",
      error: "text-red-400",
      warning: "text-amber-400",
      info: "text-blue-400"
    };

    const toast = document.createElement("div");
    toast.className = `pointer-events-auto toast-enter flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-xs sm:text-sm font-semibold ${styles[type] || styles.success}`;
    toast.innerHTML = `
      <i data-lucide="${icons[type] || icons.success}" class="w-4 h-4 shrink-0 ${iconColors[type] || iconColors.success}"></i>
      <span class="flex-1 leading-snug">${message}</span>
    `;
    container.appendChild(toast);
    if (window.lucide) window.lucide.createIcons();

    setTimeout(() => {
      toast.style.transition = "opacity 0.25s ease, transform 0.25s ease";
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  },

  previewSelectedImages(inputEl, previewContainerId) {
    const box = document.getElementById(previewContainerId);
    if (!box || !inputEl || !inputEl.files) return;
    const files = Array.from(inputEl.files);
    if (files.length === 0) {
      box.innerHTML = "";
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    box.innerHTML = `<div class="text-[11px] font-bold text-slate-600 mb-1.5">${files.length} imagem(ns) selecionada(s) para envio:</div><div class="grid grid-cols-3 sm:grid-cols-4 gap-2" id="${previewContainerId}-grid"></div>`;
    const grid = document.getElementById(`${previewContainerId}-grid`);
    files.slice(0, 8).forEach(file => {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
      if (isPdf) {
        const wrap = document.createElement("div");
        wrap.className = "col-span-2 sm:col-span-3 flex items-center gap-2.5 p-2.5 rounded-xl border border-red-200 bg-red-50/70 text-red-900";
        wrap.innerHTML = `<i data-lucide="file-text" class="w-5 h-5 text-red-600 shrink-0"></i><div class="min-w-0"><p class="text-xs font-bold truncate">${file.name}</p><p class="text-[10px] text-red-700">Documento PDF pronto para envio</p></div>`;
        grid.appendChild(wrap);
        if (window.lucide) window.lucide.createIcons();
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (!grid) return;
        const wrap = document.createElement("div");
        wrap.className = "aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100";
        wrap.innerHTML = `<img src="${ev.target.result}" class="w-full h-full object-cover" />`;
        grid.appendChild(wrap);
      };
      reader.readAsDataURL(file);
    });
  },

  renderAll() {
    const summary = window.ObraStore.getFinancialSummary();
    this.renderHeaderStats(summary);
    this.renderDashboard(summary);
    this.renderBudgetsModule(summary);
    this.renderPurchasesModule();
    this.renderMaterialSurveyModule();
    this.renderEquipmentsModule(summary);
    this.renderLaborModule();
    this.renderGalleryModule();
    this.renderAdminModule();

    if (window.ObraDB) {
      window.ObraDB.updateStatusUI();
    }

    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  renderHeaderStats(summary) {
    const info = window.ObraStore.state.projectInfo || {};
    const projectTitleEl = document.getElementById("header-project-name");
    if (projectTitleEl) {
      projectTitleEl.textContent = info.name || "ObraControl Pro — Gestão de Obras";
    }
    const clientSubEl = document.getElementById("header-client-subtitle");
    if (clientSubEl) {
      const clientText = info.client ? `Proprietário: <strong>${info.client}</strong>` : "Controle Financeiro em Tempo Real";
      const refDate = window.ObraStore.formatDateBR(info.referenceDate || "2026-11-10");
      clientSubEl.innerHTML = `${clientText} • Data Base: <strong>${refDate}</strong>`;
    }
    const sidebarClientEl = document.getElementById("sidebar-client-name");
    if (sidebarClientEl) {
      sidebarClientEl.textContent = info.client || "Painel Ativo";
    }
    const plannedSubEl = document.getElementById("kpi-planned-sub");
    if (plannedSubEl) {
      const stagesCount = (window.ObraStore.state.budgets || []).length;
      if (Number(info.customTotalBudget) > 0) {
        plannedSubEl.textContent = `Orçamento Global Fixo (${stagesCount} etapas)`;
      } else {
        plannedSubEl.textContent = `Soma automática de ${stagesCount} etapas`;
      }
    }

    // Badge de alertas de equipamentos no menu
    const alertCount = summary.equipmentAlerts.length;
    document.querySelectorAll(".equip-alert-badge").forEach(badge => {
      if (alertCount > 0) {
        badge.textContent = alertCount;
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    });

    // Badge de aviso de pagamento quinzenal de mão de obra no menu
    const laborSchedule = window.ObraStore.getLaborScheduleAnalysis();
    const laborAlertCount = laborSchedule.urgentAlerts.length;
    document.querySelectorAll(".labor-alert-badge").forEach(badge => {
      if (laborAlertCount > 0) {
        badge.textContent = laborAlertCount;
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    });
  },

  // =========================================================================
  // 1. DASHBOARD (VISÃO GERAL)
  // =========================================================================
  renderDashboard(summary) {
    const fmt = window.ObraStore.formatCurrency;

    // 4 Cards Principais
    document.getElementById("kpi-planned").textContent = fmt(summary.totalPlanned);
    document.getElementById("kpi-spent").textContent = fmt(summary.totalSpent);
    document.getElementById("kpi-paid-sub").textContent = `Pago: ${fmt(summary.totalPaid)}`;
    document.getElementById("kpi-pending-sub").textContent = `Pendente: ${fmt(summary.totalPending)}`;

    const balanceEl = document.getElementById("kpi-balance");
    balanceEl.textContent = fmt(summary.remainingBalance);
    if (summary.remainingBalance < 0) {
      balanceEl.className = "text-2xl sm:text-3xl font-extrabold text-red-600 font-mono-num tracking-tight";
    } else {
      balanceEl.className = "text-2xl sm:text-3xl font-extrabold text-emerald-600 font-mono-num tracking-tight";
    }

    const pct = Math.min(999, Math.max(0, summary.progressPercent));
    document.getElementById("kpi-progress-pct").textContent = `${pct.toFixed(1)}%`;

    const progressBar = document.getElementById("kpi-progress-bar");
    progressBar.style.width = `${Math.min(100, pct)}%`;
    if (pct > 100) {
      progressBar.className = "h-2.5 rounded-full bg-red-600 transition-all duration-500";
    } else if (pct > 85) {
      progressBar.className = "h-2.5 rounded-full bg-amber-500 transition-all duration-500";
    } else {
      progressBar.className = "h-2.5 rounded-full bg-blue-600 transition-all duration-500";
    }

    const statusText = document.getElementById("kpi-progress-status");
    if (pct > 100) {
      statusText.innerHTML = `<span class="text-red-600 font-semibold">Orçamento excedido em ${(pct - 100).toFixed(1)}%</span>`;
    } else if (pct > 85) {
      statusText.innerHTML = `<span class="text-amber-600 font-semibold">Atenção: limite próximo (${(100 - pct).toFixed(1)}% livre)</span>`;
    } else {
      statusText.innerHTML = `<span class="text-emerald-600 font-medium">Dentro do planejado (${(100 - pct).toFixed(1)}% disponível)</span>`;
    }

    // Legenda rápida das 4 categorias abaixo do gráfico
    const catContainer = document.getElementById("dashboard-category-pills");
    if (catContainer) {
      const catMeta = [
        { key: "Materiais", color: "bg-blue-600", light: "bg-blue-50 text-blue-800 border-blue-200" },
        { key: "Mão de Obra", color: "bg-emerald-600", light: "bg-emerald-50 text-emerald-800 border-emerald-200" },
        { key: "Equipamentos", color: "bg-violet-600", light: "bg-violet-50 text-violet-800 border-violet-200" },
        { key: "Taxas", color: "bg-pink-600", light: "bg-pink-50 text-pink-800 border-pink-200" }
      ];

      catContainer.innerHTML = catMeta.map(c => {
        const val = summary.byCategory[c.key] || 0;
        const share = summary.totalSpent > 0 ? ((val / summary.totalSpent) * 100).toFixed(1) : "0.0";
        return `
          <div class="p-3 rounded-xl border ${c.light} flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="w-3 h-3 rounded-full ${c.color} shrink-0"></span>
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider opacity-80">${c.key}</p>
                <p class="text-sm font-bold font-mono-num">${fmt(val)}</p>
              </div>
            </div>
            <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-white/80">${share}%</span>
          </div>
        `;
      }).join("");
    }

    // Painel de Alertas de Canteiro no Dashboard
    this.renderDashboardAlerts(summary);

    // Últimas compras com comprovante no Dashboard
    this.renderDashboardRecentPurchases();

    // Renderizar Gráficos se a aba dashboard estiver visível
    if (this.currentTab === "dashboard") {
      this.renderCharts(summary);
    }
  },

  renderDashboardAlerts(summary) {
    const container = document.getElementById("dashboard-alerts-list");
    if (!container) return;

    const alertsHtml = [];
    const fmt = window.ObraStore.formatCurrency;

    // 1. Alertas de Equipamentos (Atrasados ou Vencendo em breve)
    summary.equipmentAlerts.forEach(({ equipment, alert }) => {
      const isOverdue = alert.code === "OVERDUE";
      alertsHtml.push(`
        <div class="p-3.5 rounded-xl border ${isOverdue ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'} flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="p-2 rounded-lg ${isOverdue ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'} shrink-0 mt-0.5">
              <i data-lucide="${alert.icon}" class="w-4 h-4"></i>
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-xs font-bold uppercase px-2 py-0.5 rounded-full ${isOverdue ? 'bg-red-200 text-red-900' : 'bg-amber-200 text-amber-900'}">${alert.label}</span>
                <h4 class="text-sm font-bold text-slate-900">${equipment.name}</h4>
              </div>
              <p class="text-xs text-slate-600 mt-1">${alert.description} • Fornecedor: <strong>${equipment.supplier}</strong> (Previsto: ${window.ObraStore.formatDateBR(equipment.expectedReturnDate)})</p>
            </div>
          </div>
          <button onclick="window.ObraApp.switchTab('equipamentos')" class="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 shrink-0 shadow-2xs">
            Resolver
          </button>
        </div>
      `);
    });

    // 1B. Alertas de Pagamento Quinzenal de Mão de Obra (a cada 15 dias desde 20/11)
    const laborSchedule = window.ObraStore.getLaborScheduleAnalysis();
    if (laborSchedule.urgentAlerts.length > 0) {
      const next = laborSchedule.urgentAlerts[0];
      const isUrgent = next.statusCode === "OVERDUE" || next.statusCode === "DUE_TODAY";
      alertsHtml.push(`
        <div class="p-3.5 rounded-xl border ${isUrgent ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'} flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="p-2 rounded-lg ${isUrgent ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'} shrink-0 mt-0.5">
              <i data-lucide="bell-ring" class="w-4 h-4"></i>
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-xs font-bold uppercase px-2 py-0.5 rounded-full ${isUrgent ? 'bg-red-200 text-red-900' : 'bg-amber-200 text-amber-900'}">${next.statusLabel}</span>
                <h4 class="text-sm font-bold text-slate-900">Pagamento Quinzenal: ${next.title}</h4>
              </div>
              <p class="text-xs text-slate-600 mt-1">Vencimento: <strong>${window.ObraStore.formatDateBR(next.dueDate)}</strong> • Valor previsto restante: <strong class="font-mono-num text-slate-900">${fmt(next.remainingDue)}</strong> (Ciclo de ${laborSchedule.config.intervalDays} dias).</p>
            </div>
          </div>
          <button onclick="window.ObraApp.switchTab('mao-de-obra')" class="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 shrink-0 shadow-2xs">
            Ver Mão de Obra
          </button>
        </div>
      `);
    }

    // 2. Pagamentos Pendentes (Compras + Mão de Obra)
    if (summary.totalPending > 0) {
      alertsHtml.push(`
        <div class="p-3.5 rounded-xl border bg-blue-50/70 border-blue-200 flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="p-2 rounded-lg bg-blue-100 text-blue-700 shrink-0 mt-0.5">
              <i data-lucide="calendar-clock" class="w-4 h-4"></i>
            </div>
            <div>
              <h4 class="text-sm font-bold text-slate-900">Pagamentos Comprometidos Pendentes: <span class="font-mono-num text-blue-700">${fmt(summary.totalPending)}</span></h4>
              <p class="text-xs text-slate-600 mt-0.5">Inclui faturas programadas de materiais (cimento restante), medições de mão de obra e locações a vencer.</p>
            </div>
          </div>
          <button onclick="window.ObraApp.switchTab('compras')" class="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 shrink-0 shadow-2xs">
            Ver Contas
          </button>
        </div>
      `);
    }

    if (alertsHtml.length === 0) {
      container.innerHTML = `
        <div class="p-6 text-center text-slate-500">
          <i data-lucide="check-circle" class="w-8 h-8 text-emerald-500 mx-auto mb-2"></i>
          <p class="text-sm font-medium text-slate-700">Tudo em dia no canteiro de obras!</p>
          <p class="text-xs text-slate-500">Nenhum equipamento atrasado ou pendência crítica.</p>
        </div>
      `;
    } else {
      container.innerHTML = alertsHtml.join("");
    }
  },

  renderDashboardRecentPurchases() {
    const tbody = document.getElementById("dashboard-recent-purchases");
    if (!tbody) return;
    const fmt = window.ObraStore.formatCurrency;
    const fmtDate = window.ObraStore.formatDateBR;

    const recent = (window.ObraStore.state.purchases || []).slice(0, 5);
    tbody.innerHTML = recent.map(p => {
      const isPaid = p.status === "Pago";
      return `
        <tr class="border-b border-slate-100 hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-3 text-xs font-mono-num text-slate-600 whitespace-nowrap">${fmtDate(p.date)}</td>
          <td class="py-3 px-3">
            <p class="text-xs font-semibold text-slate-900 line-clamp-1">${p.item}</p>
            <p class="text-[11px] text-slate-500">${p.supplier} • ${p.stage}</p>
          </td>
          <td class="py-3 px-3 text-right text-xs font-bold font-mono-num text-slate-900 whitespace-nowrap">${fmt(p.totalPrice)}</td>
          <td class="py-3 px-3 text-center whitespace-nowrap">
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
              <span class="w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-600' : 'bg-amber-600'}"></span>
              ${p.status}
            </span>
          </td>
          <td class="py-3 px-3 text-right whitespace-nowrap">
            ${p.receiptUrl ? `
              <button onclick="window.ObraApp.openPurchaseReceipt('${p.id}')" class="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg transition-colors cursor-pointer" title="Ver Nota / Orçamento">
                <i data-lucide="file-text" class="w-3.5 h-3.5"></i> Nota
              </button>
            ` : `<span class="text-xs text-slate-400">—</span>`}
          </td>
        </tr>
      `;
    }).join("");
  },

  setCategoryChartType(type) {
    this.categoryChartType = type;
    const btnDoughnut = document.getElementById("btn-chart-doughnut");
    const btnBar = document.getElementById("btn-chart-bar");
    if (btnDoughnut && btnBar) {
      if (type === "doughnut") {
        btnDoughnut.className = "px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-900 text-white shadow-2xs";
        btnBar.className = "px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900";
      } else {
        btnBar.className = "px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-900 text-white shadow-2xs";
        btnDoughnut.className = "px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900";
      }
    }
    const summary = window.ObraStore.getFinancialSummary();
    this.renderCharts(summary);
  },

  renderCharts(summary) {
    if (typeof Chart === "undefined") return;

    // 1. Gráfico de Gastos por Categoria
    const ctxCat = document.getElementById("chart-categories");
    if (ctxCat) {
      if (this.charts.categoryChart) {
        this.charts.categoryChart.destroy();
      }

      const labels = Object.keys(summary.byCategory);
      const dataValues = Object.values(summary.byCategory);
      const colors = ["#2563eb", "#10b981", "#8b5cf6", "#ec4899"];

      this.charts.categoryChart = new Chart(ctxCat, {
        type: this.categoryChartType,
        data: {
          labels,
          datasets: [
            {
              label: "Gasto Realizado (R$)",
              data: dataValues,
              backgroundColor: colors,
              borderColor: this.categoryChartType === "doughnut" ? "#ffffff" : colors,
              borderWidth: this.categoryChartType === "doughnut" ? 3 : 1,
              borderRadius: this.categoryChartType === "bar" ? 8 : 0,
              hoverOffset: 8
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: this.categoryChartType === "doughnut" ? "64%" : undefined,
          plugins: {
            legend: {
              display: this.categoryChartType === "doughnut",
              position: "bottom",
              labels: {
                usePointStyle: true,
                padding: 16,
                font: { family: "'Inter', sans-serif", size: 12, weight: "600" }
              }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const val = ctx.raw || 0;
                  const pct = summary.totalSpent > 0 ? ((val / summary.totalSpent) * 100).toFixed(1) : 0;
                  return ` ${ctx.label}: ${window.ObraStore.formatCurrency(val)} (${pct}%)`;
                }
              }
            }
          },
          scales: this.categoryChartType === "bar" ? {
            y: {
              beginAtZero: true,
              ticks: {
                callback: (v) => "R$ " + Number(v).toLocaleString("pt-BR")
              }
            }
          } : {}
        }
      });
    }

    // 2. Gráfico Orçado vs Realizado por Etapa
    const ctxStage = document.getElementById("chart-stages");
    if (ctxStage) {
      if (this.charts.stageChart) {
        this.charts.stageChart.destroy();
      }

      const stageLabels = summary.stageDetails.map(s =>
        s.stage.length > 22 ? s.stage.substring(0, 22) + "…" : s.stage
      );
      const plannedData = summary.stageDetails.map(s => s.plannedAmount);
      const actualData = summary.stageDetails.map(s => s.actualAmount);

      this.charts.stageChart = new Chart(ctxStage, {
        type: "bar",
        data: {
          labels: stageLabels,
          datasets: [
            {
              label: "Orçamento Previsto",
              data: plannedData,
              backgroundColor: "#cbd5e1",
              borderRadius: 6,
              barPercentage: 0.75
            },
            {
              label: "Valor Gasto (Realizado)",
              data: actualData,
              backgroundColor: summary.stageDetails.map(s =>
                s.percent > 100 ? "#ef4444" : s.percent > 85 ? "#f59e0b" : "#2563eb"
              ),
              borderRadius: 6,
              barPercentage: 0.75
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                usePointStyle: true,
                padding: 16,
                font: { family: "'Inter', sans-serif", size: 12, weight: "600" }
              }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${window.ObraStore.formatCurrency(ctx.raw)}`
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: (v) => "R$ " + Number(v).toLocaleString("pt-BR")
              }
            }
          }
        }
      });
    }
  },

  // =========================================================================
  // 2. GESTÃO DE ORÇAMENTOS E MAPA DE COTAÇÕES (PLANEJAMENTO)
  // =========================================================================
  switchBudgetSubTab(subTab) {
    this.budgetSubTab = subTab;
    const btnEtapas = document.getElementById("subtab-btn-etapas");
    const btnCotacoes = document.getElementById("subtab-btn-cotacoes");
    const panelEtapas = document.getElementById("subtab-panel-etapas");
    const panelCotacoes = document.getElementById("subtab-panel-cotacoes");

    if (subTab === "etapas") {
      btnEtapas.className = "px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900 text-white shadow-2xs transition-all";
      btnCotacoes.className = "px-4 py-2 text-sm font-medium rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all";
      panelEtapas.classList.remove("hidden");
      panelCotacoes.classList.add("hidden");
    } else {
      btnCotacoes.className = "px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900 text-white shadow-2xs transition-all";
      btnEtapas.className = "px-4 py-2 text-sm font-medium rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all";
      panelCotacoes.classList.remove("hidden");
      panelEtapas.classList.add("hidden");
    }
  },

  renderBudgetsModule(summary) {
    const fmt = window.ObraStore.formatCurrency;
    const cardsContainer = document.getElementById("budgets-stage-cards");
    if (cardsContainer) {
      cardsContainer.innerHTML = summary.stageDetails.map(item => {
        const pct = Math.min(999, Math.max(0, item.percent));
        const isOver = pct > 100;
        const isWarn = pct > 85 && pct <= 100;

        const barColor = isOver ? "bg-red-600" : isWarn ? "bg-amber-500" : "bg-blue-600";
        const badgeClass = isOver
          ? "bg-red-100 text-red-800 border-red-200"
          : isWarn
            ? "bg-amber-100 text-amber-800 border-amber-200"
            : "bg-emerald-50 text-emerald-700 border-emerald-200";
        const statusLabel = isOver ? "Orçamento Estourado" : isWarn ? "Alerta (>85%)" : "Dentro da Meta";

        return `
          <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between">
            <div>
              <div class="flex items-start justify-between gap-2 mb-3">
                <div>
                  <span class="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 mb-1.5">${item.category}</span>
                  <h3 class="text-base font-bold text-slate-900">${item.stage}</h3>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button onclick="window.ObraApp.openBudgetDrawer('${item.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors" title="Editar Etapa">
                    <i data-lucide="pencil" class="w-4 h-4"></i>
                  </button>
                  <button onclick="window.ObraApp.confirmDeleteBudget('${item.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors" title="Excluir Etapa">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                  </button>
                </div>
              </div>
              <p class="text-xs text-slate-500 mb-4 line-clamp-2">${item.description || "Sem descrição adicional."}</p>
            </div>

            <div>
              <div class="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 mb-3 text-center">
                <div>
                  <span class="block text-[10px] font-semibold uppercase text-slate-400">Previsto</span>
                  <span class="text-xs sm:text-sm font-bold font-mono-num text-slate-800">${fmt(item.plannedAmount)}</span>
                </div>
                <div class="border-x border-slate-100">
                  <span class="block text-[10px] font-semibold uppercase text-slate-400">Realizado</span>
                  <span class="text-xs sm:text-sm font-bold font-mono-num text-blue-600">${fmt(item.actualAmount)}</span>
                </div>
                <div>
                  <span class="block text-[10px] font-semibold uppercase text-slate-400">Saldo</span>
                  <span class="text-xs sm:text-sm font-bold font-mono-num ${item.balance < 0 ? 'text-red-600' : 'text-emerald-600'}">${fmt(item.balance)}</span>
                </div>
              </div>

              <div class="flex items-center justify-between text-xs mb-1.5">
                <span class="px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badgeClass}">${statusLabel}</span>
                <span class="font-bold font-mono-num text-slate-700">${pct.toFixed(1)}% consumido</span>
              </div>
              <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full ${barColor} rounded-full transition-all duration-500" style="width: ${Math.min(100, pct)}%"></div>
              </div>
            </div>
          </div>
        `;
      }).join("");
    }

    // Renderizar Tabela Comparativa de Cotações (Planilha Excel do Usuário)
    const cotBody = document.getElementById("quotations-table-body");
    if (cotBody) {
      const suppliers = ["CONSTRUSE", "ACUIA", "PRUDENBLOC", "PRUDENMAT", "PRUDENTAO", "JOMANE", "FENAZ"];
      const quotations = window.ObraStore.state.quotations || [];

      cotBody.innerHTML = quotations.map(row => {
        const validPrices = suppliers
          .map(s => row.prices[s])
          .filter(v => v !== null && v !== undefined && v > 0);
        const minPrice = validPrices.length > 0 ? Math.min(...validPrices) : null;

        const cells = suppliers.map(sup => {
          const val = row.prices[sup];
          if (val === null || val === undefined) {
            return `<td class="py-2.5 px-3 text-center text-xs text-slate-300">—</td>`;
          }
          const isWinner = minPrice !== null && Math.abs(val - minPrice) < 0.01;
          return `
            <td class="py-2.5 px-3 text-right text-xs font-mono-num whitespace-nowrap ${isWinner ? 'bg-emerald-100/90 text-emerald-900 font-bold border-x border-emerald-300' : 'text-slate-600'}">
              ${fmt(val)}
              ${isWinner ? '<span class="ml-1 inline-block text-[10px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">Menor</span>' : ''}
            </td>
          `;
        }).join("");

        return `
          <tr class="border-b border-slate-100 hover:bg-slate-50">
            <td class="py-2.5 px-3 text-xs font-bold font-mono-num text-slate-700 whitespace-nowrap bg-slate-50/60">${row.qty}</td>
            <td class="py-2.5 px-3 text-xs font-semibold text-slate-900">${row.material}</td>
            ${cells}
            <td class="py-2.5 px-3 text-xs font-semibold text-emerald-700 whitespace-nowrap">${row.status}</td>
          </tr>
        `;
      }).join("");
    }
  },

  // =========================================================================
  // 3. CONTROLE DE COMPRAS (MATERIAIS E TAXAS)
  // =========================================================================
  updatePurchaseFilter(field, value) {
    this.filters.purchases[field] = value;
    if (field !== "page") {
      this.filters.purchases.page = 1;
    }
    this.renderPurchasesModule();
    if (window.lucide) window.lucide.createIcons();
  },

  renderPurchasesModule() {
    const fmt = window.ObraStore.formatCurrency;
    const fmtDate = window.ObraStore.formatDateBR;
    const allPurchases = window.ObraStore.state.purchases || [];
    const f = this.filters.purchases;

    // Popula select de etapas no filtro
    const stageSelect = document.getElementById("filter-purchase-stage");
    if (stageSelect) {
      const stages = [...new Set((window.ObraStore.state.budgets || []).map(b => b.stage))];
      const currentVal = f.stage;
      stageSelect.innerHTML = `<option value="ALL">Todas as Etapas</option>` +
        stages.map(s => `<option value="${s}" ${currentVal === s ? "selected" : ""}>${s}</option>`).join("");
    }

    // Filtragem
    const filtered = allPurchases.filter(p => {
      const q = f.search.trim().toLowerCase();
      const matchSearch = !q ||
        p.item.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q) ||
        (p.invoiceNumber && p.invoiceNumber.toLowerCase().includes(q)) ||
        (p.notes && p.notes.toLowerCase().includes(q));
      const matchStage = f.stage === "ALL" || p.stage === f.stage;
      const matchStatus = f.status === "ALL" || p.status === f.status;
      const matchCat = f.category === "ALL" || p.category === f.category;
      return matchSearch && matchStage && matchStatus && matchCat;
    });

    // Subtotais da filtragem
    const filteredTotal = filtered.reduce((a, b) => a + Number(b.totalPrice || 0), 0);
    const filteredPaid = filtered.filter(p => p.status === "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);
    const filteredPending = filtered.filter(p => p.status !== "Pago").reduce((a, b) => a + Number(b.totalPrice || 0), 0);

    const summaryBar = document.getElementById("purchases-filter-summary");
    if (summaryBar) {
      summaryBar.innerHTML = `
        <span>Exibindo <strong>${filtered.length}</strong> lançamentos</span>
        <span class="hidden sm:inline text-slate-300">|</span>
        <span>Total Filtrado: <strong class="font-mono-num text-slate-900">${fmt(filteredTotal)}</strong></span>
        <span class="hidden sm:inline text-slate-300">|</span>
        <span class="text-emerald-700">Pago: <strong class="font-mono-num">${fmt(filteredPaid)}</strong></span>
        <span class="text-amber-700">Pendente: <strong class="font-mono-num">${fmt(filteredPending)}</strong></span>
      `;
    }

    // Paginação
    const totalPages = Math.max(1, Math.ceil(filtered.length / f.perPage));
    if (f.page > totalPages) f.page = totalPages;
    const startIdx = (f.page - 1) * f.perPage;
    const pageItems = filtered.slice(startIdx, startIdx + f.perPage);

    const tbody = document.getElementById("purchases-table-body");
    if (tbody) {
      if (pageItems.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="8" class="py-10 text-center text-slate-500">
              <p class="text-sm font-medium">Nenhuma compra encontrada para os filtros selecionados.</p>
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = pageItems.map(p => {
          const isPaid = p.status === "Pago";
          return `
            <tr class="border-b border-slate-100 hover:bg-slate-50/90 transition-colors">
              <td class="py-3.5 px-4 text-xs font-mono-num text-slate-600 whitespace-nowrap">
                <div class="font-semibold text-slate-800">${fmtDate(p.date)}</div>
                <div class="text-[11px] text-slate-400">${p.invoiceNumber || "S/N"}</div>
              </td>
              <td class="py-3.5 px-4">
                <div class="text-sm font-bold text-slate-900">${p.item}</div>
                <div class="text-xs text-slate-500 mt-0.5">${p.notes || ""}</div>
              </td>
              <td class="py-3.5 px-4 whitespace-nowrap">
                <div class="text-xs font-semibold text-slate-800">${p.supplier}</div>
                <span class="inline-block mt-0.5 text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">${p.stage}</span>
              </td>
              <td class="py-3.5 px-4 text-right text-xs font-mono-num text-slate-700 whitespace-nowrap">
                ${Number(p.quantity).toLocaleString("pt-BR")} ${p.unit || "un"}
                <div class="text-[11px] text-slate-400">Unit: ${fmt(p.unitPrice)}</div>
              </td>
              <td class="py-3.5 px-4 text-right whitespace-nowrap">
                <div class="text-sm font-extrabold font-mono-num text-slate-900">${fmt(p.totalPrice)}</div>
                ${Number(p.discount) > 0 ? `<div class="text-[11px] text-emerald-600 font-medium">Desc: -${fmt(p.discount)}</div>` : `<div class="text-[11px] text-slate-400">${p.paymentMethod || "PIX"}</div>`}
              </td>
              <td class="py-3.5 px-4 text-center whitespace-nowrap">
                <button onclick="window.ObraApp.togglePurchasePaid('${p.id}')" title="Clique para alternar entre Pago e Pendente" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${isPaid ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-amber-100 text-amber-800 hover:bg-amber-200'}">
                  <span class="w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-600' : 'bg-amber-600'}"></span>
                  ${p.status}
                </button>
              </td>
              <td class="py-3.5 px-4 text-center whitespace-nowrap">
                ${p.receiptUrl ? `
                  <button onclick="window.ObraApp.openPurchaseReceipt('${p.id}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer">
                    <i data-lucide="eye" class="w-3.5 h-3.5"></i> Ver Nota
                  </button>
                ` : `<span class="text-xs text-slate-400">—</span>`}
              </td>
              <td class="py-3.5 px-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button onclick="window.ObraApp.openPurchaseDrawer('${p.id}')" class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100" title="Editar">
                    <i data-lucide="pencil" class="w-4 h-4"></i>
                  </button>
                  <button onclick="window.ObraApp.confirmDeletePurchase('${p.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" title="Excluir">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join("");
      }
    }

    // Controles de paginação
    const pagContainer = document.getElementById("purchases-pagination");
    if (pagContainer) {
      pagContainer.innerHTML = this.buildPaginationHtml(f.page, totalPages, "updatePurchaseFilter");
    }
  },

  togglePurchasePaid(id) {
    window.ObraStore.togglePurchaseStatus(id);
    this.renderAll();
  },

  // =========================================================================
  // 4. ALUGUEL DE EQUIPAMENTOS (COM ALERTAS DE DEVOLUÇÃO)
  // =========================================================================
  updateEquipmentFilter(field, value) {
    this.filters.equipments[field] = value;
    if (field !== "page") this.filters.equipments.page = 1;
    this.renderEquipmentsModule(window.ObraStore.getFinancialSummary());
    if (window.lucide) window.lucide.createIcons();
  },

  renderEquipmentsModule(summary) {
    const fmt = window.ObraStore.formatCurrency;
    const fmtDate = window.ObraStore.formatDateBR;
    const allEquip = window.ObraStore.state.equipments || [];
    const f = this.filters.equipments;

    // Contadores de alerta no topo do módulo
    let overdueCount = 0;
    let dueSoonCount = 0;
    let activeCount = 0;
    allEquip.forEach(eq => {
      const info = window.ObraStore.getEquipmentAlertInfo(eq);
      if (info.code === "OVERDUE") overdueCount++;
      if (info.code === "DUE_SOON") dueSoonCount++;
      if (eq.rentalStatus === "Em Uso") activeCount++;
    });

    const bannerEl = document.getElementById("equipment-alert-banner");
    if (bannerEl) {
      if (overdueCount > 0 || dueSoonCount > 0) {
        bannerEl.innerHTML = `
          <div class="p-4 rounded-2xl border ${overdueCount > 0 ? 'bg-red-50 border-red-300' : 'bg-amber-50 border-amber-300'} flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div class="flex items-start sm:items-center gap-3">
              <div class="p-2.5 rounded-xl ${overdueCount > 0 ? 'bg-red-600 text-white' : 'bg-amber-500 text-slate-950'} shrink-0">
                <i data-lucide="bell-ring" class="w-5 h-5"></i>
              </div>
              <div>
                <h3 class="text-sm font-bold text-slate-900">
                  Alerta de Controle de Locação:
                  ${overdueCount > 0 ? `<span class="text-red-700">${overdueCount} equipamento(s) com devolução ATRASADA</span>` : ""}
                  ${overdueCount > 0 && dueSoonCount > 0 ? " e " : ""}
                  ${dueSoonCount > 0 ? `<span class="text-amber-800">${dueSoonCount} vencendo nos próximos 3 dias</span>` : ""}
                </h3>
                <p class="text-xs text-slate-600 mt-0.5">Evite cobrança de diárias adicionais solicitando a retirada ou renovando o pacote junto ao fornecedor.</p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button onclick="window.ObraApp.updateEquipmentFilter('status', 'ALERT')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 shadow-2xs">
                Filtrar Alertas (${overdueCount + dueSoonCount})
              </button>
              <button onclick="window.ObraApp.updateEquipmentFilter('status', 'ALL')" class="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900">
                Ver Todos
              </button>
            </div>
          </div>
        `;
      } else {
        bannerEl.innerHTML = "";
      }
    }

    const filtered = allEquip.filter(eq => {
      const q = f.search.trim().toLowerCase();
      const matchSearch = !q ||
        eq.name.toLowerCase().includes(q) ||
        eq.supplier.toLowerCase().includes(q) ||
        (eq.stage && eq.stage.toLowerCase().includes(q));

      const alertInfo = window.ObraStore.getEquipmentAlertInfo(eq);
      let matchStatus = true;
      if (f.status === "ALERT") {
        matchStatus = alertInfo.code === "OVERDUE" || alertInfo.code === "DUE_SOON";
      } else if (f.status === "EM_USO") {
        matchStatus = eq.rentalStatus === "Em Uso";
      } else if (f.status === "DEVOLVIDO") {
        matchStatus = eq.rentalStatus === "Devolvido";
      }
      return matchSearch && matchStatus;
    });

    const tbody = document.getElementById("equipments-table-body");
    if (tbody) {
      if (filtered.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7" class="py-10 text-center text-slate-500 text-sm">Nenhum equipamento encontrado.</td>
          </tr>
        `;
      } else {
        tbody.innerHTML = filtered.map(eq => {
          const alert = window.ObraStore.getEquipmentAlertInfo(eq);
          const isPaid = eq.paymentStatus === "Pago";
          return `
            <tr class="border-b border-slate-100 transition-colors ${alert.rowClass || 'hover:bg-slate-50'}">
              <td class="py-3.5 px-4">
                <div class="text-sm font-bold text-slate-900">${eq.name}</div>
                <div class="text-xs text-slate-500">${eq.supplier} • <span class="text-slate-600 font-medium">${eq.stage}</span></div>
                ${eq.notes ? `<div class="text-[11px] text-slate-500 mt-0.5 italic">${eq.notes}</div>` : ""}
              </td>
              <td class="py-3.5 px-4 text-xs font-mono-num text-slate-700 whitespace-nowrap">
                <div>Início: <strong>${fmtDate(eq.startDate)}</strong></div>
                <div>Previsto: <strong>${fmtDate(eq.expectedReturnDate)}</strong></div>
                ${eq.actualReturnDate ? `<div class="text-emerald-700">Realizado: <strong>${fmtDate(eq.actualReturnDate)}</strong></div>` : ""}
              </td>
              <td class="py-3.5 px-4 text-center whitespace-nowrap">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border ${alert.badgeClass}">
                  <i data-lucide="${alert.icon}" class="w-3.5 h-3.5"></i>
                  ${alert.label}
                </span>
                <div class="text-[11px] text-slate-500 mt-1">${alert.description}</div>
              </td>
              <td class="py-3.5 px-4 text-right text-xs font-mono-num text-slate-700 whitespace-nowrap">
                <div class="font-semibold">${eq.billingType}</div>
                <div>${eq.quantity}x ${fmt(eq.unitRate)}</div>
              </td>
              <td class="py-3.5 px-4 text-right text-sm font-extrabold font-mono-num text-slate-900 whitespace-nowrap">
                ${fmt(eq.totalPrice)}
              </td>
              <td class="py-3.5 px-4 text-center whitespace-nowrap">
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                  ${eq.paymentStatus}
                </span>
              </td>
              <td class="py-3.5 px-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  ${eq.rentalStatus === "Em Uso" ? `
                    <button onclick="window.ObraApp.markReturned('${eq.id}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors" title="Confirmar Devolução do Equipamento">
                      Devolver
                    </button>
                  ` : ""}
                  <button onclick="window.ObraApp.openEquipmentDrawer('${eq.id}')" class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60" title="Editar">
                    <i data-lucide="pencil" class="w-4 h-4"></i>
                  </button>
                  <button onclick="window.ObraApp.confirmDeleteEquipment('${eq.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" title="Excluir">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join("");
      }
    }
  },

  markReturned(id) {
    window.ObraStore.markEquipmentReturned(id);
    this.renderAll();
  },

  // =========================================================================
  // 5. MÃO DE OBRA (ORÇAMENTO, PAGAMENTOS E COMPROVANTES PIX)
  // =========================================================================
  updateLaborFilter(field, value) {
    this.filters.labor[field] = value;
    if (field !== "page") this.filters.labor.page = 1;
    this.renderLaborModule();
    if (window.lucide) window.lucide.createIcons();
  },

  renderLaborModule() {
    const fmt = window.ObraStore.formatCurrency;
    const fmtDate = window.ObraStore.formatDateBR;
    const allLabor = window.ObraStore.state.labor || [];
    const f = this.filters.labor;
    const summary = window.ObraStore.getLaborSummary();

    // 1. Atualizar KPIs do Topo
    const elBudget = document.getElementById("labor-sum-budget");
    const elPaid = document.getElementById("labor-sum-paid");
    const elBalance = document.getElementById("labor-sum-balance");
    const elBalanceSub = document.getElementById("labor-balance-subtext");
    const elProgressPct = document.getElementById("labor-progress-pct");
    const elProgressBar = document.getElementById("labor-progress-bar");
    const elProgressKpi = document.getElementById("labor-sum-progress-kpi");
    const elProgressKpiSub = document.getElementById("labor-progress-kpi-subtext");
    const elPaidSub = document.getElementById("labor-paid-subtext");
    const elBudgetSub = document.getElementById("labor-budget-subtext");

    if (elBudget) {
      if (summary.totalPlanned > 0) {
        elBudget.textContent = fmt(summary.totalPlanned);
        elBudget.className = "text-2xl font-black font-mono-num text-slate-900 tracking-tight";
        if (elBudgetSub) elBudgetSub.textContent = "Valor fechado da empreitada";
      } else {
        elBudget.textContent = "R$ 0,00";
        elBudget.className = "text-2xl font-black font-mono-num text-slate-400 tracking-tight";
        if (elBudgetSub) elBudgetSub.textContent = "Clique em Definir para colocar o total";
      }
    }

    if (elPaid) elPaid.textContent = fmt(summary.totalPaid);

    if (elBalance) {
      elBalance.textContent = fmt(summary.remainingToPay);
      if (summary.totalPlanned > 0) {
        if (summary.remainingToPay === 0 && summary.totalPaid > 0) {
          elBalance.className = "text-2xl font-black font-mono-num text-emerald-600 tracking-tight";
          if (elBalanceSub) elBalanceSub.textContent = "✓ Contrato 100% quitado!";
        } else {
          elBalance.className = "text-2xl font-black font-mono-num text-amber-600 tracking-tight";
          if (elBalanceSub) elBalanceSub.textContent = `Falta pagar (${fmt(summary.totalPlanned)} - ${fmt(summary.totalPaid)})`;
        }
      } else {
        elBalance.className = "text-2xl font-black font-mono-num text-amber-600 tracking-tight";
        if (elBalanceSub) elBalanceSub.textContent = "Defina o contrato para abater automaticamente";
      }
    }

    if (elProgressKpi) {
      elProgressKpi.textContent = summary.totalPlanned > 0
        ? `${summary.progressPercent.toFixed(1)}%`
        : "0.0%";
    }
    if (elProgressKpiSub) {
      elProgressKpiSub.textContent = summary.totalPlanned > 0
        ? `${fmt(summary.totalPaid)} de ${fmt(summary.totalPlanned)}`
        : "Defina o total contratado";
    }

    if (elProgressPct) {
      elProgressPct.textContent = summary.totalPlanned > 0
        ? `${summary.progressPercent.toFixed(1)}%`
        : "Sem meta";
    }

    if (elProgressBar) {
      const pct = summary.totalPlanned > 0 ? Math.min(100, Math.max(0, summary.progressPercent)) : 0;
      elProgressBar.style.width = `${pct}%`;
      elProgressBar.className = pct >= 100
        ? "h-3 rounded-full bg-emerald-500 transition-all duration-500"
        : "h-3 rounded-full bg-amber-500 transition-all duration-500";
    }

    if (elPaidSub) {
      const paidCount = allLabor.filter(l => l.status === "Pago").length;
      elPaidSub.textContent = `${paidCount} pagamento(s) quitado(s) via PIX`;
    }

    // Modalidades & Comprovantes
    const elDiaria = document.getElementById("labor-sum-diaria");
    const elEmpreitada = document.getElementById("labor-sum-empreitada");
    const elMensal = document.getElementById("labor-sum-mensal");
    const elCompStat = document.getElementById("labor-comprovantes-stat");

    if (elDiaria) elDiaria.textContent = fmt(summary.byContractType["Diária"]);
    if (elEmpreitada) elEmpreitada.textContent = fmt(summary.byContractType["Empreitada"]);
    if (elMensal) elMensal.textContent = fmt(summary.byContractType["Mensal"]);
    if (elCompStat) {
      elCompStat.textContent = `${summary.withReceiptCount} com foto PIX • ${summary.withoutReceiptCount} pendentes`;
    }

    // Atualizar datalist de profissionais
    const workersDatalist = document.getElementById("labor-workers-list");
    if (workersDatalist && summary.workerNames) {
      workersDatalist.innerHTML = summary.workerNames.map(w => `<option value="${w}">`).join("");
    }

    // 2. Filtragem
    const filtered = allLabor.filter(l => {
      const q = f.search.trim().toLowerCase();
      const matchSearch = !q ||
        (l.workerName && l.workerName.toLowerCase().includes(q)) ||
        (l.role && l.role.toLowerCase().includes(q)) ||
        (l.stage && l.stage.toLowerCase().includes(q)) ||
        (l.pixKey && l.pixKey.toLowerCase().includes(q)) ||
        (l.notes && l.notes.toLowerCase().includes(q));
      const matchType = f.contractType === "ALL" || l.contractType === f.contractType;
      const matchStatus = f.status === "ALL" || l.status === f.status;
      const hasReceipt = Boolean(l.receiptUrl && String(l.receiptUrl).trim().length > 0);
      const matchReceipt = f.hasReceipt === "ALL" ||
        (f.hasReceipt === "WITH_RECEIPT" && hasReceipt) ||
        (f.hasReceipt === "WITHOUT_RECEIPT" && !hasReceipt);
      return matchSearch && matchType && matchStatus && matchReceipt;
    });

    // 3. Paginação
    const perPage = f.perPage || 8;
    const totalPages = Math.ceil(filtered.length / perPage) || 1;
    if (f.page > totalPages) f.page = totalPages;
    const startIndex = (f.page - 1) * perPage;
    const pageItems = filtered.slice(startIndex, startIndex + perPage);

    const pagContainer = document.getElementById("labor-pagination");
    if (pagContainer) {
      if (filtered.length === 0) {
        pagContainer.innerHTML = `<span class="text-xs text-slate-500">Nenhum registro encontrado.</span>`;
      } else {
        pagContainer.innerHTML = `
          <span class="text-xs text-slate-500">
            Exibindo <strong>${startIndex + 1}–${Math.min(startIndex + perPage, filtered.length)}</strong> de <strong>${filtered.length}</strong> pagamentos de equipe
          </span>
          <div class="flex items-center gap-1">
            ${this.buildPaginationHtml(f.page, totalPages, "updateLaborFilter")}
          </div>
        `;
      }
    }

    // 4. Renderizar Linhas da Tabela
    const tbody = document.getElementById("labor-table-body");
    if (tbody) {
      if (filtered.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="8" class="py-12 text-center text-slate-500 text-sm">
              <i data-lucide="users" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i>
              <p class="font-semibold text-slate-700">Nenhum pagamento de mão de obra encontrado.</p>
              <p class="text-xs text-slate-400 mt-1">Clique em "+ Inserir Pagamento / PIX" para registrar o que já foi pago ou programado.</p>
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = pageItems.map(l => {
          const isPaid = l.status === "Pago";
          const badgeColor = l.contractType === "Empreitada"
            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
            : l.contractType === "Diária"
              ? "bg-sky-50 text-sky-700 border-sky-200"
              : "bg-purple-50 text-purple-700 border-purple-200";

          const hasReceipt = Boolean(l.receiptUrl && String(l.receiptUrl).trim().length > 0);

          return `
            <tr class="border-b border-slate-100 hover:bg-slate-50 transition-colors">
              <td class="py-3.5 px-4 text-xs font-mono-num text-slate-600 whitespace-nowrap">
                ${fmtDate(l.date)}
              </td>
              <td class="py-3.5 px-4">
                <div class="text-sm font-bold text-slate-900">${l.workerName}</div>
                <div class="text-xs text-slate-500">${l.role} • <span class="font-medium text-slate-700">${l.stage}</span></div>
                ${l.pixKey ? `
                  <div class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono-num font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 mt-1">
                    <i data-lucide="zap" class="w-3 h-3 text-emerald-600"></i> PIX: ${l.pixKey}
                  </div>
                ` : ""}
                ${l.notes ? `<div class="text-[11px] text-slate-500 mt-0.5 italic">${l.notes}</div>` : ""}
              </td>
              <td class="py-3.5 px-4 text-center whitespace-nowrap">
                <span class="inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold border ${badgeColor}">
                  ${l.contractType}
                </span>
              </td>
              <td class="py-3.5 px-4 text-right text-xs font-mono-num text-slate-700 whitespace-nowrap">
                ${l.quantity}x ${fmt(l.unitRate)}
              </td>
              <td class="py-3.5 px-4 text-right text-sm font-extrabold font-mono-num text-slate-900 whitespace-nowrap">
                ${fmt(l.totalPrice)}
              </td>
              <td class="py-3.5 px-4 text-center whitespace-nowrap">
                <button onclick="window.ObraApp.toggleLaborPaid('${l.id}')" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${isPaid ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-amber-100 text-amber-800 hover:bg-amber-200'}" title="Clique para alternar Pago / Pendente">
                  <span class="w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-600' : 'bg-amber-600'}"></span>
                  ${l.status}
                </button>
              </td>
              <td class="py-3.5 px-4 text-center whitespace-nowrap">
                ${hasReceipt ? `
                  <button onclick="window.ObraApp.openLaborReceipt('${l.id}')" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors shadow-2xs cursor-pointer" title="Visualizar foto do comprovante do PIX">
                    <i data-lucide="file-check" class="w-3.5 h-3.5 text-emerald-600"></i> Ver PIX
                  </button>
                ` : `
                  <button onclick="window.ObraApp.openLaborDrawer('${l.id}')" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors" title="Clique para anexar comprovante do PIX">
                    <i data-lucide="paperclip" class="w-3.5 h-3.5"></i> + Anexar
                  </button>
                `}
              </td>
              <td class="py-3.5 px-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button onclick="window.ObraApp.openLaborDrawer('${l.id}')" class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100" title="Editar">
                    <i data-lucide="pencil" class="w-4 h-4"></i>
                  </button>
                  <button onclick="window.ObraApp.confirmDeleteLabor('${l.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" title="Excluir">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join("");
      }
    }

    // 5. Renderizar Cronograma Quinzenal, Avisos, Metas Mensais e Gráfico de Evolução
    this.renderLaborScheduleAndChart();
  },

  setLaborChartMode(mode) {
    this.laborChartMode = mode;
    const btnAcc = document.getElementById("btn-labor-chart-acc");
    const btnMon = document.getElementById("btn-labor-chart-monthly");
    if (btnAcc && btnMon) {
      if (mode === "accumulated") {
        btnAcc.className = "px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-900 text-white shadow-2xs";
        btnMon.className = "px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900";
      } else {
        btnMon.className = "px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-900 text-white shadow-2xs";
        btnAcc.className = "px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900";
      }
    }
    const analysis = window.ObraStore.getLaborScheduleAnalysis();
    this.renderLaborEvolutionChart(analysis);
  },

  openLaborDrawerFromInstallment(installmentIndex) {
    const analysis = window.ObraStore.getLaborScheduleAnalysis();
    const inst = analysis.installments.find(i => i.index === Number(installmentIndex));
    if (!inst) {
      this.openLaborDrawer();
      return;
    }
    // Sugere o último profissional usado na empreitada (se houver)
    const lastWorker = (window.ObraStore.state.labor || []).find(l => l.workerName) || {};
    this.openLaborDrawer(null, {
      date: inst.dueDate,
      workerName: lastWorker.workerName || "",
      role: lastWorker.role || "Empreiteiro / Pedreiro",
      contractType: "Empreitada",
      quantity: 1,
      unitRate: inst.remainingDue > 0 ? inst.remainingDue : inst.planned,
      totalPrice: inst.remainingDue > 0 ? inst.remainingDue : inst.planned,
      status: "Pago",
      paymentMethod: "PIX",
      pixKey: lastWorker.pixKey || "",
      notes: `${inst.title} (${window.ObraStore.formatDateBR(inst.dueDate)}) — Cronograma Etapa 1`
    });
  },

  renderLaborScheduleAndChart() {
    const fmt = window.ObraStore.formatCurrency;
    const fmtDate = window.ObraStore.formatDateBR;
    const analysis = window.ObraStore.getLaborScheduleAnalysis();
    const { config, installments, nextPending, urgentAlerts, monthlyComparison } = analysis;

    // A. Banner de Aviso de Pagamento Quinzenal no topo da aba Mão de Obra
    const bannerEl = document.getElementById("labor-schedule-alert-banner");
    if (bannerEl) {
      if (urgentAlerts.length > 0) {
        const alertItem = urgentAlerts[0];
        const isOverdue = alertItem.statusCode === "OVERDUE";
        const isToday = alertItem.statusCode === "DUE_TODAY";
        const bgClass = isOverdue || isToday
          ? "bg-red-50 border-red-300 text-red-950"
          : "bg-amber-50 border-amber-300 text-amber-950";
        const iconBg = isOverdue || isToday
          ? "bg-red-100 text-red-700"
          : "bg-amber-100 text-amber-700";
        const badgeCls = isOverdue || isToday
          ? "bg-red-600 text-white"
          : "bg-amber-500 text-slate-950";

        bannerEl.innerHTML = `
          <div class="p-4 rounded-2xl border-2 ${bgClass} shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-start gap-3">
              <div class="w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center shrink-0 mt-0.5">
                <i data-lucide="bell-ring" class="w-5 h-5"></i>
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${badgeCls}">
                    ${isOverdue ? "Aviso: Pagamento Atrasado" : isToday ? "Aviso: Pagamento Hoje!" : "Aviso de Próximo Pagamento"}
                  </span>
                  <span class="text-xs font-bold font-mono-num">${alertItem.statusLabel}</span>
                </div>
                <h3 class="text-sm sm:text-base font-extrabold mt-1">
                  ${alertItem.title} — Data prevista: ${fmtDate(alertItem.dueDate)} • Valor previsto: <span class="font-mono-num">${fmt(alertItem.remainingDue)}</span>
                </h3>
                <p class="text-xs opacity-80 mt-0.5">
                  Ciclo automático a cada <strong>${config.intervalDays} dias</strong> a partir do 1º pagamento em <strong>${fmtDate(config.firstPaymentDate)}</strong>. Efetue o PIX e anexe o comprovante para dar baixa automática.
                </p>
              </div>
            </div>
            <button onclick="window.ObraApp.openLaborDrawerFromInstallment(${alertItem.index})"
              class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-slate-900 hover:bg-slate-800 text-white shadow-sm shrink-0 cursor-pointer">
              <i data-lucide="zap" class="w-4 h-4 text-amber-400"></i> Registrar PIX Agora
            </button>
          </div>
        `;
      } else if (nextPending) {
        bannerEl.innerHTML = `
          <div class="p-3.5 rounded-2xl border border-blue-200 bg-blue-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <i data-lucide="calendar-check" class="w-4 h-4"></i>
              </div>
              <div>
                <p class="text-xs sm:text-sm font-bold text-slate-900">
                  Cronograma em dia! Próximo pagamento quinzenal: <span class="text-blue-700">${fmtDate(nextPending.dueDate)}</span> (${nextPending.statusLabel})
                </p>
                <p class="text-[11px] text-slate-600">
                  ${nextPending.title} • Previsto: <strong class="font-mono-num">${fmt(nextPending.remainingDue)}</strong> (Ciclo a cada ${config.intervalDays} dias desde ${fmtDate(config.firstPaymentDate)})
                </p>
              </div>
            </div>
            <button onclick="window.ObraApp.openLaborDrawerFromInstallment(${nextPending.index})"
              class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-2xs shrink-0 cursor-pointer">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i> Adiantar PIX
            </button>
          </div>
        `;
      } else {
        bannerEl.innerHTML = `
          <div class="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50 flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <i data-lucide="award" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-sm font-extrabold text-emerald-900">Etapa 1 (${fmt(config.phase1Target)}) 100% quitada!</p>
              <p class="text-xs text-emerald-700">Saldo reservado para a etapa final da obra: <strong>${fmt(analysis.finalRetention)}</strong>.</p>
            </div>
          </div>
        `;
      }
    }

    // B. Resumo Etapa 1 vs Reserva Final
    const elPhaseSub = document.getElementById("labor-phase-subtitle");
    const elPhase1Sum = document.getElementById("labor-phase1-summary");
    const elPhase1Bar = document.getElementById("labor-phase1-bar");
    const elPhase1Rem = document.getElementById("labor-phase1-remaining");
    const elFinalRet = document.getElementById("labor-final-retention");
    const elIntervalPill = document.getElementById("labor-schedule-interval-pill");
    const elNextChip = document.getElementById("labor-next-due-chip");

    if (elPhaseSub) {
      elPhaseSub.textContent = `Etapa 1: ${fmt(config.phase1Target)} (Nov/26 a Fev/27) • Saldo Final Retido: ${fmt(analysis.finalRetention)}`;
    }
    if (elPhase1Sum) {
      elPhase1Sum.textContent = `${fmt(analysis.phase1Paid)} / ${fmt(config.phase1Target)} (${analysis.phase1Percent.toFixed(1)}%)`;
    }
    if (elPhase1Bar) {
      elPhase1Bar.style.width = `${Math.min(100, analysis.phase1Percent)}%`;
    }
    if (elPhase1Rem) {
      elPhase1Rem.textContent = fmt(analysis.phase1Remaining);
    }
    if (elFinalRet) {
      elFinalRet.textContent = fmt(analysis.finalRetention);
    }
    if (elIntervalPill) {
      elIntervalPill.textContent = `Início: ${fmtDate(config.firstPaymentDate)} • Ciclo ${config.intervalDays}d`;
    }
    if (elNextChip) {
      if (nextPending) {
        const chipColor = nextPending.alertPriority >= 2
          ? "bg-red-100 text-red-800 border-red-200"
          : nextPending.alertPriority === 1
            ? "bg-amber-100 text-amber-900 border-amber-300"
            : "bg-blue-50 text-blue-800 border-blue-200";
        elNextChip.innerHTML = `
          <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${chipColor}">
            <i data-lucide="clock" class="w-3.5 h-3.5"></i>
            Próximo: ${fmtDate(nextPending.dueDate)} (${nextPending.statusLabel})
          </span>
        `;
      } else {
        elNextChip.innerHTML = `<span class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800">✓ Etapa 1 Concluída</span>`;
      }
    }

    // C. Cards de Metas Mensais (Nov/26 a Fev/27)
    const monthlyEl = document.getElementById("labor-monthly-cards");
    if (monthlyEl) {
      monthlyEl.innerHTML = monthlyComparison.map(m => {
        const rangeText = m.min !== m.max
          ? `${fmt(m.min)} a ${fmt(m.max)}`
          : fmt(m.target);
        const isDone = m.actualPaid >= m.min && m.actualPaid > 0;
        const barColor = isDone ? "bg-emerald-500" : m.actualPaid > 0 ? "bg-amber-500" : "bg-slate-300";
        return `
          <div class="p-3.5 rounded-xl border ${isDone ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'} space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="text-xs font-extrabold text-slate-900">${m.label}</span>
                <span class="text-[10px] text-slate-500 block">${m.note || ""}</span>
              </div>
              <div class="text-right shrink-0">
                <span class="text-[10px] font-bold uppercase text-slate-400 block">Previsto</span>
                <span class="text-xs font-extrabold font-mono-num text-slate-800">${rangeText}</span>
              </div>
            </div>
            <div class="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
              <div class="h-2 rounded-full ${barColor} transition-all duration-500" style="width: ${Math.min(100, m.pctMonth)}%"></div>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="font-semibold text-emerald-700 font-mono-num">Pago: ${fmt(m.actualPaid)}</span>
              <span class="font-semibold ${m.monthBalance > 0 ? 'text-amber-700' : 'text-emerald-700'} font-mono-num">
                ${m.monthBalance > 0 ? `Falta: ${fmt(m.monthBalance)}` : "✓ Meta atingida"}
              </span>
            </div>
          </div>
        `;
      }).join("");
    }

    // D. Tabela do Cronograma Quinzenal (8 parcelas a cada 15 dias)
    const schedTbody = document.getElementById("labor-schedule-table-body");
    if (schedTbody) {
      schedTbody.innerHTML = installments.map(inst => {
        let badgeHtml = "";
        let rowBg = "";
        if (inst.statusCode === "PAID") {
          badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>Quitada</span>`;
          rowBg = "bg-emerald-50/20";
        } else if (inst.statusCode === "OVERDUE") {
          badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-800"><span class="w-1.5 h-1.5 rounded-full bg-red-600"></span>${inst.statusLabel}</span>`;
          rowBg = "bg-red-50/40";
        } else if (inst.statusCode === "DUE_TODAY") {
          badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-600 text-white">${inst.statusLabel}</span>`;
          rowBg = "bg-red-50/50";
        } else if (inst.statusCode === "DUE_SOON") {
          badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300"><span class="w-1.5 h-1.5 rounded-full bg-amber-600"></span>${inst.statusLabel}</span>`;
          rowBg = "bg-amber-50/40";
        } else if (inst.statusCode === "PARTIAL") {
          badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800">${inst.statusLabel}</span>`;
        } else {
          badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">${inst.statusLabel}</span>`;
        }

        const isNext = nextPending && nextPending.index === inst.index;
        return `
          <tr class="border-b border-slate-100 hover:bg-slate-50/80 transition-colors ${rowBg}">
            <td class="py-3 px-4">
              <div class="flex items-center gap-2">
                <span class="w-6 h-6 rounded-lg ${inst.statusCode === 'PAID' ? 'bg-emerald-100 text-emerald-700' : isNext ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600'} text-xs font-extrabold flex items-center justify-center shrink-0">${inst.index}</span>
                <div>
                  <div class="text-xs sm:text-sm font-bold text-slate-900">${inst.title}</div>
                  <div class="text-[11px] text-slate-500">Ref.: ${inst.monthRef} • Acumulado previsto: <span class="font-mono-num">${fmt(inst.cumulativePlanned)}</span></div>
                </div>
              </div>
            </td>
            <td class="py-3 px-4 text-xs font-mono-num font-bold text-slate-800 whitespace-nowrap">
              ${fmtDate(inst.dueDate)}
            </td>
            <td class="py-3 px-4 text-right text-xs font-mono-num font-semibold text-slate-700 whitespace-nowrap">
              ${fmt(inst.planned)}
            </td>
            <td class="py-3 px-4 text-right text-xs font-mono-num font-bold text-emerald-700 whitespace-nowrap">
              ${fmt(inst.allocatedPaid)}
            </td>
            <td class="py-3 px-4 text-right text-xs font-mono-num font-extrabold ${inst.remainingDue > 0 ? 'text-amber-700' : 'text-emerald-700'} whitespace-nowrap">
              ${fmt(inst.remainingDue)}
            </td>
            <td class="py-3 px-4 text-center whitespace-nowrap">
              ${badgeHtml}
            </td>
            <td class="py-3 px-4 text-right whitespace-nowrap">
              ${inst.statusCode === "PAID" ? `
                <span class="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <i data-lucide="check-circle-2" class="w-4 h-4"></i> Pago
                </span>
              ` : `
                <button onclick="window.ObraApp.openLaborDrawerFromInstallment(${inst.index})"
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold ${isNext ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-2xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'} transition-colors cursor-pointer">
                  <i data-lucide="zap" class="w-3.5 h-3.5"></i> Lançar PIX
                </button>
              `}
            </td>
          </tr>
        `;
      }).join("");
    }

    // E. Renderizar Gráfico de Evolução (apenas quando a aba Mão de Obra e sub-aba Cronograma estiverem ativas)
    if (this.currentTab === "mao-de-obra" && this.laborSubTab === "cronograma") {
      this.renderLaborEvolutionChart(analysis);
    }
  },

  renderLaborEvolutionChart(analysis) {
    if (typeof Chart === "undefined") return;
    const ctx = document.getElementById("chart-labor-evolution");
    if (!ctx) return;

    if (this.charts.laborEvolutionChart) {
      this.charts.laborEvolutionChart.destroy();
    }

    const fmt = window.ObraStore.formatCurrency;
    const fmtDate = window.ObraStore.formatDateBR;

    if (this.laborChartMode === "accumulated") {
      // Evolução Acumulada Quinzenal (Previsto vs Realizado)
      const labels = analysis.installments.map(i => fmtDate(i.dueDate).slice(0, 5));
      const plannedAcc = analysis.installments.map(i => i.cumulativePlanned);

      let runningPaid = 0;
      const paidAcc = analysis.installments.map(i => {
        runningPaid += i.allocatedPaid;
        return Number(runningPaid.toFixed(2));
      });

      this.charts.laborEvolutionChart = new Chart(ctx, {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: "Previsto Acumulado (Etapa 1)",
              data: plannedAcc,
              borderColor: "#64748b",
              backgroundColor: "rgba(100, 116, 139, 0.08)",
              borderWidth: 2,
              borderDash: [6, 4],
              pointRadius: 4,
              pointBackgroundColor: "#64748b",
              tension: 0.25,
              fill: true
            },
            {
              label: "Realizado Acumulado (PIX Pago)",
              data: paidAcc,
              borderColor: "#10b981",
              backgroundColor: "rgba(16, 185, 129, 0.16)",
              borderWidth: 3,
              pointRadius: 5,
              pointBackgroundColor: "#10b981",
              tension: 0.25,
              fill: true
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: {
              position: "bottom",
              labels: { usePointStyle: true, padding: 14, font: { family: "'Inter', sans-serif", size: 11, weight: "600" } }
            },
            tooltip: {
              callbacks: {
                label: (c) => ` ${c.dataset.label}: ${fmt(c.raw || 0)}`
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              suggestedMax: analysis.config.phase1Target,
              ticks: {
                callback: (v) => "R$ " + Number(v).toLocaleString("pt-BR")
              }
            }
          }
        }
      });
    } else {
      // Comparativo Mensal (Nov/26 a Fev/27): Previsto vs Realizado no Mês
      const labels = analysis.monthlyComparison.map(m => m.label);
      const plannedMonthly = analysis.monthlyComparison.map(m => m.target);
      const paidMonthly = analysis.monthlyComparison.map(m => m.actualPaid);

      this.charts.laborEvolutionChart = new Chart(ctx, {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              label: "Previsto no Mês",
              data: plannedMonthly,
              backgroundColor: "#cbd5e1",
              borderRadius: 6,
              barPercentage: 0.72
            },
            {
              label: "Já Pago no Mês (PIX)",
              data: paidMonthly,
              backgroundColor: "#10b981",
              borderRadius: 6,
              barPercentage: 0.72
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: { usePointStyle: true, padding: 14, font: { family: "'Inter', sans-serif", size: 11, weight: "600" } }
            },
            tooltip: {
              callbacks: {
                label: (c) => ` ${c.dataset.label}: ${fmt(c.raw || 0)}`
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: (v) => "R$ " + Number(v).toLocaleString("pt-BR")
              }
            }
          }
        }
      });
    }
  },

  toggleLaborPaid(id) {
    window.ObraStore.toggleLaborStatus(id);
    this.renderAll();
  },

  // =========================================================================
  // 5B. LEVANTAMENTO DE MATERIAIS (DO BALDRAME PARA CIMA) & PREVISÃO FINANCEIRA
  // =========================================================================
  updateSurveyItemPrice(itemId, rawValue) {
    window.ObraStore.updateMaterialSurveyPrice(itemId, rawValue);
    this.renderMaterialSurveyModule();
    if (window.lucide) window.lucide.createIcons();
    this.showToast("Preço de referência atualizado e previsão recalculada.", "success");
  },

  openPurchaseFromSurvey(itemId) {
    const analysis = window.ObraStore.getMaterialSurveyAnalysis();
    const row = analysis.rows.find(r => r.id === itemId);
    if (!row) {
      this.openPurchaseDrawer();
      return;
    }
    const qtyToBuy = row.remainingMax > 0 ? row.remainingMax : row.plannedMax;
    const unitPrice = row.effectiveUnitPrice || 0;
    this.openPurchaseDrawer(null, {
      date: window.ObraStore.getTodayISO(),
      item: row.name,
      quantity: qtyToBuy,
      unit: row.unit,
      unitPrice: unitPrice,
      totalPrice: Number((qtyToBuy * unitPrice).toFixed(2)),
      stage: row.stage || "Estrutura e Alvenaria",
      category: "Materiais",
      notes: `Levantamento Obra Irineu e Mayara (${row.spec})`
    });
  },

  renderMaterialSurveyModule() {
    const fmt = window.ObraStore.formatCurrency;
    const analysis = window.ObraStore.getMaterialSurveyAnalysis();
    const { rows, cementRow, cementBreakdown } = analysis;

    const fmtRange = (minVal, maxVal) => (
      Math.abs(maxVal - minVal) > 0.01 ? `${fmt(minVal)} a ${fmt(maxVal)}` : fmt(maxVal)
    );

    const fmtQty = (n) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

    // 1. KPIs Financeiros do Levantamento
    const elTotal = document.getElementById("survey-kpi-total");
    const elTotalRange = document.getElementById("survey-kpi-total-range");
    const elSpent = document.getElementById("survey-kpi-spent");
    const elSpentSub = document.getElementById("survey-kpi-spent-sub");
    const elRem = document.getElementById("survey-kpi-remaining");
    const elRemRange = document.getElementById("survey-kpi-remaining-range");
    const elProg = document.getElementById("survey-kpi-progress");
    const elProgSub = document.getElementById("survey-kpi-progress-sub");

    if (elTotal) elTotal.textContent = fmt(analysis.totalForecastMaxCost);
    if (elTotalRange) {
      elTotalRange.textContent = Math.abs(analysis.totalForecastMaxCost - analysis.totalForecastMinCost) > 0.01
        ? `Faixa prevista: ${fmtRange(analysis.totalForecastMinCost, analysis.totalForecastMaxCost)}`
        : "Estimativa total dos 7 materiais";
    }

    if (elSpent) elSpent.textContent = fmt(analysis.totalSpentMatched);
    if (elSpentSub) {
      const pctSpent = analysis.totalForecastMaxCost > 0
        ? ((analysis.totalSpentMatched / analysis.totalForecastMaxCost) * 100).toFixed(1)
        : "0.0";
      elSpentSub.textContent = `${pctSpent}% da previsão financeira já realizada`;
    }

    if (elRem) elRem.textContent = fmt(analysis.totalRemainingMaxCost);
    if (elRemRange) {
      elRemRange.textContent = Math.abs(analysis.totalRemainingMaxCost - analysis.totalRemainingMinCost) > 0.01
        ? `Faixa a desembolsar: ${fmtRange(analysis.totalRemainingMinCost, analysis.totalRemainingMaxCost)}`
        : "Previsão de desembolso restante";
    }

    if (elProg) elProg.textContent = `${analysis.overallProgress.toFixed(1)}%`;
    if (elProgSub) elProgSub.textContent = `${analysis.completedCount} de ${analysis.totalItems} materiais atendidos`;

    // 1B. Faixa de conciliação com o total de Materiais do Dashboard
    const elReconcil = document.getElementById("survey-dashboard-reconciliation");
    if (elReconcil) {
      const finSummary = window.ObraStore.getFinancialSummary();
      const totalMaterialsDash = finSummary.byCategory?.Materiais || 0;
      const outsideList = Math.max(0, Number((totalMaterialsDash - analysis.totalSpentMatched).toFixed(2)));
      elReconcil.innerHTML = `
        <div class="flex items-start gap-2.5">
          <i data-lucide="info" class="w-4 h-4 text-blue-600 shrink-0 mt-0.5"></i>
          <div class="text-slate-700 leading-relaxed">
            <strong>Conciliação com o Dashboard:</strong>
            Desta lista: <strong class="font-mono-num text-emerald-700">${fmt(analysis.totalSpentMatched)}</strong>
            + Fora desta lista <em>(telhas, aço, tijolos, madeiras, etc.)</em>: <strong class="font-mono-num text-slate-900">${fmt(outsideList)}</strong>
            = Total de Materiais no Dashboard: <strong class="font-mono-num text-blue-700">${fmt(totalMaterialsDash)}</strong>.
          </div>
        </div>
      `;
    }

    // 2. Detalhamento dos 100 Sacos de Cimento
    const elCimBadge = document.getElementById("survey-cement-total-badge");
    const elCimSub = document.getElementById("survey-cement-sub");
    const elCimList = document.getElementById("survey-cement-breakdown");
    const elCimCost = document.getElementById("survey-cement-remaining-cost");

    if (elCimBadge) {
      elCimBadge.textContent = `${fmtQty(cementRow.boughtQty)} / ${fmtQty(cementRow.plannedMax)} sacos`;
    }
    if (elCimSub) {
      elCimSub.textContent = `Preço ref.: ${fmt(cementRow.effectiveUnitPrice)}/sc (${cementRow.priceSource}) • Faltam ${fmtQty(cementRow.remainingMax)} sacos.`;
    }
    if (elCimCost) {
      elCimCost.textContent = fmt(cementRow.remainingMaxCost);
    }
    if (elCimList) {
      elCimList.innerHTML = cementBreakdown.map(step => `
        <div class="p-3 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-1.5">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-slate-800">${step.label}</span>
            <span class="font-mono-num font-extrabold text-slate-900">${fmtQty(step.covered)} / ${fmtQty(step.qty)} sc</span>
          </div>
          <div class="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
            <div class="h-2 rounded-full ${step.color} transition-all duration-500" style="width: ${Math.min(100, step.pct)}%"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] text-slate-500">
            <span>${step.missing > 0 ? `Faltam ${fmtQty(step.missing)} sacos` : "✓ Etapa coberta"}</span>
            <span class="font-mono-num font-semibold ${step.missing > 0 ? 'text-amber-700' : 'text-emerald-700'}">
              ${step.missing > 0 ? fmt(step.estMissingCost) : "OK"}
            </span>
          </div>
        </div>
      `).join("");
    }

    // 3. Tabela Principal de Cruzamento
    const tbody = document.getElementById("survey-table-body");
    const tfoot = document.getElementById("survey-table-foot");

    if (tbody) {
      tbody.innerHTML = rows.map(r => {
        const plannedLabel = r.plannedMin !== r.plannedMax
          ? `${fmtQty(r.plannedMin)} a ${fmtQty(r.plannedMax)} ${r.unit}`
          : `${fmtQty(r.plannedMax)} ${r.unit}`;

        const remainingLabel = r.remainingMax <= 0
          ? "✓ Completo"
          : (r.plannedMin !== r.plannedMax
            ? `${fmtQty(r.remainingMin)} a ${fmtQty(r.remainingMax)} ${r.unit}`
            : `${fmtQty(r.remainingMax)} ${r.unit}`);

        const isDone = r.boughtQty >= r.plannedMin && r.plannedMin > 0;
        const barColor = isDone ? "bg-emerald-500" : r.boughtQty > 0 ? "bg-amber-500" : "bg-slate-300";

        const sourceBadge = r.priceSource === "Média Real"
          ? `<span class="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">Média Real</span>`
          : r.priceSource === "Manual"
            ? `<span class="text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">Editado</span>`
            : `<span class="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">Estimado</span>`;

        const notesTip = r.matchedPurchases.length > 0
          ? `<div class="text-[10px] text-emerald-700 font-semibold mt-1">${r.matchedPurchases.length} compra(s) vinculada(s)</div>`
          : `<div class="text-[10px] text-slate-400 mt-1">Nenhuma compra registrada</div>`;

        return `
          <tr class="border-b border-slate-100 hover:bg-slate-50/80 transition-colors ${isDone ? 'bg-emerald-50/20' : ''}">
            <td class="py-3.5 px-4">
              <div class="text-sm font-bold text-slate-900">${r.name}</div>
              <div class="text-[11px] text-slate-500">${r.spec}</div>
              ${notesTip}
            </td>
            <td class="py-3.5 px-4 text-center text-xs font-mono-num font-bold text-slate-700 whitespace-nowrap">
              ${plannedLabel}
            </td>
            <td class="py-3.5 px-4 text-center whitespace-nowrap">
              <div class="text-xs font-mono-num font-extrabold ${r.boughtQty > 0 ? 'text-emerald-700' : 'text-slate-400'}">
                ${fmtQty(r.boughtQty)} ${r.unit}
              </div>
              <div class="w-24 mx-auto h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                <div class="h-1.5 rounded-full ${barColor}" style="width: ${Math.min(100, r.progressPercent)}%"></div>
              </div>
              <div class="text-[10px] text-slate-500 font-mono-num mt-0.5">${r.progressPercent.toFixed(0)}%</div>
            </td>
            <td class="py-3.5 px-4 text-center whitespace-nowrap">
              <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold font-mono-num ${r.remainingMax <= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-50 text-amber-800 border border-amber-200'}">
                ${remainingLabel}
              </span>
            </td>
            <td class="py-3.5 px-4 text-right whitespace-nowrap">
              <div class="flex flex-col items-end gap-1">
                <input type="number" step="0.01" min="0" value="${r.effectiveUnitPrice.toFixed(2)}"
                  onchange="window.ObraApp.updateSurveyItemPrice('${r.id}', this.value)"
                  title="Edite o preço unitário para simular a previsão financeira"
                  class="w-24 text-right px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono-num font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none">
                ${sourceBadge}
              </div>
            </td>
            <td class="py-3.5 px-4 text-right text-xs sm:text-sm font-mono-num font-bold text-emerald-700 whitespace-nowrap">
              ${fmt(r.spentAmount)}
            </td>
            <td class="py-3.5 px-4 text-right whitespace-nowrap">
              <div class="text-xs sm:text-sm font-mono-num font-extrabold ${r.remainingMaxCost > 0 ? 'text-amber-700' : 'text-emerald-700'}">
                ${fmt(r.remainingMaxCost)}
              </div>
              ${Math.abs(r.remainingMaxCost - r.remainingMinCost) > 0.01 ? `
                <div class="text-[10px] text-slate-500 font-mono-num">mín: ${fmt(r.remainingMinCost)}</div>
              ` : ""}
            </td>
            <td class="py-3.5 px-4 text-right whitespace-nowrap">
              <button onclick="window.ObraApp.openPurchaseFromSurvey('${r.id}')"
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold ${r.remainingMax > 0 ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'} transition-colors cursor-pointer">
                <i data-lucide="shopping-cart" class="w-3.5 h-3.5"></i> Comprar
              </button>
            </td>
          </tr>
        `;
      }).join("");
    }

    if (tfoot) {
      tfoot.innerHTML = `
        <tr class="text-xs font-bold">
          <td colspan="5" class="py-3.5 px-4 uppercase tracking-wider text-slate-300">
            Total Consolidado do Levantamento (Previsão Total: <span class="text-amber-400 font-mono-num">${fmtRange(analysis.totalForecastMinCost, analysis.totalForecastMaxCost)}</span>)
          </td>
          <td class="py-3.5 px-4 text-right font-mono-num text-emerald-400 text-sm whitespace-nowrap">
            ${fmt(analysis.totalSpentMatched)}
          </td>
          <td class="py-3.5 px-4 text-right font-mono-num text-amber-400 text-sm whitespace-nowrap">
            ${fmt(analysis.totalRemainingMaxCost)}
          </td>
          <td class="py-3.5 px-4"></td>
        </tr>
      `;
    }

    // 4. Gráfico Financeiro por Material (renderiza quando a aba estiver ativa)
    if (this.currentTab === "levantamento") {
      this.renderSurveyFinanceChart(analysis);
    }
  },

  renderSurveyFinanceChart(analysis) {
    if (typeof Chart === "undefined") return;
    const ctx = document.getElementById("chart-survey-finance");
    if (!ctx) return;

    if (this.charts.surveyFinanceChart) {
      this.charts.surveyFinanceChart.destroy();
    }

    const fmt = window.ObraStore.formatCurrency;
    const labels = analysis.rows.map(r => r.name.replace(/\s*\(.*?\)/g, ""));
    const spentData = analysis.rows.map(r => r.spentAmount);
    const remainingData = analysis.rows.map(r => r.remainingMaxCost);

    this.charts.surveyFinanceChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Já Gasto (Notas Compradas)",
            data: spentData,
            backgroundColor: "#10b981",
            borderRadius: 6
          },
          {
            label: "Previsão Restante a Comprar",
            data: remainingData,
            backgroundColor: "#f59e0b",
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { usePointStyle: true, padding: 14, font: { family: "'Inter', sans-serif", size: 11, weight: "600" } }
          },
          tooltip: {
            callbacks: {
              label: (c) => ` ${c.dataset.label}: ${fmt(c.raw || 0)}`
            }
          }
        },
        scales: {
          x: { stacked: true },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: {
              callback: (v) => "R$ " + Number(v).toLocaleString("pt-BR")
            }
          }
        }
      }
    });
  },

  // =========================================================================
  // PAGINAÇÃO HELPER
  // =========================================================================
  buildPaginationHtml(currentPage, totalPages, handlerName) {
    if (totalPages <= 1) return "";
    let btns = "";
    for (let i = 1; i <= totalPages; i++) {
      const active = i === currentPage;
      btns += `
        <button onclick="window.ObraApp.${handlerName}('page', ${i})" class="w-8 h-8 rounded-lg text-xs font-bold transition-colors ${active ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'}">
          ${i}
        </button>
      `;
    }
    return `
      <div class="flex items-center justify-between pt-3 border-t border-slate-200/80">
        <span class="text-xs text-slate-500">Página <strong>${currentPage}</strong> de <strong>${totalPages}</strong></span>
        <div class="flex items-center gap-1.5">${btns}</div>
      </div>
    `;
  },

  // =========================================================================
  // DRAWERS / MODAIS LATERAIS DE CADASTRO E EDIÇÃO
  // =========================================================================
  openDrawer(title, subtitle, bodyHtml) {
    document.getElementById("drawer-title").textContent = title;
    document.getElementById("drawer-subtitle").textContent = subtitle;
    document.getElementById("drawer-body").innerHTML = bodyHtml;

    const container = document.getElementById("global-drawer");
    container.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
  },

  closeDrawer() {
    const container = document.getElementById("global-drawer");
    if (container) container.classList.add("hidden");
  },

  getStageOptionsHtml(selectedStage) {
    const stages = (window.ObraStore.state.budgets || []).map(b => b.stage);
    if (!stages.includes("Fundação e Alicerce")) stages.push("Fundação e Alicerce");
    if (!stages.includes("Estrutura e Alvenaria")) stages.push("Estrutura e Alvenaria");
    if (!stages.includes("Cobertura Metálica e Telhado")) stages.push("Cobertura Metálica e Telhado");
    const unique = [...new Set(stages)];
    return unique.map(s => `<option value="${s}" ${s === selectedStage ? "selected" : ""}>${s}</option>`).join("");
  },

  // --- 0. Form Dados da Obra, Nome do Cliente e Orçamento Total ---
  openProjectInfoDrawer() {
    const info = window.ObraStore.state.projectInfo || {};
    const summary = window.ObraStore.getFinancialSummary();
    const fmt = window.ObraStore.formatCurrency;
    const customBudget = Number(info.customTotalBudget || 0) > 0 ? info.customTotalBudget : "";

    const html = `
      <form onsubmit="window.ObraApp.submitProjectInfoForm(event)" class="space-y-4">
        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Nome da Obra / Projeto *</label>
          <input type="text" name="name" required value="${info.name || ""}" placeholder="Ex: Obra Residencial & Galpão - Presidente Prudente/SP" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none">
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Nome do Cliente / Proprietário *</label>
            <input type="text" name="client" required value="${info.client || ""}" placeholder="Ex: Filipe Asselino" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Cidade / Localização</label>
            <input type="text" name="location" value="${info.location || ""}" placeholder="Ex: Presidente Prudente - SP" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none">
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Engenheiro / Responsável</label>
            <input type="text" name="engineer" value="${info.engineer || ""}" placeholder="Ex: Eng. Responsável" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Data Base do Painel *</label>
            <input type="date" name="referenceDate" required value="${info.referenceDate || "2026-11-10"}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-num focus:ring-2 focus:ring-amber-500 outline-none">
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
          <label class="block text-xs font-extrabold uppercase text-slate-900">Orçamento Total Previsto da Obra (R$)</label>
          <input type="number" step="0.01" min="0" name="customTotalBudget" value="${customBudget}" placeholder="Deixe em branco para somar as etapas (${fmt(summary.stagesPlanned)})" class="w-full px-3.5 py-2.5 rounded-xl border-2 border-amber-400 bg-white text-sm font-bold font-mono-num text-slate-900 outline-none focus:ring-2 focus:ring-amber-500">
          <p class="text-[11px] text-slate-600 leading-relaxed">
            • <strong>Se preencher um valor acima:</strong> O card "Orçamento Total (Previsto)" do Dashboard usará exatamente esse valor global.<br>
            • <strong>Se deixar em branco (ou 0):</strong> O sistema calculará automaticamente a soma das etapas cadastradas em <em>Orçamentos & Cotações</em> (atualmente <strong>${fmt(summary.stagesPlanned)}</strong>).
          </p>
        </div>

        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" onclick="window.ObraApp.closeDrawer()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm">Salvar Alterações</button>
        </div>
      </form>
    `;

    this.openDrawer(
      "Editar Dados da Obra & Orçamento Total",
      "Personalize o nome da obra, proprietário e defina o orçamento global.",
      html
    );
  },

  submitProjectInfoForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const rawBudget = parseFloat(fd.get("customTotalBudget"));
    window.ObraStore.saveProjectInfo({
      name: fd.get("name").trim(),
      client: fd.get("client").trim(),
      location: (fd.get("location") || "").trim(),
      engineer: (fd.get("engineer") || "").trim(),
      referenceDate: fd.get("referenceDate") || "2026-11-10",
      customTotalBudget: !isNaN(rawBudget) && rawBudget > 0 ? rawBudget : 0
    });
    this.closeDrawer();
    this.renderAll();
  },

  // --- 1. Form Orçamento (Etapa) ---
  openBudgetDrawer(id = null) {
    const existing = id ? window.ObraStore.state.budgets.find(b => b.id === id) : null;
    const item = existing || {
      id: "",
      stage: "",
      category: "Materiais",
      plannedAmount: "",
      description: ""
    };

    const html = `
      <form onsubmit="window.ObraApp.submitBudgetForm(event)" class="space-y-4">
        <input type="hidden" name="id" value="${item.id}">
        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Nome da Etapa da Obra *</label>
          <input type="text" name="stage" required value="${item.stage}" placeholder="Ex: Acabamento e Revestimentos" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none">
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Categoria Principal *</label>
            <select name="category" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none">
              ${["Materiais", "Mão de Obra", "Equipamentos", "Taxas"].map(c => `<option value="${c}" ${item.category === c ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Orçamento Previsto (R$) *</label>
            <input type="number" step="0.01" min="0" name="plannedAmount" required value="${item.plannedAmount}" placeholder="0,00" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-num focus:ring-2 focus:ring-amber-500 outline-none">
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Escopo / Itens Previstos na Etapa</label>
          <textarea name="description" rows="3" placeholder="Descreva os principais serviços ou insumos previstos..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none">${item.description || ""}</textarea>
        </div>
        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" onclick="window.ObraApp.closeDrawer()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm">Salvar Etapa</button>
        </div>
      </form>
    `;

    this.openDrawer(
      existing ? "Editar Etapa do Orçamento" : "Nova Etapa do Orçamento",
      "Defina o teto de gastos previsto para acompanhar desvios em tempo real.",
      html
    );
  },

  submitBudgetForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    window.ObraStore.saveBudget({
      id: fd.get("id") || "",
      stage: fd.get("stage").trim(),
      category: fd.get("category"),
      plannedAmount: parseFloat(fd.get("plannedAmount")) || 0,
      description: fd.get("description").trim()
    });
    this.closeDrawer();
    this.renderAll();
  },

  confirmDeleteBudget(id) {
    if (confirm("Deseja remover esta etapa de orçamento?")) {
      window.ObraStore.deleteBudget(id);
      this.renderAll();
    }
  },

  // --- 2. Form Compra de Material / Taxa ---
  openPurchaseDrawer(id = null, prefill = null) {
    const existing = id ? window.ObraStore.state.purchases.find(p => p.id === id) : null;
    const today = window.ObraStore.getTodayISO();
    const item = existing || {
      id: "",
      date: (prefill && prefill.date) || today,
      item: (prefill && prefill.item) || "",
      quantity: (prefill && prefill.quantity) || 1,
      unit: (prefill && prefill.unit) || "un",
      unitPrice: prefill && prefill.unitPrice !== undefined ? prefill.unitPrice : "",
      discount: 0,
      totalPrice: prefill && prefill.totalPrice !== undefined ? prefill.totalPrice : 0,
      supplier: (prefill && prefill.supplier) || "",
      stage: (prefill && prefill.stage) || "Estrutura e Alvenaria",
      category: (prefill && prefill.category) || "Materiais",
      paymentMethod: "PIX",
      status: "Pago",
      invoiceNumber: "",
      receiptUrl: "",
      notes: (prefill && prefill.notes) || ""
    };

    const html = `
      <form onsubmit="window.ObraApp.submitPurchaseForm(event)" class="space-y-4">
        <input type="hidden" name="id" value="${item.id}">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Data da Compra *</label>
            <input type="date" name="date" required value="${item.date}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Categoria *</label>
            <select name="category" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
              <option value="Materiais" ${item.category === "Materiais" ? "selected" : ""}>Materiais de Construção</option>
              <option value="Taxas" ${item.category === "Taxas" ? "selected" : ""}>Taxas / Projetos / Licenças</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Item / Produto *</label>
          <input type="text" name="item" required value="${item.item}" placeholder="Ex: Cimento CP-II 50kg, Tijolo 8 furos..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
        </div>

        <div class="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Qtd *</label>
            <input type="number" step="0.01" min="0.01" id="form-purch-qty" name="quantity" required value="${item.quantity}" oninput="window.ObraApp.recalcPurchaseTotal()" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-num">
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Unidade</label>
            <select name="unit" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm">
              ${["un", "sc", "kg", "m", "m²", "m³", "pc", "pct", "kit", "vb"].map(u => `<option value="${u}" ${item.unit === u ? "selected" : ""}>${u}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Valor Unit. (R$) *</label>
            <input type="number" step="0.0001" min="0" id="form-purch-unit" name="unitPrice" required value="${item.unitPrice}" oninput="window.ObraApp.recalcPurchaseTotal()" placeholder="0,00" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-num">
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Desconto (R$)</label>
            <input type="number" step="0.01" min="0" id="form-purch-disc" name="discount" value="${item.discount || 0}" oninput="window.ObraApp.recalcPurchaseTotal()" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-num">
          </div>
          <div class="col-span-2">
            <label class="block text-[11px] font-bold uppercase text-slate-900 mb-1">Valor Total Final (R$) *</label>
            <input type="number" step="0.01" min="0" id="form-purch-total" name="totalPrice" required value="${item.totalPrice}" class="w-full px-3 py-2 rounded-lg border-2 border-amber-500 bg-amber-50/50 text-sm font-extrabold font-mono-num text-slate-900">
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Fornecedor *</label>
            <input type="text" name="supplier" required value="${item.supplier}" placeholder="Ex: Calheiros Prudente, Prudenmat..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Etapa da Obra *</label>
            <select name="stage" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
              ${this.getStageOptionsHtml(item.stage)}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Status Pagamento *</label>
            <select name="status" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold outline-none focus:ring-2 focus:ring-amber-500">
              <option value="Pago" ${item.status === "Pago" ? "selected" : ""}>Pago</option>
              <option value="Pendente" ${item.status === "Pendente" ? "selected" : ""}>Pendente</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Forma Pagto</label>
            <select name="paymentMethod" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
              ${["PIX", "Boleto", "Cartão de Crédito", "Transferência", "Dinheiro"].map(m => `<option value="${m}" ${item.paymentMethod === m ? "selected" : ""}>${m}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Nº Pedido / Nota</label>
            <input type="text" name="invoiceNumber" value="${item.invoiceNumber || ""}" placeholder="Ex: Orç #468838" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Observações</label>
          <input type="text" name="notes" value="${item.notes || ""}" placeholder="Ex: Entregue no canteiro, vendedor, condições..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
        </div>

        <div class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
          <label class="block text-xs font-bold uppercase text-slate-700">Nota Fiscal / Orçamento (Foto ou PDF)</label>
          <input type="file" id="form-purch-file" accept="image/*,application/pdf,.pdf" onchange="window.ObraApp.previewSelectedImages(this, 'preview-purch-file')" class="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100">
          <div id="preview-purch-file" class="hidden pt-2"></div>
          ${item.receiptUrl ? `<p class="text-[11px] text-emerald-700 font-medium">✓ Este lançamento já possui comprovante anexado (enviar outra foto irá substituí-lo).</p>` : `<p class="text-[11px] text-slate-500">Tire foto direto pelo celular no canteiro ou selecione da galeria.</p>`}
          <input type="hidden" name="receiptUrl" value="${item.receiptUrl || ""}">
        </div>

        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" onclick="window.ObraApp.closeDrawer()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="submit" id="btn-save-purchase" class="px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm">Salvar Compra</button>
        </div>
      </form>
    `;

    this.openDrawer(
      existing ? "Editar Registro de Compra" : "Registrar Nova Compra",
      "Cadastre materiais ou taxas. O saldo da obra e o banco na nuvem serão atualizados automaticamente.",
      html
    );
  },

  recalcPurchaseTotal() {
    const qty = parseFloat(document.getElementById("form-purch-qty")?.value) || 0;
    const unit = parseFloat(document.getElementById("form-purch-unit")?.value) || 0;
    const disc = parseFloat(document.getElementById("form-purch-disc")?.value) || 0;
    const totalEl = document.getElementById("form-purch-total");
    if (totalEl) {
      const total = Math.max(0, qty * unit - disc);
      totalEl.value = total.toFixed(2);
    }
  },

  async submitPurchaseForm(e) {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const btn = document.getElementById("btn-save-purchase");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Salvando...";
    }

    let receiptUrl = fd.get("receiptUrl") || "";
    const fileInput = document.getElementById("form-purch-file");
    if (fileInput && fileInput.files && fileInput.files[0] && window.ObraDB) {
      receiptUrl = await window.ObraDB.processAndUploadReceipt(fileInput.files[0]);
    }

    window.ObraStore.savePurchase({
      id: fd.get("id") || "",
      date: fd.get("date"),
      item: fd.get("item").trim(),
      quantity: parseFloat(fd.get("quantity")) || 1,
      unit: fd.get("unit"),
      unitPrice: parseFloat(fd.get("unitPrice")) || 0,
      discount: parseFloat(fd.get("discount")) || 0,
      totalPrice: parseFloat(fd.get("totalPrice")) || 0,
      supplier: fd.get("supplier").trim(),
      stage: fd.get("stage"),
      category: fd.get("category"),
      paymentMethod: fd.get("paymentMethod"),
      status: fd.get("status"),
      invoiceNumber: fd.get("invoiceNumber").trim(),
      receiptUrl,
      notes: fd.get("notes").trim()
    });
    this.closeDrawer();
    this.renderAll();
  },

  confirmDeletePurchase(id) {
    if (confirm("Deseja realmente excluir este lançamento de compra?")) {
      window.ObraStore.deletePurchase(id);
      this.renderAll();
    }
  },

  // --- 3. Form Aluguel de Equipamentos ---
  openEquipmentDrawer(id = null) {
    const existing = id ? window.ObraStore.state.equipments.find(e => e.id === id) : null;
    const item = existing || {
      id: "",
      name: "",
      supplier: "",
      stage: "Fundação e Alicerce",
      startDate: "2026-11-10",
      expectedReturnDate: "2026-11-17",
      actualReturnDate: "",
      billingType: "Diária",
      unitRate: "",
      quantity: 7,
      totalPrice: 0,
      paymentStatus: "Pendente",
      rentalStatus: "Em Uso",
      notes: ""
    };

    const html = `
      <form onsubmit="window.ObraApp.submitEquipmentForm(event)" class="space-y-4">
        <input type="hidden" name="id" value="${item.id}">
        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Nome do Equipamento *</label>
          <input type="text" name="name" required value="${item.name}" placeholder="Ex: Betoneira 400L, Andaimes, Martelete..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Fornecedor / Locadora *</label>
            <input type="text" name="supplier" required value="${item.supplier}" placeholder="Ex: PrudenLoc Equipamentos" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Etapa da Obra *</label>
            <select name="stage" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
              ${this.getStageOptionsHtml(item.stage)}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Data de Início *</label>
            <input type="date" name="startDate" required value="${item.startDate}" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-num">
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Devolução Prevista *</label>
            <input type="date" name="expectedReturnDate" required value="${item.expectedReturnDate}" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-num">
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Devolução Realizada</label>
            <input type="date" name="actualReturnDate" value="${item.actualReturnDate || ""}" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono-num">
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Modalidade</label>
            <select name="billingType" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold">
              ${["Diária", "Pacote Semanal", "Pacote Quinzenal", "Pacote Mensal"].map(b => `<option value="${b}" ${item.billingType === b ? "selected" : ""}>${b}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Qtd (Dias/Pct) *</label>
            <input type="number" step="1" min="1" id="form-eq-qty" name="quantity" required value="${item.quantity}" oninput="window.ObraApp.recalcEquipmentTotal()" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-num">
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Valor Unit. (R$) *</label>
            <input type="number" step="0.01" min="0" id="form-eq-rate" name="unitRate" required value="${item.unitRate}" oninput="window.ObraApp.recalcEquipmentTotal()" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-num">
          </div>
          <div class="col-span-3">
            <label class="block text-[11px] font-bold uppercase text-slate-900 mb-1">Valor Total da Locação (R$) *</label>
            <input type="number" step="0.01" min="0" id="form-eq-total" name="totalPrice" required value="${item.totalPrice}" class="w-full px-3 py-2 rounded-lg border-2 border-amber-500 bg-amber-50/50 text-sm font-extrabold font-mono-num">
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Status da Locação *</label>
            <select name="rentalStatus" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold">
              <option value="Em Uso" ${item.rentalStatus === "Em Uso" ? "selected" : ""}>Em Uso no Canteiro</option>
              <option value="Devolvido" ${item.rentalStatus === "Devolvido" ? "selected" : ""}>Devolvido ao Fornecedor</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Status do Pagamento *</label>
            <select name="paymentStatus" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold">
              <option value="Pago" ${item.paymentStatus === "Pago" ? "selected" : ""}>Pago</option>
              <option value="Pendente" ${item.paymentStatus === "Pendente" ? "selected" : ""}>Pendente</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Observações</label>
          <input type="text" name="notes" value="${item.notes || ""}" placeholder="Condições do equipamento, contrato, telefone..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
        </div>

        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" onclick="window.ObraApp.closeDrawer()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm">Salvar Locação</button>
        </div>
      </form>
    `;

    this.openDrawer(
      existing ? "Editar Aluguel de Equipamento" : "Novo Aluguel de Equipamento",
      "Gerencie prazos de devolução e receba alertas automáticos de vencimento.",
      html
    );
  },

  recalcEquipmentTotal() {
    const qty = parseFloat(document.getElementById("form-eq-qty")?.value) || 0;
    const rate = parseFloat(document.getElementById("form-eq-rate")?.value) || 0;
    const totalEl = document.getElementById("form-eq-total");
    if (totalEl) {
      totalEl.value = (qty * rate).toFixed(2);
    }
  },

  submitEquipmentForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const actualReturn = fd.get("actualReturnDate");
    let rentalStatus = fd.get("rentalStatus");
    if (actualReturn) rentalStatus = "Devolvido";

    window.ObraStore.saveEquipment({
      id: fd.get("id") || "",
      name: fd.get("name").trim(),
      supplier: fd.get("supplier").trim(),
      stage: fd.get("stage"),
      startDate: fd.get("startDate"),
      expectedReturnDate: fd.get("expectedReturnDate"),
      actualReturnDate: actualReturn,
      billingType: fd.get("billingType"),
      quantity: parseFloat(fd.get("quantity")) || 1,
      unitRate: parseFloat(fd.get("unitRate")) || 0,
      totalPrice: parseFloat(fd.get("totalPrice")) || 0,
      rentalStatus,
      paymentStatus: fd.get("paymentStatus"),
      notes: fd.get("notes").trim()
    });
    this.closeDrawer();
    this.renderAll();
  },

  confirmDeleteEquipment(id) {
    if (confirm("Deseja remover este registro de equipamento?")) {
      window.ObraStore.deleteEquipment(id);
      this.renderAll();
    }
  },

  // --- 4. Form Mão de Obra & Comprovante PIX ---
  openLaborDrawer(id = null, prefill = null) {
    const existing = id ? window.ObraStore.state.labor.find(l => l.id === id) : null;
    const today = window.ObraStore.getTodayISO();
    const defaultStage = (window.ObraStore.state.budgets && window.ObraStore.state.budgets[0]?.stage) || "Estrutura e Alvenaria";
    const item = existing || {
      id: "",
      date: (prefill && prefill.date) || today,
      workerName: (prefill && prefill.workerName) || "",
      role: (prefill && prefill.role) || "Pedreiro",
      contractType: (prefill && prefill.contractType) || "Empreitada",
      quantity: (prefill && prefill.quantity) || 1,
      unitRate: prefill && prefill.unitRate !== undefined ? prefill.unitRate : "",
      totalPrice: prefill && prefill.totalPrice !== undefined ? prefill.totalPrice : 0,
      stage: (prefill && prefill.stage) || defaultStage,
      status: (prefill && prefill.status) || "Pago",
      paymentMethod: (prefill && prefill.paymentMethod) || "PIX",
      pixKey: (prefill && prefill.pixKey) || "",
      receiptUrl: "",
      notes: (prefill && prefill.notes) || ""
    };

    const isPaid = item.status === "Pago";

    const html = `
      <form onsubmit="window.ObraApp.submitLaborForm(event)" class="space-y-4">
        <input type="hidden" name="id" value="${item.id}">

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Data do Pagamento *</label>
            <input type="date" name="date" required value="${item.date}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Status do Pagamento *</label>
            <select name="status" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold ${isPaid ? 'text-emerald-700 bg-emerald-50/50' : 'text-amber-700 bg-amber-50/50'} outline-none focus:ring-2 focus:ring-amber-500">
              <option value="Pago" ${item.status === "Pago" ? "selected" : ""}>✓ Pago (Quitado)</option>
              <option value="Pendente" ${item.status === "Pendente" ? "selected" : ""}>⏳ Pendente (A Pagar)</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Profissional / Prestador *</label>
            <input type="text" name="workerName" list="labor-workers-list" required value="${item.workerName}" placeholder="Ex: Sebastião Pedreiro, Carlos Servente..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Função / Especialidade *</label>
            <input type="text" name="role" list="labor-roles-list" required value="${item.role}" placeholder="Ex: Pedreiro, Servente, Serralheiro..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Modalidade de Contratação *</label>
            <select name="contractType" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold outline-none focus:ring-2 focus:ring-amber-500">
              <option value="Diária" ${item.contractType === "Diária" ? "selected" : ""}>Diária (Serventes, ajudantes e avulsos)</option>
              <option value="Empreitada" ${item.contractType === "Empreitada" ? "selected" : ""}>Empreitada (Medições de serviço fechado)</option>
              <option value="Mensal" ${item.contractType === "Mensal" ? "selected" : ""}>Mensal (Mestre de obras e equipe fixa)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Etapa Vinculada da Obra *</label>
            <select name="stage" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
              ${this.getStageOptionsHtml(item.stage)}
            </select>
          </div>
        </div>

        <!-- Bloco de Cálculo Financeiro -->
        <div class="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Qtd (Dias/Medição) *</label>
            <input type="number" step="0.25" min="0.25" id="form-mo-qty" name="quantity" required value="${item.quantity}" oninput="window.ObraApp.recalcLaborTotal()" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Valor Unitário (R$) *</label>
            <input type="number" step="0.01" min="0" id="form-mo-rate" name="unitRate" required value="${item.unitRate}" oninput="window.ObraApp.recalcLaborTotal()" placeholder="0,00" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-[11px] font-bold uppercase text-slate-900 mb-1">Valor Total (R$) *</label>
            <input type="number" step="0.01" min="0" id="form-mo-total" name="totalPrice" required value="${item.totalPrice}" class="w-full px-3 py-2 rounded-lg border-2 border-amber-500 bg-amber-50/50 text-sm font-extrabold font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
          </div>
        </div>

        <!-- Bloco de PIX e Forma de Pagamento -->
        <div class="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold uppercase text-emerald-900 flex items-center gap-1.5">
              <i data-lucide="zap" class="w-3.5 h-3.5 text-emerald-600"></i> Dados da Transação / PIX
            </span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-200/80 text-emerald-900">PIX Preferencial</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-bold uppercase text-slate-700 mb-1">Forma de Pagamento</label>
              <select name="paymentMethod" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-500">
                <option value="PIX" ${item.paymentMethod === "PIX" ? "selected" : ""}>PIX (Transferência Instantânea)</option>
                <option value="Transferência Bancária" ${item.paymentMethod === "Transferência Bancária" ? "selected" : ""}>TED / Transferência Bancária</option>
                <option value="Dinheiro" ${item.paymentMethod === "Dinheiro" ? "selected" : ""}>Dinheiro / Espécie</option>
                <option value="Boleto" ${item.paymentMethod === "Boleto" ? "selected" : ""}>Boleto Bancário</option>
                <option value="Cheque" ${item.paymentMethod === "Cheque" ? "selected" : ""}>Cheque</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold uppercase text-slate-700 mb-1">Chave PIX / Favorecido</label>
              <input type="text" name="pixKey" value="${item.pixKey || ""}" placeholder="CPF, Celular, E-mail ou Chave Aleatória" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:ring-2 focus:ring-emerald-500">
            </div>
          </div>
        </div>

        <!-- Bloco de Comprovante / Demonstrativo do PIX -->
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <label class="block text-xs font-bold uppercase text-slate-700 flex items-center justify-between">
            <span>Comprovante do PIX / Demonstrativo</span>
            <span class="text-[10px] text-slate-400 font-normal">Foto da tela ou recibo</span>
          </label>
          <input type="file" id="form-labor-receipt-file" accept="image/*,application/pdf,.pdf" onchange="window.ObraApp.previewSelectedImages(this, 'preview-labor-file')" class="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer">
          <div id="preview-labor-file" class="hidden pt-2"></div>
          <input type="hidden" name="receiptUrl" value="${item.receiptUrl || ""}">
          ${item.receiptUrl ? `
            <div class="flex items-center justify-between p-2 rounded-lg bg-emerald-50 border border-emerald-200 mt-2">
              <span class="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                <i data-lucide="file-check" class="w-4 h-4 text-emerald-600"></i> Comprovante do PIX anexado
              </span>
              <button type="button" onclick="window.ObraApp.openLaborReceipt('${item.id}')" class="text-xs font-bold text-blue-600 hover:underline cursor-pointer">
                Visualizar Anexo
              </button>
            </div>
          ` : `
            <p class="text-[11px] text-slate-500">Tire foto da tela do app do banco pelo celular ou anexe imagem/recibo assinado.</p>
          `}
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Observações do Serviço / Medição</label>
          <input type="text" name="notes" value="${item.notes || ""}" placeholder="Ex: 1ª quinzena, medição 50% alvenaria..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
        </div>

        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" onclick="window.ObraApp.closeDrawer()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="submit" id="btn-submit-labor" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm">
            <i data-lucide="check" class="w-4 h-4"></i> Salvar Pagamento & Comprovante
          </button>
        </div>
      </form>
    `;

    this.openDrawer(
      existing ? "Editar Pagamento de Mão de Obra" : "Registrar Pagamento de Mão de Obra",
      "Controle diárias de ajudantes, medições de empreitada e anexe comprovantes PIX.",
      html
    );
  },

  recalcLaborTotal() {
    const qty = parseFloat(document.getElementById("form-mo-qty")?.value) || 0;
    const rate = parseFloat(document.getElementById("form-mo-rate")?.value) || 0;
    const totalEl = document.getElementById("form-mo-total");
    if (totalEl) {
      totalEl.value = (qty * rate).toFixed(2);
    }
  },

  async submitLaborForm(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-labor");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="inline-block animate-spin mr-1">⏳</span> Salvando...`;
    }

    const fd = new FormData(e.target);
    let receiptUrl = fd.get("receiptUrl") || "";
    const fileInput = document.getElementById("form-labor-receipt-file");

    if (fileInput && fileInput.files && fileInput.files[0] && window.ObraDB) {
      try {
        receiptUrl = await window.ObraDB.processAndUploadReceipt(fileInput.files[0]);
      } catch (err) {
        console.error("Erro ao subir comprovante do PIX:", err);
      }
    }

    window.ObraStore.saveLabor({
      id: fd.get("id") || "",
      date: fd.get("date"),
      workerName: fd.get("workerName").trim(),
      role: fd.get("role").trim(),
      contractType: fd.get("contractType"),
      quantity: parseFloat(fd.get("quantity")) || 1,
      unitRate: parseFloat(fd.get("unitRate")) || 0,
      totalPrice: parseFloat(fd.get("totalPrice")) || 0,
      stage: fd.get("stage"),
      status: fd.get("status"),
      paymentMethod: fd.get("paymentMethod") || "PIX",
      pixKey: (fd.get("pixKey") || "").trim(),
      receiptUrl,
      notes: (fd.get("notes") || "").trim()
    });

    this.closeDrawer();
    this.renderAll();
    this.showToast("Pagamento de Mão de Obra salvo com sucesso!", "success");
  },

  openLaborBudgetDrawer() {
    const laborSummary = window.ObraStore.getLaborSummary();
    const schedConfig = window.ObraStore.getLaborScheduleConfig();
    const fmt = window.ObraStore.formatCurrency;

    const html = `
      <form onsubmit="window.ObraApp.submitLaborBudgetForm(event)" class="space-y-4">
        <div class="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
          <div class="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <i data-lucide="target" class="w-4 h-4 text-amber-600"></i>
            <span>Contrato Total & Cronograma Quinzenal</span>
          </div>
          <p class="text-xs text-slate-600 leading-relaxed">
            Configure o valor total fechado da obra, a meta da Etapa 1 (4 meses) e a data do 1º pagamento para o sistema gerar os avisos automáticos a cada 15 dias e o gráfico de evolução.
          </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Contrato Total da Obra (R$) *</label>
            <input type="number" step="0.01" min="0" name="laborBudget" required value="${schedConfig.totalContract}" placeholder="Ex: 56746.00" class="w-full px-3.5 py-2.5 rounded-xl border-2 border-amber-400 bg-white text-sm font-extrabold font-mono-num text-slate-900 outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Meta Etapa 1 — 4 Meses (R$) *</label>
            <input type="number" step="0.01" min="0" name="phase1Target" required value="${schedConfig.phase1Target}" placeholder="Ex: 40000.00" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold font-mono-num text-slate-900 outline-none focus:ring-2 focus:ring-amber-500">
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Data do 1º Pagamento *</label>
            <input type="date" name="firstPaymentDate" required value="${schedConfig.firstPaymentDate}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Aviso a cada quantos dias? *</label>
            <input type="number" min="1" max="60" name="intervalDays" required value="${schedConfig.intervalDays}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div>
            <span class="text-slate-500 block">Total já Pago:</span>
            <strong class="text-emerald-700 font-mono-num text-sm">${fmt(laborSummary.totalPaid)}</strong>
          </div>
          <div>
            <span class="text-slate-500 block">Restante Total:</span>
            <strong class="text-amber-700 font-mono-num text-sm">${fmt(laborSummary.remainingToPay)}</strong>
          </div>
          <div>
            <span class="text-slate-500 block">Retido Final:</span>
            <strong class="text-indigo-700 font-mono-num text-sm">${fmt(schedConfig.finalRetention)}</strong>
          </div>
        </div>

        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" onclick="window.ObraApp.closeDrawer()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm">Salvar Cronograma</button>
        </div>
      </form>
    `;

    this.openDrawer(
      "Contrato & Cronograma de Mão de Obra",
      "Ajuste o valor total, etapa inicial e ciclo de avisos quinzenais.",
      html
    );
  },

  submitLaborBudgetForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const budgetVal = parseFloat(fd.get("laborBudget")) || 56746;
    const phase1Target = parseFloat(fd.get("phase1Target")) || 40000;
    const firstPaymentDate = fd.get("firstPaymentDate") || "2026-11-20";
    const intervalDays = parseInt(fd.get("intervalDays"), 10) || 15;
    const currentSched = window.ObraStore.getLaborScheduleConfig();

    window.ObraStore.saveProjectInfo({
      laborBudget: budgetVal,
      laborSchedule: {
        ...currentSched,
        totalContract: budgetVal,
        phase1Target,
        firstPaymentDate,
        intervalDays
      }
    });
    this.closeDrawer();
    this.renderAll();
    this.showToast("Cronograma e meta de Mão de Obra atualizados!", "success");
  },

  confirmDeleteLabor(id) {
    if (confirm("Deseja remover este pagamento de mão de obra?")) {
      window.ObraStore.deleteLabor(id);
      this.renderAll();
      this.showToast("Registro de mão de obra removido.", "info");
    }
  },

  // =========================================================================
  // 5C. GALERIA DE FOTOS DA OBRA (SUPABASE STORAGE + UPLOAD MÚLTIPLO)
  // =========================================================================
  updatePhotoFilter(field, value) {
    this.filters.photos[field] = value;
    this.renderGalleryModule();
    if (window.lucide) window.lucide.createIcons();
  },

  getFilteredPhotos() {
    const allPhotos = window.ObraStore.state.photos || [];
    const f = this.filters.photos;
    const q = (f.search || "").trim().toLowerCase();

    const filtered = allPhotos.filter(p => {
      const matchSearch = !q ||
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.stage && p.stage.toLowerCase().includes(q)) ||
        (p.area && p.area.toLowerCase().includes(q)) ||
        (p.notes && p.notes.toLowerCase().includes(q));
      const matchStage = f.stage === "ALL" || p.stage === f.stage;
      const matchArea = f.area === "ALL" || p.area === f.area;
      return matchSearch && matchStage && matchArea;
    });

    return filtered.sort((a, b) => {
      const da = a.date || "";
      const db = b.date || "";
      return f.sort === "ASC" ? da.localeCompare(db) : db.localeCompare(da);
    });
  },

  renderGalleryModule() {
    const allPhotos = window.ObraStore.state.photos || [];
    const fmtDate = window.ObraStore.formatDateBR;
    const f = this.filters.photos;

    // 1. KPIs da Galeria
    const elTotal = document.getElementById("gallery-kpi-total");
    const elStages = document.getElementById("gallery-kpi-stages");
    const elLast = document.getElementById("gallery-kpi-lastdate");

    const uniqueStages = [...new Set(allPhotos.map(p => p.stage).filter(Boolean))];
    const uniqueAreas = [...new Set(allPhotos.map(p => p.area).filter(Boolean))];
    const sortedByDate = [...allPhotos].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    if (elTotal) elTotal.textContent = String(allPhotos.length);
    if (elStages) elStages.textContent = String(uniqueStages.length);
    if (elLast) elLast.textContent = sortedByDate[0] ? fmtDate(sortedByDate[0].date) : "—";

    // 2. Popular Selects de Filtro mantendo seleção atual
    const stageSelect = document.getElementById("filter-photo-stage");
    if (stageSelect) {
      stageSelect.innerHTML = `<option value="ALL">Todas as Etapas (${uniqueStages.length})</option>` +
        uniqueStages.map(s => `<option value="${s}" ${f.stage === s ? "selected" : ""}>${s}</option>`).join("");
    }
    const areaSelect = document.getElementById("filter-photo-area");
    if (areaSelect) {
      areaSelect.innerHTML = `<option value="ALL">Todos os Ambientes (${uniqueAreas.length})</option>` +
        uniqueAreas.map(a => `<option value="${a}" ${f.area === a ? "selected" : ""}>${a}</option>`).join("");
    }

    // 3. Renderizar Grade de Fotos
    const grid = document.getElementById("gallery-photos-grid");
    if (!grid) return;

    const filtered = this.getFilteredPhotos();
    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full bg-white rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center space-y-3">
          <div class="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <i data-lucide="camera" class="w-7 h-7"></i>
          </div>
          <h3 class="text-base font-extrabold text-slate-900">
            ${allPhotos.length === 0 ? "Nenhuma foto enviada ainda" : "Nenhuma foto encontrada com esses filtros"}
          </h3>
          <p class="text-xs text-slate-500 max-w-md mx-auto">
            Registre a evolução do canteiro tirando fotos pelo celular ou enviando várias imagens da galeria. Elas são comprimidas automaticamente e salvas no Supabase Storage.
          </p>
          ${allPhotos.length === 0 ? `
            <button onclick="window.ObraApp.openPhotoUploadDrawer()"
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-2xs cursor-pointer">
              <i data-lucide="upload-cloud" class="w-4 h-4"></i> Enviar Primeiras Fotos
            </button>
          ` : ""}
        </div>
      `;
      return;
    }

    const renderPhotoCard = (p) => `
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col group hover:shadow-md transition-all">
        <div onclick="window.ObraApp.openGalleryLightbox('${p.id}')" class="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer">
          <img src="${p.imageUrl}" alt="${(p.title || "").replace(/"/g, "&quot;")}" loading="lazy"
            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
          <div class="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-slate-950/75 text-white backdrop-blur-xs">
              ${p.stage || "Geral"}
            </span>
            ${p.area && p.area !== "Geral" ? `
              <span class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/90 text-slate-950">
                ${p.area}
              </span>
            ` : ""}
          </div>
          <span class="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-mono-num font-bold bg-slate-950/75 text-white">
            ${fmtDate(p.date)}
          </span>
        </div>
        <div class="p-3.5 flex-1 flex flex-col justify-between gap-2">
          <div>
            <h4 class="text-sm font-bold text-slate-900 line-clamp-1">${p.title || "Foto da Obra"}</h4>
            ${p.notes ? `<p class="text-xs text-slate-500 line-clamp-2 mt-0.5">${p.notes}</p>` : ""}
          </div>
          <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            <button onclick="window.ObraApp.openGalleryLightbox('${p.id}')"
              class="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800 cursor-pointer">
              <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i> Ampliar
            </button>
            <div class="inline-flex items-center gap-1">
              <button onclick="window.ObraApp.openPhotoUploadDrawer('${p.id}')"
                class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer" title="Editar data/legenda/etapa">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button onclick="window.ObraApp.confirmDeletePhoto('${p.id}')"
                class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" title="Excluir foto">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    const groupMode = f.groupBy || "DATE";
    if (groupMode === "NONE") {
      grid.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${filtered.map(renderPhotoCard).join("")}</div>`;
      return;
    }

    const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const weekDays = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

    const groups = new Map();
    filtered.forEach(p => {
      const rawDate = p.date || "Sem data";
      const key = groupMode === "MONTH" && rawDate.length >= 7 ? rawDate.slice(0, 7) : rawDate;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    });

    const formatGroupTitle = (key) => {
      if (key === "Sem data") return "Sem data definida";
      if (groupMode === "MONTH") {
        const [y, m] = key.split("-").map(Number);
        return (monthNames[(m || 1) - 1] || key) + " de " + y;
      }
      const parts = key.split("-").map(Number);
      if (parts.length === 3) {
        const dt = new Date(parts[0], parts[1] - 1, parts[2]);
        const wd = weekDays[dt.getDay()] || "";
        return `${fmtDate(key)} • ${wd}`;
      }
      return fmtDate(key);
    };

    grid.innerHTML = Array.from(groups.entries()).map(([key, items]) => `
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <i data-lucide="calendar-days" class="w-4 h-4"></i>
            </span>
            <h3 class="text-sm sm:text-base font-extrabold text-slate-900">${formatGroupTitle(key)}</h3>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
            ${items.length} ${items.length === 1 ? "foto" : "fotos"}
          </span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${items.map(renderPhotoCard).join("")}
        </div>
      </div>
    `).join("");
  },

  async previewGalleryFilesWithMetadata(inputEl, previewContainerId) {
    const box = document.getElementById(previewContainerId);
    if (!box || !inputEl || !inputEl.files) return;
    const files = Array.from(inputEl.files);
    if (files.length === 0) {
      box.innerHTML = "";
      box.classList.add("hidden");
      return;
    }

    box.classList.remove("hidden");
    box.innerHTML = `<div class="text-[11px] font-bold text-slate-700 mb-1.5">${files.length} foto(s) selecionada(s) — lendo datas dos metadados...</div><div class="grid grid-cols-2 sm:grid-cols-3 gap-2" id="${previewContainerId}-grid"></div>`;
    const grid = document.getElementById(`${previewContainerId}-grid`);
    const fmtDate = window.ObraStore.formatDateBR;

    for (let i = 0; i < Math.min(files.length, 9); i++) {
      const file = files[i];
      const meta = window.ObraDB && window.ObraDB.extractPhotoMetadataDate
        ? await window.ObraDB.extractPhotoMetadataDate(file)
        : null;

      const badgeText = meta
        ? `${fmtDate(meta.date)}${meta.time ? " " + meta.time : ""} • ${meta.source}`
        : "Usar data manual";

      const reader = new FileReader();
      reader.onload = (ev) => {
        if (!grid) return;
        const wrap = document.createElement("div");
        wrap.className = "relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-100";
        wrap.innerHTML = `
          <img src="${ev.target.result}" class="w-full h-full object-cover" />
          <span class="absolute bottom-1 inset-x-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-white text-[9px] font-mono-num font-bold truncate text-center">
            ${badgeText}
          </span>
        `;
        grid.appendChild(wrap);
      };
      reader.readAsDataURL(file);
    }
  },

  openPhotoUploadDrawer(id = null) {
    const existing = id ? (window.ObraStore.state.photos || []).find(p => p.id === id) : null;
    const today = window.ObraStore.getTodayISO();
    const item = existing || {
      id: "",
      date: today,
      title: "",
      stage: "Estrutura e Alvenaria",
      area: "Fachada / Geral",
      imageUrl: "",
      storagePath: "",
      bucket: "galeria-obra",
      notes: ""
    };

    const areaOptions = [
      "Fachada / Geral",
      "Sala / Cozinha",
      "Quartos",
      "Banheiros",
      "Galpão / Área Externa",
      "Cobertura / Telhado",
      "Elétrica / Hidráulica",
      "Muro / Calçada"
    ];

    const html = `
      <form onsubmit="window.ObraApp.submitPhotoForm(event)" class="space-y-4">
        <input type="hidden" name="id" value="${item.id}">
        <input type="hidden" name="imageUrl" value="${item.imageUrl}">
        <input type="hidden" name="storagePath" value="${item.storagePath || ""}">
        <input type="hidden" name="bucket" value="${item.bucket || "galeria-obra"}">

        ${!existing ? `
          <div class="p-4 rounded-2xl bg-blue-50/70 border-2 border-dashed border-blue-300 space-y-2">
            <label class="block text-xs font-extrabold uppercase text-blue-900">
              Selecionar Fotos (Câmera ou Galeria — aceita várias de uma vez) *
            </label>
            <input type="file" id="form-gallery-files" accept="image/*" multiple required onchange="window.ObraApp.previewGalleryFilesWithMetadata(this, 'preview-gallery-files')"
              class="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer">
            <div id="preview-gallery-files" class="hidden pt-2"></div>
            <label class="flex items-start gap-2 pt-1.5 cursor-pointer">
              <input type="checkbox" name="useMetadataDate" value="1" checked class="mt-0.5 rounded border-slate-300 text-amber-500 focus:ring-amber-500">
              <span class="text-[11px] text-slate-700 leading-snug">
                <strong>Usar data original dos metadados (EXIF / WhatsApp / arquivo)</strong> de cada foto automaticamente.
              </span>
            </label>
            <p class="text-[11px] text-slate-600">
              As fotos são otimizadas automaticamente para HD (~200 KB) e enviadas ao <strong>Supabase Storage</strong>.
            </p>
          </div>
        ` : `
          <div class="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 max-h-48 flex items-center justify-center">
            <img src="${item.imageUrl}" alt="${item.title}" class="max-h-48 w-auto object-contain" />
          </div>
        `}

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Data do Registro *</label>
            <input type="date" name="date" required value="${item.date}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Ambiente / Área *</label>
            <input type="text" name="area" list="gallery-areas-datalist" required value="${item.area}" placeholder="Ex: Fachada, Sala, Cobertura..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
            <datalist id="gallery-areas-datalist">
              ${areaOptions.map(a => `<option value="${a}"></option>`).join("")}
            </datalist>
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Etapa da Obra *</label>
          <select name="stage" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
            ${this.getStageOptionsHtml(item.stage)}
          </select>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Legenda / Título ${existing ? "*" : "(opcional — aplica a todas as fotos enviadas)"}</label>
          <input type="text" name="title" ${existing ? "required" : ""} value="${item.title}" placeholder="Ex: Levantamento das paredes concluído" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Observações (opcional)</label>
          <textarea name="notes" rows="2" placeholder="Detalhes da execução, equipe presente, materiais usados..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-amber-500">${item.notes || ""}</textarea>
        </div>

        <div id="gallery-upload-progress" class="hidden p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900"></div>

        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" onclick="window.ObraApp.closeDrawer()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="submit" id="btn-submit-photo" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm cursor-pointer">
            <i data-lucide="upload-cloud" class="w-4 h-4"></i> ${existing ? "Salvar Alterações" : "Enviar para Galeria"}
          </button>
        </div>
      </form>
    `;

    this.openDrawer(
      existing ? "Editar Foto da Obra" : "Enviar Fotos para a Galeria",
      "As fotos são salvas no Supabase Storage e sincronizadas automaticamente.",
      html
    );
  },

  async submitPhotoForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = fd.get("id") || "";
    const date = fd.get("date");
    const stage = fd.get("stage");
    const area = (fd.get("area") || "Geral").trim();
    const baseTitle = (fd.get("title") || "").trim();
    const notes = (fd.get("notes") || "").trim();

    if (id) {
      window.ObraStore.savePhoto({
        id,
        date,
        title: baseTitle || "Foto da Obra",
        stage,
        area,
        imageUrl: fd.get("imageUrl") || "",
        storagePath: fd.get("storagePath") || "",
        bucket: fd.get("bucket") || "galeria-obra",
        notes
      });
      this.closeDrawer();
      this.renderAll();
      return;
    }

    const fileInput = document.getElementById("form-gallery-files");
    const files = fileInput && fileInput.files ? Array.from(fileInput.files) : [];
    if (files.length === 0) return;

    const btn = document.getElementById("btn-submit-photo");
    const prog = document.getElementById("gallery-upload-progress");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Enviando...";
    }
    if (prog) prog.classList.remove("hidden");

    const useMetadataDate = fd.get("useMetadataDate") === "1";

    for (let i = 0; i < files.length; i++) {
      if (prog) {
        prog.textContent = `Lendo metadados e enviando foto ${i + 1} de ${files.length} para o Supabase Storage...`;
      }

      let photoDate = date;
      let metaNoteSuffix = "";
      if (useMetadataDate && window.ObraDB && window.ObraDB.extractPhotoMetadataDate) {
        const meta = await window.ObraDB.extractPhotoMetadataDate(files[i]);
        if (meta && meta.date) {
          photoDate = meta.date;
          if (meta.time) {
            metaNoteSuffix = `Capturada às ${meta.time} (${meta.source})`;
          } else if (meta.source) {
            metaNoteSuffix = `Data via ${meta.source}`;
          }
        }
      }

      const uploadRes = window.ObraDB
        ? await window.ObraDB.uploadGalleryPhoto(files[i])
        : { url: "", storagePath: "", bucket: "local" };

      const autoTitle = baseTitle
        ? (files.length > 1 ? `${baseTitle} (${i + 1}/${files.length})` : baseTitle)
        : `${stage} — ${area}`;

      const finalNotes = [notes, metaNoteSuffix].filter(Boolean).join(" • ");

      if (uploadRes && uploadRes.url) {
        window.ObraStore.savePhoto({
          date: photoDate,
          title: autoTitle,
          stage,
          area,
          imageUrl: uploadRes.url,
          storagePath: uploadRes.storagePath || "",
          bucket: uploadRes.bucket || "galeria-obra",
          notes: finalNotes
        });
      }
    }

    this.closeDrawer();
    this.renderAll();
    this.showToast(`${files.length} foto(s) enviada(s) para a Galeria da Obra!`, "success");
  },

  confirmDeletePhoto(id) {
    if (confirm("Deseja remover esta foto da galeria da obra?")) {
      window.ObraStore.deletePhoto(id);
      this.renderAll();
      this.showToast("Foto removida da galeria.", "info");
    }
  },

  openGalleryLightbox(photoId) {
    const list = this.getFilteredPhotos();
    const idx = list.findIndex(p => p.id === photoId);
    if (idx === -1) return;
    this.galleryModalList = list;
    this.galleryModalIndex = idx;
    this.renderGalleryLightboxFrame();
  },

  stepGalleryLightbox(delta) {
    if (!this.galleryModalList.length || this.galleryModalIndex < 0) return;
    this.galleryModalIndex = (this.galleryModalIndex + delta + this.galleryModalList.length) % this.galleryModalList.length;
    this.renderGalleryLightboxFrame();
  },

  renderGalleryLightboxFrame() {
    const p = this.galleryModalList[this.galleryModalIndex];
    if (!p) return;
    const modal = document.getElementById("receipt-lightbox-modal");
    const img = document.getElementById("receipt-lightbox-img");
    const title = document.getElementById("receipt-lightbox-title");
    const sub = document.getElementById("receipt-lightbox-sub");
    const prevBtn = document.getElementById("lightbox-prev-btn");
    const nextBtn = document.getElementById("lightbox-next-btn");

    if (modal && img) {
      const errBox = document.getElementById("receipt-lightbox-error");
      const pdf = document.getElementById("receipt-lightbox-pdf");
      const openLink = document.getElementById("receipt-lightbox-open-link");
      if (errBox) errBox.classList.add("hidden");
      if (pdf) {
        pdf.classList.add("hidden");
        pdf.src = "";
      }
      if (openLink) {
        openLink.href = p.imageUrl;
        openLink.classList.remove("hidden");
      }
      img.classList.remove("hidden");
      this.lightboxContext = { type: "gallery", id: p.id, url: p.imageUrl };
      img.src = p.imageUrl;
      if (title) title.textContent = `${p.title} (${this.galleryModalIndex + 1}/${this.galleryModalList.length})`;
      if (sub) sub.textContent = `${window.ObraStore.formatDateBR(p.date)} • ${p.stage} • ${p.area}${p.notes ? " — " + p.notes : ""}`;
      if (prevBtn && nextBtn) {
        if (this.galleryModalList.length > 1) {
          prevBtn.classList.remove("hidden");
          nextBtn.classList.remove("hidden");
        } else {
          prevBtn.classList.add("hidden");
          nextBtn.classList.add("hidden");
        }
      }
      modal.classList.remove("hidden");
      if (window.lucide) window.lucide.createIcons();
    }
  },

  // =========================================================================
  // MODAL DE VISUALIZAÇÃO DE COMPROVANTES / NOTAS FISCAIS REAIS
  // =========================================================================
  lightboxContext: null,

  openPurchaseReceipt(purchaseId) {
    const p = (window.ObraStore.state.purchases || []).find(x => x.id === purchaseId);
    if (!p || !p.receiptUrl) return;
    this.lightboxContext = { type: "purchase", id: p.id, url: p.receiptUrl };
    this.openReceiptModal(p.receiptUrl, p.item, p.supplier, this.lightboxContext);
  },

  openLaborReceipt(laborId) {
    const l = (window.ObraStore.state.labor || []).find(x => x.id === laborId);
    if (!l || !l.receiptUrl) return;
    const fmt = window.ObraStore.formatCurrency;
    this.lightboxContext = { type: "labor", id: l.id, url: l.receiptUrl };
    this.openReceiptModal(l.receiptUrl, `Comprovante PIX • ${l.workerName}`, `Valor: ${fmt(l.totalPrice)} • ${l.role} (${l.stage})`, this.lightboxContext);
  },

  isPdfUrl(url) {
    if (!url) return false;
    const s = String(url).trim().toLowerCase();
    return s.startsWith("data:application/pdf") || /\.pdf(\?.*)?$/i.test(s);
  },

  lightboxBlobUrl: null,

  async handleLightboxImageError() {
    const img = document.getElementById("receipt-lightbox-img");
    const pdf = document.getElementById("receipt-lightbox-pdf");
    const errBox = document.getElementById("receipt-lightbox-error");
    const errMsg = document.getElementById("receipt-lightbox-error-msg");
    const reupWrap = document.getElementById("receipt-lightbox-reupload-wrap");
    const openLink = document.getElementById("receipt-lightbox-open-link");

    const ctx = this.lightboxContext;

    // Recuperação automática para PDFs antigos que foram enviados como ".jpg" no Supabase Storage:
    // Verifica os primeiros bytes ("%PDF-") e renderiza como PDF real via Blob URL!
    if (ctx && ctx.url && /^https?:/i.test(ctx.url) && !ctx._pdfProbed && pdf) {
      ctx._pdfProbed = true;
      try {
        const resp = await fetch(ctx.url);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          const head = new Uint8Array(buf.slice(0, 5));
          const isPdfBytes = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2D; // "%PDF-"
          if (isPdfBytes) {
            if (this.lightboxBlobUrl) URL.revokeObjectURL(this.lightboxBlobUrl);
            const pdfBlob = new Blob([buf], { type: "application/pdf" });
            this.lightboxBlobUrl = URL.createObjectURL(pdfBlob);
            if (img) img.classList.add("hidden");
            if (errBox) errBox.classList.add("hidden");
            pdf.src = this.lightboxBlobUrl;
            pdf.classList.remove("hidden");
            if (openLink) {
              openLink.href = this.lightboxBlobUrl;
              openLink.classList.remove("hidden");
            }
            return;
          }
        }
      } catch (_) {
        // Segue para exibição da mensagem de erro amigável
      }
    }

    if (img) img.classList.add("hidden");
    if (pdf) pdf.classList.add("hidden");
    if (errBox) errBox.classList.remove("hidden");

    const isLocalPath = ctx && ctx.url && !/^https?:|^data:/i.test(ctx.url);
    if (errMsg) {
      errMsg.textContent = isLocalPath
        ? `O arquivo "${ctx.url}" está salvo apenas como caminho local (ignorado pelo Git/Vercel) e ainda não foi enviado ao Supabase Storage.`
        : "Não foi possível exibir este arquivo. Você pode tentar abrir em nova aba ou reanexar o comprovante.";
    }
    if (reupWrap) {
      const btns = [];
      if (ctx && ctx.url && /^https?:|^data:/i.test(ctx.url)) {
        btns.push(`<a href="${ctx.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white"><i data-lucide="external-link" class="w-4 h-4"></i> Abrir / Baixar Arquivo</a>`);
      }
      if (ctx && ctx.type === "purchase") {
        btns.push(`<button onclick="window.ObraApp.closeReceiptModal(); window.ObraApp.openPurchaseDrawer('${ctx.id}')" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"><i data-lucide="upload-cloud" class="w-4 h-4"></i> Reanexar Nota (Foto ou PDF)</button>`);
      } else if (ctx && ctx.type === "labor") {
        btns.push(`<button onclick="window.ObraApp.closeReceiptModal(); window.ObraApp.openLaborDrawer('${ctx.id}')" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"><i data-lucide="upload-cloud" class="w-4 h-4"></i> Reanexar Comprovante PIX</button>`);
      }
      reupWrap.innerHTML = btns.join("");
    }
    if (window.lucide) window.lucide.createIcons();
  },

  openReceiptModal(imageUrl, itemTitle, supplierName, ctx = null) {
    this.galleryModalList = [];
    this.galleryModalIndex = -1;
    this.lightboxContext = ctx || { type: "generic", url: imageUrl };
    const prevBtn = document.getElementById("lightbox-prev-btn");
    const nextBtn = document.getElementById("lightbox-next-btn");
    const errBox = document.getElementById("receipt-lightbox-error");
    const openLink = document.getElementById("receipt-lightbox-open-link");
    if (prevBtn) prevBtn.classList.add("hidden");
    if (nextBtn) nextBtn.classList.add("hidden");
    if (errBox) errBox.classList.add("hidden");

    const modal = document.getElementById("receipt-lightbox-modal");
    const img = document.getElementById("receipt-lightbox-img");
    const pdf = document.getElementById("receipt-lightbox-pdf");
    const title = document.getElementById("receipt-lightbox-title");
    const sub = document.getElementById("receipt-lightbox-sub");

    if (openLink) {
      if (imageUrl) {
        openLink.href = imageUrl;
        openLink.classList.remove("hidden");
      } else {
        openLink.classList.add("hidden");
      }
    }

    if (modal && img) {
      const isPdf = this.isPdfUrl(imageUrl);
      if (isPdf && pdf) {
        img.classList.add("hidden");
        img.removeAttribute("src");
        pdf.classList.remove("hidden");
        pdf.src = imageUrl;
      } else {
        if (pdf) {
          pdf.classList.add("hidden");
          pdf.src = "";
        }
        img.classList.remove("hidden");
        img.src = imageUrl;
      }
      if (title) title.textContent = itemTitle || (isPdf ? "Nota Fiscal (PDF)" : "Comprovante / Orçamento");
      if (sub) sub.textContent = supplierName || "";
      modal.classList.remove("hidden");
      if (window.lucide) window.lucide.createIcons();
    }
  },

  closeReceiptModal() {
    this.galleryModalList = [];
    this.galleryModalIndex = -1;
    if (this.lightboxBlobUrl) {
      URL.revokeObjectURL(this.lightboxBlobUrl);
      this.lightboxBlobUrl = null;
    }
    const modal = document.getElementById("receipt-lightbox-modal");
    const pdf = document.getElementById("receipt-lightbox-pdf");
    if (pdf) {
      pdf.src = "";
      pdf.classList.add("hidden");
    }
    if (modal) modal.classList.add("hidden");
  },

  // =========================================================================
  // EXPORTAÇÃO CSV E RESTAURAÇÃO DE DADOS ORIGINAIS
  // =========================================================================
  resetDemoData() {
    if (confirm("Deseja restaurar todos os dados originais da obra (incluindo os lançamentos das notas e planilhas de Presidente Prudente)?")) {
      window.ObraStore.resetToDefault(true);
      this.renderAll();
    }
  },

  exportToCSV() {
    const state = window.ObraStore.state;
    const rows = [
      ["Tipo", "Data", "Descrição / Item", "Fornecedor / Profissional", "Etapa", "Categoria", "Valor Total (R$)", "Status", "Forma Pagamento / PIX", "Possui Comprovante"]
    ];

    (state.purchases || []).forEach(p => {
      rows.push(["Compra", p.date, p.item, p.supplier, p.stage, p.category, p.totalPrice, p.status, p.paymentMethod || "PIX", p.receiptUrl ? "SIM" : "NÃO"]);
    });
    (state.equipments || []).forEach(e => {
      rows.push(["Equipamento", e.startDate, e.name, e.supplier, e.stage, "Equipamentos", e.totalPrice, e.paymentStatus, "Fatura / Locação", "NÃO"]);
    });
    (state.labor || []).forEach(l => {
      const pixInfo = l.pixKey ? `${l.paymentMethod || "PIX"} (${l.pixKey})` : (l.paymentMethod || "PIX");
      rows.push(["Mão de Obra (" + l.contractType + ")", l.date, l.role, l.workerName, l.stage, "Mão de Obra", l.totalPrice, l.status, pixInfo, l.receiptUrl ? "SIM (Comprovante PIX)" : "NÃO"]);
    });

    const csvContent = "\uFEFF" + rows.map(r => r.map(field => `"${String(field ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "relatorio-financeiro-obra.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  // =========================================================================
  // ÁREA DE LOGIN SEPARADA + ÁREA EXCLUSIVA DO ADMINISTRADOR MASTER
  // =========================================================================
  openDatabaseDrawer() {
    if (window.ObraDB && window.ObraDB.isMasterAdmin()) {
      this.switchTab("admin");
    } else {
      this.openLoginDrawer();
    }
  },

  openLoginDrawer() {
    const status = (window.ObraDB && window.ObraDB.status) || "LOCAL";
    const user = (window.ObraDB && window.ObraDB.user) || null;
    const lastErr = (window.ObraDB && window.ObraDB.lastError) || "";
    const isConnected = status === "CONNECTED";
    const isMaster = window.ObraDB && window.ObraDB.isMasterAdmin();
    const isConfigured = window.ObraDB && window.ObraDB.isConfigured();
    const prefillEmail = (window.ObraDB && window.ObraDB.associatedEmailPrefill) || "";

    let statusBanner = "";
    if (isConnected && user) {
      statusBanner = `
        <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="w-3 h-3 rounded-full bg-emerald-600 animate-pulse shrink-0"></span>
            <div>
              <p class="text-xs font-bold text-emerald-950">Sessão Ativa (${user.email})</p>
              <p class="text-[11px] text-emerald-700">${isMaster ? "Perfil: Administrador Master" : "Perfil: Acesso Associado / Dependente"}</p>
            </div>
          </div>
          <span class="text-[10px] px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-300">Online</span>
        </div>`;
    } else if (user && isMaster) {
      statusBanner = `
        <div class="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-3">
          <div>
            <p class="text-xs font-bold text-amber-950">Administrador Master (${user.email})</p>
            <p class="text-[11px] text-amber-800">Acesse a Área de Configurações para conectar o banco de dados.</p>
          </div>
          <span class="text-[10px] px-2.5 py-1 rounded-full bg-amber-200 text-amber-950 font-bold">Master</span>
        </div>`;
    } else if (status === "ERROR") {
      statusBanner = `
        <div class="p-3.5 rounded-xl bg-red-50 border border-red-200">
          <p class="text-xs font-bold text-red-900">Falha na comunicação</p>
          <p class="text-[11px] text-red-700 mt-0.5">${lastErr}</p>
        </div>`;
    } else if (isConfigured) {
      statusBanner = `
        <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
          <p class="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
            <i data-lucide="link" class="w-3.5 h-3.5 text-emerald-600"></i>
            Vínculo com o Banco de Dados Estabelecido
          </p>
          <p class="text-[11px] text-emerald-700 mt-0.5">Digite seu e-mail e senha para entrar.</p>
        </div>`;
    } else {
      statusBanner = `
        <div class="p-3.5 rounded-xl bg-slate-100 border border-slate-300">
          <p class="text-xs font-bold text-slate-900">Identificação de Usuário</p>
          <p class="text-[11px] text-slate-600 mt-0.5">Informe seu e-mail e senha para acessar o sistema.</p>
        </div>`;
    }

    const html = `
      <div class="space-y-5">
        ${statusBanner}

        <div class="bg-slate-900 text-white p-5 rounded-2xl space-y-4 shadow-sm">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <i data-lucide="user-check" class="w-4 h-4"></i>
              ${user ? "Conta Conectada" : "Login de Acesso"}
            </h4>
            <span class="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-semibold border border-slate-700">Protegido</span>
          </div>

          ${user ? `
            <div class="space-y-3">
              <div class="bg-slate-800/90 p-3.5 rounded-xl border border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p class="text-sm font-bold text-white">${user.email}</p>
                  <p class="text-[11px] text-slate-400 mt-0.5">${isMaster ? "Acesso Total + Painel de Configurações do Banco" : "Acesso Associado / Dependente (Módulos da Obra)"}</p>
                </div>
              </div>

              ${isMaster ? `
                <button type="button" onclick="window.ObraApp.closeDrawer(); window.ObraApp.switchTab('admin');" class="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-2 shadow-sm transition-colors">
                  <i data-lucide="shield-check" class="w-4 h-4"></i>
                  Abrir Área de Configurações (Admin Master)
                </button>
              ` : ""}

              <div class="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onclick="window.ObraApp.manualPullCloud()" class="py-2 px-3 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700">
                  Atualizar Dados
                </button>
                <button type="button" onclick="window.ObraApp.handleSignOut()" class="py-2 px-3 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white">
                  Sair da Conta
                </button>
              </div>
            </div>
          ` : `
            <form onsubmit="window.ObraApp.handleAuthSubmit(event, 'login')" class="space-y-3.5">
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-300 mb-1">E-mail *</label>
                <input type="email" id="auth-input-email" required value="${prefillEmail}" placeholder="seu-email@gmail.com" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs outline-none focus:ring-2 focus:ring-amber-500">
              </div>
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-300 mb-1">Senha *</label>
                <input type="password" id="auth-input-password" required minlength="6" placeholder="Digite sua senha" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs outline-none focus:ring-2 focus:ring-amber-500">
              </div>

              <div id="auth-feedback" class="hidden text-xs p-2.5 rounded-lg"></div>

              <div class="pt-1">
                <button type="submit" id="btn-auth-login" class="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm transition-colors">
                  Entrar
                </button>
              </div>
            </form>
          `}
        </div>
      </div>
    `;

    this.openDrawer(
      "Acesso ao Sistema (Login)",
      "Entre com seu e-mail e senha autorizados.",
      html
    );
  },

  renderAdminModule() {
    const container = document.getElementById("admin-module-content");
    if (!container) return;

    const isMaster = window.ObraDB && window.ObraDB.isMasterAdmin();
    if (!isMaster) {
      container.innerHTML = `
        <div class="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-lg mx-auto my-8">
          <div class="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-3">
            <i data-lucide="shield-off" class="w-6 h-6"></i>
          </div>
          <h3 class="text-base font-extrabold text-slate-900">Acesso Restrito ao Administrador Master</h3>
          <p class="text-xs text-slate-600 mt-1">Esta área de configuração do banco de dados é exclusiva para o usuário master (irineufrancisco@gmail.com).</p>
        </div>
      `;
      return;
    }

    const cfg = (window.ObraDB && window.ObraDB.config) || { url: "", anonKey: "" };
    const user = (window.ObraDB && window.ObraDB.user) || null;
    const isConfigured = window.ObraDB && window.ObraDB.isConfigured();

    const info = (window.ObraStore && window.ObraStore.state && window.ObraStore.state.projectInfo) || {};
    const associatedUsers = Array.isArray(info.associatedUsers) && info.associatedUsers.length > 0
      ? info.associatedUsers
      : [
        { name: "Mayara Quatrochi", email: "mayaraquatrochi@gmail.com", role: "Dependente / Associada", createdAt: "2026-11-12" }
      ];

    const associatedRowsHtml = associatedUsers.map((dep, idx) => {
      const pkg = isConfigured ? window.ObraDB.generateAssociatedAccessPackage(dep.email, dep.name) : null;
      return `
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div>
              <p class="text-xs font-extrabold text-slate-900">${dep.name || dep.email}</p>
              <p class="text-[11px] text-slate-600">${dep.email}</p>
            </div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              ${dep.role || "Dependente / Associado"}
            </span>
          </div>
          ${pkg ? `
            <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/80">
              <button type="button" id="btn-copy-link-${idx}" onclick="window.ObraApp.copyDependentAccessLink('${dep.email}', '${dep.name || ""}', 'btn-copy-link-${idx}')" class="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[11px] font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors">
                <i data-lucide="link" class="w-3.5 h-3.5"></i> Copiar Link com Vínculo do Banco
              </button>
              <button type="button" onclick="window.ObraApp.sendDependentWhatsApp('${dep.email}', '${dep.name || ""}')" class="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors">
                <i data-lucide="share-2" class="w-3.5 h-3.5"></i> Enviar WhatsApp
              </button>
            </div>
          ` : `
            <p class="text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
              Salve a Project URL e API Key ao lado para gerar o link de acesso já vinculado ao banco.
            </p>
          `}
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <!-- Cabeçalho da Área do Administrador Master -->
      <div class="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div class="flex items-start gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
            <i data-lucide="shield-check" class="w-6 h-6"></i>
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">Acesso Exclusivo Master</span>
              <span class="text-xs text-emerald-400 font-semibold">${user ? user.email : ""}</span>
            </div>
            <h2 class="text-lg sm:text-xl font-extrabold mt-1">Configurações do Sistema, Banco & Acessos Associados</h2>
            <p class="text-xs text-slate-400 mt-0.5">Gerencie as credenciais do Supabase e conceda acesso a dependentes/associados com vínculo ao banco já estabelecido.</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="window.ObraApp.manualPullCloud()" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-colors">
            <i data-lucide="cloud-download" class="w-4 h-4 text-blue-400"></i> Baixar da Nuvem
          </button>
          <button type="button" onclick="window.ObraApp.manualPushCloud()" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors">
            <i data-lucide="cloud-upload" class="w-4 h-4"></i> Enviar p/ Nuvem
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Coluna 1: Configuração do Banco Supabase + Concessão de Acesso Dependente (7 cols) -->
        <div class="lg:col-span-7 space-y-6">
          <!-- Card 1: Credenciais do Banco -->
          <div class="bg-white rounded-2xl border border-slate-200/90 p-6 card-shadow space-y-4">
            <div class="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 class="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <i data-lucide="database" class="w-4 h-4 text-blue-600"></i>
                  Credenciais de Conexão do Banco (Supabase)
                </h3>
                <p class="text-xs text-slate-500 mt-0.5">Exclusivo para o Administrador Master.</p>
              </div>
              <a href="https://supabase.com/dashboard" target="_blank" rel="noopener" class="text-xs font-bold text-blue-600 hover:underline">
                Abrir Painel Supabase ↗
              </a>
            </div>

            <form onsubmit="window.ObraApp.saveAndTestDatabase(event)" class="space-y-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Project URL *</label>
                <input type="url" id="db-input-url" required value="${cfg.url || ""}" placeholder="https://gygnuustcewjqijhbxix.supabase.co" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono-num outline-none focus:bg-white focus:ring-2 focus:ring-blue-500">
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">API Key (anon / public) *</label>
                <input type="password" id="db-input-key" required value="${cfg.anonKey || ""}" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono-num outline-none focus:bg-white focus:ring-2 focus:ring-blue-500">
                <p class="text-[11px] text-slate-500 mt-1">Protegida por Row Level Security (RLS) no PostgreSQL.</p>
              </div>

              <div id="db-connect-feedback" class="hidden text-xs p-3 rounded-xl"></div>

              <div class="flex flex-wrap items-center gap-2.5 pt-2">
                <button type="submit" id="btn-db-connect" class="py-2.5 px-5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-colors">
                  ${isConfigured ? "Salvar e Atualizar Conexão" : "Conectar Banco de Dados"}
                </button>
                ${cfg.url ? `
                  <button type="button" onclick="window.ObraApp.disconnectDatabase()" class="py-2.5 px-4 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-red-50 hover:text-red-700">
                    Desconectar Banco deste Aparelho
                  </button>
                ` : ""}
              </div>
            </form>
          </div>

          <!-- Card 2: Conceder Novo Acesso Associado / Dependente -->
          <div class="bg-white rounded-2xl border border-slate-200/90 p-6 card-shadow space-y-4">
            <div class="border-b border-slate-100 pb-3">
              <h3 class="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <i data-lucide="user-plus" class="w-4 h-4 text-amber-600"></i>
                Conceder Acesso Associado / Dependente (Com Vínculo ao Banco)
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">
                Habilite um usuário dependente e gere um <strong>Link de Acesso Vinculado</strong>. Quando o dependente abrir o link no celular ou computador dele, o vínculo com o banco já estará estabelecido automaticamente e ele precisará apenas digitar login e senha.
              </p>
            </div>

            <form onsubmit="window.ObraApp.handleCreateDependent(event)" class="space-y-3.5">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Nome do Dependente / Associado *</label>
                  <input type="text" id="dep-input-name" required placeholder="Ex: Mayara Quatrochi" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-amber-500">
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">E-mail de Login do Dependente *</label>
                  <input type="email" id="dep-input-email" required placeholder="email@gmail.com" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-amber-500">
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Senha Inicial (mínimo 6 caracteres) *</label>
                <input type="text" id="dep-input-password" required minlength="6" placeholder="Defina a senha de acesso do dependente" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono-num outline-none focus:ring-2 focus:ring-amber-500">
              </div>

              <div id="dep-feedback" class="hidden text-xs p-3 rounded-xl"></div>

              <button type="submit" id="btn-create-dep" class="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm transition-colors flex items-center justify-center gap-2">
                <i data-lucide="key-round" class="w-4 h-4"></i>
                Habilitar Dependente e Gerar Link com Vínculo ao Banco
              </button>
            </form>
          </div>
        </div>

        <!-- Coluna 2: Lista de Dependentes Vinculados, SQL e Backups (5 cols) -->
        <div class="lg:col-span-5 space-y-6">
          <!-- Usuários Associados / Dependentes com Link de Vínculo -->
          <div class="bg-white rounded-2xl border border-slate-200/90 p-5 card-shadow space-y-3.5">
            <h3 class="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <i data-lucide="users" class="w-4 h-4 text-emerald-600"></i>
              Acessos Associados / Dependentes Ativos
            </h3>
            <p class="text-[11px] text-slate-500">
              Envie o <strong>Link com Vínculo do Banco</strong> para o dependente. Ao clicar, o aparelho dele é vinculado automaticamente ao seu banco Supabase e abre direto a tela de Login (E-mail e Senha).
            </p>

            <div class="space-y-2.5">
              <!-- Admin Master -->
              <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                <div>
                  <p class="text-xs font-bold text-slate-900">irineufrancisco@gmail.com</p>
                  <p class="text-[11px] text-amber-800">Administrador Master (Controle Total + Configurações)</p>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-950">Master</span>
              </div>

              <!-- Dependentes -->
              ${associatedRowsHtml}
            </div>
          </div>

          <!-- Script SQL e Backups -->
          <div class="bg-white rounded-2xl border border-slate-200/90 p-5 card-shadow space-y-4">
            <div class="p-3.5 rounded-xl bg-slate-900 text-slate-100 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-amber-400">Políticas SQL & RLS (Supabase)</span>
                <button type="button" onclick="window.ObraApp.copySqlSchema()" id="btn-copy-sql" class="px-3 py-1 rounded-lg text-[11px] font-bold bg-amber-500 text-slate-950 hover:bg-amber-400">
                  Copiar SQL Blindado
                </button>
              </div>
              <p class="text-[11px] text-slate-300">Inclui automaticamente o Admin Master e todos os Dependentes cadastrados acima.</p>
            </div>

            <div>
              <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">Backup Local (.JSON) & Restauração</h4>
              <div class="grid grid-cols-2 gap-2.5">
                <button type="button" onclick="window.ObraApp.exportJSONBackup()" class="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800">
                  <i data-lucide="download" class="w-4 h-4"></i> Exportar .JSON
                </button>
                <label class="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer">
                  <i data-lucide="upload" class="w-4 h-4"></i> Importar .JSON
                  <input type="file" accept=".json,application/json" onchange="window.ObraApp.importJSONBackup(event)" class="hidden">
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  async handleCreateDependent(e) {
    e.preventDefault();
    const name = (document.getElementById("dep-input-name")?.value || "").trim();
    const email = (document.getElementById("dep-input-email")?.value || "").trim().toLowerCase();
    const password = document.getElementById("dep-input-password")?.value || "";
    const fb = document.getElementById("dep-feedback");
    const btn = document.getElementById("btn-create-dep");

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Habilitando dependente e gerando vínculo...";
    }

    const res = await window.ObraDB.registerDependentUser(name, email, password);

    if (btn) {
      btn.disabled = false;
      btn.textContent = "Habilitar Dependente e Gerar Link com Vínculo ao Banco";
    }

    if (fb) {
      fb.classList.remove("hidden");
      if (res.ok && res.pkg) {
        fb.className = "text-xs p-3.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 space-y-2";
        fb.innerHTML = `
          <p class="font-bold">✓ Acesso Associado habilitado para ${email}!</p>
          <p class="text-[11px]">Envie o link abaixo para o dependente (ao abrir o link, o banco já estará vinculado automaticamente):</p>
          <input type="text" readonly value="${res.pkg.inviteUrl}" onclick="this.select()" class="w-full px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-[11px] font-mono-num">
        `;
        try {
          await navigator.clipboard.writeText(res.pkg.inviteUrl);
        } catch (_) { }
      } else {
        fb.className = "text-xs p-3 rounded-xl bg-red-50 text-red-800 border border-red-200 font-semibold";
        fb.textContent = "✕ " + (res.error || "Não foi possível habilitar o dependente.");
      }
    }

    this.renderAdminModule();
  },

  async copyDependentAccessLink(email, name, btnId) {
    const pkg = window.ObraDB.generateAssociatedAccessPackage(email, name);
    if (!pkg) {
      alert("Salve e conecte as credenciais do banco primeiro.");
      return;
    }
    try {
      await navigator.clipboard.writeText(pkg.inviteUrl);
      const btn = document.getElementById(btnId);
      if (btn) {
        const oldHtml = btn.innerHTML;
        btn.innerHTML = "✓ Link com Vínculo Copiado!";
        setTimeout(() => { btn.innerHTML = oldHtml; if (window.lucide) window.lucide.createIcons(); }, 2500);
      }
    } catch (_) {
      prompt("Copie o Link de Acesso Associado abaixo:", pkg.inviteUrl);
    }
  },

  sendDependentWhatsApp(email, name) {
    const pkg = window.ObraDB.generateAssociatedAccessPackage(email, name);
    if (!pkg) {
      alert("Salve e conecte as credenciais do banco primeiro.");
      return;
    }
    const text = `Olá${name ? " " + name : ""}! Seu acesso associado ao sistema ObraControl Pro já está vinculado ao banco de dados.\n\n1. Acesse por este link exclusivo:\n${pkg.inviteUrl}\n\n2. Entre com seu e-mail (${email}) e sua senha.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  },

  async saveAndTestDatabase(e) {
    e.preventDefault();
    const url = document.getElementById("db-input-url")?.value || "";
    const key = document.getElementById("db-input-key")?.value || "";
    const btn = document.getElementById("btn-db-connect");
    const fb = document.getElementById("db-connect-feedback");

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Verificando conexão...";
    }

    window.ObraDB.saveConfig(url, key, true);
    let res = await window.ObraDB.initClientAndCheckAuth();

    // Se o Master Admin já tinha informado e-mail e senha no Login antes de configurar o banco, autentica automaticamente
    if ((res.ok || res.authRequired) && window.ObraDB.pendingMasterEmail && window.ObraDB.pendingMasterPass) {
      res = await window.ObraDB.signIn(window.ObraDB.pendingMasterEmail, window.ObraDB.pendingMasterPass);
    }

    if (btn) {
      btn.disabled = false;
      btn.textContent = "Salvar e Atualizar Conexão";
    }

    if (fb) {
      fb.classList.remove("hidden");
      if (res.ok || res.authRequired) {
        fb.className = "text-xs p-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold";
        fb.textContent = "✓ Configurações do banco salvas e conectadas com sucesso!";
      } else {
        fb.className = "text-xs p-3 rounded-xl bg-red-50 text-red-800 border border-red-200 font-semibold";
        fb.textContent = "✕ Falha ao conectar: " + (res.error || "Verifique a URL e a API Key.");
      }
    }

    this.renderAll();
  },

  async handleAuthSubmit(e, mode = "login") {
    if (e) e.preventDefault();
    const email = (document.getElementById("auth-input-email")?.value || "").trim();
    const password = document.getElementById("auth-input-password")?.value || "";
    const fb = document.getElementById("auth-feedback");
    const btnLogin = document.getElementById("btn-auth-login");

    if (!email || !password) {
      if (fb) {
        fb.classList.remove("hidden");
        fb.className = "text-xs p-2.5 rounded-lg bg-red-900/60 text-red-200 border border-red-700";
        fb.textContent = "Preencha seu e-mail e senha.";
      }
      return;
    }

    if (btnLogin) {
      btnLogin.disabled = true;
      btnLogin.textContent = "Autenticando...";
    }

    const res = mode === "signup"
      ? await window.ObraDB.signUp(email, password)
      : await window.ObraDB.signIn(email, password);

    if (btnLogin) {
      btnLogin.disabled = false;
      btnLogin.textContent = "Entrar";
    }

    if (res.ok && !res.needsConfirmation) {
      this.closeDrawer();
      if (res.masterSetupMode) {
        this.switchTab("admin");
      } else {
        this.renderAll();
      }
    } else if (fb) {
      fb.classList.remove("hidden");
      fb.className = "text-xs p-2.5 rounded-lg bg-red-900/60 text-red-200 border border-red-700";
      fb.textContent = "✕ " + (res.error || "E-mail ou senha inválidos.");
    }
  },

  async handleSignOut() {
    await window.ObraDB.signOut();
    if (this.currentTab === "admin") {
      this.switchTab("dashboard");
    } else {
      this.renderAll();
    }
    this.openLoginDrawer();
  },

  async manualPullCloud() {
    if (!window.ObraDB.isAuthenticated()) {
      alert("Faça login com seu e-mail e senha primeiro.");
      return;
    }
    const res = await window.ObraDB.pullFromCloud();
    if (res.ok) {
      this.renderAll();
      alert("Dados atualizados a partir do banco na nuvem!");
    } else {
      alert("Erro ao baixar dados: " + res.error);
    }
  },

  async manualPushCloud() {
    if (!window.ObraDB.isAuthenticated()) {
      alert("Faça login com seu e-mail e senha primeiro.");
      return;
    }
    const res = await window.ObraDB.pushAllToCloud();
    if (res.ok) {
      alert("Todos os dados locais foram enviados para o Supabase com sucesso!");
    } else {
      alert("Erro ao enviar dados: " + res.error);
    }
  },

  async disconnectDatabase() {
    if (!window.ObraDB.isMasterAdmin()) return;
    await window.ObraDB.disconnect();
    this.switchTab("dashboard");
    this.openLoginDrawer();
  },

  async copySqlSchema() {
    const info = (window.ObraStore && window.ObraStore.state && window.ObraStore.state.projectInfo) || {};
    const associated = Array.isArray(info.associatedUsers) && info.associatedUsers.length > 0
      ? info.associatedUsers.map(u => String(u.email || "").trim().toLowerCase()).filter(Boolean)
      : ["mayaraquatrochi@gmail.com"];
    const allEmails = Array.from(new Set(["irineufrancisco@gmail.com", "mayaraquatrochi@gmail.com", ...associated]));
    const emailListSql = allEmails.map(e => `'${e.replace(/'/g, "")}'`).join(", ");

    const sql = `DROP TRIGGER IF EXISTS trg_auto_confirm_users ON auth.users; DROP FUNCTION IF EXISTS public.auto_confirm_new_users();
UPDATE auth.users SET email_confirmed_at = COALESCE(email_confirmed_at, NOW()), updated_at = NOW() WHERE lower(email) IN (${emailListSql});
CREATE TABLE IF NOT EXISTS public.obra_budgets (id TEXT PRIMARY KEY, stage TEXT NOT NULL, category TEXT NOT NULL, planned_amount NUMERIC(12,2) NOT NULL DEFAULT 0, description TEXT, color TEXT DEFAULT '#2563eb', updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.obra_purchases (id TEXT PRIMARY KEY, date TEXT NOT NULL, item TEXT NOT NULL, quantity NUMERIC(12,3) NOT NULL DEFAULT 1, unit TEXT DEFAULT 'un', unit_price NUMERIC(12,4) NOT NULL DEFAULT 0, discount NUMERIC(12,2) DEFAULT 0, total_price NUMERIC(12,2) NOT NULL DEFAULT 0, supplier TEXT NOT NULL, stage TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Materiais', payment_method TEXT DEFAULT 'PIX', status TEXT NOT NULL DEFAULT 'Pago', invoice_number TEXT, receipt_url TEXT, notes TEXT, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.obra_equipments (id TEXT PRIMARY KEY, name TEXT NOT NULL, supplier TEXT NOT NULL, stage TEXT NOT NULL, start_date TEXT NOT NULL, expected_return_date TEXT NOT NULL, actual_return_date TEXT, billing_type TEXT DEFAULT 'Diária', unit_rate NUMERIC(12,2) NOT NULL DEFAULT 0, quantity NUMERIC(10,2) NOT NULL DEFAULT 1, total_price NUMERIC(12,2) NOT NULL DEFAULT 0, payment_status TEXT NOT NULL DEFAULT 'Pendente', rental_status TEXT NOT NULL DEFAULT 'Em Uso', notes TEXT, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.obra_labor (id TEXT PRIMARY KEY, date TEXT NOT NULL, worker_name TEXT NOT NULL, role TEXT NOT NULL, contract_type TEXT NOT NULL DEFAULT 'Diária', quantity NUMERIC(10,2) NOT NULL DEFAULT 1, unit_rate NUMERIC(12,2) NOT NULL DEFAULT 0, total_price NUMERIC(12,2) NOT NULL DEFAULT 0, stage TEXT NOT NULL, status TEXT DEFAULT 'Pago', payment_method TEXT DEFAULT 'PIX', pix_key TEXT, receipt_url TEXT, notes TEXT, updated_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE public.obra_labor ADD COLUMN IF NOT EXISTS receipt_url TEXT; ALTER TABLE public.obra_labor ADD COLUMN IF NOT EXISTS pix_key TEXT;
CREATE TABLE IF NOT EXISTS public.obra_quotations (id TEXT PRIMARY KEY, qty TEXT NOT NULL, material TEXT NOT NULL, prices JSONB NOT NULL DEFAULT '{}'::jsonb, winner TEXT, status TEXT, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.obra_photos (id TEXT PRIMARY KEY, date TEXT NOT NULL, title TEXT NOT NULL, stage TEXT NOT NULL, area TEXT DEFAULT 'Geral', image_url TEXT NOT NULL, storage_path TEXT DEFAULT '', bucket TEXT DEFAULT 'galeria-obra', notes TEXT DEFAULT '', updated_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE public.obra_budgets ENABLE ROW LEVEL SECURITY; ALTER TABLE public.obra_purchases ENABLE ROW LEVEL SECURITY; ALTER TABLE public.obra_equipments ENABLE ROW LEVEL SECURITY; ALTER TABLE public.obra_labor ENABLE ROW LEVEL SECURITY; ALTER TABLE public.obra_quotations ENABLE ROW LEVEL SECURITY; ALTER TABLE public.obra_photos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "p1" ON public.obra_budgets; DROP POLICY IF EXISTS "Auth obra_budgets" ON public.obra_budgets; CREATE POLICY "Auth obra_budgets" ON public.obra_budgets FOR ALL TO authenticated USING (lower(auth.jwt() ->> 'email') IN (${emailListSql})) WITH CHECK (lower(auth.jwt() ->> 'email') IN (${emailListSql}));
DROP POLICY IF EXISTS "p2" ON public.obra_purchases; DROP POLICY IF EXISTS "Auth obra_purchases" ON public.obra_purchases; CREATE POLICY "Auth obra_purchases" ON public.obra_purchases FOR ALL TO authenticated USING (lower(auth.jwt() ->> 'email') IN (${emailListSql})) WITH CHECK (lower(auth.jwt() ->> 'email') IN (${emailListSql}));
DROP POLICY IF EXISTS "p3" ON public.obra_equipments; DROP POLICY IF EXISTS "Auth obra_equipments" ON public.obra_equipments; CREATE POLICY "Auth obra_equipments" ON public.obra_equipments FOR ALL TO authenticated USING (lower(auth.jwt() ->> 'email') IN (${emailListSql})) WITH CHECK (lower(auth.jwt() ->> 'email') IN (${emailListSql}));
DROP POLICY IF EXISTS "p4" ON public.obra_labor; DROP POLICY IF EXISTS "Auth obra_labor" ON public.obra_labor; CREATE POLICY "Auth obra_labor" ON public.obra_labor FOR ALL TO authenticated USING (lower(auth.jwt() ->> 'email') IN (${emailListSql})) WITH CHECK (lower(auth.jwt() ->> 'email') IN (${emailListSql}));
DROP POLICY IF EXISTS "p5" ON public.obra_quotations; DROP POLICY IF EXISTS "Auth obra_quotations" ON public.obra_quotations; CREATE POLICY "Auth obra_quotations" ON public.obra_quotations FOR ALL TO authenticated USING (lower(auth.jwt() ->> 'email') IN (${emailListSql})) WITH CHECK (lower(auth.jwt() ->> 'email') IN (${emailListSql}));
DROP POLICY IF EXISTS "Auth obra_photos" ON public.obra_photos; CREATE POLICY "Auth obra_photos" ON public.obra_photos FOR ALL TO authenticated USING (lower(auth.jwt() ->> 'email') IN (${emailListSql})) WITH CHECK (lower(auth.jwt() ->> 'email') IN (${emailListSql}));
INSERT INTO storage.buckets (id, name, public) VALUES ('galeria-obra', 'galeria-obra', true) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "Acesso publico galeria select" ON storage.objects; CREATE POLICY "Acesso publico galeria select" ON storage.objects FOR SELECT USING (bucket_id = 'galeria-obra');
DROP POLICY IF EXISTS "Upload autenticado galeria insert" ON storage.objects; CREATE POLICY "Upload autenticado galeria insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'galeria-obra' AND lower(auth.jwt() ->> 'email') IN (${emailListSql}));
DROP POLICY IF EXISTS "Delete autenticado galeria delete" ON storage.objects; CREATE POLICY "Delete autenticado galeria delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id IN ('galeria-obra', 'comprovantes') AND lower(auth.jwt() ->> 'email') IN (${emailListSql}));`;

    try {
      await navigator.clipboard.writeText(sql);
      const btn = document.getElementById("btn-copy-sql");
      if (btn) {
        btn.textContent = "✓ Copiado!";
        setTimeout(() => { btn.textContent = "Copiar SQL Blindado"; }, 2500);
      }
    } catch (e) {
      alert("Abra o arquivo supabase_schema.sql na pasta do projeto para copiar o script.");
    }
  },

  exportJSONBackup() {
    const dataStr = JSON.stringify(window.ObraStore.state, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup-obra-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  importJSONBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed.budgets || !parsed.purchases) {
          alert("Arquivo JSON inválido.");
          return;
        }
        window.ObraStore.state = parsed;
        window.ObraStore.saveLocalOnly();
        if (window.ObraDB && window.ObraDB.isConfigured()) {
          await window.ObraDB.pushAllToCloud();
        }
        this.renderAll();
        this.closeDrawer();
        alert("Backup JSON importado com sucesso!");
      } catch (err) {
        alert("Erro ao ler o arquivo JSON: " + err.message);
      }
    };
    reader.readAsText(file);
  }
};

document.addEventListener("DOMContentLoaded", () => {
  window.ObraApp.init();
});

