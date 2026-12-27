// Curated, public, historical GitHub Actions excerpts; no executable log content.
export const observations = [
  {
    "evidence": {
      "schema": "observatio-viva/0.3",
      "repository": "Animic-Protein/Animic-Protein.github.io",
      "commit": "04994cfcd5aa4e935098c6aad54f4941b71e7c89",
      "runId": 51978756788,
      "jobId": 160711016028,
      "jobName": "validate-webkit",
      "runConclusion": "failure",
      "jobConclusion": "failure",
      "stepName": "Looperum · regressions multimèdia WebKit",
      "stepConclusion": "failure",
      "excerpt": [
        {
          "line": 1711,
          "text": "2026-12-26T16:59:59.5576255Z page.waitForFunction: Timeout 30000ms exceeded."
        },
        {
          "line": 1712,
          "text": "2026-12-26T16:59:59.5576653Z     at /home/runner/work/Animic-Protein.github.io/Animic-Protein.github.io/looperum/visual.browser.test.mjs:35:13 {"
        },
        {
          "line": 1714,
          "text": "2026-12-26T16:59:59.5577099Z   name: 'TimeoutError'"
        },
        {
          "line": 1718,
          "text": "2026-12-26T16:59:59.5706929Z ##[error]Process completed with exit code 1."
        }
      ],
      "source": {
        "path": "looperum/visual.browser.test.mjs",
        "line": 35,
        "text": " await page.waitForFunction(()=>document.querySelector('#visualCanvas').dataset.state==='complete',{},{timeout:30000});"
      }
    },
    "sha256": "75397c7d618a21ca3a47cd6c759bfce960bbf28184642e6a5cfd988f5033bcd2"
  },
  {
    "evidence": {
      "schema": "observatio-viva/0.3",
      "repository": "Animic-Protein/Animic-Protein.github.io",
      "commit": "13cf8a6bd908f92211898d2ef3e38e82ef9a7c8f",
      "runId": 51978983688,
      "jobId": 160710844616,
      "jobName": "validate-webkit",
      "runConclusion": "failure",
      "jobConclusion": "failure",
      "stepName": "Looperum · regressions multimèdia WebKit",
      "stepConclusion": "failure",
      "excerpt": [
        {
          "line": 1460,
          "text": "2026-12-26T16:59:09.8861644Z AssertionError [ERR_ASSERTION]: Inversió visual no disponible: Temps de descodificació excedit (seeked/loadeddata/canplay/timeupdate; readyState=3; seeking=true; time=0.041666666666666664). La font original es conserva."
        },
        {
          "line": 1466,
          "text": "2026-12-26T16:59:09.8863601Z     at file:///home/runner/work/Animic-Protein.github.io/Animic-Protein.github.io/looperum/visual.browser.test.mjs:36:9 {"
        },
        {
          "line": 1468,
          "text": "2026-12-26T16:59:09.8864288Z   code: 'ERR_ASSERTION',"
        },
        {
          "line": 1469,
          "text": "2026-12-26T16:59:09.8864498Z   actual: 'error',"
        },
        {
          "line": 1470,
          "text": "2026-12-26T16:59:09.8864704Z   expected: 'complete',"
        },
        {
          "line": 1476,
          "text": "2026-12-26T16:59:09.9019619Z ##[error]Process completed with exit code 1."
        }
      ],
      "source": {
        "path": "looperum/visual.browser.test.mjs",
        "line": 36,
        "text": " assert.equal(await canvas.getAttribute('data-state'),'complete',await page.locator('#visualStatus').textContent());"
      }
    },
    "sha256": "e47d0f9450eb35483e7e0e509c436ab871c501d95dd86f0e212f194411343e65"
  },
  {
    "evidence": {
      "schema": "observatio-viva/0.3",
      "repository": "Animic-Protein/Animic-Protein.github.io",
      "commit": "04d349bcb289c9fd7478380653c81ff91219efbc",
      "runId": 51979397420,
      "jobId": 160712109014,
      "jobName": "validate-webkit",
      "runConclusion": "success",
      "jobConclusion": "success",
      "stepName": "Looperum · regressions multimèdia WebKit",
      "stepConclusion": "success",
      "excerpt": [
        {
          "line": 1455,
          "text": "2026-12-26T17:02:38.0980417Z Looperum: selector mòbil, WAV, descodificació i reinici IN/OUT OK (webkit)"
        },
        {
          "line": 1456,
          "text": "2026-12-26T17:02:43.6542779Z MOVIOLA VISUAL: 18 reverse frames, blue→green→red, cancellation and native playback OK (webkit)"
        }
      ],
      "source": null
    },
    "sha256": "36c9c8e93c817a4d2282757aff56b41be4cb2829be5a3c2f757b623c4a8531dd"
  }
];
