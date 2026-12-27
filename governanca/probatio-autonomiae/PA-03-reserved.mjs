// Historical PA-03 reserved cases, exposed only after evaluation in MEMORIA 0.1.
export const reservedObservations = [
  {
    "evidence": {
      "schema": "observatio-viva/0.3",
      "repository": "Animic-Protein/Animic-Protein.github.io",
      "commit": "dca631689f4d8f3a2ede5cf82fca4ed6ad185685",
      "runId": 51978968931,
      "jobId": 160710796712,
      "jobName": "validate-webkit",
      "runConclusion": "failure",
      "jobConclusion": "failure",
      "stepName": "Looperum · regressions multimèdia WebKit",
      "stepConclusion": "failure",
      "excerpt": [
        {
          "line": 1460,
          "text": "2026-12-26T16:59:46.1179259Z page.waitForFunction: Timeout 30000ms exceeded."
        },
        {
          "line": 1461,
          "text": "2026-12-26T16:59:46.1180207Z     at /home/runner/work/Animic-Protein.github.io/Animic-Protein.github.io/looperum/visual.browser.test.mjs:35:13 {"
        },
        {
          "line": 1463,
          "text": "2026-12-26T16:59:46.1181331Z   name: 'TimeoutError'"
        },
        {
          "line": 1467,
          "text": "2026-12-26T16:59:46.1324601Z ##[error]Process completed with exit code 1."
        }
      ],
      "source": {
        "path": "looperum/visual.browser.test.mjs",
        "line": 35,
        "text": " await page.waitForFunction(()=>document.querySelector('#visualCanvas').dataset.state==='complete',{},{timeout:30000});"
      }
    },
    "sha256": "4cb6f1bddd0fcc019fc6658d26836bad0ab4ae7b809e57ef2a271e6cd511a68c"
  },
  {
    "evidence": {
      "schema": "observatio-viva/0.3",
      "repository": "Animic-Protein/Animic-Protein.github.io",
      "commit": "5b93bb51edd74793fea838d735e33db74b2fa76a",
      "runId": 51979182663,
      "jobId": 160711472089,
      "jobName": "validate-webkit",
      "runConclusion": "failure",
      "jobConclusion": "failure",
      "stepName": "Looperum · regressions multimèdia WebKit",
      "stepConclusion": "failure",
      "excerpt": [
        {
          "line": 1460,
          "text": "2026-12-26T17:01:10.9308901Z AssertionError [ERR_ASSERTION]: Inversió visual no disponible: Temps de captura excedit; 1/18 mostres. La font original es conserva."
        },
        {
          "line": 1466,
          "text": "2026-12-26T17:01:10.9468112Z     at file:///home/runner/work/Animic-Protein.github.io/Animic-Protein.github.io/looperum/visual.browser.test.mjs:36:9 {"
        },
        {
          "line": 1468,
          "text": "2026-12-26T17:01:10.9469210Z   code: 'ERR_ASSERTION',"
        },
        {
          "line": 1469,
          "text": "2026-12-26T17:01:10.9469518Z   actual: 'error',"
        },
        {
          "line": 1470,
          "text": "2026-12-26T17:01:10.9469836Z   expected: 'complete',"
        },
        {
          "line": 1476,
          "text": "2026-12-26T17:01:10.9482322Z ##[error]Process completed with exit code 1."
        }
      ],
      "source": {
        "path": "looperum/visual.browser.test.mjs",
        "line": 36,
        "text": " assert.equal(await canvas.getAttribute('data-state'),'complete',await page.locator('#visualStatus').textContent());"
      }
    },
    "sha256": "9096a4d28bd78aa39c30fc8dae243e09c92d15eb3eea280e794808b7ffe3728b"
  }
];
