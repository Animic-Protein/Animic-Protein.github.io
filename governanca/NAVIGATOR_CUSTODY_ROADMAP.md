# NAVIGATOR · CONSTITUTIO — custòdia d'ús únic
22-12-2026. Proposta de sandbox; no autoritza execució externa.
## Evidència
NAV-R01 runs 50440968719 i 50441062799: doble ús registrat a l'informe anterior. El prototip de directori compartit ha superat 11 proves locals (Node 22.16.0). No és un registre distribuït.
## Contracte de producció proposat
Una font d'autoritat independent i autenticada emet un mandat immutable vinculat a actor, zona, recurs, operació, digest i caducitat. Un registre transaccional compartit manté una clau única per mandat i una per petició. Reserva atòmica abans de l'efecte; revalidació abans de despatxar; estats reservat, revocat, executat, incert. Revocació anterior al despatx impedeix avançar; després del despatx no garanteix desfer l'efecte. Una resposta perduda no autoritza repetir. QUIES si el registre no està disponible. La restauració creativa no pot restaurar ni esborrar el ledger. Els rebuts inclouen correlació amb mandat, petició, actor, digest, commit i resultat; mai secrets.
## Portes
- P1: prototip i 11 proves locals, sense executor.
- P2: CI Chromium i WebKit; suite local incorporada al flux de validació.
- P3: HUMANDECISSION específica per seleccionar staging persistent, cost zero preferent, sense dades ni credencials de producció.
- P4: proves transaccionals amb executors separats: concurrència, revocació abans del despatx, caducitat, caiguda i reconciliació, no reactivació per rollback. Zero efectes externs.
- P5: MIRALL registra evidència i ORACULUS explicita incertesa; ARCHIVUM conserva rebuts. No generen permisos.
- P6: revisió humana separada abans d'integrar executor, fusió o desplegament. No utilitzar la maqueta com a prova de producció.
## Límits
El directori de sandbox no és una garantia distribuïda, no acredita durabilitat davant pèrdua del disc, no autentica l'emissor i no permet revocar una operació ja reservada. Cap servei activat ni despesa. Pressupost global preexistent 20 EUR totals, no autorització de compra.
