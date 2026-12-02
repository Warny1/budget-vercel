const STORAGE_KEY = "household-budget-app-v1";
const BACKUP_KEY = `${STORAGE_KEY}-backup`;
const SHARED_SESSION_KEY = `${STORAGE_KEY}-shared-session`;
const SUPABASE_SCRIPT_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
const SHARED_STATE_TABLE = "shared_budget_states";
const newId = (prefix) => globalThis.crypto?.randomUUID?.() || `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const PAYMENT_METHODS = ["카드(원)", "카드(수)", "현금", "계좌이체"];
const EXPENSE_SOURCES = ["공용", "원 용돈", "수연 용돈", "대납"];
const CANCELLATION_CATEGORY = "취소";
const ALLOWANCE_CARD_WON = "원 용돈카드";
const ALLOWANCE_CARD_SUYEON = "수연 용돈카드";
const DEFAULT_DASHBOARD_TITLE = "우리집 이번 달";
const DASHBOARD_MEMO_LIMIT = 10;
const SAVINGS_TYPES = ["비상금", "적금", "주식", "기타"];
const DEFAULT_SAVINGS_DETAILS = {
  "비상금": ["생활비", "병원비"],
  "적금": ["청약", "여행적금"],
  "주식": ["국내주식", "해외주식"],
  "기타": ["기타"],
};
const CATEGORY_COLORS = {
  "생활": "#A7D8F0",
  "식재료": "#BFE7C2",
  "외식": "#FFD6A5",
  "교통": "#C8D7FF",
  "고정": "#F7C7D9",
  "관계": "#D9C2F0",
  "쇼핑(Flex)": "#F8C8B8",
  "의료": "#BDEDE0",
  "문화": "#FFE6A7",
  "여행": "#C7E9F1",
  "기타": "#DDE3EA",
};
const FALLBACK_COLORS = ["#A7D8F0", "#BFE7C2", "#FFD6A5", "#C8D7FF", "#F7C7D9", "#D9C2F0", "#F8C8B8", "#BDEDE0"];
const PAYMENT_COLORS = {
  "국민(원)": "#DCEEFF",
  "삼성(원)": "#D8F1F0",
  "신한(원)": "#DFF0D8",
  "현대(원)": "#E5E4FF",
  "국민(수)": "#FFD9E8",
  "롯데(수)": "#FFE8B8",
  "현대(수)": "#F2DDF7",
  [ALLOWANCE_CARD_WON]: "#E0F5D9",
  [ALLOWANCE_CARD_SUYEON]: "#FFE0CC",
  "원": "#D7ECFF",
  "수연": "#FFD7C9",
};
const METHOD_FALLBACK_COLORS = {
  "카드(원)": "#DCEEFF",
  "카드(수)": "#FFE1D4",
  "현금": "#E2F5E8",
  "계좌이체": "#FFF0CF",
};
const DEFAULT_CARD_TARGETS = {
  "국민(원)": { primary: 300000, secondary: 0 },
  "삼성(원)": { primary: 300000, secondary: 0 },
  "신한(원)": { primary: 300000, secondary: 0 },
  "국민(수)": { primary: 200000, secondary: 0 },
  "롯데(수)": { primary: 400000, secondary: 0 },
  "현대(수)": { primary: 300000, secondary: 0 },
};
const DEFAULT_BUDGET_DETAILS = {
  "고정": ["은행이자", "관리비", "통신비", "보험"],
};
const DEFAULT_ALLOWANCE_LIMITS = {
  "원 용돈": 300000,
  "수연 용돈": 300000,
};

const sampleState = {
  settings: {
    categories: ["생활", "식재료", "외식", "교통", "고정", "관계", "쇼핑(Flex)", "의료", "문화", "여행", "기타"],
    incomeTypes: ["급여(원)", "급여(수)", "기타(원)", "기타(수)", "축의금", "환급"],
    monthlyBudgets: {},
    monthlyBudgetDetails: {},
    budgetExcludedCategories: [],
    budgetCustomCategories: [],
    dashboardMemo: DEFAULT_DASHBOARD_TITLE,
    savingsInitialAmount: 0,
    savingsInitialAmounts: {},
    savingsInitialDetailAmounts: {},
    savingsDetails: DEFAULT_SAVINGS_DETAILS,
    savingsHiddenDefaultTypes: [],
    recurringRules: [],
    recurringSkips: [],
    investmentPositions: [],
    loans: [],
    investmentExchangeRate: null,
    allowanceLimits: DEFAULT_ALLOWANCE_LIMITS,
    cardTargets: DEFAULT_CARD_TARGETS,
    paymentItems: [
      { group: "카드(원)", name: "국민(원)", method: "카드(원)" },
      { group: "카드(원)", name: "삼성(원)", method: "카드(원)" },
      { group: "카드(원)", name: "신한(원)", method: "카드(원)" },
      { group: "카드(원)", name: "현대(원)", method: "카드(원)" },
      { group: "카드(수)", name: "국민(수)", method: "카드(수)" },
      { group: "카드(수)", name: "롯데(수)", method: "카드(수)" },
      { group: "카드(수)", name: "현대(수)", method: "카드(수)" },
      { group: "현금", name: "현금", method: "현금" },
      { group: "계좌이체", name: "원", method: "계좌이체" },
      { group: "계좌이체", name: "수연", method: "계좌이체" },
    ],
  },
  expenses: [],
  incomes: [],
  savings: [],
  events: [],
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const won = new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW", maximumFractionDigits: 0 });
const lunarFormatter = new Intl.DateTimeFormat("ko-KR-u-ca-chinese", { month: "numeric", day: "numeric" });
const lunarDateCache = new Map();

function on(selector, eventName, handler) {
  const element = $(selector);
  if (element) element.addEventListener(eventName, handler);
}

function closestTarget(event, selector) {
  return event.target instanceof Element ? event.target.closest(selector) : null;
}

function showError(message) {
  const banner = $("#errorBanner");
  if (!banner) return;
  banner.textContent = message;
  banner.classList.remove("hidden");
}

let state = loadState();
let expenseViewMode = "all";
let expenseGroupFilter = null;
let expenseFilters = { category: "", method: "", payment: "", source: "" };
let expenseSearch = "";
let expenseVisibleLimit = 10;
let editingExpenseId = null;
let editingIncomeId = null;
let editingEventId = null;
let dashboardOverviewOpen = false;
let activeCardUsageName = "";
let activeHomeTab = "overview";
let activeExpenseFilterPicker = "";
let activeBudgetDetailCategory = "";
let activeSavingsType = SAVINGS_TYPES[0];
let activeSavingsDetail = "전체";
let activeSavingsView = "accounts";
let viewHistory = [];
let cloudClient = null;
let sharedSession = loadSharedSession();
let cloudSaveTimer = null;
let cloudRevision = 0;
let cloudBaseState = null;
let cloudLoaded = false;
let cloudWriteQueue = Promise.resolve();
let cloudSyncPromise = null;
let cloudRefreshTimer = null;
let applyingCloudState = false;
let cloudSetupPromise = null;
let supabaseLoadPromise = null;
let swipeStartX = 0;
let swipeStartY = 0;
let swipeStartedOnInteractive = false;

function clone(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}

function valuesEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function mergeStateValue(base, local, remote) {
  if (valuesEqual(local, base)) return clone(remote);
  if (valuesEqual(remote, base) || valuesEqual(local, remote)) return clone(local);
  if (Array.isArray(local) && Array.isArray(remote)) {
    const objectItems = [...local, ...remote].filter((item) => item && typeof item === "object");
    const keyName = objectItems.some((item) => item.id) ? "id" : objectItems.some((item) => item.name) ? "name" : "";
    if (keyName) {
      const baseMap = new Map((Array.isArray(base) ? base : []).map((item) => [item?.[keyName], item]));
      const localMap = new Map(local.map((item) => [item?.[keyName], item]));
      const remoteMap = new Map(remote.map((item) => [item?.[keyName], item]));
      return [...new Set([...localMap.keys(), ...remoteMap.keys(), ...baseMap.keys()])]
        .filter(Boolean)
        .map((key) => {
          const baseItem = baseMap.get(key);
          const localItem = localMap.get(key);
          const remoteItem = remoteMap.get(key);
          if (localItem === undefined) return valuesEqual(remoteItem, baseItem) ? null : clone(remoteItem);
          if (remoteItem === undefined) return valuesEqual(localItem, baseItem) ? null : clone(localItem);
          return mergeStateValue(baseItem, localItem, remoteItem);
        })
        .filter(Boolean);
    }
    return [...new Set([...local, ...remote])];
  }
  if (local && remote && typeof local === "object" && typeof remote === "object") {
    const baseObject = base && typeof base === "object" ? base : {};
    return Object.fromEntries([...new Set([...Object.keys(baseObject), ...Object.keys(local), ...Object.keys(remote)])].map((key) => [
      key,
      mergeStateValue(baseObject[key], local[key], remote[key]),
    ]).filter(([, value]) => value !== undefined));
  }
  return clone(local);
}

function mergeBudgetStates(base, local, remote) {
  return normalizeState(mergeStateValue(base || clone(sampleState), local, remote));
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return normalizeState(clone(sampleState));
  try {
    const parsed = JSON.parse(saved);
    return normalizeState({ ...clone(sampleState), ...parsed, settings: { ...clone(sampleState).settings, ...parsed.settings } });
  } catch {
    return normalizeState(clone(sampleState));
  }
}

function loadSharedSession() {
  const saved = localStorage.getItem(SHARED_SESSION_KEY);
  if (!saved) return null;
  try {
    const parsed = JSON.parse(saved);
    if (!parsed.householdId || !parsed.lookupKey || !parsed.secret) return null;
    return parsed;
  } catch {
    return null;
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.getRegistrations()
    .then((registrations) => registrations.forEach((registration) => registration.unregister()))
    .catch(() => {});
}

function cloudKeysConfigured() {
  const config = window.BUDGET_CONFIG || {};
  return Boolean(config.SUPABASE_URL && config.SUPABASE_ANON_KEY);
}

function cloudConfigured() {
  return Boolean(cloudKeysConfigured() && window.supabase?.createClient);
}

function supabaseProjectUrl() {
  const config = window.BUDGET_CONFIG || {};
  return String(config.SUPABASE_URL || "").replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
}

function bytesToBase64(bytes) {
  const array = new Uint8Array(bytes);
  let binary = "";
  for (let index = 0; index < array.length; index += 0x8000) {
    binary += String.fromCharCode(...array.slice(index, index + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function textBytes(value) {
  return new TextEncoder().encode(value);
}

async function sha256Hex(value) {
  const hash = await crypto.subtle.digest("SHA-256", textBytes(value));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function deriveSharedSession(householdId, password) {
  const cleanId = householdId.trim().toLowerCase();
  const cleanPassword = password.trim();
  if (!cleanId || !cleanPassword) throw new Error("아이디와 비밀번호를 입력해 주세요.");
  const secret = await sha256Hex(`원수살림:${cleanId}:${cleanPassword}`);
  return {
    householdId: cleanId,
    lookupKey: await sha256Hex(`원수살림-찾기:${cleanId}:${secret}`),
    secret,
  };
}

async function sharedCryptoKey(session = sharedSession) {
  const baseKey = await crypto.subtle.importKey("raw", textBytes(session.secret), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: textBytes("원수살림-v1"), info: textBytes(`state:${session.householdId}`) },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function encryptSharedState(data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await sharedCryptoKey();
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, textBytes(JSON.stringify(data)));
  return { version: 1, iv: bytesToBase64(iv), data: bytesToBase64(encrypted) };
}

async function decryptSharedState(payload) {
  if (!payload?.iv || !payload?.data) throw new Error("공유 데이터를 읽을 수 없어요.");
  const key = await sharedCryptoKey();
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(payload.iv) }, key, base64ToBytes(payload.data));
  return JSON.parse(new TextDecoder().decode(decrypted));
}

function loadSupabaseClient() {
  if (window.supabase?.createClient) return Promise.resolve();
  if (supabaseLoadPromise) return supabaseLoadPromise;
  supabaseLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SUPABASE_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Supabase 파일을 불러오지 못했어요.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = SUPABASE_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Supabase 파일을 불러오지 못했어요."));
    document.head.appendChild(script);
  });
  return supabaseLoadPromise;
}

function renderCloudStatus(message) {
  const field = $("#cloudStatus");
  const mobileIndicator = $("#mobileSyncIndicator");
  if (mobileIndicator) {
    const warning = !sharedSession || /실패|필요|찾지 못|확인 필요/.test(message || "");
    mobileIndicator.textContent = warning ? "!" : "✓";
    mobileIndicator.classList.toggle("disconnected", warning);
    mobileIndicator.setAttribute("aria-label", message || (warning ? "공유 로그인 필요" : "공유 동기화 연결됨"));
  }
  if (!field) return;
  if (message) {
    field.textContent = message;
    return;
  }
  if (!cloudKeysConfigured()) {
    field.textContent = "공유 저장소 설정 필요";
    return;
  }
  if (!cloudConfigured()) {
    field.textContent = "공유 저장소 연결 대기";
    return;
  }
  field.textContent = sharedSession ? `${sharedSession.householdId} 연결됨` : "공유 로그인 필요";
}

function cloudTimeLabel() {
  return new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
}

function stateSyncStats(snapshot) {
  const data = snapshot || { expenses: [], incomes: [], savings: [] };
  const dates = [...(data.expenses || []), ...(data.incomes || []), ...(data.savings || [])]
    .map((row) => row.date)
    .filter(Boolean)
    .sort();
  return {
    latest: dates.at(-1) || "기록 없음",
    expenses: (data.expenses || []).length,
    incomes: (data.incomes || []).length,
    savings: (data.savings || []).length,
  };
}

function renderCloudDiagnostics(remoteState = cloudBaseState, localState = state) {
  const field = $("#cloudDiagnostics");
  if (!field) return;
  if (!sharedSession) {
    field.textContent = "공유 로그인 후 서버와 기기 기록을 비교할 수 있어요.";
    return;
  }
  const remote = stateSyncStats(remoteState);
  const local = stateSyncStats(localState);
  const fingerprint = sharedSession.lookupKey.slice(0, 8).toUpperCase();
  field.textContent = `연결 확인값 ${fingerprint} · 서버 최신 ${remote.latest} (지출 ${remote.expenses}) · 이 기기 최신 ${local.latest} (지출 ${local.expenses})`;
}

function cloudErrorMessage(error, fallback) {
  const message = error?.message || "";
  if (message.includes("revision") || message.includes("save_shared_budget_state")) return "공유 SQL 업데이트 필요";
  if (message.includes("relation") || message.includes("does not exist")) return "공유 테이블 생성 필요";
  if (message.includes("permission") || message.includes("policy") || message.includes("RLS")) return "공유 테이블 권한 확인 필요";
  return fallback;
}

async function setupCloud() {
  if (cloudClient) return;
  if (cloudSetupPromise) return cloudSetupPromise;
  cloudSetupPromise = setupCloudConnection().finally(() => {
    cloudSetupPromise = null;
  });
  return cloudSetupPromise;
}

async function setupCloudConnection() {
  renderCloudStatus();
  if (!cloudKeysConfigured()) return;
  try {
    await loadSupabaseClient();
  } catch (error) {
    renderCloudStatus(error.message);
    return;
  }
  const config = window.BUDGET_CONFIG;
  cloudClient = window.supabase.createClient(supabaseProjectUrl(), config.SUPABASE_ANON_KEY);
  renderCloudStatus();
  if (sharedSession) await loadCloudState();
}

function cloudCheckpointKey() {
  return `${STORAGE_KEY}-sync:${sharedSession.lookupKey}`;
}

function persistCloudCheckpoint(base, revision) {
  localStorage.setItem(cloudCheckpointKey(), JSON.stringify({ base, revision }));
}

async function loadCloudState() {
  if (!cloudClient || !sharedSession) return;
  const loadingSession = sharedSession;
  const wasLoaded = cloudLoaded;
  cloudLoaded = false;
  if (!cloudBaseState) {
    try {
      const saved = JSON.parse(localStorage.getItem(cloudCheckpointKey()) || "null");
      if (saved?.base) { cloudBaseState = saved.base; cloudRevision = Number(saved.revision || 0); }
    } catch { /* A damaged checkpoint must not discard the local ledger. */ }
  }
  renderCloudStatus("공유 가계부 불러오는 중");
  const { data, error } = await cloudClient
    .from(SHARED_STATE_TABLE)
    .select("payload, revision")
    .eq("household_key", sharedSession.lookupKey)
    .maybeSingle();
  if (sharedSession !== loadingSession) return;
  if (error) {
    cloudLoaded = wasLoaded;
    renderCloudStatus(cloudErrorMessage(error, "공유 가계부 불러오기 실패"));
    return;
  }
  if (data?.payload) {
    try {
      const cloudState = normalizeState(await decryptSharedState(data.payload));
      if (sharedSession !== loadingSession) return;
      applyingCloudState = true;
      const previousLocal = clone(state);
      localStorage.setItem(`${STORAGE_KEY}-before-cloud-load`, JSON.stringify(previousLocal));
      state = mergeBudgetStates(cloudBaseState || clone(sampleState), state, cloudState);
      cloudBaseState = clone(cloudState);
      cloudRevision = Number(data.revision || 0);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      persistCloudCheckpoint(cloudBaseState, cloudRevision);
      applyingCloudState = false;
      cloudLoaded = true;
      renderAll();
      renderCloudDiagnostics(cloudState, state);
      renderCloudStatus(`공유 불러옴 · ${cloudTimeLabel()} · 서버 최신 ${stateSyncStats(cloudState).latest}`);
      if (!valuesEqual(state, cloudBaseState)) await saveCloudState(true);
      return;
    } catch {
      applyingCloudState = false;
      cloudLoaded = wasLoaded;
      renderCloudStatus("공유 데이터 적용 실패 · 기기 내역은 백업되어 있어요");
      return;
    }
  }
  renderCloudStatus("해당 공유 가계부를 찾지 못했어요. 아이디와 비밀번호를 확인해 주세요.");
  if (!confirm("해당 로그인 정보의 공유 가계부가 없습니다. 새 공유 가계부를 만들까요? 기존 가계부를 찾는 중이라면 취소하세요.")) return;
  cloudBaseState = null;
  cloudRevision = 0;
  cloudLoaded = true;
  await saveCloudState(true);
}

async function saveCloudState(immediate = false) {
  if (!cloudClient || !sharedSession || applyingCloudState || !cloudLoaded) return;
  const sessionKey = sharedSession.lookupKey;
  const write = async () => {
    if (!cloudLoaded || sharedSession?.lookupKey !== sessionKey) return;
    let localSnapshot = clone(state);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const payload = await encryptSharedState(localSnapshot);
      const { data, error } = await cloudClient.rpc("save_shared_budget_state", {
        p_household_key: sharedSession.lookupKey,
        p_household_name: sharedSession.householdId,
        p_payload: payload,
        p_expected_revision: cloudRevision,
      });
      if (error) {
        renderCloudStatus(cloudErrorMessage(error, "공유 저장 실패"));
        return;
      }
      const result = Array.isArray(data) ? data[0] : data;
      if (result?.saved) {
        cloudRevision = Number(result.current_revision || cloudRevision + 1);
        cloudBaseState = clone(localSnapshot);
        persistCloudCheckpoint(cloudBaseState, cloudRevision);
        renderCloudDiagnostics(localSnapshot, state);
        renderCloudStatus(`${attempt ? "충돌 병합 후 저장됨" : "공유 저장됨"} · ${cloudTimeLabel()} · 최신 ${stateSyncStats(localSnapshot).latest}`);
        return;
      }
      if (!result?.current_payload) {
        renderCloudStatus("공유 저장 충돌 확인 필요");
        return;
      }
      const remoteState = normalizeState(await decryptSharedState(result.current_payload));
      const mergedSnapshot = mergeBudgetStates(cloudBaseState, localSnapshot, remoteState);
      state = mergeBudgetStates(localSnapshot, state, mergedSnapshot);
      localSnapshot = clone(state);
      cloudBaseState = clone(remoteState);
      cloudRevision = Number(result.current_revision || 0);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      renderAll();
    }
    renderCloudStatus("동시 수정이 많아 다시 동기화해 주세요");
  };
  clearTimeout(cloudSaveTimer);
  if (immediate) {
    cloudWriteQueue = cloudWriteQueue.then(write, write);
    await cloudWriteQueue;
    return;
  }
  cloudSaveTimer = setTimeout(() => {
    cloudWriteQueue = cloudWriteQueue.then(write, write);
    cloudWriteQueue.catch(() => renderCloudStatus("공유 저장 실패"));
  }, 500);
}

async function refreshCloudState(force = false) {
  if (!sharedSession || (!force && document.visibilityState !== "visible")) return;
  if (cloudSyncPromise) {
    if (force) renderCloudStatus(`이미 동기화 중 · ${cloudTimeLabel()}`);
    try {
      await cloudSyncPromise;
    } catch { /* The original sync reports its own error. */ }
    return;
  }
  const syncButton = force ? $("#syncCloudNow") : null;
  if (syncButton) syncButton.disabled = true;
  if (force) renderCloudStatus(`공유 동기화 중 · ${cloudTimeLabel()}`);
  const syncTask = (async () => {
    if (!cloudClient) {
      await setupCloud();
      if (!cloudClient) renderCloudStatus(`공유 연결 실패 · ${cloudTimeLabel()}`);
      return;
    }
    clearTimeout(cloudSaveTimer);
    try {
      await cloudWriteQueue;
    } catch { /* A fresh load below can recover from a failed queued save. */ }
    await loadCloudState();
  })();
  cloudSyncPromise = syncTask;
  try {
    await syncTask;
  } catch (error) {
    renderCloudStatus(`${cloudErrorMessage(error, "공유 동기화 실패")} · ${cloudTimeLabel()}`);
  } finally {
    if (syncButton) syncButton.disabled = false;
    if (cloudSyncPromise === syncTask) cloudSyncPromise = null;
  }
}

function startCloudRefresh() {
  clearInterval(cloudRefreshTimer);
  cloudRefreshTimer = setInterval(() => {
    refreshCloudState();
  }, 30000);
}

async function initializeCloudRefresh() {
  try {
    await setupCloud();
  } catch (error) {
    renderCloudStatus(`${cloudErrorMessage(error, "공유 연결 실패")} · ${cloudTimeLabel()}`);
  } finally {
    startCloudRefresh();
  }
}

async function connectSharedBudget() {
  if (!cloudClient) await setupCloud();
  if (!cloudClient) {
    renderCloudStatus("공유 저장소 설정 필요");
    return;
  }
  try {
    const nextSession = await deriveSharedSession($("#sharedBudgetId").value, $("#sharedBudgetPassword").value);
    if (sharedSession && nextSession.lookupKey !== sharedSession.lookupKey) {
      renderCloudStatus("다른 가계부로 변경하려면 먼저 JSON 백업 후 연결을 해제해 주세요.");
      return;
    }
    clearTimeout(cloudSaveTimer);
    await cloudWriteQueue.catch(() => {});
    sharedSession = nextSession;
    localStorage.setItem(SHARED_SESSION_KEY, JSON.stringify(sharedSession));
    $("#sharedBudgetPassword").value = "";
    renderCloudStatus("공유 가계부 연결 중");
    await loadCloudState();
  } catch (error) {
    renderCloudStatus(error.message);
  }
}

function cloudConnectionCode(session = sharedSession) {
  if (!session) return "";
  const payload = JSON.stringify({ v: 1, h: session.householdId, k: session.lookupKey, s: session.secret });
  return bytesToBase64(textBytes(payload)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function sharedSessionFromCode(value) {
  const normalized = String(value || "").trim().replaceAll("-", "+").replaceAll("_", "/");
  const padding = "=".repeat((4 - (normalized.length % 4)) % 4);
  const parsed = JSON.parse(new TextDecoder().decode(base64ToBytes(normalized + padding)));
  if (parsed?.v !== 1 || !parsed.h || !/^[a-f0-9]{64}$/i.test(parsed.k || "") || !/^[a-f0-9]{64}$/i.test(parsed.s || "")) {
    throw new Error("올바른 연결 코드가 아니에요.");
  }
  return { householdId: String(parsed.h), lookupKey: parsed.k.toLowerCase(), secret: parsed.s.toLowerCase() };
}

async function copyCloudConnectionCode() {
  if (!sharedSession) {
    alert("먼저 공유 가계부에 연결해 주세요.");
    return;
  }
  const code = cloudConnectionCode();
  try {
    await navigator.clipboard.writeText(code);
    alert(`연결 코드가 복사됐어요. 연결 확인값 ${sharedSession.lookupKey.slice(0, 8).toUpperCase()}인 기기에만 붙여넣어 주세요.`);
  } catch {
    prompt("아래 연결 코드를 길게 눌러 복사하세요.", code);
  }
}

async function connectWithCloudCode() {
  const value = prompt("연결된 기기에서 복사한 연결 코드를 붙여넣으세요.");
  if (!value) return;
  try {
    const nextSession = sharedSessionFromCode(value);
    if (!cloudClient) await setupCloud();
    if (!cloudClient) throw new Error("공유 저장소에 연결할 수 없어요.");
    clearTimeout(cloudSaveTimer);
    await cloudWriteQueue.catch(() => {});
    localStorage.setItem(`${STORAGE_KEY}-before-code-connect`, JSON.stringify(state));
    if (sharedSession) localStorage.setItem(`${SHARED_SESSION_KEY}-before-code-connect`, JSON.stringify(sharedSession));
    sharedSession = nextSession;
    cloudBaseState = null;
    cloudRevision = 0;
    cloudLoaded = false;
    localStorage.setItem(SHARED_SESSION_KEY, JSON.stringify(sharedSession));
    const idField = $("#sharedBudgetId");
    if (idField) idField.value = sharedSession.householdId;
    renderCloudStatus("연결 코드로 공유 가계부 불러오는 중");
    await loadCloudState();
  } catch (error) {
    renderCloudStatus(error?.message || "연결 코드를 적용하지 못했어요.");
  }
}

async function signOutCloud() {
  clearTimeout(cloudSaveTimer);
  await cloudWriteQueue.catch(() => {});
  localStorage.setItem(`${STORAGE_KEY}-before-signout`, JSON.stringify(state));
  cloudLoaded = false;
  sharedSession = null;
  cloudRevision = 0;
  cloudBaseState = null;
  localStorage.removeItem(SHARED_SESSION_KEY);
  renderAll();
  renderCloudStatus("연결 해제됨 · 기기 기록은 유지됨");
}

function normalizeState(source) {
  const next = clone(source);
  next.settings.categories = (next.settings.categories || clone(sampleState).settings.categories)
    .filter((category) => category !== CANCELLATION_CATEGORY);
  next.settings.monthlyBudgets = Object.fromEntries(
    Object.entries(next.settings.monthlyBudgets || {}).map(([name, amount]) => [name, Math.max(Number(amount) || 0, 0)]),
  );
  next.settings.monthlyBudgetDetails = Object.fromEntries(
    Object.entries(next.settings.monthlyBudgetDetails || {}).map(([category, items]) => [
      category,
      Array.isArray(items) ? items.map((item) => ({
        id: item.id || newId("budget-detail"),
        name: String(item.name || "").trim(),
        amount: Math.max(Number(item.amount) || 0, 0),
      })) : [],
    ]),
  );
  Object.entries(next.settings.monthlyBudgetDetails).forEach(([category, items]) => {
    if (items.length) next.settings.monthlyBudgets[category] = items.reduce((total, item) => total + item.amount, 0);
  });
  next.settings.budgetExcludedCategories = [...new Set(next.settings.budgetExcludedCategories || [])];
  next.settings.budgetCustomCategories = [...new Set(next.settings.budgetCustomCategories || [])]
    .filter((name) => name && !next.settings.categories.includes(name) && name !== "저축" && name !== CANCELLATION_CATEGORY);
  next.settings.dashboardMemo = String(next.settings.dashboardMemo || DEFAULT_DASHBOARD_TITLE).trim().slice(0, DASHBOARD_MEMO_LIMIT) || DEFAULT_DASHBOARD_TITLE;
  next.settings.allowanceLimits = Object.fromEntries(
    Object.entries({ ...DEFAULT_ALLOWANCE_LIMITS, ...(next.settings.allowanceLimits || {}) })
      .map(([name, amount]) => [name, Math.max(Number(amount) || 0, 0)]),
  );
  const hasSavingsDetails = next.settings.savingsDetails && typeof next.settings.savingsDetails === "object";
  next.settings.savingsDetails = Object.fromEntries(
    SAVINGS_TYPES.map((type) => [
      type,
      [...new Set([
        ...((hasSavingsDetails ? next.settings.savingsDetails?.[type] : DEFAULT_SAVINGS_DETAILS[type]) || []),
      ].map((detail) => String(detail || "").trim()).filter(Boolean).filter((detail) => detail !== "기본"))],
    ]),
  );
  next.settings.savingsHiddenDefaultTypes = [...new Set(next.settings.savingsHiddenDefaultTypes || [])]
    .filter((type) => SAVINGS_TYPES.includes(type));
  next.settings.savingsHiddenDefaultTypes = next.settings.savingsHiddenDefaultTypes
    .filter((type) => (next.settings.savingsDetails[type] || []).length > 0);
  const legacySavingsInitialAmount = Math.max(Number(next.settings.savingsInitialAmount || 0), 0);
  const legacyTypeInitialAmounts = next.settings.savingsInitialAmounts || {};
  const hasDetailInitialAmounts = next.settings.savingsInitialDetailAmounts && typeof next.settings.savingsInitialDetailAmounts === "object";
  next.settings.savingsInitialDetailAmounts = Object.fromEntries(
    SAVINGS_TYPES.map((type) => {
      const details = [
        ...(next.settings.savingsHiddenDefaultTypes.includes(type) ? [] : ["기본"]),
        ...(next.settings.savingsDetails[type] || []),
      ];
      const detailAmounts = Object.fromEntries(details.map((detail) => [
        detail,
        Math.max(Number(next.settings.savingsInitialDetailAmounts?.[type]?.[detail] || 0), 0),
      ]));
      if (!hasDetailInitialAmounts) {
        detailAmounts["기본"] = Math.max(Number(legacyTypeInitialAmounts[type] || 0), 0);
      }
      return [type, detailAmounts];
    }),
  );
  if (legacySavingsInitialAmount && !Object.values(next.settings.savingsInitialDetailAmounts).some((details) => Object.values(details).some(Boolean))) {
    next.settings.savingsInitialDetailAmounts[SAVINGS_TYPES[0]]["기본"] = legacySavingsInitialAmount;
  }
  next.settings.savingsInitialAmounts = Object.fromEntries(
    SAVINGS_TYPES.map((type) => [
      type,
      Object.values(next.settings.savingsInitialDetailAmounts[type] || {}).reduce((total, amount) => total + Number(amount || 0), 0),
    ]),
  );
  next.settings.savingsInitialAmount = Object.values(next.settings.savingsInitialAmounts).reduce((total, amount) => total + amount, 0);
  next.settings.recurringRules = (next.settings.recurringRules || []).map((rule) => {
    const kind = rule.kind === "expense" ? "expense" : "saving";
    const type = SAVINGS_TYPES.includes(rule.type) ? rule.type : "적금";
    const detailOptions = [
      ...(next.settings.savingsHiddenDefaultTypes.includes(type) ? [] : ["기본"]),
      ...(next.settings.savingsDetails?.[type] || []),
    ];
    const method = PAYMENT_METHODS.includes(rule.method) ? rule.method : "현금";
    const paymentItems = next.settings.paymentItems || [];
    const payment = paymentItems.some((item) => item.name === rule.payment && item.method === method)
      ? rule.payment
      : paymentItems.find((item) => item.method === method)?.name || "현금";
    return {
      id: rule.id || newId("recurring"),
      kind,
      day: Math.min(Math.max(Number(rule.day || 1), 1), 31),
      amount: Math.max(Number(rule.amount || 0), 0),
      memo: String(rule.memo || "").trim(),
      type,
      detail: detailOptions.includes(rule.detail) ? rule.detail : detailOptions[0] || "기본",
      category: next.settings.categories.includes(rule.category) ? rule.category : "고정",
      method,
      payment,
      active: rule.active !== false,
      startMonth: rule.startMonth || "2026-10",
      endMonth: rule.endMonth || "",
    };
  }).filter((rule) => rule.amount > 0);
  next.settings.recurringSkips = [...new Set(next.settings.recurringSkips || [])].map(String);
  const supportedInvestmentExchanges = ["KRX", "KOSDAQ", "NASDAQ", "NYSE", "NYSEARCA"];
  const supportedInvestmentOwners = ["원", "수연"];
  next.settings.investmentPositions = (next.settings.investmentPositions || []).map((position) => {
    const exchange = supportedInvestmentExchanges.includes(position.exchange) ? position.exchange : "KRX";
    const currency = ["KRX", "KOSDAQ"].includes(exchange) ? "KRW" : "USD";
    return {
      id: position.id || newId("investment"),
      owner: supportedInvestmentOwners.includes(position.owner) ? position.owner : "미지정",
      exchange,
      symbol: String(position.symbol || "").trim().toUpperCase(),
      name: String(position.name || "").trim().slice(0, 24),
      currency,
      investedAmount: Math.max(Number(position.investedAmount || 0), 0),
      averagePrice: Math.max(Number(position.averagePrice || 0), 0),
      lastPrice: Number(position.lastPrice) > 0 ? Number(position.lastPrice) : null,
      changePercent: Number.isFinite(Number(position.changePercent)) ? Number(position.changePercent) : null,
      quoteDate: String(position.quoteDate || ""),
      quotedAt: String(position.quotedAt || ""),
    };
  }).filter((position) => position.symbol && position.investedAmount > 0 && position.averagePrice > 0);
  const exchangeRate = next.settings.investmentExchangeRate || {};
  next.settings.investmentExchangeRate = Number(exchangeRate.usdKrw) > 0 ? {
    usdKrw: Number(exchangeRate.usdKrw),
    quoteDate: String(exchangeRate.quoteDate || ""),
    quotedAt: String(exchangeRate.quotedAt || ""),
  } : null;
  next.settings.cardTargets = { ...DEFAULT_CARD_TARGETS, ...(next.settings.cardTargets || {}) };
  if (next.settings.cardTargets["국제(수)"] !== undefined) {
    next.settings.cardTargets["국민(수)"] = next.settings.cardTargets["국제(수)"];
    delete next.settings.cardTargets["국제(수)"];
  }
  if (next.settings.cardTargets["국체(수)"] !== undefined) {
    next.settings.cardTargets["국민(수)"] = next.settings.cardTargets["국체(수)"];
    delete next.settings.cardTargets["국체(수)"];
  }
  delete next.settings.cardTargets[ALLOWANCE_CARD_WON];
  delete next.settings.cardTargets[ALLOWANCE_CARD_SUYEON];
  next.settings.cardTargets = Object.fromEntries(Object.entries(next.settings.cardTargets).map(([name, target]) => [name, normalizeCardTarget(target)]));
  next.settings.paymentItems = (next.settings.paymentItems || []).map((item) => {
    if (item.name === "국제(수)" || item.name === "국체(수)") return { ...item, name: "국민(수)" };
    if (item.method === "카드" && (item.group === "카드(원)" || item.group === "카드(수)")) {
      return { ...item, method: item.group };
    }
    return item;
  }).filter((item) => !isAllowancePaymentName(item.name));
  next.settings.paymentItems = Array.from(new Map(next.settings.paymentItems.map((item) => [item.name, item])).values());
  if (!next.settings.paymentItems.some((item) => item.method === "현금")) {
    next.settings.paymentItems.push({ group: "현금", name: "현금", method: "현금" });
  }
  next.settings.recurringRules = next.settings.recurringRules.map((rule) => {
    if (rule.kind !== "expense") return rule;
    const method = allowanceMethodFor(rule.payment) || rule.method || "현금";
    const payment = isAllowancePaymentName(rule.payment) || !next.settings.paymentItems.some((item) => item.name === rule.payment)
      ? fallbackPaymentForMethod(next.settings.paymentItems, method)
      : rule.payment;
    const item = next.settings.paymentItems.find((row) => row.name === payment);
    return { ...rule, method: item?.method || method, payment };
  });
  next.expenses = next.expenses.map((row) => {
    const legacyAllowance = allowanceSourceFor(row.payment) || allowanceSourceFor(row.source);
    let paymentName = row.payment;
    if (row.payment === "국제(수)" || row.payment === "국체(수)") paymentName = "국민(수)";
    const preferredMethod = allowanceMethodFor(row.payment) || (row.method === "카드" ? "" : row.method);
    if (isAllowancePaymentName(paymentName)) paymentName = fallbackPaymentForMethod(next.settings.paymentItems, preferredMethod);
    const item = next.settings.paymentItems.find((payment) => payment.name === paymentName);
    const method = item?.method || preferredMethod || row.method || "현금";
    const source = isProxyExpense(row) ? "대납" : legacyAllowance || (EXPENSE_SOURCES.includes(row.source) ? row.source : "공용");
    return {
      ...row,
      category: row.category === CANCELLATION_CATEGORY ? "기타" : row.category,
      amount: Math.abs(Number(row.amount || 0)),
      method,
      payment: paymentName || fallbackPaymentForMethod(next.settings.paymentItems, method),
      source,
      cancelled: Boolean(row.cancelled || row.category === CANCELLATION_CATEGORY),
      ...(row.recurringRuleId ? { recurringRuleId: row.recurringRuleId, recurringMonth: row.recurringMonth } : {}),
      ...(row.recurringConfirmed ? { recurringConfirmed: true } : {}),
    };
  });
  next.savings = (next.savings || []).map((row) => ({
    id: row.id || newId("saving"),
    date: row.date || todayKey(),
    amount: Number(row.amount) || 0,
    type: SAVINGS_TYPES.includes(row.type) ? row.type : SAVINGS_TYPES[0],
    detail: String(row.detail || "기본").trim(),
    memo: String(row.memo || "").trim(),
    ...(row.transferId ? { transferId: row.transferId } : {}),
    ...(row.recurringRuleId ? { recurringRuleId: row.recurringRuleId, recurringMonth: row.recurringMonth } : {}),
  })).filter((row) => row.date && row.amount !== 0);
  next.events = (next.events || []).map(normalizeEvent).filter((event) => event.title);
  return next;
}

function normalizeEvent(event) {
  const calendar = event.calendar === "lunar" ? "lunar" : "solar";
  const repeat = ["once", "yearly", "monthly"].includes(event.repeat) ? event.repeat : "once";
  const date = event.date || "";
  const month = Number(event.month || date.slice(5, 7) || 0);
  const day = Number(event.day || date.slice(8, 10) || 0);
  const year = Number(event.year || date.slice(0, 4) || 0);
  return {
    id: event.id || newId("event"),
    title: String(event.title || "").trim(),
    calendar,
    repeat,
    date,
    year,
    month,
    day,
    memo: String(event.memo || "").trim(),
  };
}

function normalizeCardTarget(target) {
  if (typeof target === "number") return { primary: target, secondary: 0 };
  return {
    primary: Number(target?.primary || 0),
    secondary: Number(target?.secondary || 0),
  };
}

function ensurePaymentItem(items, item) {
  if (!items.some((row) => row.name === item.name)) items.push(item);
}

function isAllowancePaymentName(name) {
  return [ALLOWANCE_CARD_WON, ALLOWANCE_CARD_SUYEON, "원 용돈", "수연이 용돈"].includes(name);
}

function allowanceSourceFor(value) {
  if (value === ALLOWANCE_CARD_WON || value === "원 용돈") return "원 용돈";
  if (value === ALLOWANCE_CARD_SUYEON || value === "수연이 용돈" || value === "수연 용돈") return "수연 용돈";
  if (value === "용돈 사용") return "용돈 사용";
  return "";
}

function allowanceMethodFor(payment) {
  if (payment === ALLOWANCE_CARD_WON || payment === "원 용돈") return "카드(원)";
  if (payment === ALLOWANCE_CARD_SUYEON || payment === "수연이 용돈") return "카드(수)";
  return "";
}

function fallbackPaymentForMethod(items, method) {
  return items.find((item) => item.method === method && !isAllowancePaymentName(item.name))?.name
    || items.find((item) => item.method === "현금")?.name
    || "현금";
}

function saveState() {
  const previous = localStorage.getItem(STORAGE_KEY);
  const next = JSON.stringify(state);
  if (previous && previous !== next) localStorage.setItem(BACKUP_KEY, previous);
  localStorage.setItem(STORAGE_KEY, next);
  if (sharedSession && !cloudLoaded) renderCloudStatus("기기에 저장됨 · 공유 연결 확인 필요");
  saveCloudState();
}

function currentMonth() {
  return $("#monthPicker").value;
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function dateKey(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function toDateKey(date) {
  return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function todayKey() {
  return toDateKey(new Date());
}

function currentMonthKey() {
  return todayKey().slice(0, 7);
}

function defaultDateForMonth(month = currentMonth()) {
  const today = todayKey();
  return today.startsWith(month) ? today : `${month}-01`;
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function monthLabel(month) {
  const [year, monthNo] = month.split("-");
  return `${year}년 ${Number(monthNo)}월`;
}

function inMonth(row, month) {
  return row.date?.startsWith(month);
}

function beforeMonth(row, month) {
  return row.date?.slice(0, 7) < month;
}

function getPaymentItem(name) {
  return state.settings.paymentItems.find((item) => item.name === name);
}

function getPaymentItemByGroup(group) {
  return state.settings.paymentItems.find((item) => item.group === group);
}

function paymentItemsForMethod(method) {
  return state.settings.paymentItems.filter((item) => item.method === method);
}

function savingsDetailsForType(type = activeSavingsType) {
  const baseDetails = state.settings.savingsHiddenDefaultTypes?.includes(type) ? [] : ["기본"];
  return [...new Set([...baseDetails, ...(state.settings.savingsDetails?.[type] || [])]
    .map((detail) => String(detail || "").trim())
    .filter(Boolean))];
}

function savingsInitialForType(type = activeSavingsType) {
  return Object.values(state.settings.savingsInitialDetailAmounts?.[type] || {})
    .reduce((total, amount) => total + Number(amount || 0), 0);
}

function savingsInitialForDetail(type = activeSavingsType, detail = activeSavingsDetail) {
  if (detail === "전체") return savingsInitialForType(type);
  return Number(state.settings.savingsInitialDetailAmounts?.[type]?.[detail] || 0);
}

function syncSavingsInitialTotals() {
  state.settings.savingsInitialAmounts = Object.fromEntries(
    SAVINGS_TYPES.map((type) => [type, savingsInitialForType(type)]),
  );
  state.settings.savingsInitialAmount = Object.values(state.settings.savingsInitialAmounts)
    .reduce((total, amount) => total + Number(amount || 0), 0);
}

function expensePaymentNames() {
  return [...new Set([
    ...state.settings.paymentItems.map((item) => item.name),
    ...state.expenses.map((row) => row.payment).filter(Boolean),
  ])];
}

function paymentGroup(row) {
  return getPaymentItem(row.payment)?.group || row.method || "";
}

function sum(rows) {
  return rows.reduce((total, row) => total + Number(row.amount || 0), 0);
}

function loanPrincipalPaid(rows) {
  return rows.reduce((total, row) => total + (row.loanId ? Number(row.loanPrincipal || 0) : 0), 0);
}

function loanPayments(loanId) {
  return state.expenses.filter((row) => row.loanId === loanId);
}

function renderLoans() {
  const list = $("#loanList");
  if (!list) return;
  const openHistories = new Set([...list.querySelectorAll("details[open]")].map((item) => item.dataset.loanHistory));
  let totalRemaining = 0;
  list.innerHTML = (state.settings.loans || []).map((loan) => {
    const payments = loanPayments(loan.id).sort((a, b) => b.date.localeCompare(a.date));
    const remaining = Math.max(0, loan.principal - loanPrincipalPaid(payments));
    const monthly = payments.filter((row) => inMonth(row, currentMonth()));
    totalRemaining += remaining;
    return `
      <article class="loan-card">
        <h4>${escapeHtml(loan.label)}</h4>
        <p>남은 원금 <strong>${won.format(remaining)}</strong></p>
        <p class="loan-meta">빌린 원금 ${won.format(loan.principal)} · 상환 시작 ${monthLabel(loan.startMonth)}</p>
        <p>${monthLabel(currentMonth())} 납부 <strong>${won.format(loanPrincipalPaid(monthly) + sum(monthly))}</strong></p>
        <div class="row-actions">
          <button class="primary-button" data-loan-action="pay" data-loan-id="${escapeHtml(loan.id)}" type="button">납부 기록</button>
          <button class="ghost-button" data-loan-action="edit" data-loan-id="${escapeHtml(loan.id)}" type="button">대출 수정</button>
          ${payments.length ? "" : `<button class="ghost-button" data-loan-action="delete" data-loan-id="${escapeHtml(loan.id)}" type="button">삭제</button>`}
        </div>
        ${payments.length ? `<details data-loan-history="${escapeHtml(loan.id)}"${openHistories.has(loan.id) ? " open" : ""}><summary>상환 내역 ${payments.length}건</summary>
          ${payments.map((row) => `
            <div class="loan-payment-row">
              <strong>${escapeHtml(row.date)} · ${won.format(row.loanPrincipal + row.amount)}</strong>
              <span class="loan-meta">원금 ${won.format(row.loanPrincipal)} · 이자 ${won.format(row.amount)}</span>
              <div class="row-actions">
                <button class="edit-button" data-loan-action="edit-payment" data-loan-id="${escapeHtml(loan.id)}" data-payment-id="${escapeHtml(row.id)}" type="button">수정</button>
                <button class="delete-button" data-loan-action="delete-payment" data-loan-id="${escapeHtml(loan.id)}" data-payment-id="${escapeHtml(row.id)}" type="button">삭제</button>
              </div>
            </div>`).join("")}
        </details>` : ""}
      </article>`;
  }).join("") || '<p class="settings-note">등록된 대출이 없어요.</p>';
  $("#assetLoanTabAmount").textContent = won.format(totalRemaining);
}

function saveLoan(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const label = String(values.get("label")).trim();
  const principal = Number(values.get("principal"));
  const startMonth = String(values.get("startMonth")).trim();
  const loans = state.settings.loans || [];
  const existing = loans.find((loan) => loan.id === form.dataset.loanId);
  if (form.dataset.loanId && !existing) return alert("수정할 대출을 찾을 수 없어요.");
  if (!label || !Number.isSafeInteger(principal) || principal <= 0 || !/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth)) {
    return alert("대출 이름, 원금, 상환 시작월을 확인해 주세요.");
  }
  if (existing && principal < loanPrincipalPaid(loanPayments(existing.id))) {
    return alert("빌린 원금은 이미 갚은 원금보다 작을 수 없어요.");
  }
  const loan = { id: existing?.id || newId("loan"), label, principal, startMonth };
  state.settings.loans = existing ? loans.map((item) => item.id === loan.id ? loan : item) : [...loans, loan];
  loanPayments(loan.id).forEach((row) => { row.memo = `${label} 이자`; });
  form.reset();
  saveState();
  renderAll();
}

function saveLoanPayment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const loan = (state.settings.loans || []).find((item) => item.id === form.dataset.loanId);
  if (!loan) return alert("대출을 찾을 수 없어요.");
  const payments = loanPayments(loan.id);
  const existing = payments.find((row) => row.id === form.dataset.paymentId);
  if (form.dataset.paymentId && !existing) return alert("수정할 상환 기록을 찾을 수 없어요.");
  const values = new FormData(form);
  const date = String(values.get("date"));
  const principal = Number(values.get("principal"));
  const interest = Number(values.get("interest"));
  if (!date || date > todayKey() || !Number.isSafeInteger(principal) || !Number.isSafeInteger(interest)
    || principal < 0 || interest < 0 || principal + interest <= 0) {
    return alert("실제로 납부한 날짜와 금액을 입력해 주세요.");
  }
  const alreadyPaid = loanPrincipalPaid(payments.filter((row) => row.id !== existing?.id));
  if (principal > loan.principal - alreadyPaid) return alert("납부 원금이 남은 원금보다 커요.");
  const row = {
    id: existing?.id || newId("loan-payment"), loanId: loan.id, loanPrincipal: principal, date,
    amount: interest, memo: `${loan.label} 이자`, category: "기타", method: "계좌이체", payment: "원", source: "공용",
  };
  state.expenses = existing ? state.expenses.map((item) => item.id === row.id ? row : item) : [...state.expenses, row];
  form.reset();
  saveState();
  renderAll();
}

function handleLoanAction(event) {
  const button = closestTarget(event, "[data-loan-action]");
  if (!button) return;
  const { loanId, loanAction, paymentId } = button.dataset;
  const loan = (state.settings.loans || []).find((item) => item.id === loanId);
  if (!loan) return;
  if (loanAction === "edit") {
    const form = $("#loanForm");
    form.reset();
    form.dataset.loanId = loan.id;
    for (const field of ["label", "principal", "startMonth"]) form.elements.namedItem(field).value = loan[field];
    $("#loanEntry").open = true;
    $("#loanEntry").scrollIntoView({ block: "nearest" });
    return;
  }
  const payments = loanPayments(loan.id);
  const payment = payments.find((row) => row.id === paymentId);
  if (loanAction === "pay" || (loanAction === "edit-payment" && payment)) {
    const form = $("#loanPaymentForm");
    form.reset();
    form.dataset.loanId = loan.id;
    if (payment) form.dataset.paymentId = payment.id;
    const date = form.elements.namedItem("date");
    date.max = todayKey();
    date.value = payment?.date || todayKey();
    form.elements.namedItem("principal").value = payment?.loanPrincipal ?? 0;
    form.elements.namedItem("interest").value = payment?.amount ?? 0;
    $("#loanPaymentTitle").textContent = loan.label;
    $("#loanPaymentEntry").classList.remove("hidden");
    $("#loanPaymentEntry").open = true;
    $("#loanPaymentEntry").scrollIntoView({ block: "nearest" });
    return;
  }
  if (loanAction === "delete" && !payments.length && confirm("이 대출 등록을 삭제할까요?")) {
    state.settings.loans = state.settings.loans.filter((item) => item.id !== loan.id);
  } else if (loanAction === "delete-payment" && payment && confirm("이 상환 기록을 삭제할까요?")) {
    state.expenses = state.expenses.filter((row) => row.id !== payment.id);
  } else {
    return;
  }
  $("#loanForm").reset();
  $("#loanPaymentForm").reset();
  saveState();
  renderAll();
}

function isCancellationExpense(row) {
  return Boolean(row.cancelled || row.category === CANCELLATION_CATEGORY);
}

function expenseValue(row) {
  const amount = Math.abs(Number(row.amount || 0));
  return isCancellationExpense(row) ? -amount : amount;
}

function isProxyExpense(row) {
  return ["대납", "대신결제"].includes(row.source);
}

function isUnconfirmedRecurringExpense(row) {
  return Boolean(row?.recurringRuleId && !row.recurringConfirmed);
}

function expenseSum(rows) {
  return rows.reduce((total, row) => total + expenseValue(row), 0);
}

function cardUsageSum(rows) {
  return rows.reduce((total, row) => {
    if (!row.installment) return total + expenseValue(row);
    if (row.installment.number !== 1) return total;
    return total + Number(row.installment.total);
  }, 0);
}

function installmentLabel(installment) {
  return `${Number(installment.number)}/${Number(installment.months)}회 할부`;
}

function formatSignedWon(value) {
  return `${value > 0 ? "+" : ""}${won.format(value)}`;
}

function formatExpenseAmount(row) {
  return isCancellationExpense(row) ? formatSignedWon(Math.abs(Number(row.amount || 0))) : won.format(row.amount);
}

function byKey(rows, keyFn, valueFn = (row) => Number(row.amount || 0)) {
  return rows.reduce((map, row) => {
    const key = keyFn(row) || "기타";
    map[key] = (map[key] || 0) + valueFn(row);
    return map;
  }, {});
}

function cardTargetEntries(data = monthlyData()) {
  const cardNames = [...new Set([
    ...Object.keys(state.settings.cardTargets || {}),
    ...state.settings.paymentItems.filter((item) => item.method.startsWith("카드")).map((item) => item.name),
  ])];
  return cardNames
    .map((name) => {
      const target = normalizeCardTarget(state.settings.cardTargets?.[name]);
      const primary = target.primary;
      const secondary = target.secondary;
      const used = cardUsageSum(data.expenses.filter((row) => row.payment === name));
      const activeTarget = used < primary || secondary <= primary ? primary : secondary;
      const phase = used < primary || secondary <= primary ? "1차" : "2차";
      const remaining = Math.max(activeTarget - used, 0);
      const rate = activeTarget ? Math.min(Math.round((used / activeTarget) * 100), 100) : 0;
      return { name, primary, secondary, used, remaining, rate, phase };
    })
    .filter((entry) => entry.primary > 0 || entry.secondary > 0 || entry.used !== 0);
}

function totalForPaymentLabel(data, label) {
  if (label === "원 계좌이체") return expenseSum(data.expenses.filter((row) => row.method === "계좌이체" && row.payment === "원"));
  if (label === "수연 계좌이체") return expenseSum(data.expenses.filter((row) => row.method === "계좌이체" && row.payment === "수연"));
  return data.groupTotals[label] || 0;
}

function lunarParts(date) {
  const parts = lunarFormatter.formatToParts(date);
  const month = Number((parts.find((part) => part.type === "month")?.value || "").replace(/\D/g, ""));
  const day = Number((parts.find((part) => part.type === "day")?.value || "").replace(/\D/g, ""));
  return { month, day };
}

function solarDateForLunar(year, lunarMonth, lunarDay) {
  const key = `${year}-${lunarMonth}-${lunarDay}`;
  if (lunarDateCache.has(key)) return lunarDateCache.get(key);
  let found = "";
  for (let date = new Date(year, 0, 1); date.getFullYear() === year; date = addDays(date, 1)) {
    const lunar = lunarParts(date);
    if (lunar.month === lunarMonth && lunar.day === lunarDay) {
      found = toDateKey(date);
      break;
    }
  }
  lunarDateCache.set(key, found);
  return found;
}

function eventDateLabel(event) {
  const prefix = event.calendar === "lunar" ? "음력 " : "";
  if (event.repeat === "monthly") return `${prefix}매달 ${event.day}일`;
  if (event.repeat === "yearly") return `${prefix}매년 ${event.month}월 ${event.day}일`;
  if (event.calendar === "lunar") return `음력 ${event.year}년 ${event.month}월 ${event.day}일`;
  return event.date;
}

function repeatLabel(event) {
  const labels = { once: "일회성", yearly: "매년", monthly: "매달" };
  return `${event.calendar === "lunar" ? "음력 · " : "양력 · "}${labels[event.repeat]}`;
}

function shortDateLabel(value) {
  const today = new Date();
  const year = Number(value.slice(0, 4));
  const monthDay = value.slice(5).replace("-", "/");
  return year === today.getFullYear() ? monthDay : `${year} ${monthDay}`;
}

function eventOccurrenceDate(event, year, month) {
  if (event.repeat === "once") {
    if (event.calendar === "lunar") {
      const solar = solarDateForLunar(event.year || year, event.month, event.day);
      return solar?.startsWith(`${year}-${pad2(month)}`) ? solar : "";
    }
    return event.date?.startsWith(`${year}-${pad2(month)}`) ? event.date : "";
  }
  if (event.repeat === "yearly") {
    const solar = event.calendar === "lunar"
      ? solarDateForLunar(year, event.month, event.day)
      : event.day <= daysInMonth(year, event.month) ? dateKey(year, event.month, event.day) : "";
    return solar?.startsWith(`${year}-${pad2(month)}`) ? solar : "";
  }
  if (event.calendar === "lunar") {
    for (let day = 1; day <= daysInMonth(year, month); day += 1) {
      const solar = dateKey(year, month, day);
      const lunar = lunarParts(parseDateKey(solar));
      if (lunar.day === event.day) return solar;
    }
    return "";
  }
  return event.day <= daysInMonth(year, month) ? dateKey(year, month, event.day) : "";
}

function eventOccurrencesForMonth(monthValue = currentMonth()) {
  const [year, month] = monthValue.split("-").map(Number);
  return state.events
    .map((event) => ({ event, date: eventOccurrenceDate(event, year, month) }))
    .filter((item) => item.date)
    .sort((a, b) => a.date.localeCompare(b.date));
}

function upcomingEvents(limit = 5) {
  const today = new Date();
  const todayKey = toDateKey(today);
  const monthKeys = [];
  for (let index = 0; index < 14; index += 1) {
    const date = new Date(today.getFullYear(), today.getMonth() + index, 1);
    monthKeys.push(dateKey(date.getFullYear(), date.getMonth() + 1, 1).slice(0, 7));
  }
  return monthKeys
    .flatMap((month) => eventOccurrencesForMonth(month))
    .filter((item) => item.date >= todayKey)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}

function recurringOccurrenceKey(ruleId, month) {
  return `${ruleId}:${month}`;
}

function recurringDateForMonth(rule, month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const day = Math.min(Number(rule.day || 1), daysInMonth(year, monthNumber));
  return dateKey(year, monthNumber, day);
}

function applyRecurringRules(month = currentMonth()) {
  if (month !== currentMonthKey()) return;
  const rules = state.settings.recurringRules || [];
  const skips = new Set(state.settings.recurringSkips || []);
  let changed = false;
  rules.filter((rule) => rule.active !== false).forEach((rule) => {
    if (month < (rule.startMonth || "2026-10") || (rule.endMonth && month > rule.endMonth) || recurringDateForMonth(rule, month) > todayKey()) return;
    const key = recurringOccurrenceKey(rule.id, month);
    if (skips.has(key)) return;
    if (rule.kind === "saving") {
      if ((state.savings || []).some((row) => row.recurringRuleId === rule.id && row.recurringMonth === month)) return;
      state.savings.push({
        id: `recurring-saving:${key}`,
        date: recurringDateForMonth(rule, month),
        amount: Number(rule.amount || 0),
        type: rule.type || "적금",
        detail: rule.detail || "기본",
        memo: rule.memo || "매월 자동 저축",
        recurringRuleId: rule.id,
        recurringMonth: month,
      });
      changed = true;
      return;
    }
    if (state.expenses.some((row) => row.recurringRuleId === rule.id && row.recurringMonth === month)) return;
    state.expenses.push({
      id: `recurring-expense:${key}`,
      date: recurringDateForMonth(rule, month),
      category: rule.category || "고정",
      amount: Number(rule.amount || 0),
      method: rule.method || "현금",
      payment: rule.payment || "현금",
      source: "공용",
      cancelled: false,
      memo: rule.memo || "매월 자동 지출",
      recurringRuleId: rule.id,
      recurringMonth: month,
    });
    changed = true;
  });
  if (changed) saveState();
}

function skipRecurringRow(row) {
  if (!row?.recurringRuleId || !row.recurringMonth) return;
  const key = recurringOccurrenceKey(row.recurringRuleId, row.recurringMonth);
  if (!state.settings.recurringSkips.includes(key)) state.settings.recurringSkips.push(key);
}

function addRecurringRule() {
  const kind = $("#newRecurringKind").value === "expense" ? "expense" : "saving";
  const amount = Math.max(Number($("#newRecurringAmount").value || 0), 0);
  if (!amount) return;
  const rule = {
    id: newId("recurring"),
    startMonth: currentMonthKey(),
    kind,
    day: Math.min(Math.max(Number($("#newRecurringDay").value || 1), 1), 31),
    amount,
    memo: $("#newRecurringMemo").value.trim(),
    active: true,
  };
  if (kind === "saving") {
    rule.type = $("#newRecurringSavingType").value || "적금";
    rule.detail = $("#newRecurringSavingDetail").value || "기본";
  } else {
    rule.category = $("#newRecurringExpenseCategory").value || "고정";
    rule.method = $("#newRecurringExpenseMethod").value || "현금";
    rule.payment = $("#newRecurringExpensePayment").value || "현금";
  }
  state.settings.recurringRules.push(rule);
  $("#newRecurringAmount").value = "";
  $("#newRecurringMemo").value = "";
  saveState();
  renderAll();
}

function removeRecurringRule(id) {
  state.settings.recurringRules = (state.settings.recurringRules || []).filter((rule) => rule.id !== id);
  saveState();
  renderSettings();
}

function monthlyData(month = currentMonth()) {
  const expenses = state.expenses.filter((row) => inMonth(row, month));
  const householdExpenses = expenses.filter((row) => !isProxyExpense(row));
  const incomes = state.incomes.filter((row) => inMonth(row, month));
  const savings = (state.savings || []).filter((row) => inMonth(row, month));
  // Start cash deductions in October 2026; older savings are reconciled manually.
  // Withdrawals already create income entries and must not be counted twice.
  const savingsDeposits = (state.savings || []).filter((row) => Number(row.amount) > 0 && row.date >= "2026-10-01");
  const savingsDepositTotal = sum(savingsDeposits.filter((row) => inMonth(row, month)));
  const loanPrincipalTotal = loanPrincipalPaid(expenses);
  const carryover = sum(state.incomes.filter((row) => beforeMonth(row, month)))
    - expenseSum(state.expenses.filter((row) => beforeMonth(row, month) && !isProxyExpense(row)))
    - loanPrincipalPaid(state.expenses.filter((row) => beforeMonth(row, month)))
    - sum(savingsDeposits.filter((row) => beforeMonth(row, month)));
  const expenseTotal = expenseSum(householdExpenses);
  const incomeTotal = sum(incomes);
  const savingsTotal = sum(savings);
  const savingsInitialTotal = SAVINGS_TYPES.reduce((total, type) => total + savingsInitialForType(type), 0);
  const savingsBalance = savingsInitialTotal + sum((state.savings || []).filter((row) => String(row.date || "").slice(0, 7) <= month));
  const groupTotals = byKey(expenses, paymentGroup, expenseValue);
  const categoryTotals = byKey(householdExpenses, (row) => row.category, expenseValue);
  const sourceTotals = byKey(expenses, (row) => row.source || "공용", expenseValue);
  const topCategory = Object.entries(categoryTotals).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1])[0] || ["-", 0];
  return {
    month,
    expenses,
    incomes,
    savings,
    carryover,
    expenseTotal,
    incomeTotal,
    savingsTotal,
    savingsDepositTotal,
    savingsBalance,
    loanPrincipalTotal,
    balance: carryover + incomeTotal - expenseTotal - savingsDepositTotal - loanPrincipalTotal,
    groupTotals,
    categoryTotals,
    sourceTotals,
    topCategory,
    cardUsage: cardUsageSum(expenses.filter((row) => ["카드(원)", "카드(수)"].includes(paymentGroup(row)))),
  };
}

function monthlyCloseReport(month = currentMonth()) {
  const data = monthlyData(month);
  const previous = monthlyData(monthKeyByOffset(month, -1));
  const settlement = monthlySettlement(month);
  const cardTargets = cardTargetEntries(data);
  const topCategories = Object.entries(data.categoryTotals)
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const nextMonth = monthKeyByOffset(month, 1);
  const nextFixedRules = (state.settings.recurringRules || []).filter((rule) => rule.active !== false
    && rule.kind === "expense"
    && nextMonth >= (rule.startMonth || "2026-10")
    && (!rule.endMonth || nextMonth <= rule.endMonth));
  const savingsRate = data.incomeTotal > 0 ? Math.round((data.savingsDepositTotal / data.incomeTotal) * 100) : null;
  const expenseChange = data.expenseTotal - previous.expenseTotal;
  return {
    data,
    previous,
    settlement,
    cardTargets,
    topCategories,
    nextMonth,
    nextFixedRules,
    nextFixedTotal: sum(nextFixedRules),
    savingsRate,
    expenseChange,
    completed: month < currentMonthKey(),
    hasRecords: data.expenses.length + data.incomes.length + data.savings.length > 0,
  };
}

function monthlyCloseSummary(report) {
  const monthNo = Number(report.data.month.slice(5, 7));
  if (!report.previous.expenseTotal) {
    return `${monthNo}월에 ${won.format(report.data.expenseTotal)} 쓰고 ${won.format(report.data.savingsDepositTotal)} 저축했어요.`;
  }
  const difference = Math.abs(report.expenseChange);
  const spendingText = report.expenseChange === 0
    ? "지난달과 같은 금액을 쓰고"
    : `지난달보다 ${won.format(difference)} ${report.expenseChange > 0 ? "더 쓰고" : "덜 쓰고"}`;
  return `${monthNo}월은 ${spendingText} ${won.format(report.data.savingsDepositTotal)} 저축했어요.`;
}

function renderMonthlyCloseCard(data = monthlyData()) {
  const card = $("#monthCloseReportCard");
  if (!card) return;
  const report = monthlyCloseReport(data.month);
  const visible = report.completed && report.hasRecords;
  card.classList.toggle("hidden", !visible);
  if (!visible) return;
  $("#monthCloseReportTitle").textContent = `${monthLabel(data.month)} 마감 리포트`;
  $("#monthCloseReportSummary").textContent = monthlyCloseSummary(report);
  const metrics = [
    ["총지출", won.format(data.expenseTotal)],
    ["저축률", report.savingsRate === null ? "수입 확인 필요" : `${report.savingsRate}%`],
    ["정산", report.settlement.hasSalary ? won.format(report.settlement.toSend) : "급여 확인 필요"],
  ];
  $("#monthCloseReportMetrics").innerHTML = metrics.map(([label, value]) => `<span><small>${label}</small><b>${value}</b></span>`).join("");
}

function monthlyCloseReportHtml(report) {
  const { data, previous, settlement, cardTargets, topCategories } = report;
  const monthFlow = data.incomeTotal - data.expenseTotal - data.savingsDepositTotal - data.loanPrincipalTotal;
  const sourceRows = [
    ["공용", data.sourceTotals["공용"] || 0],
    ["원 용돈", data.sourceTotals["원 용돈"] || 0],
    ["수연 용돈", data.sourceTotals["수연 용돈"] || 0],
  ];
  const comparisonClass = report.expenseChange > 0 ? "negative" : report.expenseChange < 0 ? "positive" : "";
  return `
    <section class="month-close-detail-hero">
      <span>${escapeHtml(monthLabel(data.month))} 자동 정리</span>
      <strong>${escapeHtml(monthlyCloseSummary(report))}</strong>
    </section>
    <section class="month-close-detail-grid">
      <div><span>수입</span><strong>${won.format(data.incomeTotal)}</strong></div>
      <div><span>지출</span><strong>${won.format(data.expenseTotal)}</strong></div>
      <div><span>저축</span><strong>${won.format(data.savingsDepositTotal)}</strong></div>
      <div><span>이번 달 흐름</span><strong class="${monthFlow < 0 ? "negative" : "positive"}">${formatSignedWon(monthFlow)}</strong></div>
    </section>
    <section class="month-close-section">
      <div class="month-close-section-title"><strong>지난달과 비교</strong><span>${escapeHtml(monthLabel(previous.month))}</span></div>
      <div class="month-close-comparison">
        <span>지난달 ${won.format(previous.expenseTotal)}</span>
        <strong class="${comparisonClass}">${report.expenseChange === 0 ? "변화 없음" : `${report.expenseChange > 0 ? "+" : "−"}${won.format(Math.abs(report.expenseChange))}`}</strong>
        <span>이번 달 ${won.format(data.expenseTotal)}</span>
      </div>
    </section>
    <section class="month-close-section">
      <div class="month-close-section-title"><strong>많이 쓴 곳</strong><span>상위 3개</span></div>
      <div class="month-close-ranked">${topCategories.length ? topCategories.map(([name, value], index) => `<div><i>${index + 1}</i><span>${escapeHtml(name)}</span><strong>${won.format(value)}</strong><small>${data.expenseTotal > 0 ? `${Math.round((value / data.expenseTotal) * 100)}%` : "0%"}</small></div>`).join("") : '<p class="settings-note">분류할 지출이 없어요.</p>'}</div>
    </section>
    <section class="month-close-section">
      <div class="month-close-section-title"><strong>누가 얼마나 썼는지</strong><span>공용·개인</span></div>
      <div class="month-close-source-grid">${sourceRows.map(([name, value]) => `<div><span>${escapeHtml(name)}</span><strong>${won.format(value)}</strong></div>`).join("")}</div>
    </section>
    <section class="month-close-section">
      <div class="month-close-section-title"><strong>저축과 정산</strong><span>마감 결과</span></div>
      <div class="month-close-source-grid">
        <div><span>저축률</span><strong>${report.savingsRate === null ? "수입 입력 필요" : `${report.savingsRate}%`}</strong></div>
        <div><span>수연이에게 보낼 금액</span><strong>${settlement.hasSalary ? won.format(settlement.toSend) : "급여 입력 필요"}</strong></div>
      </div>
    </section>
    <section class="month-close-section">
      <div class="month-close-section-title"><strong>카드 실적</strong><span>${cardTargets.length}개</span></div>
      <div class="month-close-card-list">${cardTargets.length ? cardTargets.map((entry) => `<div><span>${escapeHtml(entry.name)}</span><strong>${won.format(entry.used)}</strong><small class="${entry.remaining ? "" : "achieved"}">${entry.primary || entry.secondary ? entry.remaining ? `${won.format(entry.remaining)} 남음` : "목표 달성" : "목표 없음"}</small></div>`).join("") : '<p class="settings-note">카드 실적 정보가 없어요.</p>'}</div>
    </section>
    <section class="month-close-next">
      <span>${escapeHtml(monthLabel(report.nextMonth))} 예정 고정비</span>
      <strong>${won.format(report.nextFixedTotal)}</strong>
      <small>${report.nextFixedRules.length ? `${report.nextFixedRules.length}건의 고정 지출이 예정돼 있어요.` : "등록된 다음 달 고정 지출이 없어요."}</small>
    </section>`;
}

function dashboardInsight(data, targetEntries) {
  const topCategory = data.topCategory[0] === "-" ? "지출" : data.topCategory[0];
  const nextTarget = targetEntries.find((entry) => entry.remaining > 0);
  if (!data.expenseTotal) return ["첫 지출 기다림", "기록 시작하기"];
  const topInsight = `${topCategory} 지출 최다`;
  if (data.balance < 0) return [topInsight, "잔액 부족"];
  if (nextTarget) return [topInsight, `${nextTarget.name} ${nextTarget.phase} ${nextTarget.rate}%`];
  return [topInsight, "카드 실적 달성"];
}

function optionList(select, values, selected) {
  select.innerHTML = values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");
  if (selected) select.value = selected;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]);
}

function categoryColor(category) {
  if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];
  const index = Math.abs([...String(category)].reduce((sum, char) => sum + char.charCodeAt(0), 0)) % FALLBACK_COLORS.length;
  return FALLBACK_COLORS[index];
}

function paymentColor(row) {
  if (PAYMENT_COLORS[row.payment]) return PAYMENT_COLORS[row.payment];
  return METHOD_FALLBACK_COLORS[row.method] || "#EEF3F7";
}

function renderCategoryPicker() {
  const select = $("#expenseCategory");
  const selected = select.value || state.settings.categories[0] || "";
  const label = $("#expenseCategoryPickerLabel");
  const dot = $(".category-picker-dot");
  if (label) label.textContent = selected || "카테고리";
  if (dot) dot.style.background = categoryColor(selected);
  $("#categoryChoiceGrid").innerHTML = state.settings.categories.map((category) => `
    <button class="category-choice ${category === selected ? "active" : ""}" data-category-choice="${escapeHtml(category)}" type="button">
      <span style="background:${categoryColor(category)}"></span>
      <strong>${escapeHtml(category)}</strong>
    </button>
  `).join("");
}

function openCategoryPicker() {
  renderCategoryPicker();
  const dialog = $("#categoryDialog");
  if (dialog?.showModal) dialog.showModal();
}

function closeCategoryPicker() {
  const dialog = $("#categoryDialog");
  if (dialog?.open) dialog.close();
}

function selectExpenseCategory(category) {
  if (!state.settings.categories.includes(category)) return;
  $("#expenseCategory").value = category;
  renderCategoryPicker();
  closeCategoryPicker();
}

function renderPaymentPickers() {
  const method = $("#expenseMethod").value || PAYMENT_METHODS[0];
  const payment = $("#expenseCard").value || "";
  $("#expenseMethodPickerLabel").textContent = method || "결제수단";
  $("#expenseCardPickerLabel").textContent = payment || "종류";
  $("#paymentMethodChoiceGrid").innerHTML = PAYMENT_METHODS.map((value) => `
    <button class="category-choice payment-choice ${value === method ? "active" : ""}" data-payment-method-choice="${escapeHtml(value)}" type="button">
      <span style="background:${METHOD_FALLBACK_COLORS[value] || "#EEF3F7"}"></span>
      <strong>${escapeHtml(value)}</strong>
    </button>
  `).join("");
  const items = paymentItemsForMethod(method);
  $("#paymentCardChoiceGrid").innerHTML = items.map((item) => `
    <button class="category-choice payment-choice ${item.name === payment ? "active" : ""}" data-payment-card-choice="${escapeHtml(item.name)}" type="button">
      <span style="background:${PAYMENT_COLORS[item.name] || METHOD_FALLBACK_COLORS[method] || "#EEF3F7"}"></span>
      <strong>${escapeHtml(item.name)}</strong>
    </button>
  `).join("");
}

function renderIncomeTypePicker() {
  const select = $("#incomeType");
  const selected = select.value || state.settings.incomeTypes[0] || "";
  $("#incomeTypePickerLabel").textContent = "수입";
  $("#incomeTypeChoiceGrid").innerHTML = state.settings.incomeTypes.map((type, index) => `
    <button class="category-choice payment-choice ${type === selected ? "active" : ""}" data-income-type-choice="${escapeHtml(type)}" type="button">
      <span style="background:${FALLBACK_COLORS[index % FALLBACK_COLORS.length]}"></span>
      <strong>${escapeHtml(type)}</strong>
    </button>
  `).join("");
}

function selectIncomeType(type) {
  if (!state.settings.incomeTypes.includes(type)) return;
  $("#incomeType").value = type;
  renderIncomeTypePicker();
  closePickerDialog("incomeTypeDialog");
}

function openPickerDialog(dialogId) {
  if (dialogId === "incomeTypeDialog") renderIncomeTypePicker();
  else renderPaymentPickers();
  const dialog = $(`#${dialogId}`);
  if (dialog?.showModal) dialog.showModal();
}

function closePickerDialog(dialogId) {
  const dialog = $(`#${dialogId}`);
  if (dialog?.open) dialog.close();
}

function selectExpenseMethod(method) {
  if (!PAYMENT_METHODS.includes(method)) return;
  $("#expenseMethod").value = method;
  updatePaymentOptions();
  renderPaymentPickers();
  closePickerDialog("paymentMethodDialog");
}

function selectExpenseCard(payment) {
  const item = getPaymentItem(payment);
  if (!item || item.method !== $("#expenseMethod").value) return;
  $("#expenseCard").value = payment;
  updateExpenseGroup();
  renderPaymentPickers();
  closePickerDialog("paymentCardDialog");
}

function renderExpenseSourceSegment() {
  const selected = $("#expenseSource").value || "공용";
  const segment = $("#expenseSourceSegment");
  if (!segment) return;
  segment.innerHTML = EXPENSE_SOURCES.filter((source) => source !== "공용").map((source) => `
    <button class="${source === selected ? "active" : ""}" data-expense-source-choice="${escapeHtml(source)}" type="button">${expenseSourceLabel(source)}</button>
  `).join("");
}

function selectExpenseSource(source) {
  if (!EXPENSE_SOURCES.includes(source)) return;
  $("#expenseSource").value = $("#expenseSource").value === source ? "공용" : source;
  renderExpenseSourceSegment();
}

function renderSelectors() {
  const currentCategory = $("#expenseCategory").value;
  const selectedCategory = state.settings.categories.includes(currentCategory) ? currentCategory : state.settings.categories[0];
  const currentMethod = $("#expenseMethod").value;
  const selectedMethod = PAYMENT_METHODS.includes(currentMethod) ? currentMethod : "카드(원)";
  const selectedPayment = $("#expenseCard").value;
  optionList($("#expenseCategory"), state.settings.categories, selectedCategory);
  optionList($("#expenseMethod"), PAYMENT_METHODS, selectedMethod);
  optionList($("#expenseSource"), EXPENSE_SOURCES, $("#expenseSource").value || "공용");
  optionList($("#incomeType"), state.settings.incomeTypes);
  updatePaymentOptions(selectedPayment);
  renderExpenseFilters();
  renderCategoryPicker();
  renderPaymentPickers();
  renderExpenseSourceSegment();
  renderIncomeTypePicker();
}

function expenseSourceLabel(source) {
  if (source === "원 용돈") return "원";
  if (source === "수연 용돈") return "수연";
  if (source === "용돈 사용") return "용돈";
  if (isProxyExpense({ source })) return "대납";
  return "공용";
}

function allowanceSourceTitle(source) {
  if (source === "원 용돈") return "원 용돈";
  if (source === "수연 용돈") return "수연 용돈";
  return expenseSourceLabel(source);
}

function filterOptionList(select, placeholder, values, selected) {
  select.innerHTML = [
    `<option value="">${escapeHtml(placeholder)}</option>`,
    ...values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`),
  ].join("");
  select.value = values.includes(selected) ? selected : "";
}

function renderExpenseFilters() {
  const paymentNames = expenseFilters.method
    ? expensePaymentNames().filter((name) => {
      const item = getPaymentItem(name);
      return item ? item.method === expenseFilters.method : state.expenses.some((row) => row.payment === name && row.method === expenseFilters.method);
    })
    : expensePaymentNames();
  if (expenseFilters.payment && !paymentNames.includes(expenseFilters.payment)) expenseFilters.payment = "";
  filterOptionList($("#expenseFilterCategory"), "카테고리 전체", state.settings.categories, expenseFilters.category);
  filterOptionList($("#expenseFilterMethod"), "결제수단 전체", PAYMENT_METHODS, expenseFilters.method);
  filterOptionList($("#expenseFilterPayment"), "상세수단 전체", paymentNames, expenseFilters.payment);
  $("#expenseFilterCategoryLabel").textContent = expenseFilters.category || "카테고리 전체";
  $("#expenseFilterMethodLabel").textContent = expenseFilters.method || "결제수단 전체";
  $("#expenseFilterPaymentLabel").textContent = expenseFilters.payment || "상세수단 전체";
}

function expenseFilterPickerOptions(type) {
  if (type === "category") {
    return { title: "카테고리 선택", allLabel: "카테고리 전체", values: state.settings.categories, selected: expenseFilters.category };
  }
  if (type === "method") {
    return { title: "결제수단 선택", allLabel: "결제수단 전체", values: PAYMENT_METHODS, selected: expenseFilters.method };
  }
  const values = expenseFilters.method
    ? expensePaymentNames().filter((name) => getPaymentItem(name)?.method === expenseFilters.method)
    : expensePaymentNames();
  return { title: "상세수단 선택", allLabel: "상세수단 전체", values, selected: expenseFilters.payment };
}

function openExpenseFilterPicker(type) {
  if (!["category", "method", "payment"].includes(type)) return;
  activeExpenseFilterPicker = type;
  const { title, allLabel, values, selected } = expenseFilterPickerOptions(type);
  $("#expenseFilterDialogTitle").textContent = title;
  $("#expenseFilterChoiceGrid").innerHTML = ["", ...values].map((value) => {
    const label = value || allLabel;
    const color = type === "category"
      ? categoryColor(value)
      : type === "method"
        ? METHOD_FALLBACK_COLORS[value] || "#EEF3F7"
        : PAYMENT_COLORS[value] || "#EEF3F7";
    return `
      <button class="category-choice payment-choice ${value === selected ? "active" : ""}" data-expense-filter-choice="${escapeHtml(value)}" type="button">
        <span style="background:${value ? color : "#EEF3F7"}"></span>
        <strong>${escapeHtml(label)}</strong>
      </button>
    `;
  }).join("");
  const dialog = $("#expenseFilterDialog");
  if (dialog?.showModal) dialog.showModal();
}

function selectExpenseFilter(value) {
  if (!activeExpenseFilterPicker) return;
  expenseFilters[activeExpenseFilterPicker] = value;
  if (activeExpenseFilterPicker === "method") expenseFilters.payment = "";
  expenseGroupFilter = null;
  expenseVisibleLimit = 10;
  renderExpenseFilters();
  renderExpenses();
  closePickerDialog("expenseFilterDialog");
}

function updatePaymentOptions(preferredPayment) {
  const method = $("#expenseMethod").value || "카드(원)";
  const items = paymentItemsForMethod(method);
  const selected = items.some((item) => item.name === preferredPayment) ? preferredPayment : items[0]?.name;
  optionList($("#expenseCard"), items.map((item) => item.name), selected);
  $("#expenseCard").disabled = items.length === 0;
  updateExpenseGroup();
  renderPaymentPickers();
  renderExpenseInstallmentField();
}

function updateExpenseGroup() {
  const item = getPaymentItem($("#expenseCard").value);
  const field = $("#expenseGroup");
  if (field) field.value = item?.group || "";
}

function setExpenseCancelToggle(active) {
  const button = $("#expenseCancelToggle");
  if (!button) return;
  button.classList.toggle("active", active);
  button.setAttribute("aria-pressed", active ? "true" : "false");
  renderExpenseInstallmentField();
}

function toggleExpenseCancel() {
  if (state.expenses.some((row) => row.id === editingExpenseId && row.installment)) return;
  setExpenseCancelToggle($("#expenseCancelToggle")?.getAttribute("aria-pressed") !== "true");
}

function renderExpenseInstallmentField() {
  const field = $("#expenseInstallmentField");
  if (!field) return;
  const select = $("#expenseInstallmentMonths");
  const editingRow = state.expenses.find((row) => row.id === editingExpenseId);
  const editingPlan = editingRow?.installment;
  $("#expenseCancelToggle").disabled = Boolean(editingPlan);
  const available = !editingRow?.recurringRuleId && ["카드(원)", "카드(수)"].includes($("#expenseMethod").value)
    && $("#expenseCancelToggle").getAttribute("aria-pressed") !== "true";
  field.classList.toggle("hidden", !available && !editingPlan);
  select.disabled = !available;
  if (!available) select.value = "1";
  const hint = $("#expenseInstallmentHint");
  const months = Number(select.value);
  const amount = Number($("#expenseAmount").value);
  const messages = [];
  if (months > 1) {
    messages.push("결제월 카드 사용액에는 총액을, 월별 지출에는 각 회차 금액을 기록해요.");
    if (Number.isSafeInteger(amount) && amount >= months) {
      const monthly = Math.floor(amount / months);
      messages.push(`매월 ${won.format(monthly)}${amount % months ? ` · 마지막 달 ${won.format(monthly + amount % months)}` : ""}`);
    }
  }
  if (editingPlan) messages.push("저장하면 연결된 모든 회차가 함께 수정돼요.");
  hint.textContent = messages.join(" ");
  hint.classList.toggle("hidden", !messages.length);
}

function monthlySettlement(month = currentMonth()) {
  const salaries = state.incomes.filter((row) => inMonth(row, month) && row.type === "급여(원)");
  const ownPayments = state.expenses.filter((row) => inMonth(row, month)
    && !row.loanId
    && (row.method === "카드(원)" || (row.method === "계좌이체" && row.payment === "원")));
  const plannedExpenses = ownPayments.filter(isUnconfirmedRecurringExpense);
  const proxyExpenses = ownPayments.filter((row) => !isUnconfirmedRecurringExpense(row) && isProxyExpense(row));
  const wonAllowanceExpenses = ownPayments.filter((row) => !isUnconfirmedRecurringExpense(row) && !isProxyExpense(row) && allowanceSourceFor(row.source) === "원 용돈");
  const legacyAllowanceExpenses = ownPayments.filter((row) => !isUnconfirmedRecurringExpense(row) && !isProxyExpense(row) && row.source === "용돈 사용");
  const eligible = ownPayments.filter((row) => !isUnconfirmedRecurringExpense(row) && !isProxyExpense(row)
    && allowanceSourceFor(row.source) !== "원 용돈" && row.source !== "용돈 사용");
  const cards = eligible.filter((row) => row.method === "카드(원)");
  const transfers = eligible.filter((row) => row.method === "계좌이체");
  const salary = sum(salaries);
  const cardTotal = expenseSum(cards);
  const transferTotal = expenseSum(transfers);
  const net = salary - cardTotal - transferTotal;
  return {
    month,
    hasSalary: salaries.length > 0,
    salary,
    cardTotal,
    transferTotal,
    net,
    toSend: Math.max(0, net),
    salaries,
    cards,
    transfers,
    plannedExpenses,
    proxyExpenses,
    wonAllowanceExpenses,
    legacyAllowanceExpenses,
    unassignedAllowance: legacyAllowanceExpenses.length,
  };
}

function renderSettlement(data = monthlySettlement()) {
  const panel = $("#settlementDetails");
  if (!panel) return;
  const groups = byKey(data.cards, (row) => row.payment, expenseValue);
  const installments = data.cards.filter((row) => row.installment);
  const includedRows = [...data.cards, ...data.transfers].sort((a, b) => b.date.localeCompare(a.date));
  const excludedGroups = [
    ["고정금 예정", data.plannedExpenses],
    ["원 용돈", data.wonAllowanceExpenses],
    ["대납", data.proxyExpenses],
    ["소유자 미지정 용돈", data.legacyAllowanceExpenses],
  ].filter(([, rows]) => rows.length);
  $("#settlementMonth").textContent = monthLabel(data.month);
  $("#settlementAmount").textContent = data.hasSalary ? won.format(data.toSend) : "급여 입력 필요";
  $("#settlementAmount").classList.toggle("negative", data.hasSalary && data.net < 0);
  $("#settlementResultNote").textContent = !data.hasSalary
    ? "수입에서 ‘급여(원)’을 입력하면 자동 계산됩니다."
    : data.net < 0
      ? `차감액이 월급보다 ${won.format(-data.net)} 많아 보낼 금액은 0원입니다.`
      : "원 월급에서 원 카드값과 원 계좌이체를 뺀 금액입니다.";
  $("#settlementBody").innerHTML = `
    <dl class="settlement-amounts">
      <div><dt>원 월급</dt><dd>${won.format(data.salary)}</dd></div>
      <div><dt>원 카드값${installments.length ? `<small class="settlement-installment-note">이달 할부금 ${won.format(expenseSum(installments))} 포함</small>` : ""}</dt><dd>− ${won.format(data.cardTotal)}</dd></div>
      <div><dt>원 계좌이체</dt><dd>− ${won.format(data.transferTotal)}</dd></div>
      <div><dt>계산 결과</dt><dd>${data.hasSalary ? won.format(data.net) : "급여 입력 필요"}</dd></div>
    </dl>
    <div class="settlement-subtotals">
      <strong>카드별 차감액</strong>
      <div class="settlement-items">${Object.entries(groups).map(([name, total]) => `<div><span>${escapeHtml(name)}</span><strong>${won.format(total)}</strong></div>`).join("") || '<p class="settings-note">포함된 원 카드 내역이 없습니다.</p>'}</div>
    </div>
    <details class="settlement-detail-group" open>
      <summary>월급으로 더한 내역 ${data.salaries.length}건</summary>
      <div class="settlement-items">${data.salaries.map((row) => `<div><span>${escapeHtml(row.date)} · ${escapeHtml(row.memo || row.type)}</span><strong>${won.format(row.amount)}</strong></div>`).join("") || '<p class="settings-note">급여(원) 내역이 없습니다.</p>'}</div>
    </details>
    <details class="settlement-detail-group" open>
      <summary>차감에 포함한 지출 ${includedRows.length}건</summary>
      <div class="settlement-items">${includedRows.map((row) => {
        const source = row.source && row.source !== "공용" ? ` · ${escapeHtml(row.source)}` : "";
        const installment = row.installment ? `<small class="settlement-installment-note">${installmentLabel(row.installment)}</small>` : "";
        return `<div><span>${escapeHtml(row.date)} · ${escapeHtml(row.payment)} · ${escapeHtml(row.memo || row.category)}${source}${installment}</span><strong>${won.format(expenseValue(row))}</strong></div>`;
      }).join("") || '<p class="settings-note">포함된 내역이 없습니다.</p>'}</div>
    </details>
    <details class="settlement-detail-group">
      <summary>계산에서 제외한 내역 ${excludedGroups.reduce((count, [, rows]) => count + rows.length, 0)}건</summary>
      <div class="settlement-items">${excludedGroups.map(([label, rows]) => `<div><span>${escapeHtml(label)} · ${rows.length}건</span><strong>${won.format(expenseSum(rows))}</strong></div>`).join("") || '<p class="settings-note">제외된 내역이 없습니다.</p>'}</div>
    </details>
    ${data.unassignedAllowance ? `<p class="settlement-warning">소유자 미지정 용돈 ${data.unassignedAllowance}건은 계산에서 제외했습니다. 지출 화면에서 원/수연 구분을 확인해 주세요.</p>` : ""}
    <p class="settings-note">실제 송금은 직접 진행해 주세요.</p>`;
}

function renderSummary() {
  const data = monthlyData();
  const targetEntries = cardTargetEntries(data);
  $("#dashboardMonth").textContent = monthLabel(data.month);
  $("#dashboardTitle").textContent = state.settings.dashboardMemo || DEFAULT_DASHBOARD_TITLE;
  renderMonthStepper();
  $("#analysisMonth").textContent = monthLabel(data.month);
  $("#topCategoryLabel").textContent = `이번달 최다 지출: ${data.topCategory[0]}`;
  $("#expenseMonthTotal").textContent = won.format(data.expenseTotal);
  $("#incomeMonthTotal").textContent = won.format(data.incomeTotal);
  $("#monthlyInsight").innerHTML = dashboardInsight(data, targetEntries)
    .map((insight) => `<span>${escapeHtml(insight)}</span>`)
    .join("");
  $("#heroBalance").textContent = won.format(data.balance);
  $("#heroBalance").classList.toggle("negative", data.balance < 0);

  const settlement = monthlySettlement(data.month);
  const cards = [
    ["이번 달 지출", won.format(data.expenseTotal), false, "expenses"],
    ["이번 달 저축", won.format(sum(data.savings.filter((row) => Number(row.amount) > 0))), false, "savings"],
  ];
  renderSettlement(settlement);

  $("#summaryCards").innerHTML = cards.map(([label, value, negative, action, valueKey], index) => `
    <button class="summary-card summary-card-${index + 1} ${negative ? "negative" : ""}" data-dashboard-action="${action}" data-dashboard-value="${escapeHtml(valueKey || "")}" type="button">
      <span>${label}</span>
      <strong>${value}</strong>
    </button>
  `).join("");
  renderMonthlyCloseCard(data);
  renderDashboardDrilldown(data, targetEntries);
}

function activateHomeTab(tabName) {
  activeHomeTab = tabName === "cards" ? "cards" : "overview";
  $$('[data-home-tab]').forEach((button) => {
    const active = button.dataset.homeTab === activeHomeTab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("#homeOverviewPanel")?.classList.toggle("hidden", activeHomeTab !== "overview");
  $("#homeCardPanel")?.classList.toggle("hidden", activeHomeTab !== "cards");
}

function renderDashboardDrilldown(data = monthlyData(), targetEntries = cardTargetEntries(data)) {
  const panel = $("#dashboardDrilldown");
  if (!panel) return;
  panel.classList.toggle("hidden", !dashboardOverviewOpen);
  if (!dashboardOverviewOpen) {
    panel.innerHTML = "";
    return;
  }
  const monthFlow = data.incomeTotal - data.expenseTotal - data.savingsDepositTotal - data.loanPrincipalTotal;
  panel.innerHTML = `
    <div class="drilldown-card drilldown-flow-card">
      <div>
        <span>이번 달 흐름</span>
        <strong class="${monthFlow < 0 ? "negative" : "positive"}">${monthFlow >= 0 ? "+" : ""}${won.format(monthFlow)}</strong>
      </div>
      <button class="primary-button drilldown-save-button" data-dashboard-action="savings-deposit" type="button">저축하기</button>
    </div>
    <button class="drilldown-card" data-dashboard-action="savings" type="button">
      <span>모아둔 저축</span>
      <strong>${won.format(data.savingsBalance)}</strong>
    </button>
    <button class="drilldown-card" data-dashboard-action="savings" type="button">
      <span>이번 달 순저축</span>
      <strong class="${data.savingsTotal < 0 ? "negative" : "positive"}">${data.savingsTotal >= 0 ? "+" : ""}${won.format(data.savingsTotal)}</strong>
    </button>
  `;
}

function renderMethodList() {
  const data = monthlyData();
  const order = ["카드(원)", "카드(수)", "원 계좌이체", "수연 계좌이체", "현금"];
  const methodRows = order.map((group) => {
    const value = totalForPaymentLabel(data, group);
    const paymentTotal = expenseSum(data.expenses);
    const width = paymentTotal > 0 ? Math.max(Math.round((value / paymentTotal) * 100), 0) : 0;
    return `
      <button class="method-row" data-dashboard-action="method" data-dashboard-value="${escapeHtml(group)}" type="button">
        <strong>${group}</strong>
        <div class="bar"><span style="width:${width}%"></span></div>
        <span class="amount">${won.format(value)}</span>
      </button>
    `;
  }).join("");
  $("#methodList").innerHTML = `${methodRows}${allowanceUsageInlineHtml(data)}`;
}

function newestExpenseSort(a, b, orderMap = new Map()) {
  const dateOrder = b.date.localeCompare(a.date);
  if (dateOrder) return dateOrder;
  return (orderMap.get(b.id) ?? -1) - (orderMap.get(a.id) ?? -1);
}

function recentRowsForMonth(limit = 5) {
  const orderMap = new Map(state.expenses.map((row, index) => [row.id, index]));
  return state.expenses
    .filter((row) => inMonth(row, currentMonth()))
    .slice()
    .sort((a, b) => newestExpenseSort(a, b, orderMap))
    .slice(0, limit);
}

function recentListHtml(limit = 5, interactive = false) {
  const rows = recentRowsForMonth(limit);
  if (!rows.length) return `<p class="empty-card">이번 달 기록이 아직 없어요.</p>`;
  return rows.map((row) => {
    const tag = interactive ? "button" : "div";
    const actionAttrs = interactive ? ` data-dashboard-action="category" data-dashboard-value="${escapeHtml(row.category)}" type="button"` : "";
    return `
      <${tag} class="recent-item"${actionAttrs}>
        <span class="recent-dot" style="background:${categoryColor(row.category)}"></span>
        <span class="recent-main">
          <strong>${escapeHtml(row.category)}</strong>
          <small>${shortDateLabel(row.date)} · ${escapeHtml(row.payment)}</small>
        </span>
        <b class="${isCancellationExpense(row) ? "positive" : ""}">${formatExpenseAmount(row)}</b>
      </${tag}>
    `;
  }).join("");
}

function renderRecentList() {
  const list = $("#recentList");
  if (!list) return;
  list.innerHTML = recentListHtml(3, false);
}

function categoryBreakdownHtml(limit = 5, interactive = true) {
  const data = monthlyData();
  const entries = Object.entries(data.categoryTotals).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  if (!entries.length || !data.expenseTotal) return `<p class="empty-card">이번 달 지출이 아직 없어요.</p>`;
  const topTotal = entries.slice(0, limit).reduce((total, [, value]) => total + value, 0);
  const otherTotal = Math.max(data.expenseTotal - topTotal, 0);
  const displayRows = [
    ...entries.slice(0, limit),
    ...(otherTotal > 0 ? [["그 외", otherTotal]] : []),
  ];
  return displayRows.map(([label, value], index) => {
    const percent = Math.round((value / data.expenseTotal) * 100);
    const tag = interactive ? "button" : "div";
    const actionAttrs = interactive ? ` data-dashboard-action="${label === "저축" ? "savings" : "category"}" data-dashboard-value="${label === "그 외" ? "" : escapeHtml(label)}" type="button"` : "";
    return `
      <${tag} class="category-breakdown-row"${actionAttrs}>
        <span class="category-rank">${index + 1}</span>
        <span class="category-breakdown-main">
          <span><i style="background:${categoryColor(label)}"></i>${escapeHtml(label)}</span>
          <b>${won.format(value)} · ${percent}%</b>
        </span>
        <span class="category-breakdown-bar"><i style="width:${percent}%; background:${categoryColor(label)}"></i></span>
      </${tag}>
    `;
  }).join("");
}

function renderCardTargetMini() {
  const entries = cardTargetEntries();
  const month = currentMonth();
  $("#cardTargetMini").innerHTML = entries.length ? entries.map((entry) => {
    const target = entry.phase === "2차" ? entry.secondary : entry.primary;
    const status = !target ? "목표 없음" : entry.remaining > 0 ? `${won.format(entry.remaining)} 남음` : "목표 달성";
    const fixedRules = (state.settings.recurringRules || []).filter((rule) => rule.active !== false
      && rule.kind === "expense" && rule.payment === entry.name
      && month >= (rule.startMonth || "2026-10") && (!rule.endMonth || month <= rule.endMonth));
    const confirmedRuleIds = new Set(state.expenses.filter((row) => inMonth(row, month) && row.recurringConfirmed).map((row) => row.recurringRuleId));
    const pendingRules = fixedRules.filter((rule) => !confirmedRuleIds.has(rule.id));
    const planned = sum(pendingRules);
    const projectedRemaining = Math.max(target - entry.used - planned, 0);
    const plannedRate = target ? Math.min(Math.round((planned / target) * 100), Math.max(100 - entry.rate, 0)) : 0;
    return `
      <details class="home-card-row">
        <summary>
          <span class="home-card-top"><strong>${escapeHtml(entry.name)}</strong><b class="${entry.remaining ? "" : "achieved"}">${escapeHtml(status)}</b></span>
          <span class="home-card-track" aria-hidden="true"><i style="width:${entry.rate}%"></i>${plannedRate ? `<i class="planned" style="width:${plannedRate}%;left:${entry.rate}%"></i>` : ""}</span>
          <span class="home-card-sub"><span>${won.format(entry.used)} / ${entry.phase === "2차" ? "2차 " : ""}목표 ${won.format(target)}</span><span>${planned ? `예정 ${won.format(planned)} · 포함 시 ${projectedRemaining ? `${won.format(projectedRemaining)} 남음` : "달성"}` : "예정 없음"}</span></span>
        </summary>
        <div class="home-card-detail">
          ${fixedRules.length ? fixedRules.map((rule) => {
            const confirmed = confirmedRuleIds.has(rule.id);
            return `<div class="${confirmed ? "confirmed" : ""}"><span>${escapeHtml(rule.memo || rule.category || "고정금")} · 매월 ${Number(rule.day || 1)}일</span><strong>${won.format(rule.amount)} <em>${confirmed ? "반영" : "예정"}</em></strong></div>`;
          }).join("") : '<p class="settings-note">등록된 고정금이 없어요.</p>'}
          <button class="text-button" data-dashboard-action="card-usage-list" data-dashboard-value="${escapeHtml(entry.name)}" type="button">이 카드 내역 보기</button>
        </div>
      </details>`;
  }).join("") : `<p class="empty-card card-usage-empty">설정된 카드나 이번 달 카드 지출이 없어요.</p>`;
}

function allowanceUsageInlineHtml(data = monthlyData()) {
  const entries = [
    ["원 용돈", data.sourceTotals["원 용돈"] || 0],
    ["수연 용돈", data.sourceTotals["수연 용돈"] || 0],
    ...(data.sourceTotals["용돈 사용"] ? [["용돈", data.sourceTotals["용돈 사용"]]] : []),
  ];
  const total = entries.reduce((sumValue, [, value]) => sumValue + value, 0);
  return `
    <div class="allowance-inline-block">
      <div class="allowance-inline-title">
      <span>용돈 사용</span>
      <strong>${won.format(total)}</strong>
      </div>
      ${entries.map(([source, value]) => {
        const limit = Number(state.settings.allowanceLimits?.[source] || 0);
        const rate = limit > 0 ? Math.round((value / limit) * 100) : 0;
        return `
          <button class="allowance-inline-row" data-dashboard-action="source" data-dashboard-value="${escapeHtml(source)}" type="button">
            <span>${escapeHtml(allowanceSourceTitle(source))}</span>
            <strong>${won.format(value)}</strong>
            <small>${limit ? `${rate}%` : "한도 없음"}</small>
            <div class="mini-progress" aria-hidden="true"><span style="width:${Math.min(rate, 100)}%"></span></div>
            ${limit ? `<em>/ ${won.format(limit)}</em>` : ""}
          </button>
        `;
      }).join("")}
    </div>
  `;
}

function renderChart() {
  const panel = $("#categoryBreakdown");
  if (!panel) return;
  const limit = window.matchMedia("(max-width: 760px)").matches ? 2 : 3;
  panel.innerHTML = categoryBreakdownHtml(limit, false);
}

function renderExpenses() {
  const orderMap = new Map(state.expenses.map((row, index) => [row.id, index]));
  const search = expenseSearch.trim().toLowerCase();
  const rows = state.expenses
    .filter((row) => inMonth(row, currentMonth()))
    .filter((row) => !expenseFilters.category || row.category === expenseFilters.category)
    .filter((row) => !expenseFilters.method || row.method === expenseFilters.method)
    .filter((row) => !expenseFilters.payment || row.payment === expenseFilters.payment)
    .filter((row) => !expenseFilters.source || row.source === expenseFilters.source)
    .filter((row) => !search || [row.memo, row.category, row.payment, row.method, row.source, row.date]
      .some((value) => String(value || "").toLowerCase().includes(search)))
    .slice()
    .sort((a, b) => newestExpenseSort(a, b, orderMap));
  const tableBody = $("#expenseRows");
  tableBody.className = `compact-expense-rows ${expenseViewMode}-view`;
  tableBody.innerHTML = rows.length ? renderExpenseRows(rows) : `<tr><td class="empty" colspan="8">내역 없음</td></tr>`;
}

function cardExpenseSummary(rows) {
  if (rows.some((row) => row.installment)) {
    return `카드 사용 ${won.format(cardUsageSum(rows))} · 월 지출 ${won.format(expenseSum(rows))}`;
  }
  const withoutAllowance = rows.filter((row) => !allowanceSourceFor(row.source) && !isProxyExpense(row));
  return `${won.format(expenseSum(rows))} (${won.format(expenseSum(withoutAllowance))}) · ${rows.length}건`;
}

function renderExpenseRows(rows) {
  if (expenseViewMode === "all") return rows.map(renderExpenseRow).join("");
  const labels = {
    date: "날짜",
    category: "카테고리",
    method: "결제수단",
    card: "카드사",
  };
  const grouped = rows.reduce((map, row) => {
    const key = expenseViewMode === "date"
      ? row.date
      : expenseViewMode === "category"
        ? row.category
        : expenseViewMode === "card"
          ? row.payment
          : row.method;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
    return map;
  }, new Map());
  const entries = [...grouped.entries()].sort((a, b) => {
    if (expenseViewMode === "date") return b[0].localeCompare(a[0]);
    return expenseSum(b[1]) - expenseSum(a[1]);
  });
  if (!expenseGroupFilter) {
    return entries.map(([label, groupRows]) => `
      <tr class="group-row">
        <td colspan="9">
          <button class="group-filter-button" data-group-filter="${escapeHtml(label)}" type="button">
            <strong>${escapeHtml(label)}</strong><span>${expenseViewMode === "card" ? cardExpenseSummary(groupRows) : `${labels[expenseViewMode]} 합계 ${won.format(expenseSum(groupRows))} · ${groupRows.length}건`}</span>
          </button>
        </td>
      </tr>
    `).join("");
  }
  const selectedRows = grouped.get(expenseGroupFilter) || [];
  const visibleRows = selectedRows.slice(0, expenseVisibleLimit);
  const remaining = selectedRows.length - visibleRows.length;
  return `
    <tr class="group-row">
      <td colspan="9">
        <div class="group-selection">
          <div><strong>${escapeHtml(expenseGroupFilter)}</strong><span>${expenseViewMode === "card" ? cardExpenseSummary(selectedRows) : `${won.format(expenseSum(selectedRows))} · ${selectedRows.length}건`}</span></div>
          <button class="group-clear-button" data-clear-group-filter="true" type="button">목록으로</button>
        </div>
      </td>
    </tr>
    ${visibleRows.map(renderExpenseRow).join("")}
    ${remaining > 0 ? `
      <tr class="load-more-row">
        <td colspan="9"><button class="ghost-button load-more-button" data-load-more-expenses="true" type="button">더보기 ${Math.min(10, remaining)}건</button></td>
      </tr>
    ` : ""}
  `;
}

function renderExpenseRow(row) {
  const installment = row.installment;
  const installmentUsage = installment?.number === 1 ? ` · 카드 사용 ${won.format(installment.total)}` : "";
  const sourceBadge = row.source && row.source !== "공용"
    ? `<span class="soft-badge source-badge source-allowance">${escapeHtml(allowanceSourceTitle(row.source))}</span>`
    : "";
  return `
    <tr class="${isCancellationExpense(row) ? "cancellation-row" : ""}">
      <td>${row.date}</td>
      <td>${escapeHtml(row.category)}</td>
      <td class="amount">${formatExpenseAmount(row)}${row.loanId ? '<small class="expense-installment-badge">이자 지출</small>' : ""}${installment ? `<small class="expense-installment-badge">${installmentLabel(installment)}${installmentUsage}</small>` : ""}</td>
      <td>${escapeHtml(row.method)}</td>
      <td class="payment-cell">
        <span class="soft-badge payment-badge" style="background:${paymentColor(row)}">${escapeHtml(row.payment)}</span>
        <span class="mobile-allowance-tag">${sourceBadge}</span>
      </td>
      <td class="source-cell">${sourceBadge}</td>
      <td class="expense-memo">${escapeHtml(row.memo)}</td>
      <td>
        ${row.loanId ? '<button class="text-button" data-open-loans type="button">대출에서 관리</button>' : `<div class="row-actions">
          <button class="edit-button" data-edit-expense="${row.id}" type="button">수정</button>
          <button class="delete-button" data-delete-expense="${row.id}" type="button">삭제</button>
        </div>`}
      </td>
    </tr>
  `;
}

function renderIncomes() {
  const rows = state.incomes
    .filter((row) => inMonth(row, currentMonth()))
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
  $("#incomeRows").innerHTML = rows.length ? rows.map((row) => `
    <tr>
      <td>${row.date}</td>
      <td class="amount">${won.format(row.amount)}</td>
      <td>${escapeHtml(row.type)}</td>
      <td>${escapeHtml(row.memo)}</td>
      <td>
        <div class="row-actions">
          <button class="edit-button" data-edit-income="${row.id}" type="button">수정</button>
          <button class="delete-button" data-delete-income="${row.id}" type="button">삭제</button>
        </div>
      </td>
    </tr>
  `).join("") : `<tr><td class="empty" colspan="5">내역 없음</td></tr>`;
}

function renderAnalysis() {
  const data = monthlyData();
  const groupOrder = ["카드(원)", "카드(수)", "원 계좌이체", "수연 계좌이체", "현금"];
  $("#analysisStrip").innerHTML = [
    ...groupOrder.map((group) => [group, won.format(totalForPaymentLabel(data, group))]),
    ["총지출", won.format(data.expenseTotal)],
    ["전월 이월", won.format(data.carryover)],
    ["현재 잔액", won.format(data.balance)],
  ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`).join("");

  const categoryEntries = state.settings.categories.map((category) => [category, data.categoryTotals[category] || 0]);
  $("#categoryCount").textContent = `${categoryEntries.filter(([, value]) => value > 0).length}개 사용`;
  $("#categoryRows").innerHTML = categoryEntries.map(([category, value]) => `
    <tr>
      <td><span class="category-dot" style="background:${categoryColor(category)}"></span>${escapeHtml(category)}</td>
      <td class="amount">${value < 0 ? formatSignedWon(Math.abs(value)) : won.format(value)}</td>
      <td class="amount">${data.expenseTotal > 0 && value > 0 ? `${((value / data.expenseTotal) * 100).toFixed(1)}%` : value < 0 ? "취소" : "0.0%"}</td>
    </tr>
  `).join("");

  $("#groupRows").innerHTML = groupOrder.map((group) => `
    <tr>
      <td>${group}</td>
      <td class="amount">${won.format(totalForPaymentLabel(data, group))}</td>
    </tr>
  `).join("");
}

function budgetEntries(data = monthlyData()) {
  const budgets = state.settings.monthlyBudgets || {};
  return [
    ...budgetSettingNames().filter((name) => name !== "저축").map((name) => ({
      name,
      target: Number(budgets[name] || 0),
      actual: Number(data.categoryTotals[name] || 0),
      type: "expense",
    })),
    ...(!state.settings.budgetExcludedCategories.includes("저축") ? [{
      name: "저축",
      target: Number(budgets["저축"] || 0),
      actual: data.savingsTotal,
      type: "saving",
    }] : []),
  ];
}

function budgetEntryStatus(entry) {
  const rate = entry.target ? Math.round((entry.actual / entry.target) * 100) : 0;
  const difference = entry.target - entry.actual;
  const isOver = entry.type === "expense" && entry.target > 0 && difference < 0;
  const achieved = entry.type === "saving" && entry.target > 0 && difference <= 0;
  const status = !entry.target
    ? "목표 미설정"
    : entry.type === "saving"
      ? achieved
        ? `${won.format(Math.abs(difference))} 더 모음`
        : `${won.format(difference)} 부족`
      : isOver
        ? `${won.format(Math.abs(difference))} 초과`
        : `${won.format(difference)} 아낌`;
  return { rate, difference, isOver, achieved, status };
}

function budgetRowsHtml(entries, editable = false) {
  return entries.map((entry) => {
    const { rate, isOver, achieved, status } = budgetEntryStatus(entry);
    const tag = editable ? "button" : "article";
    const attrs = editable ? ` data-budget-detail-open="${escapeHtml(entry.name)}" type="button"` : "";
    return `
      <${tag} class="budget-row ${editable ? "editable" : ""} ${isOver ? "over" : ""} ${achieved ? "achieved" : ""}"${attrs}>
        <div class="budget-row-head">
          <div>
            <span class="category-dot" style="background:${entry.type === "saving" ? "#8FCFA4" : categoryColor(entry.name)}"></span>
            <strong>${escapeHtml(entry.name)}</strong>
          </div>
          <em>${escapeHtml(status)}</em>
        </div>
        <div class="budget-amounts">
          <strong>${won.format(entry.actual)}</strong>
          <span>/ ${won.format(entry.target)}</span>
        </div>
        <div class="budget-progress" aria-label="${escapeHtml(entry.name)} ${rate}%">
          <span style="width:${Math.min(rate, 100)}%"></span>
        </div>
        ${editable ? `<small class="budget-edit-hint">눌러서 예산 수정</small>` : ""}
      </${tag}>
    `;
  }).join("");
}

function budgetSettingNames() {
  const excluded = new Set(state.settings.budgetExcludedCategories || []);
  return [...new Set([
    ...state.settings.categories.filter((name) => name !== "저축" && name !== CANCELLATION_CATEGORY),
    ...(state.settings.budgetCustomCategories || []),
    "저축",
  ])].filter((name) => !excluded.has(name));
}

function budgetDetailItems(category) {
  return state.settings.monthlyBudgetDetails?.[category] || [];
}

function ensureBudgetDetailItems(category) {
  if (budgetDetailItems(category).length) return;
  const currentTotal = Number(state.settings.monthlyBudgets?.[category] || 0);
  const suggestions = DEFAULT_BUDGET_DETAILS[category] || [];
  const items = suggestions.map((name) => ({ id: newId("budget-detail"), name, amount: 0 }));
  if (currentTotal > 0) items.push({ id: newId("budget-detail"), name: "기존 예산", amount: currentTotal });
  if (!items.length) items.push({ id: newId("budget-detail"), name: "", amount: currentTotal });
  state.settings.monthlyBudgetDetails[category] = items;
}

function syncBudgetDetailTotal(category) {
  const total = budgetDetailItems(category).reduce((sumValue, item) => sumValue + Math.max(Number(item.amount) || 0, 0), 0);
  state.settings.monthlyBudgets[category] = total;
}

function renderBudgetDetailDialog() {
  const category = activeBudgetDetailCategory;
  if (!category) return;
  const items = budgetDetailItems(category);
  const total = items.reduce((sumValue, item) => sumValue + Number(item.amount || 0), 0);
  $("#budgetDetailDialogTitle").textContent = `${category} 세부 예산`;
  $("#budgetDetailTotal").textContent = `합계 ${won.format(total)}`;
  $("#budgetDetailRows").innerHTML = items.map((item) => `
    <div class="budget-detail-row">
      <input data-budget-detail-name="${item.id}" type="text" value="${escapeHtml(item.name)}" placeholder="세부 항목" aria-label="${escapeHtml(category)} 세부 항목 이름" />
      <input data-budget-detail-amount="${item.id}" type="number" min="0" step="10000" value="${Number(item.amount || 0)}" aria-label="${escapeHtml(item.name || category)} 예산 금액" />
      <button class="delete-button" data-delete-budget-detail="${item.id}" type="button" aria-label="세부 항목 삭제">×</button>
    </div>
  `).join("");
}

function openBudgetDetailDialog(category) {
  if (!budgetSettingNames().includes(category)) return;
  activeBudgetDetailCategory = category;
  ensureBudgetDetailItems(category);
  syncBudgetDetailTotal(category);
  saveState();
  renderBudgetDetailDialog();
  renderBudget();
  renderSettings();
  const dialog = $("#budgetDetailDialog");
  if (dialog?.showModal) dialog.showModal();
}

function closeBudgetDetailDialog() {
  closePickerDialog("budgetDetailDialog");
  activeBudgetDetailCategory = "";
}

function addBudgetDetail() {
  if (!activeBudgetDetailCategory) return;
  state.settings.monthlyBudgetDetails[activeBudgetDetailCategory].push({
    id: newId("budget-detail"),
    name: "",
    amount: 0,
  });
  saveState();
  renderBudgetDetailDialog();
}

function addBudgetCategory() {
  const field = $("#newBudgetCategory");
  const name = field.value.trim();
  if (!name) return;
  state.settings.budgetExcludedCategories = state.settings.budgetExcludedCategories.filter((item) => item !== name);
  if (!state.settings.categories.includes(name) && name !== "저축" && !state.settings.budgetCustomCategories.includes(name)) {
    state.settings.budgetCustomCategories.push(name);
  }
  field.value = "";
  saveState();
  renderBudget();
  renderSettings();
}

function removeBudgetCategory(name) {
  if (!name) return;
  if (!state.settings.budgetExcludedCategories.includes(name)) state.settings.budgetExcludedCategories.push(name);
  state.settings.budgetCustomCategories = state.settings.budgetCustomCategories.filter((item) => item !== name);
  saveState();
  renderBudget();
  renderSettings();
}

function renderSavings(data = monthlyData()) {
  const initialField = $("#savingsInitialAmount");
  if (!initialField) return;
  const savingsRows = state.savings || [];
  if (!SAVINGS_TYPES.includes(activeSavingsType)) activeSavingsType = SAVINGS_TYPES[0];
  const selectedType = activeSavingsType;
  const detailOptions = savingsDetailsForType(selectedType);
  if (activeSavingsDetail !== "전체" && !detailOptions.includes(activeSavingsDetail)) activeSavingsDetail = "전체";
  const selectedDetailInitialAmount = savingsInitialForDetail(selectedType, activeSavingsDetail);
  initialField.disabled = activeSavingsDetail === "전체";
  initialField.placeholder = activeSavingsDetail === "전체" ? "세부항목 선택 후 입력" : `${activeSavingsDetail} 기존 금액`;
  initialField.value = activeSavingsDetail === "전체" ? "" : selectedDetailInitialAmount || "";
  const preferredDetail = activeSavingsDetail !== "전체" && detailOptions.includes(activeSavingsDetail) ? activeSavingsDetail : "";
  optionList($("#savingsType"), SAVINGS_TYPES, selectedType);
  optionList($("#savingsWithdrawType"), SAVINGS_TYPES, selectedType);
  optionList($("#savingsDetail"), detailOptions, preferredDetail || (detailOptions.includes($("#savingsDetail").value) ? $("#savingsDetail").value : detailOptions[0]));
  optionList($("#savingsWithdrawDetail"), detailOptions, preferredDetail || (detailOptions.includes($("#savingsWithdrawDetail").value) ? $("#savingsWithdrawDetail").value : detailOptions[0]));
  const savingsDate = $("#savingsDate");
  if (savingsDate && (!savingsDate.value || !savingsDate.value.startsWith(data.month))) savingsDate.value = defaultDateForMonth(data.month);
  const withdrawDate = $("#savingsWithdrawDate");
  if (withdrawDate && (!withdrawDate.value || !withdrawDate.value.startsWith(data.month))) withdrawDate.value = defaultDateForMonth(data.month);
  const savingsPageMonth = $("#savingsPageMonth");
  if (savingsPageMonth) savingsPageMonth.textContent = monthLabel(data.month);
  $("#savingsMonthLabel").textContent = monthLabel(data.month);
  const depositLabel = $("#savingsDepositDialogLabel");
  const withdrawLabel = $("#savingsWithdrawDialogLabel");
  if (depositLabel) depositLabel.textContent = `${selectedType} · ${activeSavingsDetail}`;
  if (withdrawLabel) withdrawLabel.textContent = `${selectedType} · ${activeSavingsDetail}`;
  const monthRows = savingsRows.filter((row) => inMonth(row, data.month));
  const monthDeposit = sum(monthRows.filter((row) => Number(row.amount) > 0));
  const monthWithdrawal = Math.abs(sum(monthRows.filter((row) => Number(row.amount) < 0)));
  $("#savingsBalance").textContent = won.format(data.savingsBalance);
  const savingsTabAmount = $("#assetSavingsTabAmount");
  if (savingsTabAmount) savingsTabAmount.textContent = won.format(data.savingsBalance);
  $("#savingsBalanceCaption").textContent = `${monthLabel(data.month)}까지 기록한 저축 잔액`;
  $("#savingsMonthDeposit").textContent = won.format(monthDeposit);
  $("#savingsMonthWithdrawal").textContent = won.format(monthWithdrawal);

  const accountEntries = SAVINGS_TYPES.flatMap((type) => {
    const details = [...new Set([
      ...savingsDetailsForType(type),
      ...savingsRows.filter((row) => (row.type || SAVINGS_TYPES[0]) === type).map((row) => row.detail || "기본"),
    ])];
    return details.map((detail) => {
      const rows = savingsRows.filter((row) => (row.type || SAVINGS_TYPES[0]) === type
        && (row.detail || "기본") === detail && String(row.date || "").slice(0, 7) <= data.month);
      const balance = savingsInitialForDetail(type, detail) + sum(rows);
      const monthTotal = sum(rows.filter((row) => inMonth(row, data.month)));
      return { type, detail, rows, balance, monthTotal };
    });
  }).filter((entry) => entry.balance !== 0 || entry.rows.length);

  $("#savingsAccounts").innerHTML = accountEntries.length ? accountEntries.map((entry) => `
    <details class="savings-account">
      <summary>
        <span class="savings-account-main"><strong>${escapeHtml(entry.detail)}</strong><b>${won.format(entry.balance)}</b></span>
        <span class="savings-account-sub"><span>${escapeHtml(entry.type)}</span><span class="${entry.monthTotal < 0 ? "negative" : "positive"}">이번 달 ${formatSignedWon(entry.monthTotal)} · 기록 관리</span></span>
      </summary>
      <div class="savings-account-detail">
        ${entry.rows.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((row) => `
          <div class="savings-account-record">
            <span>${shortDateLabel(row.date)} · ${escapeHtml(row.memo || (row.amount < 0 ? "인출" : "저축"))}</span>
            <strong class="${row.amount < 0 ? "negative" : "positive"}">${formatSignedWon(row.amount)}</strong>
            <button class="savings-record-delete" data-delete-saving="${escapeHtml(row.id)}" type="button" aria-label="${escapeHtml(row.memo || entry.detail)} 기록 삭제">×</button>
          </div>`).join("") || '<p class="settings-note">아직 입출금 기록이 없어요.</p>'}
        <div class="savings-account-actions">
          <button class="primary-button" data-savings-account-action="deposit" data-savings-account-type="${escapeHtml(entry.type)}" data-savings-account-detail="${escapeHtml(entry.detail)}" type="button">＋ 여기에 저축</button>
          <button class="ghost-button" data-savings-account-action="withdraw" data-savings-account-type="${escapeHtml(entry.type)}" data-savings-account-detail="${escapeHtml(entry.detail)}" type="button">꺼내기</button>
        </div>
      </div>
    </details>`).join("") : '<p class="empty-card">아직 모아둔 곳이 없어요. 저축 기록을 추가해 주세요.</p>';

  $("#savingsRows").innerHTML = monthRows.length ? monthRows
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((row) => `
      <div class="savings-row ${row.amount < 0 ? "withdrawal" : ""}">
        <span>${shortDateLabel(row.date)}</span>
        <strong>${formatSignedWon(row.amount)}</strong>
        <small>${escapeHtml(row.type || SAVINGS_TYPES[0])} · ${escapeHtml(row.detail || "기본")}</small>
        <em>${escapeHtml(row.memo || (row.amount < 0 ? "저금 인출" : "저금"))}</em>
        <button class="savings-record-delete" data-delete-saving="${row.id}" type="button" aria-label="저축 기록 삭제">×</button>
      </div>
    `).join("") : `<p class="empty-card">${escapeHtml(monthLabel(data.month))} 입출금 기록이 없어요.</p>`;
  activateSavingsView(activeSavingsView);
}

function addSavings() {
  const amount = Math.max(Number($("#savingsAmount").value || 0), 0);
  if (!amount) return;
  state.savings.push({
    id: newId("saving"),
    date: $("#savingsDate").value || defaultDateForMonth(),
    amount,
    type: activeSavingsType,
    detail: $("#savingsDetail").value || "기본",
    memo: $("#savingsMemo").value.trim(),
  });
  $("#savingsAmount").value = "";
  $("#savingsMemo").value = "";
  saveState();
  renderAll();
  closeSavingsDepositDialog();
}

function addQuickSavings() {
  const amount = Math.max(Number($("#quickSavingsAmount").value || 0), 0);
  if (!amount) return;
  const detail = $("#quickSavingsDetail").value || savingsDetailsForType(activeSavingsType)[0] || "기본";
  state.savings.push({
    id: newId("saving"),
    date: $("#quickSavingsDate").value || defaultDateForMonth(),
    amount,
    type: activeSavingsType,
    detail,
    memo: $("#quickSavingsMemo").value.trim(),
  });
  activeSavingsDetail = detail;
  $("#quickSavingsAmount").value = "";
  $("#quickSavingsMemo").value = "";
  saveState();
  renderAll();
}

function withdrawSavings() {
  const amount = Math.max(Number($("#savingsWithdrawAmount").value || 0), 0);
  if (!amount) return;
  const date = $("#savingsWithdrawDate").value || defaultDateForMonth();
  const detail = $("#savingsWithdrawDetail").value || "기본";
  const detailRows = (state.savings || []).filter((row) => (row.type || SAVINGS_TYPES[0]) === activeSavingsType && (row.detail || "기본") === detail);
  const detailBalance = savingsInitialForDetail(activeSavingsType, detail) + sum(detailRows);
  if (amount > detailBalance) {
    alert(`${activeSavingsType} · ${detail}에 ${won.format(detailBalance)}만 있어요.`);
    return;
  }
  const memo = $("#savingsWithdrawMemo").value.trim() || "저금 인출";
  const transferId = newId("savings-transfer");
  if (!state.settings.incomeTypes.includes("저금 인출")) state.settings.incomeTypes.push("저금 인출");
  state.savings.push({
    id: newId("saving"),
    date,
    amount: -amount,
    type: activeSavingsType,
    detail,
    memo,
    transferId,
  });
  state.incomes.push({
    id: newId("income"),
    date,
    amount,
    type: "저금 인출",
    memo,
    savingsTransferId: transferId,
  });
  $("#savingsWithdrawAmount").value = "";
  $("#savingsWithdrawMemo").value = "";
  $("#savingsWithdrawDate").value = defaultDateForMonth();
  saveState();
  renderAll();
  closeSavingsWithdrawDialog();
}

function updateSavingsInitialAmount() {
  if (activeSavingsDetail === "전체") {
    alert("기존 저금액은 세부항목 탭을 선택한 뒤 입력해줘.");
    renderSavings();
    return;
  }
  if (!state.settings.savingsInitialDetailAmounts[activeSavingsType]) state.settings.savingsInitialDetailAmounts[activeSavingsType] = {};
  state.settings.savingsInitialDetailAmounts[activeSavingsType][activeSavingsDetail] = Math.max(Number($("#savingsInitialAmount").value || 0), 0);
  syncSavingsInitialTotals();
  saveState();
  renderAll();
}

function activateSavingsType(type) {
  if (!SAVINGS_TYPES.includes(type)) return;
  activeSavingsType = type;
  activeSavingsDetail = "전체";
  renderSavings();
}

function activateSavingsDetail(detail) {
  if (detail !== "전체" && !savingsDetailsForType().includes(detail)) return;
  activeSavingsDetail = detail;
  renderSavings();
}

function activateSavingsView(viewName) {
  activeSavingsView = viewName === "history" ? "history" : "accounts";
  $$('[data-savings-view]').forEach((button) => {
    const active = button.dataset.savingsView === activeSavingsView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("#savingsAccounts")?.classList.toggle("hidden", activeSavingsView !== "accounts");
  $("#savingsRows")?.classList.toggle("hidden", activeSavingsView !== "history");
}

function addSavingsDetail() {
  const field = $("#newSavingsDetail");
  const detail = field.value.trim();
  if (!detail) return;
  if (detail.length > 12) {
    alert("세부항목은 12자까지만 가능해요.");
    return;
  }
  if (detail === "기본") {
    state.settings.savingsHiddenDefaultTypes = (state.settings.savingsHiddenDefaultTypes || []).filter((type) => type !== activeSavingsType);
    if (!state.settings.savingsInitialDetailAmounts[activeSavingsType]) state.settings.savingsInitialDetailAmounts[activeSavingsType] = {};
    if (state.settings.savingsInitialDetailAmounts[activeSavingsType]["기본"] === undefined) {
      state.settings.savingsInitialDetailAmounts[activeSavingsType]["기본"] = 0;
    }
    activeSavingsDetail = "기본";
    field.value = "";
    saveState();
    renderAll();
    return;
  }
  const details = savingsDetailsForType(activeSavingsType);
  if (details.includes(detail)) {
    field.value = "";
    activeSavingsDetail = detail;
    renderSavings();
    return;
  }
  if (!state.settings.savingsDetails[activeSavingsType]) state.settings.savingsDetails[activeSavingsType] = [];
  state.settings.savingsDetails[activeSavingsType].push(detail);
  if (!state.settings.savingsInitialDetailAmounts[activeSavingsType]) state.settings.savingsInitialDetailAmounts[activeSavingsType] = {};
  if (state.settings.savingsInitialDetailAmounts[activeSavingsType][detail] === undefined) {
    state.settings.savingsInitialDetailAmounts[activeSavingsType][detail] = 0;
  }
  activeSavingsDetail = detail;
  field.value = "";
  saveState();
  renderAll();
}

function openSavingsDepositDialog() {
  if (activeSavingsDetail === "전체") {
    const firstDetail = savingsDetailsForType(activeSavingsType)[0];
    if (firstDetail) activeSavingsDetail = firstDetail;
  }
  renderSavings();
  const dialog = $("#savingsDepositDialog");
  if (dialog?.showModal) dialog.showModal();
}

function focusQuickSavingsForm() {
  activateView("savings");
  openSavingsDepositDialog();
}

function closeSavingsDepositDialog() {
  closePickerDialog("savingsDepositDialog");
}

function openSavingsWithdrawDialog() {
  renderSavings();
  const dialog = $("#savingsWithdrawDialog");
  if (dialog?.showModal) dialog.showModal();
}

function closeSavingsWithdrawDialog() {
  closePickerDialog("savingsWithdrawDialog");
}

function deleteSavingsDetail(detail) {
  if (!detail || detail === "전체") return;
  const details = savingsDetailsForType(activeSavingsType);
  if (!details.includes(detail)) return;
  const fallbackDetail = details.find((item) => item !== detail);
  if (!fallbackDetail) {
    alert("세부항목을 모두 지울 수는 없어요. 다른 세부항목을 먼저 추가해줘.");
    return;
  }
  const usedCount = (state.savings || []).filter((row) => (row.type || SAVINGS_TYPES[0]) === activeSavingsType && (row.detail || "기본") === detail).length;
  const detailInitialAmount = Number(state.settings.savingsInitialDetailAmounts?.[activeSavingsType]?.[detail] || 0);
  const message = usedCount
    ? `${detail} 세부항목에 기록 ${usedCount}건이 있어요. 삭제하면 해당 기록과 기존 금액은 ${fallbackDetail}으로 옮겨둘게요. 삭제할까요?`
    : `${detail} 세부항목을 삭제할까요?${detailInitialAmount ? ` 기존 금액은 ${fallbackDetail}으로 옮겨둘게요.` : ""}`;
  if (!confirm(message)) return;
  if (detail === "기본") {
    if (!state.settings.savingsHiddenDefaultTypes.includes(activeSavingsType)) state.settings.savingsHiddenDefaultTypes.push(activeSavingsType);
  } else {
    state.settings.savingsDetails[activeSavingsType] = (state.settings.savingsDetails[activeSavingsType] || []).filter((item) => item !== detail);
  }
  if (!state.settings.savingsInitialDetailAmounts[activeSavingsType]) state.settings.savingsInitialDetailAmounts[activeSavingsType] = {};
  state.settings.savingsInitialDetailAmounts[activeSavingsType][fallbackDetail] = Number(state.settings.savingsInitialDetailAmounts[activeSavingsType][fallbackDetail] || 0) + detailInitialAmount;
  delete state.settings.savingsInitialDetailAmounts[activeSavingsType][detail];
  state.savings = (state.savings || []).map((row) => {
    if ((row.type || SAVINGS_TYPES[0]) !== activeSavingsType || (row.detail || "기본") !== detail) return row;
    return { ...row, detail: fallbackDetail };
  });
  if (activeSavingsDetail === detail) activeSavingsDetail = "전체";
  syncSavingsInitialTotals();
  saveState();
  renderAll();
}

function editDashboardMemo() {
  const current = state.settings.dashboardMemo || DEFAULT_DASHBOARD_TITLE;
  const next = prompt("우리집 이번달 메모를 입력해줘. 10자까지 저장돼요. 빈칸이면 기본 문구로 돌아가요.", current);
  if (next === null) return;
  const memo = next.trim();
  if (memo.length > DASHBOARD_MEMO_LIMIT) {
    alert("메모는 10자까지만 가능해요.");
    return;
  }
  state.settings.dashboardMemo = memo || DEFAULT_DASHBOARD_TITLE;
  saveState();
  renderSummary();
}

function renderBudget() {
  const data = monthlyData();
  const entries = budgetEntries(data);
  const expenseEntries = entries.filter((entry) => entry.type === "expense");
  const totalTarget = expenseEntries.reduce((total, entry) => total + entry.target, 0);
  const totalActual = expenseEntries.reduce((total, entry) => total + entry.actual, 0);
  const remaining = totalTarget - totalActual;
  $("#budgetMonth").textContent = monthLabel(data.month);
  $("#budgetTotalTarget").textContent = won.format(totalTarget);
  $("#budgetTotalActual").textContent = won.format(totalActual);
  $("#budgetTotalStatus").textContent = !totalTarget
    ? "예산 설정 필요"
    : remaining >= 0
      ? `${won.format(remaining)} 남음`
      : `${won.format(Math.abs(remaining))} 초과`;
  $("#budgetTotalStatus").classList.toggle("over", remaining < 0);
  renderSavings(data);
  $("#budgetRows").innerHTML = budgetRowsHtml(entries, true);
  renderDashboardBudgetPreview(entries, totalTarget, totalActual, remaining);
}

function renderDashboardBudgetPreview(entries = budgetEntries(), totalTarget = 0, totalActual = 0, remaining = 0) {
  const preview = $("#dashboardBudgetPreview");
  if (!preview) return;
  const expenseEntries = entries.filter((entry) => entry.type === "expense");
  const overEntries = expenseEntries.filter((entry) => budgetEntryStatus(entry).isOver);
  const percent = totalTarget ? Math.min(Math.round((totalActual / totalTarget) * 100), 100) : 0;
  $("#dashboardBudgetStatus").textContent = !totalTarget
    ? "설정 필요"
    : remaining >= 0
      ? `${won.format(remaining)} 남음`
      : `${won.format(Math.abs(remaining))} 초과`;
  $("#dashboardBudgetStatus").classList.toggle("over", remaining < 0);
  preview.innerHTML = `
    <div class="dashboard-budget-meter">
      <strong>${won.format(totalActual)}</strong>
      <span>/ ${won.format(totalTarget)}</span>
      <i><b style="width:${percent}%"></b></i>
    </div>
    <p>${overEntries.length ? `${escapeHtml(overEntries[0].name)} 예산 초과 확인` : "이번 달 예산 흐름 보기"}</p>
  `;
}

function renderEventAlert() {
  const events = upcomingEvents(3);
  const panel = $("#eventAlertPanel");
  panel.dataset.dashboardAction = "calendar";
  panel.innerHTML = events.length ? `
    <div>
      <strong>다가오는 집안행사</strong>
      <span>${events.map(({ event, date }) => `${shortDateLabel(date)} ${escapeHtml(event.title)}`).join(" · ")}</span>
    </div>
  ` : `
    <div>
      <strong>다가오는 집안행사</strong>
      <span>등록된 일정이 없어요.</span>
    </div>
  `;
}

function openDashboardDetailDialog(type) {
  const dialog = $("#dashboardDetailDialog");
  const title = $("#dashboardDetailTitle");
  const body = $("#dashboardDetailBody");
  if (!dialog || !title || !body) return;
  const data = monthlyData();
  if (type === "distribution") {
    title.textContent = "지출 분포";
    body.innerHTML = `<div class="category-breakdown detail-breakdown">${categoryBreakdownHtml(10, true)}</div>`;
  } else if (type === "recent") {
    title.textContent = "최근 기록";
    body.innerHTML = `<div class="recent-list detail-recent-list">${recentListHtml(30, true)}</div>`;
  } else if (type === "budget") {
    const entries = budgetEntries(data);
    title.textContent = "예산 현황";
    body.innerHTML = `<section class="budget-list detail-budget-list">${budgetRowsHtml(entries, false)}</section>`;
  } else if (type === "month-close") {
    const report = monthlyCloseReport(data.month);
    title.textContent = `${monthLabel(data.month)} 마감 리포트`;
    body.innerHTML = monthlyCloseReportHtml(report);
  } else {
    return;
  }
  if (dialog.showModal) dialog.showModal();
}

function closeDashboardDetailDialog() {
  closePickerDialog("dashboardDetailDialog");
}

function renderCalendar() {
  const month = currentMonth();
  const [year, monthNo] = month.split("-").map(Number);
  const events = eventOccurrencesForMonth(month);
  const byDate = events.reduce((map, item) => {
    if (!map[item.date]) map[item.date] = [];
    map[item.date].push(item.event);
    return map;
  }, {});
  const firstDay = new Date(year, monthNo - 1, 1).getDay();
  const cells = [];
  for (let index = 0; index < firstDay; index += 1) cells.push(`<div class="calendar-cell muted"></div>`);
  for (let day = 1; day <= daysInMonth(year, monthNo); day += 1) {
    const key = dateKey(year, monthNo, day);
    const lunar = lunarParts(parseDateKey(key));
    const dayEvents = byDate[key] || [];
    cells.push(`
      <div class="calendar-cell ${dayEvents.length ? "has-event" : ""}">
        <div class="calendar-day"><strong>${day}</strong><span>음 ${lunar.month}.${lunar.day}</span></div>
        ${dayEvents.map((event) => `<div class="calendar-event-dot ${event.calendar === "lunar" ? "lunar" : ""}">${escapeHtml(event.title)}</div>`).join("")}
      </div>
    `);
  }
  $("#calendarMonthLabel").textContent = monthLabel(month);
  $("#calendarCount").textContent = `${events.length}개 일정`;
  $("#calendarGrid").innerHTML = `
    ${["일", "월", "화", "수", "목", "금", "토"].map((day) => `<div class="calendar-weekday">${day}</div>`).join("")}
    ${cells.join("")}
  `;

  const upcoming = upcomingEvents(8);
  $("#upcomingEventList").innerHTML = upcoming.length ? upcoming.map(({ event, date }) => `
    <div class="event-item">
      <div>
        <strong>${escapeHtml(event.title)}</strong>
        <span>${shortDateLabel(date)} · ${eventDateLabel(event)}</span>
      </div>
      <em class="${event.calendar === "lunar" ? "lunar" : ""}">${event.calendar === "lunar" ? "음력" : "양력"}</em>
    </div>
  `).join("") : `<p class="empty">다가오는 일정 없음</p>`;

  $("#eventRows").innerHTML = state.events.length ? state.events.map((event) => `
    <tr>
      <td>${escapeHtml(event.title)}</td>
      <td><span class="soft-badge ${event.calendar === "lunar" ? "lunar-badge" : ""}">${repeatLabel(event)}</span></td>
      <td>${eventDateLabel(event)}</td>
      <td>${escapeHtml(event.memo)}</td>
      <td>
        <div class="row-actions">
          <button class="edit-button" data-edit-event="${event.id}" type="button">수정</button>
          <button class="delete-button" data-delete-event="${event.id}" type="button">삭제</button>
        </div>
      </td>
    </tr>
  `).join("") : `<tr><td class="empty" colspan="5">등록된 일정 없음</td></tr>`;
}

function renderSettings() {
  const sharedIdField = $("#sharedBudgetId");
  if (sharedIdField && sharedSession && !sharedIdField.value) sharedIdField.value = sharedSession.householdId;
  renderCloudDiagnostics();
  renderRecurringSettings();
  $("#categoryChips").innerHTML = state.settings.categories.map((category) => `
    <span class="chip" style="background:${categoryColor(category)}">${escapeHtml(category)}<button data-remove-category="${escapeHtml(category)}" type="button">×</button></span>
  `).join("");
  $("#incomeTypeChips").innerHTML = state.settings.incomeTypes.map((type) => `
    <span class="chip">${escapeHtml(type)}<button data-remove-income-type="${escapeHtml(type)}" type="button">×</button></span>
  `).join("");
  $("#monthlyBudgetRows").innerHTML = budgetSettingNames().map((name) => `
    <div class="budget-setting-card">
      <button class="budget-setting-row" data-budget-detail-open="${escapeHtml(name)}" type="button">
        <span><i style="background:${name === "저축" ? "#8FCFA4" : categoryColor(name)}"></i>${escapeHtml(name)}</span>
        <span class="budget-setting-summary">
          <strong>${won.format(Number(state.settings.monthlyBudgets?.[name] || 0))}</strong>
          <small>${budgetDetailItems(name).length ? `${budgetDetailItems(name).length}개 항목 · 수정` : "눌러서 수정"}</small>
        </span>
        <b aria-hidden="true">›</b>
      </button>
      <button class="budget-setting-remove" data-remove-budget-category="${escapeHtml(name)}" type="button">제거</button>
    </div>
  `).join("");
  $("#paymentSettingRows").innerHTML = state.settings.paymentItems.map((item) => `
    <tr>
      <td>${escapeHtml(item.method)}</td>
      <td>${escapeHtml(item.group)}</td>
      <td>${escapeHtml(item.name)}</td>
      <td><button class="delete-button" data-remove-payment="${escapeHtml(item.name)}" type="button">×</button></td>
    </tr>
  `).join("");
  $("#cardTargetRows").innerHTML = state.settings.paymentItems
    .filter((item) => item.method.startsWith("카드"))
    .map((item) => {
      const target = normalizeCardTarget(state.settings.cardTargets?.[item.name]);
      return `
      <tr>
        <td><span class="soft-badge payment-badge" style="background:${paymentColor({ method: item.method, payment: item.name })}">${escapeHtml(item.name)}</span></td>
        <td>
          <input class="target-input" data-card-target="${escapeHtml(item.name)}" data-target-level="primary" type="number" min="0" step="1" value="${target.primary}" />
        </td>
        <td>
          <input class="target-input" data-card-target="${escapeHtml(item.name)}" data-target-level="secondary" type="number" min="0" step="1" value="${target.secondary}" />
        </td>
      </tr>
    `;
    }).join("");
  $("#allowanceLimitRows").innerHTML = Object.keys(DEFAULT_ALLOWANCE_LIMITS).map((name) => `
    <label class="allowance-limit-row">
      <span>${escapeHtml(allowanceSourceTitle(name))}</span>
      <input data-allowance-limit="${escapeHtml(name)}" type="number" min="0" step="10000" value="${Number(state.settings.allowanceLimits?.[name] || 0)}" />
    </label>
  `).join("");
}

function renderRecurringSettings() {
  const kindField = $("#newRecurringKind");
  if (!kindField) return;
  const kind = kindField.value === "expense" ? "expense" : "saving";
  $$('[data-recurring-group]').forEach((field) => {
    field.hidden = field.dataset.recurringGroup !== kind;
  });
  if (!$("#newRecurringDay").value) $("#newRecurringDay").value = 1;
  optionList($("#newRecurringSavingType"), SAVINGS_TYPES, SAVINGS_TYPES.includes($("#newRecurringSavingType").value) ? $("#newRecurringSavingType").value : "적금");
  const savingType = $("#newRecurringSavingType").value || "적금";
  const savingDetails = savingsDetailsForType(savingType);
  optionList($("#newRecurringSavingDetail"), savingDetails, savingDetails.includes($("#newRecurringSavingDetail").value) ? $("#newRecurringSavingDetail").value : savingDetails[0]);
  optionList($("#newRecurringExpenseCategory"), state.settings.categories, state.settings.categories.includes($("#newRecurringExpenseCategory").value) ? $("#newRecurringExpenseCategory").value : "고정");
  optionList($("#newRecurringExpenseMethod"), PAYMENT_METHODS, PAYMENT_METHODS.includes($("#newRecurringExpenseMethod").value) ? $("#newRecurringExpenseMethod").value : "현금");
  const method = $("#newRecurringExpenseMethod").value || "현금";
  const payments = paymentItemsForMethod(method).map((item) => item.name);
  optionList($("#newRecurringExpensePayment"), payments, payments.includes($("#newRecurringExpensePayment").value) ? $("#newRecurringExpensePayment").value : payments[0]);
  const rules = state.settings.recurringRules || [];
  $("#recurringRuleCount").textContent = `${rules.length}개`;
  $("#recurringRuleRows").innerHTML = rules.map((rule) => {
    const item = rule.kind === "saving" ? `${rule.type} · ${rule.detail}` : `${rule.category} · ${rule.payment}`;
    return `
      <tr>
        <td>${rule.kind === "saving" ? "저축" : "지출"}</td>
        <td>매월 ${rule.day}일</td>
        <td>${escapeHtml(item)}</td>
        <td class="amount">${won.format(rule.amount)}</td>
        <td>${escapeHtml(rule.memo)}</td>
        <td><button class="delete-button" data-remove-recurring-rule="${escapeHtml(rule.id)}" type="button">삭제</button></td>
      </tr>
    `;
  }).join("") || `<tr><td class="empty" colspan="6">등록된 고정입력이 없어요.</td></tr>`;
  $("#recurringRuleCards").innerHTML = rules.map((rule) => {
    const isSaving = rule.kind === "saving";
    const title = rule.memo || (isSaving ? rule.detail : rule.category) || "고정 내역";
    const detail = isSaving
      ? `${rule.type || "저축"} · ${rule.detail || "기본"}`
      : `${rule.category || "지출"} · ${rule.method || "현금"} · ${rule.payment || "현금"}`;
    return `
      <article class="recurring-rule-card ${isSaving ? "is-saving" : "is-expense"}">
        <div class="recurring-card-icon" aria-hidden="true">${isSaving ? "↗" : "↘"}</div>
        <div class="recurring-card-content">
          <div class="recurring-card-topline">
            <span class="recurring-kind-badge">${isSaving ? "저축" : "지출"}</span>
            <span class="recurring-card-day">매월 ${Number(rule.day || 1)}일</span>
          </div>
          <strong>${escapeHtml(title)}</strong>
          <span class="recurring-card-detail">${escapeHtml(detail)}</span>
        </div>
        <div class="recurring-card-side">
          <b>${won.format(Number(rule.amount || 0))}</b>
          <button class="recurring-card-delete" data-remove-recurring-rule="${escapeHtml(rule.id)}" type="button" aria-label="${escapeHtml(title)} 삭제">삭제</button>
        </div>
      </article>
    `;
  }).join("") || `
    <div class="recurring-empty-card">
      <span aria-hidden="true">＋</span>
      <strong>아직 등록된 고정내역이 없어요</strong>
      <p>위에서 매달 반복할 지출이나 저축을 추가해보세요.</p>
    </div>
  `;
}

function renderAll() {
  if (typeof resetTossForSession === "function") resetTossForSession();
  applyRecurringRules(currentMonth());
  renderSelectors();
  renderSummary();
  renderCardTargetMini();
  activateHomeTab(activeHomeTab);
  renderMethodList();
  renderRecentList();
  renderChart();
  renderEventAlert();
  renderCalendar();
  renderExpenses();
  renderIncomes();
  renderAnalysis();
  renderBudget();
  renderSettings();
  renderLoans();
  if (typeof renderManualInvestments === "function") renderManualInvestments();
}

function setExpenseEditMode(active) {
  $("#addExpense").textContent = active ? "저장" : "추가";
  $("#cancelExpenseEdit").classList.toggle("hidden", !active);
}

function setIncomeEditMode(active) {
  $("#addIncome").textContent = active ? "저장" : "추가";
  $("#cancelIncomeEdit").classList.toggle("hidden", !active);
}

function setEventEditMode(active) {
  $("#addEvent").textContent = active ? "저장" : "추가";
  $("#cancelEventEdit").classList.toggle("hidden", !active);
}

function resetExpenseForm(preferredDate = "", preferredMethod = "", preferredPayment = "", preferredCategory = "", preferredSource = "공용") {
  editingExpenseId = null;
  const nextDate = preferredDate && preferredDate.startsWith(currentMonth()) ? preferredDate : defaultDateForMonth();
  $("#expenseForm").reset();
  $("#expenseDate").value = nextDate;
  if (state.settings.categories.includes(preferredCategory)) $("#expenseCategory").value = preferredCategory;
  if (PAYMENT_METHODS.includes(preferredMethod)) $("#expenseMethod").value = preferredMethod;
  $("#expenseSource").value = EXPENSE_SOURCES.includes(preferredSource) ? preferredSource : "공용";
  updatePaymentOptions(preferredPayment);
  setExpenseCancelToggle(false);
  renderExpenseSourceSegment();
  setExpenseEditMode(false);
}

function resetIncomeForm(preferredDate = "") {
  editingIncomeId = null;
  const nextDate = preferredDate && preferredDate.startsWith(currentMonth()) ? preferredDate : defaultDateForMonth();
  $("#incomeForm").reset();
  $("#incomeDate").value = nextDate;
  renderIncomeTypePicker();
  setIncomeEditMode(false);
}

function updateEventFields() {
  const repeat = $("#eventRepeat").value;
  const calendar = $("#eventCalendarType").value;
  const isOnceSolar = repeat === "once" && calendar === "solar";
  $("#eventDate").classList.toggle("hidden", !isOnceSolar);
  $("#eventMonth").classList.toggle("hidden", repeat === "monthly" || isOnceSolar);
  $("#eventDay").classList.toggle("hidden", isOnceSolar);
  $("#eventDate").required = isOnceSolar;
  $("#eventMonth").required = !isOnceSolar && repeat !== "monthly";
  $("#eventDay").required = !isOnceSolar;
}

function resetEventForm() {
  editingEventId = null;
  $("#eventForm").reset();
  $("#eventCalendarType").value = "solar";
  $("#eventRepeat").value = "once";
  $("#eventDate").value = defaultDateForMonth();
  $("#eventMonth").value = Number(currentMonth().slice(5, 7));
  $("#eventDay").value = 1;
  updateEventFields();
  setEventEditMode(false);
}

function startExpenseEdit(id) {
  const row = state.expenses.find((item) => item.id === id);
  if (!row) return;
  editingExpenseId = id;
  $("#expenseDate").value = row.installment?.purchaseDate || row.date;
  $("#expenseCategory").value = row.category;
  renderCategoryPicker();
  $("#expenseAmount").value = row.installment?.total || row.amount;
  $("#expenseMethod").value = row.method;
  updatePaymentOptions(row.payment);
  $("#expenseCard").value = row.payment;
  setExpenseCancelToggle(isCancellationExpense(row));
  $("#expenseInstallmentMonths").value = String(row.installment?.months || 1);
  renderExpenseInstallmentField();
  $("#expenseSource").value = row.source || "공용";
  renderExpenseSourceSegment();
  $("#expenseMemo").value = row.memo || "";
  setExpenseEditMode(true);
  $("#expensesView")?.classList.remove("mobile-history-mode");
  $(".nav-tab[data-view='expenses']").click();
  $("#expenseAmount").focus();
}

function startIncomeEdit(id) {
  const row = state.incomes.find((item) => item.id === id);
  if (!row) return;
  editingIncomeId = id;
  $("#incomeDate").value = row.date;
  $("#incomeAmount").value = row.amount;
  $("#incomeType").value = row.type;
  renderIncomeTypePicker();
  $("#incomeMemo").value = row.memo || "";
  setIncomeEditMode(true);
  $(".nav-tab[data-view='income']").click();
  $("#incomeAmount").focus();
}

function startEventEdit(id) {
  const event = state.events.find((item) => item.id === id);
  if (!event) return;
  editingEventId = id;
  $("#eventTitle").value = event.title;
  $("#eventCalendarType").value = event.calendar;
  $("#eventRepeat").value = event.repeat;
  $("#eventDate").value = event.date || `${currentMonth()}-01`;
  $("#eventMonth").value = event.month || Number(currentMonth().slice(5, 7));
  $("#eventDay").value = event.day || 1;
  $("#eventMemo").value = event.memo || "";
  updateEventFields();
  setEventEditMode(true);
  $(".nav-tab[data-view='calendar']").click();
  $("#eventTitle").focus();
}

function installmentExpenseRows(row, months) {
  const { id, date, amount } = row;
  const monthly = Math.floor(amount / months);
  const day = Number(date.slice(8, 10));
  return Array.from({ length: months }, (_, index) => {
    const month = monthKeyByOffset(date.slice(0, 7), index);
    const [year, monthNumber] = month.split("-").map(Number);
    const last = index === months - 1;
    return {
      ...row,
      id: index ? `${id}-installment-${index + 1}` : id,
      date: `${month}-${pad2(Math.min(day, daysInMonth(year, monthNumber)))}`,
      amount: monthly + (last ? amount % months : 0),
      installment: { id, purchaseDate: date, total: amount, months, number: index + 1 },
    };
  });
}

function addExpense() {
  const previous = state.expenses.find((row) => row.id === editingExpenseId);
  if (editingExpenseId && !previous) {
    alert("수정할 지출이 이미 삭제됐어요.");
    resetExpenseForm();
    return;
  }
  const payment = $("#expenseCard").value;
  const paymentItem = getPaymentItem(payment);
  const nextRow = {
    ...previous,
    id: previous?.installment?.id || editingExpenseId || newId("expense"),
    date: $("#expenseDate").value,
    category: $("#expenseCategory").value,
    amount: Number($("#expenseAmount").value),
    method: $("#expenseMethod").value || paymentItem?.method || "카드(원)",
    payment,
    source: $("#expenseSource").value || "공용",
    cancelled: $("#expenseCancelToggle")?.getAttribute("aria-pressed") === "true",
    memo: $("#expenseMemo").value.trim(),
    ...(previous?.recurringRuleId ? { recurringConfirmed: true } : {}),
  };
  const canSplit = !previous?.recurringRuleId
    && ["카드(원)", "카드(수)"].includes(nextRow.method) && !isCancellationExpense(nextRow);
  const months = canSplit ? Number($("#expenseInstallmentMonths")?.value || 1) : 1;
  if (months > 1 && (!Number.isInteger(months) || months > 36 || !Number.isSafeInteger(nextRow.amount) || nextRow.amount < months)) {
    alert("할부 개월 수와 결제 총액을 확인해 주세요.");
    return;
  }
  delete nextRow.installment;
  if (months > 1 || previous?.installment) {
    if (!nextRow.date || !(nextRow.amount > 0)) return;
    const rows = months > 1 ? installmentExpenseRows(nextRow, months) : [nextRow];
    state.expenses = state.expenses.filter((row) => row.id !== editingExpenseId
      && (!previous?.installment || row.installment?.id !== previous.installment.id));
    state.expenses.push(...rows);
  } else if (editingExpenseId) {
    state.expenses = state.expenses.map((row) => row.id === editingExpenseId ? nextRow : row);
  } else {
    const matchingPlanned = state.expenses.find((row) => isUnconfirmedRecurringExpense(row)
      && inMonth(row, nextRow.date.slice(0, 7))
      && row.method === nextRow.method && row.payment === nextRow.payment
      && row.category === nextRow.category && Number(row.amount) === Number(nextRow.amount));
    if (matchingPlanned) {
      state.expenses = state.expenses.map((row) => row.id === matchingPlanned.id ? {
        ...nextRow,
        id: matchingPlanned.id,
        recurringRuleId: matchingPlanned.recurringRuleId,
        recurringMonth: matchingPlanned.recurringMonth,
        recurringConfirmed: true,
      } : row);
    } else {
      state.expenses.push(nextRow);
    }
  }
  saveState();
  resetExpenseForm(nextRow.date, nextRow.method, nextRow.payment, nextRow.category, nextRow.source);
  renderAll();
}

function clearMonthlyExpenses() {
  const entries = state.expenses.filter((row) => inMonth(row, currentMonth()));
  const monthlyRows = entries.filter((row) => !row.loanId);
  const installmentIds = new Set(monthlyRows.flatMap((row) => row.installment ? [row.installment.id] : []));
  const message = installmentIds.size
    ? "현재 조회월의 지출과 연결된 다른 달의 할부 회차도 모두 삭제할까요?"
    : "현재 조회월의 지출 내역을 모두 삭제할까요?";
  const note = entries.some((row) => row.loanId) ? "\n대출 상환 내역은 자산 → 대출에서 관리할 수 있어요." : "";
  if (!confirm(message + note)) return;
  const monthlyIds = new Set(monthlyRows.map((row) => row.id));
  monthlyRows.forEach(skipRecurringRow);
  state.expenses = state.expenses.filter((row) => !monthlyIds.has(row.id) && !installmentIds.has(row.installment?.id));
  resetExpenseForm();
  saveState();
  renderAll();
}

function addIncome() {
  const previous = state.incomes.find((row) => row.id === editingIncomeId);
  const nextRow = {
    ...previous,
    id: editingIncomeId || newId("income"),
    date: $("#incomeDate").value,
    amount: Number($("#incomeAmount").value),
    type: $("#incomeType").value,
    memo: $("#incomeMemo").value.trim(),
  };
  if (previous?.savingsTransferId) {
    const linked = state.savings.find((row) => row.transferId === previous.savingsTransferId);
    if (!linked) { alert("연결된 저축 인출 기록이 없습니다. 백업을 확인해 주세요."); return; }
    const available = savingsInitialForDetail(linked.type, linked.detail) + sum(state.savings.filter((row) => row.id !== linked.id && row.type === linked.type && row.detail === linked.detail && row.date <= nextRow.date));
    if (!(nextRow.amount > 0) || nextRow.amount > available) { alert("해당 날짜의 저축 잔액보다 많이 인출할 수 없어요."); return; }
    nextRow.type = "저금 인출";
    state.savings = state.savings.map((row) => row.id === linked.id ? { ...row, date: nextRow.date, amount: -nextRow.amount, memo: nextRow.memo } : row);
  }
  if (editingIncomeId) {
    state.incomes = state.incomes.map((row) => row.id === editingIncomeId ? nextRow : row);
  } else {
    state.incomes.push(nextRow);
  }
  saveState();
  resetIncomeForm(nextRow.date);
  renderAll();
}

function addEvent() {
  const repeat = $("#eventRepeat").value;
  const calendar = $("#eventCalendarType").value;
  const date = $("#eventDate").value;
  const isOnceSolar = repeat === "once" && calendar === "solar";
  const month = isOnceSolar ? Number(date.slice(5, 7)) : Number($("#eventMonth").value || currentMonth().slice(5, 7));
  const day = isOnceSolar ? Number(date.slice(8, 10)) : Number($("#eventDay").value || 1);
  const nextEvent = normalizeEvent({
    id: editingEventId || newId("event"),
    title: $("#eventTitle").value,
    calendar,
    repeat,
    date: isOnceSolar ? date : "",
    year: isOnceSolar ? Number(date.slice(0, 4)) : Number(currentMonth().slice(0, 4)),
    month,
    day,
    memo: $("#eventMemo").value,
  });
  if (!nextEvent.title || !nextEvent.day || (!isOnceSolar && repeat !== "monthly" && !nextEvent.month)) return;
  if (editingEventId) {
    state.events = state.events.map((event) => event.id === editingEventId ? nextEvent : event);
  } else {
    state.events.push(nextEvent);
  }
  saveState();
  resetEventForm();
  renderAll();
}

function addUnique(list, value) {
  const clean = value.trim();
  if (clean && !list.includes(clean)) list.push(clean);
}

function parseMoney(value) {
  const clean = String(value ?? "").replace(/[₩,\s]/g, "");
  const number = Number(clean);
  return Number.isFinite(number) ? number : 0;
}

function parseDate(value) {
  const text = String(value ?? "").trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const dotted = text.match(/^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?$/);
  if (dotted) return `${dotted[1]}-${dotted[2].padStart(2, "0")}-${dotted[3].padStart(2, "0")}`;
  const slashed = text.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (slashed) return `${slashed[1]}-${slashed[2].padStart(2, "0")}-${slashed[3].padStart(2, "0")}`;
  const date = new Date(text);
  if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  return "";
}

function moveToDateMonth(value) {
  if (!value) return;
  const month = value.slice(0, 7);
  if ($("#monthPicker").value !== month) $("#monthPicker").value = month;
}

function setQuickDate(targetId, action) {
  const field = $(`#${targetId}`);
  if (!field) return;
  const base = field.value ? parseDateKey(field.value) : parseDateKey(defaultDateForMonth());
  const today = new Date();
  const nextDate = action === "today"
    ? today
    : action === "yesterday"
      ? addDays(today, -1)
      : action === "prev"
        ? addDays(base, -1)
        : addDays(base, 1);
  field.value = toDateKey(nextDate);
  moveToDateMonth(field.value);
  renderAll();
}

function parsePastedTable(text) {
  const rows = text.trim().split(/\r?\n/).filter(Boolean);
  if (!rows.length) return [];
  const delimiter = rows[0].includes("\t") ? "\t" : ",";
  return rows.map((row) => splitRow(row, delimiter));
}

function splitRow(row, delimiter) {
  if (delimiter === "\t") return row.split("\t").map((cell) => cell.trim());
  const cells = [];
  let cell = "";
  let inQuote = false;
  for (let i = 0; i < row.length; i += 1) {
    const char = row[i];
    if (char === '"' && row[i + 1] === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      inQuote = !inQuote;
    } else if (char === "," && !inQuote) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function rowsToObjects(table) {
  const headers = table[0].map((header) => header.replace(/\s/g, ""));
  return table.slice(1).map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])));
}

function importSheetData() {
  const table = parsePastedTable($("#sheetPasteArea").value);
  if (table.length < 2) return;
  const rows = rowsToObjects(table);
  const target = $("#importTarget").value;
  if (target === "expenses") {
    const imported = rows.map((row) => {
      const rawPayment = row["상세수단"] || row["카드사"] || row["결제수단상세"] || row["상세결제수단"] || row["카드"] || "";
      const legacyAllowance = ["원 용돈", "수연이 용돈"].includes(rawPayment) ? rawPayment : "";
      const sourceValue = row["지출구분"] || row["용돈구분"] || row["구분"] || legacyAllowance || "공용";
      const source = isProxyExpense({ source: sourceValue }) ? "대납" : allowanceSourceFor(legacyAllowance || sourceValue) || (EXPENSE_SOURCES.includes(sourceValue) ? sourceValue : "공용");
      const payment = isAllowancePaymentName(rawPayment)
        ? fallbackPaymentForMethod(state.settings.paymentItems, allowanceMethodFor(rawPayment))
        : (rawPayment === "국체(수)" || rawPayment === "국제(수)" ? "국민(수)" : rawPayment);
      const item = getPaymentItem(payment) || getPaymentItemByGroup(row["카드그룹"]);
      const method = item?.method || row["결제수단"] || "카드(원)";
      return {
        id: newId("expense-import"),
        date: parseDate(row["날짜"]),
        category: row["카테고리"] || "기타",
        amount: parseMoney(row["금액"]),
        method,
        payment: payment || item?.name || "",
        source,
        memo: row["메모"] || "",
      };
    }).filter((row) => row.date && row.amount > 0);
    state.expenses.push(...imported);
  } else {
    const imported = rows.map((row) => ({
      id: newId("income-import"),
      date: parseDate(row["날짜"]),
      amount: parseMoney(row["금액"]),
      type: row["수입항목"] || row["항목"] || "기타(원)",
      memo: row["메모"] || "",
    })).filter((row) => row.date && row.amount > 0);
    state.incomes.push(...imported);
  }
  $("#sheetPasteArea").value = "";
  saveState();
  renderAll();
}

function setDefaultDates() {
  const month = currentMonth();
  $("#expenseDate").value = defaultDateForMonth(month);
  $("#incomeDate").value = defaultDateForMonth(month);
  const savingsWithdrawDate = $("#savingsWithdrawDate");
  if (savingsWithdrawDate) savingsWithdrawDate.value = defaultDateForMonth(month);
}

function downloadJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `원수살림-${currentMonth()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function restoreBackup() {
  const backup = localStorage.getItem(BACKUP_KEY);
  if (!backup) {
    alert("복구할 백업이 아직 없어요.");
    return;
  }
  if (!confirm("이전 저장 상태로 되돌릴까요? 지금 화면의 내용은 백업으로 밀려나요.")) return;
  localStorage.setItem(BACKUP_KEY, localStorage.getItem(STORAGE_KEY) || "");
  state = normalizeState(JSON.parse(backup));
  saveState();
  boot();
}

function deviceRecoveryCandidates() {
  const snapshots = [
    [BACKUP_KEY, "일반 백업"],
    [`${STORAGE_KEY}-before-signout`, "연결 해제 전 백업"],
    [`${STORAGE_KEY}-before-cloud-load`, "공유 불러오기 전 백업"],
  ];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(`${STORAGE_KEY}-sync:`)) snapshots.push([key, "공유 동기화 백업"]);
  }
  const seen = new Set();
  return snapshots.flatMap(([key, label]) => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      const value = saved?.base || saved;
      if (!value?.settings) return [];
      const recovered = normalizeState(value);
      const serialized = JSON.stringify(recovered);
      if (seen.has(serialized)) return [];
      seen.add(serialized);
      const stats = stateSyncStats(recovered);
      const total = stats.expenses + stats.incomes + stats.savings;
      if (!total) return [];
      return [{ state: recovered, label, stats, total }];
    } catch {
      return [];
    }
  }).sort((left, right) => {
    const dateOrder = String(right.stats.latest).localeCompare(String(left.stats.latest));
    return dateOrder || right.total - left.total;
  });
}

function recoverDeviceBackup() {
  const candidate = deviceRecoveryCandidates()[0];
  if (!candidate) {
    alert("이 기기에서 복구할 가계부 기록을 찾지 못했어요.");
    return;
  }
  const { latest, expenses, incomes, savings } = candidate.stats;
  if (!confirm(`${candidate.label}에서 최신 ${latest}, 지출 ${expenses}건, 수입 ${incomes}건, 저축 ${savings}건을 찾았어요. 이 기록으로 복구할까요?`)) return;
  localStorage.setItem(`${STORAGE_KEY}-before-device-recovery`, JSON.stringify(state));
  state = candidate.state;
  const monthPicker = $("#monthPicker");
  if (monthPicker && latest !== "기록 없음") monthPicker.value = latest.slice(0, 7);
  saveState();
  renderAll();
  renderCloudDiagnostics(cloudBaseState, state);
  renderCloudStatus(`기기 백업 복구됨 · 최신 ${latest}`);
}

function openExpenseList({ view = "all", category = "", method = "", payment = "", source = "", group = "" } = {}) {
  activateView("expenses");
  $("#expensesView")?.classList.add("mobile-history-mode");
  expenseFilters = { category, method, payment, source };
  expenseViewMode = view;
  expenseGroupFilter = group;
  expenseVisibleLimit = 10;
  $$(".switch-button").forEach((button) => button.classList.toggle("active", button.dataset.expenseView === view));
  renderExpenseFilters();
  renderExpenses();
}

function openPaymentLabel(label) {
  if (label === "원 계좌이체") {
    openExpenseList({ method: "계좌이체", payment: "원" });
    return;
  }
  if (label === "수연 계좌이체") {
    openExpenseList({ method: "계좌이체", payment: "수연" });
    return;
  }
  openExpenseList({ method: label, view: "method", group: label });
}

function handleDashboardAction(action, value) {
  if (action === "toggle-overview") {
    dashboardOverviewOpen = !dashboardOverviewOpen;
    renderDashboardDrilldown();
    return;
  }
  if (action === "calendar") {
    activateView("calendar");
    return;
  }
  if (action === "settlement") {
    activateView("settlement");
    return;
  }
  if (action === "budget") {
    activateView("budget");
    return;
  }
  if (action === "savings") {
    activateView("savings");
    return;
  }
  if (action === "savings-deposit") {
    focusQuickSavingsForm();
    return;
  }
  if (action === "income") {
    activateView("income");
    return;
  }
  if (action === "analysis") {
    activateView("analysis");
    return;
  }
  if (action === "expenses") {
    openExpenseList();
    return;
  }
  if (action === "category") {
    if (value) openExpenseList({ category: value, view: "category", group: value });
    else openExpenseList({ view: "category" });
    return;
  }
  if (action === "source") {
    const source = value === "용돈" ? "용돈 사용" : value;
    openExpenseList({ source });
    return;
  }
  if (action === "payment" || action === "recommended") {
    if (value) openExpenseList({ payment: value });
    else activateView("analysis");
    return;
  }
  if (action === "card-usage") {
    activeCardUsageName = activeCardUsageName === value ? "" : value;
    renderCardTargetMini();
    return;
  }
  if (action === "card-usage-list") {
    if (value) openExpenseList({ payment: value });
    return;
  }
  if (action === "method") openPaymentLabel(value);
}

function activateView(viewName, options = {}) {
  const view = $(`#${viewName}View`);
  if (!view) return;
  const currentView = activeViewName();
  const shouldTrack = options.track !== false && currentView !== viewName;
  if (shouldTrack && currentView) viewHistory.push(currentView);
  $$(".nav-tab").forEach((button) => button.classList.toggle("active", button.dataset.view === viewName));
  $$(".view").forEach((item) => item.classList.toggle("active", item === view));
  syncMobileBottomNav(viewName);
  setMenuOpen(false);
  renderChart();
}

function syncMobileBottomNav(viewName = activeViewName(), emphasis = "") {
  $$(".mobile-bottom-button").forEach((button) => {
    const active = emphasis
      ? button.dataset.mobileSheetOpen === emphasis
      : button.dataset.mobileView === viewName || (button.dataset.mobileSheetOpen === "menu" && !["dashboard", "expenses", "savings"].includes(viewName));
    button.classList.toggle("active", active);
  });
}

function setMobileSheet(name = "") {
  $$('[data-mobile-sheet]').forEach((sheet) => { sheet.hidden = sheet.dataset.mobileSheet !== name; });
  document.body.classList.toggle("mobile-sheet-open", Boolean(name));
  syncMobileBottomNav(activeViewName(), name);
}

function activeViewName() {
  return $(".nav-tab.active")?.dataset.view || "dashboard";
}

function navigateViewByOffset(offset) {
  const tabs = $$(".nav-tab");
  const index = tabs.findIndex((button) => button.dataset.view === activeViewName());
  const nextIndex = Math.min(Math.max(index + offset, 0), tabs.length - 1);
  if (nextIndex !== index && tabs[nextIndex]) activateView(tabs[nextIndex].dataset.view);
}

function goBackView() {
  const previous = viewHistory.pop();
  if (previous) activateView(previous, { track: false });
  else activateView("dashboard", { track: false });
}

function goDashboard() {
  viewHistory = [];
  activateView("dashboard", { track: false });
}

function renderMonthStepper() {
  const label = $("#monthStepperLabel");
  if (!label) return;
  const [year, monthNo] = currentMonth().split("-").map(Number);
  label.textContent = `${year}년 ${monthNo}월`;
  label.setAttribute("aria-label", `${year}년 ${monthNo}월 · 조회할 달 선택`);
  $$('[data-month-shift]').forEach((button) => {
    const targetMonth = monthKeyByOffset(currentMonth(), Number(button.dataset.monthShift || 0));
    button.title = monthLabel(targetMonth);
    button.setAttribute("aria-label", `${monthLabel(targetMonth)}로 이동`);
  });
}

function monthKeyByOffset(monthValue, offset) {
  const [year, month] = String(monthValue || currentMonthKey()).split("-").map(Number);
  const next = new Date(year, month - 1 + Number(offset || 0), 1);
  return `${next.getFullYear()}-${pad2(next.getMonth() + 1)}`;
}

function selectLedgerMonth(monthValue) {
  if (!/^\d{4}-\d{2}$/.test(String(monthValue || ""))) return;
  $("#monthPicker").value = monthValue;
  setDefaultDates();
  renderAll();
  closePickerDialog("monthJumpDialog");
}

function renderMonthQuickChoices() {
  const choices = $("#monthQuickChoices");
  if (!choices) return;
  choices.replaceChildren();
  [-2, -1, 0, 1, 2].forEach((offset) => {
    const month = monthKeyByOffset(currentMonth(), offset);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.jumpMonth = month;
    button.className = offset === 0 ? "active" : "";
    const caption = document.createElement("span");
    caption.textContent = offset === -1 ? "이전 달" : offset === 0 ? "보고 있는 달" : offset === 1 ? "다음 달" : offset < 0 ? "더 이전" : "더 다음";
    const value = document.createElement("strong");
    value.textContent = monthLabel(month);
    button.append(caption, value);
    choices.append(button);
  });
}

function openMonthJumpDialog() {
  const dialog = $("#monthJumpDialog");
  const picker = $("#monthJumpPicker");
  if (!dialog) return;
  renderMonthQuickChoices();
  if (picker) picker.value = currentMonth();
  if (dialog.showModal) dialog.showModal();
}

function goToCurrentMonth() {
  selectLedgerMonth(currentMonthKey());
}

function shiftCurrentMonth(offset) {
  selectLedgerMonth(monthKeyByOffset(currentMonth(), offset));
}

function setMenuOpen(open) {
  const shell = $(".sidebar");
  const button = $("#menuToggle");
  if (!shell || !button) return;
  shell.classList.toggle("menu-open", open);
  button.setAttribute("aria-expanded", String(open));
}

function shouldIgnoreSwipe(event) {
  return Boolean(closestTarget(event, "button,input,select,textarea,label,dialog,.table-scroll,.nav-tabs,.mobile-top-controls"));
}

function handleSwipeStart(event) {
  const touch = event.touches?.[0];
  if (!touch) return;
  swipeStartX = touch.clientX;
  swipeStartY = touch.clientY;
  swipeStartedOnInteractive = shouldIgnoreSwipe(event);
}

function handleSwipeEnd(event) {
  if (swipeStartedOnInteractive) return;
  const touch = event.changedTouches?.[0];
  if (!touch) return;
  const deltaX = touch.clientX - swipeStartX;
  const deltaY = touch.clientY - swipeStartY;
  if (Math.abs(deltaX) < 70 || Math.abs(deltaX) < Math.abs(deltaY) * 1.4) return;
  navigateViewByOffset(deltaX < 0 ? 1 : -1);
}

function activateExpenseView(viewName) {
  expenseViewMode = viewName;
  expenseGroupFilter = null;
  expenseVisibleLimit = 10;
  $$(".switch-button").forEach((button) => button.classList.toggle("active", button.dataset.expenseView === viewName));
  renderExpenses();
}

function activateSettingsTab(tabName) {
  $$(".settings-tab").forEach((button) => button.classList.toggle("active", button.dataset.settingsTab === tabName));
  $$(".settings-panel").forEach((panel) => panel.classList.toggle("active", panel.dataset.settingsPanel === tabName));
}

function boot() {
  const today = new Date();
  const installmentSelect = $("#expenseInstallmentMonths");
  if (installmentSelect.options.length === 1) {
    for (let months = 2; months <= 36; months += 1) {
      installmentSelect.add(new Option(`${months}개월`, String(months)));
    }
  }
  const defaultMonth = currentMonthKey();
  $("#todayLabel").textContent = today.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
  $("#monthPicker").value = defaultMonth;
  setDefaultDates();
  resetEventForm();
  renderAll();
  initializeCloudRefresh();
}

document.addEventListener("click", (event) => {
  const mobileViewButton = closestTarget(event, "[data-mobile-view]");
  if (mobileViewButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setMobileSheet();
    const viewName = mobileViewButton.dataset.mobileView;
    activateView(viewName);
    $("#expensesView")?.classList.toggle("mobile-history-mode", viewName === "expenses");
    if (viewName === "expenses") window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const mobileSheetButton = closestTarget(event, "[data-mobile-sheet-open]");
  if (mobileSheetButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setMobileSheet(mobileSheetButton.dataset.mobileSheetOpen);
    return;
  }

  if (closestTarget(event, "[data-mobile-sheet-close]")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setMobileSheet();
    return;
  }

  const mobileSheetBackdrop = closestTarget(event, "[data-mobile-sheet]");
  if (mobileSheetBackdrop && event.target === mobileSheetBackdrop) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setMobileSheet();
    return;
  }

  const mobileRecordChoice = closestTarget(event, "[data-mobile-record-kind]");
  if (mobileRecordChoice) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const kind = mobileRecordChoice.dataset.mobileRecordKind;
    setMobileSheet();
    if (kind === "expense") {
      activateView("expenses");
      $("#expensesView")?.classList.remove("mobile-history-mode");
      requestAnimationFrame(() => {
        $("#expenseForm")?.scrollIntoView({ behavior: "smooth", block: "start" });
        $("#expenseAmount")?.focus({ preventScroll: true });
      });
    } else if (kind === "income") {
      activateView("income");
      requestAnimationFrame(() => {
        $("#incomeForm")?.scrollIntoView({ behavior: "smooth", block: "start" });
        $("#incomeAmount")?.focus({ preventScroll: true });
      });
    } else if (kind === "saving") {
      focusQuickSavingsForm();
    } else if (kind === "withdraw") {
      activateView("savings");
      openSavingsWithdrawDialog();
    }
    return;
  }

  const mobileDestination = closestTarget(event, "[data-mobile-destination]");
  if (mobileDestination) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setMobileSheet();
    activateView(mobileDestination.dataset.mobileDestination);
    if (mobileDestination.dataset.mobileSettingsTab) activateSettingsTab(mobileDestination.dataset.mobileSettingsTab);
    return;
  }

  const homeTab = closestTarget(event, "[data-home-tab]");
  if (homeTab) {
    event.preventDefault();
    event.stopImmediatePropagation();
    activateHomeTab(homeTab.dataset.homeTab);
    return;
  }

  const savingsViewButton = closestTarget(event, "[data-savings-view]");
  if (savingsViewButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    activateSavingsView(savingsViewButton.dataset.savingsView);
    return;
  }

  const savingsAccountAction = closestTarget(event, "[data-savings-account-action]");
  if (savingsAccountAction) {
    event.preventDefault();
    event.stopImmediatePropagation();
    activeSavingsType = savingsAccountAction.dataset.savingsAccountType;
    activeSavingsDetail = savingsAccountAction.dataset.savingsAccountDetail;
    renderSavings();
    if (savingsAccountAction.dataset.savingsAccountAction === "withdraw") openSavingsWithdrawDialog();
    else openSavingsDepositDialog();
    return;
  }

  const categoryChoice = closestTarget(event, "[data-category-choice]");
  if (categoryChoice) {
    event.preventDefault();
    event.stopImmediatePropagation();
    selectExpenseCategory(categoryChoice.dataset.categoryChoice);
    return;
  }

  const paymentMethodChoice = closestTarget(event, "[data-payment-method-choice]");
  if (paymentMethodChoice) {
    event.preventDefault();
    event.stopImmediatePropagation();
    selectExpenseMethod(paymentMethodChoice.dataset.paymentMethodChoice);
    return;
  }

  const paymentCardChoice = closestTarget(event, "[data-payment-card-choice]");
  if (paymentCardChoice) {
    event.preventDefault();
    event.stopImmediatePropagation();
    selectExpenseCard(paymentCardChoice.dataset.paymentCardChoice);
    return;
  }

  const expenseFilterChoice = closestTarget(event, "[data-expense-filter-choice]");
  if (expenseFilterChoice) {
    event.preventDefault();
    event.stopImmediatePropagation();
    selectExpenseFilter(expenseFilterChoice.dataset.expenseFilterChoice);
    return;
  }

  const incomeTypeChoice = closestTarget(event, "[data-income-type-choice]");
  if (incomeTypeChoice) {
    event.preventDefault();
    event.stopImmediatePropagation();
    selectIncomeType(incomeTypeChoice.dataset.incomeTypeChoice);
    return;
  }

  const expenseSourceChoice = closestTarget(event, "[data-expense-source-choice]");
  if (expenseSourceChoice) {
    event.preventDefault();
    event.stopImmediatePropagation();
    selectExpenseSource(expenseSourceChoice.dataset.expenseSourceChoice);
    return;
  }

  const expenseFilterPicker = closestTarget(event, "[data-filter-picker]");
  if (expenseFilterPicker) {
    event.preventDefault();
    event.stopImmediatePropagation();
    openExpenseFilterPicker(expenseFilterPicker.dataset.filterPicker);
    return;
  }

  const budgetDetailOpen = closestTarget(event, "[data-budget-detail-open]");
  if (budgetDetailOpen) {
    event.preventDefault();
    event.stopImmediatePropagation();
    openBudgetDetailDialog(budgetDetailOpen.dataset.budgetDetailOpen);
    return;
  }

  const removeBudgetCategoryName = closestTarget(event, "[data-remove-budget-category]")?.dataset.removeBudgetCategory;
  if (removeBudgetCategoryName) {
    event.preventDefault();
    event.stopImmediatePropagation();
    removeBudgetCategory(removeBudgetCategoryName);
    return;
  }

  const removeRecurringRuleId = closestTarget(event, "[data-remove-recurring-rule]")?.dataset.removeRecurringRule;
  if (removeRecurringRuleId) {
    event.preventDefault();
    event.stopImmediatePropagation();
    removeRecurringRule(removeRecurringRuleId);
    return;
  }

  const deleteBudgetDetailId = closestTarget(event, "[data-delete-budget-detail]")?.dataset.deleteBudgetDetail;
  if (deleteBudgetDetailId && activeBudgetDetailCategory) {
    event.preventDefault();
    event.stopImmediatePropagation();
    state.settings.monthlyBudgetDetails[activeBudgetDetailCategory] = budgetDetailItems(activeBudgetDetailCategory)
      .filter((item) => item.id !== deleteBudgetDetailId);
    syncBudgetDetailTotal(activeBudgetDetailCategory);
    saveState();
    renderBudgetDetailDialog();
    renderBudget();
    renderSettings();
    return;
  }

  const deleteSavingId = closestTarget(event, "[data-delete-saving]")?.dataset.deleteSaving;
  if (deleteSavingId) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const savingRow = (state.savings || []).find((row) => row.id === deleteSavingId);
    skipRecurringRow(savingRow);
    state.savings = (state.savings || []).filter((row) => row.id !== deleteSavingId);
    if (savingRow?.transferId) {
      state.incomes = state.incomes.filter((row) => row.savingsTransferId !== savingRow.transferId);
    }
    saveState();
    renderAll();
    return;
  }

  const savingsTypeButton = closestTarget(event, "[data-savings-type]");
  if (savingsTypeButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    activateSavingsType(savingsTypeButton.dataset.savingsType);
    return;
  }

  const savingsDetailButton = closestTarget(event, "[data-savings-detail]");
  if (savingsDetailButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    activateSavingsDetail(savingsDetailButton.dataset.savingsDetail);
    return;
  }

  const deleteSavingsDetailButton = closestTarget(event, "[data-delete-savings-detail]");
  if (deleteSavingsDetailButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    deleteSavingsDetail(deleteSavingsDetailButton.dataset.deleteSavingsDetail);
    return;
  }

  const dashboardMemoButton = closestTarget(event, "[data-edit-dashboard-memo]");
  if (dashboardMemoButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    editDashboardMemo();
    return;
  }

  const navTab = closestTarget(event, "[data-view]");
  if (navTab) {
    event.stopImmediatePropagation();
    activateView(navTab.dataset.view);
    return;
  }

  const monthShift = closestTarget(event, "[data-month-shift]");
  if (monthShift) {
    event.preventDefault();
    event.stopImmediatePropagation();
    shiftCurrentMonth(monthShift.dataset.monthShift);
    return;
  }

  const monthJump = closestTarget(event, "[data-jump-month]");
  if (monthJump) {
    event.preventDefault();
    event.stopImmediatePropagation();
    selectLedgerMonth(monthJump.dataset.jumpMonth);
    return;
  }

  const switchButton = closestTarget(event, "[data-expense-view]");
  if (switchButton) {
    event.stopImmediatePropagation();
    activateExpenseView(switchButton.dataset.expenseView);
    return;
  }

  const settingsTab = closestTarget(event, "[data-settings-tab]");
  if (settingsTab) {
    event.stopImmediatePropagation();
    activateSettingsTab(settingsTab.dataset.settingsTab);
    return;
  }

  const dateButton = closestTarget(event, "[data-date-action]");
  if (dateButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setQuickDate(dateButton.dataset.dateTarget, dateButton.dataset.dateAction);
    return;
  }

  const dashboardDetailButton = closestTarget(event, "[data-dashboard-detail]");
  if (dashboardDetailButton) {
    event.preventDefault();
    event.stopImmediatePropagation();
    openDashboardDetailDialog(dashboardDetailButton.dataset.dashboardDetail);
    return;
  }

  const dashboardButton = closestTarget(event, "[data-dashboard-action]");
  if (dashboardButton) {
    if (dashboardButton.classList.contains("dashboard-hero") && closestTarget(event, "button,label,input")) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    handleDashboardAction(dashboardButton.dataset.dashboardAction, dashboardButton.dataset.dashboardValue || "");
    return;
  }

  const button = closestTarget(event, "button");
  if (!button) return;
  const actions = {
    clearExpenseFilters: () => {
      expenseFilters = { category: "", method: "", payment: "", source: "" };
      expenseGroupFilter = null;
      expenseVisibleLimit = 10;
      renderExpenseFilters();
      renderExpenses();
    },
    menuToggle: () => setMenuOpen(!$(".sidebar")?.classList.contains("menu-open")),
    mobileHomeButton: goDashboard,
    expenseCancelToggle: toggleExpenseCancel,
    addExpense: () => $("#expenseForm")?.requestSubmit(),
    addIncome: () => $("#incomeForm")?.requestSubmit(),
    openSavingsDeposit: focusQuickSavingsForm,
    openSavingsWithdraw: openSavingsWithdrawDialog,
    closeSavingsDepositDialog: closeSavingsDepositDialog,
    closeSavingsWithdrawDialog: closeSavingsWithdrawDialog,
    addSavingsDetail,
    addQuickSavings,
    addEvent: () => $("#eventForm")?.requestSubmit(),
    cancelExpenseEdit: () => {
      resetExpenseForm();
      renderSelectors();
    },
    cancelIncomeEdit: () => {
      resetIncomeForm();
      renderSelectors();
    },
    cancelEventEdit: resetEventForm,
    clearExpenses: clearMonthlyExpenses,
    clearIncomes: () => {
      if (!confirm("현재 조회월의 수입 내역을 모두 삭제할까요?")) return;
      const month = currentMonth();
      const transferIds = new Set(state.incomes.filter((row) => inMonth(row, month)).map((row) => row.savingsTransferId).filter(Boolean));
      state.savings = state.savings.filter((row) => !transferIds.has(row.transferId));
      state.incomes = state.incomes.filter((row) => !inMonth(row, month));
      resetIncomeForm();
      saveState();
      renderAll();
    },
    exportJson: downloadJson,
    settingsExportJson: downloadJson,
    resetSample: () => {
      if (!confirm("빈 가계부로 초기화할까요? 현재 저장 내용은 백업으로 남겨둘게요.")) return;
      state = clone(sampleState);
      saveState();
      boot();
    },
    restoreBackup,
    openBudgetSettings: () => {
      activateView("settings");
      activateSettingsTab("budget");
    },
    addRecurringRule,
    addSavings,
    withdrawSavings,
    addBudgetDetail,
    addBudgetCategory,
    connectSharedBudget,
    signOutCloud,
    syncCloudNow: async () => {
      if (!sharedSession) {
        renderCloudStatus("공유 로그인 필요");
        return;
      }
      await refreshCloudState(true);
    },
    addCategory: () => {
      addUnique(state.settings.categories, $("#newCategory").value);
      $("#newCategory").value = "";
      saveState();
      renderAll();
    },
    addIncomeType: () => {
      addUnique(state.settings.incomeTypes, $("#newIncomeType").value);
      $("#newIncomeType").value = "";
      saveState();
      renderAll();
    },
    addPaymentItem: () => {
      const method = $("#newPaymentMethod").value;
      const group = $("#newPaymentGroup").value.trim();
      const name = $("#newPaymentName").value.trim();
      if (!group || !name || state.settings.paymentItems.some((item) => item.name === name)) return;
      state.settings.paymentItems.push({ method, group, name });
      if (method.startsWith("카드") && state.settings.cardTargets[name] === undefined) state.settings.cardTargets[name] = { primary: 0, secondary: 0 };
      $("#newPaymentGroup").value = "";
      $("#newPaymentName").value = "";
      saveState();
      renderAll();
    },
    importSheetData,
  };
  const action = actions[button.id];
  if (!action) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  Promise.resolve(action()).catch((error) => showError(`버튼 실행 오류: ${error.message}`));
}, true);

$$(".nav-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    activateView(tab.dataset.view);
  });
});

$$(".switch-button").forEach((button) => {
  button.addEventListener("click", () => {
    activateExpenseView(button.dataset.expenseView);
  });
});

$$(".settings-tab").forEach((button) => {
  button.addEventListener("click", () => {
    activateSettingsTab(button.dataset.settingsTab);
  });
});

on(".main", "touchstart", handleSwipeStart);
on(".main", "touchend", handleSwipeEnd);

on("#monthPicker", "change", () => {
  setDefaultDates();
  renderAll();
});
on("#monthStepperLabel", "click", openMonthJumpDialog);
on("#closeMonthJumpDialog", "click", () => closePickerDialog("monthJumpDialog"));
on("#monthJumpDialog", "click", (event) => {
  if (event.target === $("#monthJumpDialog")) closePickerDialog("monthJumpDialog");
});
on("#monthJumpPicker", "change", (event) => selectLedgerMonth(event.target.value));
on("#jumpCurrentMonth", "click", goToCurrentMonth);
on("#savingsType", "change", (event) => {
  activeSavingsType = SAVINGS_TYPES.includes(event.target.value) ? event.target.value : SAVINGS_TYPES[0];
  activeSavingsDetail = savingsDetailsForType(activeSavingsType)[0] || "전체";
  renderSavings();
});
on("#savingsWithdrawType", "change", (event) => {
  activeSavingsType = SAVINGS_TYPES.includes(event.target.value) ? event.target.value : SAVINGS_TYPES[0];
  activeSavingsDetail = savingsDetailsForType(activeSavingsType)[0] || "전체";
  renderSavings();
});
on("#savingsDetail", "change", (event) => {
  activeSavingsDetail = event.target.value || "전체";
  renderSavings();
});
on("#savingsWithdrawDetail", "change", (event) => {
  activeSavingsDetail = event.target.value || "전체";
  renderSavings();
});
on("#expenseDate", "change", (event) => {
  moveToDateMonth(event.target.value);
  renderAll();
});
on("#expenseCategoryPickerButton", "click", openCategoryPicker);
on("#closeCategoryDialog", "click", closeCategoryPicker);
on("#categoryDialog", "click", (event) => {
  if (event.target === $("#categoryDialog")) closeCategoryPicker();
});
on("#expenseMethodPickerButton", "click", () => openPickerDialog("paymentMethodDialog"));
on("#expenseCardPickerButton", "click", () => openPickerDialog("paymentCardDialog"));
on("#closePaymentMethodDialog", "click", () => closePickerDialog("paymentMethodDialog"));
on("#closePaymentCardDialog", "click", () => closePickerDialog("paymentCardDialog"));
on("#paymentMethodDialog", "click", (event) => {
  if (event.target === $("#paymentMethodDialog")) closePickerDialog("paymentMethodDialog");
});
on("#paymentCardDialog", "click", (event) => {
  if (event.target === $("#paymentCardDialog")) closePickerDialog("paymentCardDialog");
});
on("#closeExpenseFilterDialog", "click", () => closePickerDialog("expenseFilterDialog"));
on("#expenseFilterDialog", "click", (event) => {
  if (event.target === $("#expenseFilterDialog")) closePickerDialog("expenseFilterDialog");
});
on("#incomeTypePickerButton", "click", () => openPickerDialog("incomeTypeDialog"));
on("#closeIncomeTypeDialog", "click", () => closePickerDialog("incomeTypeDialog"));
on("#incomeTypeDialog", "click", (event) => {
  if (event.target === $("#incomeTypeDialog")) closePickerDialog("incomeTypeDialog");
});
on("#closeBudgetDetailDialog", "click", closeBudgetDetailDialog);
on("#closeBudgetDetailDone", "click", closeBudgetDetailDialog);
on("#budgetDetailDialog", "click", (event) => {
  if (event.target === $("#budgetDetailDialog")) closeBudgetDetailDialog();
});
on("#budgetDetailDialog", "close", () => {
  activeBudgetDetailCategory = "";
});
on("#closeDashboardDetailDialog", "click", closeDashboardDetailDialog);
on("#dashboardDetailDialog", "click", (event) => {
  if (event.target === $("#dashboardDetailDialog")) closeDashboardDetailDialog();
});
on("#savingsDepositDialog", "click", (event) => {
  if (event.target === $("#savingsDepositDialog")) closeSavingsDepositDialog();
});
on("#savingsWithdrawDialog", "click", (event) => {
  if (event.target === $("#savingsWithdrawDialog")) closeSavingsWithdrawDialog();
});
on("#incomeDate", "change", (event) => {
  moveToDateMonth(event.target.value);
  renderAll();
});
on("#expenseFilterCategory", "change", (event) => {
  expenseFilters.category = event.target.value;
  expenseGroupFilter = null;
  expenseVisibleLimit = 10;
  renderExpenses();
});
on("#expenseSearch", "input", (event) => {
  expenseSearch = event.target.value;
  expenseGroupFilter = null;
  expenseVisibleLimit = 10;
  renderExpenses();
});
on("#expenseFilterMethod", "change", (event) => {
  expenseFilters.method = event.target.value;
  expenseGroupFilter = null;
  expenseVisibleLimit = 10;
  renderExpenseFilters();
  renderExpenses();
});
on("#expenseFilterPayment", "change", (event) => {
  expenseFilters.payment = event.target.value;
  expenseGroupFilter = null;
  expenseVisibleLimit = 10;
  renderExpenses();
});
on("#clearExpenseFilters", "click", () => {
  expenseFilters = { category: "", method: "", payment: "", source: "" };
  expenseGroupFilter = null;
  expenseVisibleLimit = 10;
  renderExpenseFilters();
  renderExpenses();
});
on("#addExpense", "click", () => $("#expenseForm").requestSubmit());
on("#addIncome", "click", () => $("#incomeForm").requestSubmit());
on("#addSavings", "click", addSavings);
on("#savingsInitialAmount", "change", updateSavingsInitialAmount);
on("#cancelExpenseEdit", "click", () => {
  resetExpenseForm();
  renderSelectors();
});
on("#cancelIncomeEdit", "click", () => {
  resetIncomeForm();
  renderSelectors();
});
on("#clearExpenses", "click", clearMonthlyExpenses);
on("#clearIncomes", "click", () => {
  if (!confirm("현재 조회월의 수입 내역을 모두 삭제할까요?")) return;
  const month = currentMonth();
  const transferIds = new Set(state.incomes.filter((row) => inMonth(row, month)).map((row) => row.savingsTransferId).filter(Boolean));
  state.savings = state.savings.filter((row) => !transferIds.has(row.transferId));
  state.incomes = state.incomes.filter((row) => !inMonth(row, month));
  resetIncomeForm();
  saveState();
  renderAll();
});
on("#expenseForm", "submit", (event) => {
  event.preventDefault();
  addExpense();
});
on("#incomeForm", "submit", (event) => {
  event.preventDefault();
  addIncome();
});
on("#eventForm", "submit", (event) => {
  event.preventDefault();
  addEvent();
});
on("#eventCalendarType", "change", updateEventFields);
on("#eventRepeat", "change", updateEventFields);
on("#addEvent", "click", () => $("#eventForm").requestSubmit());
on("#cancelEventEdit", "click", resetEventForm);
on("#exportJson", "click", downloadJson);
on("#importJson", "change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const imported = normalizeState(JSON.parse(await file.text()));
  state = imported;
  const firstDate = state.expenses[0]?.date || state.incomes[0]?.date;
  if (firstDate) $("#monthPicker").value = firstDate.slice(0, 7);
  setDefaultDates();
  saveState();
  renderAll();
  alert("가져오기 완료. 해당 월로 이동했어요.");
  event.target.value = "";
});
on("#resetSample", "click", () => {
  if (!confirm("빈 가계부로 초기화할까요? 현재 저장 내용은 백업으로 남겨둘게요.")) return;
  state = clone(sampleState);
  saveState();
  boot();
});
on("#restoreBackup", "click", restoreBackup);
on("#connectSharedBudget", "click", connectSharedBudget);
on("#copyCloudConnectionCode", "click", copyCloudConnectionCode);
on("#connectWithCloudCode", "click", connectWithCloudCode);
on("#signOutCloud", "click", signOutCloud);
on("#recoverDeviceBackup", "click", recoverDeviceBackup);
on("#syncCloudNow", "click", async () => {
  if (!sharedSession) {
    renderCloudStatus("공유 로그인 필요");
    return;
  }
  await refreshCloudState(true);
});
window.addEventListener("focus", () => {
  refreshCloudState();
});
window.addEventListener("online", () => {
  refreshCloudState();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshCloudState();
});
on("#addCategory", "click", () => {
  addUnique(state.settings.categories, $("#newCategory").value);
  $("#newCategory").value = "";
  saveState();
  renderAll();
});
on("#addIncomeType", "click", () => {
  addUnique(state.settings.incomeTypes, $("#newIncomeType").value);
  $("#newIncomeType").value = "";
  saveState();
  renderAll();
});
on("#addPaymentItem", "click", () => {
  const method = $("#newPaymentMethod").value;
  const group = $("#newPaymentGroup").value.trim();
  const name = $("#newPaymentName").value.trim();
  if (!group || !name || state.settings.paymentItems.some((item) => item.name === name)) return;
  state.settings.paymentItems.push({ method, group, name });
  if (method.startsWith("카드") && state.settings.cardTargets[name] === undefined) state.settings.cardTargets[name] = { primary: 0, secondary: 0 };
  $("#newPaymentGroup").value = "";
  $("#newPaymentName").value = "";
  saveState();
  renderAll();
});
on("#importSheetData", "click", importSheetData);
document.addEventListener("click", (event) => {
  const groupFilter = closestTarget(event, "[data-group-filter]")?.dataset.groupFilter;
  const clearGroupFilter = closestTarget(event, "[data-clear-group-filter]");
  if (groupFilter) {
    expenseGroupFilter = groupFilter;
    expenseVisibleLimit = 10;
    renderExpenses();
    return;
  }
  if (clearGroupFilter) {
    expenseGroupFilter = null;
    expenseVisibleLimit = 10;
    renderExpenses();
    return;
  }
  if (closestTarget(event, "[data-load-more-expenses]")) {
    expenseVisibleLimit += 10;
    renderExpenses();
    return;
  }
  const editExpenseId = closestTarget(event, "[data-edit-expense]")?.dataset.editExpense;
  const editIncomeId = closestTarget(event, "[data-edit-income]")?.dataset.editIncome;
  const editEventId = closestTarget(event, "[data-edit-event]")?.dataset.editEvent;
  const expenseId = closestTarget(event, "[data-delete-expense]")?.dataset.deleteExpense;
  const incomeId = closestTarget(event, "[data-delete-income]")?.dataset.deleteIncome;
  const eventId = closestTarget(event, "[data-delete-event]")?.dataset.deleteEvent;
  const category = closestTarget(event, "[data-remove-category]")?.dataset.removeCategory;
  const incomeType = closestTarget(event, "[data-remove-income-type]")?.dataset.removeIncomeType;
  const paymentName = closestTarget(event, "[data-remove-payment]")?.dataset.removePayment;
  if (editExpenseId) {
    startExpenseEdit(editExpenseId);
    return;
  }
  if (editIncomeId) {
    startIncomeEdit(editIncomeId);
    return;
  }
  if (editEventId) {
    startEventEdit(editEventId);
    return;
  }
  if (expenseId) {
    const expenseRow = state.expenses.find((row) => row.id === expenseId);
    const plan = expenseRow?.installment;
    if (plan && !confirm(`이 할부의 전체 ${plan.months}회 기록을 삭제할까요?`)) return;
    skipRecurringRow(expenseRow);
    state.expenses = state.expenses.filter((row) => row.id !== expenseId && (!plan || row.installment?.id !== plan.id));
  }
  if (incomeId) {
    const incomeRow = state.incomes.find((row) => row.id === incomeId);
    state.incomes = state.incomes.filter((row) => row.id !== incomeId);
    if (incomeRow?.savingsTransferId) {
      state.savings = (state.savings || []).filter((row) => row.transferId !== incomeRow.savingsTransferId);
    }
  }
  if (eventId) state.events = state.events.filter((row) => row.id !== eventId);
  if (category) {
    state.settings.categories = state.settings.categories.filter((item) => item !== category);
    delete state.settings.monthlyBudgets[category];
    delete state.settings.monthlyBudgetDetails[category];
  }
  if (incomeType) state.settings.incomeTypes = state.settings.incomeTypes.filter((item) => item !== incomeType);
  if (paymentName) {
    state.settings.paymentItems = state.settings.paymentItems.filter((item) => item.name !== paymentName);
    delete state.settings.cardTargets[paymentName];
  }
  if (expenseId || incomeId || eventId || category || incomeType || paymentName) {
    if (expenseId === editingExpenseId) resetExpenseForm();
    if (incomeId === editingIncomeId) resetIncomeForm();
    if (eventId === editingEventId) resetEventForm();
    saveState();
    renderAll();
  }
});
document.addEventListener("change", (event) => {
  if (closestTarget(event, "#newRecurringKind, #newRecurringSavingType, #newRecurringExpenseMethod")) {
    renderRecurringSettings();
    return;
  }
  const budgetDetailNameId = closestTarget(event, "[data-budget-detail-name]")?.dataset.budgetDetailName;
  const budgetDetailAmountId = closestTarget(event, "[data-budget-detail-amount]")?.dataset.budgetDetailAmount;
  if ((budgetDetailNameId || budgetDetailAmountId) && activeBudgetDetailCategory) {
    const detailId = budgetDetailNameId || budgetDetailAmountId;
    const detail = budgetDetailItems(activeBudgetDetailCategory).find((item) => item.id === detailId);
    if (!detail) return;
    if (budgetDetailNameId) detail.name = event.target.value.trim();
    if (budgetDetailAmountId) detail.amount = Math.max(Number(event.target.value || 0), 0);
    syncBudgetDetailTotal(activeBudgetDetailCategory);
    saveState();
    renderBudgetDetailDialog();
    renderBudget();
    renderSettings();
    return;
  }
  const budgetName = closestTarget(event, "[data-monthly-budget]")?.dataset.monthlyBudget;
  if (budgetName) {
    state.settings.monthlyBudgets[budgetName] = Math.max(Number(event.target.value || 0), 0);
    saveState();
    renderBudget();
    return;
  }
  const cardName = closestTarget(event, "[data-card-target]")?.dataset.cardTarget;
  if (cardName) {
    const level = closestTarget(event, "[data-card-target]")?.dataset.targetLevel || "primary";
    const target = normalizeCardTarget(state.settings.cardTargets[cardName]);
    target[level] = Number(event.target.value || 0);
    state.settings.cardTargets[cardName] = target;
    saveState();
    renderSummary();
    renderCardTargetMini();
    renderMethodList();
    return;
  }
  const allowanceName = closestTarget(event, "[data-allowance-limit]")?.dataset.allowanceLimit;
  if (!allowanceName) return;
  state.settings.allowanceLimits[allowanceName] = Math.max(Number(event.target.value || 0), 0);
  saveState();
  renderSummary();
  renderMethodList();
});
on("#expenseMethod", "change", () => {
  updatePaymentOptions();
});
on("#expenseInstallmentMonths", "change", renderExpenseInstallmentField);
on("#expenseAmount", "input", renderExpenseInstallmentField);
on("#expenseCard", "change", () => {
  const item = getPaymentItem($("#expenseCard").value);
  if (item) $("#expenseMethod").value = item.method;
  updateExpenseGroup();
  renderPaymentPickers();
});

try {
  on("#loanForm", "submit", saveLoan);
  on("#loanPaymentForm", "submit", saveLoanPayment);
  on("#loanList", "click", handleLoanAction);
  on("#loanForm", "reset", (event) => {
    delete event.currentTarget.dataset.loanId;
    $("#loanEntry").open = false;
  });
  on("#loanPaymentForm", "reset", (event) => {
    delete event.currentTarget.dataset.loanId;
    delete event.currentTarget.dataset.paymentId;
    $("#loanPaymentEntry").open = false;
    $("#loanPaymentEntry").classList.add("hidden");
  });
  on("#expensesView", "click", (event) => {
    if (!closestTarget(event, "[data-open-loans]")) return;
    activateView("savings");
    $("#assetLoanTab").click();
  });
  boot();
  registerServiceWorker();
} catch (error) {
  showError(`앱 실행 오류: ${error.message}`);
}
