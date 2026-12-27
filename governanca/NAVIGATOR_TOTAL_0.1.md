# NAVIGATOR TOTAL 0.1 · FUSIÓ TOTAL / VERIFICATIO / EXECUTOR

## Abast i reversibilitat

FUSIÓ TOTAL aplica la regla de Coniunctio: unir l'accés i l'operació sense eliminar els òrgans ni la procedència. Es reutilitza la ruta canònica de NAVIGATOR 0.7; les versions 0.1–0.9 mantenen els contractes i les travesses originals. 0.1–0.3 són genealogia de contractes, MATRIX/0.5/0.6 són assajos separats, 0.7 proporciona la interfície local, 0.8 la transferència manual i 0.9 el backend proposat. No s'afirma que totes siguin adaptadors externs autenticats.

VERIFICATIO 0.4 opera a la mateixa interfície: executa el classificador existent sobre cinc registres PA-03, dotze PA-04 i tres de reserva. No modifica les regles ni pins ni el catàleg de MEMORIA EXPERIENTIAE. Resultat històric i autoritat separats: sempre authority none, not-executed, realExecutorEnabled false. PA-04 12/12, 0/11 falsos NEED; reserva 1/3, no generalitzable. La cancel·lació #835 (run 46687591111, job 142785741393) ha de donar QUIES.

## EXECUTOR real: primer mandat proposat, exclusivament lectura

- Zona exacta: Animic-Protein/Animic-Protein.github.io; ref main.
- repository.read: únicament .github/workflows/validate.yml.
- workflow.status.read: únicament actions/runs/<id explícit>; cap rerun, dispatch, ni modificació.
- Dos efectes de lectura com a màxim, 15 minuts des de l'emissió autenticada; cost addicional 0 EUR.
- Una proposta local no és un mandat, una identitat autenticada ni un rebut. Canviar el run invalida la proposta local. Dissoldre-la no revoca cap mandat servidor, perquè encara no existeix.
- El backend 0.9 és un pilot no connectat. HD-210 continua clausurat; PHOENIX té una finalitat distinta. No reactivar, desplegar o reutilitzar cap servei des d'aquesta integració.
- Per activar la lectura real: triar backend aïllat i sense cost, verificar identitat autenticada i claus servidor de mínim privilegi (Contents read, Actions read), emetre mandat lligat a actor/recurs/operació/empremta i caducitat, garantir consum atòmic i revocació, contrastar rebut amb la font. Si la resposta es perd, QUIES i reconciliació, no reintentar automàticament.
- La revisió del backend 0.9 ha detectat que el nom GitHub prové de metadades editables del perfil i intervé en la comprovació de permisos. Cal substituir-lo per una identitat GitHub autenticada i vinculada al servidor; també cal comprovar la revocació abans del despatx i limitar el token a lectura i als recursos exactes. No s'ha activat aquest backend.
- NAVIGATOR 0.8 és una lectura manual amb un token del workflow i no garanteix per si sola el registre distribuït d'ús únic ni la revocació posterior a l'exportació. Es conserva, no s'utilitza com a prova d'EXECUTOR TOTAL.
- La interfície només prepara/exporta l'abast. Cap invocació a un backend ni ús de credencials, i cap funció executora activada. La connexió autenticada i prova de revocació/replay necessiten una decisió específica.

## Validació

Proves de navegació i contracte als mateixos Chromium i WebKit que validen NAVIGATOR 0.7: control negatiu #835, cas NEED i NO-NEED, reserva, rastre i invalidació de proposta, memòria i permisos originals intactes, cap petició a serveis externs. No fusionar o desplegar sense HUMANDECISSION.
