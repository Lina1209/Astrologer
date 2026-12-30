function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
const fmt=value=>Number.isFinite(value)?value.toFixed(5).replace(".",",")+"°":"—";

/** Draws a pair-specific horizon-crossing diagram using the calculated arc parts. */
export function renderPlacidianTemporalHourChart(item){
 if(!item||item.status!=="ok"||!Number.isFinite(item.arcToHorizon)||!Number.isFinite(item.arcFromHorizon)||!Number.isFinite(item.directionalArcMagnitude)||item.directionalArcMagnitude<=0)
  throw new TypeError("Для схемы нужна поддержанная рассчитанная пара временных часов.");
 const width=520,left=24,right=496,y=58,split=left+(right-left)*item.arcToHorizon/item.directionalArcMagnitude;
 const title=esc(item.promissor+" → "+item.significator);
 const svg='<svg viewBox="0 0 520 116" role="img" aria-label="Схема пересечения горизонта: '+title+'" style="width:100%;height:auto;color:var(--text)">'+
 '<line x1="'+left+'" y1="'+y+'" x2="'+right+'" y2="'+y+'" stroke="currentColor" stroke-opacity=".18" stroke-width="8" stroke-linecap="round"/>'+
 '<line x1="'+left+'" y1="'+y+'" x2="'+split+'" y2="'+y+'" stroke="#3578b8" stroke-width="8" stroke-linecap="round"/>'+
 '<line x1="'+split+'" y1="'+y+'" x2="'+right+'" y2="'+y+'" stroke="#b07836" stroke-width="8" stroke-linecap="round"/>'+
 '<line x1="'+split+'" y1="18" x2="'+split+'" y2="91" stroke="currentColor" stroke-dasharray="3 3" opacity=".7"/>'+
 '<circle cx="'+left+'" cy="'+y+'" r="5" fill="currentColor"/><circle cx="'+right+'" cy="'+y+'" r="5" fill="currentColor"/>'+
 '<text x="'+left+'" y="15" font-size="11" fill="currentColor">Старт · '+esc(item.promissorSide==="day"?"день":"ночь")+'</text>'+
 '<text x="'+split+'" y="106" text-anchor="middle" font-size="11" fill="currentColor">Горизонт</text>'+
 '<text x="'+right+'" y="15" text-anchor="end" font-size="11" fill="currentColor">Цель · '+esc(item.significatorSide==="day"?"день":"ночь")+'</text>'+
 '<text x="'+((left+split)/2)+'" y="43" text-anchor="middle" font-size="11" fill="currentColor">'+fmt(item.arcToHorizon)+'</text>'+
 '<text x="'+((split+right)/2)+'" y="43" text-anchor="middle" font-size="11" fill="currentColor">'+fmt(item.arcFromHorizon)+'</text></svg>';
 const rows=item.interpretation.rows.map(row=>'<tr><td>'+esc(row.label)+'</td><td>'+esc(row.formattedValue)+'°</td><td>'+esc(row.formula)+'</td></tr>').join("");
 const pointSummary=(label,p)=>'<p class="hint"><strong>'+label+':</strong> '+esc(p.name)+' · '+(p.side==="day"?"над горизонтом":"под горизонтом")+' · высота '+fmt(p.altitude)+' · RA '+fmt(p.rightAscension)+' · склонение '+fmt(p.declination)+' · полу́дуга '+fmt(p.semiArc)+' · MD '+fmt(p.meridianDistance)+'</p>';
 return '<article class="temporal-hour-card"><h4>'+title+'</h4>'+svg+
 pointSummary("Промиссор",item.promissorSpeculum)+pointSummary("Сигнификатор",item.significatorSpeculum)+
 '<p><strong>Итоговая величина: '+fmt(item.directionalArcMagnitude)+'</strong></p>'+
 '<div style="overflow:auto"><table style="width:100%;font-size:13px"><thead><tr><th>Показатель</th><th>Значение</th><th>Формула</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
 '<p class="hint">'+esc(item.interpretation.conclusion)+'</p><p class="hint">'+esc(item.interpretation.limitations)+'</p></article>';
}
