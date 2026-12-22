# INTERFACE VIVUM 0.1
Maqueta local, sense connexió. Dades exclusivament sintètiques de la instantània HD-210 de 2026-12-22 02:57 UTC, no estat en directe. Les respostes són assajos locals no verificats, no HUMANDECISSION ni autoritat. El silenci no genera cap resposta. Exportació JSON i persistència local; cap credencial ni petició externa. La versió actual funciona sense xarxa després de carregar els recursos; no garanteix una reobertura en fred offline.
## Validació
node --test experiments/interface-vivum/vivum.test.mjs
node experiments/interface-vivum/vivum.browser.test.mjs
PLAYWRIGHT_BROWSER=webkit node experiments/interface-vivum/vivum.browser.test.mjs
## Staging privat (fase separada)
Supabase conserva MIRALL, ORACULUS, ARCHIVUM i RECIPROCITAS. No exposar l'esquema de custòdia ni concedir EXECUTE de transition als clients. Abans d'una connexió en directe, verificar identitat humana individual, autorització limitada a staging, canal de lectura i resposta no operativa, revocació i aïllament. Cap clau privilegiada al navegador. No fusionar o desplegar sense HUMANDECISSION. No activar EXECUTOR real.
