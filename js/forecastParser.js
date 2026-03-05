/**
 * 気象庁APIレスポンスのパース（今日・明日・週間）
 * formatDateLabel は utils.js に依存（先に読み込むこと）
 */

/**
 * APIレスポンスをパースして表示用オブジェクトに変換
 * @param {Array} data - fetchForecast の戻り値
 * @returns {{ reportDatetime: string, twoDays: Array, weekly: Array }}
 */
function parseForecastData(data) {
    const [twoDayBlock, weeklyBlock] = data;

    const reportDatetime = twoDayBlock.reportDatetime || '';

    // 今日・明日のみ（明後日は週間予報で表示）
    const ts0 = twoDayBlock.timeSeries[0];
    const area0 = ts0.areas[0];
    const timeDefines3 = ts0.timeDefines || [];

    const twoDays = timeDefines3.slice(0, 2).map((dateStr, i) => ({
        date: dateStr,
        label: ['今日', '明日'][i],
        weather: area0.weathers?.[i] ?? '—',
        weatherCode: area0.weatherCodes?.[i] ?? '',
    }));

    // 降水確率（data[0].timeSeries[1]）- 6時間単位（今日4本＋明日4本で8要素のときは全て取得）
    const ts1 = twoDayBlock.timeSeries[1];
    if (ts1?.areas?.[0]?.pops) {
        const pops = ts1.areas[0].pops;
        const toNum = (v) => (v !== '' && v != null ? Number(v) : 0);
        if (pops.length >= 8) {
            twoDays[0].pop = pops[0] ?? pops[1] ?? pops[2] ?? pops[3] ?? '—';
            twoDays[0].popSegments = [toNum(pops[0]), toNum(pops[1]), toNum(pops[2]), toNum(pops[3])];
            twoDays[1].pop = pops[4] ?? pops[5] ?? pops[6] ?? pops[7] ?? '—';
            twoDays[1].popSegments = [toNum(pops[4]), toNum(pops[5]), toNum(pops[6]), toNum(pops[7])];
        } else {
            twoDays[0].pop = pops[0] ?? pops[1] ?? '—';
            twoDays[0].popSegments = [0, 0, toNum(pops[0]), toNum(pops[1])];
            twoDays[1].pop = pops[2] ?? pops[3] ?? '—';
            twoDays[1].popSegments = [toNum(pops[2]), toNum(pops[3]), toNum(pops[4]), toNum(pops[5])];
        }
    }

    // 気温（data[0].timeSeries[2]）
    const ts2 = twoDayBlock.timeSeries[2];
    if (ts2?.areas?.[0]) {
        const temps = ts2.areas[0].temps || [];
        if (temps[0] !== undefined && temps[0] !== '') twoDays[0].tempAt9am = temps[0];
        if (temps[1] !== undefined && temps[1] !== '') twoDays[0].tempMin = temps[1];
        if (temps[2] !== undefined && temps[2] !== '') twoDays[1].tempMin = temps[2];
        if (temps[3] !== undefined && temps[3] !== '') twoDays[1].tempMax = temps[3];
    }

    // 週間予報（data[1]）
    const weekly = [];
    if (weeklyBlock?.timeSeries?.[0]) {
        const wTs0 = weeklyBlock.timeSeries[0];
        const wArea = wTs0.areas[0];
        const wDates = wTs0.timeDefines || [];
        const wCodes = wArea.weatherCodes || [];
        const wPops = wArea.pops || [];

        let tempsMin = [];
        let tempsMax = [];
        if (weeklyBlock.timeSeries[1]?.areas?.[0]) {
            tempsMin = weeklyBlock.timeSeries[1].areas[0].tempsMin || [];
            tempsMax = weeklyBlock.timeSeries[1].areas[0].tempsMax || [];
        }

        for (let i = 0; i < wDates.length; i++) {
            const p = wPops[i];
            const popNum = p !== '' && p != null ? Number(p) : 0;
            weekly.push({
                date: wDates[i],
                label: formatDateLabel(wDates[i]),
                weatherCode: wCodes[i] ?? '',
                pop: p !== '' && p != null ? p + '%' : '—',
                popSegments: [popNum, popNum, popNum, popNum],
                tempMin: tempsMin[i] ?? '—',
                tempMax: tempsMax[i] ?? '—',
            });
        }
    }

    return { reportDatetime, twoDays, weekly };
}

window.parseForecastData = parseForecastData;
