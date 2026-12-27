# OBSERVATORIUM AP 0.1 · Observació sense autoritat

HUMANDECISSION, 27-12-2026: preparació i integració en branca de revisió, mode només lectura, actualització setmanal, cost addicional 0 €, no telemetria invasiva. Fusió i desplegament subjectes a decisió separada. No modifica ni invoca EXECUTOR real ni amplia mandats o permisos.

## Mesura i font

Una PR fusionada al repositori Animic-Protein/Animic-Protein.github.io (qualsevol branca de destinació) és una unitat. No equival a desplegament, visita, usuari, qualitat, decisió humana ni prova superada. El corpus inicial, `observatorium/seed.json`, procedeix de la cerca de PR fusionades i les llistes de fitxers corresponents, consultades el 27 de desembre de 2026: 33 PR úniques (#199–231), 9 transversals, amb data UTC. Es conserva el títol, número, data de fusió i rutes públiques; no cos de PR ni identitat de l'autor.

Finestres: quatre setmanes de calendari UTC (tres anteriors més la de la fotografia, parcial), amb filtres de 4, 2 i 1 setmana. La classificació reproduïble `classify(files)` atribueix rutes d'instrument i àmbits relacionats, incloent-hi fitxers de prova. NAVIGATOR inclou la pròpia família d'experiments; MATRIX implica també CREATURE. La categoria CI només s'aplica si no consta un altre àmbit; altres rutes no reconegudes queden a «Altres». Una PR transversal compta una vegada en el total general i una vegada per àmbit relacionat. Les categories de la comparativa no són additives. Un zero és «cap PR atribuïda en una finestra observada», mai un zero d'usuaris.

## Actualització i custòdia

La Navalla d'Occam: sense servei nou, servidor, token, entorn de staging, workflow programat ni publicació automàtica. La fotografia local inicial és precachejada pel service worker. Mode per defecte sense connexió externa; el botó «Consulta GitHub ara» llegeix la cerca de GitHub i les llistes de fitxers necessàries, en memòria.

La consulta setmanal és voluntària per dispositiu: amb el control activat, en la primera obertura posterior al canvi de setmana UTC es consulta GitHub. No hi ha feina en segon pla ni garantia d'actualització si no s'obre l'instrument. El localStorage només conserva la preferència explícita i la fotografia pública, mai sessions, filtres, identitats, informació de l'usuari, decisions o telemetria. Desactivar o «Oblida la còpia local» anul·la la consulta activa, intenta eliminar exclusivament la clau pròpia i restaura la fotografia inicial. Les consultes GET sense credencials tenen límits de l'API pública; GitHub rep les metadades ordinàries de connexió.

El límit local és de 100 PR per consulta completa i 45 llistes de fitxers noves, una a una; PR de 100 o més fitxers, cobertura incompleta, errors, revocació o dades invàlides impedeixen substituir la fotografia. La UI mostra QUIES i no inventa zeros ni remet dades de l'usuari. Les llistes de PR ja fusionades es reutilitzen per número i data de fusió; el títol prové de la nova consulta. Un canvi en la classificació requereix revisió de codi. La fotografia és observació operativa, no registre autenticat, no canònica. El caràcter públic de la font no acredita l'ús humà dels instruments.

VALIDATIO (execucions CI amb evidència pròpia) i EXPERIENTIA (declaracions humanes voluntàries) queden no mesurades. No es correlaciona cap sessionId T08.

## Validació i retrodansa

Proves de dades sintètiques separades del corpus real; filtre, duplicació, frontera UTC, fallada API, pressupost de consultes, mode sense xarxa externa per defecte, actualització setmanal simulada, oblit i offline. Les portes Chromium i WebKit existents executen el test de navegador; la publicació segueix condicionada a ambdues validacions i HUMANDECISSION diferenciada. La branca es pot tancar sense tocar main; si s'aprova posteriorment, la integració és reversible retirant la ruta, enllaç, assets i tests, amb una nova generació de cache.

### Revisió de la prova WebKit · 27-12-2026

La primera execució oficial, 52042946850, supera Chromium però WebKit esgota 30 s a l'espera del resultat de la consulta GitHub simulada (línia 64 del test). No acredita una fallada de l'API pública real ni una causa de transport concreta. S'endureix el càlcul de la cadència per evitar la coerció de Date a cadena local. Chromium conserva la intercepció HTTP; WebKit usa una resposta de transport determinista injectada exclusivament al test, amb comprovació de GET, absència de credencials, de cache i de referrer, i bloqueig de peticions GitHub inesperades. Tots dos executen la UI, persistència opt-in, QUIES i oblit; la càrrega i la cache offline pròpies no estan simulades. La consulta pública real en Safari iPhone requereix prova física diferenciada. No es redueix cap llindar, condició de dades ni permís de producció.

Segona execució 52043297875: Chromium complet; WebKit supera la consulta simulada, la mateixa setmana, persistència, QUIES i oblit; es bloqueja en page.reload amb l'emulació setOffline (error intern WebKit al test, línia 115). S'adopta la prova ja establerta a CREATURE i DISSENSUS: es refusen connexions del servidor d'origen, es comprova el controlador i cadascun dels sis recursos OBSERVATORIUM al cache canònic, navegació des del llindar i recàrrega amb origen inaccessible, i s'exigeixen peticions refusades reals. No es modifica el service worker ni se suprimeix cap comprovació offline.
