# Import real GERMES 2.43 control data

src/germes-reference-import.js validates a populated JSON snapshot using the project's reference schema. It records source filename, capture timestamp, version, settings, epochs, positions, angles and house cusps. Blank templates and malformed values are rejected.

## Preparing a control snapshot
1. In GERMES 2.43, open a chart and record exact local date/time, time zone/UTC offset, coordinates, zodiac, center, house system, node and apogee settings.
2. Copy position and house data from GERMES tables. The official feature list documents copying tables in tabular form and saving CSV/HTML.
3. Fill tests/fixtures/germes-2.43-reference.template.json only with values actually displayed by GERMES. Record source filename and capture time.
4. Do not round values beyond the precision displayed by GERMES.

The browser now includes a conservative tabular preview for CSV, TSV and HTML exports. It preserves cell text, supports quoted delimited fields and multiple HTML tables, and deliberately does not guess column meaning, units, zodiac sign encoding, or angle notation. The preview is not yet a normalized GERMES chart importer and cannot be used for numeric comparison by itself. A real sample export is still required to establish the exact GERMES 2.43 column conventions and safely add column mapping/conversion. The parser deliberately does not guess proprietary .gdb/.dat formats. The official site states that GERMES Lite excludes forecast charts (progressions, directions, returns), while other basic functions correspond to the full edition.

No real GERMES reference chart is committed yet. The checked-in JSON file is a blank template, not reference data.


## Numeric comparison coverage

The comparison module reports missing numeric fields explicitly in `missingNumericValues`, including whether a value is absent from the reference, the observed chart, or both. `numericCoverage.complete` is false when any numeric field or whole object is missing. A missing latitude, speed, angle or cusp is never treated as zero and is not silently included in residual statistics. `unmatchedPositions` separately identifies objects present in only one dataset. A chart must also pass the settings and UT/TT metadata compatibility gate before its residuals can be interpreted as a like-for-like comparison.


## Сверка с реально рассчитанной картой в приложении

После загрузки заполненного JSON-эталона постройте натальную карту или карту момента с точным временем и нажмите «Сравнить с последней рассчитанной картой». Приложение формирует второй нормализованный набор непосредственно из результата своего расчёта Swiss Ephemeris: положения тел, геоцентрические координаты, скорости, углы, куспиды и UT/TT Julian Day. Значения эталона не используются для заполнения результата приложения.

Часовой пояс и UTC-смещение определяются на дату расчёта. Для фиксированного UTC-смещения DST считается выключенным. При IANA-зоне сезонный признак определяется сравнением смещения момента с сезонными смещениями этого года; исторические изменения часовых правил следует отдельно сверять с исходным экспортом.

В приложении одновременно рассчитываются средний и истинный узлы, а также средний и истинный апогей. Поэтому эталон с выбором одного из этих вариантов может сопоставляться с рассчитанным набором обоих вариантов; это не означает, что один вариант подменяет другой. Система домов берётся из реально использованного кода Swiss Ephemeris.

Отчёт показывает медиану, 95-й процентиль и максимальный абсолютный остаток. Для углов и долгот остатки переводятся в угловые секунды; для скоростей остаются в градусах в сутки. Если настройки, эпохи или полнота численных данных не совпадают, интерфейс явно предупреждает: такие остатки нельзя трактовать как чистую оценку точности эфемерид. Табличные CSV/TSV/HTML-файлы по-прежнему только просматриваются: автоматическое извлечение колонок из них не выполняется без реального образца GERMES 2.43.


The live comparison recognizes common English and Russian labels for the major planets and several standard bodies (for example `Sun`/`Солнце`, `Moon`/`Луна`, `Chiron`/`Хирон`). Unknown labels are preserved literally rather than guessed. If two labels in one dataset resolve to the same canonical body, comparison stops and reports the duplicate. For tropical charts, an absent ayanamsha and the explicit value `none` are treated as equivalent because ayanamsha is not applied to the tropical zodiac.


## Ручное преобразование табличного экспорта

В интерфейсе после загрузки CSV, TSV или HTML можно выбрать таблицу и вручную указать столбцы: название объекта, эклиптическая долгота, широта и скорость долготы. Первая строка может быть отключена, если в таблице нет заголовков. Для углов можно явно выбрать десятичные градусы либо запись градусы/минуты/секунды. Десятичная запятая поддерживается. Значения с названиями знаков (например, `12° Aries`) не преобразуются: нужен абсолютный зодиакальный градус, чтобы не угадывать долготу.

Строки с названиями ASC/Ascendant/Асцендент, MC/Midheaven/Середина неба, Vertex/Вертекс, ARMC/RAMC и House/Дом/Куспид 1–12 направляются в углы и куспиды. Другие названия сохраняются как имена объектов. Никакие колонки не выбираются автоматически по их заголовку; пользователь подтверждает каждое назначение. Если в таблице есть несколько таблиц, сначала выбирается нужная.

Кнопка формирует JSON-черновик и скачивает его. В нём уже находятся распознанные строки объектов, углы и найденные куспиды, но параметры карты и эпохи намеренно оставлены незаполненными. Перед загрузкой черновика в поле JSON-эталона необходимо вручную заполнить по GERMES: локальные дату/время, IANA-зону или точное UTC-смещение, координаты, зодиак, аянамшу (если применима), центр, систему домов, тип узла и апогея, источник Delta-T, а также JD UT и JD TT. Если экспорт GERMES не содержит широты или скорости, эти поля остаются null и сравнение честно отметит неполное численное покрытие.

Это ручное сопоставление, а не универсальное распознавание любого макета GERMES. Экспорт с отдельными таблицами для долгот, широт и скоростей, колонками «знак + градус», или нестандартной структурой требует отдельного явного сопоставления; приложение не соединяет такие таблицы и не реконструирует абсолютные долготы автоматически. Перед интерпретацией статистики проверьте несколько значений в сформированном JSON против исходного окна GERMES.
