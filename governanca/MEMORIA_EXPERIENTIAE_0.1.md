# MEMORIA EXPERIENTIAE · 0.1 — Experiència sense autoritat

**Proposta experimental**, després de la confirmació humana de la prova d'iPhone d'OBSERVATIO VIVA 0.3 (PR #230), el 27-12-2026. Preparació i validacions aïllades; 0 € addicionals; EXECUTOR real desactivat. Fusió i desplegament pendents d'una decisió diferenciada.

## Funció

NAVIGATOR conserva, recupera i compara experiències d'OBSERVATIO VIVA 0.3, a partir de les cinc execucions de GitHub Actions ja examinades a PA-03. Les dues mostres reservades en l'avaluació anterior es fan disponibles **després** d'aquella avaluació: el JSON històric es manté intacte i una prova assegura la correspondència exacta del mòdul browser. Això no constitueix una nova avaluació cega ni PA-04.

El catàleg fix passa de tres a cinc observacions; les quatre fallades s'agrupen en dues famílies diagnòstiques (timeout d'espera i asserció fallida) i un control satisfactori. MEMORIA reclassifica tot el catàleg amb el detector preexistent i exigeix la integritat dels cinc extractes. No es conserva una causa suposada: una experiència només és una referència SHA-256 a una observació vàlida, no una reparació.

## Cicle local

1. Per defecte, la memòria està desarmada; es poden consultar els precedents ja conservats.
2. **Armar memòria local** és un gest explícit, només per a aquesta pestanya.
3. En seleccionar una observació, OBSERVATIO n'emet el resultat. MEMORIA desa automàticament la referència si està armada i l'observació és coneguda i verificable; no duplica una execució ja conservada.
4. En observar un altre cas, recupera els precedents conservats de la mateixa classificació i exclou el cas actual. No modifica la classificació ni calcula una probabilitat. Els casos correlacionats no són evidència independent de causalitat.
5. En desarmar, recarregar o abandonar la pàgina, s'atura la captura; els registres conservats romanen en el navegador. La restauració també desarma la captura. La dissolució completa esborra i desarma la memòria; en altres pestanyes obertes, un esdeveniment de supressió desarma la captura local.
6. Oblidar una observació, dissoldre totes les entrades, exportar un JSON i restaurar-lo mitjançant una acció de substitució explícita són opcions voluntàries. Un fitxer importat no crea una autorització ni incorpora noves evidències. No s'interpreta el silenci com a consentiment.

## Custòdia, límits i incertesa

- Únic magatzem: `localStorage` amb clau `codex-navigator-memoria-experientiae-v1`. Es desa només l'esquema i un array ordenat de digests coneguts, no logs, text personal, credencials, resultats executius, identitats, permisos ni consentiment persistent.
- Lector estricte: màxim 8 KiB per importació, 20 referències com a límit estructural (5 disponibles al catàleg), no duplicats ni claus alienes. Reclassifica el catàleg a l'arrencada. Un document inconsistent activa QUIES, no s'esborra ni es sobreescriu silenciosament. La importació vàlida és una substitució local explícita, no una signatura ni prova que l'autor va observar personalment aquelles referències.
- Si l'emmagatzematge falla o no es confirma l'escriptura, no es declara cap desament i es desarma. El navegador pot esborrar dades locals; la còpia JSON és opcional. No hi ha sincronització, servei remot, ni garantia transaccional entre múltiples pestanyes; en un ús concurrent, l'última escriptura podria prevaldre.
- La memòria no és una prova autenticada de l'experiència ni un registre d'auditoria immutable. No concedeix mandats, no crida INITIATIVA AUTONOMA ni EXECUTOR, no canvia DISSENSUS ni el material de CREATURE. La UI fa servir textContent; tota classificació prové del catàleg, mai del JSON importat.
- Sempre: `authority: none`, `realExecutorEnabled: false`, `execution: not-executed`, `costEUR: 0`.

### Exemple reproduïble

Desar el run 51978756788 (timeout), després seleccionar 51978968931 (timeout): un precedent comparable. Desar el run 51979397420 (control satisfactori): cap precedent comparable. Dues experiències de la mateixa família no justifiquen canviar codi ni repetir workflows.

## Validació

Sis proves unitàries específiques (catàleg, consentiment i deduplicació, comparació, oblit/exportació/restauració, corrupció, emmagatzematge no disponible). Les proves de navegador existents de NAVIGATOR cobreixen la seqüència d'armar, conservar, recuperar precedents, recarregar sense rearmar, oblidar, exportar/restaurar, refusar fitxers amb camps d'autoritat, dissoldre i verificar que no apareixen operacions externes. La memòria forma part de la validació existent del contracte; el SW v150 inclou els quatre mòduls nous per a la disponibilitat offline després de la instal·lació correcta. Cap workflow, permís o credencial modificats.

**Retrodansa:** en aquesta fase, tancar l'esborrany sense tocar main. Després d'una eventual fusió, revocar la captura a cada pestanya, exportar o dissoldre localment les referències i, si cal, revertir el canvi amb decisió diferenciada i les dues portes CI. No hi ha efectes remots a desfer.
