# Placidus research: coordinate and temporal conventions

This note records the conventions used by the research modules. It is not a claim that the current code is a complete Placidus house or primary-direction implementation.

## Coordinate conventions

- Ecliptic longitude is measured eastward from 0° Aries and normalized to [0°, 360°).
- Ecliptic latitude is positive north of the ecliptic.
- Right ascension is normalized to [0°, 360°); declination is positive north of the celestial equator.
- Local sidereal time and right ascension must use the same angular convention and epoch/equinox. The chart-angle module now uses Greenwich Apparent Sidereal Time (GAST) plus east-positive longitude, together with true obliquity of date from Astronomy Engine. Research solvers that accept LST/obliquity as arguments remain frame-agnostic; callers must supply a consistent pair.
- Signed hour angle is H = LST − RA, normalized to (−180°, +180°]. Negative values are east of the meridian; positive values are west.
- Geographic latitude is positive north.

## Local horizon frame

For geographic latitude φ, declination δ and hour angle H, the local components used by the implementation are:

- east = −cos(δ) sin(H)
- north = sin(δ) cos(φ) − cos(δ) cos(H) sin(φ)
- up = sin(δ) sin(φ) + cos(δ) cos(H) cos(φ)

Altitude is asin(up). Azimuth is measured clockwise from north through east using atan2(east, north). Azimuth is undefined at the zenith/nadir and is returned as null.

## Semi-arcs and temporal fractions

For a non-circumpolar object:

- Ascensional difference AD = asin(tan(φ) tan(δ)).
- Diurnal semi-arc D = 90° + AD.
- Nocturnal semi-arc N = 90° − AD.
- D + N = 180°.
- Rising and setting hour angles are −D and +D.

The normalized diurnal fraction runs from 0 at rising to 1 at setting; the upper meridian is 0.5. The normalized nocturnal fraction runs from 0 at setting, through 0.5 at lower culmination, to 1 at rising. The signed hour angle is normalized to (−180°, +180°], so the lower culmination is represented by +180°. Exact horizon-grazing cases, where one semi-arc collapses to zero, are returned as `grazing` and have no temporal fraction.

## Intermediate cusp targets in this research solver

- House 11: diurnal fraction 1/3.
- House 12: diurnal fraction 1/6.
- House 5: nocturnal fraction 1/3.
- House 6: nocturnal fraction 1/6.

Cusps 2, 3, 5, 6, 11 and 12 are solved independently from their temporal fractions and correct quadrants. Cusps 8 and 9 are derived as exact antipodes of 2 and 3; the other opposite pairs are 5/11 and 6/12. The Ascendant/Descendant and MC/IC come from the separately validated angle calculation.

## What this convention does not define

A full primary-direction system additionally needs an explicit, sourced convention for position circles, promissor and significator selection, direct/converse motion, mundane versus zodiacal direction, latitude treatment, and conversion of direction arcs to time. The current meridian-only module is not that system. No primary-direction algorithm should be inferred from the temporal-fraction solver alone.

## Validation status

The automated suite checks algebraic controls, spherical-coordinate transforms, root residuals, antipodal symmetry, all twelve assembled houses, and broad latitude/LST grids. External numerical controls include Astrodienst's published Swiss Ephemeris Placidus table (house 11 at 20°N and 45°N) and five ERFA reference charts spanning both hemispheres through 60° latitude. These remain a limited sample: polar and near-polar behavior, additional professional chart vectors, and end-to-end birth-data integration still require validation before enabling Placidus in the user interface.


## Дополнительная независимая сверка Placidus по ERFA

В `tests/fixtures/placidus-erfa-controls.json` сохранены пять опубликованных контрольных карт из conformance suite `zodiacs-org/engine` (commit cabe0e15cc2650e47d46419ff72ec180a14979e5): широты 45°N, 45°S, 15°S, 15°N и 60°N. Источник рассчитывает GAST и истинную наклонность по ERFA 2.0.1 (IAU 2006/2000A), а промежуточные куспиды — независимым решением определения Placidus. Исходные данные `conformance/` имеют лицензию CC0 1.0.

Тест сравнивает шесть независимо решаемых промежуточных куспидов (2, 3, 5, 6, 11 и 12) и две противоположные точки (8 и 9): всего 40 значений. Отдельный тест собирает полные 12 домов вместе с четырьмя углами. Для углового кадра используется GAST и истинная наклонность Astronomy Engine; время UT1 передаётся через Date как UTC, поэтому остаётся субсекундная разница UT1−UTC и небольшая разница моделей нутации. Максимальный остаток в 20 сравнениях составил 0.0971″. Допуск установлен в 0.5″ — примерно в пять раз больше наблюдавшегося максимума и строже исходного допуска контрольного набора (1″). Кейс на широте 66° исключён, поскольку текущий решатель документирован для строго меньших широт. Полная сборка 12 домов проверяется на тех же пяти контрольных картах (60 значений с четырьмя углами); это расширяет валидацию, но не заменяет проверку полярных и вырожденных случаев и не разрешает автоматически включать Placidus в UI.

Источник: https://github.com/zodiacs-org/engine/blob/cabe0e15cc2650e47d46419ff72ec180a14979e5/conformance/vectors/0.2.0/L2-houses-angles.json и https://github.com/zodiacs-org/engine/blob/cabe0e15cc2650e47d46419ff72ec180a14979e5/conformance/arbiters/l2/README.md.


## Граница проверки полной системы домов

Куспиды 2 и 3 теперь независимо решаются на восточной ночной полу́дуге: для 2-го дома целевая ночная доля равна 5/6, для 3-го — 2/3. Куспиды 8 и 9 вычисляются как точные антиподы 2 и 3 соответственно. Куспиды 5, 6, 11 и 12 продолжают решаться независимо. Противоположные пары: 2/8, 3/9, 5/11 и 6/12. Код возвращает все восемь промежуточных куспидов: шесть решаются независимо, два выводятся как точные антиподы. Тесты проверяют полный набор и правильность противоположных пар.

Добавлены проверки всех восьми промежуточных куспидов и полной последовательности 12 домов на пяти ERFA-картах. Следующие незакрытые задачи — расширение независимой выборки, полярные/вырожденные случаи и проверка интеграции с вводом времени и координат. Текущая реализация намеренно ограничена строго широтами между −66° и +66°; вблизи границы она должна возвращать либо полный набор восьми промежуточных куспидов, либо статус incomplete без частичного набора. Автоматический fallback пока не реализован. Placidus не включается в пользовательский интерфейс.


## Независимые табличные контроли на высоких широтах

В tests/placidus-cusps.test.js расширена сверка куспида 11 по опубликованной таблице Astrodienst / Swiss Ephemeris Placidus: к ранее проверенным 20°N и 45°N добавлены 60°N и 65°N при ARMC 0° и средней наклонности 23°26′21″. Печатные обозначения знаков для новых строк сверены визуально с PDF; значения округлены до 1′, допуск сравнения составляет 1.1′. Это расширяет проверку верхней части разрешённого диапазона, но не означает поддержку широт за 66° и не отменяет ограничения у полярного круга.

Источник: https://www.astro.com/swisseph/ae/hcn_P_e.pdf#page=2 (таблица Placidus, северное полушарие, первая группа ARMC 0°).
