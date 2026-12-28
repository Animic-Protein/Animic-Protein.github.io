# BIGLAB · SPECTRUM VIVUM 0.5
28-12-2026 · pilot de revisió no canònic de MUTATIO MAGNA

## Intent
Unitat visual sense uniformitat creativa: identitat perceptible en el pas Llindar → BIGLAB → Creature, no redisseny massiu. Reutilitzar la paleta ja existent a BIGLAB i la seva làmina original, sense crear ni substituir imatges. Cap relació funcional amb SPECTRUM ANNALIS. Base: main dd007a42f21b7605fe69e019ff6c74e09c616092, fusió PR #243. Es conserva la fotografia històrica fixada d'UNICUS 0.4.

## Diferència mínima
Un únic recurs estàtic local `assets/spectrum-vivum.css`. Opt-in explícit `data-ap-spectrum="0.5"` en només tres pàgines. Accent dels títols i enllaços de travessa compartits, no regles globals a la resta d'instruments ni als controls creatius. Obsidiana #081117, mineral #101D23, pergamí #F3E9D7, ambre #FFC385 i cian #91DED7. El cian indica focus i l'ambre indica enllaç de travessa; el text d'acció continua essent explícit (no depèn del color). Fons, ornaments, tipografia, imatges, animacions originals i identitats funcionals es mantenen. La relació de luminància calculada de l'ambre sobre mineral és 10,96:1, la del cian sobre mineral 11,16:1 i la del pergamí sobre mineral 14,28:1; no equivalen a auditoria de tota la UI.

A Creature s'afegeix l'enllaç directe de retorn a BIGLAB; el retorn preexistent a Còdex es manté. A Llindar i BIGLAB els enllaços de travessa existents adopten l'estil comú. La navegació continua amb enllaços natius, sense JS. No es modifica el codi dels departaments ni l'entrada canònica ENTRAR. Les claus de memòria, els fragments i els arranjaments es preserven; no s'han llegit dades reals.

## Accessibilitat i cache
Objectius verificables del pilot: alçada mínima 48 px, focus de contorn cian 3 px, reflow de les travesses i retorn accessible a 320/390/1440 px, funcionament sense JS i amb prefers-reduced-motion. S'estenen les regressions de BIGLAB a les tres superfícies, amb comprovació dels estils computats, teclat i navegació. L'accés offline utilitza la cache canònica v156; l'única nova entrada és el full d'estil. El CSP de BIGLAB admet només CSS del mateix origen a més del CSS inline preexistent; `connect-src 'none'`, scripts i la resta de directives es conserven. No hi ha CSS extern, font remota, analítica, credencial, nova dependència o servei.

ACCESSIBILITAT TRANSVERSAL 1.0 exigeix prova física iPhone/VoiceOver o lector equivalent quan sigui pertinent. Chromium i WebKit són necessaris, però no substitueixen aquesta verificació humana ni una revisió completa de contrast, zoom o contingut audiovisual.

## Custòdia, retrodansa i límits
Preparació a branca de revisió. No modificar PONS, HD-210, PHOENIX, NAVIGATOR TOTAL, cap mandat, clima de permissos, permisos GitHub, drets artístics ni bases de dades. EXECUTOR real no activat. Cost addicional contractat 0 €. La làmina original conserva el blob fb71d5c0454f9cab9113e427ada25128e6d633da. Retirar l'opt-in i el vincle CSS retorna a l'estil anterior; una reversió del canvi en cache ha d'incrementar la versió en lloc de reusar v155. Fusió i desplegament d'aquest pilot només amb HUMANDECISSION específica i dues validacions superades.

Següent: comprovar amb persones la comprensió de les tres travesses i els retorns (inclosa prova Safari/VoiceOver); després estendre només el vocabulari compartit necessari a altres instruments, preservant-ne les funcions. COMMUNITAS i OPERAPUS continuen com a objectius artístics, no com a justificació per recollir informació o modificar autoritat.
