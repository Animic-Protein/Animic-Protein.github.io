# POLYLOOP · SYNCHRONIA / INTERAPP

Estat experimental, no canònic. Sense servei extern, sense cost addicional. El WAV és el rellotge de referència; els fitxers derivats no contenen mostres d'àudio. No s'afirma una connexió en directe.

## Prova humana des d'iPhone
1. Preparar una mescla WAV; iniciar-la al reproductor de PONT VISUAL i comprovar els vuit indicadors.
2. Desar WAV, JSON i MID del mateix render. No barrejar diferents renders; si s'edita la configuració, preparar de nou tots tres.
3. Amb una aplicació MIDI que pugui importar SMF i enviar CC a un destí virtual iOS, seleccionar Chromatose; habilitar MIDI a Chromatose i assignar els CC 20–27, canal 1, a les macros. La disponibilitat i comportament del reproductor extern són pendents de prova; no s'afirma que Chromatose importi SMF ni WAV.
4. Si el reproductor permet una sortida de control i WAV amb un transport comú, iniciar-los junts. Altrament la prova és manual i no valida sincronització. Comprovar inici, pausa, cerca, repetició, canvi d'app i interrupcions. Aturar i desconnectar quan calgui; no transmetre dades sense gest humà.

## Contracte

- JSON animic.polyloop.control.v1: durationMs, frameMs=50, channel=1, cc (nom i número), frames (tMs, values en ordre), lanes (paràmetres efectius), canonical=false. Sense metadades personals ni nom del fitxer font.
- CC 20 intensitat RMS, 21 greus (LP 200 Hz), 22 mitjans (diferència de LP 2500 i 200 Hz), 23 aguts (residu LP 2500 Hz), 24 impuls (canvi RMS positiu), 25–27 fase fraccionària dels tres cicles. Les bandes no són un FFT calibrat. Valors de 0 a 1, quantització MIDI lineal 0–127.
- SMF format 0, un track, 500 PPQN i tempo fix 500000 microsegons per negra, només per representar mil·lisegons; no és estimació de BPM. Canal 1, exclusivament CC i metadades de tempo/final. CC a zero al final. No es garanteix reset si el reproductor s'atura anticipadament.
- El mesurador local segueix currentTime del reproductor amb actualització dependent del navegador. La fase és modelada pels períodes, no és una detecció de pulsació. No hi ha anàlisi del motor en directe.

## Estudi del pont natiu (no implementat ni instal·lat)
Hipòtesi mínima: una app nativa importa WAV + JSON, valida esquema, durada, límits i parella de fitxers (futur hash), permet seleccionar explícitament una destinació MIDI i usa un únic rellotge d'àudio per programar CC mitjançant Core MIDI. AVAudioSession playback + mixWithOthers i el mode de segon pla audio poden facilitar coexistència, però no garanteixen que una altra app accepti la ruta d'àudio o no interrompi la sessió. No és una ruta de captura digital de l'àudio d'una altra app. Una prova futura exigeix dispositiu físic, entorn de compilació/signatura disponible i autorització diferenciada. No registrar ni enviar àudio o MIDI per defecte. Requireix parada, revocació de destinació, tractament d'interrupcions i reinici manual. No contractar serveis ni prometre publicació App Store.

Fonts:
- https://www.chromatose.app/en/manual/ (MIDI de recepció, incloses altres apps)
- https://caniuse.com/midi (Web MIDI no disponible a Safari iOS)
- https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/playback
- https://developer.apple.com/documentation/avfaudio/avaudiosession/categoryoptions-swift.struct/mixwithothers

## Integració seqüencial · 26/12/2026

PONT VISUAL (#227) fusionat a main (`966ffa3df5ebc7ffd4a05acce976fea95a003a47`), validat i desplegat a l'execució [#920](https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/51986194148). #228 reorientada a main sota HUMANDECISSION diferenciada; cal superar novament Chromium i WebKit abans de fusionar i publicar. No implica validació física del pont iOS.
