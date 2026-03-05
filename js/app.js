/**
 * 気象庁 JSON API を使った天気予報アプリ（async/await）
 * https://www.jma.go.jp/bosai/forecast/
 *
 * 依存: areaCodes.js, weatherCodes.js, utils.js, forecastParser.js, charts.js, forecastApi.js
 * （script の読み込み順を守ること）
 */

const STORAGE_KEY_AREA = 'weatherApp_selectedArea';

/** 直近の予報データ（週間クリック時にカード更新用） */
let lastParsed = null;
/** 週間で選択中の行インデックス（null = 実際の今日・明日を表示） */
let selectedWeeklyIndex = null;

/** カード用の1日分データに正規化（twoDays または weekly の1件） */
function toCardDay(d, isWeeklyView) {
    const weather = d.weather ?? weatherCodeToLabel(d.weatherCode);
    const titleDisplay = isWeeklyView ? d.label : `${formatDateLabel(d.date)} ${d.label}`;
    return {
        titleDisplay,
        weather,
        weatherCode: d.weatherCode,
        pop: d.pop,
        popSegments: d.popSegments,
        tempMin: d.tempMin,
        tempMax: d.tempMax,
        tempAt9am: d.tempAt9am,
    };
}

/** 表示する「今日・明日」2日分を取得（selectedWeeklyIndex があれば週間から） */
function getTwoDayData() {
    if (!lastParsed) return [];
    const { twoDays, weekly } = lastParsed;
    if (selectedWeeklyIndex != null && weekly && weekly[selectedWeeklyIndex]) {
        const d1 = toCardDay(weekly[selectedWeeklyIndex], true);
        const d2 = weekly[selectedWeeklyIndex + 1] ? toCardDay(weekly[selectedWeeklyIndex + 1], true) : null;
        return d2 ? [d1, d2] : [d1];
    }
    return twoDays.slice(0, 2).map((d) => toCardDay(d, false));
}

/** その日1枚のカードHTMLを生成（24時間気温グラフ・降水確率帯グラフ付き） */
function renderSingleCardWithChart(day) {
    if (!day) return '';
    const icon = weatherCodeToIcon(day.weatherCode);
    const chartSvg = render24hTempChartSVG(day);
    const popChartSvg = renderPopChartSVG(day);
    return `
        <div class="forecast-card">
          <div class="forecast-card-body">
            <h3 class="forecast-card-title">${escapeHtml(day.titleDisplay)}</h3>
            <p class="forecast-card-weather">
              <span class="forecast-card-icon" aria-hidden="true">${icon}</span>
              <span class="forecast-card-weather-text">${escapeHtml(day.weather)}</span>
            </p>
            <div class="forecast-card-meta">
              ${day.tempMin !== undefined && day.tempMin !== '—' ? `<span>最低 <span class="forecast-card-temp-min-value">${day.tempMin}</span>°C</span>` : ''}
              ${day.tempMax !== undefined && day.tempMax !== '—' ? `<span>最高 <span class="forecast-card-temp-max-value">${day.tempMax}</span>°C</span>` : ''}
              ${day.pop !== undefined && day.pop !== '—' ? `<span>降水 ${escapeHtml(String(day.pop))}</span>` : ''}
            </div>
            ${chartSvg}
            ${popChartSvg}
          </div>
        </div>
    `;
}

/** 今日・明日カードを再描画（週間クリック時に使用） */
function renderCardsFromSelection() {
    const twoDaysEl = document.getElementById('forecast-three-day');
    if (!twoDaysEl) return;
    const days = getTwoDayData();
    twoDaysEl.innerHTML = days.map((d) => renderSingleCardWithChart(d)).join('');
}

/** 今日・明日エリアにスケルトンカード2枚を表示（レイアウト維持） */
function renderCardsSkeleton() {
    return `
        <div class="forecast-card forecast-card-skeleton"><span class="forecast-cards-loading-spinner"></span></div>
        <div class="forecast-card forecast-card-skeleton"><span class="forecast-cards-loading-spinner"></span></div>
    `;
}

/** 週間の日付をクリックしたとき、カードを非同期でその日付ベースに更新 */
async function updateCardsByWeeklyIndex(weeklyIndex) {
    selectedWeeklyIndex = weeklyIndex;
    const twoDaysEl = document.getElementById('forecast-three-day');
    if (!twoDaysEl) return;
    twoDaysEl.innerHTML = renderCardsSkeleton();
    await new Promise((r) => setTimeout(r, 350));
    renderCardsFromSelection();
}

/**
 * 画面に予報を描画
 */
function renderForecast(parsed) {
    lastParsed = parsed;
    selectedWeeklyIndex = null;

    const { twoDays, weekly } = parsed;
    const twoDaysEl = document.getElementById('forecast-three-day');
    const weeklyEl = document.getElementById('forecast-weekly');

    if (twoDaysEl) {
        const days = getTwoDayData();
        twoDaysEl.innerHTML = days.map((d) => renderSingleCardWithChart(d)).join('');
    }

    if (weeklyEl && weekly.length > 0) {
        const todayRow = twoDays[0]
            ? { ...twoDays[0], label: `${formatDateLabel(twoDays[0].date)} 今日` }
            : null;
        const rowsForTable = todayRow ? [todayRow, ...weekly] : weekly;

        weeklyEl.innerHTML = `
      <div class="forecast-weekly-wrap">
        <table class="forecast-weekly-table">
          <thead>
            <tr><th>日付</th><th>天気</th><th>降水</th><th>最低</th><th>最高</th></tr>
          </thead>
          <tbody>
            ${rowsForTable
                .map(
                    (d, i) => {
                        const weeklyIndex = todayRow ? (i === 0 ? -1 : i - 1) : i;
                        return `
              <tr class="forecast-weekly-row" data-weekly-index="${weeklyIndex}" role="button" tabindex="0" aria-label="${escapeHtml(d.label)}の予報を表示">
                <td class="forecast-weekly-date">${escapeHtml(d.label)}</td>
                <td><span class="forecast-weekly-weather"><span aria-hidden="true">${weatherCodeToIcon(d.weatherCode)}</span> ${weatherCodeToLabel(d.weatherCode)}</span></td>
                <td>${escapeHtml(String(d.pop))}</td>
                <td>${d.tempMin ?? '—'}°C</td>
                <td>${d.tempMax ?? '—'}°C</td>
              </tr>
            `;
                    },
                )
                .join('')}
          </tbody>
        </table>
      </div>
    `;
        const tbody = weeklyEl.querySelector('tbody');
        if (tbody) {
            tbody.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-weekly-index]');
                if (tr) {
                    const idx = parseInt(tr.getAttribute('data-weekly-index'), 10);
                    if (Number.isNaN(idx)) return;
                    if (idx === -1) {
                        selectedWeeklyIndex = null;
                        renderCardsFromSelection();
                    } else {
                        updateCardsByWeeklyIndex(idx);
                    }
                }
            });
            tbody.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const tr = e.target.closest('tr[data-weekly-index]');
                if (tr) {
                    e.preventDefault();
                    const idx = parseInt(tr.getAttribute('data-weekly-index'), 10);
                    if (Number.isNaN(idx)) return;
                    if (idx === -1) {
                        selectedWeeklyIndex = null;
                        renderCardsFromSelection();
                    } else {
                        updateCardsByWeeklyIndex(idx);
                    }
                }
            });
        }
    }
}

function showLoading(show) {
    const wrap = document.getElementById('forecast-content-wrap');
    const overlay = document.getElementById('loading-overlay');
    if (wrap) wrap.classList.toggle('is-loading', show);
    if (overlay) {
        overlay.classList.toggle('is-visible', show);
        overlay.setAttribute('aria-busy', show ? 'true' : 'false');
    }
}

function showError(message) {
    const el = document.getElementById('error-message');
    if (el) {
        el.textContent = message;
        el.classList.remove('hidden');
    }
}

function hideError() {
    const el = document.getElementById('error-message');
    if (el) el.classList.add('hidden');
}

/**
 * 指定地域の予報を取得して表示（async）
 */
async function fetchAndDisplay(areaCode) {
    showLoading(true);
    hideError();
    try {
        const data = await fetchForecast(areaCode);
        const parsed = parseForecastData(data);
        renderForecast(parsed);
    } catch (err) {
        console.error(err);
        showError(err.message || '予報の取得に失敗しました');
    } finally {
        showLoading(false);
    }
}

/**
 * 初期化: 地域選択と初回取得
 */
function init() {
    const areaSelect = document.getElementById('area-select');
    if (!areaSelect) return;

    // 地域オプションを追加
    Object.entries(AREA_CODES).forEach(([code, name]) => {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = name;
        areaSelect.appendChild(opt);
    });

    // 前回選択した地域を復元
    const savedArea = localStorage.getItem(STORAGE_KEY_AREA);
    if (savedArea && Object.prototype.hasOwnProperty.call(AREA_CODES, savedArea)) {
        areaSelect.value = savedArea;
    } else {
        areaSelect.value = '130000';
    }

    areaSelect.addEventListener('change', () => {
        localStorage.setItem(STORAGE_KEY_AREA, areaSelect.value);
        fetchAndDisplay(areaSelect.value);
    });

    const refreshBtn = document.getElementById('btn-refresh');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            fetchAndDisplay(areaSelect.value);
        });
    }

    // 初回表示（保存済みまたは東京都）
    fetchAndDisplay(areaSelect.value);
}

document.addEventListener('DOMContentLoaded', init);
