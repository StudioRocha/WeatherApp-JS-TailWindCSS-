/**
 * 気温・降水確率のグラフ用SVG生成
 * 1日分のデータから24h気温ポイント・折れ線・帯グラフを生成
 */

/**
 * 1日分の24時間気温ポイントを生成（0〜23時）
 * 気象庁APIは数点のみのため、最低・9時・最高から補間して24点を生成
 * @param {{ tempMin?: string|number, tempMax?: string|number, tempAt9am?: string|number }} day
 * @returns {Array<{ hour: number, temp: number }>}
 */
function build24hTempPoints(day) {
    const toNum = (v) => (v !== undefined && v !== '' && v !== '—' ? Number(v) : null);
    const min = toNum(day.tempMin);
    const max = toNum(day.tempMax);
    const at9 = toNum(day.tempAt9am);
    const fallbackMax = at9 != null ? at9 + 3 : (min != null ? min + 5 : 15);
    const lo = min != null ? min : 10;
    const hi = max != null ? max : fallbackMax;
    const t9 = at9 != null ? at9 : (lo + hi) / 2;

    const keyHours = [
        [0, lo],
        [5, lo],
        [9, t9],
        [14, hi],
        [18, (t9 + lo) / 2],
        [24, lo],
    ];
    const points = [];
    for (let h = 0; h < 24; h++) {
        let t = lo;
        for (let i = 0; i < keyHours.length - 1; i++) {
            const [h0, t0] = keyHours[i];
            const [h1, t1] = keyHours[i + 1];
            if (h >= h0 && h <= h1) {
                const r = (h - h0) / (h1 - h0);
                t = t0 + (t1 - t0) * r;
                break;
            }
        }
        points.push({ hour: h, temp: t });
    }
    return points;
}

/**
 * 24時間気温の折れ線グラフ用SVGを生成
 * @param {{ tempMin?: string|number, tempMax?: string|number, tempAt9am?: string|number }} day
 * @returns {string} SVGを含むHTML文字列
 */
function render24hTempChartSVG(day) {
    const points = build24hTempPoints(day);
    if (points.length === 0) return '';

    const width = 280;
    const height = 100;
    const pad = { top: 20, right: 8, bottom: 24, left: 28 };
    const minT = Math.min(...points.map((p) => p.temp));
    const maxT = Math.max(...points.map((p) => p.temp));
    const rangeT = maxT - minT || 1;
    const scaleT = (t) => pad.top + (height - pad.top - pad.bottom) * (1 - (t - minT) / rangeT);
    const scaleH = (h) => pad.left + (h / 23) * (width - pad.left - pad.right);

    const pathD = points
        .map((p) => `${scaleH(p.hour)},${scaleT(p.temp)}`)
        .join(' ');
    const yAxis = [minT, Math.round((minT + maxT) / 2), maxT];

    return `
      <figure class="temp-chart-figure" aria-label="24時間の気温推移">
        <p class="chart-caption">気温推移</p>
        <svg class="temp-chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img">
          <title>0時〜24時の気温（補間）</title>
          <g class="temp-chart-y-axis">
            ${yAxis.map((t) => `<text x="${pad.left - 4}" y="${scaleT(t) + 3}" text-anchor="end">${Math.round(t)}°</text>`).join('')}
          </g>
          <line class="temp-chart-grid-line" x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${height - pad.bottom}"/>
          <line class="temp-chart-grid-line" x1="${pad.left}" y1="${height - pad.bottom}" x2="${width - pad.right}" y2="${height - pad.bottom}"/>
          <polyline class="temp-chart-polyline" points="${pathD}"/>
          <g class="temp-chart-labels">
            ${points.filter((p) => p.hour % 4 === 0 && p.hour > 0).map((p) => `<text x="${scaleH(p.hour)}" y="${scaleT(p.temp) - 4}">${Math.round(p.temp)}°</text>`).join('')}
          </g>
          <g class="temp-chart-x-labels">
            <text x="${scaleH(0)}" y="${height - 4}">0</text>
            <text x="${scaleH(6)}" y="${height - 4}">6</text>
            <text x="${scaleH(12)}" y="${height - 4}">12</text>
            <text x="${scaleH(18)}" y="${height - 4}">18</text>
            <text x="${scaleH(23)}" y="${height - 4}">24</text>
          </g>
        </svg>
        <figcaption class="temp-chart-figcaption">0時から24時までの気温の推移（最低${minT}°C、最高${maxT}°C付近で補間）</figcaption>
      </figure>
    `;
}

/**
 * 降水確率の帯グラフ用SVGを生成（0-6, 6-12, 12-18, 18-24の4帯）
 * @param {{ popSegments?: number[] }} day - popSegments が長さ4の配列であること
 * @returns {string} SVGを含むHTML文字列
 */
function renderPopChartSVG(day) {
    const segs = day.popSegments;
    if (!segs || segs.length !== 4) return '';

    const width = 280;
    const height = 56;
    const pad = { top: 4, right: 8, bottom: 20, left: 8 };
    const barHeight = 12;
    const gap = 6;
    const labels = ['0時-6時', '6時-12時', '12時-18時', '18時-24時'];
    const maxW = (width - pad.left - pad.right - gap * 3) / 4;

    const bars = segs
        .map((pct, i) => {
            const x = pad.left + i * (maxW + gap);
            const fillW = (Math.min(100, Math.max(0, Number(pct))) / 100) * maxW;
            return `<g>
              <rect class="pop-chart-bar-bg" x="${x}" y="${pad.top}" width="${maxW}" height="${barHeight}" rx="2"/>
              <rect class="pop-chart-bar-fill" x="${x}" y="${pad.top}" width="${fillW}" height="${barHeight}" rx="2"/>
              <text class="pop-chart-time-label" x="${x + maxW / 2}" y="${height - 4}">${labels[i]}</text>
              <text class="pop-chart-pct" x="${x + maxW / 2}" y="${pad.top + barHeight / 2 + 3}">${pct}%</text>
            </g>`;
        })
        .join('');

    return `
      <figure class="pop-chart-figure" aria-label="時間帯別降水確率">
        <p class="chart-caption">降水確率推移</p>
        <svg class="pop-chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img">
          <title>0-6時、6-12時、12-18時、18-24時の降水確率</title>
          ${bars}
        </svg>
        <figcaption class="pop-chart-figcaption">時間帯別降水確率（0時-6時${segs[0]}%、6時-12時${segs[1]}%、12時-18時${segs[2]}%、18時-24時${segs[3]}%）</figcaption>
      </figure>
    `;
}

window.build24hTempPoints = build24hTempPoints;
window.render24hTempChartSVG = render24hTempChartSVG;
window.renderPopChartSVG = renderPopChartSVG;
