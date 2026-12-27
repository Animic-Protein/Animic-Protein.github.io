# CONSTITUTIO DISTRIBUTA 0.1 · custòdia transaccional experimental

27-12-2026. **Banc aïllat de PostgreSQL 17, no desplegament ni permisos reals nous.** P4 del full de ruta CONSTITUTIO, sense avançar P3 (elecció de staging persistent) ni P6 (integració executora).

## Registre de l'ACTIVATIO real

El primer EXECUTOR autenticat run 52138451877, job 161221499010, va completar dues lectures i cap escriptura el 27-12-2026, 16:34:36.352 UTC. Mandat i fitxer contrastats independentment:

- Commit 105e351998b40fe4033d04effa8dd5895b3cc079.
- Rebut del mandat SHA-256 b6b413ee584bcd286401245673c57eb8e16d2f09f8fe4ded33824007a25e4448.
- Fitxer .github/workflows/validate.yml: 8191 bytes, SHA-256 be8ef7b6f9815af8f1f60fddf947171ce3df5d74739e41351f6fe66de23f8b8e.
- Run 52136523027: completed/success, mateix commit. Chromium i WebKit contrastats separadament.
- Evidència: https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/52138451877/job/161221499010.

L'èxit és evidència, no autoritat nova. ACTIVATIO 0.1 es manté operatiu dins el mandat existent.

## Protocol experimental

`mandat exactament delimitat → reserva atòmica → despatx sintètic → rebut o incertesa`

Banc PG17 d'un sol node amb connexions i processos clients independents. Cada mandat vincula actor de prova, repositori, operació, recurs, digest, vigència de 15 minuts i màxim dues peticions. Les files del mandat se serialitzen amb FOR UPDATE; el temps es torna a comprovar després del bloqueig. Cada petició té una clau única global. La reserva consumeix pressupost, i despatxar la mateixa acció dues vegades és impossible a través de les transicions del banc. La revocació impedeix despatxar les accions pendents o reservades. Una acció ja despatxada no es desfà; una resposta perduda queda incerta i no es pot reobrir. Un rollback d'una reserva no compromesa (sense efecte) és diferent de restaurar una autorització ja consumida.

Les transicions i l'auditoria es registren a la mateixa transacció. Rols de fixture sense login: propietari no-superusuari, treballador executa funcions concretes i no modifica o elimina taules, intrús denegat. Les funcions tenen search_path restringit i es revoquen els privilegis per defecte PUBLIC. El superusuari de la fixture no és una garantia contra un administrador de producció.

El workflow de PR arrenca un contenidor oficial PostgreSQL 17 local al runner, sense ports publicats, credencials de producció ni cap cost addicional. La imatge de major 17 és mutable: és un banc descartable, no un desplegament de producció reproduïble per digest. Les proves no invoquen GitHub ni Supabase des del ledger, ni activen EXECUTOR. Només s'actualitzen registres ficticis.

## Portes pendents

- P3: triar explícitament staging aïllat persistent amb cost verificat de 0 EUR; HD-210 continua clausurat, PHOENIX té una finalitat distinta, no reutilitzar-los.
- P4 ampliació: provar recuperació després de caiguda i pèrdua/reconciliació de resposta, persistència entre reinicis, concurrència entre màquines, partició/replicació si és necessària i restauració que no pugui revifar un mandat. Aquest banc només prova transaccions d'un servidor compartit amb clients independents; no acredita HA, consens distribuït, durabilitat davant pèrdua del node, identitat real ni revocació d'efectes ja despatxats.
- P5: integrar el rebut autenticat a MIRALL/ARCHIVUM i explicar incertesa a ORACULUS. No generar permisos a partir d'evidència.
- P6: mandat autenticat explícitament autoritzat amb abast, pressupost, caducitat, recurs i operació, abans de qualsevol integració real. No wildcard, no elusió de controls, no ampliació de zones des de NAVIGATOR. Autonomia per explorar i proposar, no autoatorgar-se autoritat.

Reversibilitat: branca aïllada i PR esborrany. No tocar protocols originals, permisos, serveis o dades del Còdex.
