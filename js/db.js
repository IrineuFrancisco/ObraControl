/**
 * Camada de Integração com Banco de Dados em Nuvem (Supabase PostgreSQL + Auth + Storage + Realtime)
 * Segurança de Produção: Exige Autenticação (E-mail e Senha) via Supabase Auth + Row Level Security (RLS),
 * garantindo segurança total mesmo quando hospedado publicamente no GitHub Pages.
 */

const DB_CONFIG_KEY = "obracontrol_supabase_config_v1";

// A Project URL e a Anon Key são chaves públicas de cliente.
// A segurança real é garantida pelo Login (Supabase Auth) + Políticas RLS (TO authenticated).
window.OBRA_DEFAULT_SUPABASE_CONFIG = {
  url: "",      // Ex: "https://xyzcompany.supabase.co"
  anonKey: "",  // Ex: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  autoSync: true
};

window.ObraDB = {
  client: null,
  config: null,
  user: null,
  status: "LOCAL", // 'LOCAL' | 'AUTH_REQUIRED' | 'CONNECTING' | 'CONNECTED' | 'SYNCING' | 'ERROR'
  lastSyncAt: null,
  lastError: null,
  realtimeChannel: null,
  associatedEmailPrefill: "",

  async init() {
    this.loadConfig();
    const cameFromInvite = this.consumeInviteLinkFromUrl();
    this.updateStatusUI();

    if (this.isConfigured()) {
      await this.initClientAndCheckAuth();
      if (cameFromInvite && !this.isAuthenticated() && window.ObraApp) {
        setTimeout(() => window.ObraApp.openLoginDrawer(), 250);
      }
    } else {
      await this.mergeLocalBackupUpdates();
      window.ObraStore.saveLocalOnly();
      if (window.ObraApp) window.ObraApp.renderAll();
    }
  },

  // Detecta se o usuário abriu um Link de Acesso Associado (?acesso=...) enviado pelo Admin Master
  consumeInviteLinkFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get("acesso");
      if (!token) return false;

      const applied = this.applyInviteToken(token);
      if (applied.ok) {
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
        return true;
      }
    } catch (e) {
      console.warn("Erro ao ler link de acesso associado:", e);
    }
    return false;
  },

  // Decodifica um link ou código de vínculo gerado pelo Admin Master e estabelece a conexão com o banco
  applyInviteToken(rawInput) {
    try {
      let token = String(rawInput || "").trim();
      if (!token) return { ok: false, error: "Código vazio." };

      if (token.includes("acesso=")) {
        const u = new URL(token);
        token = u.searchParams.get("acesso") || "";
      }
      token = token.replace(/^OBRA-/i, "").trim();

      const jsonStr = decodeURIComponent(escape(atob(token)));
      const payload = JSON.parse(jsonStr);
      if (!payload || !payload.u || !payload.k) {
        return { ok: false, error: "Código de vínculo inválido." };
      }

      this.saveConfig(payload.u, payload.k, true);
      if (payload.e) {
        this.associatedEmailPrefill = String(payload.e).trim().toLowerCase();
      }
      return { ok: true, email: this.associatedEmailPrefill };
    } catch (e) {
      return { ok: false, error: "Não foi possível validar o link/código de vínculo." };
    }
  },

  // Gera o Link e Código de Vínculo com o banco já configurado para um Dependente / Associado
  generateAssociatedAccessPackage(dependentEmail = "", dependentName = "") {
    if (!this.isConfigured()) return null;
    const payload = {
      u: this.config.url,
      k: this.config.anonKey,
      e: String(dependentEmail || "").trim().toLowerCase(),
      n: String(dependentName || "").trim()
    };
    const base64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const baseUrl = window.location.origin + window.location.pathname;
    return {
      token: `OBRA-${base64}`,
      inviteUrl: `${baseUrl}?acesso=${encodeURIComponent(base64)}`
    };
  },

  // Cadastra um Dependente / Acesso Associado no Supabase Auth sem derrubar a sessão do Admin Master
  async registerDependentUser(name, email, password) {
    if (!this.isMasterAdmin()) {
      return { ok: false, error: "Apenas o Administrador Master pode conceder acessos." };
    }
    if (!this.isConfigured()) {
      return { ok: false, error: "Conecte o banco de dados na Área do Administrador primeiro." };
    }

    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanName = String(name || "").trim() || cleanEmail.split("@")[0];

    try {
      // Cria cliente isolado (sem persistir sessão) para não desconectar o Admin Master
      const tempClient = window.supabase.createClient(this.config.url, this.config.anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      });

      if (password && password.length >= 6) {
        const { error } = await tempClient.auth.signUp({
          email: cleanEmail,
          password
        });
        if (error && !String(error.message).includes("already registered") && !String(error.message).includes("only request this after")) {
          return { ok: false, error: this.translateAuthError(error.message) };
        }
      }

      // Salva na lista de dependentes / associados do projeto
      const info = window.ObraStore.state.projectInfo || {};
      const list = Array.isArray(info.associatedUsers) ? [...info.associatedUsers] : [
        { name: "Mayara Quatrochi", email: "mayaraquatrochi@gmail.com", role: "Dependente / Associada", createdAt: "2026-11-12" }
      ];
      const existingIdx = list.findIndex(u => u.email.toLowerCase() === cleanEmail);
      const entry = {
        name: cleanName,
        email: cleanEmail,
        role: "Dependente / Associado",
        createdAt: new Date().toISOString().slice(0, 10)
      };
      if (existingIdx >= 0) {
        list[existingIdx] = entry;
      } else {
        list.push(entry);
      }

      window.ObraStore.updateProjectInfo({ associatedUsers: list });
      const pkg = this.generateAssociatedAccessPackage(cleanEmail, cleanName);
      return { ok: true, entry, pkg };
    } catch (err) {
      return { ok: false, error: err.message || "Erro ao registrar dependente." };
    }
  },

  loadConfig() {
    try {
      const saved = localStorage.getItem(DB_CONFIG_KEY);
      if (saved) {
        this.config = JSON.parse(saved);
      } else {
        this.config = { ...window.OBRA_DEFAULT_SUPABASE_CONFIG };
      }
    } catch (e) {
      this.config = { ...window.OBRA_DEFAULT_SUPABASE_CONFIG };
    }
  },

  saveConfig(url, anonKey, autoSync = true) {
    this.config = {
      url: (url || "").trim().replace(/\/$/, ""),
      anonKey: (anonKey || "").trim(),
      autoSync: Boolean(autoSync)
    };
    localStorage.setItem(DB_CONFIG_KEY, JSON.stringify(this.config));
  },

  async disconnect() {
    if (this.realtimeChannel && this.client) {
      this.client.removeChannel(this.realtimeChannel);
    }
    if (this.client && this.user) {
      await this.client.auth.signOut().catch(() => { });
    }
    this.client = null;
    this.user = null;
    this.realtimeChannel = null;
    this.saveConfig("", "", true);
    this.setStatus("LOCAL", "Modo Local (Offline)");
  },

  MASTER_EMAILS: ["irineufrancisco@gmail.com", "irineufrancisco@gail.com"],

  isConfigured() {
    return Boolean(this.config && this.config.url && this.config.anonKey);
  },

  isAuthenticated() {
    return Boolean(this.client && this.user);
  },

  isMasterAdmin(emailOverride = null) {
    const email = String(emailOverride || (this.user && this.user.email) || "").trim().toLowerCase();
    return this.MASTER_EMAILS.includes(email);
  },

  setStatus(status, message = "") {
    this.status = status;
    if (status === "ERROR") {
      this.lastError = message;
    } else {
      this.lastError = null;
    }
    this.updateStatusUI(message);
  },

  updateStatusUI() {
    const isMaster = this.isMasterAdmin();

    // Exibe ou oculta elementos exclusivos do Administrador Master (irineufrancisco@gmail.com)
    document.querySelectorAll(".master-admin-only").forEach(el => {
      if (isMaster) {
        el.classList.remove("hidden");
      } else {
        el.classList.add("hidden");
      }
    });

    // Se o usuário atual não for Master e estiver na aba 'admin', redireciona para 'dashboard'
    if (!isMaster && window.ObraApp && window.ObraApp.currentTab === "admin") {
      window.ObraApp.switchTab("dashboard");
    }

    const badges = document.querySelectorAll(".db-status-indicator");
    badges.forEach(el => {
      if (this.status === "CONNECTED" && this.user) {
        const userLabel = this.user.email.split("@")[0];
        const roleTag = isMaster ? "Master" : "Online";
        el.className = "db-status-indicator inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer hover:bg-emerald-200 transition-colors";
        el.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span><span class="hidden sm:inline">${userLabel} (${roleTag})</span><span class="sm:hidden">Conta</span>`;
      } else if (this.status === "AUTH_REQUIRED") {
        el.className = "db-status-indicator inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300 cursor-pointer hover:bg-amber-200 transition-colors";
        el.innerHTML = `<i data-lucide="log-in" class="w-3.5 h-3.5 text-amber-700"></i><span>Entrar / Login</span>`;
      } else if (this.status === "SYNCING" || this.status === "CONNECTING") {
        el.className = "db-status-indicator inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200 cursor-pointer transition-colors";
        el.innerHTML = `<span class="w-2 h-2 rounded-full bg-blue-600 animate-ping"></span><span>Autenticando...</span>`;
      } else if (this.status === "ERROR") {
        el.className = "db-status-indicator inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-300 cursor-pointer hover:bg-red-200 transition-colors";
        el.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-600"></span><span>Login / Status</span>`;
      } else {
        el.className = "db-status-indicator inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300 cursor-pointer hover:bg-slate-200 transition-colors";
        el.innerHTML = `<i data-lucide="user-lock" class="w-3.5 h-3.5 text-slate-600"></i><span>Entrar / Login</span>`;
      }
    });

    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  // Inicializa o SDK do Supabase e verifica se já existe sessão autenticada
  async initClientAndCheckAuth() {
    if (!this.isConfigured()) {
      this.setStatus("LOCAL");
      return { ok: false, error: "URL ou Chave não configuradas." };
    }

    if (!window.supabase || !window.supabase.createClient) {
      this.setStatus("ERROR", "Biblioteca Supabase não carregada.");
      return { ok: false, error: "SDK do Supabase não encontrado." };
    }

    try {
      this.setStatus("CONNECTING");
      this.client = window.supabase.createClient(this.config.url, this.config.anonKey);

      const { data, error } = await this.client.auth.getSession();
      if (error) throw error;

      if (data && data.session && data.session.user) {
        this.user = data.session.user;
        return await this.connectAndSync();
      } else {
        this.user = null;
        this.setStatus("AUTH_REQUIRED");
        return { ok: true, authRequired: true };
      }
    } catch (err) {
      console.error("Erro ao inicializar cliente Supabase:", err);
      this.setStatus("ERROR", err.message || "Falha de conexão");
      return { ok: false, error: err.message || "Falha ao conectar com o Supabase." };
    }
  },

  translateAuthError(msg = "") {
    const m = String(msg);
    if (m.includes("Email not confirmed")) {
      return "Seu usuário já foi criado, mas o Supabase está aguardando confirmação do e-mail! Para liberar na hora sem precisar abrir o e-mail, execute o script atualizado do arquivo supabase_schema.sql no SQL Editor do Supabase e depois clique em 'Entrar e Sincronizar'.";
    }
    if (m.includes("only request this after")) {
      return "A conta já foi solicitada! O Supabase bloqueia cliques repetidos em 'Criar 1º Acesso' por 60 segundos. Execute o script atualizado do supabase_schema.sql no SQL Editor (que confirma seu usuário automaticamente) e clique apenas no botão amarelo 'Entrar e Sincronizar'.";
    }
    if (m.includes("Invalid login credentials")) {
      return "E-mail ou senha incorretos (ou usuário ainda não cadastrado). Se for seu primeiro acesso, clique em 'Criar 1º Acesso'.";
    }
    if (m.includes("User already registered")) {
      return "Este e-mail já está cadastrado! Clique no botão amarelo 'Entrar e Sincronizar'.";
    }
    return m;
  },

  // Login com E-mail e Senha (Supabase Auth)
  async signIn(email, password) {
    const cleanEmail = (email || "").trim().toLowerCase();

    // Caso o banco ainda não esteja configurado neste navegador:
    // Se for o usuário Master (irineufrancisco@gmail.com), libera o acesso à Área de Administrador
    // para que ele possa inserir as credenciais do banco lá dentro!
    if (!this.isConfigured()) {
      if (this.isMasterAdmin(cleanEmail)) {
        this.user = { email: cleanEmail, isLocalMaster: true };
        this.pendingMasterEmail = cleanEmail;
        this.pendingMasterPass = password;
        this.updateStatusUI();
        return { ok: true, masterSetupMode: true };
      }
      return {
        ok: false,
        error: "O banco de dados ainda não foi configurado neste navegador pelo Administrador Master."
      };
    }

    if (!this.client) {
      const initRes = await this.initClientAndCheckAuth();
      if (!initRes.ok && !initRes.authRequired) return initRes;
    }

    try {
      this.setStatus("CONNECTING");
      const { data, error } = await this.client.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (error) {
        this.setStatus("AUTH_REQUIRED");
        return { ok: false, error: this.translateAuthError(error.message) };
      }

      this.user = data.user;
      this.pendingMasterEmail = null;
      this.pendingMasterPass = null;
      return await this.connectAndSync();
    } catch (err) {
      this.setStatus("AUTH_REQUIRED");
      return { ok: false, error: this.translateAuthError(err.message) };
    }
  },

  // Criar nova conta de usuário no Supabase Auth
  async signUp(email, password) {
    if (!this.client) {
      const initRes = await this.initClientAndCheckAuth();
      if (!initRes.ok && !initRes.authRequired) return initRes;
    }

    try {
      this.setStatus("CONNECTING");
      const { data, error } = await this.client.auth.signUp({
        email: email.trim(),
        password
      });

      if (error) {
        // Se já estiver registrado, tenta fazer login direto!
        if (String(error.message).includes("User already registered")) {
          return await this.signIn(email, password);
        }
        this.setStatus("AUTH_REQUIRED");
        return { ok: false, error: this.translateAuthError(error.message) };
      }

      if (data && data.session && data.user) {
        this.user = data.user;
        return await this.connectAndSync();
      } else {
        // Tenta fazer login imediatamente (caso o trigger SQL de auto-confirmação esteja ativo no banco!)
        const loginTry = await this.client.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (!loginTry.error && loginTry.data?.user) {
          this.user = loginTry.data.user;
          return await this.connectAndSync();
        }

        this.setStatus("AUTH_REQUIRED");
        return {
          ok: true,
          needsConfirmation: true,
          message: "Conta criada! Para liberar o login imediato sem depender de confirmação por e-mail, execute o script supabase_schema.sql no SQL Editor do Supabase e clique em 'Entrar e Sincronizar'."
        };
      }
    } catch (err) {
      this.setStatus("AUTH_REQUIRED");
      return { ok: false, error: this.translateAuthError(err.message) };
    }
  },

  async signOut() {
    if (this.realtimeChannel && this.client) {
      this.client.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
    }
    if (this.client) {
      await this.client.auth.signOut().catch(() => { });
    }
    this.user = null;
    this.setStatus("AUTH_REQUIRED");
  },

  async connectAndSync() {
    if (!this.client) {
      return await this.initClientAndCheckAuth();
    }
    if (!this.user) {
      this.setStatus("AUTH_REQUIRED");
      return { ok: false, authRequired: true, error: "Faça login com seu e-mail e senha para sincronizar com o banco." };
    }

    try {
      const pullResult = await this.pullFromCloud();
      if (!pullResult.ok) {
        return pullResult;
      }

      this.subscribeRealtime();
      this.lastSyncAt = new Date();
      this.setStatus("CONNECTED");
      return { ok: true };
    } catch (err) {
      console.error("Erro ao sincronizar com Supabase:", err);
      this.setStatus("ERROR", err.message || "Falha de sincronização");
      return { ok: false, error: err.message || "Falha ao sincronizar com o Supabase." };
    }
  },

  // =========================================================================
  // MAPEAMENTO ENTRE OBJETOS DO APP (camelCase) E TABELAS SQL (snake_case)
  // =========================================================================
  mapBudgetToRow(b) {
    return {
      id: b.id,
      stage: b.stage,
      category: b.category,
      planned_amount: Number(b.plannedAmount || 0),
      description: b.description || "",
      color: b.color || "#2563eb",
      updated_at: new Date().toISOString()
    };
  },
  mapRowToBudget(r) {
    return {
      id: r.id,
      stage: r.stage,
      category: r.category,
      plannedAmount: Number(r.planned_amount || 0),
      description: r.description || "",
      color: r.color || "#2563eb"
    };
  },

  mapPurchaseToRow(p) {
    return {
      id: p.id,
      date: p.date,
      item: p.item,
      quantity: Number(p.quantity || 1),
      unit: p.unit || "un",
      unit_price: Number(p.unitPrice || 0),
      discount: Number(p.discount || 0),
      total_price: Number(p.totalPrice || 0),
      supplier: p.supplier,
      stage: p.stage,
      category: p.category || "Materiais",
      payment_method: p.paymentMethod || "PIX",
      status: p.status || "Pago",
      invoice_number: p.invoiceNumber || "",
      receipt_url: p.receiptUrl || "",
      notes: p.notes || "",
      updated_at: new Date().toISOString()
    };
  },
  mapRowToPurchase(r) {
    return {
      id: r.id,
      date: r.date,
      item: r.item,
      quantity: Number(r.quantity || 1),
      unit: r.unit || "un",
      unitPrice: Number(r.unit_price || 0),
      discount: Number(r.discount || 0),
      totalPrice: Number(r.total_price || 0),
      supplier: r.supplier,
      stage: r.stage,
      category: r.category || "Materiais",
      paymentMethod: r.payment_method || "PIX",
      status: r.status || "Pago",
      invoiceNumber: r.invoice_number || "",
      receiptUrl: r.receipt_url || "",
      notes: r.notes || ""
    };
  },

  mapEquipmentToRow(e) {
    return {
      id: e.id,
      name: e.name,
      supplier: e.supplier,
      stage: e.stage,
      start_date: e.startDate,
      expected_return_date: e.expectedReturnDate,
      actual_return_date: e.actualReturnDate || "",
      billing_type: e.billingType || "Diária",
      unit_rate: Number(e.unitRate || 0),
      quantity: Number(e.quantity || 1),
      total_price: Number(e.totalPrice || 0),
      payment_status: e.paymentStatus || "Pendente",
      rental_status: e.rentalStatus || "Em Uso",
      notes: e.notes || "",
      updated_at: new Date().toISOString()
    };
  },
  mapRowToEquipment(r) {
    return {
      id: r.id,
      name: r.name,
      supplier: r.supplier,
      stage: r.stage,
      startDate: r.start_date,
      expectedReturnDate: r.expected_return_date,
      actualReturnDate: r.actual_return_date || "",
      billingType: r.billing_type || "Diária",
      unitRate: Number(r.unit_rate || 0),
      quantity: Number(r.quantity || 1),
      totalPrice: Number(r.total_price || 0),
      paymentStatus: r.payment_status || "Pendente",
      rentalStatus: r.rental_status || "Em Uso",
      notes: r.notes || ""
    };
  },

  mapLaborToRow(l) {
    return {
      id: l.id,
      date: l.date,
      worker_name: l.workerName,
      role: l.role,
      contract_type: l.contractType || "Diária",
      quantity: Number(l.quantity || 1),
      unit_rate: Number(l.unitRate || 0),
      total_price: Number(l.totalPrice || 0),
      stage: l.stage,
      status: l.status || "Pago",
      payment_method: l.paymentMethod || "PIX",
      pix_key: l.pixKey || "",
      receipt_url: l.receiptUrl || "",
      notes: l.notes || "",
      updated_at: new Date().toISOString()
    };
  },
  mapRowToLabor(r) {
    return {
      id: r.id,
      date: r.date,
      workerName: r.worker_name,
      role: r.role,
      contractType: r.contract_type || "Diária",
      quantity: Number(r.quantity || 1),
      unitRate: Number(r.unit_rate || 0),
      totalPrice: Number(r.total_price || 0),
      stage: r.stage,
      status: r.status || "Pago",
      paymentMethod: r.payment_method || "PIX",
      pixKey: r.pix_key || "",
      receiptUrl: r.receipt_url || "",
      notes: r.notes || ""
    };
  },

  mapQuotationToRow(q) {
    return {
      id: q.id,
      qty: q.qty,
      material: q.material,
      prices: q.prices || {},
      winner: q.winner || "",
      status: q.status || "",
      updated_at: new Date().toISOString()
    };
  },
  mapRowToQuotation(r) {
    return {
      id: r.id,
      qty: r.qty,
      material: r.material,
      prices: r.prices || {},
      winner: r.winner || "",
      status: r.status || ""
    };
  },

  mapPhotoToRow(p) {
    return {
      id: p.id,
      date: p.date,
      title: p.title || "Foto da Obra",
      stage: p.stage || "Geral",
      area: p.area || "Geral",
      image_url: p.imageUrl || "",
      storage_path: p.storagePath || "",
      bucket: p.bucket || "galeria-obra",
      notes: p.notes || "",
      updated_at: new Date().toISOString()
    };
  },
  mapRowToPhoto(r) {
    return {
      id: r.id,
      date: r.date,
      title: r.title || "Foto da Obra",
      stage: r.stage || "Geral",
      area: r.area || "Geral",
      imageUrl: r.image_url || "",
      storagePath: r.storage_path || "",
      bucket: r.bucket || "galeria-obra",
      notes: r.notes || ""
    };
  },

  // =========================================================================
  // SINCRONIZAÇÃO COMPLETA (PULL & PUSH) - REQUER SESSÃO AUTENTICADA
  // =========================================================================
  async pullFromCloud() {
    if (!this.client || !this.user) {
      return { ok: false, error: "Sessão não autenticada. Faça login primeiro." };
    }

    try {
      this.setStatus("SYNCING");

      const [resBudgets, resPurchases, resEquipments, resLabor, resQuotations, resPhotos] = await Promise.all([
        this.client.from("obra_budgets").select("*"),
        this.client.from("obra_purchases").select("*").order("date", { ascending: false }),
        this.client.from("obra_equipments").select("*").order("start_date", { ascending: false }),
        this.client.from("obra_labor").select("*").order("date", { ascending: false }),
        this.client.from("obra_quotations").select("*"),
        this.client.from("obra_photos").select("*").order("date", { ascending: false }).then(r => r).catch(() => ({ data: null, error: null }))
      ]);

      const firstErr = resBudgets.error || resPurchases.error || resEquipments.error || resLabor.error || resQuotations.error;
      if (firstErr) {
        const msg = firstErr.message || "Erro ao consultar tabelas no Supabase.";
        this.setStatus("ERROR", msg);
        return {
          ok: false,
          error: `Erro no banco: "${msg}". Verifique se executou o script supabase_schema.sql no SQL Editor.`
        };
      }

      const cloudEmpty =
        (!resBudgets.data || resBudgets.data.length === 0) &&
        (!resPurchases.data || resPurchases.data.length === 0) &&
        (!resEquipments.data || resEquipments.data.length === 0) &&
        (!resLabor.data || resLabor.data.length === 0);

      if (cloudEmpty) {
        if (!window.ObraStore.state.budgets || window.ObraStore.state.budgets.length === 0) {
          window.ObraStore.resetToDefault(false);
          window.ObraStore.saveLocalOnly();
        }
        await this.pushAllToCloud();
        if (window.ObraApp) window.ObraApp.renderAll();
      } else {
        if (resBudgets.data && resBudgets.data.length > 0) {
          window.ObraStore.state.budgets = resBudgets.data.map(r => this.mapRowToBudget(r));
        }
        if (resPurchases.data) {
          window.ObraStore.state.purchases = resPurchases.data.map(r => this.mapRowToPurchase(r));
        }
        if (resEquipments.data) {
          window.ObraStore.state.equipments = resEquipments.data.map(r => this.mapRowToEquipment(r));
        }
        if (resQuotations.data && resQuotations.data.length > 0) {
          const metaRow = resQuotations.data.find(r => r.id === "__project_info__");
          if (metaRow && metaRow.prices) {
            window.ObraStore.state.projectInfo = {
              ...(window.ObraStore.state.projectInfo || {}),
              ...metaRow.prices
            };
          }
          const normalRows = resQuotations.data.filter(r => r.id !== "__project_info__");
          if (normalRows.length > 0) {
            window.ObraStore.state.quotations = normalRows.map(r => this.mapRowToQuotation(r));
          }
        }
        if (resLabor.data) {
          const laborExtras = (window.ObraStore.state.projectInfo && window.ObraStore.state.projectInfo.laborExtras) || {};
          window.ObraStore.state.labor = resLabor.data.map(r => {
            const mapped = this.mapRowToLabor(r);
            const extra = laborExtras[mapped.id];
            if (extra) {
              if (!mapped.pixKey && extra.pixKey) mapped.pixKey = extra.pixKey;
              if (!mapped.receiptUrl && extra.receiptUrl) mapped.receiptUrl = extra.receiptUrl;
            }
            return mapped;
          });
        }
        if (resPhotos && !resPhotos.error && Array.isArray(resPhotos.data)) {
          window.ObraStore.state.photos = resPhotos.data.map(r => this.mapRowToPhoto(r));
        }
        await this.purgeCloudFictitiousRows();
        await this.mergeLocalBackupUpdates();
        if (window.ObraStore && window.ObraStore.purgeFictitiousData) {
          window.ObraStore.purgeFictitiousData();
        }
        window.ObraStore.saveLocalOnly();
        if (window.ObraApp) window.ObraApp.renderAll();
      }

      this.lastSyncAt = new Date();
      this.setStatus("CONNECTED");
      return { ok: true };
    } catch (e) {
      this.setStatus("ERROR", e.message);
      return { ok: false, error: e.message };
    }
  },

  // Remove do banco na nuvem (Supabase) os lançamentos fictícios criados na concepção inicial do projeto
  async purgeCloudFictitiousRows() {
    if (!this.client || !this.user) return;
    try {
      await Promise.all([
        this.client.from("obra_purchases").delete().in("id", ["comp-011", "comp-012", "demo-comp-01", "demo-comp-02", "demo-comp-03"]),
        this.client.from("obra_equipments").delete().in("id", ["eq-001", "eq-002", "eq-003", "eq-004", "demo-eq-01", "demo-eq-02"]),
        this.client.from("obra_labor").delete().in("id", ["mo-001", "mo-002", "mo-003", "mo-004", "mo-005", "demo-mo-01", "demo-mo-02"]),
        this.client.from("obra_quotations").delete().in("id", ["demo-cot-01"]),
        this.client.from("obra_budgets").delete().in("id", [
          "etapa-fundacao", "etapa-alvenaria", "etapa-cobertura", "etapa-mao-de-obra", "etapa-equipamentos", "etapa-taxas",
          "demo-fundacao", "demo-alvenaria", "demo-cobertura", "demo-mao-de-obra", "demo-equipamentos", "demo-taxas"
        ])
      ]);
    } catch (_) {
      // Ignora caso já tenham sido removidos
    }
  },

  // Sincroniza automaticamente novas notas do arquivo local (ignorado pelo Git) para a nuvem
  async mergeLocalBackupUpdates() {
    try {
      const resp = await fetch("./backup-obra-prudente.local.json", { cache: "no-store" });
      if (!resp.ok) return;
      const localBackup = await resp.json();
      if (!localBackup || !Array.isArray(localBackup.purchases)) return;

      const currentPurchases = window.ObraStore.state.purchases || [];
      const byId = new Map(currentPurchases.map(p => [p.id, p]));
      const toUpsert = [];

      for (const lp of localBackup.purchases) {
        const existing = byId.get(lp.id);
        if (!existing) {
          currentPurchases.unshift(lp);
          byId.set(lp.id, lp);
          toUpsert.push(lp);
        } else if (existing.invoiceNumber !== lp.invoiceNumber || existing.notes !== lp.notes || existing.date !== lp.date) {
          Object.assign(existing, lp);
          toUpsert.push(existing);
        }
      }

      if (toUpsert.length > 0) {
        window.ObraStore.state.purchases = currentPurchases;
        if (this.client && this.user) {
          await this.client
            .from("obra_purchases")
            .upsert(toUpsert.map(p => this.mapPurchaseToRow(p)));
        }
      }
    } catch (_) {
      // Silencioso caso o arquivo .local.json não exista (ex: no GitHub Pages)
    }
  },

  async pushAllToCloud() {
    if (!this.client || !this.user) {
      return { ok: false, error: "Faça login com seu e-mail e senha antes de enviar dados." };
    }
    try {
      this.setStatus("SYNCING");
      const st = window.ObraStore.state;

      const ops = [];
      if (st.budgets && st.budgets.length > 0) {
        ops.push(this.client.from("obra_budgets").upsert(st.budgets.map(b => this.mapBudgetToRow(b))));
      }
      if (st.purchases && st.purchases.length > 0) {
        ops.push(this.client.from("obra_purchases").upsert(st.purchases.map(p => this.mapPurchaseToRow(p))));
      }
      if (st.equipments && st.equipments.length > 0) {
        ops.push(this.client.from("obra_equipments").upsert(st.equipments.map(e => this.mapEquipmentToRow(e))));
      }
      if (st.labor && st.labor.length > 0) {
        ops.push(this.upsertLaborResilient(st.labor.map(l => this.mapLaborToRow(l))));
      }
      if (st.photos && st.photos.length > 0) {
        ops.push(this.client.from("obra_photos").upsert(st.photos.map(p => this.mapPhotoToRow(p))).then(r => r).catch(() => ({ error: null })));
      }
      const quotationRows = (st.quotations || []).map(q => this.mapQuotationToRow(q));
      if (st.projectInfo) {
        quotationRows.push({
          id: "__project_info__",
          qty: "META",
          material: "PROJECT_INFO",
          prices: st.projectInfo,
          winner: "",
          status: "ACTIVE",
          updated_at: new Date().toISOString()
        });
      }
      if (quotationRows.length > 0) {
        ops.push(this.client.from("obra_quotations").upsert(quotationRows));
      }

      const results = await Promise.all(ops);
      const err = results.find(r => r.error)?.error;
      if (err) {
        this.setStatus("ERROR", err.message);
        return { ok: false, error: err.message };
      }

      this.lastSyncAt = new Date();
      this.setStatus("CONNECTED");
      return { ok: true };
    } catch (e) {
      this.setStatus("ERROR", e.message);
      return { ok: false, error: e.message };
    }
  },

  // Upsert resiliente para obra_labor: funciona mesmo se as colunas pix_key / receipt_url
  // ainda não tiverem sido criadas no Supabase (guarda extras em __project_info__ JSONB)
  async upsertLaborResilient(rowsOrRow) {
    const isArray = Array.isArray(rowsOrRow);
    const list = isArray ? rowsOrRow : [rowsOrRow];

    const res = await this.client.from("obra_labor").upsert(rowsOrRow);
    if (!res.error) return res;

    const msg = String(res.error.message || "").toLowerCase();
    const isMissingColumn = msg.includes("pix_key") || msg.includes("receipt_url") || msg.includes("column") || msg.includes("schema cache");
    if (!isMissingColumn) return res;

    // Fallback automático: salva os dados principais nas colunas originais de obra_labor
    // e guarda pixKey / receiptUrl em projectInfo.laborExtras (JSONB em obra_quotations)
    const legacyRows = list.map(r => {
      const clone = { ...r };
      delete clone.pix_key;
      delete clone.receipt_url;
      return clone;
    });

    const retryRes = await this.client.from("obra_labor").upsert(isArray ? legacyRows : legacyRows[0]);
    if (!retryRes.error && window.ObraStore && window.ObraStore.state) {
      const info = window.ObraStore.state.projectInfo || {};
      const laborExtras = { ...(info.laborExtras || {}) };
      let changed = false;
      list.forEach(r => {
        if (r.pix_key || r.receipt_url) {
          laborExtras[r.id] = {
            pixKey: r.pix_key || "",
            receiptUrl: r.receipt_url || ""
          };
          changed = true;
        }
      });
      if (changed) {
        window.ObraStore.state.projectInfo = { ...info, laborExtras };
        window.ObraStore.saveLocalOnly();
        await this.client.from("obra_quotations").upsert({
          id: "__project_info__",
          qty: "META",
          material: "PROJECT_INFO",
          prices: window.ObraStore.state.projectInfo,
          winner: "",
          status: "ACTIVE",
          updated_at: new Date().toISOString()
        });
      }
    }
    return retryRes;
  },

  // =========================================================================
  // OPERAÇÕES CRUD EM TEMPO REAL (EXECUTADAS SOMENTE SE LOGADO)
  // =========================================================================
  async syncRecordUpsert(table, rowData) {
    if (!this.client || !this.user || !this.isConfigured()) return;
    try {
      this.setStatus("SYNCING");
      const { error } = table === "obra_labor"
        ? await this.upsertLaborResilient(rowData)
        : await this.client.from(table).upsert(rowData);
      if (error) throw error;
      this.lastSyncAt = new Date();
      this.setStatus("CONNECTED");
    } catch (e) {
      console.error(`Erro ao salvar em ${table}:`, e);
      this.setStatus("ERROR", e.message);
    }
  },

  async syncRecordDelete(table, id) {
    if (!this.client || !this.user || !this.isConfigured()) return;
    try {
      this.setStatus("SYNCING");
      const { error } = await this.client.from(table).delete().eq("id", id);
      if (error) throw error;
      if (table === "obra_labor" && window.ObraStore?.state?.projectInfo?.laborExtras?.[id]) {
        delete window.ObraStore.state.projectInfo.laborExtras[id];
        window.ObraStore.saveLocalOnly();
        await this.client.from("obra_quotations").upsert({
          id: "__project_info__",
          qty: "META",
          material: "PROJECT_INFO",
          prices: window.ObraStore.state.projectInfo,
          winner: "",
          status: "ACTIVE",
          updated_at: new Date().toISOString()
        });
      }
      this.lastSyncAt = new Date();
      this.setStatus("CONNECTED");
    } catch (e) {
      console.error(`Erro ao excluir de ${table}:`, e);
      this.setStatus("ERROR", e.message);
    }
  },

  subscribeRealtime() {
    if (!this.client || !this.user) return;
    if (this.realtimeChannel) {
      this.client.removeChannel(this.realtimeChannel);
    }

    this.realtimeChannel = this.client
      .channel("obra-realtime-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "obra_budgets" }, () => this.pullFromCloud())
      .on("postgres_changes", { event: "*", schema: "public", table: "obra_purchases" }, () => this.pullFromCloud())
      .on("postgres_changes", { event: "*", schema: "public", table: "obra_equipments" }, () => this.pullFromCloud())
      .on("postgres_changes", { event: "*", schema: "public", table: "obra_labor" }, () => this.pullFromCloud())
      .on("postgres_changes", { event: "*", schema: "public", table: "obra_photos" }, () => this.pullFromCloud())
      .subscribe();
  },

  // =========================================================================
  // EXTRATOR DE DATA ORIGINAL DOS METADADOS DA FOTO (EXIF / NOME / ARQUIVO)
  // =========================================================================
  parseExifDateFromBuffer(arrayBuffer) {
    try {
      const view = new DataView(arrayBuffer);
      if (view.byteLength < 12 || view.getUint16(0, false) !== 0xFFD8) return null; // não é JPEG

      let offset = 2;
      const maxLen = view.byteLength;
      while (offset + 4 < maxLen) {
        const marker = view.getUint16(offset, false);
        offset += 2;
        if (marker === 0xFFE1) { // APP1 (EXIF)
          const segLen = view.getUint16(offset, false);
          offset += 2;
          // Verifica header "Exif\0\0"
          if (offset + 6 > maxLen) return null;
          const exifHeader =
            String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
          if (exifHeader !== "Exif") {
            offset += segLen - 2;
            continue;
          }
          const tiffStart = offset + 6;
          if (tiffStart + 8 > maxLen) return null;
          const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
          const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
          const ifd0Start = tiffStart + firstIfdOffset;

          const readAscii = (valOffset, count) => {
            if (valOffset + count > maxLen || count <= 0 || count > 64) return "";
            let out = "";
            for (let i = 0; i < count; i++) {
              const ch = view.getUint8(valOffset + i);
              if (ch === 0) break;
              out += String.fromCharCode(ch);
            }
            return out.trim();
          };

          const parseIfd = (dirStart) => {
            const found = { dateTimeOriginal: "", dateTimeDigitized: "", dateTime: "", exifIfdPtr: 0 };
            if (dirStart + 2 > maxLen) return found;
            const entries = view.getUint16(dirStart, littleEndian);
            for (let i = 0; i < entries; i++) {
              const entryOffset = dirStart + 2 + i * 12;
              if (entryOffset + 12 > maxLen) break;
              const tag = view.getUint16(entryOffset, littleEndian);
              const count = view.getUint32(entryOffset + 4, littleEndian);
              const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
              if (tag === 0x8769) {
                found.exifIfdPtr = view.getUint32(entryOffset + 8, littleEndian);
              } else if (tag === 0x9003) {
                found.dateTimeOriginal = readAscii(valueOffset, count);
              } else if (tag === 0x9004) {
                found.dateTimeDigitized = readAscii(valueOffset, count);
              } else if (tag === 0x0132) {
                found.dateTime = readAscii(valueOffset, count);
              }
            }
            return found;
          };

          const ifd0 = parseIfd(ifd0Start);
          let exifSub = { dateTimeOriginal: "", dateTimeDigitized: "", dateTime: "" };
          if (ifd0.exifIfdPtr > 0) {
            exifSub = parseIfd(tiffStart + ifd0.exifIfdPtr);
          }

          const rawDate = exifSub.dateTimeOriginal || exifSub.dateTimeDigitized || ifd0.dateTimeOriginal || ifd0.dateTime;
          const m = rawDate && rawDate.match(/^(\d{4}):(\d{2}):(\d{2})(?:\s+(\d{2}):(\d{2}))?/);
          if (m) {
            const year = Number(m[1]);
            const month = Number(m[2]);
            const day = Number(m[3]);
            if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
              return {
                date: `${m[1]}-${m[2]}-${m[3]}`,
                time: m[4] && m[5] ? `${m[4]}:${m[5]}` : "",
                source: "EXIF"
              };
            }
          }
          return null;
        } else if ((marker & 0xFF00) !== 0xFF00) {
          break;
        } else {
          if (offset + 2 > maxLen) break;
          const size = view.getUint16(offset, false);
          if (size < 2) break;
          offset += size;
        }
      }
    } catch (_) {
      // Ignora arquivos sem EXIF válido
    }
    return null;
  },

  extractDateFromFilename(fileName) {
    if (!fileName) return null;
    // Padrões comuns: IMG-20261125-WA0012.jpg, 20261125_143022.jpg, PXL_20261125_..., 2026-11-25...
    const patterns = [
      /(?:^|[^\d])(20\d{2})[-_]?([01]\d)[-_]?([0-3]\d)(?:[-_T\s]?([0-2]\d)([0-5]\d))?/,
      /(?:^|[^\d])([0-3]\d)[-_]([01]\d)[-_](20\d{2})(?:$|[^\d])/
    ];
    let m = fileName.match(patterns[0]);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const isWA = /WA\d+/i.test(fileName);
        return {
          date: `${m[1]}-${m[2]}-${m[3]}`,
          time: m[4] && m[5] ? `${m[4]}:${m[5]}` : "",
          source: isWA ? "WhatsApp" : "Nome do arquivo"
        };
      }
    }
    m = fileName.match(patterns[1]);
    if (m) {
      const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return {
          date: `${m[3]}-${m[2]}-${m[1]}`,
          time: "",
          source: "Nome do arquivo"
        };
      }
    }
    return null;
  },

  async extractPhotoMetadataDate(file) {
    if (!file) return null;
    // 1. Tenta ler metadados EXIF do cabeçalho do JPEG (primeiros 128 KB)
    try {
      if (typeof file.slice === "function") {
        const slice = file.slice(0, 131072);
        const buf = typeof slice.arrayBuffer === "function"
          ? await slice.arrayBuffer()
          : await new Promise((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(fr.result);
            fr.onerror = rej;
            fr.readAsArrayBuffer(slice);
          });
        const exifDate = this.parseExifDateFromBuffer(buf);
        if (exifDate) return exifDate;
      }
    } catch (_) {
      // Segue para fallback
    }

    // 2. Tenta extrair data do nome do arquivo (ex: IMG-20261125-WA0001.jpg)
    const fromName = this.extractDateFromFilename(file.name || "");
    if (fromName) return fromName;

    // 3. Fallback: data de modificação do arquivo (file.lastModified)
    if (file.lastModified && !isNaN(file.lastModified)) {
      const dt = new Date(file.lastModified);
      if (dt.getFullYear() >= 2000 && dt.getFullYear() <= 2100) {
        const yy = dt.getFullYear();
        const mm = String(dt.getMonth() + 1).padStart(2, "0");
        const dd = String(dt.getDate()).padStart(2, "0");
        const hh = String(dt.getHours()).padStart(2, "0");
        const mi = String(dt.getMinutes()).padStart(2, "0");
        return { date: `${yy}-${mm}-${dd}`, time: `${hh}:${mi}`, source: "Arquivo" };
      }
    }

    return null;
  },

  // =========================================================================
  // UPLOAD DE FOTOS DA GALERIA DA OBRA (SUPABASE STORAGE + FALLBACK SEGURO)
  // =========================================================================
  async uploadGalleryPhoto(file) {
    if (!file) return { url: "", storagePath: "", bucket: "" };

    // Compressão otimizada para Galeria HD (~150-250 KB por foto)
    const compressedBlob = await this.compressImageFile(file, 1400, 0.82);

    if (this.client && this.user && this.isConfigured()) {
      const fileName = `foto-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.jpg`;

      // 1ª tentativa: bucket dedicado 'galeria-obra'
      try {
        const path1 = `fotos/${fileName}`;
        const { error: err1 } = await this.client.storage
          .from("galeria-obra")
          .upload(path1, compressedBlob, { contentType: "image/jpeg", upsert: true });

        if (!err1) {
          const { data: pub1 } = this.client.storage.from("galeria-obra").getPublicUrl(path1);
          if (pub1 && pub1.publicUrl) {
            return { url: pub1.publicUrl, storagePath: path1, bucket: "galeria-obra" };
          }
        }
      } catch (e) {
        console.warn("Bucket 'galeria-obra' ainda não configurado, tentando fallback em 'comprovantes/galeria':", e);
      }

      // 2ª tentativa (fallback): pasta 'galeria/' dentro do bucket 'comprovantes' já existente
      try {
        const path2 = `galeria/${fileName}`;
        const { error: err2 } = await this.client.storage
          .from("comprovantes")
          .upload(path2, compressedBlob, { contentType: "image/jpeg", upsert: true });

        if (!err2) {
          const { data: pub2 } = this.client.storage.from("comprovantes").getPublicUrl(path2);
          if (pub2 && pub2.publicUrl) {
            return { url: pub2.publicUrl, storagePath: path2, bucket: "comprovantes" };
          }
        }
      } catch (e) {
        console.warn("Fallback Storage indisponível, salvando imagem otimizada localmente:", e);
      }
    }

    const dataUrl = await this.blobToDataURL(compressedBlob);
    return { url: dataUrl, storagePath: "", bucket: "local" };
  },

  async deleteGalleryPhotoFromStorage(photo) {
    if (!photo || !photo.storagePath || !photo.bucket || photo.bucket === "local") return;
    if (!this.client || !this.user || !this.isConfigured()) return;
    try {
      await this.client.storage.from(photo.bucket).remove([photo.storagePath]);
    } catch (e) {
      console.warn("Não foi possível remover arquivo antigo do Storage:", e);
    }
  },

  // =========================================================================
  // UPLOAD DE FOTOS E PDFs DE COMPROVANTES (SUPABASE STORAGE + FALLBACK)
  // =========================================================================
  async processAndUploadReceipt(file) {
    if (!file) return "";

    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
    const payloadBlob = isPdf ? file : await this.compressImageFile(file, 1100, 0.78);
    const ext = isPdf ? "pdf" : "jpg";
    const contentType = isPdf ? "application/pdf" : "image/jpeg";

    if (this.client && this.user && this.isConfigured()) {
      try {
        const fileName = `nota-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${ext}`;
        const { error: uploadErr } = await this.client.storage
          .from("comprovantes")
          .upload(fileName, payloadBlob, { contentType, upsert: true });

        if (!uploadErr) {
          const { data: pubData } = this.client.storage.from("comprovantes").getPublicUrl(fileName);
          if (pubData && pubData.publicUrl) {
            return pubData.publicUrl;
          }
        }
      } catch (e) {
        console.warn("Bucket 'comprovantes' indisponível, salvando arquivo otimizado direto no registro:", e);
      }
    }

    return await this.blobToDataURL(payloadBlob);
  },

  compressImageFile(file, maxDimension = 1100, quality = 0.78) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => resolve(blob || file),
            "image/jpeg",
            quality
          );
        };
        img.onerror = () => resolve(file);
        img.src = ev.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  },

  blobToDataURL(blob) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }
};
