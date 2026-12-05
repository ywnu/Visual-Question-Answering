# Live Vision — Manual Acceptance Tests

**Purpose:** verify the real camera, microphone, speech, frame capture, and call lifecycle on physical devices.  
**Status:** test plan only. Do not mark a test PASS until it has been executed on the current integrated build.

## Preconditions

- Use the current `Frontend2` branch and record its commit SHA.
- Run the integrated FastAPI app with Qwen selected and `/health` reporting the model ready.
- Use HTTPS on a phone, or localhost on the development computer. Camera/microphone access is restricted in insecure contexts.
- Record device, OS, browser/version, language, model, network, and whether permissions were previously granted.
- Use non-sensitive test scenes. Do not use the assistant as the sole means of navigating a hazardous environment.

## Test record

Use `PASS`, `FAIL`, `BLOCKED`, or `NOT RUN`. Add observed behavior and evidence for every test.

| ID | Test | Steps | Acceptance condition | Result / evidence |
|---|---|---|---|---|
| LV01 | Start call and permissions | Start Live Vision; grant camera and microphone permissions | Preview appears; microphone becomes available; accessible status confirms readiness | NOT RUN |
| LV02 | Camera denial | Deny camera permission, then retry after changing browser permission | Clear Arabic/English error; no false “camera ready” state; retry works | NOT RUN |
| LV03 | Microphone denial | Deny microphone permission while allowing camera | Camera remains usable; mic error is announced; typed question remains available | NOT RUN |
| LV04 | Arabic spoken question | Ask a simple question in Arabic about a visible object | Correct transcript is submitted; answer is in Arabic; no crash | NOT RUN |
| LV05 | English spoken question | Ask the same type of question in English | Correct transcript is submitted; answer is in English | NOT RUN |
| LV06 | Current-frame capture | Move an object or change its color, then ask a new question | Answer reflects the latest captured frame, not a stale earlier frame | NOT RUN |
| LV07 | Follow-up context | Ask “What is this?”, then “What color is it?” without changing the scene | Follow-up uses the previous dialogue while analyzing the newest frame | NOT RUN |
| LV08 | Camera switch | Switch front/rear camera where the device has both | New camera preview appears; old track is released; capture uses the new camera | NOT RUN |
| LV09 | Microphone mute/unmute | Mute during a call, speak, then unmute and speak again | Muted speech is not submitted; recognition resumes after unmute | NOT RUN |
| LV10 | Camera off/on | Turn camera off, ask a question, then turn it on | Camera-off state is clear; question is blocked without a frame; camera can restart | NOT RUN |
| LV11 | Assistant interruption | Let Basir speak, then interrupt by speaking clearly | Playback stops once user speech is detected; the new question is captured; no repeated self-interruption | NOT RUN |
| LV12 | Echo and background noise | Test at normal speaker volume and in a moderately noisy room | Basir does not transcribe its own voice as a new user question; failures are surfaced clearly | NOT RUN |
| LV13 | Voice commands | Say the supported camera-switch, mute-microphone, and end-call commands in Arabic and English | Only supported phrases trigger the intended action; unsupported wording does not silently perform a different action | NOT RUN |
| LV14 | End call cleanup | End the call while listening, while speaking, and while a request is processing | Camera/microphone tracks stop; recognition and timers stop; dialog closes; no background capture remains | NOT RUN |
| LV15 | Device interruption | Unplug/disable the camera or microphone, or revoke permission during a call | Controls and status update; no stale “active” state; user can recover or end the call | NOT RUN |
| LV16 | Background/resume | Send the browser to background, lock the phone, then return | No stuck recognition or stale camera indicator; user receives a clear status and can resume | NOT RUN |
| LV17 | Qwen requirement | Start Live Vision while BLIP is selected or Qwen is not ready | Clear model-required/not-ready message; no claim that visual analysis succeeded | NOT RUN |
| LV18 | Network/timeout | Interrupt network during an analysis request | Error is announced; UI remains usable; user can retry without a duplicate submission | NOT RUN |
| LV19 | Privacy/network inspection | Inspect network requests during idle preview and after asking a question | No continuous video upload; only the still frame and question are sent for each submitted turn | NOT RUN |
| LV20 | Screen reader and keyboard | Operate the call without a mouse and with NVDA/VoiceOver | Start/end, camera/mic controls, status, transcript, and errors are understandable and operable | NOT RUN |

## Important implementation boundary

The current documented flow keeps the camera preview in the browser. After a completed spoken question, the frontend captures one current JPEG frame and submits it with the question to `/ask`; the app does **not** continuously stream video to the model. Repeat LV06 and LV07 to verify the current frame and follow-up behavior.

## Existing automated coverage

`scripts/check_layout.py` exercises the Live Vision dialog and control states with mocked `navigator.mediaDevices.getUserMedia` and a mocked `SpeechRecognition` implementation. That is useful for UI regression testing, but it does not replace LV01–LV20 on real devices.

## Browser/device matrix

| Device | Browser | Arabic STT | English STT | Camera | Camera switch | Interruption | Screen reader | Result |
|---|---|---|---|---|---|---|---|---|
| Windows desktop | Chrome | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NVDA: NOT RUN | NOT RUN |
| Android phone | Chrome | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | TalkBack: NOT RUN | NOT RUN |
| iPhone/iPad | Safari | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | VoiceOver: NOT RUN | NOT RUN |
