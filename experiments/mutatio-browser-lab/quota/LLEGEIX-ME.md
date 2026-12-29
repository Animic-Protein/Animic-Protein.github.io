# MUTATIO MAGNA 0.9 — QUOTA EFECTIVA
**29-12-2026 · 0.9-quota.1 · assaig local i proposta inactiva**

## Continuïtat

- Tronc consultat: [e16208c58d745cb4ebcd6169c9b46ba4169b53e7](https://github.com/Animic-Protein/Animic-Protein.github.io/commit/e16208c58d745cb4ebcd6169c9b46ba4169b53e7), intacte.
- Branca experimental: [mutatio-browser-lab](https://github.com/Animic-Protein/Animic-Protein.github.io/tree/mutatio-browser-lab), cap a `1a25e53d075c87c3dc8c3bb774bf7a9d738c8d94`.
- [Execució anterior](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/52562942726) completada: Chromium 153.0.8010.12 i WebKit 26.6, 33+4 en cadascun, 74/74 observacions, Node 33/33. Arxiu d'evidència 0.8 Library ID `libfile_028f6642233481919cd09276dc31d280`, SHA-256 `b549f9a3d803f9d8f9e66fa52c0f78cd13e601dd9c9a11e614237e7bd7c855a6`.
- Mòduls 0.7 i 0.8 materialitzats com còpies exactes del lliurable previ, sense canvis a la lògica de recuperació.

## Hipòtesi

Amb un magatzem real i exactament la mateixa quota efectiva disponible, l'original 0.7 pot topar amb `QuotaExceededError` tot i que la versió compacta 0.8 hi pugui acabar sense perdre dades. La prova 0.8 va demostrar-ho amb límits sintètics però no amb el límit imposat pel navegador. Aquesta és una mesura de la **quota lògica efectiva de localStorage** d'un origen aïllat, no de la RAM o del disc físic del dispositiu.

## Assaig únic, reversible

- `quota-real.mjs`: exigeix reconeixement d'aïllament i un magatzem inicialment buit. Cerca amb una clau sintètica el rang de rebuig de Storage per una cadena ASCII, amb un màxim de 8 Mi unitats de codi i resolució de 1024 unitats. Si no observa rebuig real, retorna inconcloent i no afirma conèixer la quota.
- Sense imposar cap límit artificial en el navegador, compara 0.7 amb 0.8 amb un adjunt local de 128 KiB i un entrant de 512 KiB, i les mateixes tres quantitats de farciment de Storage (predeterminades segons la diferència de pics). Mesura textos, no bytes físics. Registra rebuig del navegador i verificació de l'abans exacte o de l'output restaurat idèntic, genealogia, adjunts, variants i originals.
- Només es considera «demonstrated» si hi ha almenys un cas amb rebuig efectiu de quota de 0.7, retorn exacte, i restauració correcta de 0.8 amb el mateix farciment. Els casos inconcloents no se sumen com a proves superades.
- Neteja en totes les sortides únicament les claus sintètiques conegudes; no usa `clear()`, no toca cap clau canònica. En detectar qualsevol clau existent a l'origen abans de començar, QUIES i no escriu res. Assumeix origen exclusiu i un escriptor: aquesta prova no valida concurrència.
- `quota-browser.test.mjs`: servidor efímer només loopback, context nou per motor, trànsit extern impedit durant l'assaig, amb navegador real. `quota.html` i `quota-ui.mjs`: prova manual amb un únic botó, únicament si localhost/loopback segur i buit. No es pot executar sobre el domini CREATURE habitual. **Una ruta diferent del mateix domini no és un origen diferent**; no usar mai una ruta de GitHub Pages del Còdex per aquesta prova de farciment. Safari de l'iPhone necessita un origen local de prova, o un origen segur independent autoritzat; no s'ha proporcionat ni provat aquest origen.

## Evidència obtinguda ara

Node v24.24.0, model Storage en memòria. Dos models de quota de prova (comptabilització per unitats de codi i per doble d'unitats), **6/6 comparacions discriminants**: en cadascuna 0.7 retorna l'abans exacte i 0.8 confirma el mateix resultat que amb espai sobrat. Controls addicionals: límit no trobat dins del màxim; origen no buit i manca de confirmació d'aïllament; quota molt petita i neteja. Tots superats amb el model. Registre `assaig-model.txt`.
Llançador local Playwright: 0/2 executables de navegador disponibles, cap mesura efectiva real feta encara (`assaig-browser.txt`). El resultat 74/74 de 0.8 es conserva i no es confon amb aquesta prova 0.9. La prova d'iPhone no s'ha fet.

## Següent pas i decisió humana

Executar el mateix banc 0.9 en el laboratori GitHub existent amb **una nova HUMANDECISSION**. Proposta de workflow inactiva, runner estàndard públic (ús gratuït segons https://docs.github.com/en/actions/concepts/billing-and-usage), màxim 15 minuts, executa una sola vegada des del SHA de partida especificat, només permís de lectura, sense logs d'artefacte addicionals ni cache, sense secrets. El workflow anterior 0.8 no es toca. En cas d'autorització canviaria només la branca experimental, en el nou directori de prova, i afegiria un workflow nou restringit al seu fitxer.

La HUMANDECISSION anterior es limitava a una sola execució 0.8 i no atorga la de 0.9. No cal autoritzar cap canvi de producció.

Posició: integrar l'evidència, no el prototip encara; hibernar migració fins a resultat del doble motor i prova del dispositiu quan hi hagi un origen aïllat. No s'ha modificat cap repositori ni cap automatització en aquesta preparació, no s'ha fet publicació ni despesa. Original 0.7, 0.8 i les seves proves es conserven.

## Reproducció

```sh
node quota-model.test.mjs
# Només amb els dos motors compatibles disponibles:
node quota-browser.test.mjs
# Opció manual local: obrir al navegador l'origen 127.0.0.1 imprès:
node serve-local.mjs
```

Per l'assaig GitHub, la proposta espera Playwright 1.63.0 i Node 22 com el banc 0.8. Verifica `SHA256RUN.txt` abans d'executar. El workflow és un fitxer de text inert, no executable en aquesta preparació.
