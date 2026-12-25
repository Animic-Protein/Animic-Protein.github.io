# INITIATIVA AUTÒNOMA · 0.1

Comandament transversal: `INITIATIVA_AUTONOMA`, separat de `suggestedImpulse`, `humanDecision` i dels adaptadors EXECUTOR.

| Acte | Funció |
|---|---|
| SUGGESTIMPULSE | Proposa una orientació; no crea un mandat ni un efecte. |
| HUMANDECISSION / mandat humà | Defineix abast, límits, durada, revocació; no es pot inferir d'una proposta. |
| INITIATIVA AUTÒNOMA | L'actor artificial invoca una operació preautoritzada i reversible, en el seu abast exacte, sense sol·licitar decisió per cada pas. |
| EXECUTOR real | Continua desactivat. Cap operació externa o irreversible. |

## Semàntica

`issueInitiative({actorKind:'human',scope,target})` emet un mandat local no autenticat, de 15 minuts, un ús, 0 €. La capacitat és una clausura en memòria; un JSON exportat no permet reactivar-la. El comandament accepta només `{command:'INITIATIVA_AUTONOMA',actorKind:'artificial',scope,target,expectedRevision:0}` dins la capacitat viva. L'operació és un catàleg tancat, no una funció arbitrària aportada pel caller. No hi ha permisos remots, identitat verificada, motor en segon pla ni persistència del mandat. Revocació, caducitat, QUIES i dissolució són explícites.

## Organismes inicials

- NAVIGATOR · AUTONOMIA EXPLORATORIA: torna a executar l'assaig acotat existent, amb fins a quatre intents, reversió dels candidats fallits i llindar humà extern. No crea peticions de GitHub.
- EXECUTOR ADAPTATIVA: mandat sintètic diferenciat, prova una reparació en una còpia i descarta la còpia i preserva l'original abans de conservar només l'evidència; no invoca la Retrodansa reservada a un gest humà. Cap EXECUTOR real.
- CREATURE · MATRIX iPhone: compara tres variants d'un fragment textual estrictament fictici i verifica diferència i reversibilitat; no tria ni conserva cap versió canònica. No modifica les botigues de fragments o arranjaments ni el fixture MATRIX existent.
- DISSENSUS: només contrasta la categoria d'estat de l'evidència, no llegeix text ni verifica fonts. Rebuig, QUIES, acceptació, transformació o aturada bloquegen el comandament; canvi de categoria invalida un mandat actiu. Rastre separat exportable amb el de DISSENSUS, mai una decisió humana. El dret a no participar continua intacte.

La UI mostra dos actes separats: autoritzar un mandat local i invocar el comandament. Aquesta primera implementació no s'autodispara en segon pla ni és un raonador amb adaptador de model. Les propostes, decisions i efectes de cada organisme segueixen el seu contracte propi. No s'integra de manera indiscriminada a LIMEN, KREATOR, ARCHIVUM o instruments musicals on l'acció autònoma encara no té semàntica específica.

El CI existent incorpora proves del contracte i de les tres interfícies mòbils (quatre organismes), incloent el camí offline de DISSENSUS. El service worker renova la generació i incorpora les dues dependències noves. Cap modificació de workflow, credencial o servei extern.
