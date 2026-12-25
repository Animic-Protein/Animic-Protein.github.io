# EXECUTOR · AUTONOMIA ADAPTATIVA 0.1

## HUMANDECISSION diferenciada · 2026-12-25

Resposta humana literal: «D’acord , autoritzo una HUMANDECISSION diferenciada».

Context: proposta immediatament anterior d'EXECUTOR · AUTONOMIA ADAPTATIVA, inicialment en sandbox. Interpretació operativa conservadora: autorització de desenvolupar i validar aquesta qualitat en un entorn sintètic local. No s'interpreta com una activació d'EXECUTOR real, un nou mandat autenticat, una fusió de PR o un desplegament.

Aquesta decisió no amplia AUTONOMIA EXPLORATORIA 0.1 (PR #217), ni reobre HD-210, HD-215 o PHOENIX. El canvi es prepara separadament, amb dependència de la branca de la PR #217, sense modificar main.

## Separació de responsabilitats

1. NAVIGATOR identifica i ordena alternatives per esforç. Les propostes no són permisos.
2. El llindar local de l'assaig fixa un objectiu sintètic exacte, operacions tancades, 4 intents màxims, 15 minuts i cost 0 €. La seva identitat no està autenticada; no confereix autoritat real.
3. EXECUTOR **sintètic** executa cada alternativa en una còpia de treball en memòria. El verificador avalua la còpia per separat; no accepta l'afirmació d'èxit de l'operació.
4. Si el resultat és verificat i el mandat segueix vigent, conserva l'estat sintètic. Si falla, RETRODANSA al punt de partida i una alternativa següent més adequada. Si l'evidència manca, el termini expira o els intents s'esgoten, QUIES. Una proposta externa només queda al llindar si l'evidència disponible és positiva; no s'executa.
5. Cada pas requereix recurs i revisió exactes. El reús d'una revisió queda denegat dins de la sessió; la revocació impedeix nous passos. La persona pot revertir fins i tot l'èxit sintètic, sense reobrir el mandat. El rastre és exportable i dissoluble, no persistent.

## Prova de diferència perceptible

| Cas | Resultat esperat |
| --- | --- |
| Dues causes locals de fallada | Reintent fallit, correccions parcials fallides i restaurades, correcció composta verificada. |
| Evidència interrompuda | No es conserva cap mutació; QUIES. |
| Efecte extern | Llindar HUMANDECISSION; no hi ha adaptador real. |
| Recurs o revisió incorrectes, revocació, caducitat, pressupost | Veto, sense ampliació ni reexecució. |

Els controls de fixture denominats Chromium i WebKit són predicats deterministes; **no** són execucions de navegadors. Les proves oficials són les de GitHub Actions. L'assaig no és un motor general d'autoreprogramació ni de reparació de producció.

## Límits i connexió futura

El codi no conté adaptadors de shell, GitHub, Supabase, credencials, xarxa ni escriptura persistent. Les alternatives són predefinides i la verificació és local. Un camp que declari actor humà és un gest local, no prova d'identitat. Les revisions i la revocació locals no són una garantia persistent ni un mecanisme de seguretat de producció.

Un EXECUTOR real necessitaria autorització explícita diferenciada d'activació, un adaptador d'efectes acotat i autenticat al servidor, verificació independent i idempotència persistent, revocació i pressupost vinculants; no es pot inferir aquest permís d'una prova verda.

**EXECUTOR real: DESACTIVAT.**
