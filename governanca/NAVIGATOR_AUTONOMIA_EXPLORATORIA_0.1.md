# NAVIGATOR · AUTONOMIA EXPLORATORIA 0.1

## HUMANDECISSION · 2026-12-25

> Autoritzo formalitzar i integrar AUTONOMIA EXPLORATORIA a NAVIGATOR. Continua amb la implementació i les validacions, mantenint EXECUTOR real desactivat.

Abast d'aquesta decisió: incorporar el mecanisme i validar-lo. No és un token, un permís de GitHub, una autorització de fusió/desplegament ni un mandat autenticat per executar accions externes. No reactiva HD-210, HD-215 ni cap permís caducat o revocat.

## Regla de funcionament

Davant un obstacle amb una via segura, reversible i inclosa al mandat, NAVIGATOR no ha de demanar una nova decisió humana per cada pas. Observa, selecciona l'alternativa de menor esforç (Occam), prova en un entorn aïllat, conserva només una alternativa verificada i documenta el resultat. Un fracàs restaura l'estat anterior (RETRODANSA); evidència insuficient o pressupost esgotat implica QUIES. Les alternatives no declarades es deneguen.

| Facultat | Llindar d'aquesta versió |
| --- | --- |
| Observació, diagnòstic, alternatives, relacions i comprovacions | Autonomia dins del fixture i la llista tancada d'operacions. |
| Provar, comparar, corregir, revertir | Autonomia local sintètica amb evidència determinista i còpia anterior. |
| Preparar una modificació, branca, PR o una reexecució de CI | Preparació local segons la zona existent; cap nou permís remot. |
| Fusió, desplegament, publicació, despesa, ampliació de mandat, EXECUTOR real | HUMANDECISSION separada i validació d'identitat i autoritat. No disponible aquí. |

## Implementació i prova

* `navigator-exploration.mjs`: política de llista tancada, selecció per esforç, màxim 4 intents, caducitat de 15 minuts, cost declarat zero, revocació local, instantànies separades del runtime i registre d'operacions mitjançant el contracte NAVIGATOR 0.3. No executa codi proporcionat, ordres, peticions HTTP ni adaptadors externs.
* Interfície de permisos de zona NAVIGATOR 0.7: inici explícit del gest local, exploració automàtica acotada o pas a pas, revocació, exportació voluntària JSON, dissolució. L'assaig no modifica el mandat de zona. No desa dades a un servidor ni al magatzem persistent.
* Tres fixtures: memòria cau obsoleta (reintentar, fallar, retornar i corregir), evidència absent (QUIES), efecte extern com a única via (llindar HUMANDECISSION). Els controls sintètics anomenats Chromium/WebKit no constitueixen una execució de CI real.
* Les regressions es troben als contractes NAVIGATOR i al test de navegador 0.7 que ja s'executen a validate.yml. No es canvien workflows, secrets ni permisos. El service worker inclou els nous mòduls locals.

Els límits 4 intents/15 minuts són valors prudents d'assaig, no un mandat operatiu persistent. El clic local no acredita identitat humana; un rastre exportat no concedeix autoritat ni és una prova independent. Cap execució real, ni cap certificació de recuperació de PHOENIX, se'n pot inferir.

## Connexió futura amb EXECUTOR

L'autonomia és una qualitat del raonament operatiu, no un privilegi. EXECUTOR podria reutilitzar aquesta política quan estigui autoritzat perquè esculli alternatives reversibles davant una fallada. El futur adaptador hauria de verificar mandat autenticat, recurs exacte, efecte, estat previ, evidència independent, cost, termini, revocació i pressupost al servidor abans de cada acció. Cap extensió de permisos per part del mateix agent. Cap ruta de crida a EXECUTOR en aquesta versió; la qualitat exploratòria es valida només en sandbox.

**EXECUTOR real: desactivat.** Una eventual implementació real i activació seran decisions separades.
