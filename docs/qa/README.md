# Basir integration test record

## Frontend2 interface verification

The updated frontend was served by FastAPI. Chromium and WebKit exercised all five preference menus in onboarding and settings. Each engine checked the three settings lists at nine viewport widths in Arabic and English. Options stayed inside the viewport, Escape returned focus, Enter applied the highlighted option, and Tab committed the selection. Switching languages retained the file and question.

Chromium checked the layout from 320 to 1920 CSS pixels, Arabic and English text at 130%, and the physical slider endpoints in both directions. Visible workspace buttons and the team disclosure measured at least 44 by 44 CSS pixels in the tested layouts. axe-core reported no violations under the selected WCAG 2.x A/AA tags on the welcome dialog, three Arabic workspace sizes, open mobile list, English high-contrast enlarged workspace and actual answer view. Screen reader announcements on physical devices still need manual verification.

The voice-state test exercised real browser audio playback with a local WAV, including stop and natural completion. Recognition lifecycle callbacks were simulated. The orb kept its angular position when changing direction and stopped rotating under either reduced-motion setting. Hardware microphone dictation, the four ElevenLabs voices, and RTX 3050 inference remain unverified in this revision.

The revised interface submitted the original Basir logo to Qwen on CPU in both languages. The English answer was “The logo is purple.” The Arabic answer was “اللون الأرجواني”. The browser also exercised a virtual camera capture, drag and drop, file replacement and removal, validation, follow-up and clearing the session history. Eleven Python tests passed.

[Desktop](basir-1440.webp) · [Tablet](basir-768.webp) · [Mobile](basir-390.webp) · [Mobile voice options](basir-switches-390.webp) · [Actual Qwen answer](basir-answer.webp)

The hosted preview serves the frontend. Full VQA and server-generated speech run from the same-origin FastAPI deployment documented in the project README.


### Files changed on Frontend2

| Files | Change |
| --- | --- |
| `frontend/index.html`, `frontend/style.css`, `frontend/i18n.js` | Bilingual forms, focus states, typography and responsive layout |
| `frontend/choices.js`, `frontend/settings.css` | Keyboard-operable lists, settings groups, switches and reading-speed controls |
| `frontend/script.js`, `frontend/speech.js` | Preference synchronization and orb response to recognition, playback and inference |
| `frontend/assets/basir-eye.webp`, `frontend/assets/basir-eye-icon.png` | Transparent, higher-contrast versions of the original artwork |
| `package.json`, `scripts/browser_acceptance.py`, `scripts/check_layout.py` | Syntax checks, browser acceptance and reproducible screenshots |
| `README.md`, `README_AR.md`, `docs/qa/` | Running instructions, verification record and device captures |

## Real model calls

Both the API and Chromium submitted a generated 320 × 320 image containing a red circle on a white background. FastAPI reported Qwen/Qwen2.5-VL-3B-Instruct on CPU with BF16 and BLIP fallback disabled. Each browser response appeared in the conversation, and the two entries appeared in the session history. These times come from the API test after model loading.

| Question | Actual answer | Time |
| --- | --- | --- |
| What color is the circle? | The circle is red. | 9.8 s |
| ما لون الدائرة؟ | اللون الأحمر | 6.9 s |

The integration environment used Python 3.12 and PyTorch 2.9.1+cpu. These two questions verify image-question-answer integration. Accuracy on natural photographs, Windows 3.11.9 with CUDA 12.8, and Qwen 4-bit memory use on the RTX 3050 Laptop 4 GB still need measurement. In a separate CPU test, BLIP returned “black” on a solid blue image. Its English API path worked and its prediction was incorrect. In BLIP mode, submitting an Arabic question gives a language-unavailable message.

## Interface and accessibility

- Chromium exercised Arabic RTL and English LTR at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. The document fit the viewport in every case.
- First-run preferences persisted after reload. Keyboard activation started the assistant, follow-up returned focus to the question, and Escape closed the settings sheet and restored focus. The interface retained the selected image and typed question when switching languages.
- Tested a virtual camera frame, a PNG file, a browser drop event and replacement through the file chooser. Tested removal, submitting a question, session history, clearing the history and guidance on submission with no image.
- Automated axe-core checks reported zero violations on the Arabic welcome dialog, Arabic workspace at 390/768/1440 pixels, Arabic mobile settings, the English answer view, and the English enlarged-text high-contrast mobile view. Physical mobile devices, NVDA and VoiceOver still require hands-on testing.
- A missing speech voice produced an accessible text message. Recording with a real microphone, audible device voice quality and all four ElevenLabs voices still need testing with devices and the team’s chosen voice IDs.
- The browser used same-origin /health and /ask successfully. The previous Chrome ALPN failure could not be reproduced. Its original TLS/proxy cause is unconfirmed.
- Eleven Python tests passed. The JavaScript syntax check passed for the interaction, voice and translation modules.

## Voice panel and control revision

Chromium and WebKit 26 on Linux exercised the redesigned controls in Arabic and English at all nine widths above. The check used touch events for the welcome and settings switches, Space to reverse a change, Escape to close the mobile sheet and restore focus, and the help and stop actions. The screen reader preference disabled automatic speech controls as expected. The orb stayed square in its layout box with a circular SVG silhouette, the document had no horizontal overflow, and all six tested actions had a target of at least 44 by 44 CSS pixels. A physical iPhone Safari check is still pending.

The three workspace screenshots and the [mobile settings screenshot](basir-switches-390.webp) show the revised interface. The Qwen conversation screenshot below records the earlier inference test before the visual revision.

## Reproduce

Run the Python tests with `python -m pytest tests -q` and JavaScript checks with `npm run check`. Run `python scripts/check_qwen.py` against a running Qwen server for the bilingual image check. For browser acceptance, install Playwright and Chromium, then run `python scripts/browser_acceptance.py`. BASIR_TEST_CHROMIUM and AXE_PATH optionally select an installed Chromium executable and a local axe-core bundle.

[Desktop, 1440 px](basir-1440.webp) · [Tablet, 768 px](basir-768.webp) · [Mobile, 390 px](basir-390.webp) · [Arabic answer from Qwen](basir-qwen-ar.webp)
