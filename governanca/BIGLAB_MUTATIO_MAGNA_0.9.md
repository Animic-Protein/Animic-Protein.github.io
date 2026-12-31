# BIGLAB · MUTATIO MAGNA 0.9 — QUOTA EFECTIVA · CUSTODIA
29-12-2026 · proposta de custòdia documental; no migració de producció.

## Evidència contrastada
- Base del tronc: `e16208c58d745cb4ebcd6169c9b46ba4169b53e7`. Branca experimental `mutatio-browser-lab`, [commit 0.9](https://github.com/Animic-Protein/Animic-Protein.github.io/commit/ab3197667ef57db1806d23085395362f301195b6).
- 0.8: [execució 52562942726](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/52562942726), 33/33 Node, 74/74 observacions reals (33 proves i quatre recarregues per motor).
- 0.9: [execució 52565092143](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/52565092143), intent 1, [job 162642128340](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/52565092143/job/162642128340), completat amb èxit. Hashes i models sintètics superats; Chromium 153.0.8010.12 i WebKit 26.6 executats amb orígens loopback nous, exclusius.
- `BIGLAB_MUTATIO_MAGNA_0.9_evidencia.json` conserva els objectes de resultat extrets del log, el commit i els identificadors del run/job.

## Resultat
En cadascun dels dos motors, el límit efectiu observat de la cadena ASCII es troba entre 5.241.856 (acceptada) i 5.242.880 (rebutjada) unitats de codi. La resolució de la mesura és 1.024 unitats; no és una mesura de bytes físics ni una garantia universal de quota.

| Prova | Chromium | WebKit |
|---|---:|---:|
| Escenaris discriminants sota pressió | 3/3 | 3/3 |
| Retorn exacte de 0.7 amb rebuig real | 3/3 | 3/3 |
| Restauració 0.8 amb mateix farciment i resultat idèntic | 3/3 | 3/3 |
| Neteja de claus sintètiques | Sí | Sí |

Sense farciment extern, el pic de la mateixa restauració baixa de 1.932.792 a 1.054.685 unitats de codi (45,43% menys). En les sis comparacions amb farciment, 0.7 rep `QuotaExceededError` i retorna a la imatge anterior exacta; 0.8 confirma la restauració. El resultat restaurat conserva originals, adjunts, genealogia i variants i té el mateix SHA-256 que amb espai sobrat: `d2ece9cb32c525af5307243f9990008c95252e721e9647ca5eff239b074d67cb`.

## HUMANDECISSION, Occam i límits
S'ha executat aquella prova una vegada, amb un workflow restringit a la branca, SHA previ i primer intent, timeout 15 minuts, permisos de lectura, sense secrets, serveis contractats, artefactes ni cache addicionals. El repositori és públic i el runner és estàndard; no s'ha accedit a facturació detallada. No es proposa una altra execució experimental.

Aquesta PR incorpora **només l'evidència documental**. No incorpora el workflow experimental, el banc de farciment, cap pàgina de quota ni el codi de restauració al domini productiu. No toca les claus canòniques de Creature ni la seva memòria, el service worker, HD-210, PHOENIX, els mandats ni EXECUTOR real. La comprovació de quota a una ruta diferent del mateix domini compartit seria inapropiada: una ruta no constitueix un origen independent.

**Pendent:** prova física Safari iPhone en un origen segur independent i buit autoritzat; concurrència multipestanya no validada. WebKit Linux no equival a Safari iPhone. La migració productiva continua en QUIES; requeriria una proposta separada amb proves i retrodansa. No hi ha dades reals de participants en aquesta prova.

## Integració i retrodansa
La validació Chromium i WebKit del Còdex ha de superar-se en aquesta PR; fusió i desplegament només després dels controls i de la decisió específica aplicable. Tancar la PR o revertir el document i rebut és suficient per desfer aquest increment documental, sense tocar la memòria creativa. El workflow experimental roman delimitat a la seva branca i el seu intent s'ha consumit.
