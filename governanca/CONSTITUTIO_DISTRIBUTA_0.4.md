# CONSTITUTIO DISTRIBUÏDA 0.4 · INTEGRATIO P6 — etapa 1

31-12-2026. **Adaptador executable fora de línia, només evidència, en sandbox.**
Base: PR #241, commit daa5cccf45a77804c4dfddef37cb6562888dd1c1.
Autorització de l'usuari per iniciar la integració P6; no és un dispatch autenticat
ni autoritza ampliar zones, crear serveis, transferir dades o efectuar una nova
lectura d'ACTIVATIO. P3, la font independent d'autoritat i la primera invocació
nova requereixen decisió específica. Cost addicional 0 EUR.

## Contracte i travessa

`rebut històric → MIRALL (evidència) → TESTIMONIUM (contrast) → ORACULUS (incertesa) → ARCHIVUM (candidat)`

- **MIRALL:** analitza l'esquema exacte ACTIVATIO 0.1, reconstrueix el digest del
  mandat, comprova actor/repositori/operacions/recursos, màxim dues peticions,
  15 minuts de finestra, correlació amb el commit, metadades i estats. El digest
  local no autentica l'origen. No torna a executar la petició.
- **TESTIMONIUM:** signatures Ed25519 sobre l'esquema, testimoni, digest del
  mandat i digest normalitzat del rebut. Claus públiques de registre local
  separat del paquet, dominis **de fixture** i llindar de dos. Una mateixa clau
  no compta com diverses identitats; duplicat, revocació, divergència i entrada
  invàlida no fabriquen autoritat. Es conserva el testimoni vàlid revocat com
  a evidència històrica dins una nova projecció, no es reautoritza.
- **ORACULUS:** QUIES davant manca de quòrum, contradicció, prova invàlida,
  incertesa, resposta incompleta o CI no satisfactòria. Fins i tot el resultat
  positiu és `CORROBORATED_FIXTURE_ONLY`, no acreditació d'independència real.
  El resultat agregat del run no certifica individualment Chromium i WebKit.
- **ARCHIVUM:** retorna un candidat de registre complet amb rebut normalitzat,
  testimonis verificats, procedència i digest estables. Una nova valoració
  genera un identificador de candidat diferent; repetir la mateixa valoració
  és idempotent. Localitzador desconegut = null; estat `external_unverified`.
  No escriu, no substitueix, no promociona, no canonitza ni promet custòdia
  persistent. Cap connexió amb Supabase, Airtable, HD-210 o PHOENIX.

## Ús local

Node 22 o superior. El CLI només llegeix JSON limitat (stdin i, opcionalment,
un fitxer de registre), escriu la projecció a stdout i retorna codi 2 en QUIES,
0 en corroboració de fixture. No llegeix tokens, entorn GitHub ni credencials.
El paquet de stdin té les claus `receipt` (rebut ACTIVATIO 0.1) i, opcionalment,
`witnesses` (array). El registre separat és una llista de
`{witness,domain,publicKey,revoked}`, amb clau pública Ed25519 PEM i revocació
booleana; no inclou claus privades. No confiar en un registre lliurat pel
mateix emissor com a font independent. El CLI rebutja camps inesperats.

```sh
node governanca/constitutio-postgres/integratio-cli.mjs < paquet.json
node governanca/constitutio-postgres/integratio-cli.mjs registre-fixture.json < paquet.json
node --test governanca/constitutio-postgres/integratio.test.mjs
```

## Verificació

Nou casos absoluts de sandbox: P6.1–P6.9. La CI conserva P5.1–P5.6,
ACTIVATIO, PostgreSQL 17 i el doble control Chromium/WebKit. El workflow de
deploy canònic no canvia. Es manté QUIES si es perd la font d'autoritat.

Contrast de compatibilitat fora de línia amb el rebut històric ja existent
del run 52138451877 (job 161221499010), 27-12-2026. No s'ha reproduït el
dispatch ni les dues lectures. El rebut es reconeix i es projecta amb
2/2 lectures, cap escriptura i `QUIES / insufficient-fixture-domains`.
Rebut normalitzat SHA-256:
0d1b6e5f8857250d5114d9fda94d5e194d970dad6140cb0f766cdbf945a16a53.
La prova de compatibilitat no converteix el JSON en autoritat ni demostra
independència dels testimonis. No incorporem el rebut original al repositori.

## Portes encara pendents

- P3: staging persistent i font d'autoritat externa a les còpies, amb cost
  verificat i una HUMANDECISSION específica; no es reutilitzen altres serveis.
- P4: fites 0.1–0.2 acrediten fixture d'un node compartit. No acrediten fencing
  extern, pèrdua completa del node, independència operativa ni HA.
- P5: adaptar els candidats a la custòdia real dels tres òrgans, sense poder
  de transició; revisar identitat, privacitat i revocació i conservar incertesa.
- P6 següent: contracte de mandat autenticat individual exactament delimitat
  (actor, zona, recurs, operació, digest, vigència, pressupost; sense wildcard);
  reservar i revalidar atòmicament, no repetir una acció incerta. No canviar
  l'EXECUTOR ni iniciar un dispatch sense decisió separada.

Cap efecte extern ni activació operativa real. Branca aïllada i PR esborrany;
fusió i desplegament subjectes a revisió humana.
