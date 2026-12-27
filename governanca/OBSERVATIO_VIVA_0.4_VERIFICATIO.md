# OBSERVATIO VIVA 0.4 · VERIFICATIO
**HUMANDECISSION 27-12-2026:** preparació en branca aïllada i validacions Chromium/WebKit, 0 € addicionals, EXECUTOR real desactivat. Sense fusió ni desplegament.

## Navalla d'Occam i frontera de confiança
El mòdul experimental `observatio-viva-04.mjs` no substitueix ni importa el motor 0.3 a producció. L'API separada `observeVerifiedEvidence(record)` accepta la forma de registre 0.3 existent, en comprova els límits i l'empremta SHA-256, i exigeix una coincidència amb el catàleg fix, revisable al repositori i no ampliable pel caller. Les 20 empremtes corresponen a 5 registres PA-03, 12 PA-04 i 3 reservats. El catàleg no conté respostes esperades. Un digest recalculat sobre un extracte fabricat no entra al catàleg; no pot atribuir-se NEED. Una còpia exacta d'un extracte admès només és una observació històrica, no un estat actual ni un permís.

S'ha contrastat de nou la conclusió de run/job/pas, el checkout i totes les línies dels 12 extractes de PA-04 amb la lectura GitHub, i la línia de font exacta dels 4 registres que la porten. Els 5 PA-03 es preserven amb les empremtes canòniques prèvies; els 3 reservats procedeixen dels logs i metadades de les execucions identificades abans d'obrir els logs. `PA-04-corpus.json` conserva els bytes del dossier original: SHA-256 `1e1be3b348cbb9dbfff17917d433bd8d2e6afbd11fc22789197ec7a9f4ccee34`. Els identificadors de run/job i checkout són al corpus.

La confiança és **vinculació a un catàleg d'extractes contrastats durant la revisió**, no autenticació criptogràfica de GitHub, signatura, monitoratge en viu o garantia que les parts omeses del log no siguin rellevants. Qualsevol nova entrada requeriria revisió externa al classificador i una decisió diferenciada. La resposta conserva `authenticity: curated-source-not-independently-authenticated` i distingeix `verification: pinned-curated-catalog-match`. Les observacions desconegudes donen QUIES. No hi ha credencials, xarxa al mòdul, emmagatzematge, importació a MEMORIA, adaptador ni acció correctiva.

## Regles corregides
- Admetre `browser.test.mjs` i noms acotats `*.browser.test.mjs`; la font ha de coincidir exactament amb el primer marc. S'admet un helper amb un sol caller del mateix fitxer i declaració compatible. Marcs ambigus o fora de context donen QUIES.
- Mantenir triple estat, diagnòstic explícit, sortida no zero i font compatible; locator.tap, errors interns del navegador, cancel·lacions i errors aliens donen QUIES.
- Els marcadors d'èxit són acotats a job/pas/motor i formats constatats; no s'interpreta qualsevol OK com a èxit. Rebuig d'estats o diagnòstics contradictoris.
- Preservar el detector 0.3, el catàleg PA-03, MEMORIA EXPERIENTIAE 0.2 (clau, esquema i fitxers), UI, SW, mandats i workflows. El mòdul 0.4 **no està connectat** a la interfície ni a cap iniciativa; només proves aïllades.

## Resultat local, abans de CI
| Conjunt | 0.3 | 0.4 |
|---|---:|---:|
| PA-04 concordança semàntica | 7/12 | 12/12 |
| NEED real | 0/1 | 1/1 |
| Fals NEED negatius històrics | 0/11 | 0/11 |
| NO-NEED reconeguts | 0/4 | 4/4 |
| PA-03 casos originals | 5/5 | 5/5 classificacions preservades |
| Registre #835 completament fabricat i rehashat | NEED | QUIES: unverified-provenance |

Proves Node locals: 22/22 (7 VERIFICATIO, 5 PA-03, 10 MEMORIA). Les 14 mutacions parcials/inconsistents estan refusades (QUIES), a més dels intents d'injectar el catàleg i la falsificació completa. Es verifica que ni la resposta ni una mutació posterior alteren el registre admès.

## Contrast reservat: limitació explícita
Pla local fixat abans de recuperar els logs reservats: `PA-04-holdout-plan.md` SHA-256 `4f61c5faa25962a35166be76c5cb59021c52fc33fa3d07f3c9ef80fa8d201fa0`. Mòdul de regles escrit abans dels logs SHA-256 `0039bfd5aee38b453a5fdc482874fff73408f9378b33fb5de11e29410e1f3e89`. No hi ha segell de temps extern ni avaluador independent; selecció intencional per metadades.

| ID i cas | Etiqueta de referència | Observat |
|---|---|---|
| H01 BIGLAB, run 52049619758 / job 160937315290 | NO-NEED | QUIES, missing-success-marker |
| H02 INTERFACE VIVUM, run 50961752414 / job 157325606552 | NO-NEED | QUIES, missing-success-marker |
| H03 Cambra Nua, run 42296761848 / job 128163909450 | QUIES | QUIES, inconclusive-status |

Resultat reservat 1/3 concordances, 0 falsos NEED en 3 negatius respecte de NEED; **cap generalització demostrada de NO-NEED**. No hi ha NEED reservat, de manera que no s'estima sensibilitat fora del corpus de desenvolupament. No s'han ajustat les regles a aquests logs. PA-04 és el corpus de desenvolupament, no una prova independent del refinament que hi hem fet. Es manté pendent una altra franja de casos desconeguts i una decisió humana sobre els formats nous.

## Validacions i retrodansa
El contracte NAVIGATOR i la travessa de zones existents incorporen les proves de 0.4, en Chromium i WebKit, sense modificar els workflows ni els permisos. La travessa executa el mòdul real en el navegador, comprova casos PA-04/reservats i falsificació, i preserva byte a byte la memòria creativa existent. Les regressions 0.3/MEMORIA segueixen intactes. CI no equival a prova física de Safari iPhone. Cap desplegament de branca; tancar l'esborrany és reversible i no requereix migrar ni esborrar dades. Fusió i desplegament necessiten nova HUMANDECISSION, i no activen EXECUTOR.
