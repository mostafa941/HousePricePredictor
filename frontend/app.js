/* ═══════════════════════════════════════════════════════════════
   HomeVal — app.js
   Orchestrates: tabs, theme, language, API calls, charts, chat
═══════════════════════════════════════════════════════════════ */

const API_BASE = '/api';
const GROQ_MODEL = 'llama-3.1-8b-instant';

const CHAT_SYSTEM = `You are HomeVal AI — an expert real estate assistant specializing in the Egyptian 
property market. You help users understand property prices, neighborhoods, investment advice, 
buying/selling tips, and market trends in Egypt. Be concise, helpful, and always respond in 
the same language the user writes in (Arabic or English). When giving price estimates, 
mention that accurate estimates can be obtained from the HomeVal estimator tool.`;

// ─── i18n strings ─────────────────────────────────────────────────────────────
const STRINGS = {
  en: {
    app_name:        'HomeVal',
    app_subtitle:    'AI-Powered Property Valuation',
    tab_estimator:   'Estimator',
    tab_analytics:   'Analytics',
    tab_chat:        'AI Chat',
    tab_market:      'Market Listings',
    market_title:    'Real Real Estate Listings',
    market_subtitle: 'Directly from our cleaned dataset of 30,000+ Egyptian properties.',
    market_search_hint: 'Search locations, finishing, or condition...',
    market_total:    'Showing {n} real listings',
    market_col_loc:  'Location',
    market_col_price:'Price',
    market_col_area: 'Area',
    market_col_beds: 'Beds',
    market_col_baths:'Baths',
    market_col_cond: 'Condition',
    market_col_finish:'Finishing',
    market_col_view: 'View',
    model_metrics:   'Model Performance',
    r2_label:        'R² Score',
    mae_label:       'Avg. Error',
    cv_label:        'CV Score',
    samples_label:   'Dataset',
    est_price:       'ESTIMATED PRICE',
    enter_hint:      'Fill in the form and click Estimate',
    range_prefix:    'Range',
    confidence:      'Confidence Band  ±12%',
    btn_estimate:    '✦ Estimate Price',
    btn_reset:       'Reset',
    btn_retrain:     '⟳ Retrain',
    section_property:'Property Details',
    section_nums:    'Measurements & Counts',
    section_quality: 'Quality & Condition',
    section_amenity: 'Amenities',
    f_area:          'Area (m²)',
    f_bedrooms:      'Bedrooms',
    f_bathrooms:     'Bathrooms',
    f_floor:         'Floor Number',
    f_parking:       'Parking Spaces',
    f_age:           'Building Age (yrs)',
    f_condition:     'Condition',
    f_finishing:     'Finishing',
    f_furnished:     'Furnished',
    f_view:          'View Type',
    f_pool:          'Swimming Pool',
    f_gym:           'Gym',
    f_security:      'Security',
    f_elevator:      'Elevator',
    f_balcony:       'Balcony',
    f_compound:      'In Compound',
    f_location:      'Location',
    search_hint:     'Type to filter locations…',
    loading:         'Loading model…',
    ready:           'Ready',
    err_area:        'Area must be a positive number.',
    err_location:    'Please select a location.',
    footer:          'Trained on 10,000+ Egyptian property listings',
    data_source:     'Sources: OLX Egypt · RealEstate.eg · Property Finder',
    lang_toggle:     'عربي',
  },
  ar: {
    app_name:        'هوم فال',
    app_subtitle:    'تقييم العقارات بالذكاء الاصطناعي',
    tab_estimator:   'التقدير',
    tab_analytics:   'التحليلات',
    tab_chat:        'محادثة AI',
    tab_market:      'بيانات السوق',
    market_title:    'إعلانات عقارية حقيقية',
    market_subtitle: 'مباشرة من قاعدة بياناتنا المنقحة التي تضم أكثر من ٣٠,٠٠٠ عقار مصري.',
    market_search_hint: 'ابحث عن المناطق، التشطيب، أو الحالة...',
    market_total:    'عرض {n} إعلان حقيقي',
    market_col_loc:  'المنطقة',
    market_col_price:'السعر',
    market_col_area: 'المساحة',
    market_col_beds: 'الغرف',
    market_col_baths:'الحمامات',
    market_col_cond: 'الحالة',
    market_col_finish:'التشطيب',
    market_col_view: 'الإطلالة',
    model_metrics:   'أداء النموذج',
    r2_label:        'دقة النموذج',
    mae_label:       'متوسط الخطأ',
    cv_label:        'التحقق المتقاطع',
    samples_label:   'حجم البيانات',
    est_price:       'السعر التقديري',
    enter_hint:      'أدخل البيانات ثم اضغط تقدير',
    range_prefix:    'النطاق',
    confidence:      'نطاق الثقة  ±١٢٪',
    btn_estimate:    '✦ تقدير السعر',
    btn_reset:       'إعادة تعيين',
    btn_retrain:     '⟳ إعادة التدريب',
    section_property:'تفاصيل العقار',
    section_nums:    'القياسات والأعداد',
    section_quality: 'الجودة والحالة',
    section_amenity: 'المرافق',
    f_area:          'المساحة (م²)',
    f_bedrooms:      'غرف النوم',
    f_bathrooms:     'دورات المياه',
    f_floor:         'رقم الطابق',
    f_parking:       'مواقف السيارات',
    f_age:           'عمر المبنى (سنة)',
    f_condition:     'حالة العقار',
    f_finishing:     'نوع التشطيب',
    f_furnished:     'التأثيث',
    f_view:          'نوع الإطلالة',
    f_pool:          'حمام سباحة',
    f_gym:           'صالة رياضية',
    f_security:      'حراسة أمنية',
    f_elevator:      'مصعد',
    f_balcony:       'بلكونة',
    f_compound:      'داخل كومباوند',
    f_location:      'الموقع',
    search_hint:     'اكتب لتصفية المواقع…',
    loading:         'جارٍ تحميل النموذج…',
    ready:           'جاهز',
    err_area:        'يجب أن تكون المساحة رقماً موجباً.',
    err_location:    'الرجاء اختيار الموقع.',
    footer:          'مدرَّب على أكثر من ١٠٬٠٠٠ إعلان عقاري مصري',
    data_source:     'المصادر: OLX مصر · RealEstate.eg · Property Finder',
    lang_toggle:     'English',
  },
};

// ─── State ────────────────────────────────────────────────────────────────────
let state = {
  lang:        'en',
  theme:       'dark',
  activeTab:   'estimator',
  locations:   [],
  filteredLocs:[],
  selectedLoc: null,
  priceValue:  0,
  chatHistory: [],
  groqKey:     document.getElementById('groqKey')?.value || '',
  analyticsLoaded: false,
  marketLoaded:    false,
  listings:        [],
  filteredListings:[],
  chartInstances:  {},
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function t(key) {
  return STRINGS[state.lang]?.[key] ?? STRINGS.en[key] ?? key;
}

function fmt(n) {
  return new Intl.NumberFormat().format(Math.round(n));
}

function fmtM(n) {
  return n >= 1e6
    ? `E£${(n/1e6).toFixed(2)}M`
    : `E£${fmt(n)}`;
}

function now() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ─── i18n apply ───────────────────────────────────────────────────────────────
function applyLang() {
  const html = document.documentElement;
  html.setAttribute('data-lang', state.lang);
  html.setAttribute('dir', state.lang === 'ar' ? 'rtl' : 'ltr');
  html.setAttribute('lang', state.lang);

  // Update all [data-key] elements
  document.querySelectorAll('[data-key]').forEach(el => {
    const key = el.dataset.key;
    const val = t(key);
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      el.placeholder = val;
    } else {
      el.textContent = val;
    }
  });

  // Buttons that have inner structure
  document.getElementById('btnLang').textContent    = t('lang_toggle');
  document.getElementById('btnEstimate').innerHTML  = t('btn_estimate');
  document.getElementById('btnReset').textContent   = t('btn_reset');
  document.getElementById('btnRetrain').textContent = t('btn_retrain');

  // Search placeholder
  const locSearch = document.getElementById('locSearch');
  if (locSearch) locSearch.placeholder = `🔍  ${t('search_hint')}`;

  // Theme button
  updateThemeBtn();
}

// ─── Theme ────────────────────────────────────────────────────────────────────
function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  updateThemeBtn();

  // Rebuild charts if analytics visible
  if (state.analyticsLoaded) {
    rebuildCharts();
  }
}

function updateThemeBtn() {
  const btn = document.getElementById('btnTheme');
  if (state.theme === 'dark') {
    btn.textContent = '☀ Light';
  } else {
    btn.textContent = '☾ Dark';
  }
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
function switchTab(tabId) {
  state.activeTab = tabId;

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
    btn.setAttribute('aria-selected', btn.dataset.tab === tabId ? 'true' : 'false');
  });

  document.querySelectorAll('.page').forEach(p => {
    p.classList.toggle('active', p.id === `page${capitalize(tabId)}`);
  });

  if (tabId === 'analytics' && !state.analyticsLoaded) {
    loadAnalytics();
  }
  if (tabId === 'market' && !state.marketLoaded) {
    loadListings();
  }
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ─── Model metrics ────────────────────────────────────────────────────────────
async function loadMetrics() {
  try {
    const res = await fetch(`${API_BASE}/metrics`);
    if (!res.ok) throw new Error('API not reachable');
    const m = await res.json();

    document.getElementById('metricR2').textContent  = m.r2?.toFixed(3) ?? '—';
    document.getElementById('metricMae').textContent = m.mae  ? fmtM(m.mae) : '—';
    document.getElementById('metricCv').textContent  = m.cv_r2_mean?.toFixed(3) ?? '—';
    const total = (m.n_train ?? 0) + (m.n_test ?? 0);
    document.getElementById('metricData').textContent = total ? fmt(total) : '—';

    setStatus(`✓  Model ready  ·  R² ${m.r2?.toFixed(3)}  ·  MAE ${fmtM(m.mae ?? 0)}`);
  } catch {
    setStatus('⚠ Cannot connect to backend — make sure Python server is running on port 5000');
    showToast('Cannot reach backend API. Run: python backend/app.py', 'error');
  }
}

// ─── Locations ────────────────────────────────────────────────────────────────
async function loadLocations() {
  try {
    const res = await fetch(`${API_BASE}/locations`);
    const data = await res.json();
    state.locations = data.locations || [];
    state.filteredLocs = [...state.locations];
    renderLocationList();
    // pre-select Maadi
    const idx = state.locations.findIndex(l => l === 'Maadi');
    if (idx >= 0) selectLocation(state.locations[idx]);
  } catch {
    document.getElementById('locationList').innerHTML =
      '<li class="loc-loading">⚠ Could not load locations</li>';
  }
}

function renderLocationList() {
  const ul = document.getElementById('locationList');
  if (!state.filteredLocs.length) {
    ul.innerHTML = '<li class="loc-loading">No results</li>';
    return;
  }
  ul.innerHTML = state.filteredLocs.map(loc =>
    `<li role="option" tabindex="0" class="${loc === state.selectedLoc ? 'selected' : ''}"
         data-loc="${loc}">${loc}</li>`
  ).join('');

  ul.querySelectorAll('[data-loc]').forEach(li => {
    li.addEventListener('click', () => selectLocation(li.dataset.loc));
    li.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') selectLocation(li.dataset.loc);
    });
  });
}

function selectLocation(loc) {
  state.selectedLoc = loc;
  document.querySelectorAll('#locationList [data-loc]').forEach(li => {
    li.classList.toggle('selected', li.dataset.loc === loc);
  });
}

function filterLocations(q) {
  const query = q.toLowerCase().trim();
  state.filteredLocs = query
    ? state.locations.filter(l => l.toLowerCase().includes(query))
    : [...state.locations];
  renderLocationList();
}

// ─── Predict ──────────────────────────────────────────────────────────────────
async function onEstimate() {
  const area = parseFloat(document.getElementById('fArea').value);
  if (!area || area <= 0) { showToast(t('err_area'), 'error'); return; }
  if (!state.selectedLoc) { showToast(t('err_location'), 'error'); return; }

  const btn = document.getElementById('btnEstimate');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:2px;display:inline-block;margin-right:8px;"></span> Estimating…';

  const payload = {
    area,
    bedrooms:      parseInt(document.getElementById('fBedrooms').value),
    bathrooms:     parseInt(document.getElementById('fBathrooms').value),
    floor:         parseInt(document.getElementById('fFloor').value),
    parking:       parseInt(document.getElementById('fParking').value),
    building_age:  parseInt(document.getElementById('fAge').value),
    condition:     document.getElementById('fCondition').value,
    finishing:     document.getElementById('fFinishing').value,
    furnished:     document.getElementById('fFurnished').value,
    view:          document.getElementById('fView').value,
    has_pool:      document.getElementById('fPool').checked    ? 1 : 0,
    has_gym:       document.getElementById('fGym').checked     ? 1 : 0,
    has_security:  document.getElementById('fSecurity').checked? 1 : 0,
    has_elevator:  document.getElementById('fElevator').checked? 1 : 0,
    has_balcony:   document.getElementById('fBalcony').checked ? 1 : 0,
    is_compound:   document.getElementById('fCompound').checked? 1 : 0,
    location:      state.selectedLoc,
  };

  try {
    const res  = await fetch(`${API_BASE}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    state.priceValue = data.price;

    // Animate price reveal
    const priceEl = document.getElementById('priceDisplay');
    priceEl.classList.remove('animating');
    void priceEl.offsetWidth; // reflow
    priceEl.classList.add('animating');
    priceEl.textContent = data.price_fmt;

    document.getElementById('rangeDisplay').textContent =
      `${t('range_prefix')}:  ${data.range_fmt}`;

    const pct = Math.min(data.price / 15_000_000, 1.0) * 100;
    document.getElementById('confBarFill').style.width = `${pct}%`;

    setStatus(`Predicted: ${data.price_fmt}  ·  ${state.selectedLoc}  ·  ${area}m²  ·  ${payload.bedrooms}bd  ·  ${payload.condition}`);
    showToast(`${data.price_fmt}  —  ${state.selectedLoc}`, 'success');

  } catch (err) {
    showToast('Prediction failed: ' + err.message, 'error');
  } finally {
    btn.disabled  = false;
    btn.innerHTML = t('btn_estimate');
  }
}

function onReset() {
  document.getElementById('priceDisplay').textContent = '—';
  document.getElementById('rangeDisplay').textContent = t('enter_hint');
  document.getElementById('confBarFill').style.width  = '0%';
  document.getElementById('fArea').value = '120';
  setStatus(t('ready'));
}

// ─── Analytics ────────────────────────────────────────────────────────────────
async function loadAnalytics() {
  try {
    const res  = await fetch(`${API_BASE}/analytics-data`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    // Hide loading
    document.getElementById('analyticsLoading').style.display = 'none';

    // KPI strip
    document.getElementById('kpiTotalVal').textContent    = fmt(data.total_listings);
    document.getElementById('kpiAvgPriceVal').textContent = fmtM(data.avg_price);
    document.getElementById('kpiMedianVal').textContent   = fmtM(data.median_price);
    document.getElementById('kpiAvgAreaVal').textContent  = fmt(data.avg_area) + 'm²';
    document.getElementById('kpiLocVal').textContent      = fmt(data.locations_count);
    document.getElementById('kpiStrip').classList.remove('hidden');

    // Charts
    document.getElementById('chartsSection').classList.remove('hidden');
    buildCharts(data);

    // Model metrics
    const mm = data.model_metrics;
    if (mm) {
      const strip = document.getElementById('modelKpiStrip');
      const tiles = [
        { val: mm.r2?.toFixed(4),             lbl: 'R² Score',       color: 'var(--accent)' },
        { val: fmtM(mm.mae ?? 0),             lbl: 'MAE',            color: 'var(--success)' },
        { val: fmtM(mm.rmse ?? 0),            lbl: 'RMSE',           color: 'var(--warning)' },
        { val: `${mm.cv_r2_mean?.toFixed(3)} ± ${mm.cv_r2_std?.toFixed(3)}`, lbl: 'CV R² (5-fold)', color: 'var(--text-muted)' },
        { val: fmt(mm.n_train ?? 0),          lbl: 'Train Samples',  color: 'var(--accent)' },
        { val: fmt(mm.n_test ?? 0),           lbl: 'Test Samples',   color: 'var(--success)' },
      ];
      strip.innerHTML = tiles.map(({ val, lbl, color }) => `
        <div class="model-kpi-tile">
          <div class="model-kpi-val" style="color:${color}">${val ?? '—'}</div>
          <div class="model-kpi-lbl">${lbl}</div>
        </div>`).join('');
      document.getElementById('modelMetricsSection').classList.remove('hidden');
    }

    state.analyticsLoaded = true;
  } catch (err) {
    document.getElementById('analyticsLoading').innerHTML =
      `<div style="color:var(--error);text-align:center">
        <p style="font-size:2rem">⚠</p>
        <p>Could not load analytics: ${err.message}</p>
        <p style="font-size:0.8rem;margin-top:8px;color:var(--text-dim)">Make sure backend is running on port 5000</p>
       </div>`;
  }
}

function getChartColors() {
  const isDark = state.theme === 'dark';
  return {
    accent:   isDark ? '#3B82F6' : '#1D6AE5',
    success:  isDark ? '#3FB950' : '#0A6640',
    warning:  isDark ? '#D29922' : '#92400E',
    text:     isDark ? '#E6EDF3' : '#0D1117',
    muted:    isDark ? '#8B949E' : '#4B5563',
    border:   isDark ? '#30363D' : '#DDE1E7',
    surface:  isDark ? '#21262D' : '#FFFFFF',
    bg:       isDark ? '#0D1117' : '#F5F7FA',
    palette:  [
      isDark ? '#3B82F6' : '#1D6AE5',
      isDark ? '#3FB950' : '#0A6640',
      isDark ? '#D29922' : '#D97706',
      isDark ? '#F85149' : '#DC2626',
      isDark ? '#A78BFA' : '#7C3AED',
      '#F97316', '#06B6D4', '#EC4899',
    ],
  };
}

function chartDefaults(C) {
  return {
    plugins: {
      legend: {
        labels: { color: C.muted, font: { family: 'Inter', size: 12 } },
      },
      tooltip: {
        backgroundColor: C.surface,
        titleColor: C.text,
        bodyColor: C.muted,
        borderColor: C.border,
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        ticks:  { color: C.muted },
        grid:   { color: C.border },
      },
      y: {
        ticks:  { color: C.muted },
        grid:   { color: C.border },
      },
    },
  };
}

function buildCharts(data) {
  const C = getChartColors();

  // Destroy existing
  Object.values(state.chartInstances).forEach(ch => ch.destroy());
  state.chartInstances = {};

  const base = chartDefaults(C);

  // 1. Price distribution (bar)
  const pd = data.price_distribution || [];
  state.chartInstances.priceDist = new Chart(
    document.getElementById('chartPriceDist'),
    {
      type: 'bar',
      data: {
        labels: pd.map(d => d.bucket),
        datasets: [{
          label: 'Properties',
          data:  pd.map(d => d.count),
          backgroundColor: C.palette[0] + 'CC',
          borderColor:     C.palette[0],
          borderWidth: 1,
          borderRadius: 4,
        }],
      },
      options: {
        ...base,
        plugins: { ...base.plugins, legend: { display: false } },
        responsive: true,
      },
    }
  );

  // 2. Top locations (horizontal bar)
  const tl = (data.top_locations || []).slice(0, 10).reverse();
  state.chartInstances.topLocs = new Chart(
    document.getElementById('chartTopLocs'),
    {
      type: 'bar',
      data: {
        labels: tl.map(d => d.location),
        datasets: [{
          label: 'Avg Price (E£)',
          data:  tl.map(d => d.avg_price),
          backgroundColor: C.palette[1] + 'CC',
          borderColor:     C.palette[1],
          borderWidth: 1,
          borderRadius: 4,
        }],
      },
      options: {
        ...base,
        indexAxis: 'y',
        plugins: { ...base.plugins, legend: { display: false } },
        responsive: true,
      },
    }
  );

  // 3. Bedrooms distribution (bar)
  const bd = data.bedrooms_distribution || [];
  state.chartInstances.bedrooms = new Chart(
    document.getElementById('chartBedrooms'),
    {
      type: 'bar',
      data: {
        labels: bd.map(d => `${d.bedrooms} bed${d.bedrooms > 1 ? 's' : ''}`),
        datasets: [{
          label: 'Properties',
          data:  bd.map(d => d.count),
          backgroundColor: C.palette.map(p => p + 'CC'),
          borderColor:     C.palette,
          borderWidth: 1,
          borderRadius: 4,
        }],
      },
      options: {
        ...base,
        plugins: { ...base.plugins, legend: { display: false } },
        responsive: true,
      },
    }
  );

  // 4. Property type donut
  const td = data.property_type_distribution || [];
  const donutCanvas = document.getElementById('chartTypeDonut');
  if (td.length) {
    state.chartInstances.typeDonut = new Chart(donutCanvas, {
      type: 'doughnut',
      data: {
        labels: td.map(d => d.type),
        datasets: [{
          data:            td.map(d => d.count),
          backgroundColor: C.palette.map(p => p + 'CC'),
          borderColor:     C.surface,
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { labels: { color: C.muted, font: { family: 'Inter', size: 11 } } },
          tooltip: base.plugins.tooltip,
        },
        cutout: '65%',
      },
    });
  } else {
    // Fallback: Condition distribution placeholder using bedrooms data
    state.chartInstances.typeDonut = new Chart(donutCanvas, {
      type: 'doughnut',
      data: {
        labels: bd.slice(0,6).map(d => `${d.bedrooms} Bedrooms`),
        datasets: [{
          data:            bd.slice(0,6).map(d => d.count),
          backgroundColor: C.palette.map(p => p + 'CC'),
          borderColor:     C.surface,
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { labels: { color: C.muted, font: { family: 'Inter', size: 11 } } },
          tooltip: base.plugins.tooltip,
          title: {
            display: true,
            text: 'By Bedroom Count',
            color: C.muted,
          },
        },
        cutout: '65%',
      },
    });
  }
}

function rebuildCharts() {
  // Charts rebuild only if analytics data was already loaded
  const strip = document.getElementById('chartsSection');
  if (!strip || strip.classList.contains('hidden')) return;
  // Re-fetch and rebuild
  fetch(`${API_BASE}/analytics-data`)
    .then(r => r.json())
    .then(data => buildCharts(data))
    .catch(() => {});
}

// ─── Chat ─────────────────────────────────────────────────────────────────────
function addChatBubble(role, text) {
  const isUser = role === 'user';
  const timeStr = now();

  const div = document.createElement('div');
  div.className = `chat-bubble ${role}`;
  div.innerHTML = `
    <span class="bubble-avatar">${isUser ? '👤' : '🤖'}</span>
    <div class="bubble-body">
      <p>${escapeHtml(text)}</p>
      <span class="bubble-time">${timeStr}</span>
    </div>
  `;

  const msgs = document.getElementById('chatMessages');
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
  return div;
}

function addTypingIndicator() {
  const div = document.createElement('div');
  div.className = 'chat-bubble assistant';
  div.id = 'typingBubble';
  div.innerHTML = `
    <span class="bubble-avatar">🤖</span>
    <div class="bubble-body">
      <p class="typing-dots"><span></span><span></span><span></span></p>
    </div>
  `;
  const msgs = document.getElementById('chatMessages');
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function removeTypingIndicator() {
  document.getElementById('typingBubble')?.remove();
}

async function onChatSend() {
  const input = document.getElementById('chatInput');
  const text  = input.value.trim();
  if (!text) return;

  input.value = '';
  addChatBubble('user', text);
  state.chatHistory.push({ role: 'user', content: text });

  const sendBtn = document.getElementById('btnSend');
  sendBtn.disabled = true;
  addTypingIndicator();

  const key = document.getElementById('groqKey').value.trim();
  if (!key) {
    removeTypingIndicator();
    addChatBubble('assistant', '⚠ Please enter your Groq API key at the top.');
    sendBtn.disabled = false;
    return;
  }

  try {
    const messages = [
      { role: 'system', content: CHAT_SYSTEM },
      ...state.chatHistory.slice(-20).map(m => ({
        role:    m.role === 'model' ? 'assistant' : m.role,
        content: m.content,
      })),
    ];

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${key}`,
      },
      body: JSON.stringify({ model: GROQ_MODEL, messages }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || `API error ${res.status}`);

    const reply = data.choices[0].message.content;
    state.chatHistory.push({ role: 'model', content: reply });
    removeTypingIndicator();
    addChatBubble('assistant', reply);

  } catch (err) {
    removeTypingIndicator();
    addChatBubble('assistant', `⚠ Error: ${err.message}`);
  } finally {
    sendBtn.disabled = false;
  }
}

function escapeHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}

// ─── Market Listings ────────────────────────────────────────────────────────
async function loadListings() {
  const loading = document.getElementById('listingsLoading');
  const tableWrap = document.querySelector('.listings-table-wrap');
  
  try {
    const res = await fetch(`${API_BASE}/listings`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    state.listings = data.listings || [];
    state.filteredListings = [...state.listings];
    
    renderListings();
    state.marketLoaded = true;
    loading.style.display = 'none';
  } catch (err) {
    loading.innerHTML = `<p style="color:var(--error)">Error loading market data: ${err.message}</p>`;
    showToast('Failed to load listings', 'error');
  }
}

function renderListings() {
  const head = document.getElementById('listingsHeader');
  const body = document.getElementById('listingsBody');
  const count = document.getElementById('marketCount');

  // Cols to show
  const cols = [
    { key: 'location',  label: t('market_col_loc') },
    { key: 'price',     label: t('market_col_price') },
    { key: 'area',      label: t('market_col_area') },
    { key: 'bedrooms',  label: t('market_col_beds') },
    { key: 'bathrooms', label: t('market_col_baths') },
    { key: 'condition', label: t('market_col_cond') },
    { key: 'finishing_type', label: t('market_col_finish') },
    { key: 'view_type', label: t('market_col_view') },
  ];

  // Header
  head.innerHTML = cols.map(c => `<th>${c.label}</th>`).join('');

  // Body
  if (state.filteredListings.length === 0) {
    body.innerHTML = `<tr><td colspan="${cols.length}" style="text-align:center;padding:40px;color:var(--text-dim)">No matching listings found.</td></tr>`;
  } else {
    body.innerHTML = state.filteredListings.map(row => `
      <tr>
        <td>${row.location || '—'}</td>
        <td class="price-cell">${row.price ? fmtM(row.price) : '—'}</td>
        <td>${row.area ? row.area + ' m²' : '—'}</td>
        <td>${row.bedrooms || '—'}</td>
        <td>${row.bathrooms || '—'}</td>
        <td>${row.condition || '—'}</td>
        <td>${row.finishing_type || '—'}</td>
        <td>${row.view_type || '—'}</td>
      </tr>
    `).join('');
  }

  // Count
  count.textContent = t('market_total').replace('{n}', state.filteredListings.length);
}

function filterMarket(q) {
  const query = q.toLowerCase().trim();
  if (!query) {
    state.filteredListings = [...state.listings];
  } else {
    state.filteredListings = state.listings.filter(row => {
      return Object.values(row).some(val => 
        String(val).toLowerCase().includes(query)
      );
    });
  }
  renderListings();
}

// ─── Status bar ───────────────────────────────────────────────────────────────
function setStatus(msg) {
  document.getElementById('statusText').textContent = msg;
}

// ─── Toast notifications ──────────────────────────────────────────────────────
function showToast(msg, type = 'info', duration = 3500) {
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const container = document.getElementById('toastContainer');
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
  container.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transform = 'translateX(20px)';
    div.style.transition = '0.3s';
    setTimeout(() => div.remove(), 300);
  }, duration);
}

// ─── Key save ─────────────────────────────────────────────────────────────────
function saveKey() {
  const key = document.getElementById('groqKey').value.trim();
  const status = document.getElementById('keyStatus');
  if (key.startsWith('gsk_')) {
    status.textContent = '✓ Saved';
    status.style.color = 'var(--success)';
  } else {
    status.textContent = '⚠ Key should start with gsk_';
    status.style.color = 'var(--warning)';
  }
  setTimeout(() => { status.textContent = ''; }, 3000);
}

// ─── Init ─────────────────────────────────────────────────────────────────────
function init() {
  // Set welcome time
  const wt = document.getElementById('welcomeTime');
  if (wt) wt.textContent = now();

  // Tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Theme toggle
  document.getElementById('btnTheme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
  });

  // Lang toggle
  document.getElementById('btnLang').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'ar' : 'en';
    applyLang();
  });

  // Estimate button
  document.getElementById('btnEstimate').addEventListener('click', onEstimate);

  // Reset button
  document.getElementById('btnReset').addEventListener('click', onReset);

  // Retrain button
  document.getElementById('btnRetrain').addEventListener('click', () => {
    showToast('Retrain is not supported from the web UI. Run python backend/app.py retrain.', 'info', 5000);
  });

  // Location search
  document.getElementById('locSearch').addEventListener('input', e => {
    filterLocations(e.target.value);
  });

  // Chat send button
  document.getElementById('btnSend').addEventListener('click', onChatSend);

  // Market Search
  document.getElementById('marketSearch').addEventListener('input', e => {
    filterMarket(e.target.value);
  });

  // Chat enter key
  document.getElementById('chatInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onChatSend();
    }
  });

  // Groq key save
  document.getElementById('btnSaveKey').addEventListener('click', saveKey);

  // Bedrooms auto-suggest area
  const bedAreaSuggest = { 1:75, 2:120, 3:175, 4:260, 5:350, 6:410, 7:470, 8:500 };
  document.getElementById('fBedrooms').addEventListener('change', e => {
    const beds = parseInt(e.target.value);
    const sug  = bedAreaSuggest[beds];
    const areaInput = document.getElementById('fArea');
    const cur = parseFloat(areaInput.value);
    if (sug && (Object.values(bedAreaSuggest).includes(cur) || cur === 120)) {
      areaInput.value = sug;
    }
  });

  // Apply initial theme & lang
  applyTheme();
  applyLang();

  // Load data
  setStatus(t('loading'));
  loadMetrics();
  loadLocations();
}

document.addEventListener('DOMContentLoaded', init);
