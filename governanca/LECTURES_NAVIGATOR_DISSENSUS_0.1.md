# LECTURES → NAVIGATOR / DISSENSUS 0.1

**Estat:** integració interpretativa en revisió · proposta no canònica  
**Procedència immediata:** síntesi de lectures aportada per Zardoz.  
**Abast:** evidència del resultat, reversibilitat i aturada/revocació.

## Estat epistèmic

Les tres lectures ofereixen orientacions per al disseny; les aplicacions següents són inferències, no resultats empírics demostrats per les fonts. Una resposta de l’agent que afirma haver acabat no prova que el resultat s’hagi produït ni que sigui correcte.

## Regles que s’incorporen

### 1. Comprovar el resultat

- NAVIGATOR ha de distingir entre proposta, autorització, execució i resultat observat.
- Una petició de treball pot declarar abans de l’execució quina evidència concreta permetria revisar-ne el resultat.
- El rastre ha d’identificar la font o l’artefacte, què s’ha comprovat, qui ho ha revisat i què continua incert.
- `not-executed`, `pending` o una declaració de l’agent no poden representar-se com a resultat verificat.
- DISSENSUS permet demanar o anotar evidència. La nota de la persona no és una validació automàtica ni una font corroborada.
- El rebuig no requereix justificació i no queda bloquejat per evidència absent.

### 2. Delimitar el desfer

Cada proposta d’acció reversible ha d’indicar quin estat previ o snapshot es conserva, qui pot autoritzar i executar-ne la restauració, i quins efectes ja comunicats, observats per tercers o executats externament queden fora de l’abast del desfer.

Revocar un mandat impedeix les operacions futures i cancel·la les peticions pendents dins del seu abast. No desfà efectes completats. Dissoldre o esborrar un rastre local elimina el registre local i no restaura dades ni retracta comunicacions externes. La restauració és una operació separada amb abast i autorització propis.

### 3. Fer visible qui pot aturar

- Abans d’iniciar una travessa, NAVIGATOR ha d’identificar qui pot aturar-la o revocar-ne el mandat.
- El registre d’aturada ha d’indicar quines peticions queden cancel·lades, quines accions ja s’han completat i quines qüestions resten pendents.
- Una persona que no tingui autoritat per executar una aturada ha de poder veure a qui escalar-la i quin estat queda pendent; el silenci no és autorització.
- DISSENSUS manté l’aturada i el rebuig com a sortides completes, sense insistència ni explicació obligatòria.

## Incorporació a les interfícies

- **NAVIGATOR 0.7 · zones:** el camp d’evidència queda vinculat als detalls de la petició i, per tant, a la seva empremta. La interfície explicita que l’adaptador no executa, no aporta evidència de resultat i que la revocació no desfà efectes previs. La restauració no està implementada.
- **DISSENSUS:** es poden registrar la petició d’evidència, el seu estat i una observació. El rastre marca aquestes dades com introduïdes per la persona i no verificades independentment. El rebuig sense justificació es manté disponible.

## Límit operatiu actual

NAVIGATOR 0.7 continua sent un preparador local `not-executed`; no llegeix ni modifica GitHub. Aquest canvi no crea un executor, no activa cap servei, no afegeix permisos, no restaura cap estat ni altera dades externes. Les afirmacions d’evidència i revisió continuen depenent de la persona fins que hi hagi una font verificable connectada.

## Revisió humana

Aquesta incorporació implementa controls d’interfície i contracte perquè la persona els pugui revisar. No canonitza les lectures ni autoritza fusions o desplegaments.
