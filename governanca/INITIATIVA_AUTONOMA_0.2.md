# INITIATIVA AUTÒNOMA · 0.2 — Autodetecció delimitada

Estat: proposta experimental, pendent de revisió/fusió separada. HUMANDECISSION del 27-12-2026 autoritza preparar la fase local 0.2. No amplia l'abast: EXECUTOR real desactivat, 0 € addicionals.

## Distinció
- **SUGGESTIMPULSE** proposa una orientació; no crea autoritat.
- **INITIATIVA_AUTONOMA 0.1** executa un comandament local explícitament invocat dins del mandat.
- **Autodetecció 0.2** és una nova manera d'iniciar el mateix comandament, no una nova facultat. Un gest humà diferenciat arma una capacitat local, exacta, d'un ús i 15 minuts. Una observació posterior detecta la necessitat, i només llavors pot invocar-la sense una segona pulsació humana.
- **HUMANDECISSION** continua essent separada; no s'inventa amb el rellotge ni amb la detecció d'una necessitat.

## Organismes i evidència realment observada
| Organisme | Predicat de detecció | Límit |
|---|---|---|
| NAVIGATOR | El verificador de l'estat inicial d'un fixture sintètic detecta una fallada. | Només l'assaig acotat original; una frontera externa o evidència insuficient tanca amb QUIES. |
| EXECUTOR ADAPTATIVA | Els predicats del fixture detecten cache obsoleta o configuració errònia. | Només còpia privada, descart de la còpia i preservació de l'original. |
| CREATURE MATRIX | El fixture fictici està preparat, original i amb mandat MATRIX no caducat. Pot aparèixer després d'armar el detector. | Només l'enumeració textual sintètica de la 0.1. No modifica MATRIX ni els magatzems reals. |
| DISSENSUS | Categoria d'evidència revisada per la persona i absència de decisió. | No consulta el text ni fonts, no verifica res independentment i no altera l'elecció humana. |

Els dos primers predicats són els verificadors dels bancs de proves, no comprovacions de CI reals. El tercer rep una categoria, no el material o identificadors del creador. El quart rep només la categoria d'evidència autodeclarada.

## LIMES i traça
El detector no rep codi executiu ni una llista arbitrària d'operacions. Dona `need`, `waiting`, `no-need`, `uncertain` o `boundary`. Quan espera, deduplica observacions. Un únic `need` pot consumir la capacitat viva de la 0.1. No crea mandats nous ni els renova. Canvi d'objectiu, caducitat, rellotge regressiu, decisió humana, pèrdua d'elegibilitat o sortida de la pàgina anul·len la capacitat, sense fingir una revocació humana; la revocació explícita segueix sent un acte humà.

La UI conserva el mode manual i afegeix un botó d'autorització de l'autodetecció. Un observador de 600 ms, només amb la pàgina visible, comprova el mandat i l'estat segur. No hi ha servei permanent, tasques en segon pla, IA generativa, credencials, xarxa, execució real ni persistència del mandat. El rastre JSON separa el gest humà d'armar, l'observació artificial, el resultat del comandament i la clausura. En recarregar no es restaura la capacitat. Les dades de DISSENSUS continuen exportant-se només per decisió explícita.

## Validació
`node --test governanca/initiative-autodetection.test.mjs`: regressions del contracte, detecció/espera/QUIES, mandat d'un ús, venciment, reentrada, canvi d'objectiu, revocació i quatre organismes. Les proves browser existents inclouen l'autodisparador sense pulsar Invocar, l'espera CREATURE, la frontera NAVIGATOR, la còpia EXECUTOR i el DISSENSUS offline. El SW v148 afegeix només el mòdul local; no es modifiquen workflows o permisos.

No s'ha assolit autonomia general: els detectors són predicats deterministes d'abast restringit, en els fixtures actuals. El repte posterior serà ampliar les famílies d'evidència en entorns aïllats, amb criteris previs i nova HUMANDECISSION quan variï el mandat.
