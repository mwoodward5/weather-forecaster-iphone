/* Weather Forecaster — iPhone-friendly PWA. No dependencies. */
(() => {
  'use strict';

  const DEFAULT_LOCATION = {
    name: 'Mission Viejo',
    admin1: 'California',
    country: 'United States',
    lat: 33.6,
    lon: -117.67,
  };

  const STORE = {
    location: 'weather.location.v1',
    units: 'weather.units.v1',
    cache: 'weather.cache.v1',
    installTip: 'weather.installTip.v1',
  };

  const WMO = {
    0: ['Clear sky', '☀️', '🌙'],
    1: ['Mainly clear', '🌤️', '🌙'],
    2: ['Partly cloudy', '⛅', '☁️'],
    3: ['Overcast', '☁️', '☁️'],
    45: ['Fog', '🌫️', '🌫️'],
    48: ['Rime fog', '🌫️', '🌫️'],
    51: ['Light drizzle', '🌦️', '🌧️'],
    53: ['Drizzle', '🌦️', '🌧️'],
    55: ['Heavy drizzle', '🌧️', '🌧️'],
    56: ['Freezing drizzle', '🌧️', '🌧️'],
    57: ['Freezing drizzle', '🌧️', '🌧️'],
    61: ['Light rain', '🌦️', '🌧️'],
    63: ['Rain', '🌧️', '🌧️'],
    65: ['Heavy rain', '🌧️', '🌧️'],
    66: ['Freezing rain', '🌧️', '🌧️'],
    67: ['Freezing rain', '🌧️', '🌧️'],
    71: ['Light snow', '🌨️', '🌨️'],
    73: ['Snow', '❄️', '❄️'],
    75: ['Heavy snow', '❄️', '❄️'],
    77: ['Snow grains', '🌨️', '🌨️'],
    80: ['Rain showers', '🌦️', '🌧️'],
    81: ['Rain showers', '🌧️', '🌧️'],
    82: ['Heavy showers', '⛈️', '⛈️'],
    85: ['Snow showers', '🌨️', '🌨️'],
    86: ['Heavy snow showers', '❄️', '❄️'],
    95: ['Thunderstorm', '⛈️', '⛈️'],
    96: ['Thunderstorm, hail', '⛈️', '⛈️'],
    99: ['Thunderstorm, hail', '⛈️', '⛈️'],
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    body: document.body,
    brandSub: $('brandSub'),
    unitBtn: $('unitBtn'),
    searchBtn: $('searchBtn'),
    helpBtn: $('helpBtn'),
    installCard: $('installCard'),
    installDismiss: $('installDismiss'),
    currentIcon: $('currentIcon'),
    currentTemp: $('currentTemp'),
    currentDesc: $('currentDesc'),
    hiLo: $('hiLo'),
    feelsLike: $('feelsLike'),
    todayPill: $('todayPill'),
    updatedAt: $('updatedAt'),
    refreshBtn: $('refreshBtn'),
    hourly: $('hourly'),
    hourlySub: $('hourlySub'),
    daily: $('daily'),
    details: $('details'),
    status: $('status'),
    searchSheet: $('searchSheet'),
    searchForm: $('searchForm'),
    searchInput: $('searchInput'),
    geoBtn: $('geoBtn'),
    searchResults: $('searchResults'),
    helpSheet: $('helpSheet'),
    toast: $('toast'),
  };

  const state = {
    location: readJson(STORE.location) || { ...DEFAULT_LOCATION },
    units: readJson(STORE.units) === 'c' ? 'c' : 'f',
    data: null,
    lastUpdated: null,
    loading: false,
    error: null,
    fromCache: false,
    controller: null,
  };

  function readJson(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage can be unavailable in private mode */
    }
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function locLabel(loc) {
    return [loc.name, loc.admin1, loc.country].filter(Boolean).join(', ');
  }
  function isDayValue(value) {
    return value === 1 || value === true;
  }
  function describe(code, isDay) {
    return WMO[Number(code)] || ['Forecast', '🌡️', '🌡️'];
  }
  function iconFor(code, isDay) {
    const entry = describe(code, isDay);
    return isDayValue(isDay) === false ? entry[2] : entry[1];
  }
  function toneFor(code, isDay) {
    const n = Number(code);
    if (n >= 95) return 'storm';
    if ([71, 73, 75, 77, 85, 86].includes(n)) return 'snow';
    if ([45, 48].includes(n)) return 'fog';
    if ((n >= 51 && n <= 67) || (n >= 80 && n <= 82)) return 'rain';
    if (n === 0 || n === 1) return isDayValue(isDay) === false ? 'clear-night' : 'clear-day';
    return 'cloudy';
  }
  function fmtTemp(value) {
    if (value == null || Number.isNaN(Number(value))) return '--°';
    return `${Math.round(Number(value))}°`;
  }
  function unitsLabel() {
    return state.units === 'c' ? '°C' : '°F';
  }
  function windUnit() {
    return state.units === 'c' ? 'km/h' : 'mph';
  }
  function distanceUnit() {
    return state.units === 'c' ? 'km' : 'mi';
  }
  function fmtHourLabel(iso, nowParts) {
    if (!iso) return '';
    const [datePart, timePart = '00:00'] = String(iso).split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    const [h, min] = timePart.split(':').map(Number);
    if (nowParts && y === nowParts.year && m === nowParts.month && d === nowParts.day && h === nowParts.hour) return 'Now';
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return min ? `${hour12}:${String(min).padStart(2, '0')} ${suffix}` : `${hour12} ${suffix}`;
  }
  function fmtClock(iso) {
    if (!iso) return '--';
    const [, timePart = ''] = String(iso).split('T');
    const [h, m] = timePart.split(':').map(Number);
    if (Number.isNaN(h)) return '--';
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${String(m ?? 0).padStart(2, '0')} ${suffix}`;
  }
  function fmtDayLabel(iso, index) {
    if (index === 0) return 'Today';
    if (index === 1) return 'Tomorrow';
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
  }
  function localNowParts(timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date());
      const map = {};
      for (const part of parts) map[part.type] = Number(part.value);
      return { year: map.year, month: map.month, day: map.day, hour: map.hour % 24 };
    } catch {
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), hour: now.getHours() };
    }
  }
  function currentHourIndex(data, timeZone) {
    const now = localNowParts(timeZone);
    const stamp = `${now.year}-${String(now.month).padStart(2, '0')}-${String(now.day).padStart(2, '0')}T${String(now.hour).padStart(2, '0')}:00`;
    const index = (data.hourly?.time || []).findIndex((t) => String(t).slice(0, 13) === stamp.slice(0, 13));
    return index >= 0 ? index : 0;
  }
  function uvLabel(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    if (n < 3) return 'Low';
    if (n < 6) return 'Moderate';
    if (n < 8) return 'High';
    if (n < 11) return 'Very high';
    return 'Extreme';
  }
  function compass(deg) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const n = Number(deg);
    if (!Number.isFinite(n)) return '';
    return dirs[Math.round(((n % 360) + 360) % 360 / 45) % 8];
  }
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => els.toast.classList.remove('show'), 2300);
  }
  function setStatus(message, isError = false) {
    els.status.textContent = message || '';
    els.status.classList.toggle('error', Boolean(isError));
  }

  function forecastUrl(location, units) {
    const params = new URLSearchParams({
      latitude: String(location.lat),
      longitude: String(location.lon),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
      hourly: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,visibility,dew_point_2m,is_day,pressure_msl',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant',
      timezone: 'auto',
      forecast_days: '7',
      temperature_unit: units === 'c' ? 'celsius' : 'fahrenheit',
      wind_speed_unit: units === 'c' ? 'kmh' : 'mph',
      precipitation_unit: units === 'c' ? 'mm' : 'inch',
    });
    return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  }

  async function fetchForecast(location, units, signal) {
    const response = await fetch(forecastUrl(location, units), { signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`Weather service answered ${response.status}`);
    const data = await response.json();
    if (!data?.current || !Array.isArray(data.hourly?.time) || !Array.isArray(data.daily?.time)) {
      throw new Error('Weather service returned an incomplete forecast');
    }
    return data;
  }

  function render() {
    const data = state.data;
    const location = state.location;
    els.unitBtn.textContent = unitsLabel();
    els.brandSub.textContent = locLabel(location);
    document.title = `${location.name} — Weather Forecaster`;

    if (!data) {
      els.currentDesc.textContent = state.loading ? 'Loading forecast…' : 'Forecast unavailable';
      els.updatedAt.textContent = state.loading ? 'Updating…' : 'Tap Refresh to try again';
      return;
    }

    const current = data.current;
    const isDay = current.is_day;
    const code = current.weather_code;
    const entry = describe(code, isDay);
    const today = data.daily;
    const hi = today.temperature_2m_max?.[0];
    const lo = today.temperature_2m_min?.[0];

    els.body.dataset.tone = toneFor(code, isDay);
    els.currentIcon.textContent = iconFor(code, isDay);
    els.currentTemp.textContent = fmtTemp(current.temperature_2m);
    els.currentDesc.textContent = entry[0];
    els.hiLo.textContent = `H ${fmtTemp(hi)} · L ${fmtTemp(lo)}`;
    els.feelsLike.textContent = `Feels like ${fmtTemp(current.apparent_temperature)}`;
    els.todayPill.textContent = isDayValue(isDay) ? 'Daytime' : 'Night';
    const updated = state.lastUpdated ? new Date(state.lastUpdated) : new Date();
    try {
      els.updatedAt.textContent = `Updated ${updated.toLocaleTimeString('en-US', { timeZone: data.timezone || undefined, hour: 'numeric', minute: '2-digit' })}${state.fromCache ? ' · saved' : ''}`;
    } catch {
      els.updatedAt.textContent = `Updated ${updated.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    }
    els.refreshBtn.disabled = state.loading;
    els.refreshBtn.textContent = state.loading ? '↻ Updating…' : '↻ Refresh';

    const now = localNowParts(data.timezone);
    const hIndex = currentHourIndex(data, data.timezone);
    const hourly = data.hourly;
    const hourlyItems = [];
    for (let i = hIndex; i < Math.min(hIndex + 24, hourly.time.length); i++) {
      const c = hourly.weather_code?.[i];
      const dayFlag = hourly.is_day?.[i];
      const pop = hourly.precipitation_probability?.[i];
      hourlyItems.push(`
        <div class="hour-item ${i === hIndex ? 'now' : ''}" role="listitem">
          <span class="hour-time">${escapeHtml(fmtHourLabel(hourly.time[i], now))}</span>
          <span class="hour-icon" aria-hidden="true">${iconFor(c, dayFlag)}</span>
          <span class="hour-temp">${fmtTemp(hourly.temperature_2m?.[i])}</span>
          <span class="hour-pop">${pop != null && Number(pop) >= 10 ? `${Math.round(Number(pop))}%` : ''}</span>
        </div>`);
    }
    els.hourly.innerHTML = hourlyItems.join('');
    els.hourlySub.textContent = hourlyItems.length ? `${hourlyItems.length} hours` : 'Hourly forecast';

    const highs = today.temperature_2m_max || [];
    const lows = today.temperature_2m_min || [];
    const weekMin = Math.min(...lows.filter((v) => Number.isFinite(Number(v))));
    const weekMax = Math.max(...highs.filter((v) => Number.isFinite(Number(v))));
    const span = Math.max(1, weekMax - weekMin);
    const dailyItems = today.time.map((iso, i) => {
      const c = today.weather_code?.[i];
      const hiV = Number(highs[i]);
      const loV = Number(lows[i]);
      const left = Math.max(0, Math.min(100, ((loV - weekMin) / span) * 100));
      const width = Math.max(6, Math.min(100 - left, ((hiV - loV) / span) * 100));
      const pop = today.precipitation_probability_max?.[i];
      return `
        <div class="day-row" role="listitem">
          <span class="day-name">${escapeHtml(fmtDayLabel(iso, i))}</span>
          <span class="day-icon" aria-hidden="true">${iconFor(c, true)}</span>
          <span class="day-bar" aria-hidden="true"><i style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%"></i></span>
          <span class="day-range"><span class="day-low">${fmtTemp(loV)}</span> <span>${fmtTemp(hiV)}</span></span>
          ${pop != null && Number(pop) >= 10 ? `<span class="day-pop">💧 ${Math.round(Number(pop))}% chance</span>` : ''}
        </div>`;
    });
    els.daily.innerHTML = dailyItems.join('');

    const uv = hourly.uv_index?.[hIndex];
    const visibility = hourly.visibility?.[hIndex];
    const dew = hourly.dew_point_2m?.[hIndex];
    const popNow = hourly.precipitation_probability?.[hIndex];
    const wind = current.wind_speed_10m;
    const windDir = current.wind_direction_10m;
    const visibilityText = visibility == null ? '—' : `${(Number(visibility) / (state.units === 'c' ? 1000 : 1609.344)).toFixed(1)} ${distanceUnit()}`;
    const details = [
      ['💨', 'Wind', wind == null ? '—' : `${Math.round(Number(wind))} ${windUnit()} ${compass(windDir)}`, windDir == null ? '' : `From ${compass(windDir)}`],
      ['🌬️', 'Gusts', current.wind_gusts_10m == null ? '—' : `${Math.round(Number(current.wind_gusts_10m))} ${windUnit()}`, ''],
      ['💧', 'Humidity', current.relative_humidity_2m == null ? '—' : `${Math.round(Number(current.relative_humidity_2m))}%`, ''],
      ['🌡️', 'Dew point', dew == null ? '—' : fmtTemp(dew), ''],
      ['☀️', 'UV index', uv == null ? '—' : String(Math.round(Number(uv))), uvLabel(uv)],
      ['🌧️', 'Rain chance', popNow == null ? '—' : `${Math.round(Number(popNow))}%`, 'Next hour'],
      ['🧭', 'Pressure', current.pressure_msl == null ? '—' : `${Math.round(Number(current.pressure_msl))} hPa`, ''],
      ['👁️', 'Visibility', visibilityText, ''],
      ['🌅', 'Sunrise', fmtClock(today.sunrise?.[0]), ''],
      ['🌇', 'Sunset', fmtClock(today.sunset?.[0]), ''],
    ];
    els.details.innerHTML = details
      .map(([emoji, label, value, note]) => `
        <div class="detail">
          <div class="detail-label"><span aria-hidden="true">${emoji}</span> ${escapeHtml(label)}</div>
          <div class="detail-value">${escapeHtml(value)}</div>
          <div class="detail-note">${escapeHtml(note)}</div>
        </div>`)
      .join('');
  }

  function cacheKey(location, units) {
    return `${Number(location.lat).toFixed(2)},${Number(location.lon).toFixed(2)},${units}`;
  }
  function writeCache() {
    if (!state.data) return;
    const all = readJson(STORE.cache) || {};
    all[cacheKey(state.location, state.units)] = { savedAt: Date.now(), data: state.data };
    const keys = Object.keys(all);
    if (keys.length > 6) {
      keys.sort((a, b) => (all[a].savedAt || 0) - (all[b].savedAt || 0));
      for (const key of keys.slice(0, keys.length - 6)) delete all[key];
    }
    writeJson(STORE.cache, all);
  }
  function readCache() {
    const all = readJson(STORE.cache) || {};
    return all[cacheKey(state.location, state.units)] || null;
  }

  async function loadForecast({ silent = false } = {}) {
    if (state.controller) state.controller.abort();
    state.controller = new AbortController();
    const { signal } = state.controller;
    state.loading = true;
    state.error = null;
    state.fromCache = false;
    if (!silent) els.refreshBtn.textContent = '↻ Updating…';
    render();
    try {
      const data = await fetchForecast(state.location, state.units, signal);
      if (signal.aborted) return;
      state.data = data;
      state.lastUpdated = Date.now();
      state.loading = false;
      writeCache();
      setStatus('Forecast updated.');
      render();
    } catch (error) {
      if (signal.aborted || error?.name === 'AbortError') return;
      const cached = readCache();
      state.loading = false;
      if (cached?.data) {
        state.data = cached.data;
        state.lastUpdated = cached.savedAt;
        state.fromCache = true;
        state.error = error;
        render();
        setStatus('You seem to be offline — showing the last saved forecast.', true);
      } else {
        state.error = error;
        state.data = null;
        render();
        els.currentDesc.textContent = 'Forecast unavailable';
        els.updatedAt.textContent = 'Check your connection and tap Refresh';
        setStatus('Could not load the forecast. Check your connection and try again.', true);
      }
    }
  }

  function openSheet(id) {
    document.querySelectorAll('.sheet').forEach((sheet) => sheet.classList.add('hidden'));
    $(id)?.classList.remove('hidden');
    if (id === 'searchSheet') setTimeout(() => els.searchInput.focus(), 60);
  }
  function closeSheets() {
    document.querySelectorAll('.sheet').forEach((sheet) => sheet.classList.add('hidden'));
  }

  async function searchCities(query) {
    const q = query.trim();
    if (q.length < 2) {
      els.searchResults.innerHTML = '<div class="result-empty">Type at least two letters.</div>';
      return;
    }
    els.searchResults.innerHTML = '<div class="result-empty">Searching…</div>';
    try {
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`);
      if (!response.ok) throw new Error('Search failed');
      const data = await response.json();
      const results = data.results || [];
      if (!results.length) {
        els.searchResults.innerHTML = '<div class="result-empty">No places found. Try a different spelling.</div>';
        return;
      }
      els.searchResults.innerHTML = results
        .map((item, index) => {
          const subtitle = [item.admin1, item.country].filter(Boolean).join(', ');
          return `<button class="result" type="button" data-result="${index}">
            <span><span class="result-name">${escapeHtml(item.name)}</span><br><span class="result-sub">${escapeHtml(subtitle)}</span></span>
            <span class="result-arrow" aria-hidden="true">›</span>
          </button>`;
        })
        .join('');
      els.searchResults.querySelectorAll('.result').forEach((button) => {
        button.addEventListener('click', () => {
          const item = results[Number(button.dataset.result)];
          chooseLocation({ name: item.name, admin1: item.admin1 || '', country: item.country || '', lat: item.latitude, lon: item.longitude });
        });
      });
    } catch {
      els.searchResults.innerHTML = '<div class="result-empty">Search is unavailable right now. Try again in a moment.</div>';
    }
  }

  function chooseLocation(location) {
    state.location = location;
    writeJson(STORE.location, location);
    closeSheets();
    setStatus(`Loading ${location.name}…`);
    loadForecast();
  }

  async function useMyLocation() {
    if (!navigator.geolocation) {
      showToast('Location is not available in this browser.');
      return;
    }
    els.geoBtn.textContent = '📍 Finding your location…';
    els.geoBtn.disabled = true;
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        let name = 'My location';
        let admin1 = '';
        let country = '';
        try {
          const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`);
          if (response.ok) {
            const data = await response.json();
            name = data.city || data.locality || data.principalSubdivision || 'My location';
            admin1 = data.principalSubdivision || '';
            country = data.countryName || '';
          }
        } catch {
          /* The forecast still works without a place name. */
        }
        els.geoBtn.textContent = '📍 Use my current location';
        els.geoBtn.disabled = false;
        chooseLocation({ name, admin1, country, lat: latitude, lon: longitude });
      },
      (error) => {
        els.geoBtn.textContent = '📍 Use my current location';
        els.geoBtn.disabled = false;
        showToast(error?.code === 1 ? 'Location permission was not granted.' : 'Could not get your location.');
        setStatus('Location permission is needed to use your current spot. You can also search for a city.', true);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function maybeShowInstallTip() {
    const dismissed = readJson(STORE.installTip);
    if (isIOS() && !isStandalone() && !dismissed) els.installCard.classList.remove('hidden');
  }

  function bindEvents() {
    els.unitBtn.addEventListener('click', () => {
      state.units = state.units === 'f' ? 'c' : 'f';
      writeJson(STORE.units, state.units);
      loadForecast();
    });
    els.refreshBtn.addEventListener('click', () => loadForecast());
    els.searchBtn.addEventListener('click', () => {
      openSheet('searchSheet');
      els.searchInput.value = '';
      els.searchResults.innerHTML = '';
    });
    els.helpBtn.addEventListener('click', () => openSheet('helpSheet'));
    els.installDismiss.addEventListener('click', () => {
      writeJson(STORE.installTip, true);
      els.installCard.classList.add('hidden');
    });
    els.installCard.addEventListener('click', (event) => {
      if (event.target === els.installCard) openSheet('helpSheet');
    });
    els.searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      searchCities(els.searchInput.value);
    });
    els.geoBtn.addEventListener('click', useMyLocation);
    document.querySelectorAll('[data-close-sheet]').forEach((button) => {
      button.addEventListener('click', () => closeSheets());
    });
    document.querySelectorAll('.sheet').forEach((sheet) => {
      sheet.addEventListener('click', (event) => {
        if (event.target === sheet) closeSheets();
      });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeSheets();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.lastUpdated && Date.now() - state.lastUpdated > 10 * 60 * 1000) loadForecast({ silent: true });
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {
        /* The app still works online without the offline cache. */
      });
    });
  }

  bindEvents();
  render();
  maybeShowInstallTip();
  registerServiceWorker();
  loadForecast({ silent: true });
  setInterval(() => {
    if (document.visibilityState === 'visible') loadForecast({ silent: true });
  }, 10 * 60 * 1000);
})();
