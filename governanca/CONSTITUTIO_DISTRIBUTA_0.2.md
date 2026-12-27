# CONSTITUTIO DISTRIBUÏDA 0.2 · RETRODANSA CUSTODIAE

27-12-2026. **Experimental, staging descartable i aïllat.** Base: PR #239, CONSTITUTIO DISTRIBUTA 0.1 (merge 26ac0d7a6a94b580895c92e4e9182e47c7e13da5). Mandat humà: «Autoritzo fusionar la PR #239 i preparar CONSTITUTIO DISTRIBUÏDA 0.2 en staging aïllat, cost 0 €, sense ampliar els permisos de l’EXECUTOR real ni modificar HD-210 o PHOENIX».

## Hipòtesi i protocol

P4, segona etapa: una resposta perduda no equival a una acció no executada; una còpia històrica no és una font d'autoritat. La primera versió ja separa reserva, despatx i reconciliació. Afegim proves d'interrupció física del client, reinici controlat del servidor i restauració lògica en quarantena.

- **Abans de COMMIT:** un client identificat de la fixture queda interromput mentre manté la transacció. La reserva, el pressupost i l'auditoria han de retrocedir junts.
- **Després de COMMIT:** se suprimeix de forma deliberada la resposta del client; una connexió independent el termina. El despatx compromès es manté i no es pot repetir. Es registra `uncertain`, no una nova autorització.
- **Reinici del mateix contenidor:** el pressupost consumit, la revocació, l'acció incerta i els esdeveniments d'auditoria han de persistir. No s'invoca cap proveïdor extern.
- **Restauració freda:** `pg_dump` copia únicament l'esquema fictici i es restaura en una base distinta, `constitutio_quarantine`. Conserva els estats històrics i els ACL per al contrast, però les quatre funcions de transició deneguen la seva operació fora de `constitutio_fixture`. Es verifica que ni reservar, ni despatxar, ni revocar, ni reconciliar poden alterar la còpia. Posteriorment es treu CONNECT de PUBLIC i es configura lectura per defecte a la quarantena, com a defenses addicionals (no una garantia contra administradors privilegiats).
- **Mandat futur:** la reserva i el despatx abans de l'inici de vigència han de fallar sense consumir pressupost.

La regla de recuperació és **QUIES**: si es perd completament la font activa d'autoritat, no restaurar-la sobre el nom operatiu ni reactivar mandats copiats. Preservar-la com a evidència en quarantena, i requerir nova HUMANDECISSION, identitats autenticades i un mecanisme de fencing independent abans de reprendre operacions.

## Aïllament i criteris d'acceptació

Mateix contenidor PG17 descartable de CI, sense ports publicats, runner estàndard del repositori públic i credencial exclusiva de fixture. No es creen serveis facturables, no s'aprovisiona Supabase, no s'estableix una connexió a dades reals, no s'invoca EXECUTOR. La quarantena es troba dins el mateix contenidor de prova; es descarta amb tota la fixture. La preparació no és un nou desplegament ni un nou mandat operatiu.

Conservar les 17 proves de 0.1 i afegir-ne 5 (22 totals), sense canvis a la configuració d'ACTIVATIO, els mandats existents, HD-210 o PHOENIX. Fer servir el workflow de validació existent. La comprovació de sintaxi local no substitueix la prova PG17, Chromium ni WebKit.

**Límits:** reinici controlat del mateix node, no alta disponibilitat, consens, partició de xarxa, pèrdua completa del node, crash recovery físic ni prova contra administradors. La barrera de nom de base de dades només és efectiva si les funcions 0.2 són presents i la còpia es restaura al nom segregat. Una còpia 0.1 o una restauració incorrecta sobre el nom actiu no queda protegida per aquesta barrera. No promocionar cap arxiu. La recuperació real requereix un mecanisme independent de fencing/identitat fora de la còpia i una prova dedicada.

## Estat

Preparació en branca aïllada i PR esborrany. Qualsevol fusió de 0.2, desplegament, elecció de staging persistent (P3), ús de credencials o ampliació d'EXECUTOR (P6) queda fora d'aquest mandat. P5: integrar evidència de recuperació a MIRALL/ARCHIVUM sense generar permisos.
