/**
 * 共通ユーティリティ（天気予報アプリ用）
 */

/**
 * 日付文字列を表示用ラベルに変換（例: 3/5(木)）
 * @param {string} isoStr - ISO日付文字列
 * @returns {string}
 */
function formatDateLabel(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const week = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
    return `${m}/${day}(${week})`;
}

/**
 * HTMLエスケープ（XSS対策）
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
    if (str == null) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

window.formatDateLabel = formatDateLabel;
window.escapeHtml = escapeHtml;
