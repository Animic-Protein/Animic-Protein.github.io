# EXECUTOR real · ACTIVATIO 0.1 — pilot natiu de lectura

HUMANDECISSION 27-12-2026: continuar NAVIGATOR TOTAL i preparar el primer EXECUTOR autenticat exclusivament de lectura. El pilot proposat reutilitza GitHub Actions, sense reactivar Supabase 0.9, HD-210 o PHOENIX, ni crear credencials. El repositori és públic i el runner estàndard no comporta cost addicional. No ampliar la zona ni executar automàticament.

## Flux

1. NAVIGATOR TOTAL prepara l'ID exacte del run i una marca UTC, amb validesa màxima de 15 minuts. Proposta, no mandat ni identitat.
2. El propietari autenticat obre el workflow `navigator-activatio-read.yml` a GitHub, selecciona `main`, copia els dos valors i marca l'aprovació explícita. La invocació autenticada és la decisió individual; no es reutilitza una afirmació local d'identitat.
3. El runner comprova el context de GitHub (repositori i ID immutables, compte propietari i ID, sender, workflow/ref/commit, primer intent, confirmació, caducitat, repositori públic). No accepta altres actors, reruns ni fluxos automàtics. La marca inicial limita la vigència; el mandat s'emet al servidor en validar el dispatch i no pot durar més que la finestra proposada.
4. El token temporal del workflow és de només lectura (contents i actions). Dos GET de domini fix i sense redireccions: `.github/workflows/validate.yml` al commit de main del dispatch, i `actions/runs/<id>`. No es consulta cap altre recurs del mandat. El checkout del codi del runner és infraestructura, no una tercera operació de negoci.
5. Cada intent consumeix la seva posició en el pressupost d'una passada, sense retry. Si caduca, hi ha cancel·lació o falta evidència, QUIES i cap operació següent. El process rep senyals de cancel·lació; una lectura ja despatxada no es pot retirar ni assegurar que no hagi arribat.
6. Rebut al Summary/log de GitHub: actor, run executor, commit, digest del mandat, empremta del blob, SHA-256 del contingut (no el contingut), estat agregat del run i referència. Cap secret ni resultat de reparació. Un run diferent del workflow de validació queda QUIES. L'estat agregat no certifica individualment Chromium i WebKit ni és evidència històrica fixada de VERIFICATIO 0.4.

## Límits de custòdia

Cada dispatch nou és una nova decisió del compte propietari. GitHub assigna un run immutable; el primer intent és l'únic admès. No s'accepta un JSON exportat com a autorització reutilitzable. Això delimita l'ús únic al pilot de workflow i la seva execució normal, no acredita una garantia transaccional distribuïda, autenticació humana biomètrica ni revocació enfront d'una lectura ja despatxada. Un actor amb accés legítim al compte podria fer un dispatch via API: GitHub autentica el compte, no la naturalesa humana del clic. No utilitzar aquest model per a escriptures ni efectes irreversibles.

Dissoldre una proposta de NAVIGATOR només dissol el formulari local; un run iniciat es cancel·la des de GitHub. Si s'interromp, no repetir automàticament: inspeccionar el registre i decidir una nova invocació.

## Proves i activació

Proves locals i CI amb respostes sintètiques: èxit i dues peticions exactes, actor/sender incorrecte, ref/entorn erronis, rerun, caducitat, absència d'aprovació, recurs arbitrari, cancel·lació, integritat de blob, run/rep incorrectes, resposta perduda. Validacions Chromium i WebKit mantenen VERIFICATIO, PA-03 i MEMORIA. No s'invoca `workflow_dispatch` en la branca, ni es declara lectura real fins a obtenir el primer rebut autenticat des de main. Fusionar i primera invocació són decisions específiques.
