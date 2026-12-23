const state = {
  user: null,
  sessionPhase: "checking",
  tools: [],
  mechanicTools: [],
  services: {
    availableMechanics: [],
    active: [],
    mine: [],
    recordsVersion: "",
  },
  profile: {
    name: "",
    specialty: "",
    phone: "",
    shop: "",
  },
  tv: {
    mechanic: "",
    queue: [],
    notice: "",
    highlight: "",
    audioMuted: true,
    queueSource: "manual",
    playlist: [],
  },
  team: [],
  registrationInvites: [],
  teamMode: "list",
  inviteToken: "",
  profileEditing: false,
  profileWorkshopLogoRemoved: false,
  attendance: {
    queue: [],
    mine: null,
  },
  currentPhoto: "",
  installPrompt: null,
  servicesPollTimer: null,
  serviceSoundsEnabled: false,
  pushPublicKey: "",
};

const androidPushBridge = window.MinhaOficinaAndroidPush;
let androidPushUser;
let androidPushRegistered = false;
let webPushRegistered = false;

const elements = {
  loginForm: document.querySelector("#loginForm"),
  authCard: document.querySelector(".auth-card"),
  inviteRegisterForm: document.querySelector("#inviteRegisterForm"),
  loginEmail: document.querySelector("#loginEmail"),
  loginPassword: document.querySelector("#loginPassword"),
  loginError: document.querySelector("#loginError"),
  inviteRegisterError: document.querySelector("#inviteRegisterError"),
  inviteManagerName: document.querySelector("#inviteManagerName"),
  inviteManagerEmail: document.querySelector("#inviteManagerEmail"),
  inviteManagerPassword: document.querySelector("#inviteManagerPassword"),
  inviteOrganizationName: document.querySelector("#inviteOrganizationName"),
  inviteOrganizationLegalName: document.querySelector("#inviteOrganizationLegalName"),
  inviteOrganizationCnpj: document.querySelector("#inviteOrganizationCnpj"),
  inviteOrganizationPhone: document.querySelector("#inviteOrganizationPhone"),
  inviteOrganizationEmail: document.querySelector("#inviteOrganizationEmail"),
  inviteOrganizationAddress: document.querySelector("#inviteOrganizationAddress"),
  inviteOrganizationCity: document.querySelector("#inviteOrganizationCity"),
  inviteOrganizationState: document.querySelector("#inviteOrganizationState"),
  inviteOrganizationLogo: document.querySelector("#inviteOrganizationLogo"),
  inviteTermsAccepted: document.querySelector("#inviteTermsAccepted"),
  installButton: document.querySelector("#installButton"),
  logoutButton: document.querySelector("#logoutButton"),
  accountName: document.querySelector("#accountName"),
  accountEmail: document.querySelector("#accountEmail"),
  accountAvatar: document.querySelector("#accountAvatar"),
  sidebar: document.querySelector(".sidebar"),
  topbarEyebrow: document.querySelector("#topbarEyebrow"),
  pageTitle: document.querySelector("#pageTitle"),
  garageRoleSubtitle: document.querySelector("#garageRoleSubtitle"),
  subscriptionNotice: document.querySelector("#subscriptionNotice"),
  homeSection: document.querySelector("#homeSection"),
  inventorySection: document.querySelector("#inventorySection"),
  profileSection: document.querySelector("#profileSection"),
  tvSection: document.querySelector("#tvSection"),
  teamSection: document.querySelector("#teamSection"),
  teamNavLabel: document.querySelector("#teamNavLabel"),
  attendanceSection: document.querySelector("#attendanceSection"),
  serviceHistorySection: document.querySelector("#serviceHistorySection"),
  securitySection: document.querySelector("#securitySection"),
  welcomeName: document.querySelector("#welcomeName"),
  totalTools: document.querySelector("#totalTools"),
  totalValue: document.querySelector("#totalValue"),
  recentTools: document.querySelector("#recentTools"),
  inventoryTitle: document.querySelector("#inventoryTitle"),
  inventorySubtitle: document.querySelector("#inventorySubtitle"),
  toolsGrid: document.querySelector("#toolsGrid"),
  emptyState: document.querySelector("#emptyState"),
  mechanicToolsSection: document.querySelector("#mechanicToolsSection"),
  mechanicToolsList: document.querySelector("#mechanicToolsList"),
  searchInput: document.querySelector("#searchInput"),
  categoryFilter: document.querySelector("#categoryFilter"),
  toolModal: document.querySelector("#toolModal"),
  toolForm: document.querySelector("#toolForm"),
  toolModalTitle: document.querySelector("#toolModalTitle"),
  toolId: document.querySelector("#toolId"),
  toolName: document.querySelector("#toolName"),
  toolBrand: document.querySelector("#toolBrand"),
  toolModel: document.querySelector("#toolModel"),
  toolCategory: document.querySelector("#toolCategory"),
  toolDate: document.querySelector("#toolDate"),
  toolPrice: document.querySelector("#toolPrice"),
  toolSerial: document.querySelector("#toolSerial"),
  toolNotes: document.querySelector("#toolNotes"),
  toolPhoto: document.querySelector("#toolPhoto"),
  photoPicker: document.querySelector(".photo-picker"),
  photoImage: document.querySelector("#photoImage"),
  profileForm: document.querySelector("#profileForm"),
  profileWorkshopLogoField: document.querySelector("#profileWorkshopLogoField"),
  profileWorkshopLogo: document.querySelector("#profileWorkshopLogo"),
  profileWorkshopLogoPreview: document.querySelector("#profileWorkshopLogoPreview"),
  profileWorkshopLogoRemove: document.querySelector("#profileWorkshopLogoRemove"),
  profileWorkshopLogoStatus: document.querySelector("#profileWorkshopLogoStatus"),
  profileView: document.querySelector("#profileView"),
  profileEditButton: document.querySelector("#profileEditButton"),
  profileSectionTitle: document.querySelector("#profileSectionTitle"),
  profileSectionSubtitle: document.querySelector("#profileSectionSubtitle"),
  profileViewName: document.querySelector("#profileViewName"),
  profileViewShop: document.querySelector("#profileViewShop"),
  profileViewSpecialty: document.querySelector("#profileViewSpecialty"),
  profileViewPhone: document.querySelector("#profileViewPhone"),
  profileViewEmail: document.querySelector("#profileViewEmail"),
  profileName: document.querySelector("#profileName"),
  profileSpecialty: document.querySelector("#profileSpecialty"),
  profilePhone: document.querySelector("#profilePhone"),
  profileShop: document.querySelector("#profileShop"),
  workshopLocationField: document.querySelector("#workshopLocationField"),
  useWorkshopLocationButton: document.querySelector("#useWorkshopLocationButton"),
  manualWorkshopLocationButton: document.querySelector("#manualWorkshopLocationButton"),
  manualWorkshopLocationFields: document.querySelector("#manualWorkshopLocationFields"),
  workshopLocationText: document.querySelector("#workshopLocationText"),
  workshopLatitude: document.querySelector("#workshopLatitude"),
  workshopLongitude: document.querySelector("#workshopLongitude"),
  profileSavedMessage: document.querySelector("#profileSavedMessage"),
  changePasswordForm: document.querySelector("#changePasswordForm"),
  currentPassword: document.querySelector("#currentPassword"),
  newPassword: document.querySelector("#newPassword"),
  confirmNewPassword: document.querySelector("#confirmNewPassword"),
  passwordSavedMessage: document.querySelector("#passwordSavedMessage"),
  backupCard: document.querySelector("#backupCard"),
  backupDescription: document.querySelector("#backupDescription"),
  backupSavedMessage: document.querySelector("#backupSavedMessage"),
  downloadBackupButton: document.querySelector("#downloadBackupButton"),
  tvForm: document.querySelector("#tvForm"),
  tvMechanic: document.querySelector("#tvMechanic"),
  tvNotice: document.querySelector("#tvNotice"),
  tvHighlight: document.querySelector("#tvHighlight"),
  tvAudioMuted: document.querySelector("#tvAudioMuted"),
  tvSavedMessage: document.querySelector("#tvSavedMessage"),
  openTvButton: document.querySelector("#openTvButton"),
  youtubeUrl: document.querySelector("#youtubeUrl"),
  addYoutubeButton: document.querySelector("#addYoutubeButton"),
  localVideo: document.querySelector("#localVideo"),
  uploadVideoButton: document.querySelector("#uploadVideoButton"),
  playlistList: document.querySelector("#playlistList"),
  teamForm: document.querySelector("#teamForm"),
  teamName: document.querySelector("#teamName"),
  teamEmail: document.querySelector("#teamEmail"),
  teamPassword: document.querySelector("#teamPassword"),
  teamRoleField: document.querySelector("#teamRoleField"),
  teamRole: document.querySelector("#teamRole"),
  organizationField: document.querySelector("#organizationField"),
  organizationName: document.querySelector("#organizationName"),
  organizationLegalNameField: document.querySelector("#organizationLegalNameField"),
  organizationLegalName: document.querySelector("#organizationLegalName"),
  organizationCnpjField: document.querySelector("#organizationCnpjField"),
  organizationCnpj: document.querySelector("#organizationCnpj"),
  organizationPhoneField: document.querySelector("#organizationPhoneField"),
  organizationPhone: document.querySelector("#organizationPhone"),
  organizationEmailField: document.querySelector("#organizationEmailField"),
  organizationEmail: document.querySelector("#organizationEmail"),
  organizationAddressField: document.querySelector("#organizationAddressField"),
  organizationAddress: document.querySelector("#organizationAddress"),
  organizationCityField: document.querySelector("#organizationCityField"),
  organizationCity: document.querySelector("#organizationCity"),
  organizationStateField: document.querySelector("#organizationStateField"),
  organizationState: document.querySelector("#organizationState"),
  organizationLogoField: document.querySelector("#organizationLogoField"),
  organizationLogo: document.querySelector("#organizationLogo"),
  subscriptionPlanField: document.querySelector("#subscriptionPlanField"),
  subscriptionPlan: document.querySelector("#subscriptionPlan"),
  teamPanels: document.querySelector("#teamPanels"),
  managerAttendancePanel: document.querySelector("#managerAttendancePanel"),
  teamTitle: document.querySelector("#teamTitle"),
  teamSubtitle: document.querySelector("#teamSubtitle"),
  teamFormTitle: document.querySelector("#teamFormTitle"),
  teamFormHelp: document.querySelector("#teamFormHelp"),
  teamFormToggleButton: document.querySelector("#teamFormToggleButton"),
  ownerInviteBox: document.querySelector("#ownerInviteBox"),
  inviteLinkBox: document.querySelector("#inviteLinkBox"),
  generatedInviteLink: document.querySelector("#generatedInviteLink"),
  copyInviteLinkButton: document.querySelector("#copyInviteLinkButton"),
  teamSubmitButton: document.querySelector("#teamSubmitButton"),
  teamSavedMessage: document.querySelector("#teamSavedMessage"),
  teamListTitle: document.querySelector("#teamListTitle"),
  teamList: document.querySelector("#teamList"),
  managerAttendanceList: document.querySelector("#managerAttendanceList"),
  attendanceStatusText: document.querySelector("#attendanceStatusText"),
  checkInButton: document.querySelector("#checkInButton"),
  checkOutButton: document.querySelector("#checkOutButton"),
  enableNotificationsButton: document.querySelector("#enableNotificationsButton"),
  employeeAttendanceList: document.querySelector("#employeeAttendanceList"),
  availableMechanicsList: document.querySelector("#availableMechanicsList"),
  activeServicesList: document.querySelector("#activeServicesList"),
  dispatchServiceForm: document.querySelector("#dispatchServiceForm"),
  dispatchMechanic: document.querySelector("#dispatchMechanic"),
  dispatchPlate: document.querySelector("#dispatchPlate"),
  dispatchTitle: document.querySelector("#dispatchTitle"),
  dispatchNotes: document.querySelector("#dispatchNotes"),
  plateSearchInput: document.querySelector("#plateSearchInput"),
  plateSearchResults: document.querySelector("#plateSearchResults"),
  employeeServicesList: document.querySelector("#employeeServicesList"),
  serviceHistoryList: document.querySelector("#serviceHistoryList"),
  reportDate: document.querySelector("#reportDate"),
  reportFooterDate: document.querySelector("#reportFooterDate"),
  reportOwner: document.querySelector("#reportOwner"),
  reportSummary: document.querySelector("#reportSummary"),
  reportTools: document.querySelector("#reportTools"),
  toast: document.querySelector("#toast"),
};

async function api(path, options = {}) {
  const user = state.user;
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(/^\/api\/(?:services|attendance)(?:[/?]|$)/.test(path) ? {
        "X-Oficina-Services-View": "compact",
        "X-Oficina-Notifications": "queued",
      } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.error || "Não foi possível concluir a solicitação.");
    error.status = response.status;
    error.code = body?.code || "";
    if (sessionEnded(error) && user && state.user === user) {
      showAuth();
      elements.loginError.textContent = error.message;
    }
    throw error;
  }
  if (!body || typeof body !== "object") throw new Error("O servidor ainda não respondeu com os dados do aplicativo.");
  return body;
}

function sessionEnded(error) {
  return ["session_required", "account_disabled", "expired", "blocked"].includes(error.code);
}

function showAuth() {
  state.user = null;
  androidPushUser = null;
  androidPushRegistered = false;
  webPushRegistered = false;
  state.serviceSoundsEnabled = false;
  updateServiceSoundButtons();
  stopServiceAudio();
  playedServiceSounds.clear();
  state.sessionPhase = "signed-out";
  resumeRequest = null;
  servicesRefresh = null;
  showConnectionNotice();
  document.getElementById("retryConnection").disabled = false;
  document.body.classList.remove("session-checking", "app-loading");
  document.getElementById("apiUsageResults").hidden = true;
  for (const id of ["geminiUsageMetrics", "geminiUsageModels", "vehicleUsageMetrics"]) {
    document.getElementById(id).replaceChildren();
  }
  autonomousAccounts = [];
  document.getElementById("autonomousUsersList").replaceChildren();
  document.getElementById("autonomousUsersStatus").textContent = "";
  document.body.classList.remove("garage-ui", "garage-day", "workshop-ui", "workshop-mechanic");
  state.tools = [];
  state.mechanicTools = [];
  state.services = { availableMechanics: [], active: [], mine: [], recordsVersion: "" };
  serviceHistoryPager.reset();
  plateSearchPager.reset();
  state.profileEditing = false;
  elements.dispatchServiceForm.reset();
  document.getElementById("customerCreateForm").reset();
  document.getElementById("customerSearchForm").reset();
  document.getElementById("customerCreateForm").hidden = true;
  document.getElementById("customerSearchForm").hidden = true;
  document.getElementById("customerResult").replaceChildren();
  document.getElementById("cashierPending").replaceChildren();
  document.getElementById("cashierRecent").replaceChildren();
  document.getElementById("cashierStatus").textContent = "";
  cashierSnapshot = "";
  document.getElementById("managementResults").replaceChildren();
  document.getElementById("managementStatus").textContent = "";
  document.getElementById("managementPages").hidden = true;
  selectedDispatchCustomer = null;
  document.getElementById("dispatchCustomerLabel").textContent = "Cliente não vinculado. Consulte ou cadastre um cliente acima para vinculá-lo.";
  elements.employeeServicesList.replaceChildren();
  document.querySelector("#autonomousServicesList").replaceChildren();
  document.querySelector("#autonomousSponsorMedia video")?.pause();
  stopServicesPolling();
  document.body.classList.remove("authenticated");
  document.body.classList.add("auth-pending");
  elements.loginError.textContent = "";
  restoreRememberedLoginEmail();
  elements.subscriptionNotice.hidden = true;
  showInviteRegister(Boolean(state.inviteToken));
  document.querySelector("#autonomousApplicationForm").reset();
  document.querySelector("#autonomousSalesForm").reset();
  resetSalesTickets();
  setGarageSalesFilter(false);
  document.querySelector("#autonomousSalesResults").replaceChildren();
  resetAutonomousServiceForm();
  garageVehicleLookupForm.reset();
  garageVehicleLookupForm.querySelector("[data-lookup-vehicle]").disabled = false;
  clearGarageVehicleLookup();
  garageOilDialog.close();
  garageObdDialog.close();
  garageObdForm.reset();
  garageObdResult.hidden = true;
  garageObdStatus.textContent = "";
  document.getElementById("serviceHistoryEditor").close();
}

function findInviteTokenFromUrl() {
  const pathMatch = window.location.pathname.match(/^\/cadastro\/([^/]+)$/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  return new URLSearchParams(window.location.search).get("convite") || "";
}

function showInviteRegister(show) {
  elements.authCard.classList.toggle("auth-invite-card", show);
  elements.loginForm.hidden = show;
  elements.loginForm.classList.toggle("active", !show);
  elements.inviteRegisterForm.hidden = !show;
  elements.inviteRegisterForm.classList.toggle("active", show);
  const autonomousForm = document.querySelector("#autonomousApplicationForm");
  autonomousForm.hidden = true;
  autonomousForm.classList.remove("active");
}

function showAutonomousApplication() {
  const form = document.querySelector("#autonomousApplicationForm");
  document.querySelector("#autonomousApplicationMessage").textContent = "";
  elements.loginForm.hidden = true;
  elements.loginForm.classList.remove("active");
  form.hidden = false;
  form.classList.add("active");
  form.elements.name.focus();
}

async function submitAutonomousApplication(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');
  const message = document.querySelector("#autonomousApplicationMessage");
  button.disabled = true;
  try {
    const { user, verificationRequired } = await api("/api/mechanical-tom/applications", {
      method: "POST",
      body: JSON.stringify({
        name: form.elements.name.value,
        email: form.elements.email.value,
        password: form.elements.password.value,
        termsAccepted: form.elements.termsAccepted.checked,
      }),
    });
    const email = form.elements.email.value.trim();
    form.reset();
    if (verificationRequired) {
      showInviteRegister(false);
      elements.loginEmail.value = email;
      setLoginVerificationNotice(true);
      showToast("Abra seu e-mail e use o link de confirmação para ativar sua conta.");
      return;
    }
    showAuthenticated(user);
    await resumeApp();
    showToast("Conta grátis criada.");
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

const sponsorRoute = "/api/mechanical-tom/sponsor";
const sponsorForm = document.querySelector("#autonomousSponsorForm");
const sponsorToggle = document.querySelector("#toggleAutonomousSponsor");
const sponsorBanner = document.querySelector("#autonomousSponsorBanner");
const garageVehicleLookupForm = document.getElementById("garageVehicleLookupForm");

function createSponsorVideoControls(video, container) {
  const controls = createElement("div", "sponsor-video-controls");
  const mute = createElement("button", "sponsor-video-icon sponsor-video-mute");
  const expand = createElement("button", "sponsor-video-icon sponsor-video-expand");
  const setIcon = (button, label, drawing) => {
    button.setAttribute("aria-label", label);
    button.title = label;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", drawing);
    svg.append(path);
    button.replaceChildren(svg);
  };
  mute.type = expand.type = "button";
  const updateMute = () => setIcon(mute, video.muted ? "Ativar som" : "Silenciar",
    video.muted ? "M3 9h4l5-4v14l-5-4H3z M16 9l5 6m0-6-5 6" : "M3 9h4l5-4v14l-5-4H3z M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12");
  mute.addEventListener("click", () => {
    video.muted = !video.muted;
    updateMute();
    if (video.paused) video.play().catch(() => {});
  });

  const updateExpand = () => {
    const expanded = document.fullscreenElement === container || container.classList.contains("sponsor-video-expanded");
    setIcon(expand, expanded ? "Sair da tela cheia" : "Expandir",
      expanded ? "M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5" : "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5");
  };
  container.onfullscreenchange = updateExpand;
  expand.addEventListener("click", async () => {
    if (document.fullscreenElement === container) {
      await document.exitFullscreen();
    } else if (container.classList.contains("sponsor-video-expanded")) {
      container.classList.remove("sponsor-video-expanded");
    } else {
      try {
        await container.requestFullscreen();
      } catch {
        container.classList.add("sponsor-video-expanded");
      }
    }
    updateExpand();
  });
  controls.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && container.classList.contains("sponsor-video-expanded")) {
      container.classList.remove("sponsor-video-expanded");
      updateExpand();
      expand.focus();
    }
  });
  controls.append(mute, expand);
  updateMute();
  updateExpand();
  return controls;
}

async function renderAutonomousSponsor(options, route = sponsorRoute) {
  const user = state.user;
  try {
    const { sponsor } = await api(route, { cache: "no-store", ...options });
    if (state.user !== user) return;
    if (user.role === "owner") {
      document.querySelector("#autonomousSponsorStatus").textContent = sponsor
        ? `${sponsor.name} · ${sponsor.visible ? "Visível no plano grátis" : "Oculto"}`
        : "Nenhum banner cadastrado.";
      sponsorToggle.hidden = !sponsor;
      sponsorToggle.textContent = sponsor?.visible ? "Ocultar banner" : "Exibir banner";
      sponsorToggle.dataset.visible = String(!sponsor?.visible);
      sponsorToggle.setAttribute("aria-pressed", String(Boolean(sponsor?.visible)));
      if (options?.method === "POST") sponsorForm.reset();
      if (!sponsorForm.matches(":focus-within")) sponsorForm.elements.sponsorName.value = sponsor?.name || "";
      const preview = document.getElementById("ownerSponsorPreview");
      preview.replaceChildren();
      if (sponsor) {
        const media = document.createElement(sponsor.type === "video" ? "video" : "img");
        media.src = sponsor.url;
        if (sponsor.type === "video") { media.controls = true; media.preload = "metadata"; }
        else media.alt = `Banner de ${sponsor.name}`;
        preview.append(media);
      } else preview.append(createElement("p", "", "Nenhum banner cadastrado."));
      return;
    }
    if (!sponsorBanner.closest(".page-section").classList.contains("active")) return;
    const container = document.querySelector("#autonomousSponsorMedia");
    sponsorBanner.hidden = !sponsor;
    if (!sponsor) {
      container.replaceChildren();
      return;
    }
    if (container.firstElementChild?.getAttribute("src") === sponsor.url) {
      const video = container.querySelector("video");
      if (video?.paused) video.play().catch(() => {});
      return;
    }
    document.querySelector("#autonomousSponsorName").textContent = sponsor.name;
    const media = document.createElement(sponsor.type === "video" ? "video" : "img");
    if (sponsor.type === "video") {
      media.autoplay = true;
      media.loop = true;
      media.muted = true;
      media.defaultMuted = true;
      media.playsInline = true;
      media.preload = "metadata";
    } else {
      media.alt = `Publicidade de ${sponsor.name}`;
    }
    media.src = sponsor.url;
    container.classList.remove("sponsor-video-expanded");
    if (sponsor.type === "video") container.replaceChildren(media, createSponsorVideoControls(media, container));
    else container.replaceChildren(media);
  } catch (error) {
    if (state.user === user && user.role === "owner") showToast(error.message);
  }
}

sponsorForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = sponsorForm.elements.media.files[0];
  if (!file) return;
  if (file.size > 10_000_000) {
    showToast("O banner deve ter até 10 MB.");
    return;
  }
  const submit = event.submitter;
  submit.disabled = sponsorToggle.disabled = true;
  try {
    const params = new URLSearchParams({ name: sponsorForm.elements.sponsorName.value.trim() });
    await renderAutonomousSponsor({
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    }, `${sponsorRoute}?${params}`);
  } finally {
    submit.disabled = sponsorToggle.disabled = false;
  }
});

sponsorToggle.addEventListener("click", async () => {
  const submit = sponsorForm.querySelector('[type="submit"]');
  submit.disabled = sponsorToggle.disabled = true;
  try {
    await renderAutonomousSponsor({ method: "PATCH", body: JSON.stringify({ visible: sponsorToggle.dataset.visible === "true" }) });
  } finally {
    submit.disabled = sponsorToggle.disabled = false;
  }
});

let autonomousAccounts = [];
let autonomousAccountsBusy = false;

function renderAutonomousAccounts() {
  if (state.user?.role !== "owner") return;
  const list = document.getElementById("autonomousUsersList");
  const status = document.getElementById("autonomousUsersStatus");
  const normalize = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const search = normalize(document.getElementById("autonomousUserSearch").value.trim());
  const plan = document.getElementById("autonomousUserPlanFilter").value;
  const visible = autonomousAccounts.filter((account) => (!plan || account.plan === plan)
    && normalize(`${account.name} ${account.email}`).includes(search));
  status.textContent = `${visible.length} de ${autonomousAccounts.length} contas`;
  list.replaceChildren();
  if (!visible.length) list.append(createElement("p", "tool-card-subtitle", "Nenhuma conta encontrada."));
  for (const account of visible) {
    const card = createElement("article", "client-office-card");
    const summary = createElement("div", "client-office-details");
    summary.append(
      createElement("span", "", account.plan === "premium" ? "Premium" : "Free"),
      createElement("span", "", account.active ? "Acesso ativo" : "Acesso bloqueado"),
      createElement("span", "", account.emailVerified ? "E-mail confirmado" : "E-mail não confirmado"),
    );
    const actions = createElement("div", "service-actions");
    for (const [label, changes] of [
      [account.plan === "premium" ? "Mudar para Free" : "Mudar para Premium", { plan: account.plan === "premium" ? "free" : "premium" }],
      [account.active ? "Bloquear" : "Reativar", { active: !account.active }],
    ]) {
      const button = createElement("button", "button button-secondary", label);
      button.type = "button";
      button.disabled = autonomousAccountsBusy;
      button.setAttribute("aria-label", `${label}: ${account.name} (${account.email})`);
      button.addEventListener("click", () => refreshAutonomousAccounts(account.id, changes));
      actions.append(button);
    }
    if (account.active && !account.emailVerified) {
      const changeEmail = createElement("button", "button button-secondary", "Alterar e-mail");
      changeEmail.type = "button";
      changeEmail.disabled = autonomousAccountsBusy;
      changeEmail.setAttribute("aria-label", `Alterar e-mail de ${account.name} (${account.email})`);
      changeEmail.setAttribute("aria-haspopup", "dialog");
      changeEmail.addEventListener("click", () => openAccountEmail("change", "", account));
      actions.append(changeEmail);
    }
    const remove = createElement("button", "button button-danger", "Excluir perfil");
    remove.type = "button";
    remove.disabled = autonomousAccountsBusy;
    remove.setAttribute("aria-label", `Excluir perfil de ${account.name} (${account.email})`);
    remove.addEventListener("click", () => {
      const confirmation = window.prompt(
        `A conta de ${account.name} e seus serviços e fotos serão excluídos definitivamente. Digite "${account.email}" para confirmar.`,
      );
      if (confirmation !== null) refreshAutonomousAccounts(account.id, { confirmation }, "DELETE");
    });
    actions.append(remove);
    const identity = document.createElement("div");
    identity.append(createElement("strong", "", account.name), createElement("div", "service-meta", account.email));
    card.append(identity, summary, actions);
    list.append(card);
  }
}

async function refreshAutonomousAccounts(accountId, changes, method = "PATCH") {
  const owner = state.user;
  if (owner?.role !== "owner" || autonomousAccountsBusy) return;
  autonomousAccountsBusy = true;
  const status = document.getElementById("autonomousUsersStatus");
  if (changes) {
    document.querySelectorAll("#autonomousUsersList button").forEach((button) => { button.disabled = true; });
  }
  status.textContent = method === "DELETE" ? "Excluindo perfil…" : changes ? "Salvando…" : "Carregando contas…";
  try {
    const route = "/api/mechanical-tom/users";
    const { users } = await (changes
      ? api(`${route}/${encodeURIComponent(accountId)}`, { method, body: JSON.stringify(changes) })
      : api(route, { cache: "no-store" }));
    if (state.user !== owner) return;
    autonomousAccounts = users.sort((first, second) => first.name.localeCompare(second.name, "pt-BR"));
    if (changes) showToast(method === "DELETE" ? "Perfil excluído." : "Conta atualizada.");
  } catch (error) {
    if (state.user === owner) showToast(error.message);
  } finally {
    autonomousAccountsBusy = false;
    if (state.user === owner) renderAutonomousAccounts();
  }
}

document.getElementById("autonomousUserSearch").addEventListener("input", renderAutonomousAccounts);
document.getElementById("autonomousUserPlanFilter").addEventListener("change", renderAutonomousAccounts);

async function refreshAutonomousApplications(applicationId, action) {
  const owner = state.user;
  const list = document.querySelector("#autonomousApplicationsList");
  try {
    const route = "/api/mechanical-tom/applications";
    const { applications } = action
      ? await api(`${route}/${applicationId}/${action}`, { method: "POST" })
      : await api(route, { cache: "no-store" });
    if (state.user !== owner) return;
    list.replaceChildren();
    if (!applications.length) {
      list.append(createElement("p", "tool-card-subtitle", "Nenhuma solicitação pendente."));
    }
    for (const application of applications) {
      const card = createElement("article", "client-office-card");
      card.append(createElement("strong", "", application.name));
      card.append(createElement("small", "service-meta", application.email));
      const buttons = createElement("div", "service-actions");
      for (const [label, decision] of [["Liberar acesso", "approve"], ["Rejeitar", "reject"]]) {
        const button = createElement("button", "button button-secondary", label);
        button.type = "button";
        button.addEventListener("click", () => refreshAutonomousApplications(application.id, decision));
        buttons.append(button);
      }
      card.append(buttons);
      list.append(card);
    }
    if (action) {
      showToast(action === "approve" ? "Acesso liberado." : "Solicitação rejeitada.");
      if (action === "approve") refreshAutonomousAccounts();
    }
  } catch (error) {
    showToast(error.message);
  }
}

function resetAutonomousServiceForm() {
  const container = document.querySelector("#autonomousServiceForm");
  const button = document.querySelector("#openAutonomousService");
  container.replaceChildren();
  container.hidden = true;
  button.setAttribute("aria-expanded", "false");
  button.textContent = "Iniciar serviço";
}

function toggleAutonomousServiceForm() {
  const container = document.querySelector("#autonomousServiceForm");
  const button = document.querySelector("#openAutonomousService");
  if (!container.hidden) {
    container.hidden = true;
    button.setAttribute("aria-expanded", "false");
    button.textContent = "Continuar preenchimento";
    return;
  }
  if (!container.firstElementChild) container.append(createPendingServiceCard());
  container.hidden = false;
  button.setAttribute("aria-expanded", "true");
  button.textContent = "Ocultar formulário";
  container.querySelector('[name="plate"]').focus();
}

function showOwnerSetup(enabled) {
  elements.loginForm.dataset.ownerSetup = String(enabled);
  document.querySelector("#openAutonomousApplication").hidden = enabled;
  document.getElementById("accountEmailLinks").hidden = enabled;
  document.querySelector("#loginEyebrow").textContent = enabled ? "CONFIGURAÇÃO INICIAL" : "BEM-VINDO DE VOLTA";
  document.querySelector("#loginTitle").textContent = enabled ? "Crie a conta do dono" : "Acesse sua oficina";
  document.querySelector("#loginDescription").textContent = enabled
    ? "Use o código configurado no servidor e escolha uma senha de 12 a 128 caracteres."
    : "Entre com seu e-mail e senha para continuar.";
  document.querySelector("#loginSubmit").textContent = enabled ? "Criar conta de dono" : "Entrar na minha conta";
  for (const id of ["ownerName", "ownerKey"]) {
    const input = document.getElementById(id);
    input.closest("label").hidden = !enabled;
    input.disabled = !enabled;
    input.required = enabled;
  }
  elements.loginPassword.autocomplete = enabled ? "new-password" : "current-password";
  elements.loginPassword.minLength = enabled ? 12 : 0;
  elements.loginPassword.maxLength = enabled ? 128 : 524288;
}

function applyAuthenticatedUser(user) {
  state.user = user;
  elements.changePasswordForm.reset();
  elements.changePasswordForm.classList.add("is-collapsed");
  const passwordToggle = document.getElementById("togglePasswordForm");
  passwordToggle.setAttribute("aria-expanded", "false");
  passwordToggle.textContent = "Alterar senha";
  state.serviceSoundsEnabled = user.role === "employee" && loadServiceSoundPreference(user.id);
  updateServiceSoundButtons();
  document.getElementById("accountEmailCard").hidden = Boolean(user.emailVerified);
  document.getElementById("ownerEmailChangeCard").hidden = user.role !== "owner";
  document.getElementById("ownerSecurityEmail").textContent = user.email || "";
  state.profile = {
    name: user.profile?.name || user.name || "",
    specialty: user.profile?.specialty || "",
    phone: user.profile?.phone || "",
    shop: user.profile?.shop || user.organizationName || "",
  };
  elements.accountName.textContent = user.name;
  document.getElementById("managerWelcomeName").textContent = user.name?.trim().split(/\s+/)[0] || "gestor";
  document.getElementById("attendanceMechanicName").textContent = user.name?.trim().split(/\s+/)[0] || "mecânico";
  elements.accountEmail.textContent = user.email;
  elements.accountAvatar.textContent = user.name?.charAt(0).toLocaleUpperCase("pt-BR") || "M";
  document.body.classList.toggle("garage-ui", user.role === "autonomous");
  document.body.classList.toggle("workshop-ui", user.role !== "autonomous");
  document.body.classList.toggle("owner-ui", user.role === "owner");
  document.body.classList.toggle("manager-ui", user.role === "manager");
  document.getElementById("sidebarBrandSubtitle").textContent = user.role === "owner" ? "Administração SaaS" : "Gestão de Oficina";
  document.body.classList.toggle("workshop-mechanic", user.role === "employee");
  let dayMode = false;
  try {
    dayMode = localStorage.getItem("minha-oficina-garage-theme") === "day";
  } catch {}
  setGarageTheme(dayMode);
  setupRoleUi();
  renderOrganizationBrand();
  renderSubscriptionNotice();
}

function showAuthenticated(user) {
  state.sessionPhase = "loading";
  applyAuthenticatedUser(user);
  const startingSection = { autonomous: "mechanicalTom", employee: "attendance", owner: "team", cashier: "cashier", warehouse: "warehouse" };
  showSection(savedSectionFor(user) || startingSection[user.role] || "home");
  document.body.classList.remove("auth-pending", "session-checking");
  document.body.classList.add("authenticated", "app-loading");
  showConnectionNotice("Carregando os dados do Minha Oficina…");
}

function renderSubscriptionNotice() {
  const subscription = state.user?.organizationSubscription;
  const shouldShow = state.user?.role !== "owner" && subscription?.expiringSoon;
  elements.subscriptionNotice.hidden = !shouldShow;
  if (!shouldShow) {
    elements.subscriptionNotice.textContent = "";
    return;
  }
  const days = subscription.daysRemaining;
  const deadline = days === 0 ? "hoje" : days === 1 ? "amanhã" : `em ${days} dias`;
  elements.subscriptionNotice.textContent = subscription.plan === "trial"
    ? `Seu teste grátis termina ${deadline}. Fale com o responsável pela plataforma para escolher um plano.`
    : `A assinatura da oficina vence ${deadline}. Solicite a renovação para não interromper o acesso.`;
}

function renderOrganizationBrand() {
  const logo = state.user?.organizationLogo || "";
  document.querySelectorAll(".app-shell .brand-mark, .report .brand-mark").forEach((mark) => {
    mark.classList.toggle("has-logo", Boolean(logo));
    const image = document.createElement("img");
    image.src = logo || "/icon-192.png?v=46";
    image.alt = logo ? state.user?.organizationName || "Logotipo da oficina" : "";
    mark.replaceChildren(image);
  });

  document.querySelectorAll("[data-organization-logo]").forEach((slot) => {
    slot.classList.toggle("has-logo", Boolean(logo));
    slot.classList.toggle("has-default-logo", !logo && Boolean(slot.dataset.logoFallbackImage));
    slot.replaceChildren();
    if (logo || slot.dataset.logoFallbackImage) {
      const image = document.createElement("img");
      image.src = logo || slot.dataset.logoFallbackImage;
      image.alt = logo ? state.user?.organizationName || "Logotipo da oficina" : "";
      slot.append(image);
    } else {
      slot.textContent = slot.dataset.logoFallback || "MO";
    }
  });
}

function supportsPushNotifications() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

const serviceSounds = {
  dispatched: [[660, 0, 0.11], [660, 0.19, 0.11]],
  approved: [[523, 0, 0.13], [659, 0.14, 0.13], [784, 0.28, 0.19]],
};
const ServiceAudioContext = window.AudioContext || window.webkitAudioContext;
let serviceAudioContext;
const playedServiceSounds = new Set();

function serviceSoundPreferenceKey(userId) {
  return `minha-oficina-service-sounds:${userId}`;
}

function loadServiceSoundPreference(userId) {
  try {
    return localStorage.getItem(serviceSoundPreferenceKey(userId)) === "on";
  } catch {
    return false;
  }
}

function updateServiceSoundButtons() {
  const button = elements.enableNotificationsButton;
  const active = state.user?.role === "employee" && notificationsAllowed() && (androidPushRegistered || webPushRegistered);
  button.hidden = state.user?.role !== "employee";
  button.classList.toggle("is-active", Boolean(active));
  button.setAttribute("aria-pressed", String(Boolean(active)));
  button.setAttribute("aria-label", active ? "Desativar notificações e sons" : "Ativar notificações e sons");
  button.title = active ? "Notificações e sons ativados" : "Notificações e sons desativados";
}

function notificationsPreferenceKey() { return `minha-oficina-notifications:${state.user?.id || ""}`; }
function notificationsAllowed() {
  try { return localStorage.getItem(notificationsPreferenceKey()) !== "off"; } catch { return true; }
}
function setNotificationsAllowed(enabled) {
  try { localStorage.setItem(notificationsPreferenceKey(), enabled ? "on" : "off"); } catch {}
}
function setServiceSounds(enabled) {
  state.serviceSoundsEnabled = enabled;
  try {
    const key = serviceSoundPreferenceKey(state.user.id);
    if (enabled) localStorage.setItem(key, "on"); else localStorage.removeItem(key);
  } catch {}
  if (!enabled) stopServiceAudio();
}

async function resumeServiceAudio() {
  if (!state.serviceSoundsEnabled || !ServiceAudioContext) return;
  const context = serviceAudioContext ||= new ServiceAudioContext();
  if (context.state !== "running") await context.resume();
  return context;
}

function stopServiceAudio() {
  if (!serviceAudioContext) return;
  void serviceAudioContext.close().catch(() => {});
  serviceAudioContext = null;
}

function playServiceSound(kind, delay = 0) {
  const context = serviceAudioContext;
  if (state.user?.role !== "employee" || !state.serviceSoundsEnabled || document.hidden || context?.state !== "running") return false;
  const firstNote = context.currentTime + delay + 0.02;
  for (const [frequency, offset, duration] of serviceSounds[kind]) {
    const start = firstNote + offset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.012);
    gain.gain.linearRampToValueAtTime(0, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
  return true;
}

function playServiceAlert(kind, serviceId, approvedAt, delay = 0) {
  if (androidPushRegistered) return false;
  const key = JSON.stringify([kind, serviceId, approvedAt || ""]);
  if (playedServiceSounds.has(key)) return true;
  if (!playServiceSound(kind, delay)) return false;
  playedServiceSounds.add(key);
  if (playedServiceSounds.size > 32) playedServiceSounds.delete(playedServiceSounds.values().next().value);
  return true;
}

async function previewServiceSounds() {
  try {
    await resumeServiceAudio();
    playServiceSound("dispatched");
    playServiceSound("approved", 0.5);
  } catch {
    showToast("Não foi possível reproduzir os sons de serviço neste dispositivo.");
  }
}

function unlockServiceAudio(event) {
  if (!event.isTrusted || !state.serviceSoundsEnabled || serviceAudioContext?.state === "running") return;
  void resumeServiceAudio().catch(() => {});
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = `${base64String}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

function samePushKey(currentKey, expectedKey) {
  if (!currentKey || !expectedKey) return false;
  const current = new Uint8Array(currentKey);
  const expected = expectedKey instanceof Uint8Array ? expectedKey : new Uint8Array(expectedKey);
  return current.length === expected.length && current.every((value, index) => value === expected[index]);
}

function getCurrentPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Este celular não suporta localização."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 30000,
      ...options,
    });
  });
}

function locationText(location) {
  const latitude = Number.parseFloat(location?.latitude);
  const longitude = Number.parseFloat(location?.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return "Nenhuma localização cadastrada. Raio padrão: 150m.";
  }
  return `Localização cadastrada (${latitude.toFixed(5)}, ${longitude.toFixed(5)}). Raio: 150m.`;
}

async function getPushPublicKey() {
  if (state.pushPublicKey) return state.pushPublicKey;
  const { publicKey } = await api("/api/push/public-key");
  state.pushPublicKey = publicKey;
  return publicKey;
}

async function updateNotificationButton() {
  updateServiceSoundButtons();
  if (state.user?.role !== "employee" || !notificationsAllowed()) return;
  if (androidPushBridge) {
    androidPushUser = state.user;
    androidPushBridge.postMessage("status");
  }
}

async function enablePushNotifications() {
  if (androidPushBridge) {
    setNotificationsAllowed(true);
    androidPushUser = state.user;
    androidPushBridge.postMessage("enable");
    return;
  }
  if (!supportsPushNotifications()) {
    showToast("Este navegador não suporta notificações do app.");
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      await updateNotificationButton();
      showToast("Permissão de notificação não foi liberada.");
      return;
    }
    await syncPushSubscription();
    setNotificationsAllowed(true);
    setServiceSounds(true);
    await resumeServiceAudio();
    await updateNotificationButton();
    showToast("Notificações ativadas.");
  } catch (error) {
    showToast(error.message || "Não foi possível ativar as notificações.");
  }
}

async function syncPushSubscription() {
  if (androidPushBridge || !notificationsAllowed() || !supportsPushNotifications() || state.user?.role !== "employee" || Notification.permission !== "granted") {
    return;
  }
  const registration = await navigator.serviceWorker.ready;
  const publicKey = await getPushPublicKey();
  const applicationServerKey = urlBase64ToUint8Array(publicKey);
  let subscription = await registration.pushManager.getSubscription();

  if (subscription && !samePushKey(subscription.options?.applicationServerKey, applicationServerKey)) {
    await subscription.unsubscribe();
    subscription = null;
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  await api("/api/push/subscribe", {
    method: "POST",
    body: JSON.stringify({ subscription }),
  });
  webPushRegistered = true;
  setServiceSounds(true);
  updateServiceSoundButtons();
}

async function syncPushSubscriptionQuietly() {
  try {
    await syncPushSubscription();
  } catch {
    // A tela continua funcionando; o usuário ainda pode tocar em "Notificações ativadas" para tentar novamente.
  }
}

if (androidPushBridge) {
  androidPushBridge.onmessage = async (event) => {
    const user = androidPushUser;
    if (user !== state.user || user?.role !== "employee") return;
    const { status, token } = JSON.parse(event.data);
    if (!notificationsAllowed()) return;
    if (status !== "ready") {
      androidPushRegistered = false;
      updateServiceSoundButtons();
      if (status === "denied") showToast("Verifique a permissão de notificações nas configurações do Android.");
      return;
    }
    try {
      await api("/api/push/android/subscribe", { method: "POST", body: JSON.stringify({ token }) });
      if (user !== state.user) return;
      if (!notificationsAllowed()) {
        await api("/api/push/android/unsubscribe", { method: "POST" });
        return;
      }
      androidPushRegistered = true;
      setServiceSounds(true);
      updateServiceSoundButtons();
    } catch (error) {
      if (user !== state.user) return;
      androidPushRegistered = false;
      updateServiceSoundButtons();
      showToast(error.message);
    }
  };
}

function openAccountEmailLink() {
  const accountLink = new URLSearchParams(window.location.hash.slice(1));
  const kind = accountLink.get("account");
  const token = accountLink.get("token");
  if (!["verify", "reset", "change"].includes(kind) || !token) return false;
  history.replaceState(null, "", window.location.pathname + window.location.search);
  showAuth();
  openAccountEmail(kind, token);
  return true;
}

function loadApp() {
  if (openAccountEmailLink()) return;
  state.inviteToken = findInviteTokenFromUrl();
  if (state.inviteToken) {
    showAuth();
    return;
  }
  void resumeApp();
}

let resumeRequest;
let connectionRetryTimer;

function showConnectionNotice(message = "", retry = false) {
  if (!message) clearTimeout(connectionRetryTimer);
  document.getElementById("connectionNotice").hidden = !message;
  document.getElementById("connectionMessage").textContent = message;
  document.getElementById("retryConnection").hidden = !retry;
}

function noticeConnectionFailure() {
  if (state.sessionPhase === "signed-out" || document.hidden) return;
  showConnectionNotice("Não foi possível atualizar agora. Tentando reconectar…", true);
  clearTimeout(connectionRetryTimer);
  connectionRetryTimer = setTimeout(resumeApp, 8000);
}

function apiForResume(path) {
  return api(path, { cache: "no-store", signal: AbortSignal.timeout?.(60_000) });
}

async function restoreSession() {
  try {
    const { user } = await apiForResume("/api/auth/me");
    if (!user?.id || !user.role) throw new Error("Não foi possível carregar a sessão.");
    showAuthenticated(user);
  } catch (error) {
    if (!sessionEnded(error)) throw error;
    showAuth();
    if (error.status !== 401) elements.loginError.textContent = error.message;
    void apiForResume("/api/auth/owner-setup").then(({ enabled }) => {
      if (enabled && state.sessionPhase === "signed-out") showOwnerSetup(true);
    }).catch(() => {});
  }
}

function resumeApp() {
  if (document.hidden || state.sessionPhase === "signed-out") return;
  if (resumeRequest) return resumeRequest;
  clearTimeout(connectionRetryTimer);
  const retryButton = document.getElementById("retryConnection");
  retryButton.disabled = true;
  const request = (async () => {
    if (state.sessionPhase === "checking") await restoreSession();
    if (state.sessionPhase === "loading") {
      const user = state.user;
      await refreshRoleData(user);
      if (state.user !== user) return;
      renderProfile();
      renderAll();
      state.sessionPhase = "ready";
      document.body.classList.remove("app-loading");
      showConnectionNotice();
    } else if (state.sessionPhase === "ready") {
      const user = state.user;
      if (user.role === "owner") {
        const refreshed = await refreshOwnerRegistrations();
        if (refreshed === null) await apiForResume("/api/auth/me");
        if (refreshed !== false && state.user === user) showConnectionNotice();
      } else {
        await refreshServices();
      }
    }
    if (state.sessionPhase === "ready" && !document.hidden && !state.servicesPollTimer) startServicesPolling();
  })().catch(() => {
    if (resumeRequest === request) noticeConnectionFailure();
  }).finally(() => {
    if (resumeRequest === request) {
      resumeRequest = null;
      retryButton.disabled = false;
    }
  });
  resumeRequest = request;
  return request;
}

function handleAppVisibility() {
  if (document.hidden) {
    clearTimeout(connectionRetryTimer);
    stopServicesPolling();
    return;
  }
  void resumeApp();
}

function checkServicesPayload(services, user) {
  const required = ["employee", "autonomous"].includes(user.role) ? ["mine"] : ["availableMechanics", "active"];
  if (!required.every((field) => Array.isArray(services[field]))) throw new Error("Os dados de serviços ainda estão indisponíveis.");
}

async function refreshRoleData(user) {
  if (user.role === "warehouse") { await apiForResume("/api/auth/me"); return; }
  if (user.role === "cashier") { await loadCashierQueue(); return; }
  if (user.role === "autonomous") {
    const services = await apiForResume("/api/services");
    if (state.user !== user) return;
    checkServicesPayload(services, user);
    setServicesFromPayload(services);
    return;
  }
  if (user.role === "employee") {
    const [{ tools }, attendance, services] = await Promise.all([
      apiForResume("/api/tools"),
      apiForResume("/api/attendance"),
      apiForResume("/api/services"),
    ]);
    if (state.user !== user) return;
    checkServicesPayload(services, user);
    if (!Array.isArray(tools) || !Array.isArray(attendance.queue)) throw new Error("Os dados da oficina ainda estão indisponíveis.");
    state.tools = tools;
    state.mechanicTools = [];
    state.attendance = attendance;
    setServicesFromPayload(services);
    renderAttendance();
    updateNotificationButton();
    syncPushSubscriptionQuietly();
    return;
  }

  const tvPath = user.organizationSlug
    ? `/api/tv?org=${encodeURIComponent(user.organizationSlug)}`
    : "/api/tv";
  const [{ tools, mechanicTools = [] }, { tv }, team, attendance, services] = await Promise.all([
    apiForResume("/api/tools"),
    apiForResume(tvPath),
    ["owner", "manager"].includes(user.role) ? apiForResume("/api/team") : Promise.resolve({ users: [], invites: [] }),
    apiForResume("/api/attendance"),
    apiForResume("/api/services"),
  ]);
  if (state.user !== user) return;
  checkServicesPayload(services, user);
  if (!Array.isArray(tools) || !tv || !Array.isArray(team.users) || !Array.isArray(attendance.queue)) {
    throw new Error("Os dados da oficina ainda estão indisponíveis.");
  }
  state.tools = tools;
  state.mechanicTools = mechanicTools;
  state.tv = tv;
  state.team = team.users || [];
  state.registrationInvites = team.invites || [];
  state.attendance = attendance;
  setServicesFromPayload(services);
  renderTvPanel();
  renderTeam();
  renderAttendance();
  updateNotificationButton();
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));
}

function formatCalendarDate(value) {
  if (!value) return "Não informada";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );
}

function formatToday() {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
  }).format(new Date());
}

function setServicesFromPayload(services) {
  state.services = {
    availableMechanics: services.availableMechanics || [],
    active: services.active || [],
    mine: services.mine || [],
    recordsVersion: services.recordsVersion || "",
  };
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function isOperationalRole(role = state.user?.role) {
  return ["manager", "reception", "counter"].includes(role);
}

function hasGaragePremium() {
  return state.user?.role === "autonomous" && state.user.autonomousPlan === "premium";
}

function requireGaragePremium() {
  if (hasGaragePremium()) return true;
  showToast("Esta ferramenta está disponível no plano Premium.");
  return false;
}

function roleLabel(role) {
  const labels = {
    owner: "Dono do site",
    manager: "Administrador da oficina",
    reception: "Recepção",
    counter: "Balcão",
    cashier: "Caixa",
    warehouse: "Almoxarifado",
    employee: "Mecânico",
  };
  return labels[role] || role;
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => elements.toast.classList.remove("visible"), 2600);
}

function renderStats() {
  const inventoryTools = getVisibleInventoryTools();
  const totalValue = inventoryTools.reduce((sum, tool) => sum + Number(tool.price || 0), 0);
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recent = inventoryTools.filter((tool) => new Date(tool.createdAt) >= thirtyDaysAgo).length;

  elements.totalTools.textContent = inventoryTools.length;
  elements.totalValue.textContent = formatCurrency(totalValue);
  elements.recentTools.textContent = recent;
  elements.welcomeName.textContent = state.profile.name?.split(" ")[0] || "mecânico";
}

function updateCategoryFilter() {
  const selected = elements.categoryFilter.value;
  const categories = [...new Set(getVisibleInventoryTools().map((tool) => tool.category).filter(Boolean))].sort();

  elements.categoryFilter.replaceChildren();
  elements.categoryFilter.append(new Option("Todas as categorias", ""));
  categories.forEach((category) => elements.categoryFilter.append(new Option(category, category)));
  elements.categoryFilter.value = categories.includes(selected) ? selected : "";
}

function getVisibleInventoryTools() {
  const mechanicTools = isOperationalRole(state.user?.role)
    ? state.mechanicTools.flatMap((mechanic) => mechanic.tools || [])
    : [];
  return [...state.tools, ...mechanicTools];
}

function filterTools(tools) {
  const search = elements.searchInput.value.trim().toLocaleLowerCase("pt-BR");
  const category = elements.categoryFilter.value;
  return tools
    .filter((tool) => {
      const searchable = [tool.name, tool.brand, tool.model, tool.category, tool.serial, tool.notes]
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return (!search || searchable.includes(search)) && (!category || tool.category === category);
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function formatToolCount(count) {
  return count === 1 ? "1 item" : `${count} itens`;
}

function createToolCard(tool, options = {}) {
  const readOnly = Boolean(options.readOnly);
  const card = createElement("article", "tool-card");
  const photo = createElement("div", "tool-card-photo");

  if (tool.photo) {
    const image = document.createElement("img");
    image.src = tool.photo;
    image.alt = tool.name;
    photo.append(image);
  } else {
    photo.append(createElement("span", "", "🔧"));
  }

  const body = createElement("div", "tool-card-body");
  const top = createElement("div", "tool-card-top");
  const titleBlock = document.createElement("div");
  titleBlock.append(createElement("span", "category-chip", tool.category));
  titleBlock.append(createElement("h3", "", tool.name));

  const actions = createElement("div", "card-actions");
  if (!readOnly) {
    const editButton = createElement("button", "card-action", "Editar");
    editButton.type = "button";
    editButton.addEventListener("click", () => openToolModal(tool));
    const deleteButton = createElement("button", "card-action danger", "Excluir");
    deleteButton.type = "button";
    deleteButton.addEventListener("click", () => deleteTool(tool.id));
    actions.append(editButton, deleteButton);
  }
  top.append(titleBlock, actions);

  const brandModel = [tool.brand, tool.model].filter(Boolean).join(" · ") || "Marca e modelo não informados";
  const subtitle = createElement("p", "tool-card-subtitle", brandModel);
  const meta = createElement("div", "tool-card-meta");

  const dateMeta = document.createElement("div");
  dateMeta.append(createElement("span", "", "Aquisição"));
  dateMeta.append(createElement("strong", "", formatDate(tool.date)));

  const priceMeta = document.createElement("div");
  priceMeta.append(createElement("span", "", "Valor"));
  priceMeta.append(createElement("strong", "", tool.price ? formatCurrency(tool.price) : "Não informado"));

  meta.append(dateMeta, priceMeta);
  if (tool.serial) {
    const serialMeta = document.createElement("div");
    serialMeta.append(createElement("span", "", "Série"));
    serialMeta.append(createElement("strong", "", tool.serial));
    meta.append(serialMeta);
  }
  body.append(top, subtitle, meta);
  if (tool.notes) body.append(createElement("p", "tool-card-notes", tool.notes));
  card.append(photo, body);
  return card;
}

function renderTools() {
  const visibleTools = filterTools(state.tools);
  const isManager = isOperationalRole(state.user?.role);
  elements.inventoryTitle.textContent = isManager ? "Ferramentas da oficina" : "Minhas ferramentas";
  elements.inventorySubtitle.textContent = isManager
    ? "Cadastre aqui as ferramentas pertencentes à oficina."
    : "Consulte e mantenha seu inventário atualizado.";

  elements.toolsGrid.replaceChildren(...visibleTools.map(createToolCard));
  elements.emptyState.classList.toggle("visible", visibleTools.length === 0);

  const emptyTitle = elements.emptyState.querySelector("h3");
  const emptyText = elements.emptyState.querySelector("p");
  const isFiltered = Boolean(elements.searchInput.value.trim() || elements.categoryFilter.value);
  emptyTitle.textContent = isFiltered
    ? "Nenhuma ferramenta encontrada"
    : isManager
      ? "Nenhuma ferramenta da oficina cadastrada"
      : "Sua bancada digital começa aqui";
  emptyText.textContent = isFiltered
    ? "Tente buscar por outro nome ou remova os filtros."
    : isManager
      ? "Cadastre as ferramentas que pertencem à oficina neste espaço."
      : "Cadastre sua primeira ferramenta para começar a montar o inventário.";
  renderMechanicTools();
}

function renderMechanicTools() {
  const isManager = isOperationalRole(state.user?.role);
  elements.mechanicToolsSection.hidden = !isManager;
  if (!isManager) {
    elements.mechanicToolsList.replaceChildren();
    return;
  }

  if (!state.mechanicTools.length) {
    elements.mechanicToolsList.replaceChildren(
      createElement("p", "tool-card-subtitle", "Nenhum colaborador cadastrado ainda."),
    );
    return;
  }

  const hasActiveFilter = Boolean(elements.searchInput.value.trim() || elements.categoryFilter.value);
  elements.mechanicToolsList.replaceChildren(
    ...state.mechanicTools.map((mechanic) => {
      const filteredTools = filterTools(mechanic.tools || []);
      const details = document.createElement("details");
      details.className = "mechanic-tools-panel";
      details.open = hasActiveFilter && filteredTools.length > 0;

      const summary = document.createElement("summary");
      const title = document.createElement("span");
      title.append(createElement("strong", "", `Ferramentas de ${mechanic.name}`));
      title.append(createElement("small", "", mechanic.email));
      const count = createElement("span", "mechanic-tools-count", formatToolCount(filteredTools.length));
      summary.append(title, count);

      const content = createElement("div", "mechanic-tools-content");
      if (!filteredTools.length) {
        content.append(
          createElement(
            "p",
            "tool-card-subtitle",
            hasActiveFilter ? "Nenhuma ferramenta encontrada para este filtro." : "Nenhuma ferramenta cadastrada.",
          ),
        );
      } else {
        const grid = createElement("div", "tools-grid mechanic-tools-grid");
        grid.replaceChildren(...filteredTools.map((tool) => createToolCard(tool, { readOnly: true })));
        content.append(grid);
      }

      details.append(summary, content);
      return details;
    }),
  );
}

function renderAll() {
  renderStats();
  updateCategoryFilter();
  renderTools();
  renderServices();
}

function renderTvPanel() {
  elements.tvMechanic.value = state.tv.mechanic || "";
  elements.tvNotice.value = state.tv.notice || "";
  elements.tvHighlight.value = state.tv.highlight || "";
  elements.tvAudioMuted.checked = state.tv.audioMuted !== false;
  renderPlaylist();
}

function renderManagerTvPreview() {
  document.getElementById("managerTvMechanic").textContent = elements.tvMechanic.value.trim() || "—";
  document.getElementById("managerTvHighlight").textContent = elements.tvHighlight.value.trim();
  document.getElementById("managerTvNotice").textContent = elements.tvNotice.value.trim() || "Sem aviso cadastrado";
  document.getElementById("managerTvMute").textContent = elements.tvAudioMuted.checked ? "Sem som" : "Com som";
  const count = (state.tv.playlist || []).length;
  document.getElementById("managerTvMediaCount").textContent = `${count} mídia${count === 1 ? "" : "s"}`;
}

function renderPlaylist() {
  const items = state.tv.playlist || [];
  renderManagerTvPreview();
  if (!items.length) {
    elements.playlistList.replaceChildren(createElement("p", "tool-card-subtitle", "Nenhum vídeo adicionado ao painel."));
    return;
  }

  elements.playlistList.replaceChildren(
    ...items.map((item) => {
      const row = createElement("div", "playlist-item");
      row.append(createElement("span", "playlist-type", item.type === "youtube" ? "YouTube" : "Vídeo"));
      const info = document.createElement("div");
      info.append(createElement("strong", "", item.title || "Mídia sem título"));
      info.append(createElement("small", "", item.url));
      const remove = createElement("button", "playlist-remove", "Remover");
      remove.type = "button";
      remove.addEventListener("click", () => {
        state.tv.playlist = state.tv.playlist.filter((media) => media.id !== item.id);
        renderPlaylist();
      });
      row.append(info, remove);
      return row;
    }),
  );
}

function setupRoleUi() {
  const role = state.user?.role || "employee";
  for (const id of ["garageClose", "garageBackdrop"]) {
    document.getElementById(id).hidden = role !== "autonomous";
  }
  document.getElementById("garageTheme").hidden = !state.user;
  document.getElementById("garageBottomNav").hidden = !["autonomous", "employee"].includes(role);
  document.getElementById("garageNewService").hidden = role !== "autonomous";
  if (role !== "owner") state.teamMode = "list";
  document.querySelectorAll("[data-section]").forEach((button) => {
    const section = button.dataset.section;
    const managerSections = role === "manager"
      ? ["home", "management", "cashier", "inventory", "profile", "tv", "team", "security"]
      : role === "counter" ? ["home", "security"] : ["home", "inventory", "profile", "tv", "security"];
    const employeeSections = ["inventory", "attendance", "serviceHistory", "autonomousSales", "security"];
    const ownerSections = ["team", "security", "mechanicalTom", "apiUsage"];
    const visible =
      (role === "owner" && ownerSections.includes(section)) ||
      (isOperationalRole(role) && managerSections.includes(section)) ||
      (role === "employee" && employeeSections.includes(section)) ||
      (role === "cashier" && ["cashier", "security"].includes(section)) ||
      (role === "warehouse" && ["warehouse", "security"].includes(section)) ||
      (role === "autonomous" && ["mechanicalTom", "serviceHistory", "autonomousSales", "security"].includes(section)) ||
      (section === "vehicleLookup" && hasGaragePremium());
    button.hidden = !visible || (button.hasAttribute("data-owner-only") && role !== "owner");
    if (role !== "owner" && button.dataset.teamMode === "create") button.hidden = true;
  });
  document.querySelector("#autonomousApplicationsPanel").hidden = role !== "owner";
  document.getElementById("autonomousUsersPanel").hidden = role !== "owner";
  document.querySelector("#autonomousSponsorAdmin").hidden = role !== "owner";
  sponsorBanner.hidden = true;
  document.querySelector("#autonomousServicesPanel").hidden = role !== "autonomous";
  document.querySelector("#autonomousPlanLabel").textContent = state.user?.autonomousPlan === "premium"
    ? "Plano Premium"
    : "Plano grátis";
  document.querySelector("#autonomousHistorySearch").hidden = !["autonomous", "employee"].includes(role);
  document.querySelector('[data-section="attendance"]').style.order = role === "employee" ? "-1" : "";
  document.querySelector('[data-section="inventory"]').style.order = role === "employee" ? "1" : "";

  setOrganizationRegistrationFieldsVisible(role === "owner");
  elements.teamRoleField.hidden = role === "owner";
  elements.teamRole.value = "employee";
  elements.teamRole.querySelector('option[value="manager"]').hidden = role !== "owner";
  elements.topbarEyebrow.textContent =
    role === "owner" ? "GESTÃO DO SITE" : role === "warehouse" ? "ALMOXARIFADO" : role === "cashier" ? "CAIXA" : role === "counter" ? "BALCÃO" : isOperationalRole(role) ? "ADMINISTRAÇÃO DA OFICINA" : "PAINEL DO MECÂNICO";
  elements.teamFormTitle.textContent = role === "owner" ? "Cadastro direto de oficina e gestor" : "Cadastrar colaborador";
  elements.teamFormHelp.textContent =
    role === "owner"
      ? "Envie um convite ao cliente ou cadastre a oficina e o gestor diretamente."
      : "Escolha a função de cada colaborador para definir seu acesso.";
  elements.teamSubmitButton.textContent = role === "owner" ? "Cadastrar gestor" : "Cadastrar colaborador";
  elements.teamFormToggleButton.hidden = role === "owner";
  document.getElementById("generateManagerPassword").hidden = role !== "owner";
  setTeamFormCollapsed(role !== "owner");
  elements.teamNavLabel.textContent = role === "owner" ? "Clientes/Oficinas" : "Funcionários";
  document.getElementById("profileNavLabel").textContent = isOperationalRole(role) ? "Configurações da oficina" : "Meus dados";
  document.querySelector("#addToolButton").hidden = !["manager", "employee", "reception", "counter"].includes(role);
  document.querySelector("#reportButton").hidden = !isOperationalRole(role);
  document.querySelector("#sidebarReportButton").hidden = !isOperationalRole(role);
  document.querySelector(".sidebar-card").hidden = !isOperationalRole(role);
  elements.backupCard.hidden = !["owner", "manager"].includes(role);
  elements.backupDescription.textContent = role === "owner"
    ? "Baixe uma cópia completa das oficinas e configurações da plataforma."
    : "Baixe uma cópia dos colaboradores, serviços, ferramentas e configurações da sua oficina.";
  updateTeamLayout();
}

function setOrganizationRegistrationFieldsVisible(visible) {
  [
    elements.organizationField,
    elements.organizationLegalNameField,
    elements.organizationCnpjField,
    elements.organizationPhoneField,
    elements.organizationEmailField,
    elements.organizationAddressField,
    elements.organizationCityField,
    elements.organizationStateField,
    elements.organizationLogoField,
    elements.subscriptionPlanField,
  ].forEach((field) => {
    if (field) field.hidden = !visible;
  });
}

function setTeamFormCollapsed(collapsed) {
  if (!elements.teamForm || !elements.teamFormToggleButton) return;
  elements.teamForm.classList.toggle("is-collapsed", collapsed);
  elements.teamFormToggleButton.textContent = collapsed ? "Adicionar colaborador" : "Fechar";
  elements.teamFormToggleButton.setAttribute("aria-expanded", String(!collapsed));
}

function toggleTeamForm() {
  setTeamFormCollapsed(!elements.teamForm.classList.contains("is-collapsed"));
}

function renderTeam() {
  if (!elements.teamList) return;
  updateTeamLayout();
  if (state.user?.role === "owner") {
    const uniqueOffices = [...new Map(state.team.map((user) => [user.organizationId || user.id, user])).values()];
    document.getElementById("ownerActiveCount").textContent = String(uniqueOffices.filter((user) => user.organizationSubscription?.status === "active").length);
    document.getElementById("ownerExpiringCount").textContent = String(uniqueOffices.filter((user) => user.organizationSubscription?.expiringSoon).length);
    document.getElementById("ownerOfficeCount").textContent = String(uniqueOffices.length);
    const query = document.getElementById("ownerClientSearch").value.trim().toLocaleLowerCase("pt-BR");
    const selected = document.querySelector('[data-owner-filter][aria-pressed="true"]')?.dataset.ownerFilter || "all";
    const matches = (user) => {
      const status = user.organizationSubscription?.status;
      const fields = [user.name, user.email, user.organizationName, user.organizationLegalName, user.organizationCnpj, user.organizationCity];
      return (!query || fields.some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(query))) &&
        (selected === "all" || (selected === "active" ? status === "active" : status === "blocked"));
    };
    const pendingCards = (state.registrationInvites || [])
      .filter((invite) => invite.status === "submitted" && selected === "all" && (!query || Object.values(invite.submission || {}).some((value) => typeof value === "string" && value.toLocaleLowerCase("pt-BR").includes(query))))
      .map(createPendingInviteCard);
    const clientCards = state.team.filter(matches).map(createOwnerClientCard);
    const cards = [...pendingCards, ...clientCards];
    elements.teamListTitle.textContent = `Gestores cadastrados (${clientCards.length})`;
    elements.teamList.replaceChildren(...(cards.length
      ? cards
      : [createElement("p", "tool-card-subtitle", query || selected !== "all" ? "Nenhuma oficina encontrada para esses filtros." : "Nenhuma oficina cadastrada ainda.")]));
    return;
  }
  if (!state.team.length) {
    elements.teamList.replaceChildren(createElement("p", "tool-card-subtitle", "Nenhum usuário cadastrado ainda."));
    return;
  }
  elements.teamList.replaceChildren(
    ...state.team.map((user) => {
      const row = createElement("div", "team-row");
      const avatar = createElement("span", "account-avatar", user.name.charAt(0).toLocaleUpperCase("pt-BR"));
      const info = document.createElement("div");
      info.append(createElement("strong", "", user.name));
      info.append(createElement("small", "", `${user.email}${user.organizationName ? ` · ${user.organizationName}` : ""}`));
      const role = createElement("span", `playlist-type ${user.active === false ? "is-blocked" : ""}`, `${roleLabel(user.role)} · ${user.active === false ? "Desativado" : "Ativo"}`);
      const editButton = createElement("button", "playlist-remove", "Editar");
      editButton.type = "button";
      editButton.addEventListener("click", () => editTeamMember(user));
      const actions = createElement("div", "client-office-actions");
      actions.append(editButton);
      if (state.user?.role === "manager") {
        const toggleButton = createElement("button", user.active === false ? "button button-primary" : "button button-danger", user.active === false ? "Ativar" : "Desativar");
        toggleButton.type = "button";
        toggleButton.addEventListener("click", () => updateTeamMember(user, { active: user.active === false }));
        actions.append(toggleButton);
      }
      row.append(avatar, info, role, actions);
      return row;
    }),
  );
}

function createPendingInviteCard(invite) {
  const submission = invite.submission || {};
  const row = createElement("div", "client-office-card pending-office-card");
  const header = createElement("div", "client-office-header");
  const avatar = createElement("span", "account-avatar", submission.organizationName?.charAt(0).toLocaleUpperCase("pt-BR") || "P");
  if (submission.organizationLogo) {
    const logo = document.createElement("img");
    logo.src = submission.organizationLogo;
    logo.alt = `Logo ${submission.organizationName || "oficina"}`;
    avatar.classList.add("has-logo");
    avatar.replaceChildren(logo);
  }
  const info = document.createElement("div");
  info.append(createElement("strong", "", submission.organizationName || "Cadastro pendente"));
  info.append(createElement("small", "", `${submission.managerName || "Gestor"} · ${submission.managerEmail || ""}`));
  header.append(avatar, info, createElement("span", "subscription-chip is-pending", "Pendente"));

  const details = createElement("div", "client-office-details");
  details.append(
    createElement("span", "", `Razão social: ${submission.organizationLegalName || "Não informada"}`),
    createElement("span", "", `CNPJ: ${formatCnpj(submission.organizationCnpj) || "Não informado"}`),
    createElement("span", "", `Contato: ${[submission.organizationPhone, submission.organizationEmail].filter(Boolean).join(" · ") || "Não informado"}`),
    createElement("span", "", `Endereço: ${submission.organizationAddress || "Não informado"}`),
    createElement("span", "", `Cidade/UF: ${[submission.organizationCity, submission.organizationState].filter(Boolean).join("/") || "Não informado"}`),
    createElement("span", "", `Enviado em: ${formatDate(invite.submittedAt)}`),
  );

  const actions = createElement("div", "client-office-actions");
  const trialButton = createElement("button", "button button-secondary", "Liberar teste 7 dias");
  const monthlyButton = createElement("button", "button button-primary", "Liberar mensal");
  const annualButton = createElement("button", "button button-secondary", "Liberar anual");
  const rejectButton = createElement("button", "button button-danger", "Rejeitar");
  [
    [trialButton, "trial"],
    [monthlyButton, "monthly"],
    [annualButton, "annual"],
    [rejectButton, "reject"],
  ].forEach(([button, action]) => {
    button.type = "button";
    button.addEventListener("click", () => approveRegistrationInvite(invite.id, action));
  });
  actions.append(trialButton, monthlyButton, annualButton, rejectButton);
  row.append(header, details, actions);
  return row;
}

function updateTeamLayout() {
  const role = state.user?.role || "employee";
  const isOwner = role === "owner";
  if (!isOwner) state.teamMode = "list";
  const isCreateMode = isOwner && state.teamMode === "create";
  document.getElementById("ownerDashboard").hidden = !isOwner || isCreateMode;
  elements.teamForm.hidden = isOwner ? !isCreateMode : false;
  elements.ownerInviteBox.hidden = !isCreateMode;
  elements.ownerInviteBox.classList.toggle("is-active", isCreateMode);
  elements.teamPanels.hidden = isOwner ? isCreateMode : false;
  elements.teamPanels.classList.toggle("owner-client-mode", isOwner);
  elements.managerAttendancePanel.hidden = isOwner;
  elements.teamTitle.textContent = isOwner
    ? isCreateMode ? "Cadastrar gestor" : "Clientes/Oficinas"
    : "Colaboradores e fila";
  elements.teamSubtitle.textContent = isOwner
    ? isCreateMode
      ? "Escolha como cadastrar a oficina e seu gestor."
      : "Gerencie oficinas, planos de assinatura e acesso dos gestores."
    : "Cadastre colaboradores e acompanhe a ordem de chegada.";
  elements.teamListTitle.textContent = isOwner ? "Gestores cadastrados" : "Colaboradores cadastrados";
}

function planLabel(plan) {
  if (plan === "trial") return "Teste 7 dias";
  return plan === "annual" ? "Anual" : "Mensal";
}

function statusLabel(status) {
  if (status === "expired") return "Vencido";
  if (status === "blocked") return "Bloqueado";
  return "Liberado";
}

function formatDate(value) {
  if (!value) return "Sem vencimento";
  return new Date(value).toLocaleDateString("pt-BR");
}

function onlyDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

function formatCnpj(value) {
  const digits = onlyDigits(value);
  if (digits.length !== 14) return digits;
  return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
}

function createOwnerClientCard(user) {
  const subscription = user.organizationSubscription || {};
  const row = createElement("div", "client-office-card");
  const header = createElement("div", "client-office-header");
  const avatar = createElement("span", "account-avatar", (user.organizationName || user.name || "O").charAt(0).toLocaleUpperCase("pt-BR"));
  if (user.organizationLogo) {
    const logo = document.createElement("img");
    logo.src = user.organizationLogo;
    logo.alt = `Logo ${user.organizationName || user.name}`;
    avatar.classList.add("has-logo");
    avatar.replaceChildren(logo);
  }
  const info = document.createElement("div");
  const heading = createElement("strong", "owner-client-name", user.name || "Gestor");
  heading.append(createElement("span", "owner-client-office", ` · ${user.organizationName || "Oficina sem nome"}`));
  info.append(heading, createElement("small", "", user.email || ""));
  const statusClass = subscription.status === "active" ? "is-active" : "is-blocked";
  const status = createElement("span", `subscription-chip ${statusClass}`, statusLabel(subscription.status));
  header.append(avatar, info, status);

  const details = createElement("div", "client-office-details");
  for (const [label, value] of [
    ["CNPJ", formatCnpj(user.organizationCnpj) || "Não informado"],
    ["CONTATO", user.organizationPhone || user.organizationEmail || "Não informado"],
    ["CIDADE/UF", [user.organizationCity, user.organizationState].filter(Boolean).join("/") || "Não informado"],
    ["PLANO", planLabel(subscription.plan)], ["VENCE EM", formatDate(subscription.expiresAt)],
  ]) {
    const field = createElement("span", "owner-client-detail");
    field.append(createElement("small", "", label), createElement("strong", "", value));
    details.append(field);
  }
  if (subscription.expiringSoon) {
    const warning = subscription.daysRemaining === 0
      ? "Vence hoje"
      : `Faltam ${subscription.daysRemaining} dia${subscription.daysRemaining === 1 ? "" : "s"}`;
    details.append(createElement("span", "subscription-warning", warning));
  }
  if (subscription.retentionUntil) {
    details.append(createElement("span", "", `Dados protegidos até: ${formatDate(subscription.retentionUntil)}`));
  }

  const actions = createElement("div", "client-office-actions");
  const planSelect = document.createElement("select");
  planSelect.className = "subscription-plan-select";
  planSelect.setAttribute("aria-label", `Plano da oficina ${user.organizationName}`);
  planSelect.append(new Option("Plano mensal", "monthly"), new Option("Plano anual", "annual"));
  planSelect.value = subscription.plan === "annual" ? "annual" : "monthly";
  const releaseButton = createElement("button", "button button-secondary", "Ativar plano");
  const renewButton = createElement("button", "button button-primary", "Renovar");
  const blockButton = createElement("button", "button button-danger", "Bloquear");
  const editButton = createElement("button", "button button-secondary", "Editar gestor");
  const exportButton = createElement("button", "button button-secondary", "Exportar dados");
  [releaseButton, renewButton, blockButton].forEach((button) => {
    button.type = "button";
  });
  editButton.type = "button";
  exportButton.type = "button";
  releaseButton.addEventListener("click", () => updateOrganizationSubscription(user.organizationId, "activate", planSelect.value));
  renewButton.addEventListener("click", () => updateOrganizationSubscription(user.organizationId, "renew", planSelect.value));
  blockButton.addEventListener("click", () => updateOrganizationSubscription(user.organizationId, "block"));
  editButton.addEventListener("click", () => editTeamMember(user));
  exportButton.addEventListener("click", () => exportOrganization(user, exportButton));
  const accountActions = createElement("div", "owner-action-group");
  accountActions.append(createElement("span", "owner-action-label", "CONTA:"), editButton, exportButton, blockButton);
  const subscriptionActions = createElement("div", "owner-action-group owner-subscription-actions");
  subscriptionActions.append(createElement("span", "owner-action-label", "ASSINATURA:"), planSelect, releaseButton, renewButton);
  actions.append(accountActions, subscriptionActions);
  if (subscription.canDelete) {
    const deleteButton = createElement("button", "button button-danger", "Excluir dados");
    deleteButton.type = "button";
    deleteButton.addEventListener("click", () => deleteOrganization(user));
    accountActions.append(deleteButton);
  }

  row.append(header, details, actions);
  return row;
}

async function updateTeamMember(user, changes) {
  try {
    const body = {
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active !== false,
      organizationName: user.organizationName,
      organizationLegalName: user.organizationLegalName,
      organizationPhone: user.organizationPhone,
      organizationEmail: user.organizationEmail,
      organizationAddress: user.organizationAddress,
      organizationCity: user.organizationCity,
      organizationState: user.organizationState,
      ...changes,
    };
    const data = await api(`/api/team/${user.id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    state.team = data.users || state.team.map((item) => (item.id === user.id ? data.user : item));
    renderTeam();
    showToast("Cadastro atualizado.");
    return true;
  } catch (error) {
    showToast(error.message);
    return false;
  }
}

function editTeamMember(user) {
  if (state.user?.role === "owner") {
    openOwnerManagerEditor(user);
    return;
  }
  const name = window.prompt("Nome", user.name);
  if (name === null) return;
  const email = window.prompt("E-mail/login", user.email);
  if (email === null) return;
  let role = user.role;
  if (state.user?.role === "manager") {
    const roleInput = window.prompt("Função: employee para Mecânico, reception para Recepção, counter para Balcão, cashier para Caixa ou warehouse para Almoxarifado", user.role);
    if (roleInput === null) return;
    role = ["employee", "reception", "counter", "cashier", "warehouse"].includes(roleInput) ? roleInput : user.role;
  }
  const password = window.prompt("Nova senha (opcional, deixe em branco para manter)", "");
  if (password === null) return;
  const changes = {
    name: name.trim(),
    email: email.trim(),
    role,
    active: user.active !== false,
  };
  if (password.trim()) changes.password = password.trim();
  if (state.user?.role === "owner") {
    const organizationName = window.prompt("Nome da oficina", user.organizationName || "");
    if (organizationName === null) return;
    changes.organizationName = organizationName.trim();
  }
  updateTeamMember(user, changes);
}

function openOwnerManagerEditor(user) {
  const dialog = document.createElement("dialog");
  dialog.className = "account-email-dialog owner-manager-dialog";
  dialog.setAttribute("aria-labelledby", "ownerManagerEditTitle");
  const form = document.createElement("form");
  const header = document.createElement("header");
  const title = createElement("h2", "", `Editar gestor · ${user.organizationName || "Oficina"}`);
  title.id = "ownerManagerEditTitle";
  const close = createElement("button", "", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Fechar");
  close.addEventListener("click", () => dialog.close());
  header.append(title, close);
  const grid = createElement("div", "form-grid");
  const fields = [
    ["name", "Nome do gestor", user.name, "text"], ["organizationName", "Nome da oficina", user.organizationName, "text"],
    ["email", "E-mail de login", user.email, "email"], ["organizationPhone", "Telefone / WhatsApp", user.organizationPhone, "tel"],
    ["organizationCity", "Cidade", user.organizationCity, "text"], ["organizationState", "UF", user.organizationState, "text"],
    ["password", "Nova senha (opcional)", "", "password"],
  ];
  for (const [name, labelText, value, type] of fields) {
    const label = createElement("label", "field", labelText);
    const input = document.createElement("input");
    input.name = name; input.type = type; input.value = value || "";
    input.required = ["name", "organizationName", "email"].includes(name);
    if (name === "password") { input.minLength = 8; input.autocomplete = "new-password"; }
    if (name === "organizationState") input.maxLength = 2;
    label.append(input); grid.append(label);
  }
  const cnpj = createElement("p", "service-meta", `CNPJ: ${formatCnpj(user.organizationCnpj) || "Não informado"}`);
  const actions = createElement("div", "form-footer");
  const cancel = createElement("button", "button button-secondary", "Cancelar"); cancel.type = "button";
  cancel.addEventListener("click", () => dialog.close());
  const save = createElement("button", "button button-primary", "Salvar alterações"); save.type = "submit";
  actions.append(cancel, save); form.append(header, grid, cnpj, actions); dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  form.addEventListener("submit", async (event) => {
    event.preventDefault(); save.disabled = true;
    const changes = Object.fromEntries(new FormData(form));
    if (!changes.password) delete changes.password;
    const saved = await updateTeamMember(user, changes);
    if (saved) dialog.close(); else save.disabled = false;
  });
  dialog.showModal();
}

function renderAttendanceList(container) {
  const queue = state.attendance.queue || [];
  if (!queue.length) {
    container.replaceChildren(createElement("p", "tool-card-subtitle", container === elements.employeeAttendanceList ? "Ninguém marcou presença ainda. Ao marcar chegada, sua posição aparece aqui." : "Ninguém marcou presença ainda."));
    return;
  }
  container.replaceChildren(
    ...queue.map((entry, index) => {
      const row = createElement("div", "attendance-row");
      const isMine = entry.userId === state.user?.id;
      row.classList.toggle("is-mine", isMine && container === elements.employeeAttendanceList);
      row.append(createElement("span", "attendance-position", `${index + 1}º`));
      const info = document.createElement("div");
      info.append(createElement("strong", "", `${entry.name}${isMine && container === elements.employeeAttendanceList ? " (Você)" : ""}`));
      const arrivedAt = entry.arrivedAt || entry.checkedInAt;
      const returnedText = entry.lastReturnedAt
        ? ` · Retornou à fila ${new Date(entry.lastReturnedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
        : "";
      info.append(createElement("small", "", `Chegou às ${new Date(arrivedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}${returnedText}`));
      row.append(info);
      if (container === elements.employeeAttendanceList && isMine && index === 0) row.append(createElement("span", "attendance-next", "Na vez"));
      return row;
    }),
  );
}

function renderAttendance() {
  renderAttendanceList(elements.managerAttendanceList);
  renderAttendanceList(elements.employeeAttendanceList);
  const mine = state.attendance.mine;
  const queue = state.attendance.queue || [];
  const position = queue.findIndex((entry) => entry.userId === state.user?.id);
  const arrivedAt = mine?.arrivedAt || mine?.checkedInAt;
  const time = arrivedAt ? new Date(arrivedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  document.getElementById("attendanceQueueCount").textContent = String(queue.length);
  document.getElementById("attendanceBadge").textContent = mine ? "EM EXPEDIENTE" : "FORA DE EXPEDIENTE";
  document.getElementById("attendanceReady").hidden = !mine;
  document.querySelector("#attendanceSection .attendance-hero").classList.toggle("is-present", Boolean(mine));
  elements.attendanceStatusText.textContent = mine
    ? `${time ? `Check-in às ${time}. ` : ""}${position >= 0 ? `Você é o ${position + 1}º na fila da oficina.` : "Você está presente na oficina."}`
    : "Marque sua chegada para entrar automaticamente na fila de atendimento.";
  elements.checkInButton.textContent = mine ? "Encerrar expediente" : "Marcar presença";
  elements.checkInButton.classList.toggle("button-primary", !mine);
  elements.checkInButton.classList.toggle("button-secondary", Boolean(mine));
  elements.checkInButton.hidden = false;
  elements.checkOutButton.hidden = true;
}

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function serviceStatusLabel(status) {
  const labels = {
    pending: "Aguardando aceite",
    running: "Em execução",
    paused: "Pausado",
    approval_paused: "Pausado para aprovação",
    approval_granted: "Aprovado pelo cliente",
    rejected: "Rejeitado",
    finished: "Finalizado",
  };
  return labels[status] || status;
}

function renderServices(options = {}) {
  renderAvailableMechanics();
  renderActiveServices();
  renderPlateSearchResults();
  renderEmployeeServices(options);
  renderServiceHistory();
}

function hasServiceDraft(card) {
  return [...card.querySelectorAll("form")].some((form) =>
    form.contains(document.activeElement) || form.dataset.submitting === "true" ||
    [...form.querySelectorAll("input, textarea")].some((field) =>
      field.type === "file" ? field.files.length > 0 : field.value !== field.defaultValue,
    ),
  );
}

function renderAvailableMechanics() {
  if (!elements.availableMechanicsList) return;
  const queue = state.services.availableMechanics || [];
  document.getElementById("availableMechanicsCount").textContent = String(queue.length);
  const selected = elements.dispatchMechanic.value;
  elements.dispatchMechanic.replaceChildren(new Option("Selecione pela ordem da fila", ""));
  queue.forEach((mechanic, index) => {
    elements.dispatchMechanic.append(new Option(`${index + 1}. ${mechanic.name}`, mechanic.userId));
  });
  if (selected && !queue.some((mechanic) => mechanic.userId === selected)) {
    const option = new Option("Mecânico selecionado indisponível", selected);
    option.disabled = true;
    elements.dispatchMechanic.append(option);
  }
  elements.dispatchMechanic.value = selected;

  if (!queue.length) {
    elements.availableMechanicsList.replaceChildren(
      createElement("p", "tool-card-subtitle", "Nenhum mecânico disponível na fila agora."),
    );
    return;
  }

  elements.availableMechanicsList.replaceChildren(
    ...queue.map((mechanic, index) => {
      const row = createElement("div", "attendance-row");
      row.classList.toggle("manager-selected", mechanic.userId === selected);
      row.append(createElement("span", "attendance-position", String(index + 1)));
      const info = document.createElement("div");
      info.append(createElement("strong", "", mechanic.name));
      info.append(
        createElement(
          "small",
          "",
          `Chegou às ${new Date(mechanic.arrivedAt || mechanic.checkedInAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}${
            mechanic.lastReturnedAt
              ? ` · Retornou ${new Date(mechanic.lastReturnedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
              : ""
          }`,
        ),
      );
      row.append(info);
      if (isOperationalRole(state.user?.role)) {
        const choose = createElement("button", "button button-secondary manager-choose-mechanic", "Despachar");
        choose.type = "button";
        choose.addEventListener("click", () => {
          elements.dispatchMechanic.value = mechanic.userId;
          renderAvailableMechanics();
          elements.dispatchTitle.focus();
        });
        row.append(choose);
      }
      return row;
    }),
  );
}

function createServiceSummary(service) {
  const item = createElement("article", "service-item");
  const top = createElement("div", "service-item-top");
  const title = document.createElement("div");
  title.append(createElement("strong", "", service.title));
  title.append(createElement("small", "", `${service.mechanicName} · ${formatDateTime(service.createdAt)}`));
  top.append(title, createElement("span", `service-status ${service.status}`, serviceStatusLabel(service.status)));
  item.append(top);
  if (service.customerName) item.append(createElement("small", "service-meta", `Cliente: ${service.customerName}`));
  if (service.notes) item.append(createElement("p", "", service.notes));
  if (service.plate || service.mileage) {
    item.append(createElement("small", "service-meta", `Placa ${service.plate || "-"} · Km ${service.mileage || "-"}`));
  }
  if (service.acceptance?.vehicleOwnerName) {
    item.append(createElement("small", "service-meta", `Proprietário: ${service.acceptance.vehicleOwnerName}`));
  }
  if (service.approvedAt) {
    item.append(createElement("small", "service-meta", `Última aprovação em ${formatDateTime(service.approvedAt)}`));
  }
  if (Number.isInteger(service.chargedAmountCents)) {
    item.append(createElement("small", "service-meta", `Valor cobrado: ${formatCurrency(service.chargedAmountCents / 100)}`));
  }
  if (service.serviceItems?.length) item.append(createServiceItemsList(service.serviceItems));
  if (service.vehicle?.brand || service.vehicle?.model || service.vehicle?.year || service.vehicle?.color) {
    item.append(createElement("small", "service-meta", [
      service.vehicle.brand,
      service.vehicle.model,
      service.vehicle.year,
      service.vehicle.color,
    ].filter(Boolean).join(" · ")));
  }
  if (service.vehicle?.technicalDetails) {
    item.append(createVehicleTechnicalDetails(service.vehicle.technicalDetails));
  }
  return item;
}

function createServiceItemsList(items) {
  const list = createElement("ul", "service-meta");
  for (const item of items) {
    list.append(createElement("li", "", `${item.description} · ${formatCurrency(item.amountCents / 100)}`));
  }
  return list;
}

function createVehicleTechnicalDetails(data, homolog = false) {
  const panel = document.createElement("details");
  panel.append(createElement("summary", "", homolog ? "Ficha do veículo (dados fictícios)" : "Ficha do veículo"));
  const list = createElement("ul", "vehicle-technical-list");
  const appendFields = (fields, path = []) => {
    for (const [key, value] of Object.entries(fields)) {
      const label = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
      const fieldPath = [...path, label];
      if (value && typeof value === "object") {
        appendFields(value, fieldPath);
      } else if (value !== null && value !== "") {
        const text = typeof value === "boolean" ? (value ? "Sim" : "Não") : String(value);
        list.append(createElement("li", "", `${fieldPath.join(" › ")}: ${text}`));
      }
    }
  };
  appendFields(data);
  panel.append(list);
  return panel;
}

function createServicePhotoToggle(src, label) {
  const wrapper = createElement("div", "service-photo-toggle");
  const button = createElement("button", "service-photo-thumb", label);
  button.type = "button";
  button.setAttribute("aria-expanded", "false");
  const image = document.createElement("img");
  image.className = "service-photo";
  image.alt = label;
  image.hidden = true;
  image.addEventListener("error", () => {
    image.removeAttribute("src");
    image.hidden = true;
    button.textContent = "Tentar abrir foto novamente";
    button.setAttribute("aria-expanded", "false");
  });
  button.addEventListener("click", () => {
    const expanded = image.hidden;
    image.hidden = !expanded;
    if (expanded && !image.hasAttribute("src")) image.src = src;
    button.textContent = expanded ? "Ocultar foto" : label;
    button.setAttribute("aria-expanded", String(expanded));
  });
  wrapper.append(button, image);
  return wrapper;
}

function createWhatsAppShare(service, button = createElement("button", "button button-secondary", "Compartilhar no WhatsApp")) {
  const plate = normalizePlate(service.plate);
  const vehicle = service.vehicle || {};
  const identification = [vehicle.brand, vehicle.model, vehicle.year, vehicle.color].filter(Boolean).join(" · ");
  const text = [`Serviço: ${service.title}`, `Placa: ${service.plate}`, `Quilometragem: ${service.mileage} km`,
    identification && `Veículo: ${identification}`].filter(Boolean).join("\n");
  const photos = [[service.platePhoto, "placa"], [service.dashboardPhoto, "painel-km"]].filter(([image]) => image);
  button.type = "button";
  const fallback = document.createElement("div");
  fallback.hidden = true;
  const message = createElement("a", "button button-secondary", "Abrir mensagem no WhatsApp");
  message.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  message.target = "_blank";
  message.rel = "noopener noreferrer";
  const shareAgain = createElement("button", "button button-secondary", "Compartilhar fotos e mensagem");
  shareAgain.type = "button";
  shareAgain.hidden = true;
  fallback.append(message, shareAgain);
  if (photos.length) {
    fallback.append(createElement("p", "service-meta", "Baixe as fotos para anexar à mesma conversa."));
    for (const [image, prefix] of photos) {
      const link = createElement("a", "button button-secondary", prefix === "placa" ? "Baixar foto da placa" : "Baixar foto do painel");
      link.href = image;
      link.download = `${prefix}-${plate}`;
      fallback.append(link);
    }
  }

  let files;
  async function sharePhotos() {
    button.disabled = shareAgain.disabled = true;
    try {
      if (photos.length && navigator.share && navigator.canShare) {
        files ||= await Promise.all(photos.map(async ([image, prefix]) => {
          const inline = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([a-z0-9+/=]+)$/i.exec(image);
          let blob;
          if (inline) {
            const bytes = Uint8Array.from(atob(inline[2]), (character) => character.charCodeAt(0));
            blob = new Blob([bytes], { type: inline[1].replace("image/jpg", "image/jpeg") });
          } else {
            const response = await fetch(image, { cache: "no-store" });
            if (!response.ok) throw new Error("Não foi possível carregar a foto.");
            blob = await response.blob();
          }
          const extension = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1] || "jpg";
          return new File([blob], `${prefix}-${plate}.${extension}`, { type: blob.type });
        }));
        if (navigator.canShare({ files })) {
          shareAgain.hidden = false;
          await navigator.share({ text, files });
          return;
        }
      }
    } catch (error) {
      if (error.name === "AbortError") return;
      if (!files) showToast(error.message);
    } finally {
      button.disabled = shareAgain.disabled = false;
    }
    fallback.hidden = false;
    (shareAgain.hidden ? message : shareAgain).focus();
  }
  button.addEventListener("click", sharePhotos);
  shareAgain.addEventListener("click", sharePhotos);
  return { button, fallback };
}

function renderActiveServices() {
  if (!elements.activeServicesList) return;
  const services = state.services.active || [];
  document.getElementById("activeServicesCount").textContent = String(services.length);
  if (!services.length) {
    elements.activeServicesList.replaceChildren(
      createElement("p", "tool-card-subtitle", "Nenhum serviço em execução no momento."),
    );
    return;
  }
  elements.activeServicesList.replaceChildren(...services.map((service) => {
    const card = createServiceSummary(service);
    if (service.status === "approval_paused" && service.managerId === state.user?.id) {
      const button = createElement("button", "button button-primary", "Aprovado");
      button.type = "button";
      button.addEventListener("click", () => approveService(service.id, button));
      card.append(button);
    }
    return card;
  }));
}

function normalizePlate(value) {
  return String(value || "").replace(/[^a-z0-9]/gi, "").toLocaleUpperCase("pt-BR");
}

function createPlateSearchResult(service) {
  const card = createServiceSummary(service);
  card.classList.add("service-history-card");
  const closedAt = service.finishedAt || service.rejectedAt || service.acceptedAt || service.createdAt;
  if (closedAt) {
    card.append(createElement("small", "service-meta", `Última atualização: ${formatDateTime(closedAt)}`));
  }
  if (service.rejectionReason) {
    card.append(createElement("p", "service-history-note", `Motivo da rejeição: ${service.rejectionReason}`));
  }
  if (service.dashboardPhoto) {
    const label = service.acceptance?.acceptedAt
      ? `Foto do painel no aceite · ${formatDateTime(service.acceptance.acceptedAt)}`
      : "Foto do painel no aceite";
    card.append(createServicePhotoToggle(service.dashboardPhoto, label));
  }
  appendServiceUpdates(card, service);
  return card;
}

function renderPlateRecords(results, query) {
  if (!query) {
    elements.plateSearchResults.replaceChildren(
      createElement("p", "tool-card-subtitle", "Digite uma placa para pesquisar nos serviços da oficina."),
    );
    return;
  }
  if (!results.length) {
    elements.plateSearchResults.replaceChildren(createElement("p", "tool-card-subtitle", "Nenhum serviço encontrado para essa placa."));
    return;
  }
  elements.plateSearchResults.replaceChildren(...results.map(createPlateSearchResult));
}

function renderPlateSearchResults() {
  return plateSearchPager.load();
}

function createServiceRecordsPager(list, input, render, requiresPlate = false) {
  const section = list.closest(".page-section");
  const controls = list.nextElementSibling;
  const previous = controls.querySelector("[data-records-previous]");
  const next = controls.querySelector("[data-records-next]");
  const indicator = controls.querySelector("[data-records-page]");
  const status = controls.parentElement.querySelector("[data-records-status]");
  const retry = controls.parentElement.querySelector("[data-records-retry]");
  let page = 1;
  let query = "";
  let loaded = "";
  let request;
  let searchTimer;

  function reset() {
    clearTimeout(searchTimer);
    request?.controller.abort();
    request = null;
    page = 1;
    query = "";
    loaded = "";
    controls.hidden = retry.hidden = true;
    status.textContent = "";
    list.replaceChildren();
  }

  function load(target = page, force = false) {
    const user = state.user;
    if (!user || !section.classList.contains("active")) return;
    if (requiresPlate ? !isOperationalRole(user.role) : !["employee", "autonomous"].includes(user.role)) return;
    const search = input ? input.value.trim() : "";
    if (query !== search) {
      query = search;
      target = 1;
    }
    if (requiresPlate && !normalizePlate(query)) {
      request?.controller.abort();
      request = null;
      loaded = "";
      controls.hidden = retry.hidden = true;
      status.textContent = "";
      render([], "");
      return;
    }
    const key = JSON.stringify([user.id, query, target]);
    if (!force && request?.key === key) return request.promise;
    request?.controller.abort();
    const controller = new AbortController();
    const selectedQuery = query;
    retry.hidden = true;
    if (!loaded) status.textContent = "Carregando serviços…";
    const promise = (async () => {
      try {
        const params = new URLSearchParams({ q: selectedQuery, page: String(target) });
        const result = await api(`/api/services/records?${params}`, { signal: controller.signal });
        if (request?.controller !== controller || user !== state.user) return;
        const snapshot = JSON.stringify([selectedQuery, result.services]);
        if (loaded !== snapshot) {
          render(result.services, selectedQuery);
          loaded = snapshot;
        }
        page = result.page;
        indicator.textContent = `Página ${page} de ${result.pageCount}`;
        previous.disabled = page <= 1;
        next.disabled = page >= result.pageCount;
        controls.hidden = result.pageCount <= 1;
        status.textContent = "";
      } catch (error) {
        if (request?.controller !== controller || user !== state.user || error.name === "AbortError") return;
        status.textContent = "Não foi possível carregar os serviços.";
        retry.hidden = false;
      } finally {
        if (request?.controller === controller) request = null;
      }
    })();
    request = { key, controller, promise };
    return promise;
  }

  input?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    request?.controller.abort();
    request = null;
    searchTimer = setTimeout(() => load(1), 220);
  });
  previous.addEventListener("click", () => load(page - 1));
  next.addEventListener("click", () => load(page + 1));
  retry.addEventListener("click", () => load());
  return { load, reset };
}

function addAndroidWebCamera(form) {
  if (!/android/i.test(navigator.userAgent)) return;
  const labels = {
    platePhoto: "Tirar foto da placa",
    dashboardPhoto: "Tirar foto do painel",
  };
  for (const picker of form.querySelectorAll('input[type="file"]')) {
    const field = picker.closest(".field");
    const label = labels[picker.name];
    if (!field || !label) continue;
    const options = createElement("div", "service-photo-input-inline");
    const button = createElement("button", "service-photo-camera");
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/>
      <circle cx="12" cy="13" r="3"/>
    </svg>`;
    field.replaceWith(options);
    options.append(field, button, createServiceCamera(picker, button));
  }
}

function createServiceCamera(picker, button) {
  const camera = document.createElement("input");
  camera.type = "file";
  camera.accept = picker.accept;
  camera.setAttribute("capture", "environment");
  camera.hidden = true;
  button.type = "button";
  button.addEventListener("click", () => {
    camera.value = "";
    camera.click();
  });
  camera.addEventListener("change", () => {
    if (!camera.files.length) return;
    picker.files = camera.files;
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  });
  return camera;
}

function createPendingServiceCard(service) {
  const card = service ? createServiceSummary(service) : document.createElement("div");
  card.classList.add("service-pending-card");
  const form = createElement("form", "service-response-form");
  form.dataset.serviceId = service?.id || "";
  if (!service) {
    form.dataset.startRequestId = crypto.randomUUID();
    form.autocomplete = "off";
  }
  form.innerHTML = `
    <label class="field">
      <span>Placa do veículo</span>
      <input name="plate" type="text" placeholder="ABC-1234 ou ABC1D23" autocapitalize="characters" spellcheck="false" required />
    </label>
    <div class="service-actions">
      <button class="button button-secondary" type="button" data-lookup-vehicle>Pesquisar informações do veículo</button>
      <small class="service-meta" data-vehicle-status>Preencha manualmente se a consulta não retornar dados.</small>
    </div>
    <div data-vehicle-details hidden></div>
    <label class="field">
      <span>Nome do proprietário (opcional)</span>
      <input name="vehicleOwnerName" type="text" maxlength="120" autocomplete="off" />
    </label>
    <label class="field">
      <span>Marca</span>
      <input name="vehicleBrand" type="text" placeholder="Ex.: Volkswagen" />
    </label>
    <label class="field">
      <span>Modelo</span>
      <input name="vehicleModel" type="text" placeholder="Ex.: Gol" />
    </label>
    <label class="field">
      <span>Ano</span>
      <input name="vehicleYear" type="text" placeholder="Ex.: 2020" />
    </label>
    <label class="field">
      <span>Cor</span>
      <input name="vehicleColor" type="text" placeholder="Ex.: Branco" />
    </label>
    <label class="field">
      <span>Quilometragem${service ? "" : " (opcional)"}</span>
      <input name="mileage" type="number" min="0" placeholder="Ex.: 85420" ${service ? "required" : ""} />
    </label>
    ${service ? "" : `<label class="field"><span>Foto da placa (obrigatória)</span>
      <input name="platePhoto" type="file" accept="image/*" required /></label>`}
    <label class="field">
      <span>Foto do painel em funcionamento</span>
      <input name="dashboardPhoto" type="file" accept="image/*" required />
    </label>
    ${service ? `<label class="field">
      <span>Motivo da rejeição</span>
      <textarea name="rejectionReason" rows="3" placeholder="Para rejeitar, preencha apenas o motivo"></textarea>
    </label>` : ""}
    <div class="service-actions">
      <button class="button button-primary" type="submit">${service ? "Aceitar serviço" : "Salvar e iniciar serviço"}</button>
      ${service
        ? '<button class="button button-secondary" type="button" data-reject-service>Rejeitar</button>'
        : '<button class="button button-secondary" type="button" data-cancel-service>Cancelar</button>'}
    </div>
    <p class="service-submit-status" data-service-submit-status role="status" hidden></p>
  `;
  addAndroidWebCamera(form);
  if (service?.plate) form.elements.plate.value = service.plate;
  const submitStatus = form.querySelector("[data-service-submit-status]");
  form.addEventListener("invalid", (event) => {
    const label = event.target.closest(".field")?.querySelector("span");
    if (event.target === form.querySelector(":invalid")) {
      submitStatus.hidden = false;
      submitStatus.classList.add("is-error");
      submitStatus.textContent = `Confira o campo ${label?.textContent || "obrigatório"}.`;
    }
  }, true);
  form.addEventListener("submit", (event) => acceptService(event, service?.id));
  form.querySelector("[data-lookup-vehicle]").addEventListener("click", () => lookupVehicleForForm(form));
  form.elements.plate.addEventListener("input", () => {
    const details = form.querySelector("[data-vehicle-details]");
    details.replaceChildren();
    details.hidden = true;
    form.querySelector("[data-vehicle-status]").textContent = "Pesquise pela placa ou preencha os dados manualmente.";
    delete form.dataset.vehicleSource;
  });
  form.querySelector("[data-reject-service]")?.addEventListener("click", () => rejectService(form, service.id));
  form.querySelector("[data-cancel-service]")?.addEventListener("click", () => {
    if (form.dataset.submitting === "true") return;
    const hasDraft = [...new FormData(form).values()].some((value) =>
      typeof value === "string" ? value.trim() !== "" : Boolean(value.name));
    if (hasDraft && !window.confirm("Descartar os dados e as fotos deste rascunho?")) return;
    resetAutonomousServiceForm();
    document.getElementById("openAutonomousService").focus();
  });
  if (service && state.user?.role === "employee") {
    const details = document.createElement("details");
    details.className = "employee-service-accept";
    const summary = createElement("summary", "button", "Iniciar atendimento agora");
    details.append(summary, form);
    card.append(details);
  } else {
    card.append(form);
  }
  return card;
}

function createRunningServiceCard(service) {
  const card = createServiceSummary(service);
  if (service.status === "paused") {
    card.append(createElement("p", "", "Serviço pausado ao encerrar expediente. Marque presença e toque em retomar para continuar."));
    card.append(createResumeServiceActions(service));
    return card;
  }
  if (service.status === "approval_paused") {
    card.append(createElement("p", "", "Serviço pausado aguardando aprovação. Você voltou para o fim da fila."));
    return card;
  }
  if (service.status === "approval_granted") {
    card.append(createElement("p", "", "O cliente aprovou o serviço. Retome quando estiver pronto."));
    card.append(createResumeServiceActions(service));
    return card;
  }
  const autonomous = state.user?.role === "autonomous";
  card.classList.add("garage-order-details");
  const photos = createElement("div", "garage-order-photos");
  if (service.dashboardPhoto) photos.append(createServicePhotoToggle(service.dashboardPhoto, "Foto do painel"));
  if (autonomous && service.platePhoto) photos.append(createServicePhotoToggle(service.platePhoto, "Foto da placa"));
  if (photos.childElementCount) card.append(photos);
  appendServiceUpdates(card, service);
  card.append(createServiceUpdateForm(service));
  if (autonomous) {
    const button = createElement("button", "button button-secondary garage-order-share", "Compartilhar no WhatsApp");
    const share = createWhatsAppShare(service, button);
    const sharePanel = createElement("div", "garage-order-share-panel");
    sharePanel.append(share.button, share.fallback);
    card.append(sharePanel);
    return createCompactRunningService(service, card, createAutonomousFinishForm(service));
  }
  const finishForm = createElement("form", "service-response-form");
  finishForm.innerHTML = `
    <label class="field"><span>Valor cobrado (R$, opcional)</span>
      <input name="chargedAmount" type="text" inputmode="decimal" maxlength="12" placeholder="Ex.: 150,00" />
    </label>
    <div class="service-actions">
      <button class="button button-primary" type="submit">Encerrar serviço</button>
    </div>
  `;
  finishForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.submitter;
    if (button.disabled) return;
    button.disabled = true;
    try {
      await finishService(service.id, { chargedAmount: finishForm.elements.chargedAmount.value.trim() });
    } finally {
      button.disabled = false;
    }
  });
  const approvalPauseButton = createElement("button", "button button-secondary", "Pausa para aprovação");
  approvalPauseButton.type = "button";
  approvalPauseButton.addEventListener("click", () => pauseServiceForApproval(service.id));
  finishForm.querySelector(".service-actions").append(approvalPauseButton);
  card.append(finishForm);
  return createCompactRunningService(service, card);
}

function createCompactRunningService(service, card, finishPanel) {
  const compact = createElement("article", "garage-running-card");
  const heading = createElement("div", "garage-running-heading");
  if (service.plate) {
    const plate = createElement("span", "garage-running-plate");
    plate.append(createElement("span", "", "BRASIL"), createElement("strong", "", service.plate));
    heading.append(plate);
  }
  const main = createElement("div", "garage-running-vehicle");
  const vehicle = [service.vehicle?.brand, service.vehicle?.model, service.vehicle?.year].filter(Boolean).join(" ");
  const mileage = service.mileage ? `${service.mileage} km` : "";
  main.append(createElement("strong", "", vehicle || service.title));
  const subtitle = [service.acceptance?.vehicleOwnerName, service.vehicle?.color, mileage].filter(Boolean).join(" · ");
  if (subtitle) main.append(createElement("small", "service-meta", subtitle));
  heading.append(main);
  if (state.user?.role === "autonomous") {
    const remove = createHistoryAction("Excluir ordem", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/></svg>`, "garage-running-delete");
    remove.setAttribute("aria-label", `Excluir ordem de serviço ${service.plate || service.title}`);
    remove.addEventListener("click", async () => {
      if (remove.disabled || !window.confirm(`Excluir definitivamente a ordem ${service.plate || service.title}? Os dados e as fotos desta ordem serão apagados.`)) return;
      const user = state.user;
      remove.disabled = true;
      try {
        await api(`/api/services/${encodeURIComponent(service.id)}/open`, { method: "DELETE", body: JSON.stringify({}) });
        if (state.user !== user) return;
        state.services.mine = state.services.mine.filter((item) => item.id !== service.id);
        renderEmployeeServices({ replaceServiceId: service.id });
        showToast("Ordem de serviço excluída.");
        void refreshServices();
      } catch (error) {
        if (state.user === user) {
          showToast(error.message);
          if ([404, 409].includes(error.status)) void refreshServices();
        }
      } finally { remove.disabled = false; }
    });
    heading.append(remove);
  }
  const started = service.timeLog?.startedAt || service.acceptedAt || service.createdAt;
  const details = createElement("details", "garage-running-details");
  const summary = createElement("summary", "");
  summary.append(createElement("span", "", "Detalhes da ordem"));
  if (started) summary.append(createElement("time", "", `Desde ${formatDateTime(started)}`));
  details.append(summary, card);
  if (!finishPanel) {
    finishPanel = createElement("button", "button button-primary garage-running-finish", "Concluir");
    finishPanel.type = "button";
    finishPanel.addEventListener("click", () => {
      details.open = true;
      card.querySelector('[name="chargedAmount"]').focus();
    });
  }
  compact.append(heading, finishPanel, details);
  return compact;
}

function addAutonomousServiceItems(form, items) {
  const editor = document.createElement("div");
  editor.className = "service-item-editor";
  editor.innerHTML = `
    <div data-service-items></div>
    <button class="button button-secondary" type="button" data-add-service-item>Adicionar outro serviço</button>
    <p aria-live="polite" data-service-total></p>
  `;
  form.append(editor);
  const rows = editor.querySelector("[data-service-items]");
  const total = editor.querySelector("[data-service-total]");
  const readItems = () => [...rows.children].map((row) => ({
    description: row.querySelector('[name="description"]').value.trim(),
    amount: row.querySelector('[name="amount"]').value.trim(),
  }));
  function updateTotal() {
    let cents = 0;
    for (const { amount } of readItems()) {
      if (/^\d{1,9}(?:[.,]\d{1,2})?$/.test(amount)) cents += Math.round(Number(amount.replace(",", ".")) * 100);
    }
    total.textContent = `Total: ${formatCurrency(cents / 100)}`;
    for (const button of rows.querySelectorAll("[data-remove-service-item]")) button.hidden = rows.children.length === 1;
  }
  function addItem({ description = "", amountCents } = {}) {
    const row = createElement("div", "form-grid");
    row.innerHTML = `
      <div class="service-item-description">
        <label class="field"><span>Serviço realizado</span>
          <input name="description" maxlength="140" placeholder="Ex.: Troca de amortecedores traseiros"
            autocomplete="off" required />
        </label>
      </div>
      <label class="field"><span>Valor (R$)</span>
        <input name="amount" type="text" inputmode="decimal" maxlength="12" pattern="[0-9]{1,9}([.,][0-9]{1,2})?"
          placeholder="Ex.: 150,00" required />
      </label>
      <button class="button button-secondary field-wide" type="button" data-remove-service-item>Remover item</button>
    `;
    const input = row.querySelector('[name="description"]');
    const amount = row.querySelector('[name="amount"]');
    input.defaultValue = description;
    if (Number.isSafeInteger(amountCents)) amount.defaultValue = (amountCents / 100).toFixed(2).replace(".", ",");
    row.querySelector("[data-remove-service-item]").addEventListener("click", () => {
      if (rows.children.length === 1) return;
      row.remove();
      updateTotal();
    });
    rows.append(row);
    updateTotal();
    return input;
  }
  items.forEach((item) => addItem(item));
  rows.addEventListener("input", updateTotal);
  editor.querySelector("[data-add-service-item]").addEventListener("click", () => addItem().focus());
  return readItems;
}

function createAutonomousFinishForm(service) {
  const wrapper = document.createElement("div");
  wrapper.dataset.autonomousFinish = "";
  const open = createElement("button", "button button-primary garage-running-finish", "Concluir");
  open.type = "button";
  const panel = document.createElement("div");
  panel.id = `finish-${service.id}`;
  panel.hidden = true;
  open.setAttribute("aria-expanded", "false");
  open.setAttribute("aria-controls", panel.id);
  const form = createElement("form", "service-response-form");
  const readItems = addAutonomousServiceItems(form, [{ description: service.title === "Atendimento" ? "" : service.title }]);
  const button = createElement("button", "button button-primary", "Salvar e encerrar");
  button.type = "submit";
  form.append(createElement("p", "service-finish-warning", "Confira se o valor e o serviço estão corretos antes de encerrar."), button);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const serviceItems = readItems();
    if (serviceItems.some(({ description }) => !description)) {
      showToast("Informe a descrição de todos os serviços.");
      return;
    }
    button.disabled = true;
    try {
      await finishService(service.id, { serviceItems });
    } finally {
      button.disabled = false;
    }
  });
  open.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    open.setAttribute("aria-expanded", String(!panel.hidden));
    open.textContent = panel.hidden ? "Concluir" : "Voltar";
    if (!panel.hidden) form.querySelector('[name="description"]').focus();
  });
  panel.append(form);
  wrapper.append(open, panel);
  return wrapper;
}

function createResumeServiceActions(service) {
  const actions = createElement("div", "service-actions");
  const resumeButton = createElement("button", "button button-primary", "Retomar serviço");
  resumeButton.type = "button";
  resumeButton.disabled = !state.attendance.mine;
  resumeButton.addEventListener("click", () => resumeService(service.id));
  actions.append(resumeButton);
  if (!state.attendance.mine) {
    actions.append(createElement("small", "service-meta", "Marque presença primeiro para liberar o botão."));
  }
  return actions;
}

function appendServiceUpdates(card, service) {
  const updates = service.mechanicUpdates || [];
  if (!updates.length) return;
  const list = createElement("div", "service-updates");
  list.append(createElement("strong", "", "Fotos e observações"));
  updates.forEach((update) => {
    const item = createElement("div", "service-update-item");
    item.append(createElement("small", "", formatDateTime(update.createdAt)));
    if (update.observation) item.append(createElement("p", "", update.observation));
    if (update.photo) {
      item.append(createServicePhotoToggle(update.photo, "Ver foto adicionada"));
    }
    list.append(item);
  });
  card.append(list);
}

function createServiceUpdateForm(service) {
  const form = createElement("form", "service-update-form");
  form.dataset.serviceId = service.id;
  form.innerHTML = `
    <label class="field">
      <span>Observações do serviço</span>
      <textarea name="observation" rows="3" placeholder="Ex.: Cliente autorizou troca, peça aguardando, teste realizado..."></textarea>
    </label>
    <div class="garage-order-attachment">
      <div class="garage-order-attachment-heading">
        <strong>Adicionar foto do serviço</strong>
        <small aria-live="polite" data-photo-count></small>
      </div>
      <div class="garage-order-photo-actions">
        <button class="button button-secondary" type="button" data-photo-camera>Tirar foto</button>
        <button class="button button-secondary" type="button" data-photo-picker>Anexar</button>
      </div>
      <small class="garage-order-photo-name" data-photo-name hidden></small>
      <input name="photo" type="file" accept="image/*" hidden />
    </div>
    <div class="service-actions">
      <button class="button button-primary garage-order-save" type="submit">Salvar observação e foto</button>
    </div>
  `;
  const picker = form.elements.photo;
  picker.after(createServiceCamera(picker, form.querySelector("[data-photo-camera]")));
  form.querySelector("[data-photo-picker]").addEventListener("click", () => picker.click());
  const name = form.querySelector("[data-photo-name]");
  const savedCount = (service.mechanicUpdates || []).filter((update) => update.photo).length;
  form.querySelector("[data-photo-count]").textContent = savedCount === 1 ? "1 foto anexada" : `${savedCount} fotos anexadas`;
  picker.addEventListener("change", () => {
    const file = picker.files[0];
    name.hidden = !file;
    name.textContent = file ? `Foto selecionada: ${file.name}` : "";
  });
  form.addEventListener("submit", (event) => submitServiceUpdate(event, service.id));
  return form;
}

const serviceCardSnapshots = new WeakMap();

function renderEmployeeServices({ replaceServiceId, preserveFinishForm = false } = {}) {
  const autonomous = state.user?.role === "autonomous";
  const list = autonomous ? document.querySelector("#autonomousServicesList") : elements.employeeServicesList;
  if (!list) return;
  const services = state.services.mine || [];
  if (autonomous) document.querySelector("#garageServiceCount").textContent = String(services.length);
  else if (state.user?.role === "employee") document.getElementById("employeeServiceCount").textContent = String(services.length);
  const cards = new Map([...list.children].filter((node) => node.dataset.serviceId).map((node) => [node.dataset.serviceId, node]));
  list.querySelector(":scope > .tool-card-subtitle")?.remove();
  for (const service of [...services].reverse()) {
    const current = cards.get(service.id);
    cards.delete(service.id);
    const snapshot = JSON.stringify([service, Boolean(state.attendance.mine)]);
    const keepDraft = current && service.id !== replaceServiceId && hasServiceDraft(current);
    if (keepDraft) {
      if (current.dataset.serviceStatus !== service.status && !current.querySelector("[data-service-draft-notice]")) {
        const notice = createElement("p", "service-meta", `Status atualizado: ${serviceStatusLabel(service.status)}. Seus dados digitados foram preservados.`);
        notice.dataset.serviceDraftNotice = "";
        current.prepend(notice);
      }
      continue;
    }
    if (current && service.id !== replaceServiceId && serviceCardSnapshots.get(current) === snapshot) continue;
    const card = service.status === "pending" ? createPendingServiceCard(service) : createRunningServiceCard(service);
    const acceptDetails = card.querySelector(".employee-service-accept");
    if (acceptDetails) acceptDetails.open = Boolean(current?.querySelector(".employee-service-accept[open]"));
    const details = card.querySelector(".garage-running-details");
    if (details) details.open = Boolean(current?.querySelector(".garage-running-details[open]"));
    if (preserveFinishForm && service.id === replaceServiceId) {
      const draft = current?.querySelector("[data-autonomous-finish]");
      if (draft) card.querySelector("[data-autonomous-finish]")?.replaceWith(draft);
    }
    card.dataset.serviceId = service.id;
    card.dataset.serviceStatus = service.status;
    serviceCardSnapshots.set(card, snapshot);
    if (current) current.replaceWith(card);
    else list.prepend(card);
  }
  for (const [id, card] of cards) {
    if (id === replaceServiceId || !hasServiceDraft(card)) {
      card.remove();
    } else if (!card.querySelector("[data-service-draft-notice]")) {
      const notice = createElement("p", "service-meta", "O serviço saiu da lista. Os dados que você digitou continuam neste formulário.");
      notice.dataset.serviceDraftNotice = "";
      card.prepend(notice);
    }
  }
  if (!list.children.length) {
    if (autonomous) {
      const empty = createElement("div", "tool-card-subtitle garage-empty");
      empty.append(document.getElementById("garageEmptyCar").content.cloneNode(true),
        createElement("strong", "", "Nenhum serviço em andamento"),
        createElement("span", "", "Toque em Iniciar serviço para abrir uma ordem."));
      list.append(empty);
    } else {
      list.append(createElement("p", "tool-card-subtitle", "Nenhum serviço enviado para você agora."));
    }
  }
}

function openServiceHistoryEditor(service) {
  const user = state.user;
  const dialog = document.getElementById("serviceHistoryEditor");
  const form = createElement("form", "service-response-form");
  form.innerHTML = `
    <label class="field">Nome do proprietário (opcional)<input name="vehicleOwnerName" maxlength="120" /></label>
    <label class="field">Quilometragem (opcional)<input name="mileage" inputmode="numeric" pattern="[0-9]+" maxlength="20" /></label>
    <label class="field">Observações da ordem<textarea name="notes" maxlength="500" rows="2"></textarea></label>
  `;
  form.elements.vehicleOwnerName.value = service.acceptance?.vehicleOwnerName || "";
  form.elements.mileage.value = service.mileage || "";
  form.elements.notes.value = service.notes || "";
  const items = service.serviceItems?.length ? service.serviceItems : [
    { description: service.title, amountCents: service.chargedAmountCents },
  ];
  const readItems = addAutonomousServiceItems(form, items);
  const status = createElement("p", "service-submit-status is-error");
  status.setAttribute("role", "status");
  const submit = createElement("button", "button button-primary", "Salvar alterações");
  submit.type = "submit";
  form.append(status, submit);
  const close = dialog.querySelector("[data-close-history-editor]");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = close.disabled = true;
    status.textContent = "";
    try {
      const services = await api(`/api/services/${service.id}/history`, {
        method: "PATCH",
        body: JSON.stringify({
          historyEditVersion: service.historyEditVersion,
          serviceItems: readItems(),
          vehicleOwnerName: form.elements.vehicleOwnerName.value,
          mileage: form.elements.mileage.value,
          notes: form.elements.notes.value,
        }),
      });
      if (state.user !== user) return;
      setServicesFromPayload(services);
      dialog.close();
      await serviceHistoryPager.load(undefined, true);
      elements.serviceHistoryList.querySelector(`[data-service-id="${CSS.escape(service.id)}"] summary`)?.focus();
      showToast("Serviço atualizado.");
    } catch (error) {
      if (state.user !== user) return;
      status.textContent = error.message;
      if (error.status === 409) void refreshServices();
    } finally {
      submit.disabled = close.disabled = false;
    }
  });
  dialog.querySelector("[data-history-editor-body]").replaceChildren(form);
  dialog.showModal();
}

function createHistoryAction(label, icon, className = "") {
  const button = createElement("button", `garage-history-action ${className}`.trim());
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.title = label;
  button.innerHTML = icon;
  return button;
}

function createServicePdfShare(service, button) {
  const url = `/api/services/${encodeURIComponent(service.id)}/pdf`;
  const fallback = createElement("div", "garage-history-share-options");
  fallback.hidden = true;
  const download = createElement("a", "button button-secondary", "Baixar PDF");
  download.href = url;
  const shareAgain = createElement("button", "button button-primary", "Compartilhar PDF");
  shareAgain.type = "button";
  shareAgain.hidden = true;
  fallback.append(shareAgain, download);

  let file;
  async function sharePdf() {
    if (!navigator.share || !navigator.canShare) {
      download.click();
      return;
    }
    button.disabled = shareAgain.disabled = true;
    fallback.hidden = true;
    try {
      if (!file) {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok || !response.headers.get("Content-Type")?.startsWith("application/pdf")) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.error || "Não foi possível gerar o PDF do serviço.");
        }
        const filename = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") || "")?.[1] || "ordem-de-servico.pdf";
        file = new File([await response.blob()], filename, { type: "application/pdf" });
      }
      const files = [file];
      if (!navigator.canShare({ files })) {
        download.click();
        return;
      }
      if (navigator.userActivation?.isActive !== false) {
        await navigator.share({ files });
        return;
      }
      shareAgain.hidden = false;
    } catch (error) {
      if (error.name === "AbortError") return;
      shareAgain.hidden = !file;
      if (!file) showToast(error.message);
    } finally {
      button.disabled = shareAgain.disabled = false;
    }
    fallback.hidden = false;
    (shareAgain.hidden ? download : shareAgain).focus();
  }
  button.addEventListener("click", sharePdf);
  shareAgain.addEventListener("click", sharePdf);
  return fallback;
}

function createHistoryControls(service) {
  const controls = createElement("div", "garage-history-controls");
  const photos = createElement("div", "garage-history-photos");
  if (service.dashboardPhoto) {
    photos.append(createServicePhotoToggle(service.dashboardPhoto, `Ver foto do painel ${service.plate || ""}`.trim()));
  }
  if (service.platePhoto) photos.append(createServicePhotoToggle(service.platePhoto, "Ver foto da placa"));
  const actions = createElement("div", "garage-history-actions");
  if (service.status === "finished") {
    const edit = createHistoryAction("Editar serviço", `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m15 5 4 4M4 20l1-5L16.5 3.5a2.8 2.8 0 0 1 4 4L9 19Z"/>
      </svg>`);
    edit.setAttribute("aria-haspopup", "dialog");
    edit.addEventListener("click", () => openServiceHistoryEditor(service));
    actions.append(edit);
  }
  const finished = service.status === "finished";
  const whatsapp = createHistoryAction(finished ? "Compartilhar serviço em PDF" : "Compartilhar no WhatsApp", `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21a9 9 0 1 0-7.9-4.7L3 21l4.8-1.1A9 9 0 0 0 12 21Z"/>
      <path fill="currentColor" stroke="none" d="M8.8 7.4c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.9 2.1c.1.3 0 .5-.2.7l-.7.7a6 6 0 0 0 2.8 2.8l.7-.9c.2-.2.4-.3.7-.2l2 .9c.3.1.4.3.4.6-.1.9-.8 1.7-1.8 1.9-1 .2-2.5-.3-4.4-1.8C8.9 12.8 7.8 11 7.8 9.7c0-.9.4-1.8 1-2.3Z"/>
    </svg>`, "garage-history-action-whatsapp");
  const fallback = finished ? createServicePdfShare(service, whatsapp) : createWhatsAppShare(service, whatsapp).fallback;
  fallback.classList.add("garage-history-share-options");
  actions.append(whatsapp);
  controls.append(photos, actions, fallback);
  return controls;
}

function createServiceHistoryCard(service) {
  const card = createServiceSummary(service);
  card.classList.add("service-history-card");
  if (state.user?.role === "autonomous") {
    card.append(createHistoryControls(service));
  } else if (service.dashboardPhoto) {
    card.append(createServicePhotoToggle(service.dashboardPhoto, `Ver foto do painel ${service.plate || ""}`.trim()));
  }
  appendServiceUpdates(card, service);
  if (service.rejectionReason) {
    card.append(createElement("p", "service-history-note", `Motivo da rejeição: ${service.rejectionReason}`));
  }
  const closedAt = service.finishedAt || service.rejectedAt;
  if (closedAt) {
    card.append(createElement("small", "service-meta", `Registrado em ${formatDateTime(closedAt)}`));
  }
  return card;
}

const deletingHistoryServices = new Set();

async function deleteHistoryService(service, button) {
  const user = state.user;
  if (deletingHistoryServices.has(service.id) || user?.role !== "autonomous") return;
  const label = service.plate ? `${service.title} (${service.plate})` : service.title;
  if (!window.confirm(`Excluir definitivamente a ordem "${label}"? Os dados e as fotos desta ordem serão apagados.`)) return;
  deletingHistoryServices.add(service.id);
  button.disabled = true;
  const hadFocus = document.activeElement === button;
  try {
    await api(`/api/services/${encodeURIComponent(service.id)}/history`, {
      method: "DELETE",
      body: JSON.stringify({ historyEditVersion: service.historyEditVersion }),
    });
    if (state.user !== user) return;
    await serviceHistoryPager.load(undefined, true);
    if (hadFocus && document.activeElement === document.body) {
      const next = elements.serviceHistoryList.querySelector("summary") || document.getElementById("autonomousHistoryPlate");
      next.focus({ preventScroll: true });
    }
    showToast("Ordem de serviço excluída.");
  } catch (error) {
    if (state.user !== user) return;
    showToast(error.message);
    if ([404, 409].includes(error.status)) void refreshServices();
  } finally {
    deletingHistoryServices.delete(service.id);
    button.disabled = false;
    const current = elements.serviceHistoryList.querySelector(`[data-delete-order="${CSS.escape(service.id)}"]`);
    if (current) current.disabled = false;
  }
}

function renderServiceHistory() {
  return serviceHistoryPager.load();
}

function renderHistoryRecords(history, query) {
  if (!elements.serviceHistoryList) return;
  const autonomous = state.user?.role === "autonomous";
  if (!history.length) {
    elements.serviceHistoryList.replaceChildren(
      createElement("p", "tool-card-subtitle", query ? "Nenhum serviço encontrado para essa busca." : "Nenhum serviço finalizado ou rejeitado ainda."),
    );
    return;
  }
  const open = new Set(Array.from(elements.serviceHistoryList.querySelectorAll("details.garage-history-row[open]"),
    (item) => item.dataset.serviceId));
  elements.serviceHistoryList.replaceChildren(...history.map((service) => {
    const card = createServiceHistoryCard(service);
    if (!autonomous) return card;
    const row = createElement("details", "garage-history-row");
    row.dataset.serviceId = service.id;
    row.open = open.has(service.id);
    const summary = createElement("summary", "garage-history-summary");
    const main = createElement("div", "garage-record-main");
    const vehicle = [service.vehicle?.brand, service.vehicle?.model].filter(Boolean).join(" ");
    const heading = createElement("div", "garage-record-heading");
    if (service.plate) heading.append(createElement("span", "garage-plate-label", service.plate));
    heading.append(createElement("strong", "", vehicle || service.title));
    const subtitle = [service.acceptance?.vehicleOwnerName, vehicle && service.title].filter(Boolean).join(" · ");
    main.append(heading);
    if (subtitle) main.append(createElement("small", "service-meta", subtitle));
    main.append(createElement("small", "service-meta", formatDateTime(service.finishedAt || service.rejectedAt)));
    const hasAmount = Number.isInteger(service.chargedAmountCents);
    summary.append(main, createElement("strong", hasAmount ? "garage-record-amount" : "service-meta",
      hasAmount ? formatCurrency(service.chargedAmountCents / 100) : serviceStatusLabel(service.status)));
    row.append(summary, card);
    const entry = createElement("div", "garage-history-entry");
    const remove = createHistoryAction("Excluir ordem", `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>
      </svg>`, "garage-history-action-delete");
    remove.dataset.deleteOrder = service.id;
    remove.disabled = deletingHistoryServices.has(service.id);
    remove.setAttribute("aria-label", `Excluir ordem de serviço ${service.title}${service.plate ? ` (${service.plate})` : ""}`);
    remove.addEventListener("click", () => deleteHistoryService(service, remove));
    entry.append(row, remove);
    return entry;
  }));
}

function setGarageSalesFilter(open) {
  document.getElementById("garageSalesFilter").setAttribute("aria-expanded", String(open));
  document.getElementById("autonomousSalesForm").hidden = !open;
}

const salesCalendar = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
});
let salesSearch;

const ticketDialog = document.getElementById("salesTicketDialog");
const ticketButton = document.getElementById("garageSalesTicketButton");
const ticketUnits = {
  day: ["dia", "dias"],
  service: ["serviço", "serviços"],
  week: ["semana", "semanas"],
  month: ["mês", "meses"],
};
let ticketReport;

function resetSalesTickets() {
  ticketReport = null;
  ticketDialog.close();
  ticketButton.disabled = true;
  document.getElementById("garageSalesTicket").textContent = "—";
  document.getElementById("garageSalesCount").textContent = "";
  for (const id of ["ticketAverage", "ticketFormula", "salesTicketPeriod"]) {
    document.getElementById(id).textContent = "";
  }
}

const ticketMoney = cents => formatCurrency(cents / 100);
const ticketMonthName = day => new Date(day + "T12:00:00Z").toLocaleString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");
function ticketCategory(service) {
  const text = (service.serviceItems?.[0]?.description || service.title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const [pattern, name] of [[/suspens|coxim|amortec/, "Suspensão"], [/alinha|balance|pneu|camber/, "Rodas"], [/freio|pastilha|disco/, "Freios"], [/oleo|filtro/, "Óleo e filtros"], [/motor|injec|vela/, "Motor"], [/eletric|bateria|alternador/, "Elétrica"]]) {
    if (pattern.test(text)) return name;
  }
  return "Outros";
}
function drawTicketAnalytics(unit, data) {
  const report = ticketReport;
  const money = ticketMoney;
  const analytics = document.getElementById("ticketAnalytics");
  const columns = document.getElementById("ticketColumns");
  const stats = document.getElementById("ticketStats");
  const badge = document.getElementById("ticketComparison");
  columns.replaceChildren();
  stats.replaceChildren();
  badge.hidden = true;
  let rows = data.rows.slice().reverse().map(row => ({...row, label: row.day.slice(-2), detail: formatCalendarDate(row.day)}));
  let average = data.averageCents;
  let title = "Evolução diária (" + rows.length + " dias com vendas)";
  if (unit === "service") {
    title = "Ticket médio por categoria de serviço";
    document.getElementById("ticketAverageLabel").textContent = "Ticket por ordem";
    const categories = new Map();
    for (const service of report.services) {
      if (!service.chargedAmountCents) continue;
      const label = ticketCategory(service);
      const row = categories.get(label) || { label, detail: label, cents: 0, count: 0 };
      row.cents += service.chargedAmountCents;
      row.count++;
      categories.set(label, row);
    }
    rows = Array.from(categories.values(), row => ({...row, cents: Math.round(row.cents / row.count)}));
  } else if (unit === "week") {
    title = "Faturamento por semana";
    rows.forEach((row,i) => {row.label = "Sem " + (i+1);row.detail = "Semana de " + row.detail;});
  } else if (unit === "month") {
    const history = [...report.services, ...(report.history || [])].filter(s => s.finishedOn >= report.startMonth);
    const monthly = groupSalesTickets(history,"month");
    average = monthly.averageCents;
    rows = monthly.rows.slice().reverse().map(row => ({...row,label:ticketMonthName(row.day),detail:ticketMonthName(row.day)+" "+row.day.slice(0,4)}));
    title = report.history ? "Comparativo dos últimos 6 meses" : "Faturamento mensal";
    document.getElementById("ticketAverage").textContent = average === null ? "—" : money(average);
    if(rows.length) document.getElementById("ticketFormula").textContent = money(rows.reduce((a,r)=>a+r.cents,0))+" ÷ "+rows.length+" mês(es) com vendas";
  }
  const prior = report.history?.filter(s=>s.finishedOn.slice(0,7)===report.previousMonth);
  if(prior?.length && average !== null){
    const reference=groupSalesTickets(prior,unit).averageCents;
    if(reference>0){
      const change=(average/reference-1)*100;
      badge.textContent=change.toLocaleString("pt-BR",{signDisplay:"always",maximumFractionDigits:1})+"% vs. "+ticketMonthName(report.previousMonth+"-01");
      badge.hidden=false;
    }
  }
  analytics.hidden = !rows.length;
  document.getElementById("ticketNote").textContent = "Ordens sem faturamento ficam fora da média.";
  if (!rows.length) return;
  document.getElementById("ticketPlotTitle").textContent = title;
  const high=rows.reduce((a,b)=>a.cents>=b.cents?a:b), low=rows.reduce((a,b)=>a.cents<=b.cents?a:b);
  const count=rows.reduce((a,b)=>a+b.count,0);
  const select=row=>{document.getElementById("ticketPoint").textContent=(row===high?"Pico · ":"")+row.detail+"　 "+money(row.cents)+" · "+row.count+" OS";};
  columns.style.setProperty("--average-position",(average/high.cents*100)+"%");
  for (const row of rows){
    const bar=createElement("button",row===high?"peak":"","");
    bar.type="button";
    bar.style.setProperty("--height",(row.cents/high.cents*100)+"%");
    bar.append(createElement("i"),createElement("small","",row.label));
    bar.setAttribute("aria-label",row.detail+" · "+money(row.cents)+" · "+row.count+" OS");
    for(const event of ["focus","pointerenter","click"]) bar.addEventListener(event,()=>select(row));
    columns.append(bar);
  }
  select(high);
  for (const [label,value,detail] of [["Maior",money(high.cents),high.detail],["Menor",money(low.cents),low.detail],[unit==="service"?"Volume":"Ordens",count+" OS",unit==="service"?rows.length+" categorias":(count/rows.length).toLocaleString("pt-BR",{maximumFractionDigits:1})+" por "+ticketUnits[unit][0]]]){
    const card=createElement("div");
    card.append(createElement("small","",label),createElement("strong","",value),createElement("small","",detail));
    stats.append(card);
  }
}
async function loadTicketComparison(report) {
  if(report.history || report.loading) return;
  report.loading=true;
  const end=new Date(report.from+"T12:00:00Z");
  end.setUTCDate(end.getUTCDate()-1);
  const start=report.startMonth < report.previousMonth+"-01" ? report.startMonth : report.previousMonth+"-01";
  try {
    const result=await api("/api/services/sales?"+new URLSearchParams({from:start,to:end.toISOString().slice(0,10)}),{cache:"no-store"});
    if(ticketReport!==report)return;
    report.history=result.services;
    if(ticketDialog.open)showTicketChart(ticketDialog.querySelector('[aria-pressed="true"]').dataset.ticketUnit);
  } catch { /* O resumo do período continua disponível. */ }
  finally {report.loading=false;}
}
document.getElementById("ticketFull").addEventListener("click",()=>{ticketDialog.close();document.getElementById("autonomousSalesResults").focus();document.getElementById("autonomousSalesResults").scrollIntoView({block:"start"});});

function showTicketChart(unit) {
  if (!ticketReport) return;
  for (const option of ticketDialog.querySelectorAll("[data-ticket-unit]")) {
    option.setAttribute("aria-pressed", String(option.dataset.ticketUnit === unit));
  }
  const data = unit === "day" ? ticketReport.daily : groupSalesTickets(ticketReport.services, unit);
  const size = data.divisor;
  const [one, many] = ticketUnits[unit];
  const divisor = `${size} ${size === 1 ? one : many}${unit === "service" ? "" : " com vendas"}`;
  document.getElementById("ticketAverageLabel").textContent = `Média por ${one}`;
  document.getElementById("ticketAverage").textContent = size ? formatCurrency(data.averageCents / 100) : "—";
  document.getElementById("ticketFormula").textContent = size
    ? `${formatCurrency(ticketReport.totalCents / 100)} ÷ ${divisor}`
    : "Nenhuma ordem com valor diferente de zero neste período.";
  drawTicketAnalytics(unit,data);
}

ticketButton.addEventListener("click", () => {
  if (!ticketReport) return;
  document.getElementById("salesTicketPeriod").textContent = document.getElementById("garageSalesPeriod").textContent;
  showTicketChart("day");
  ticketDialog.showModal();
  void loadTicketComparison(ticketReport);
  ticketDialog.scrollTop = 0;
});
document.getElementById("salesTicketClose").addEventListener("click", () => ticketDialog.close());
for (const option of ticketDialog.querySelectorAll("[data-ticket-unit]")) {
  option.addEventListener("click", () => showTicketChart(option.dataset.ticketUnit));
}

function currentSalesPeriod(now = new Date()) {
  const { year, month, day } = Object.fromEntries(salesCalendar.formatToParts(now).map(({ type, value }) => [type, value]));
  return { from: `${year}-${month}-01`, to: `${year}-${month}-${day}` };
}

function searchCurrentSalesPeriod(form, { from, to } = currentSalesPeriod()) {
  form.elements.from.value = from;
  form.elements.to.value = to;
  form.dataset.salesDefaultDate = to;
  form.requestSubmit();
}

function refreshCurrentSalesPeriod() {
  if (document.hidden || !document.getElementById("autonomousSalesSection").classList.contains("active")) return;
  const form = document.getElementById("autonomousSalesForm");
  const lastDefault = form.dataset.salesDefaultDate;
  if (!lastDefault || form.elements.to.value !== lastDefault
    || form.elements.from.value !== `${lastDefault.slice(0, 7)}-01`
    || (form.contains(document.activeElement) && document.activeElement.type === "date")) return;
  const now = currentSalesPeriod();
  if (now.to !== lastDefault) searchCurrentSalesPeriod(form, now);
}

async function searchAutonomousSales(event) {
  event.preventDefault();
  const user = state.user;
  const form = event.currentTarget;
  const results = document.querySelector("#autonomousSalesResults");
  const button = form.querySelector("button");
  const from = form.elements.from.value;
  const to = form.elements.to.value;
  salesSearch?.abort();
  salesSearch = null;
  resetSalesTickets();
  document.getElementById("garageSalesRevenue").textContent = "—";
  if (from > to) {
    results.replaceChildren(createElement("p", "form-error", "A data inicial precisa ser anterior ou igual à data final."));
    button.disabled = false;
    return;
  }
  const search = new AbortController();
  salesSearch = search;
  results.replaceChildren(createElement("p", "service-meta", "Buscando serviços finalizados…"));
  const [year, month] = from.split("-");
  const monthEnd = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  const currentMonth = currentSalesPeriod();
  const isMonth = from.endsWith("-01") && (to === `${year}-${month}-${monthEnd}`
    || (from === currentMonth.from && to === currentMonth.to));
  document.getElementById("garageSalesRevenueLabel").textContent = isMonth ? "Faturamento do mês" : "Faturamento no período";
  document.getElementById("garageSalesPeriod").textContent =
    from === to ? formatCalendarDate(from) : `${formatCalendarDate(from)} a ${formatCalendarDate(to)}`;
  button.disabled = true;
  try {
    const params = new URLSearchParams({ from, to });
    const report = await api(`/api/services/sales?${params}`, { signal: search.signal, cache: "no-store" });
    if (state.user !== user || salesSearch !== search) return;
    const count = report.services.length;
    const services = report.services;
    const daily = groupSalesTickets(services, "day");
    const sixMonths = new Date(to.slice(0,7)+"-01T12:00:00Z");
    sixMonths.setUTCMonth(sixMonths.getUTCMonth()-5);
    const previous = new Date(from.slice(0,7)+"-01T12:00:00Z");
    previous.setUTCMonth(previous.getUTCMonth()-1);
    ticketReport = { startMonth:sixMonths.toISOString().slice(0,10), previousMonth:previous.toISOString().slice(0,7), from, to, services, daily, totalCents: report.totalCents };
    ticketButton.disabled = false;
    document.getElementById("garageSalesRevenue").textContent = formatCurrency(report.totalCents / 100);
    document.getElementById("garageSalesTicket").textContent =
      daily.averageCents === null ? "—" : formatCurrency(daily.averageCents / 100);
    document.getElementById("garageSalesCount").textContent =
      `${count} ${count === 1 ? "ordem concluída" : "ordens concluídas"}`;
    const list = createElement("section", "garage-sales-list");
    list.append(createElement("h3", "", "Últimos serviços faturados"));
    if (!count) list.append(createElement("p", "service-meta", "Nenhum serviço finalizado no período."));
    if (report.withoutAmount) list.append(createElement("p", "service-meta", `${report.withoutAmount} sem valor informado.`));
    for (const service of report.services) {
      const item = createElement("article", "garage-sales-row");
      const vehicle = service.vehicle;
      const model = [vehicle?.brand, vehicle?.model].filter(Boolean).join(" ");
      const main = createElement("div", "garage-record-main");
      main.append(
        createElement("strong", "", [model || service.title, service.plate && `(${service.plate})`].filter(Boolean).join(" ")),
        createElement("small", "service-meta", [model && service.title, formatDateTime(service.finishedAt)].filter(Boolean).join(" · ")),
      );
      item.append(main, createElement("strong", "garage-record-amount",
        service.chargedAmountCents === null ? "Valor não informado" : formatCurrency(service.chargedAmountCents / 100)));
      if (service.serviceItems?.length) item.append(createServiceItemsList(service.serviceItems));
      list.append(item);
    }
    results.replaceChildren(list);
    if (event.submitter && form.elements.from.value === from && form.elements.to.value === to) {
      if (form.contains(document.activeElement)) {
        document.getElementById("garageSalesFilter").focus({ preventScroll: true });
      }
      setGarageSalesFilter(false);
    }
  } catch (error) {
    if (state.user === user && salesSearch === search) results.replaceChildren(createElement("p", "form-error", error.message));
  } finally {
    if (salesSearch === search) {
      salesSearch = null;
      button.disabled = false;
    }
  }
}

function openToolModal(tool = null) {
  elements.toolForm.reset();
  elements.toolId.value = tool?.id || "";
  elements.toolModalTitle.textContent = tool ? "Editar ferramenta" : "Nova ferramenta";
  elements.toolName.value = tool?.name || "";
  elements.toolBrand.value = tool?.brand || "";
  elements.toolModel.value = tool?.model || "";
  elements.toolCategory.value = tool?.category || "";
  elements.toolDate.value = tool?.date || new Date().toISOString().slice(0, 10);
  elements.toolPrice.value = tool?.price || "";
  elements.toolSerial.value = tool?.serial || "";
  elements.toolNotes.value = tool?.notes || "";
  state.currentPhoto = tool?.photo || "";
  updatePhotoPreview();
  elements.toolModal.classList.add("open");
  elements.toolModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  setTimeout(() => elements.toolName.focus(), 50);
}

function closeToolModal() {
  elements.toolModal.classList.remove("open");
  elements.toolModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function updatePhotoPreview() {
  elements.photoImage.src = state.currentPhoto;
  elements.photoPicker.classList.toggle("has-photo", Boolean(state.currentPhoto));
}

async function compressImage(file) {
  const source = await fileToDataUrl(file);
  const image = await loadImage(source);
  const maxDimension = 1000;
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.78);
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

async function submitTool(event) {
  event.preventDefault();
  const id = elements.toolId.value;
  const existing = state.tools.find((tool) => tool.id === id);
  const tool = {
    name: elements.toolName.value.trim(),
    brand: elements.toolBrand.value.trim(),
    model: elements.toolModel.value.trim(),
    category: elements.toolCategory.value.trim(),
    date: elements.toolDate.value,
    price: elements.toolPrice.value,
    serial: elements.toolSerial.value.trim(),
    notes: elements.toolNotes.value.trim(),
    photo: state.currentPhoto,
  };

  try {
    const result = await api(existing ? `/api/tools/${id}` : "/api/tools", {
      method: existing ? "PUT" : "POST",
      body: JSON.stringify(tool),
    });
    if (existing) {
      state.tools = state.tools.map((item) => (item.id === id ? result.tool : item));
    } else {
      state.tools.push(result.tool);
    }
    renderAll();
    closeToolModal();
    showToast(existing ? "Ferramenta atualizada." : "Ferramenta cadastrada.");
  } catch (error) {
    showToast(error.message);
  }
}

async function deleteTool(id) {
  const tool = state.tools.find((item) => item.id === id);
  if (!tool || !window.confirm(`Excluir "${tool.name}" do inventário?`)) return;
  try {
    await api(`/api/tools/${id}`, { method: "DELETE" });
    state.tools = state.tools.filter((item) => item.id !== id);
    renderAll();
    showToast("Ferramenta excluída.");
  } catch (error) {
    showToast(error.message);
  }
}

function renderProfile() {
  const role = state.user?.role || "employee";
  const officeSettings = isOperationalRole(role);
  elements.profileSectionTitle.textContent = officeSettings ? "Configurações da oficina" : "Meus dados";
  elements.profileSectionSubtitle.textContent = role === "manager"
    ? "Atualize o logotipo e a localização da oficina."
    : officeSettings ? "Atualize a localização da oficina." : "Estas informações ficam vinculadas ao seu cadastro.";
  document.getElementById("profileSaveButton").textContent = officeSettings ? "Salvar configurações" : "Salvar meus dados";
  for (const input of [elements.profileName, elements.profileSpecialty, elements.profilePhone, elements.profileShop]) {
    input.closest(".field").hidden = officeSettings;
    input.disabled = officeSettings;
  }

  elements.profileViewName.textContent = state.profile.name || state.user?.name || "Nome não informado";
  elements.profileViewShop.textContent = state.profile.shop || state.user?.organizationName || "Oficina não informada";
  elements.profileViewSpecialty.textContent = state.profile.specialty || "Não informada";
  elements.profileViewPhone.textContent = state.profile.phone || "Não informado";
  elements.profileViewEmail.textContent = state.user?.email || "Não informado";
  const location = state.user?.organizationLocation || {};
  elements.workshopLocationField.hidden = !isOperationalRole(role);
  elements.profileWorkshopLogoField.hidden = role !== "manager" || !state.user?.organizationId;
  if (!state.profileEditing) {
    state.profileWorkshopLogoRemoved = false;
    elements.profileWorkshopLogo.value = "";
    showWorkshopLogoPreview();
  }
  elements.workshopLatitude.value = location.latitude ?? "";
  elements.workshopLongitude.value = location.longitude ?? "";
  elements.workshopLocationText.textContent = locationText(location);

  elements.profileName.value = state.profile.name || "";
  elements.profileSpecialty.value = state.profile.specialty || "";
  elements.profilePhone.value = state.profile.phone || "";
  elements.profileShop.value = state.profile.shop || "";
  setProfileEditMode(state.profileEditing);
}

function setProfileEditMode(editing) {
  state.profileEditing = editing;
  const officeSettings = isOperationalRole();
  elements.profileView.hidden = editing || officeSettings;
  elements.profileForm.hidden = !editing && !officeSettings;
  if (!editing) showManualWorkshopLocation(false);
}

function showWorkshopLogoPreview(source = state.profileWorkshopLogoRemoved ? "" : state.user?.organizationLogo) {
  const preview = elements.profileWorkshopLogoPreview;
  preview.hidden = !source;
  if (source) preview.src = source;
  else preview.removeAttribute("src");
  const removing = state.profileWorkshopLogoRemoved;
  elements.profileWorkshopLogoRemove.hidden = !source && !removing;
  elements.profileWorkshopLogoRemove.textContent = removing ? "Desfazer remoção" : "Remover foto";
  elements.profileWorkshopLogoStatus.textContent = removing ? "Salve seus dados para remover a foto da oficina." : "";
}

async function previewWorkshopLogo() {
  const input = elements.profileWorkshopLogo;
  const file = input.files[0];
  if (!file) {
    showWorkshopLogoPreview();
    return;
  }
  try {
    const source = await fileToDataUrl(file);
    await loadImage(source);
    if (input.files[0] === file) {
      state.profileWorkshopLogoRemoved = false;
      showWorkshopLogoPreview(source);
    }
  } catch {
    if (input.files[0] !== file) return;
    input.value = "";
    showWorkshopLogoPreview();
    showToast("Não foi possível abrir a imagem da oficina.");
  }
}

function toggleWorkshopLogoRemoval() {
  elements.profileWorkshopLogo.value = "";
  state.profileWorkshopLogoRemoved = !state.profileWorkshopLogoRemoved && Boolean(state.user?.organizationLogo);
  showWorkshopLogoPreview();
}

function showManualWorkshopLocation(show) {
  elements.manualWorkshopLocationFields.hidden = !show;
  elements.manualWorkshopLocationButton.setAttribute("aria-expanded", String(show));
  if (show) elements.workshopLatitude.focus();
}

async function useWorkshopCurrentLocation() {
  try {
    elements.useWorkshopLocationButton.disabled = true;
    elements.manualWorkshopLocationButton.disabled = true;
    elements.workshopLocationText.textContent = "Obtendo localização...";
    const position = await getCurrentPosition();
    const location = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      radiusMeters: 150,
    };
    elements.workshopLatitude.value = String(location.latitude);
    elements.workshopLongitude.value = String(location.longitude);
    showManualWorkshopLocation(false);
    elements.workshopLocationText.textContent = locationText(location);
    showToast("Localização da oficina capturada. Salve os dados para confirmar.");
  } catch (error) {
    elements.workshopLocationText.textContent = locationText(state.user?.organizationLocation);
    showToast(error.message || "Não foi possível obter a localização.");
  } finally {
    elements.useWorkshopLocationButton.disabled = false;
    elements.manualWorkshopLocationButton.disabled = false;
  }
}

async function submitProfile(event) {
  event.preventDefault();
  if (elements.useWorkshopLocationButton.disabled) {
    showToast("Aguarde a captura da localização antes de salvar.");
    return;
  }
  const profile = {
    workshopLatitude: elements.workshopLatitude.value,
    workshopLongitude: elements.workshopLongitude.value,
  };
  if (!isOperationalRole()) {
    profile.name = elements.profileName.value.trim();
    profile.specialty = elements.profileSpecialty.value.trim();
    profile.phone = elements.profilePhone.value.trim();
    profile.shop = elements.profileShop.value.trim();
  }
  const button = event.currentTarget.querySelector('[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  elements.profileWorkshopLogo.disabled = true;
  elements.profileWorkshopLogoRemove.disabled = true;
  try {
    const logoFile = elements.profileWorkshopLogo.files[0];
    if (!elements.profileWorkshopLogoField.hidden) {
      if (logoFile) profile.organizationLogo = await compressImage(logoFile);
      else if (state.profileWorkshopLogoRemoved) profile.organizationLogo = null;
    }
    const { user } = await api("/api/profile", {
      method: "PUT",
      body: JSON.stringify(profile),
    });
    applyAuthenticatedUser(user);
    setProfileEditMode(false);
    renderProfile();
    renderStats();
    elements.profileSavedMessage.textContent = "Dados salvos com sucesso.";
    showToast("Dados salvos com sucesso.");
    setTimeout(() => (elements.profileSavedMessage.textContent = ""), 2600);
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
    elements.profileWorkshopLogo.disabled = false;
    elements.profileWorkshopLogoRemove.disabled = false;
  }
}

async function submitChangePassword(event) {
  event.preventDefault();
  elements.passwordSavedMessage.textContent = "";
  const currentPassword = elements.currentPassword.value;
  const newPassword = elements.newPassword.value;
  if (newPassword !== elements.confirmNewPassword.value) {
    showToast("A confirmação da nova senha não confere.");
    return;
  }
  try {
    await api("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    elements.changePasswordForm.reset();
    elements.passwordSavedMessage.textContent = "Senha alterada com sucesso.";
    showToast("Senha alterada com sucesso.");
    setTimeout(() => (elements.passwordSavedMessage.textContent = ""), 3000);
  } catch (error) {
    showToast(error.message);
  }
}

async function downloadJsonExport(path, fallbackName) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Não foi possível gerar a cópia dos dados.");
  }
    const disposition = response.headers.get("content-disposition") || "";
    const nameMatch = disposition.match(/filename="([^"]+)"/i);
    const fileName = nameMatch?.[1] || fallbackName;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

async function downloadBackup() {
  elements.downloadBackupButton.disabled = true;
  elements.backupSavedMessage.textContent = "Preparando arquivo...";
  try {
    await downloadJsonExport(
      "/api/backup/export",
      `minha-oficina-backup-${new Date().toISOString().slice(0, 10)}.json`,
    );
    elements.backupSavedMessage.textContent = "Cópia baixada.";
    showToast("Cópia de segurança baixada.");
    setTimeout(() => (elements.backupSavedMessage.textContent = ""), 3000);
  } catch (error) {
    elements.backupSavedMessage.textContent = "";
    showToast(error.message);
  } finally {
    elements.downloadBackupButton.disabled = false;
  }
}

async function exportOrganization(user, button) {
  button.disabled = true;
  try {
    await downloadJsonExport(
      `/api/organizations/${user.organizationId}/export`,
      `minha-oficina-dados-${new Date().toISOString().slice(0, 10)}.json`,
    );
    showToast(`Dados de ${user.organizationName} exportados.`);
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
}

async function submitTvPanel(event) {
  event.preventDefault();
  state.tv = {
    ...state.tv,
    mechanic: elements.tvMechanic.value.trim(),
    queue: [],
    notice: elements.tvNotice.value.trim(),
    highlight: elements.tvHighlight.value.trim(),
    audioMuted: elements.tvAudioMuted.checked,
    queueSource: "attendance",
    playlist: state.tv.playlist || [],
  };

  try {
    const { tv } = await api("/api/tv", {
      method: "PUT",
      body: JSON.stringify(state.tv),
    });
    state.tv = tv;
    renderTvPanel();
    elements.tvSavedMessage.textContent = "Painel TV atualizado.";
    setTimeout(() => (elements.tvSavedMessage.textContent = ""), 2600);
  } catch (error) {
    showToast(error.message);
  }
}

function addYoutubeMedia() {
  const url = elements.youtubeUrl.value.trim();
  if (!url) {
    showToast("Informe o link do YouTube.");
    return;
  }
  state.tv.playlist ||= [];
  state.tv.playlist.push({
    id: crypto.randomUUID(),
    type: "youtube",
    title: "Vídeo do YouTube",
    url,
  });
  elements.youtubeUrl.value = "";
  renderPlaylist();
}

async function uploadLocalVideo() {
  const file = elements.localVideo.files[0];
  if (!file) {
    showToast("Selecione um vídeo do computador.");
    return;
  }
  if (!file.type.startsWith("video/")) {
    showToast("Selecione um arquivo de vídeo.");
    return;
  }

  elements.uploadVideoButton.disabled = true;
  elements.uploadVideoButton.textContent = "Enviando...";
  try {
    const response = await fetch(`/api/tv/media?title=${encodeURIComponent(file.name)}`, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Não foi possível enviar o vídeo.");
    state.tv.playlist ||= [];
    state.tv.playlist.push(body.media);
    elements.localVideo.value = "";
    renderPlaylist();
    showToast("Vídeo adicionado ao painel.");
  } catch (error) {
    showToast(error.message);
  } finally {
    elements.uploadVideoButton.disabled = false;
    elements.uploadVideoButton.textContent = "Enviar vídeo";
  }
}

function addReportField(container, label, value) {
  const field = document.createElement("div");
  field.append(createElement("strong", "", label));
  field.append(createElement("span", "", value || "Não informado"));
  container.append(field);
}

function createReportTool(tool, index) {
  const item = createElement("article", "report-tool");
  const photo = createElement("div", "report-tool-photo");
  if (tool.photo) {
    const image = document.createElement("img");
    image.src = tool.photo;
    image.alt = "";
    photo.append(image);
  } else {
    photo.append(createElement("span", "", "🔧"));
  }

  const info = document.createElement("div");
  info.append(createElement("h3", "", `${index + 1}. ${tool.name}`));
  const grid = createElement("div", "report-tool-grid");
  const details = [
    ["Categoria", tool.category],
    ["Marca / modelo", [tool.brand, tool.model].filter(Boolean).join(" / ") || "Não informado"],
    ["Aquisição", formatDate(tool.date)],
    ["Valor", tool.price ? formatCurrency(tool.price) : "Não informado"],
    ["Número de série", tool.serial || "Não informado"],
  ];

  details.forEach(([label, value]) => {
    const detail = document.createElement("span");
    const bold = createElement("b", "", `${label}: `);
    detail.append(bold, document.createTextNode(value));
    grid.append(detail);
  });
  info.append(grid);
  if (tool.notes) info.append(createElement("p", "report-tool-notes", `Observações: ${tool.notes}`));
  item.append(photo, info);
  return item;
}

function printReport() {
  const today = formatToday();
  const totalValue = state.tools.reduce((sum, tool) => sum + Number(tool.price || 0), 0);
  const categories = new Set(state.tools.map((tool) => tool.category)).size;
  elements.reportDate.textContent = `Emitido em ${today}`;
  elements.reportFooterDate.textContent = today;

  elements.reportOwner.replaceChildren();
  addReportField(elements.reportOwner, "Mecânico", state.profile.name);
  addReportField(elements.reportOwner, "Especialidade", state.profile.specialty);
  addReportField(elements.reportOwner, "Oficina / empresa", state.profile.shop);
  addReportField(elements.reportOwner, "Telefone", state.profile.phone);

  elements.reportSummary.replaceChildren();
  [
    ["Ferramentas cadastradas", state.tools.length],
    ["Categorias", categories],
    ["Valor total registrado", formatCurrency(totalValue)],
  ].forEach(([label, value]) => {
    const item = document.createElement("div");
    item.append(createElement("span", "", label));
    item.append(createElement("strong", "", value));
    elements.reportSummary.append(item);
  });

  const sortedTools = [...state.tools].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  elements.reportTools.replaceChildren(...sortedTools.map(createReportTool));
  window.print();
}

const apiUsageNumber = new Intl.NumberFormat("pt-BR");
const lastSectionKey = "minha-oficina-last-section";

function savedSectionFor(user) {
  try {
    const saved = JSON.parse(localStorage.getItem(lastSectionKey));
    if (saved?.userId === user.id && [...document.querySelectorAll(".nav-item[data-section]")]
      .some((button) => !button.hidden && button.dataset.section === saved.section)) return saved.section;
  } catch {}
  return "";
}

function renderApiUsage(entries) {
  const gemini = entries.filter((item) => item.provider === "gemini");
  const vehicles = entries.filter((item) => item.provider === "apibrasil");
  const sum = (items, field = "count") => items.reduce((total, item) => total + item[field], 0);
  const outcome = (items, status) => sum(items.filter((item) => item.outcome === status));
  const geminiCalls = gemini.filter((item) => item.outcome !== "cache");
  document.getElementById("ownerApiFailures").textContent = `${apiUsageNumber.format(outcome(gemini, "error") + outcome(vehicles, "error"))} falhas registradas`;
  document.getElementById("ownerApiCache").textContent = `${apiUsageNumber.format(outcome(gemini, "cache") + outcome(vehicles, "cache"))} consultas reaproveitadas`;
  for (const [id, items] of [["geminiCacheMeter", gemini], ["vehicleCacheMeter", vehicles]]) {
    const cached = outcome(items, "cache");
    const total = sum(items);
    const percent = total ? Math.round(cached * 100 / total) : 0;
    const meter = document.getElementById(id);
    const label = createElement("div", "owner-cache-label");
    label.append(createElement("span", "", "Reaproveitamento de consultas"), createElement("strong", "", `${percent}% (${cached} de ${total})`));
    const progress = document.createElement("progress"); progress.max = 100; progress.value = percent;
    progress.setAttribute("aria-label", "Consultas reaproveitadas");
    meter.replaceChildren(label, progress);
  }
  const modelList = document.getElementById("geminiUsageModels");
  const models = [...new Set(geminiCalls.map((item) => item.model))].sort();
  modelList.replaceChildren(...models.map((model) => {
    const rows = geminiCalls.filter((item) => item.model === model);
    const row = createElement("li");
    row.append(createElement("strong", "", model), createElement("span", "",
      `${apiUsageNumber.format(sum(rows))} chamadas · ${apiUsageNumber.format(sum(rows, "totalTokens"))} tokens`));
    return row;
  }));
  modelList.hidden = !models.length;

  const metrics = {
    geminiUsageMetrics: [
      ["Total de tokens", sum(gemini, "totalTokens")], ["Tokens de entrada", sum(gemini, "inputTokens")],
      ["Tokens de saída", sum(gemini, "outputTokens")], ["Tokens de raciocínio", sum(gemini, "thinkingTokens")],
      ["Chamadas ao Google", sum(geminiCalls)], ["Chamadas com contagem", sum(geminiCalls, "reported")],
      ["Falhas", outcome(gemini, "error")], ["Respostas reaproveitadas", outcome(gemini, "cache")],
    ],
    vehicleUsageMetrics: [
      ["Chamadas à APIBrasil", sum(vehicles.filter((item) => item.outcome !== "cache"))], ["Fichas reaproveitadas", outcome(vehicles, "cache")],
      ["Fichas recebidas", outcome(vehicles, "success")], ["Sem resultado", outcome(vehicles, "no_data")],
      ["Falhas", outcome(vehicles, "error")], ["Respostas de homologação", outcome(vehicles, "homologation")],
    ],
  };
  for (const [id, values] of Object.entries(metrics)) {
    document.getElementById(id).replaceChildren(...values.map(([label, value]) => {
      const metric = createElement("div");
      metric.append(createElement("dt", "", label), createElement("dd", "", apiUsageNumber.format(value)));
      return metric;
    }));
  }
}

async function loadApiUsage(event) {
  event.preventDefault();
  const owner = state.user;
  if (owner?.role !== "owner") return;
  const form = event.currentTarget;
  const month = form.elements.month.value;
  const button = form.querySelector("button[type=submit]");
  if (button.disabled) return;
  const results = document.getElementById("apiUsageResults");
  const status = document.getElementById("apiUsageStatus");
  button.disabled = true;
  form.elements.month.readOnly = true;
  results.hidden = true;
  status.textContent = "Carregando uso de APIs…";
  try {
    const { entries } = await api(`/api/admin/api-usage?month=${encodeURIComponent(month)}`);
    if (state.user !== owner) return;
    renderApiUsage(entries);
    status.textContent = entries.length ? "Uso atualizado." : "Sem uso registrado neste mês.";
    results.hidden = false;
  } catch (error) {
    if (state.user === owner) status.textContent = error.message;
  } finally {
    button.disabled = false;
    form.elements.month.readOnly = false;
  }
}



let cashierSnapshot = "";
let cashierRequest = 0;
const paymentNames = { dinheiro: "Dinheiro", pix: "Pix", debito: "Cartão de débito", credito: "Cartão de crédito", a_combinar: "A combinar" };
async function loadCashierQueue(force = false) {
  const user = state.user;
  if (!user || !["cashier", "manager"].includes(user.role)) return;
  const requestId = ++cashierRequest;
  const status = document.getElementById("cashierStatus");
  try {
    const data = await apiForResume("/api/cashier");
    if (state.user !== user || requestId !== cashierRequest) return;
    const snapshot = JSON.stringify(data);
    if (!force && snapshot === cashierSnapshot) return;
    cashierSnapshot = snapshot; status.textContent = "";
    const makeCard = (service) => {
      const card = createElement("article", "service-item cashier-order");
      card.append(createElement("strong", "", service.customerName), createElement("p", "", [service.title, service.plate].filter(Boolean).join(" · ")),
        createElement("small", "service-meta", `Mecânico: ${service.mechanicName || "Não informado"} · Concluído: ${formatDateTime(service.finishedAt)}`),
        createElement("strong", "", service.chargedAmountCents === null ? "Valor não informado" : formatCurrency(service.chargedAmountCents / 100)),
        createElement("small", "service-meta", `Pagamento previsto: ${paymentNames[service.paymentSuggestion] || "Não informado"}`));
      if (service.payment) {
        card.append(createElement("p", "service-meta", `Recebido em ${formatDateTime(service.payment.receivedAt)} · ${paymentNames[service.payment.method] || service.payment.method} · ${service.payment.receivedByName}`));
      } else {
        const form = document.createElement("form"); form.className = "cashier-payment-form";
        const label = createElement("label", "field"); label.append(createElement("span", "", "Forma de pagamento recebida"));
        const select = document.createElement("select"); select.required = true;
        select.append(new Option("Selecione", ""));
        for (const key of ["dinheiro", "pix", "debito", "credito"]) select.append(new Option(paymentNames[key], key));
        if (service.paymentSuggestion !== "a_combinar" && paymentNames[service.paymentSuggestion]) select.value = service.paymentSuggestion;
        label.append(select);
        const pay = createElement("button", "button button-primary", "Confirmar recebimento e dar baixa"); pay.type = "submit"; pay.disabled = service.chargedAmountCents === null;
        form.append(label, pay);
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          if (!window.confirm(`Confirmar recebimento de ${formatCurrency(service.chargedAmountCents / 100)} de ${service.customerName} por ${paymentNames[select.value]}?`)) return;
          pay.disabled = true;
          try {
            await api(`/api/services/${encodeURIComponent(service.id)}/checkout`, { method: "POST", body: JSON.stringify({ method: select.value }) });
            if (state.user !== user) return;
            showToast("Pagamento registrado e ordem baixada."); await loadCashierQueue(true);
          } catch (error) { if (state.user === user) { showToast(error.message); await loadCashierQueue(true); } }
          finally { pay.disabled = false; }
        }); card.append(form);
      }
      const actions = createElement("div", "cashier-actions");
      const print = createElement("a", "button button-secondary", "Abrir PDF para imprimir");
      print.href = `/api/services/${encodeURIComponent(service.id)}/pdf?view=1`; print.target = "_blank"; print.rel = "noopener";
      const share = createElement("button", "button button-secondary", "Compartilhar PDF pelo WhatsApp"); share.type = "button";
      const fallback = createServicePdfShare(service, share);
      actions.append(print, share, fallback); card.append(actions); return card;
    };
    for (const [id, entries, empty] of [["cashierPending", data.pending, "Nenhuma ordem aguardando pagamento."], ["cashierRecent", data.recent, "Nenhum pagamento recente."]]) {
      const list = document.getElementById(id); list.replaceChildren(...(entries.length ? entries.map(makeCard) : [createElement("p", "service-meta", empty)]));
    }
  } catch (error) { if (state.user === user && requestId === cashierRequest) { status.textContent = error.message; throw error; } }
}

let managementPageNumber = 1;
let managementRequest = 0;
async function loadManagementServices(page) {
  const user = state.user;
  if (user?.role !== "manager") return;
  const form = document.getElementById("managementForm");
  const status = document.getElementById("managementStatus");
  const results = document.getElementById("managementResults");
  const pages = document.getElementById("managementPages");
  const requestId = ++managementRequest;
  status.textContent = "Carregando serviços…";
  results.replaceChildren(); pages.hidden = true;
  try {
    const params = new URLSearchParams({ from: form.elements.from.value, to: form.elements.to.value, page: String(page) });
    const data = await api("/api/management/services?" + params);
    if (state.user !== user || requestId !== managementRequest) return;
    status.textContent = ""; managementPageNumber = data.page;
    const summary = createElement("div", "card management-summary");
    summary.append(createElement("h3", "", "Resumo do período"), createElement("p", "", `${data.count} serviços concluídos`),
      createElement("p", "", `Valores informados: ${formatCurrency(data.totalCents / 100)}`),
      createElement("p", "service-meta", `${data.withoutAmount} sem valor informado. Os valores de serviço não indicam pagamentos recebidos.`));
    const mechanics = createElement("div", "card management-mechanics");
    mechanics.append(createElement("h3", "", "Serviços concluídos por mecânico"));
    const max = Math.max(1, ...data.mechanics.map((item) => item.count));
    if (!data.mechanics.length) mechanics.append(createElement("p", "", "Nenhum serviço concluído no período."));
    for (const item of data.mechanics) {
      const row = createElement("div", "management-mechanic");
      row.append(createElement("strong", "", item.name), createElement("span", "", `${item.count} · ${formatCurrency(item.totalCents / 100)}${item.withoutAmount ? ` · ${item.withoutAmount} sem valor` : ""}`));
      const progress = document.createElement("progress"); progress.max = max; progress.value = item.count; progress.setAttribute("aria-label", `Serviços de ${item.name}`); row.append(progress); mechanics.append(row);
    }
    const list = createElement("div", "card management-list"); list.append(createElement("h3", "", "Serviços concluídos"));
    if (!data.services.length) list.append(createElement("p", "", "Nenhum serviço concluído no período."));
    for (const service of data.services) {
      const row = createElement("article", "service-item");
      row.append(createElement("strong", "", service.title), createElement("small", "service-meta", [service.plate, service.customerName, service.mechanicName, formatDateTime(service.finishedAt)].filter(Boolean).join(" · ")),
        createElement("small", "service-meta", service.chargedAmountCents === null ? "Valor não informado" : formatCurrency(service.chargedAmountCents / 100)));
      list.append(row);
    }
    results.replaceChildren(summary, mechanics, list);
    document.getElementById("managementPage").textContent = `Página ${data.page} de ${data.pageCount}`;
    document.getElementById("managementPrevious").disabled = data.page <= 1;
    document.getElementById("managementNext").disabled = data.page >= data.pageCount;
    pages.hidden = data.pageCount <= 1;
  } catch (error) { if (state.user === user && requestId === managementRequest) status.textContent = error.message; }
}
document.getElementById("managementForm").addEventListener("submit", (event) => { event.preventDefault(); void loadManagementServices(1); });
document.getElementById("managementPrevious").addEventListener("click", () => void loadManagementServices(managementPageNumber - 1));
document.getElementById("managementNext").addEventListener("click", () => void loadManagementServices(managementPageNumber + 1));

function showSection(sectionName) {
  if (sectionName === "vehicleLookup" && !requireGaragePremium()) return;
  if (state.user) {
    try {
      localStorage.setItem(lastSectionKey, JSON.stringify({ userId: state.user.id, section: sectionName }));
    } catch {}
  }
  if (sectionName === "team") updateTeamLayout();
  const titles = {
    home: "Início",
    management: "Administração",
    cashier: "Caixa",
    warehouse: "Almoxarifado",
    inventory: "Inventário",
    profile: isOperationalRole() ? "Configurações da oficina" : "Meus dados",
    tv: "Painel TV",
    team: state.user?.role === "owner"
      ? state.teamMode === "create" ? "Cadastrar gestor" : "Clientes/Oficinas"
      : "Equipe/Fila",
    attendance: "Início",
    serviceHistory: "Histórico",
    autonomousSales: "Serviços vendidos",
    mechanicalTom: "Mecânico Autônomo",
    vehicleLookup: "Consulta Placa",
    apiUsage: "Uso de APIs",
    security: "Segurança e dados",
  };
  elements.homeSection.classList.toggle("active", sectionName === "home");
  document.getElementById("warehouseSection").classList.toggle("active", sectionName === "warehouse" && state.user?.role === "warehouse");
  document.getElementById("cashierSection").classList.toggle("active", sectionName === "cashier" && ["cashier", "manager"].includes(state.user?.role));
  if (sectionName === "cashier" && ["cashier", "manager"].includes(state.user?.role)) void loadCashierQueue().catch(() => {});
  document.getElementById("managementSection").classList.toggle("active", sectionName === "management" && state.user?.role === "manager");
  if (sectionName === "management" && state.user?.role === "manager") {
    const form = document.getElementById("managementForm");
    if (!form.elements.from.value || !form.elements.to.value) { const period = currentSalesPeriod(); form.elements.from.value = period.from; form.elements.to.value = period.to; }
    void loadManagementServices(1);
  }
  elements.inventorySection.classList.toggle("active", sectionName === "inventory");
  elements.profileSection.classList.toggle("active", sectionName === "profile");
  elements.tvSection.classList.toggle("active", sectionName === "tv");
  elements.teamSection.classList.toggle("active", sectionName === "team");
  elements.attendanceSection.classList.toggle("active", sectionName === "attendance");
  elements.serviceHistorySection.classList.toggle("active", sectionName === "serviceHistory");
  document.getElementById("vehicleLookupSection").classList.toggle("active", sectionName === "vehicleLookup");
  const showApiUsage = sectionName === "apiUsage" && state.user?.role === "owner";
  document.getElementById("apiUsageSection").classList.toggle("active", showApiUsage);
  if (showApiUsage) {
    const form = document.getElementById("apiUsageForm");
    if (!form.elements.month.value) form.elements.month.value = currentSalesPeriod().to.slice(0, 7);
    form.requestSubmit();
  }
  const salesSection = document.querySelector("#autonomousSalesSection");
  salesSection.classList.toggle("active", sectionName === "autonomousSales");
  if (sectionName === "autonomousSales" && ["autonomous", "employee"].includes(state.user?.role)) {
    setGarageSalesFilter(false);
    searchCurrentSalesPeriod(document.getElementById("autonomousSalesForm"));
  }
  document.querySelector("#mechanicalTomSection").classList.toggle("active", sectionName === "mechanicalTom");
  if (sectionName === "mechanicalTom") {
    if (state.user?.role === "owner") {
      refreshAutonomousAccounts();
      refreshAutonomousApplications();
    }
    if (["owner", "autonomous"].includes(state.user?.role)) renderAutonomousSponsor();
  } else {
    sponsorBanner.querySelector("video")?.pause();
  }
  elements.securitySection.classList.toggle("active", sectionName === "security");
  const title = titles[sectionName] || "Inventário";
  const mechanicName = sectionName === "mechanicalTom" && state.user?.role === "autonomous"
    ? state.user.name?.trim()
    : "";
  elements.pageTitle.textContent = mechanicName || title;
  elements.topbarEyebrow.hidden = Boolean(mechanicName);
  elements.garageRoleSubtitle.hidden = !mechanicName;
  document.querySelectorAll("[data-garage-section]").forEach((button) => {
    if (garageNavigationSection(button) === sectionName) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.querySelectorAll(".nav-item").forEach((button) => {
    const isActiveTeamMode = sectionName === "team" && button.dataset.section === "team"
      ? (button.dataset.teamMode || "list") === state.teamMode
      : button.dataset.section === sectionName;
    button.classList.toggle("active", isActiveTeamMode);
  });
  const canAddTool = ["manager", "employee", "reception", "counter"].includes(state.user?.role);
  const showInventoryActions = canAddTool && sectionName === "inventory";
  document.querySelector("#addToolButton").hidden = !showInventoryActions;
  document.querySelector("#reportButton").hidden = !showInventoryActions;
  elements.sidebar.classList.remove("open");
  document.getElementById("mobileMenu").setAttribute("aria-expanded", "false");
  void renderPlateSearchResults();
  void renderServiceHistory();
}

async function submitTeam(event) {
  event.preventDefault();
  try {
    const isOwner = state.user.role === "owner";
    if (isOwner && !elements.organizationName.value.trim()) {
      showToast("Informe o nome fantasia da oficina.");
      return;
    }
    if (isOwner && !elements.organizationLegalName.value.trim()) {
      showToast("Informe a razão social da oficina.");
      return;
    }
    if (isOwner && onlyDigits(elements.organizationCnpj.value).length !== 14) {
      showToast("Informe um CNPJ válido com 14 dígitos.");
      return;
    }
    if (isOwner && !elements.organizationPhone.value.trim() && !elements.organizationEmail.value.trim()) {
      showToast("Informe telefone ou e-mail comercial da oficina.");
      return;
    }
    if (isOwner && (!elements.organizationAddress.value.trim() || !elements.organizationCity.value.trim() || !elements.organizationState.value.trim())) {
      showToast("Informe endereço, cidade e UF da oficina.");
      return;
    }
    const logoFile = isOwner ? elements.organizationLogo.files[0] : null;
    const body = {
      name: elements.teamName.value.trim(),
      email: elements.teamEmail.value.trim(),
      password: elements.teamPassword.value,
      role: elements.teamRole.value,
      organizationName: elements.organizationName.value.trim(),
      organizationLegalName: elements.organizationLegalName.value.trim(),
      organizationCnpj: onlyDigits(elements.organizationCnpj.value),
      organizationPhone: elements.organizationPhone.value.trim(),
      organizationEmail: elements.organizationEmail.value.trim(),
      organizationAddress: elements.organizationAddress.value.trim(),
      organizationCity: elements.organizationCity.value.trim(),
      organizationState: elements.organizationState.value.trim().toLocaleUpperCase("pt-BR"),
      plan: elements.subscriptionPlan.value,
    };
    if (logoFile) body.organizationLogo = await compressImage(logoFile);
    const { user } = await api("/api/team", {
      method: "POST",
      body: JSON.stringify(body),
    });
    state.team.push(user);
    elements.teamForm.reset();
    elements.teamPassword.type = "password";
    if (state.user.role === "owner") {
      state.teamMode = "list";
      showSection("team");
    } else {
      setTeamFormCollapsed(true);
    }
    renderTeam();
    elements.teamSavedMessage.textContent =
      state.user.role === "owner" ? "Gestor cadastrado." : "Colaborador cadastrado.";
    setTimeout(() => (elements.teamSavedMessage.textContent = ""), 2600);
  } catch (error) {
    showToast(error.message);
  }
}

async function createRegistrationInvite() {
  const data = await api("/api/registration-invites", { method: "POST", body: JSON.stringify({}) });
  const link = data.link || `${window.location.origin}/cadastro/${data.invite.token}`;
  elements.generatedInviteLink.value = link;
  document.getElementById("shareInviteLinkButton").href = `https://wa.me/?text=${encodeURIComponent(`Olá! Complete o cadastro da sua oficina neste link: ${link}`)}`;
  elements.inviteLinkBox.hidden = false;
  showToast("Link gerado. Envie para o cliente preencher o cadastro.");
}

async function refreshOwnerRegistrations() {
  const owner = state.user;
  if (owner?.role !== "owner" || state.teamMode !== "list" || !elements.teamSection.classList.contains("active")) return null;
  try {
    const team = await apiForResume("/api/team");
    if (state.user !== owner || state.teamMode !== "list") return false;
    if (!Array.isArray(team.users) || !Array.isArray(team.invites)) throw new Error("Equipe indisponível.");
    state.team = team.users;
    state.registrationInvites = team.invites;
    renderTeam();
    return true;
  } catch {
    if (state.user === owner) noticeConnectionFailure();
    return false;
  }
}

async function copyInviteLink() {
  const value = elements.generatedInviteLink.value;
  if (!value) return;
  await navigator.clipboard?.writeText(value);
  showToast("Link copiado.");
}

async function submitInviteRegistration(event) {
  event.preventDefault();
  elements.inviteRegisterError.textContent = "";
  try {
    if (!state.inviteToken) throw new Error("Link de cadastro inválido.");
    if (onlyDigits(elements.inviteOrganizationCnpj.value).length !== 14) {
      throw new Error("Informe um CNPJ válido com 14 dígitos.");
    }
    if (!elements.inviteOrganizationPhone.value.trim() && !elements.inviteOrganizationEmail.value.trim()) {
      throw new Error("Informe telefone ou e-mail comercial da oficina.");
    }
    if (!elements.inviteTermsAccepted.checked) {
      throw new Error("Aceite os termos de uso para enviar o cadastro.");
    }
    const logoFile = elements.inviteOrganizationLogo.files[0];
    const body = {
      managerName: elements.inviteManagerName.value.trim(),
      managerEmail: elements.inviteManagerEmail.value.trim(),
      managerPassword: elements.inviteManagerPassword.value,
      organizationName: elements.inviteOrganizationName.value.trim(),
      organizationLegalName: elements.inviteOrganizationLegalName.value.trim(),
      organizationCnpj: onlyDigits(elements.inviteOrganizationCnpj.value),
      organizationPhone: elements.inviteOrganizationPhone.value.trim(),
      organizationEmail: elements.inviteOrganizationEmail.value.trim(),
      organizationAddress: elements.inviteOrganizationAddress.value.trim(),
      organizationCity: elements.inviteOrganizationCity.value.trim(),
      organizationState: elements.inviteOrganizationState.value.trim().toLocaleUpperCase("pt-BR"),
      organizationTermsAccepted: elements.inviteTermsAccepted.checked,
    };
    if (logoFile) body.organizationLogo = await compressImage(logoFile);
    await api(`/api/registration-invites/${encodeURIComponent(state.inviteToken)}/submit`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    elements.inviteRegisterForm.reset();
    elements.inviteRegisterForm.replaceChildren(
      createElement("div", "", ""),
      createElement("h2", "", "Cadastro enviado"),
      createElement("p", "", "Recebemos os dados da oficina. Aguarde a liberação final do responsável pela plataforma."),
    );
  } catch (error) {
    elements.inviteRegisterError.textContent = error.message;
  }
}

async function approveRegistrationInvite(inviteId, action) {
  try {
    const data = await api(`/api/registration-invites/${inviteId}/approve`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    state.team = data.users || state.team;
    state.registrationInvites = data.invites || state.registrationInvites;
    renderTeam();
    showToast(action === "reject" ? "Cadastro rejeitado." : "Cadastro liberado.");
  } catch (error) {
    showToast(error.message);
  }
}

async function updateOrganizationSubscription(organizationId, action, plan = "") {
  try {
    const data = await api(`/api/organizations/${organizationId}/subscription`, {
      method: "POST",
      body: JSON.stringify({ action, ...(plan ? { plan } : {}) }),
    });
    state.team = data.users || state.team;
    renderTeam();
    showToast(
      action === "block"
        ? "Oficina bloqueada."
        : action === "renew"
          ? "Plano renovado."
          : "Oficina liberada.",
    );
  } catch (error) {
    showToast(error.message);
  }
}

async function deleteOrganization(user) {
  const confirmation = window.prompt(
    `Esta ação excluirá definitivamente a oficina e seus dados. Digite exatamente "${user.organizationName}" para confirmar:`,
  );
  if (confirmation === null) return;
  try {
    const data = await api(`/api/organizations/${user.organizationId}`, {
      method: "DELETE",
      body: JSON.stringify({ confirmation }),
    });
    state.team = data.users || [];
    renderTeam();
    showToast("Oficina e dados excluídos.");
  } catch (error) {
    showToast(error.message);
  }
}

let servicesRefresh;

function refreshServices() {
  if (document.hidden || state.sessionPhase !== "ready") return;
  if (servicesRefresh) return servicesRefresh;
  const request = fetchServicesUpdate().finally(() => {
    if (servicesRefresh === request) servicesRefresh = null;
  });
  servicesRefresh = request;
  return request;
}

async function fetchServicesUpdate() {
  const user = state.user;
  if (!user || (!user.organizationId && user.role !== "autonomous")) return;
  if (user.role === "warehouse") { await apiForResume("/api/auth/me"); return; }
  if (user.role === "cashier") { await loadCashierQueue(); return; }
  if (user.role === "manager" && document.getElementById("cashierSection").classList.contains("active")) await loadCashierQueue();
  refreshCurrentSalesPeriod();
  const previous = state.services;
  try {
    const [services, attendance] = await Promise.all([
      apiForResume("/api/services"),
      user.role === "autonomous" ? null : apiForResume("/api/attendance"),
    ]);
    if (state.user !== user || state.services !== previous) return;
    checkServicesPayload(services, user);
    if (attendance && !Array.isArray(attendance.queue)) throw new Error("Fila indisponível.");
    showConnectionNotice();
    setServicesFromPayload(services);
    if (attendance && JSON.stringify(attendance) !== JSON.stringify(state.attendance)) {
      state.attendance = attendance;
      renderAttendance();
    }
    if (JSON.stringify(state.services.availableMechanics) !== JSON.stringify(previous.availableMechanics)) renderAvailableMechanics();
    if (JSON.stringify(state.services.active) !== JSON.stringify(previous.active)) renderActiveServices();
    if (state.services.recordsVersion !== previous.recordsVersion) {
      void renderPlateSearchResults();
      void renderServiceHistory();
    }
    renderEmployeeServices();
    const newPending = state.services.mine.find((service) =>
      service.status === "pending" && !previous.mine.some((item) => item.id === service.id && item.status === "pending"));
    const newApproval = state.services.mine.find((service) =>
      service.status === "approval_granted" && !previous.mine.some((item) => item.id === service.id && item.approvedAt === service.approvedAt));
    const newPause = state.services.active.find((service) => ["approval_paused", "paused"].includes(service.status)
      && service.managerId === user.id
      && !previous.active.some((item) => item.id === service.id && item.status === service.status
        && item.approvalPausedAt === service.approvalPausedAt && item.pausedAt === service.pausedAt));
    const playedPending = newPending && playServiceAlert("dispatched", newPending.id);
    if (newApproval) playServiceAlert("approved", newApproval.id, newApproval.approvedAt, playedPending ? 0.5 : 0);
    if (newPause) {
      const label = newPause.status === "approval_paused" ? "serviço pausado para aprovação" : "serviço pausado";
      showToast(`${newPause.title}: ${label}.`);
    }
    else if (newApproval) showToast("Serviço aprovado pelo cliente.");
    else if (newPending) showToast("Novo serviço recebido.");
  } catch {
    if (state.user === user) noticeConnectionFailure();
  }
}

function startServicesPolling() {
  stopServicesPolling();
  if (document.hidden || !state.user || state.user.role === "owner") return;
  state.servicesPollTimer = window.setInterval(refreshServices, 15000);
}

function stopServicesPolling() {
  if (state.servicesPollTimer) {
    window.clearInterval(state.servicesPollTimer);
    state.servicesPollTimer = null;
  }
}


let selectedDispatchCustomer = null;
const customerCreateForm = document.getElementById("customerCreateForm");
const customerSearchForm = document.getElementById("customerSearchForm");
const customerResult = document.getElementById("customerResult");
function showCustomerForm(form) {
  customerCreateForm.hidden = form !== customerCreateForm;
  customerSearchForm.hidden = form !== customerSearchForm;
  customerResult.replaceChildren();
  form.querySelector("input").focus();
}
document.getElementById("customerCreateOpen").addEventListener("click", () => showCustomerForm(customerCreateForm));
document.getElementById("customerSearchOpen").addEventListener("click", () => showCustomerForm(customerSearchForm));
function showCustomer(customer) {
  customerResult.replaceChildren();
  if (!customer) { customerResult.textContent = "Nenhum cliente encontrado com este CPF."; return; }
  customerResult.append(createElement("strong", "", customer.name), createElement("p", "", "Telefone: " + customer.phone));
  const select = createElement("button", "button button-secondary", "Vincular ao despacho");
  select.type = "button";
  select.addEventListener("click", () => {
    selectedDispatchCustomer = customer;
    document.getElementById("dispatchCustomerLabel").textContent = `Cliente: ${customer.name}`;
    elements.dispatchMechanic.focus();
  });
  customerResult.append(select);
}
customerCreateForm.addEventListener("submit", async (event) => {
  event.preventDefault(); const user = state.user; const button = event.submitter; button.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(customerCreateForm));
    const result = await api("/api/customers", { method: "POST", body: JSON.stringify(data) });
    if (state.user !== user) return;
    customerCreateForm.reset(); customerCreateForm.hidden = true; showCustomer(result.customer); showToast("Cliente cadastrado.");
  } catch (error) { if (state.user === user) customerResult.textContent = error.message; }
  finally { button.disabled = false; }
});
customerSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault(); const user = state.user; const button = event.submitter; button.disabled = true;
  try {
    const cpf = customerSearchForm.elements.cpf.value;
    const result = await api("/api/customers/lookup", { method: "POST", body: JSON.stringify({ cpf }) });
    if (state.user === user) showCustomer(result.customer);
  } catch (error) { if (state.user === user) customerResult.textContent = error.message; }
  finally { button.disabled = false; }
});

async function submitDispatchService(event) {
  event.preventDefault();
  const mechanicId = elements.dispatchMechanic.value;
  if (!state.services.availableMechanics.some((mechanic) => mechanic.userId === mechanicId)) {
    showToast("Selecione um mecânico disponível para despachar.");
    elements.dispatchMechanic.focus();
    return;
  }
  const title = elements.dispatchTitle.value;
  const notes = elements.dispatchNotes.value;
  const plate = elements.dispatchPlate.value;
  const quotedAmount = document.getElementById("dispatchQuotedAmount").value.trim();
  const paymentSuggestion = document.getElementById("dispatchPaymentSuggestion").value;
  const button = event.submitter;
  if (button) button.disabled = true;
  try {
    const services = await api("/api/services", {
      method: "POST",
      body: JSON.stringify({
        mechanicId,
        customerId: selectedDispatchCustomer?.id || "",
        quotedAmount, paymentSuggestion,
        plate: plate.trim(),
        title: title.trim(),
        notes: notes.trim(),
      }),
    });
    setServicesFromPayload(services);
    if (elements.dispatchMechanic.value === mechanicId && elements.dispatchPlate.value === plate && elements.dispatchTitle.value === title && elements.dispatchNotes.value === notes) {
      elements.dispatchServiceForm.reset();
      selectedDispatchCustomer = null;
      document.getElementById("dispatchCustomerLabel").textContent = "Cliente não vinculado. Consulte ou cadastre um cliente acima para vinculá-lo.";
    }
    renderServices();
    showToast("Serviço enviado para o mecânico.");
  } catch (error) {
    showToast(error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function checkIn() {
  try {
    showToast("Verificando localização...");
    const position = await getCurrentPosition();
    state.attendance = await api("/api/attendance/check-in", {
      method: "POST",
      body: JSON.stringify({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      }),
    });
    renderAttendance();
    await refreshServices();
    showToast("Presença marcada. Você entrou na fila.");
  } catch (error) {
    showToast(error.message || "Não foi possível verificar sua localização.");
  }
}

async function checkOut() {
  try {
    state.attendance = await api("/api/attendance/check-out", { method: "POST" });
    renderAttendance();
    await refreshServices();
    showToast("Expediente encerrado. Serviços ativos foram pausados.");
  } catch (error) {
    showToast(error.message);
  }
}

async function toggleAttendance() {
  if (state.attendance.mine) {
    await checkOut();
    return;
  }
  await checkIn();
}

async function acceptService(event, serviceId) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.submitting === "true") return;
  const submitStatus = form.querySelector("[data-service-submit-status]");
  const setStatus = (message, error = false) => {
    submitStatus.hidden = false;
    submitStatus.classList.toggle("is-error", error);
    submitStatus.textContent = message;
  };
  const file = form.elements.dashboardPhoto.files[0];
  if (!file) {
    setStatus("Envie a foto do painel em funcionamento.", true);
    return;
  }
  const preparePhoto = async (photo, label) => {
    try {
      return await compressImage(photo);
    } catch {
      throw new Error(`Não consegui abrir a foto ${label}. Selecione outra imagem e tente novamente.`);
    }
  };
  setStatus("Preparando as fotos…");
  form.dataset.submitting = "true";
  form.querySelectorAll("button").forEach((button) => (button.disabled = true));
  try {
    const plateFile = form.elements.platePhoto?.files[0];
    const [dashboardPhoto, platePhoto] = await Promise.all([
      preparePhoto(file, "do painel"),
      plateFile ? preparePhoto(plateFile, "da placa") : "",
    ]);
    setStatus("Salvando o serviço…");
    const services = await api(serviceId ? `/api/services/${serviceId}/accept` : "/api/services/start", {
      method: "POST",
      body: JSON.stringify({
        requestId: form.dataset.startRequestId,
        plate: form.elements.plate.value.trim(),
        mileage: form.elements.mileage.value.trim(),
        vehicleOwnerName: form.elements.vehicleOwnerName.value.trim(),
        dashboardPhoto,
        platePhoto: platePhoto || undefined,
        vehicle: {
          plate: form.elements.plate.value.trim(),
          brand: form.elements.vehicleBrand.value.trim(),
          model: form.elements.vehicleModel.value.trim(),
          year: form.elements.vehicleYear.value.trim(),
          color: form.elements.vehicleColor.value.trim(),
          source: form.dataset.vehicleSource || "manual",
        },
      }),
    });
    setServicesFromPayload(services);
    if (serviceId) {
      state.attendance = await api("/api/attendance");
      renderAttendance();
    } else {
      resetAutonomousServiceForm();
    }
    renderServices({ replaceServiceId: serviceId });
    showToast(serviceId ? "Serviço aceito." : "Serviço iniciado.");
  } catch (error) {
    form.dataset.submitting = "";
    form.querySelectorAll("button").forEach((button) => (button.disabled = false));
    setStatus(error.message || "Não foi possível salvar o serviço. Tente novamente.", true);
  }
}

function clearGarageVehicleLookup() {
  const details = garageVehicleLookupForm.querySelector("[data-vehicle-details]");
  details.replaceChildren();
  details.hidden = true;
  garageVehicleLookupForm.querySelector("[data-vehicle-status]").textContent = "";
}

function renderGarageVehicleLookup(details, vehicle, homolog) {
  const summary = createElement("dl", "garage-vehicle-summary");
  for (const [label, value] of [
    ["Placa", vehicle.plate], ["Marca", vehicle.brand], ["Modelo", vehicle.model],
    ["Ano", vehicle.year], ["Cor", vehicle.color],
  ]) {
    if (!value) continue;
    const field = createElement("div");
    field.append(createElement("dt", "", label), createElement("dd", "", value));
    summary.append(field);
  }
  details.replaceChildren(summary);
  if (vehicle.technicalDetails) {
    const ficha = createVehicleTechnicalDetails(vehicle.technicalDetails, homolog);
    ficha.open = true;
    details.append(ficha);
  }
  if (!homolog && hasGaragePremium()) {
    const oil = createElement("button", "button button-secondary", "Consultar óleo deste veículo");
    oil.type = "button";
    oil.addEventListener("click", () => openGarageOil(vehicle));
    details.append(oil);
  }
  details.hidden = false;
}

async function lookupVehicleForForm(form) {
  const user = state.user;
  const standalone = form === garageVehicleLookupForm;
  if (standalone && !requireGaragePremium()) return;
  const plate = normalizePlate(form.elements.plate.value);
  const status = form.querySelector("[data-vehicle-status]");
  if (!plate) {
    showToast("Informe a placa antes de pesquisar.");
    form.elements.plate.focus();
    return;
  }
  const button = form.querySelector("[data-lookup-vehicle]");
  if (button.disabled) return;
  const details = form.querySelector("[data-vehicle-details]");
  const isCurrentLookup = () => form.isConnected && state.user === user && normalizePlate(form.elements.plate.value) === plate;
  const manualFallback = standalone ? "" : " Preencha manualmente e continue o aceite.";
  button.disabled = true;
  details.replaceChildren();
  details.hidden = true;
  status.textContent = "Consultando placa...";
  try {
    const params = new URLSearchParams({ plate });
    if (!standalone) params.set("purpose", "start-service");
    const data = await api(`/api/vehicles/lookup?${params}`);
    if (!isCurrentLookup()) return;
    const vehicle = data.vehicle || {};
    if (standalone && data.found) {
      renderGarageVehicleLookup(details, vehicle, data.homolog);
    } else if (vehicle.technicalDetails) {
      details.replaceChildren(createVehicleTechnicalDetails(vehicle.technicalDetails, data.homolog));
      details.hidden = false;
    }
    if (data.homolog) {
      status.textContent = standalone
        ? "Consulta de homologação. Os dados são fictícios."
        : "Consulta de homologação. Os dados são fictícios. Preencha os dados reais manualmente.";
      return;
    }
    if (!standalone) {
      for (const field of ["brand", "model", "year", "color"]) {
        if (vehicle[field]) form.elements[`vehicle${field[0].toUpperCase()}${field.slice(1)}`].value = vehicle[field];
      }
      form.dataset.vehicleSource = data.source || "manual";
    }
    const failureMessages = {
      not_configured: "Consulta externa sem configuração.",
      invalid_plate: "Use o formato antigo (ABC-1234) ou Mercosul (ABC1D23).",
      not_found: "A consulta retornou sem dados para esta placa.",
      unexpected_response: "O provedor retornou uma resposta em formato inesperado.",
      timeout: "O provedor demorou para responder.",
      connection_error: "Não foi possível conectar ao provedor.",
      provider_error: [401, 403].includes(data.upstreamStatus)
        ? `A consulta foi recusada pelo provedor (HTTP ${data.upstreamStatus}). Confira a credencial e o acesso à consulta.`
        : `O provedor retornou um erro${data.upstreamStatus ? ` (HTTP ${data.upstreamStatus})` : ""}.`,
    };
    const source = data.source === "local" ? "cadastro existente" : "consulta externa";
    const failure = failureMessages[data.lookupStatus] || "Consulta indisponível.";
    if (standalone && data.found && data.lookupStatus) {
      status.textContent = `Dados do cadastro existente. ${failure}`;
    } else {
      status.textContent = data.found
        ? `Dados carregados (${source}).${standalone ? "" : " Confira antes de aceitar."}`
        : failure + manualFallback;
    }
  } catch (error) {
    if (!isCurrentLookup()) return;
    status.textContent = "Consulta indisponível." + manualFallback;
    showToast(error.message);
  } finally {
    if (form.isConnected && state.user === user && form.dataset.submitting !== "true") button.disabled = false;
  }
}

async function rejectService(form, serviceId) {
  if (form.dataset.submitting === "true") return;
  const rejectionReason = form.elements.rejectionReason.value.trim();
  if (rejectionReason.length < 3) {
    showToast("Informe o motivo da rejeição com pelo menos 3 caracteres.");
    form.elements.rejectionReason.focus();
    return;
  }
  form.dataset.submitting = "true";
  form.querySelectorAll("button").forEach((button) => (button.disabled = true));
  try {
    const services = await api(`/api/services/${serviceId}/reject`, {
      method: "POST",
      body: JSON.stringify({ rejectionReason }),
    });
    setServicesFromPayload(services);
    state.attendance = await api("/api/attendance");
    renderAttendance();
    renderServices({ replaceServiceId: serviceId });
    showToast("Serviço rejeitado. Você voltou para o fim da fila.");
  } catch (error) {
    form.dataset.submitting = "";
    form.querySelectorAll("button").forEach((button) => (button.disabled = false));
    showToast(error.message);
  }
}

async function finishService(serviceId, details) {
  try {
    const services = await api(`/api/services/${serviceId}/finish`, {
      method: "POST",
      body: JSON.stringify(details),
    });
    setServicesFromPayload(services);
    const autonomous = state.user?.role === "autonomous";
    if (!autonomous) {
      state.attendance = await api("/api/attendance");
      renderAttendance();
    }
    renderServices({ replaceServiceId: serviceId });
    showToast(autonomous ? "Serviço finalizado." : "Serviço finalizado. Você voltou para a fila.");
  } catch (error) {
    showToast(error.message);
  }
}

async function pauseServiceForApproval(serviceId) {
  try {
    const services = await api(`/api/services/${serviceId}/pause-approval`, { method: "POST" });
    setServicesFromPayload(services);
    state.attendance = await api("/api/attendance");
    renderAttendance();
    renderServices({ replaceServiceId: serviceId });
    showToast("Serviço pausado para aprovação. Você voltou para o fim da fila.");
  } catch (error) {
    showToast(error.message);
  }
}

async function approveService(serviceId, button) {
  button.disabled = true;
  try {
    const services = await api(`/api/services/${serviceId}/approve`, { method: "POST" });
    setServicesFromPayload(services);
    renderServices();
    showToast(services.notificationQueued ? "Aprovação registrada. Aviso em fila para envio."
      : services.notificationSent ? "Aprovação registrada. Notificação enviada ao mecânico." : "Aprovação registrada.");
  } catch (error) {
    button.disabled = false;
    showToast(error.message);
  }
}

async function submitServiceUpdate(event, serviceId) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.submitting === "true") return;
  const file = form.elements.photo.files[0];
  const observation = form.elements.observation.value.trim();
  if (!file && !observation) {
    showToast("Adicione uma observação ou uma foto.");
    return;
  }
  form.dataset.submitting = "true";
  form.querySelectorAll("button").forEach((button) => (button.disabled = true));
  try {
    const photo = file ? await compressImage(file) : "";
    const services = await api(`/api/services/${serviceId}/update`, {
      method: "POST",
      body: JSON.stringify({ observation, photo }),
    });
    setServicesFromPayload(services);
    renderServices({ replaceServiceId: serviceId, preserveFinishForm: true });
    showToast("Atualização salva no serviço.");
  } catch (error) {
    form.dataset.submitting = "";
    form.querySelectorAll("button").forEach((button) => (button.disabled = false));
    showToast(error.message);
  }
}

async function resumeService(serviceId) {
  try {
    const services = await api(`/api/services/${serviceId}/resume`, { method: "POST" });
    setServicesFromPayload(services);
    state.attendance = await api("/api/attendance");
    renderAttendance();
    renderServices({ replaceServiceId: serviceId });
    showToast("Serviço retomado.");
  } catch (error) {
    showToast(error.message);
  }
}

const rememberedLoginEmailKey = "minha-oficina-remembered-login-email";

const accountEmailDialog = document.getElementById("accountEmailDialog");
const accountEmailForm = document.getElementById("accountEmailForm");
let accountEmailLinkToken = "";
let accountEmailTargetId = "";

function openAccountEmail(kind, token = "", account = null) {
  accountEmailLinkToken = token;
  accountEmailTargetId = account?.id || "";
  accountEmailForm.reset();
  accountEmailForm.dataset.kind = kind;
  const { email, password } = accountEmailForm.elements;
  document.getElementById("accountEmailAddressField").hidden = Boolean(token);
  document.getElementById("accountEmailPasswordField").hidden = !(token || kind === "change");
  email.disabled = Boolean(token);
  password.disabled = !(token || kind === "change");
  email.value = token || kind === "change" ? "" : elements.loginEmail.value.trim();
  document.getElementById("accountEmailAddressLabel").textContent = kind === "change" ? "Novo e-mail" : "E-mail";
  password.autocomplete = kind === "reset" ? "new-password" : "current-password";
  document.getElementById("accountEmailPasswordLabel").textContent = account
    ? "Sua senha de dono"
    : kind === "reset" ? "Nova senha" : "Senha atual da conta";
  const titles = {
    reset: token ? "Definir nova senha" : "Recuperar senha",
    verify: token ? "Confirmar e-mail" : "Reenviar confirmação",
    change: token ? "Confirmar novo e-mail" : account ? "Alterar e-mail do perfil" : "Alterar e-mail de login",
  };
  document.getElementById("accountEmailTitle").textContent = titles[kind];
  document.getElementById("accountEmailMessage").textContent = account ? `Perfil de ${account.name} (${account.email}).` : "";
  accountEmailForm.querySelector("button").textContent = token ? "Confirmar" : "Enviar e-mail";
  accountEmailDialog.showModal();
}

accountEmailDialog.addEventListener("close", () => {
  accountEmailLinkToken = "";
  accountEmailTargetId = "";
  accountEmailForm.reset();
});
document.getElementById("closeAccountEmail").addEventListener("click", () => accountEmailDialog.close());
document.getElementById("openPasswordRecovery").addEventListener("click", () => openAccountEmail("reset"));
document.getElementById("openEmailConfirmation").addEventListener("click", () => openAccountEmail("verify"));
document.getElementById("openOwnerEmailChange").addEventListener("click", () => openAccountEmail("change"));
window.addEventListener("hashchange", openAccountEmailLink);
accountEmailForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  const kind = accountEmailForm.dataset.kind;
  const token = accountEmailLinkToken;
  const accountId = accountEmailTargetId;
  const message = document.getElementById("accountEmailMessage");
  const { email, password } = accountEmailForm.elements;
  button.disabled = true;
  try {
    const fields = token ? { kind, token, password: password.value } : { kind, email: email.value };
    if (!token && kind === "change") {
      fields.password = password.value;
      if (accountId) fields.accountId = accountId;
    }
    const result = await api(`/api/auth/account-email/${token ? "complete" : "request"}`, {
      method: "POST",
      body: JSON.stringify(fields),
    });
    if (token) {
      if (kind === "change") {
        if (document.getElementById("rememberLoginEmail").checked
          && elements.loginEmail.value.trim().toLowerCase() === result.previousEmail) {
          rememberLoginEmail(result.email);
        }
        elements.loginEmail.value = result.email;
      }
      accountEmailDialog.close();
      const notices = {
        verify: "E-mail confirmado. Entre na sua conta.",
        reset: "Senha atualizada. Entre com a nova senha.",
        change: "E-mail alterado. Entre com o novo endereço e a mesma senha.",
      };
      showToast(notices[kind]);
    } else {
      password.value = "";
      const notices = {
        reset: "Se o e-mail estiver confirmado, você receberá o link de recuperação.",
        verify: "Se houver uma confirmação pendente, você receberá um novo link.",
        change: accountId
          ? "Enviamos o link ao novo endereço. Confirme com a senha atual do perfil."
          : "Enviamos o link ao novo endereço. Use o e-mail atual até confirmar a troca.",
      };
      message.textContent = notices[kind];
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.getElementById("verifyExistingEmail").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await api("/api/auth/account-email/request", { method: "POST", body: JSON.stringify({ kind: "verify" }) });
    showToast("Confira a caixa de entrada do e-mail da sua conta.");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

function restoreRememberedLoginEmail() {
  let email = "";
  try {
    email = localStorage.getItem(rememberedLoginEmailKey) || "";
  } catch {}
  document.getElementById("rememberLoginEmail").checked = Boolean(email);
  if (email) elements.loginEmail.value = email;
}

function rememberLoginEmail(email) {
  try {
    if (email) localStorage.setItem(rememberedLoginEmailKey, email);
    else localStorage.removeItem(rememberedLoginEmailKey);
  } catch {}
}

function setLoginVerificationNotice(visible) {
  document.getElementById("loginVerificationNotice").hidden = !visible;
  document.getElementById("openEmailConfirmation").hidden = !visible;
}

async function submitLogin(event) {
  event.preventDefault();
  elements.loginError.textContent = "";
  setLoginVerificationNotice(false);
  const ownerSetup = elements.loginForm.dataset.ownerSetup === "true";
  const body = {
    email: elements.loginEmail.value,
    password: elements.loginPassword.value,
  };
  if (ownerSetup) {
    body.name = document.querySelector("#ownerName").value;
    body.key = document.querySelector("#ownerKey").value;
  }
  try {
    const { user } = await api(ownerSetup ? "/api/auth/owner-setup" : "/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    rememberLoginEmail(document.getElementById("rememberLoginEmail").checked ? user.email || body.email.trim() : "");
    elements.loginForm.reset();
    elements.loginPassword.type = "password";
    document.getElementById("toggleLoginPassword").setAttribute("aria-label", "Mostrar senha");
    document.getElementById("toggleLoginPassword").setAttribute("aria-pressed", "false");
    if (ownerSetup) showOwnerSetup(false);
    showAuthenticated(user);
    await resumeApp();
  } catch (error) {
    if (ownerSetup && error.status === 409) {
      elements.loginForm.reset();
      restoreRememberedLoginEmail();
      showOwnerSetup(false);
    }
    if (error.code === "email_unverified") setLoginVerificationNotice(true);
    else elements.loginError.textContent = error.message;
  }
}

async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
    showAuth();
  } catch {
    showToast("Não foi possível sair agora. Tente novamente.");
  }
}

async function installApp() {
  const prompt = state.installPrompt;
  if (prompt) {
    state.installPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") elements.installButton.hidden = true;
      return;
    } catch {
      // O menu do navegador ainda pode oferecer a instalação.
    }
  }
  const steps = isAppleMobile
    ? ["Abra o Minha Oficina no Safari.", "Toque em Compartilhar. Se necessário, abra o menu do Safari primeiro.", "Toque em Adicionar à Tela de Início.", "Se aparecer Abrir como App da Web, ative a opção e toque em Adicionar."]
    : /android/i.test(navigator.userAgent)
      ? ["Abra o Minha Oficina no Chrome.", "Toque no menu de três pontos.", "Escolha Instalar aplicativo ou Adicionar à tela inicial e confirme."]
      : ["Abra o menu do navegador.", "Escolha Instalar aplicativo ou Instalar esta página como um app, se disponível."];
  document.getElementById("installAppSteps").replaceChildren(...steps.map((step) => createElement("li", "", step)));
  document.getElementById("installAppDialog").showModal();
}

document.querySelectorAll("#addToolButton, #emptyAddButton").forEach((button) => {
  button.addEventListener("click", () => openToolModal());
});
document.querySelectorAll("#reportButton, #sidebarReportButton").forEach((button) => {
  button.addEventListener("click", printReport);
});
document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.section === "team" && button.dataset.teamMode) {
      state.teamMode = button.dataset.teamMode;
    }
    showSection(button.dataset.section);
    if (button.dataset.section === "team") refreshOwnerRegistrations();
  });
});
const garageMenuButton = document.getElementById("mobileMenu");
garageMenuButton.setAttribute("aria-controls", "mainSidebar");
garageMenuButton.addEventListener("click", () => {
  garageMenuButton.setAttribute("aria-expanded", String(elements.sidebar.classList.toggle("open")));
});
for (const id of ["garageClose", "garageBackdrop"]) {
  document.getElementById(id).addEventListener("click", () => {
    elements.sidebar.classList.remove("open");
    garageMenuButton.setAttribute("aria-expanded", "false");
    garageMenuButton.focus();
  });
}

function setGarageTheme(dayMode) {
  document.body.classList.toggle("garage-day", dayMode);
  const button = document.getElementById("garageTheme");
  button.setAttribute("aria-label", dayMode ? "Ativar modo escuro" : "Ativar modo claro");
  button.title = button.getAttribute("aria-label");
}

document.getElementById("garageTheme").addEventListener("click", () => {
  const dayMode = !document.body.classList.contains("garage-day");
  setGarageTheme(dayMode);
  try {
    localStorage.setItem("minha-oficina-garage-theme", dayMode ? "day" : "dark");
  } catch {}
});

function garageNavigationSection(button) {
  return state.user?.role === "employee" && button.dataset.garageSection === "mechanicalTom" ? "attendance" : button.dataset.garageSection;
}

document.querySelectorAll("[data-garage-section]").forEach((button) => {
  button.addEventListener("click", () => showSection(garageNavigationSection(button)));
});

function focusGaragePlate() {
  if (!document.querySelector("#mechanicalTomSection").classList.contains("active")) showSection("mechanicalTom");
  const container = document.getElementById("autonomousServiceForm");
  if (container.hidden) toggleAutonomousServiceForm();
  else container.querySelector('[name="plate"]').focus();
}

document.getElementById("garageNewService").addEventListener("click", focusGaragePlate);
document.getElementById("garagePlate").addEventListener("click", () => showSection("vehicleLookup"));
const serviceHistoryEditor = document.getElementById("serviceHistoryEditor");
const closeHistoryEditor = serviceHistoryEditor.querySelector("[data-close-history-editor]");
closeHistoryEditor.addEventListener("click", () => serviceHistoryEditor.close());
serviceHistoryEditor.addEventListener("cancel", (event) => {
  if (closeHistoryEditor.disabled) event.preventDefault();
});
serviceHistoryEditor.addEventListener("close", () => {
  serviceHistoryEditor.querySelector("[data-history-editor-body]").replaceChildren();
});
garageVehicleLookupForm.elements.plate.addEventListener("input", clearGarageVehicleLookup);
garageVehicleLookupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  lookupVehicleForForm(garageVehicleLookupForm);
});
const garageOilDialog = document.getElementById("garageOilDialog");
const garageOilForm = document.getElementById("garageOilForm");
const garageOilVehicleDetails = document.getElementById("garageOilVehicleDetails");
const garageOilChassisForm = document.getElementById("garageOilChassisForm");
const garageOilChassisField = document.getElementById("garageOilChassisField");
const garageOilChassisHelp = document.getElementById("garageOilChassisHelp");
const garageOilStatus = document.getElementById("garageOilStatus");
const garageOilResult = document.getElementById("garageOilResult");
const garageOilGoogle = document.getElementById("garageOilGoogle");
const garageOilExpand = document.getElementById("garageOilExpand");
const garageOilGoogleAnswer = document.getElementById("garageOilGoogleAnswer");
const garageOilSuggestions = document.getElementById("garageOilSearchSuggestions").attachShadow({ mode: "closed" });
const garageOilControls = garageOilDialog.querySelectorAll("form :is(input, button)");
const garageOilVehicleFields = ["brand", "model", "year", "engine", "fuel"];
let garageOilRequest = 0;
let garageOilLookupPlate = "";
let garageOilHasSavedChassis = false;
let garageOilChassisConfirmed = false;

function fillGarageOilVehicle(vehicle) {
  const details = vehicle.technicalDetails || {};
  garageOilLookupPlate = normalizePlate(vehicle.plate);
  const chassis = typeof details.chassi === "string" ? details.chassi.toUpperCase().replace(/[\s-]/g, "") : "";
  garageOilHasSavedChassis = /^[A-HJ-NPR-Z0-9]{17}$/.test(chassis);
  const fuel = details.combustivel?.descricao || details.combustivel;
  const engine = [details.motor_descricao || details.motorizacao, details.codigo_motor]
    .filter((field) => typeof field === "string").join(" ");
  const displacement = Number(details.cilindradas);
  const fields = {
    brand: vehicle.brand,
    model: typeof details.modelo_bruto === "string" ? details.modelo_bruto : vehicle.model,
    year: String(details.ano_modelo || vehicle.year || "").match(/\b\d{4}\b/)?.[0],
    fuel,
    engine: engine || (displacement > 0 ? displacement + " cm³" : ""),
  };
  for (const [name, value] of Object.entries(fields)) {
    const input = garageOilForm.elements[name];
    input.value = typeof value === "string" ? value.slice(0, input.maxLength) : "";
  }
}

function clearGarageOilResult() {
  garageOilGoogle.hidden = true;
  garageOilExpand.hidden = false;
  garageOilExpand.disabled = false;
  garageOilGoogleAnswer.replaceChildren();
  garageOilSuggestions.replaceChildren();
  garageOilSuggestions.adoptedStyleSheets = [];
  garageOilResult.hidden = true;
  document.getElementById("garageOilAnswer").textContent = "";
  document.getElementById("garageOilSources").replaceChildren();
}

function resetGarageOilChassis() {
  garageOilLookupPlate = "";
  garageOilHasSavedChassis = false;
  garageOilChassisConfirmed = false;
  garageOilChassisForm.reset();
  garageOilChassisForm.hidden = true;
}

function showGarageOilChassis() {
  garageOilChassisField.hidden = garageOilHasSavedChassis;
  garageOilChassisForm.elements.chassis.required = !garageOilHasSavedChassis;
  garageOilChassisHelp.textContent = garageOilHasSavedChassis
    ? "Usa o chassi da ficha do veículo. A consulta pode consumir créditos da APIBrasil."
    : "O Decodificador de Chassi pode consumir créditos da APIBrasil.";
  garageOilChassisForm.hidden = false;
}

function openGarageOil(vehicle) {
  if (!requireGaragePremium()) return;
  garageOilRequest += 1;
  garageOilForm.reset();
  garageOilVehicleDetails.open = false;
  resetGarageOilChassis();
  clearGarageOilResult();
  garageOilStatus.textContent = "";
  garageOilStatus.classList.remove("is-error");
  for (const control of garageOilControls) control.disabled = false;
  if (vehicle) {
    garageOilForm.elements.plate.value = vehicle.plate;
    fillGarageOilVehicle(vehicle);
  }
  garageOilDialog.showModal();
}

function renderGarageOilSuggestions(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const tags = new Set(["a", "div", "span", "p", "strong", "small", "ol", "ul", "li", "svg", "path", "title"]);
  const attributes = new Set(["class", "id", "dir", "role", "aria-label", "aria-hidden", "width", "height", "viewBox", "d", "fill", "stroke"]);
  const sheets = [...template.content.querySelectorAll("style")].map((style) => {
    if (/@import|url\s*\(|:host|::slotted/i.test(style.textContent)) throw new Error();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(style.textContent);
    return sheet;
  });
  for (const element of template.content.querySelectorAll("*")) {
    if (!tags.has(element.localName) || !["http://www.w3.org/1999/xhtml", "http://www.w3.org/2000/svg"].includes(element.namespaceURI)) {
      element.remove();
      continue;
    }
    const href = element.getAttribute("href");
    for (const attribute of [...element.attributes]) {
      if (!attributes.has(attribute.name)) element.removeAttribute(attribute.name);
    }
    if (element.localName === "a" && href && URL.canParse(href)) {
      const url = new URL(href);
      if (url.protocol === "https:" && !url.username && !url.password && (url.hostname === "www.google.com" || url.hostname === "www.google.com.br")) {
        element.href = url.href;
        element.target = "_blank";
        element.rel = "noopener noreferrer";
      }
    }
  }
  garageOilSuggestions.adoptedStyleSheets = sheets;
  garageOilSuggestions.replaceChildren(template.content);
}

function oilSourceLinks(sources) {
  return sources.map(({ uri, title }) => {
    const item = createElement("li");
    const link = createElement("a", "", title);
    link.href = uri;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    item.append(link);
    return item;
  });
}

function readOilVehicle() {
  return Object.fromEntries(garageOilVehicleFields.map((name) => [name, garageOilForm.elements[name].value.trim()]));
}

garageOilExpand.addEventListener("click", async () => {
  const request = ++garageOilRequest;
  garageOilExpand.disabled = true;
  garageOilGoogleAnswer.textContent = "Consultando o Google Search…";
  try {
    const result = await api("/api/vehicles/oil", {
      method: "POST", body: JSON.stringify({ ...readOilVehicle(), googleSearch: true }),
    });
    if (request !== garageOilRequest || !garageOilDialog.open) return;
    if (result.searchUrl) {
      const link = createElement("a", "", "Abrir pesquisa no Google");
      link.href = result.searchUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      garageOilGoogleAnswer.replaceChildren((result.notice || "Busca integrada indisponível.") + " ", link);
    } else {
      const sources = createElement("ul");
      sources.append(...oilSourceLinks(result.sources));
      if (result.suggestions) renderGarageOilSuggestions(result.suggestions);
      const heading = result.serpApi ? "Google via SerpApi" : "Google Search";
      garageOilGoogleAnswer.replaceChildren(createElement("strong", "", "Pesquisa complementar · " + heading),
        createElement("p", "", result.text), sources);
      if (result.partial) garageOilGoogleAnswer.append("As fontes confirmam apenas parte da especificação.");
    }
    garageOilExpand.hidden = true;
  } catch (error) {
    if (request !== garageOilRequest) return;
    garageOilExpand.disabled = false;
    garageOilGoogleAnswer.textContent = error.status ? error.message : "Não foi possível consultar o Google agora.";
  }
});

garageOilForm.addEventListener("input", () => {
  if (garageOilGoogle.hidden) return;
  garageOilRequest += 1;
  clearGarageOilResult();
  garageOilStatus.textContent = "";
});

async function runGarageOilRequest(status, action) {
  const request = ++garageOilRequest;
  for (const control of garageOilControls) control.disabled = true;
  clearGarageOilResult();
  garageOilStatus.classList.remove("is-error");
  garageOilStatus.textContent = status;
  try {
    const result = await action(request);
    if (garageOilDialog.open && garageOilRequest === request) return result;
  } catch (error) {
    if (garageOilDialog.open && garageOilRequest === request) {
      if (error.code === "oil_chassis_required" && garageOilHasSavedChassis) {
        garageOilHasSavedChassis = false;
        showGarageOilChassis();
      }
      garageOilStatus.classList.add("is-error");
      garageOilStatus.textContent = error.status ? error.message : "Não foi possível concluir a consulta. Tente novamente.";
    }
  } finally {
    if (garageOilRequest === request) {
      for (const control of garageOilControls) control.disabled = false;
    }
  }
}

document.getElementById("garageOil").addEventListener("click", () => openGarageOil());
document.getElementById("closeGarageOil").addEventListener("click", () => garageOilDialog.close());
garageOilDialog.addEventListener("close", () => {
  garageOilRequest += 1;
  garageOilForm.reset();
  resetGarageOilChassis();
  clearGarageOilResult();
});
garageOilForm.elements.plate.addEventListener("input", (event) => {
  if (normalizePlate(event.currentTarget.value) === garageOilLookupPlate) return;
  if (garageOilLookupPlate) {
    for (const name of garageOilVehicleFields) garageOilForm.elements[name].value = "";
  }
  resetGarageOilChassis();
  clearGarageOilResult();
  garageOilStatus.textContent = "";
});
garageOilChassisForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const chassis = garageOilHasSavedChassis ? "" : garageOilChassisForm.elements.chassis.value.trim();
  const result = await runGarageOilRequest("Confirmando dados pelo chassi…", () => api("/api/vehicles/oil/chassis", {
    method: "POST",
    body: JSON.stringify({ plate: garageOilLookupPlate, chassis }),
  }));
  if (!result) return;
  for (const [name, value] of Object.entries(result.identification)) {
    if (value) garageOilForm.elements[name].value = value;
  }
  garageOilChassisForm.reset();
  garageOilChassisForm.hidden = true;
  garageOilChassisConfirmed = true;
  garageOilVehicleDetails.open = true;
  garageOilStatus.textContent = "Ficha do chassi carregada. Confira os dados e pesquise o óleo novamente.";
});
garageOilForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const plateField = garageOilForm.elements.plate;
  const plate = normalizePlate(plateField.value);
  if (plateField.value.trim() && !/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(plate)) {
    clearGarageOilResult();
    garageOilStatus.classList.add("is-error");
    garageOilStatus.textContent = "Informe uma placa no formato ABC-1234 ou ABC1D23.";
    plateField.focus();
    return;
  }
  const lookupPlate = plate && plate !== garageOilLookupPlate;
  garageOilChassisForm.hidden = true;
  const result = await runGarageOilRequest(lookupPlate ? "Buscando dados do veículo…" : "Pesquisando o óleo do motor…",
    async (request) => {
      if (lookupPlate) {
        const identification = await api("/api/vehicles/lookup?plate=" + encodeURIComponent(plate));
        if (!garageOilDialog.open || garageOilRequest !== request) return;
        if (!identification.found || identification.homolog) return { needsVehicleDetails: true, plateUnavailable: true };
        fillGarageOilVehicle(identification.vehicle);
      }
      const vehicle = readOilVehicle();
      if (!vehicle.brand || !vehicle.model || !/^\d{4}$/.test(vehicle.year)) return { needsVehicleDetails: true };
      garageOilStatus.textContent = "Pesquisando o óleo do motor…";
      return api("/api/vehicles/oil", { method: "POST", body: JSON.stringify(vehicle) });
    });
  if (!result) return;
  if (result.needsVehicleDetails) {
    garageOilVehicleDetails.open = true;
    garageOilStatus.textContent = result.plateUnavailable
      ? "Não encontrei dados reais para essa placa. Confira a placa ou limpe o campo para pesquisar pelos dados do veículo."
      : "Informe a marca, o modelo e o ano-modelo para pesquisar o óleo.";
    (result.plateUnavailable ? plateField : garageOilForm.querySelector("input:invalid"))?.focus();
    return;
  }
  garageOilGoogle.hidden = Boolean(result.serpApi || (result.needsConfirmation && result.needsConfirmation !== "fontes"));
  const confirmation = {
    motor: ["Qual é o motor ou o código do motor?", "engine"],
    versao: ["Qual é a versão do veículo?", "model"],
    combustivel: ["Qual é o combustível dessa versão?", "fuel"],
    ano: ["Qual é o ano-modelo indicado no documento?", "year"],
    fontes: ["A pesquisa não encontrou fontes suficientes. Confira a versão e o código do motor antes de tentar novamente.", "engine"],
  }[result.needsConfirmation];
  if (confirmation) {
    garageOilStatus.textContent = result.confirmationPrompt || confirmation[0];
    garageOilVehicleDetails.open = true;
    if (!garageOilChassisConfirmed) showGarageOilChassis();
    garageOilForm.elements[confirmation[1]].focus();
    return;
  }
  document.getElementById("garageOilResultTitle").textContent =
    result.verifiedManual ? "Especificação do manual" : "Resposta da Minha Oficina AI";
  document.getElementById("garageOilAnswer").textContent = result.text;
  document.getElementById("garageOilSources").replaceChildren(...oilSourceLinks(result.sources));
  garageOilResult.hidden = false;
  garageOilStatus.textContent = result.partial ? "As fontes confirmam apenas parte da especificação." : "Pesquisa concluída.";
  if (result.serpApi) garageOilStatus.textContent += " Pesquisa ampliada com Google via SerpApi.";
});
const garageObdDialog = document.getElementById("garageObdDialog");
const garageObdForm = document.getElementById("garageObdForm");
const garageObdInput = garageObdForm.elements.code;
const garageObdButton = garageObdForm.querySelector("button[type=submit]");
const garageObdStatus = document.getElementById("garageObdStatus");
const garageObdResult = document.getElementById("garageObdResult");

document.getElementById("garageObd").addEventListener("click", () => {
  if (requireGaragePremium()) garageObdDialog.showModal();
});
document.getElementById("closeGarageObd").addEventListener("click", () => garageObdDialog.close());
garageObdInput.addEventListener("input", () => {
  garageObdResult.hidden = true;
  garageObdStatus.textContent = "";
  garageObdStatus.classList.remove("is-error");
  garageObdInput.removeAttribute("aria-invalid");
});
garageObdForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (garageObdButton.disabled || !requireGaragePremium()) return;
  const user = state.user;
  const code = garageObdInput.value.trim().toUpperCase();
  garageObdResult.hidden = true;
  garageObdStatus.classList.remove("is-error");
  if (!/^[PBCU][0-3][0-9A-F]{3}$/.test(code)) {
    garageObdInput.setAttribute("aria-invalid", "true");
    garageObdInput.focus();
    garageObdStatus.classList.add("is-error");
    garageObdStatus.textContent = "Digite um código OBD2 de 5 caracteres, como P0300.";
    return;
  }

  garageObdInput.value = code;
  garageObdInput.readOnly = true;
  garageObdButton.disabled = true;
  garageObdStatus.textContent = "Consultando a Minha Oficina AI…";
  try {
    const result = await api("/api/obd/explain", { method: "POST", body: JSON.stringify({ code }) });
    if (state.user !== user) return;
    document.getElementById("garageObdResultTitle").textContent = `Significado de ${result.code}`;
    document.getElementById("garageObdMeaning").textContent = result.meaning;
    for (const [id, items] of [["garageObdCauses", result.causes], ["garageObdChecks", result.checks]]) {
      const section = document.getElementById(id);
      section.hidden = !items.length;
      section.querySelector("ul").replaceChildren(...items.map((item) => {
        const element = document.createElement("li");
        element.textContent = item;
        return element;
      }));
    }
    garageObdResult.hidden = false;
    garageObdStatus.textContent = "Explicação carregada.";
  } catch (error) {
    if (state.user !== user) return;
    garageObdStatus.classList.add("is-error");
    garageObdStatus.textContent = error.status ? error.message : "Sem conexão para consultar a Minha Oficina AI. Tente novamente.";
  } finally {
    garageObdInput.readOnly = false;
    garageObdButton.disabled = false;
  }
});

const garageCalculator = document.getElementById("garageCalculator");
document.getElementById("openGarageCalculator").addEventListener("click", () => garageCalculator.showModal());
document.getElementById("closeGarageCalculator").addEventListener("click", () => garageCalculator.close());
document.getElementById("garageCalculatorForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const { first, second, operation } = event.currentTarget.elements;
  const result = document.getElementById("garageCalculatorResult");
  const values = [first.value.trim(), second.value.trim()];
  if (!values.every((value) => /^[-+]?(?:\d+(?:[,.]\d*)?|[,.]\d+)$/.test(value))) {
    result.textContent = "Digite dois números válidos.";
    return;
  }
  const [a, b] = values.map((value) => Number(value.replace(",", ".")));
  if (operation.value === "/" && b === 0) {
    result.textContent = "Não é possível dividir por zero.";
    return;
  }
  const calculations = { "+": a + b, "-": a - b, "*": a * b, "/": a / b };
  const value = calculations[operation.value];
  result.textContent = Number.isFinite(value)
    ? new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 10 }).format(value)
    : "Resultado fora do intervalo.";
});
document.querySelector("#closeModalButton").addEventListener("click", closeToolModal);
document.querySelector("#cancelModalButton").addEventListener("click", closeToolModal);
document.querySelector("#photoPreview").addEventListener("click", () => elements.toolPhoto.click());
document.querySelector("#removePhotoButton").addEventListener("click", () => {
  state.currentPhoto = "";
  elements.toolPhoto.value = "";
  updatePhotoPreview();
});
elements.toolModal.addEventListener("click", (event) => {
  if (event.target === elements.toolModal) closeToolModal();
});
elements.toolPhoto.addEventListener("change", async () => {
  const file = elements.toolPhoto.files[0];
  if (!file) return;
  try {
    state.currentPhoto = await compressImage(file);
    updatePhotoPreview();
  } catch {
    showToast("Não foi possível carregar esta imagem.");
  }
});
elements.toolForm.addEventListener("submit", submitTool);
elements.profileForm.addEventListener("submit", submitProfile);
elements.profileWorkshopLogo.addEventListener("change", previewWorkshopLogo);
elements.profileWorkshopLogoRemove.addEventListener("click", toggleWorkshopLogoRemoval);
document.getElementById("togglePasswordForm").addEventListener("click", (event) => {
  const expanded = elements.changePasswordForm.classList.toggle("is-collapsed") === false;
  event.currentTarget.setAttribute("aria-expanded", String(expanded));
  event.currentTarget.textContent = expanded ? "Fechar" : "Alterar senha";
  if (!expanded) {
    elements.changePasswordForm.reset();
    elements.passwordSavedMessage.textContent = "";
  }
});
elements.changePasswordForm.addEventListener("submit", submitChangePassword);
elements.downloadBackupButton.addEventListener("click", downloadBackup);
elements.tvForm.addEventListener("submit", submitTvPanel);
for (const input of [elements.tvMechanic, elements.tvNotice, elements.tvHighlight, elements.tvAudioMuted]) {
  input.addEventListener("input", renderManagerTvPreview);
  input.addEventListener("change", renderManagerTvPreview);
}
elements.dispatchMechanic.addEventListener("change", renderAvailableMechanics);
elements.teamForm.addEventListener("submit", submitTeam);
elements.teamFormToggleButton.addEventListener("click", toggleTeamForm);
document.getElementById("generateManagerPassword").addEventListener("click", () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  elements.teamPassword.value = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  elements.teamPassword.type = "text";
  showToast("Senha gerada. Copie e envie ao gestor por um meio seguro.");
});
document.getElementById("ownerClientSearch").addEventListener("input", renderTeam);
document.querySelectorAll("[data-owner-filter]").forEach((button) => button.addEventListener("click", () => {
  document.querySelectorAll("[data-owner-filter]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
  renderTeam();
}));
document.getElementById("ownerNewManager").addEventListener("click", () => {
  document.querySelector('[data-section="team"][data-team-mode="create"]').click();
});
elements.dispatchServiceForm.addEventListener("submit", submitDispatchService);
const plateSearchPager = createServiceRecordsPager(elements.plateSearchResults, elements.plateSearchInput, renderPlateRecords, true);
const serviceHistoryPager = createServiceRecordsPager(elements.serviceHistoryList,
  document.getElementById("autonomousHistoryPlate"), renderHistoryRecords);
elements.profileEditButton.addEventListener("click", () => setProfileEditMode(true));
elements.useWorkshopLocationButton.addEventListener("click", useWorkshopCurrentLocation);
elements.manualWorkshopLocationButton.addEventListener("click", () => {
  showManualWorkshopLocation(elements.manualWorkshopLocationFields.hidden);
});
elements.loginForm.addEventListener("submit", submitLogin);
elements.loginEmail.addEventListener("input", () => setLoginVerificationNotice(false));
document.getElementById("toggleLoginPassword").addEventListener("click", (event) => {
  const showing = elements.loginPassword.type === "password";
  elements.loginPassword.type = showing ? "text" : "password";
  event.currentTarget.setAttribute("aria-label", showing ? "Ocultar senha" : "Mostrar senha");
  event.currentTarget.setAttribute("aria-pressed", String(showing));
});
document.getElementById("rememberLoginEmail").addEventListener("change", (event) => {
  if (!event.currentTarget.checked) rememberLoginEmail("");
});
document.querySelector("#openAutonomousApplication").addEventListener("click", showAutonomousApplication);
document.querySelector("#closeAutonomousApplication").addEventListener("click", () => showInviteRegister(false));
document.querySelector("#autonomousApplicationForm").addEventListener("submit", submitAutonomousApplication);
document.querySelector("#openAutonomousService").addEventListener("click", toggleAutonomousServiceForm);
document.querySelector("#autonomousSalesForm").addEventListener("submit", searchAutonomousSales);
document.getElementById("apiUsageForm").addEventListener("submit", loadApiUsage);
document.getElementById("garageSalesFilter").addEventListener("click", (event) => {
  const expanded = event.currentTarget.getAttribute("aria-expanded") === "true";
  setGarageSalesFilter(!expanded);
  if (!expanded) document.getElementById("autonomousSalesForm").elements.from.focus();
});
elements.inviteRegisterForm.addEventListener("submit", submitInviteRegistration);
elements.copyInviteLinkButton.addEventListener("click", copyInviteLink);
document.querySelector("#generateInviteLinkButton").addEventListener("click", () => {
  createRegistrationInvite().catch((error) => showToast(error.message));
});
window.addEventListener("focus", resumeApp);
window.addEventListener("online", resumeApp);
window.addEventListener("offline", noticeConnectionFailure);
window.addEventListener("pageshow", (event) => { if (event.persisted) void resumeApp(); });
document.addEventListener("visibilitychange", handleAppVisibility);
document.getElementById("retryConnection").addEventListener("click", resumeApp);
navigator.serviceWorker?.addEventListener("message", (event) => {
  if (event.data?.type === "refresh-services") void resumeApp();
  if (event.data?.type === "play-service-alert" && event.data.recipientId === state.user?.id) {
    const { sound, serviceId, approvedAt } = event.data;
    const played = ["dispatched", "approved"].includes(sound) && playServiceAlert(sound, serviceId, approvedAt);
    event.ports[0]?.postMessage(played);
    void resumeApp();
  }
});
elements.logoutButton.addEventListener("click", logout);
elements.installButton.addEventListener("click", installApp);
for (const id of ["closeInstallApp", "doneInstallApp"]) {
  document.getElementById(id).addEventListener("click", () => document.getElementById("installAppDialog").close());
}
elements.enableNotificationsButton.addEventListener("click", async () => {
  if (!(androidPushRegistered || webPushRegistered)) {
    setNotificationsAllowed(true);
    await enablePushNotifications();
    return;
  }
  const button = elements.enableNotificationsButton;
  button.disabled = true;
  setNotificationsAllowed(false);
  try {
    if (androidPushBridge) {
      await api("/api/push/android/unsubscribe", { method: "POST" });
      androidPushRegistered = false;
    } else {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await api("/api/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint: subscription.endpoint }) });
        await subscription.unsubscribe();
      }
      webPushRegistered = false;
    }
    setServiceSounds(false);
    updateServiceSoundButtons();
    showToast("Notificações e sons desativados neste aparelho.");
  } catch (error) {
    setNotificationsAllowed(true);
    showToast(error.message || "Não foi possível desativar as notificações.");
  } finally { button.disabled = false; }
});
document.addEventListener("click", unlockServiceAudio);
document.addEventListener("keydown", unlockServiceAudio);
elements.openTvButton.addEventListener("click", () => {
  const suffix = state.user?.organizationSlug ? `?org=${encodeURIComponent(state.user.organizationSlug)}` : "";
  window.open(`/tv${suffix}`, "_blank", "noopener");
});
elements.addYoutubeButton.addEventListener("click", addYoutubeMedia);
elements.uploadVideoButton.addEventListener("click", uploadLocalVideo);
elements.checkInButton.addEventListener("click", toggleAttendance);
elements.searchInput.addEventListener("input", renderTools);
elements.categoryFilter.addEventListener("change", renderTools);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && elements.toolModal.classList.contains("open")) closeToolModal();
});

const standaloneMode = window.matchMedia("(display-mode: standalone)");
const isAppleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const updateInstallButton = () => {
  elements.installButton.hidden = standaloneMode.matches || navigator.standalone === true || state.appInstalled === true;
};
standaloneMode.addEventListener("change", updateInstallButton);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  state.installPrompt = event;
  updateInstallButton();
});

window.addEventListener("appinstalled", () => {
  state.installPrompt = null;
  state.appInstalled = true;
  updateInstallButton();
  showToast("Aplicativo instalado.");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/service-worker.js"));
}

updateInstallButton();

loadApp();
