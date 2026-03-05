/**
 * 気象庁API 予報取得
 * https://www.jma.go.jp/bosai/forecast/
 */

const JMA_FORECAST_URL = 'https://www.jma.go.jp/bosai/forecast/data/forecast';

/**
 * 気象庁APIから予報JSONを取得（async/await）
 * @param {string} areaCode - 地域コード（例: 130000）
 * @returns {Promise<Array>} 予報データ配列
 */
async function fetchForecast(areaCode) {
    const url = `${JMA_FORECAST_URL}/${areaCode}.json`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`取得に失敗しました: ${response.status}`);
    }
    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) {
        throw new Error('予報データがありません');
    }
    return data;
}

window.JMA_FORECAST_URL = JMA_FORECAST_URL;
window.fetchForecast = fetchForecast;
