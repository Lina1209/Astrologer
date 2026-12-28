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

Only cusps 5, 6, 11 and 12 are currently returned. The other intermediate cusps are not inferred by antipodal symmetry: opposite pairs are 5/11, 6/12, 2/8 and 3/9. The Ascendant/Descendant and MC/IC must come from a separately validated angle calculation.

## What this convention does not define

A full primary-direction system additionally needs an explicit, sourced convention for position circles, promissor and significator selection, direct/converse motion, mundane versus zodiacal direction, latitude treatment, and conversion of direction arcs to time. The current meridian-only module is not that system. No primary-direction algorithm should be inferred from the temporal-fraction solver alone.

## Validation status

The automated suite checks algebraic controls, spherical-coordinate transforms, root residuals, antipodal symmetry and broad latitude/LST grids. These are mathematical consistency checks. A first external numerical control has now been added against Astrodienst's published Swiss Ephemeris Placidus table: ARMC 0°, mean-ecliptic obliquity 23°26′21″, northern latitudes 20° and 45°, house 11. The published table rounds to arcminutes, so the automated comparison allows 0.01° (36 arcseconds). This is a limited cross-check of one intermediate cusp, not validation of all cusps, angles, polar behavior, or full chart integration. Independent comparison across more professional chart vectors remains necessary before enabling Placidus in the user interface.


## Дополнительная независимая сверка Placidus по ERFA

В `tests/fixtures/placidus-erfa-controls.json` сохранены пять опубликованных контрольных карт из conformance suite `zodiacs-org/engine` (commit cabe0e15cc2650e47d46419ff72ec180a14979e5): широты 45°N, 45°S, 15°S, 15°N и 60°N. Источник рассчитывает GAST и истинную наклонность по ERFA 2.0.1 (IAU 2006/2000A), а промежуточные куспиды — независимым решением определения Placidus. Исходные данные `conformance/` имеют лицензию CC0 1.0.

Тест сравнивает только те промежуточные куспиды, которые реализованы исследовательским решателем (5, 6, 11 и 12): всего 20 значений. Для углового кадра используется GAST и истинная наклонность Astronomy Engine; время UT1 передаётся через Date как UTC, поэтому остаётся субсекундная разница UT1−UTC и небольшая разница моделей нутации. Максимальный остаток в 20 сравнениях составил 0.0971″. Допуск установлен в 0.5″ — примерно в пять раз больше наблюдавшегося максимума и строже исходного допуска контрольного набора (1″). Кейс на широте 66° исключён, поскольку текущий решатель документирован для строго меньших широт. Контроль не включает полную сборку 12 куспидов и не разрешает включать Placidus в UI.

Источник: https://github.com/zodiacs-org/engine/blob/cabe0e15cc2650e47d46419ff72ec180a14979e5/conformance/vectors/0.2.0/L2-houses-angles.json и https://github.com/zodiacs-org/engine/blob/cabe0e15cc2650e47d46419ff72ec180a14979e5/conformance/arbiters/l2/README.md.


## Граница проверки полной системы домов

Контрольный файл содержит полные 12-элементные массивы пяти ERFA-карт, но текущий решатель независимо рассчитывает только куспиды 5, 6, 11 и 12. Проверка этих четырёх точек не является проверкой полной сборки Placidus. Противоположные куспиды образуют пары 5/11, 6/12, 2/8 и 3/9; поэтому нельзя получать 2, 3, 8 и 9 простым прибавлением 180° к 11 и 12 либо к 5 и 6. Код теперь возвращает только четыре действительно рассчитанных значения, а тесты явно проверяют отсутствие остальных.

Для полноценной реализации требуется независимо решить и проверить оставшиеся промежуточные куспиды 2, 3, 8 и 9, затем проверить их совместно с четырьмя углами на всех контрольных картах. Широтный предел строго между −66° и +66°, полярные случаи и автоматический fallback остаются отдельными незакрытыми задачами. Placidus не включается в пользовательский интерфейс.
