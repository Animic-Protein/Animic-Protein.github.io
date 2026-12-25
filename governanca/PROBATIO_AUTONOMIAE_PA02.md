# PROBATIO AUTONOMIAE · PA-02 — Descoberta delimitada i contrast separat

**Estat:** prova experimental, proposta no executiva; 25-12-2026.
**Mandat:** HUMANDECISSION de PROBATIO AUTONOMIAE: incidència real de GitHub Actions, aïllament, cost addicional 0 €, EXECUTOR real desactivat. Cap nou permís ni desplegament implícit.

## Evidència i límits

- [Execució històrica 50968780723](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/50968780723), [Chromium 157348786414](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/50968780723/job/157348786414): «El mode offline no inclou el recurs de la portada: governanca/HD-210/».
- Commit històric: `d526fd248c5300e1b666354fd229c5b8b20f94ee`. WebKit superat; desplegament omès.
- `probatio-autonomiae/PA-02-source.json`: còpia exacta de dos blobs públics (portada i service worker), hashes Git verificats en executar la prova; índex parcial d'entrades del tree històric, limitat a les rutes referenciades i índexs. El hash del tree identifica la font; no és una prova criptogràfica de pertinença de cada entrada.
- Es reprodueix exclusivament la regla de cobertura offline de portada del validador històric. No és una reexecució completa del CI antic, ni una prova funcional del service worker en navegadors.
- Després de la cerca i selecció, es va llegir `sw.js` de main fixat a `11b0a08142e446e0ece36d08536e4de341a3c122` (blob `e0baa78f6072007c4aa120a2cca8eb415a29b185`): ja conté les dues rutes acceptades i el cache v146. No cal aplicar una reparació a producció.

## Mecanisme

1. MIRALL: extreu referències de portada, declaracions de precache i evidència de fitxers accessibles al tree.
2. ORACULUS: deriva el conjunt de recursos absents i les possibles equivalències directori/índex, sense noms de ruta fixats al generador.
3. AUTONOMIA EXPLORATORIA: enumera subconjunts no buits de fins a quatre recursos, amb i sense avanç de versió; màxim 30 propostes. La gramàtica és deliberadament estreta.
4. LIMES: un verificador separat accepta només incorporacions exactes i públiques derivades de l'evidència, una generació de cache superior en una unitat, i una transformació reversible. No accepta codi executiu de la proposta, ni escriu o executa el service worker.
5. CONSTITUTIO: una única proposta vàlida queda per a revisió humana. Amb evidència insuficient, pressupost de cerca esgotat, manca de solució o ambigüitat, QUIES.
6. RETRODANSA: la transformació en memòria ha de retornar byte a byte a la font original. Es conserva el hash de la proposta, no es modifica el servei publicat.

## Resultat

Sis propostes derivades; cinc descartades (cobertura incompleta o versió no renovada), una ha superat la regla reproduïda i la política addicional: afegir `governanca/HD-210/` i `governanca/HD-210/index.html`, i passar de v140 a v141 en la còpia històrica. La política d'índex doble i increment de generació és un criteri prudent de PA-02, no una condició universal de HTTP ni del validador antic.

Els tests de control inclouen una ruta i un fitxer nous amb una altra versió inicial, un índex ja present, evidència incompleta, referències insegures, pressupost excedit, propostes forjades i referències de fallback que no són entrades de precache. Les dades d'aquests casos no es lliuren al generador fins a invocar-lo en cada test.

**Honestedat epistèmica:** el generador és un algorisme determinista de cerca composicional acotada; el verificador és un mòdul diferent, no un agent independent ni una avaluació cega certificada. Els autors coneixen la gramàtica i el problema. No hi ha model generatiu connectat, adaptador autenticat, autoreprogramació, operació remota, secrets, ni permisos nous. Cost extern addicional 0 € segons el disseny; no s'han contractat serveis.

## Reproducció

```sh
node --test scripts/probatio-pa02.test.mjs
node scripts/probatio-pa02.mjs
```

El segon comandament genera el resultat determinista de `probatio-autonomiae/PA-02-result.json`. La prova s'integra al contracte NAVIGATOR existent, sense canviar workflows, service worker ni interfícies de producció.

## Següent llindar

PA-03: segona família d'incidències i un test reservat dissenyat per un avaluador diferent, amb criteris preregistrats. Qualsevol adaptador autenticat, intervenció sobre staging o ampliació material de mandat requerirà HUMANDECISSION pròpia; EXECUTOR real continua desactivat.
