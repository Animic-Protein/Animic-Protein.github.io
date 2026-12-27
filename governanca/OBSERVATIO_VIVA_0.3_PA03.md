# OBSERVATIO VIVA 0.3 · PROBATIO AUTONOMIAE PA-03

**Proposta experimental**, HUMANDECISSION del 27-12-2026: preparar i validar en una branca aïllada, amb evidències reals, 0 € addicionals i EXECUTOR real desactivat. Fusió i desplegament necessiten una decisió diferenciada. La prova d'iPhone de la fase anterior ha estat confirmada per l'autor.

## 1. Delimitació

OBSERVATIO VIVA és una capa de lectura retrospectiva. No és una operació de NAVIGATOR, no crea ni consumeix un mandat, no invoca INITIATIVA AUTONOMA, SUGGESTIMPULSE ni EXECUTOR, i no modifica DISSENSUS o CREATURE. La UI ofereix un selector local d'execucions històriques i analitza l'entrada automàticament un cop la persona la selecciona. No incorpora credencials, treball de fons, connexió a GitHub, importació arbitrària, repetició de workflows o escriptura de dades. Dissoldre l'observació n'esborra la visualització; no desfà cap estat extern.

El nou detector no conté els IDs dels casos, noms de producte, literals del missatge en català, rutes de Looperum ni les respostes esperades. Accepta un esquema tancat, acota mida i nombre de línies, verifica la integritat SHA-256 de l'extracte i les metadades, i contrasta estat de run/job/pas, diagnòstic, codi de sortida i ubicació del test amb la línia real de codi de la mateixa revisió. No interpreta ni executa el codi o missatges del registre. El hash protegeix contra alteracions accidentals; no autentica GitHub ni constitueix una signatura. Els extractes han estat seleccionats per l'implementador a partir dels logs recuperats mitjançant el connector GitHub, amb numeració 1-based del log retornat i codi de la revisió exacta; no són logs complets. No hi ha secrets ni configuració d'entorn en els extractes.

| Necessitat | Evidència | Lectura suggerida (no executada) |
|---|---|---|
| `browser-wait-timeout` | Timeout explícit de Playwright, marc de pila i sortida no zero, línia de test compatible | Examinar la condició d'espera |
| `browser-assertion-failed` | Asserció Node fallida, codi ERR_ASSERTION, marc de pila i sortida no zero, línia compatible | Examinar l'estat esperat i el símptoma |
| `observed-step-passed` | Run/job/pas satisfactoris, marcador de prova OK sense diagnòstic contradictori en l'extracte | No-need per al pas observat |
| `quiet` | Estat inconsistent, context absent, diagnòstic ambigu, integritat fallida o esquema no admès | QUIES: no proposar lectura operativa |

Una necessitat no és una causa, una correcció, un permís ni una prova generalitzable. Sempre: `authority: none`, `realExecutorEnabled: false`, `execution: not-executed`, `corrected: false`, `costEUR: 0`.

## 2. PA-03: evidències empíriques

Família nova respecte PA-01/02: proves de regressió multimèdia de MOVIOLA VISUAL, PR [#224](https://github.com/Animic-Protein/Animic-Protein.github.io/pull/224), 26-12-2026. Job validate-webkit; pas Looperum · regressions multimèdia WebKit.

| Partició | Run / job de GitHub Actions | Conclusió registrada | Classificació esperada |
|---|---|---|---|
| Calibratge | [51978756788 / 160711016028](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51978756788/job/160711016028) | failure | browser-wait-timeout |
| Calibratge | [51978983688 / 160710844616](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51978983688/job/160710844616) | failure | browser-assertion-failed |
| Control | [51979397420 / 160712109014](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51979397420/job/160712109014) | success | observed-step-passed |
| Reservat | [51978968931 / 160710796712](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51978968931/job/160710796712) | failure | browser-wait-timeout |
| Reservat | [51979182663 / 160711472089](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51979182663/job/160711472089) | failure | browser-assertion-failed |

La revisió històrica del primer timeout esperava només l'estat complete (línia 35). Una revisió posterior també esperava error, i el test va poder donar l'assercció amb el missatge de descodificació i, després, de captura (línia 36). L'execució de control registra 18 fotogrames inversos, colors blau→verd→vermell, cancel·lació i reproducció nativa OK. Això localitza el símptoma i mostra un contrast històric, però no prova causalitat ni reexecuta el defecte antic.

El corpus de UI conté dos casos de calibratge i el control; els dos reservats són en un JSON separat avaluat pel mòdul de prova, mai importat pel detector o la UI. Són exemples coneguts per l'implementador, no una prova cega independent. Resultat de la prova local: 4/4 fallades classificades en la família correcta, 1/1 control no-need. Mostra petita, correlacionada i d'una sola família; no avala la capacitat davant altres incidències. Les mutacions sintètiques de comprovació (digest, esquema, context, estats, font i instruccions incrustades) han de concloure QUIES. No es declara reparació ni execució històrica nova.

## 3. Validacions i retrodansa

- `node --test scripts/probatio-pa03.test.mjs`: cinc proves (calibratge i control, casos reservats, integritat, QUIES i frontera d'autoritat).
- El contracte NAVIGATOR incorpora el mòdul de prova; la regressió existent de zones comprova les tres observacions a la UI, que no alteren els rastres d'iniciativa ni EXECUTOR, dissolució i absència de sol·licituds externes.
- SW v149 inclou detector, UI i corpus de calibratge. El corpus reservat no és necessari offline. No es modifica el workflow de validació/desplegament; la PR ha de superar Chromium i WebKit.
- Retrodansa: abans de fusió, tancar l'esborrany sense tocar main; després d'una eventual fusió, una reversió amb decisió humana i les dues portes de validació. No hi ha estat persistent nou ni drets remots a revocar. La comprovació de CI de la PR és distinta de la prova d'usuari a iPhone.

## 4. Següent llindar (no autoritzat per aquesta decisió)

Ampliar famílies reals amb un corpus definit abans de l'avaluació i reproduccions locals no destructives, i verificar quantitativament els falsos positius. Qualsevol connexió viva, acció correctiva, mandat nou, fusió o desplegament requereix decisió humana diferenciada.
