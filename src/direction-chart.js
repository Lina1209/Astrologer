function escapeSvg(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

/**
 * Polar diagnostic chart for calculated primary-direction arcs.
 * Each ray is an actual directional arc (0–360°), not a natal longitude.
 */
export function renderDirectionalArcChart(items, {
  title = "Карта направленных дуг",
  maxItems = 36,
  includeLegend = true
} = {}) {
  if (!Array.isArray(items)) throw new TypeError("Для карты нужен массив рассчитанных направлений.");
  const valid = items.filter(item => Number.isFinite(item.directionalArc ?? item.arc) &&
    (item.directionalArc ?? item.arc) >= -180 && (item.directionalArc ?? item.arc) < 360);
  const shown = valid.slice(0, maxItems);
  const size = 520, center = size / 2, radius = 190;
  const point = degrees => {
    const angle = (degrees - 90) * Math.PI / 180;
    return [center + radius * Math.cos(angle), center + radius * Math.sin(angle)];
  };
  // The arc is encoded as an angular bearing; concentric degree rings would
  // incorrectly imply that arc magnitude is also a radial distance.
  const scale = '<circle cx="'+center+'" cy="'+center+'" r="'+radius+'" fill="none" stroke="currentColor" stroke-opacity=".35"/>';
  const axes = [0,90,180,270].map(degree => {
    const [x,y] = point(degree);
    return '<line x1="'+center+'" y1="'+center+'" x2="'+x+'" y2="'+y+'" stroke="currentColor" stroke-opacity=".3"/>' +
      '<text x="'+(center+(x-center)*1.12)+'" y="'+(center+(y-center)*1.12+4)+'" text-anchor="middle" font-size="12" fill="currentColor">'+degree+'°</text>';
  }).join("");
  const rays = shown.map((item,index) => {
    const value = item.directionalArc ?? item.arc;
    const [x,y] = point(((value % 360) + 360) % 360);
    const label = [item.promissor || item.movingPoint || "Промиссор",
      item.aspect ? item.aspect+" "+(item.aspectSide || "") : "",
      item.significator || item.target || "", item.motion || ""].filter(Boolean).join(" · ");
    const offset = (index % 3 - 1) * 8;
    return '<g><line x1="'+center+'" y1="'+center+'" x2="'+x+'" y2="'+y+'" stroke="hsl('+(index*47%360)+' 58% 48%)" stroke-width="2" stroke-opacity=".8"/>' +
      '<circle cx="'+x+'" cy="'+y+'" r="4" fill="currentColor"/>' +
      '<title>'+escapeSvg(label)+' — '+value.toFixed(5)+'°</title></g>';
  }).join("");
  const legend = includeLegend ? shown.map((item,index) => {
    const value = item.directionalArc ?? item.arc;
    const label = [item.promissor || item.movingPoint || "Промиссор",
      item.aspect ? item.aspect+" "+(item.aspectSide || "") : "",
      item.significator || item.target || "", item.motion || ""].filter(Boolean).join(" → ");
    const details = [
      item.motion ? "Движение: " + item.motion : "",
      Number.isFinite(item.ageYears) ? "Возраст: " + item.ageYears.toFixed(3) + " лет" : "",
      item.date ? "Дата: " + String(item.date).slice(0,10) : "",
      Number.isInteger(item.quadrant) ? "Квадрант: " + item.quadrant : "",
      item.selectedSemiArc ? "Полу́дуга: " + item.selectedSemiArc : "",
      item.coordinate ? "Координата: " + item.coordinate : ""
    ].filter(Boolean).join(" · ");
    const explanation = item.interpretation || item.explanation || item.text || [
      "Расчётная пара: "+(item.promissor || item.movingPoint || "промиссор")+" направляется к "+(item.significator || item.target || "сигнификатору")+".",
      item.aspect ? "Аспектная цель: "+item.aspect+" "+(item.aspectSide || "")+"." : "",
      "Знаковая направленная дуга: "+value.toFixed(5)+"°; это величина данного метода, а не эклиптическая долгота объекта.",
      Number.isFinite(item.ageYears) ? "Возраст по выбранному ключу перевода дуги: "+item.ageYears.toFixed(3)+" года." : "",
      item.date ? "Расчётная дата по этой дуге: "+String(item.date).slice(0,10)+"." : "",
      Number.isInteger(item.quadrant) ? "Квадрант неподвижной геометрии: "+item.quadrant+"." : "",
      item.selectedSemiArc ? "Для движущейся точки выбрана "+item.selectedSemiArc+" полу́дуга." : "",
      item.coordinate ? "Использованная координатная конвенция: "+item.coordinate+"." : ""
    ].filter(Boolean).join(" ");
    return '<li><strong>'+(index+1)+'. '+escapeSvg(label)+'</strong> — '+value.toFixed(5)+'°' +
      (details ? '<p class="hint">'+escapeSvg(details)+'</p>' : '') +
      '<p>'+escapeSvg(explanation)+'</p></li>';
  }).join("") : "";
  return '<section class="direction-arc-chart"><h4>'+escapeSvg(title)+'</h4>' +
    '<p class="hint">Полярная диаграмма рассчитанных направленных дуг. Угол луча показывает величину направленной дуги по кругу; радиус условный и не кодирует величину. Подпись сохраняет исходный знак (в том числе обратное направление); это не эклиптическая долгота.</p>' +
    '<div style="max-width:560px;margin:0 auto"><svg viewBox="0 0 '+size+' '+size+'" role="img" aria-label="'+escapeSvg(title)+'" style="width:100%;height:auto;color:var(--text)">' +
    scale+axes+rays+'<circle cx="'+center+'" cy="'+center+'" r="3" fill="currentColor"/></svg></div>' +
    (includeLegend ? '<ol>'+legend+'</ol>' : '') +
    (valid.length>shown.length?'<p class="hint">Показаны '+shown.length+' из '+valid.length+' рассчитанных дуг.</p>':"")+
    (valid.length===0?'<p class="notice">Нет поддержанных числовых дуг для построения карты.</p>':"")+
    '</section>';
}
