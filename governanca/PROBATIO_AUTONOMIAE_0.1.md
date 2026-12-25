# NAVIGATOR · PROBATIO AUTONOMIAE 0.1 · PA-01

## HUMANDECISSION · 2026-12-25

> Autoritzo iniciar PROBATIO AUTONOMIAE amb una incidència real de GitHub Actions en un entorn aïllat, cost 0 € i EXECUTOR real desactivat. Continua amb tot el full de ruta.

Mandat de recerca: reproduir una incidència històrica, formular alternatives, verificar-ne la diferència perceptible, conservar evidència i preparar el pas següent. No autoritza fusionar aquest nou canvi, publicar-lo, activar EXECUTOR real, reobrir HD-210/HD-215/PHOENIX ni modificar producció. Cost addicional: 0 €.

## MIRALL · evidència de la incidència

* 24/12/2026, PR #216, run [51508495001](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51508495001), head `de955a88d4be17e32a623e096a9236471af3a584`.
* Jobs [Chromium](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51508495001/job/159183940786) i [WebKit](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51508495001/job/159183941191): tots dos van fallar al pas INTERFACE VIVUM (19/20 proves de la suite conjunta); deploy omès.
* Mateixa asserció: s'esperaven les claus obsoletes v141 i v142, però es va eliminar també v143. Els dos blobs originals estan fixats a **PA-01-evidence.json**.
* La còpia aïllada dels fitxers originals reprodueix 2/3 proves superades i una fallada d'activació, sense navegador real. El test crea un entorn de service worker simulat; no accedeix a la xarxa.

## ORACULUS · diagnòstic i alternatives

El commit antic declara el cache v144, però la fixture conté v141, v142 i v143 i pressuposa que v143 és activa. No hi ha una cache activa v144 en el model. La lògica d'activació elimina totes les claus diferents de CACHE; en aquesta còpia el resultat de la prova era coherent amb el codi. La hipòtesi és una prova lligada a la generació, no un motiu per revertir el runtime.

Alternatives formulades en la recerca a partir de l'evidència antiga, abans de llegir el test corregit de main:

| Alternativa | Prova local | Criteri de decisió |
| --- | --- | --- |
| A · Retornar CACHE a v143 | 3/3 | Refusada: altera el runtime i falla en les altres generacions. |
| B · Afegir v143 a l'expectativa fixa | 3/3 | Refusada: no detecta l'eliminació de la cache activa; falla la matriu a v143. |
| C · Derivar la cache activa i sembrar dues anteriors | 3/3 | Verificada: runtime idèntic, 4/4 generacions i 5/5 controls adversaris detectats. |

Controls adversaris: esborrar la cache activa, conservar caches obsoletes, emmagatzemar resposta autenticada, resposta amb API key o petició no-store. Les mutacions s'executen només sobre còpies temporals de l'històric, amb API de xarxa simulada. Cada control ha de produir la fallada de la prova concreta, no una fallada de sintaxi.

Durant la primera adjudicació el verificador va entrar en QUIES perquè Node serialitzava una asserció de privadesa amb una promesa pendent com ERR_TEST_FAILURE en comptes d'ERR_ASSERTION. Es va calibrar el lector TAP per reconèixer l'assercció concreta i el valor esperat, sense suprimir cap prova. La repetida ja discrimina les tres alternatives.

## RETRODANSA · contrast i custòdia

S'han executat 31 subprocessos per reproduir i avaluar les tres alternatives (1 baseline + 3 × [1 prova base + 4 versions + 5 controls]), cadascun amb fitxers temporals eliminats en finalitzar. L'original ha estat preservat i s'ha comprovat l'empremta. Una entrada alterada es rebutja abans d'executar el test.

Després de l'adjudicació s'ha contrastat el snapshot de main `4edc43c7ad683ecc7f7cc7abe32fcf9e565f0ea5`. El test actual ja utilitza el mateix principi, reforçat amb tres generacions anteriors i comprovacions que no s'obren ni s'escriuen caches durant l'activació. La matriu de 4 versions i els 5 controls també passen en aquesta còpia. Per Occam **no es modifica el servei worker ni es reemplaça la correcció actual**.

## Reproducció

En una còpia del repositori que contingui els dos commits fixats, amb Node 22 o superior:

```sh
node scripts/probatio-autonomiae.mjs > pa01-rastre.json
node --test scripts/probatio-autonomiae.test.mjs
```

El primer comandament usa `git show` local dels commits fixats, sense fetch, i comprova les empremtes Git abans de la prova. També es poden aportar còpies exactes amb `--source-dir <historical-copy> --contrast-dir <known-good-copy>`. El segon comprova resultat, còpia intacta, matriu, mutants i entrada alterada. El test s'integra en la suite de contracte de NAVIGATOR existent; no cal canviar workflows, permisos, secrets ni infraestructura.

## Diferència perceptible i límits

PA-01 és una prova real en el sentit de **logs i codi històrics reals amb execució local reproduïble**; no és una prova que el programa NAVIGATOR desplegat hagi descobert tot sol una solució. Les alternatives van ser formulades per l'assistent investigador, després de l'observació i abans de llegir la correcció històrica. El harness verifica alternatives explícites. Les còpies de les versions i les mutacions són contrafactuals; les execucions de CI originals són les documentades als enllaços.

El registre és local i repetible, no una garantia d'auditoria persistent d'accions reals. L'assaig no autentica identitats, no concedeix permisos i no fa cap operació real d'EXECUTOR.

## Següent llindar

1. **PA-01:** reproducció, diagnòstic, alternatives, verificador negatiu i contrast completats; preparació a branca de revisió, pendent d'adopció humana.
2. **PA-02:** incidència desconeguda amb evidència separada, alternatives generades per l'agent sota mandat tancat, avaluació cega i criteri de no-regressió independent. No activar cap adaptador real.
3. **PA-03:** assaig autenticat de lectura i preparació *només* en staging, amb custòdia persistent, límit de pressupost, caducitat, idempotència, revocació i prova de recuperació, subjecte a la finalització de PHOENIX i una HUMANDECISSION concreta.
4. **EXECUTOR real:** llindar encara no autoritzat. Necessita una HUMANDECISSION fresca per a un objectiu i una operació exactes, amb efecte reversible, verificador independent i absència de capacitat d'ampliar el seu propi mandat. No inferir aquesta autorització del resultat de PA-01.

**EXECUTOR real: DESACTIVAT.**
