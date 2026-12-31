# CUSTODIA PERSISTENS · P3.1 · PROBATIO
31-12-2026. Base INTEGRATIO 0.4 (PR #249). Autorització per preparar P3.1
en branca aïllada i projecte Neon Free segregat només si el cost verificat és 0 €.

## Primera travessa
P6 integra un rebut sintètic amb identificadors ficticis, sense consulta externa.
El candidat (ID i dos digests, estat ORACULUS) es projecta a la custòdia;
el servei PG17 efímer de CI el desa en la base separada `custodia_p3_fixture`.
Un altre procés client, després del tancament de la connexió d'escriptura,
rellegeix els camps exactes. El lector només veu la projecció; l'ingestor
només pot invocar la funció d'append. Cap actor de prova pot esborrar o promoure
evidència. Cap mandat, token, rebut real, clau de testimoni o fitxer brut es desa.
El límit transaccional és 100 registres de camps de mida fixa (molt per sota
de 25 MiB de dades lògiques); això no mesura l'espai físic del servei o WAL.
L'append idempotent no consumeix una altra plaça; una col·lisió divergent és rebutjada.
Davant d'aquests resultats no es concedeix cap autoritat: sempre `authority=none`,
`execution=not-executed`, `promotion=pending-human-review`.

## Límits i Neon
Aquesta migració està deliberadament bloquejada fora de PG17 i de la base
d'un sol ús de CI. No s'ha de canviar el nom de cap servei existent per desplegar-la.
No acredita persistència fora del runner, identitat independent de testimonis,
origen autenticat, resistència a un administrador, ni integració operativa remota.
El projecte segregat Neon Free (nom proposat `ap-custodia-p3-staging`) és pendent
de comprovar el pla i quota reals, crear-lo i verificar el servidor PG17. Qualsevol
adaptació de la migració a aquell rol/servei s'ha de revisar abans d'executar-la.
Límit 100 registres sintètics, 25 MiB lògics; no auto-upgrade, zero cost afegit.
No secrets al repositori ni executors externs. HD-210 i PHOENIX intocats;
EXECUTOR real desactivat. Sense fusió ni desplegament en aquesta etapa.

P3.2 idempotència persistent remota, P3.3 revocació append-only, P3.4 separació
de privilegis, P3.5 restauració en quarantena sense recuperar autoritat i P3.6
QUIES davant pèrdua de connexió/custòdia: fites pendents de verificació completa.
Els controls preliminars d'aquesta fixture no substitueixen aquestes fites.
