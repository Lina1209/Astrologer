const finiteOrNull = value => value === null || Number.isFinite(value);

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}
const REQUIRED_SETTINGS = ["dateLocal","timeLocal","timeZone","utcOffset","daylightSaving","latitudeDeg","longitudeDeg","zodiac","ayanamsha","center","houseSystem","nodeType","apogeeType","deltaTSource"];

function validatePosition(name, position, errors) {
  if (!position || typeof position !== "object" || Array.isArray(position)) {
    errors.push("positions." + name + " должен быть объектом."); return;
  }
  for (const field of ["longitudeDeg","latitudeDeg","longitudeSpeedDegPerDay"]) {
    if (!finiteOrNull(position[field])) errors.push("positions." + name + "." + field + " должен быть числом или null.");
  }
  if (Number.isFinite(position.longitudeDeg) && (position.longitudeDeg < 0 || position.longitudeDeg >= 360)) errors.push("Долгота " + name + " вне диапазона [0, 360).");
  if (Number.isFinite(position.latitudeDeg) && Math.abs(position.latitudeDeg) > 90) errors.push("Широта " + name + " вне диапазона [−90, 90].");
}

export function validateGermesReference(document) {
  const errors = [];
  if (!document || typeof document !== "object" || Array.isArray(document)) return Object.freeze({valid:false,errors:Object.freeze(["Документ должен быть JSON-объектом."])});
  if (document.schemaVersion !== 1) errors.push("Ожидается schemaVersion 1.");
  if (document.reference?.software !== "GERMES" || document.reference?.version !== "2.43") errors.push("Эталон должен быть явно помечен как GERMES 2.43.");
  if (!document.reference?.sourceFile || !document.reference?.capturedAt) errors.push("Укажите исходный файл GERMES и дату снятия значений.");
  if (!document.settings || typeof document.settings !== "object") errors.push("Отсутствует блок settings.");
  else {
    for (const field of REQUIRED_SETTINGS) if (!(field in document.settings)) errors.push("Отсутствует settings." + field + ".");
    for (const field of ["latitudeDeg","longitudeDeg"]) if (document.settings[field] !== null && !Number.isFinite(document.settings[field])) errors.push("settings." + field + " должен быть числом или null.");
    if (Number.isFinite(document.settings.latitudeDeg) && Math.abs(document.settings.latitudeDeg) > 90) errors.push("Широта GERMES вне диапазона.");
    if (Number.isFinite(document.settings.longitudeDeg) && Math.abs(document.settings.longitudeDeg) > 180) errors.push("Долгота GERMES вне диапазона.");
  }
  if (!document.epochs || typeof document.epochs !== "object") errors.push("Отсутствует блок epochs.");
  else for (const field of ["jdUT","jdTT"]) if (!finiteOrNull(document.epochs[field])) errors.push("epochs." + field + " должен быть числом или null.");
  if (!document.positions || typeof document.positions !== "object" || Array.isArray(document.positions)) errors.push("Блок positions должен быть объектом.");
  else {
    if (!Object.keys(document.positions).length) errors.push("Нет объектов GERMES.");
    for (const [name,position] of Object.entries(document.positions)) validatePosition(name,position,errors);
  }
  if (!document.angles || typeof document.angles !== "object") errors.push("Отсутствует блок angles.");
  else {
    for (const field of ["ascendantDeg","midheavenDeg","vertexDeg","armcDeg"]) {
      const value=document.angles[field];
      if (!finiteOrNull(value)) errors.push("angles." + field + " должен быть числом или null.");
      if (Number.isFinite(value) && (value < 0 || value >= 360)) errors.push("angles." + field + " вне диапазона [0, 360).");
    }
    const cusps=document.angles.houseCuspsDeg;
    if (!Array.isArray(cusps) || ![0,12].includes(cusps.length)) errors.push("angles.houseCuspsDeg должен содержать 12 куспидов или быть пустым массивом.");
    else if (cusps.some(v=>!finiteOrNull(v)||(Number.isFinite(v)&&(v<0||v>=360)))) errors.push("Куспиды должны быть углами [0, 360) или null.");
  }
  return Object.freeze({valid:errors.length===0,errors:Object.freeze(errors)});
}

export function parseGermesReferenceJSON(source) {
  if (typeof source !== "string" || !source.trim()) throw new TypeError("Файл эталона GERMES пуст.");
  let document;
  try { document=JSON.parse(source); }
  catch { throw new SyntaxError("Не удалось прочитать JSON. Используйте заполненный шаблон GERMES 2.43."); }
  const validation=validateGermesReference(document);
  if (!validation.valid) throw new TypeError("Эталон GERMES не прошёл проверку:\n• "+validation.errors.join("\n• "));
  const values=Object.values(document.positions).flatMap(p=>[p.longitudeDeg,p.latitudeDeg,p.longitudeSpeedDegPerDay]);
  const angles=[document.angles.ascendantDeg,document.angles.midheavenDeg,document.angles.vertexDeg,document.angles.armcDeg,...document.angles.houseCuspsDeg];
  const populatedValues=[...values,...angles].filter(Number.isFinite).length;
  if (!populatedValues) throw new TypeError("Загружен пустой шаблон. Заполните его реальными значениями из GERMES 2.43.");
  return Object.freeze({
    document:deepFreeze(document),validation,populatedValues,
    missingValues:values.length+angles.length-populatedValues,
    provenance:Object.freeze({software:"GERMES",version:"2.43",sourceFile:document.reference.sourceFile,capturedAt:document.reference.capturedAt})
  });
}
