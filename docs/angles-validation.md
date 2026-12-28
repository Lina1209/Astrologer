# Независимая проверка углов карты

## Контрольный набор

В `tests/fixtures/angles-erfa-controls.json` сохранены 60 контрольных карт из conformance suite `zodiacs-org/engine`, commit `cabe0e15cc2650e47d46419ff72ec180a14979e5`. Для каждой карты проверяются Ascendant и MC — всего 120 значений. Широты охватывают оба полушария, экватор и высокие широты до ±66°.

Эталон построен независимо: ERFA 2.0.1, GAST через `gst06a`, истинная наклонность через `obl06 + nut06a`, сферическая геометрия пересечения горизонта/меридиана с эклиптикой. Входные данные `conformance/` имеют лицензию CC0 1.0.

## Сопоставление

Эталонные эпохи задаются в UT1 для вращения Земли и TT для прецессии-нутации. Тест преобразует JD UT1 в JavaScript Date, который трактуется Astronomy Engine как UTC; остаётся небольшое различие UT1−UTC. Astronomy Engine применяет собственную модель GAST и истинной наклонности, поэтому первоначальный допуск составляет 0.02° (72″). Фактические остатки выводятся в CI и должны оцениваться до ужесточения допуска.

Этот тест проверяет только Ascendant и MC. Он не подтверждает точность часовых поясов рождения, географического геокодирования, всех систем домов или исторических UT1/ΔT за пределами набора.

Источник: https://github.com/zodiacs-org/engine/blob/cabe0e15cc2650e47d46419ff72ec180a14979e5/conformance/vectors/0.2.0/L2-houses-angles.json
Описание независимого арбитра: https://github.com/zodiacs-org/engine/blob/cabe0e15cc2650e47d46419ff72ec180a14979e5/conformance/arbiters/l2/README.md
Спецификация: https://github.com/zodiacs-org/engine/blob/cabe0e15cc2650e47d46419ff72ec180a14979e5/conformance/SPEC.md
