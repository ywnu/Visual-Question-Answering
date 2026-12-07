"""Verify the 45-second reminder using a controlled browser clock and speech events."""
import argparse
import json
import os
import time

from playwright.sync_api import sync_playwright


SPEECH = """
window.rec = null;
window.SpeechRecognition = class {
  start() { window.rec = this; if (!window.holdStart) this.onstart(); }
  abort() { if (window.rec === this) window.rec = null; }
};
window.spoken = [];
window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
Object.defineProperty(window, "speechSynthesis", { value: {
  getVoices: () => [{lang:"en-US", name:"Test"}],
  addEventListener() {}, cancel() { window.utterance = null; },
  speak(u) { window.utterance = u; spoken.push(u.text); u.onstart(); }
} });
"""
AR = "أنا ما زلت معك، يمكنك سؤالي في أي وقت"
EN = "I’m still here. You can ask me a question anytime."


def wait_for(page, expression):
    deadline = time.monotonic() + 8
    while time.monotonic() < deadline:
        if page.evaluate(expression):
            return
        time.sleep(.03)
    raise AssertionError(expression)


def open_call(browser, url, language, screen_reader):
    page = browser.new_page(permissions=["camera", "microphone"], reduced_motion="reduce")
    prefs = dict(language=language, onboarded=True, screenReader=screen_reader, guidance=True)
    page.add_init_script("localStorage.setItem('basir.preferences.v1', " +
                         json.dumps(json.dumps(prefs)) + ");" + SPEECH)
    page.clock.install(time="2030-01-01T00:00:00Z")
    page.clock.pause_at("2030-01-01T00:00:02Z")
    page.goto(url)
    page.evaluate("""() => {
      const target = document.querySelector('#liveIdleNotice');
      window.notices = [];
      new MutationObserver(() => {
        if (target.textContent) notices.push(target.textContent);
      }).observe(target, {childList:true, subtree:true});
    }""")
    page.locator("#startLiveVision").dispatch_event("click")
    # Live Vision starts with the camera OFF for privacy. The microphone
    # must still listen so the user can turn the camera on by voice.
    wait_for(page, "document.querySelector('#liveMicToggle').getAttribute('aria-pressed') === 'true'")
    if not screen_reader:
        wait_for(page, "!!window.utterance")
        page.evaluate("utterance.onend()")
    page.clock.fast_forward(450)
    wait_for(page, "!!window.rec")
    # Start both tests exactly at an observed speech boundary.
    page.evaluate("() => { rec.onspeechstart(); rec.onspeechend(); }")
    return page


def speech_and_reconnect(browser, url):
    page = open_call(browser, url, "ar", True)
    advance = page.clock.fast_forward
    advance(40000)
    page.evaluate("rec.onspeechstart()")
    advance(60000)
    assert page.evaluate("notices") == []
    page.evaluate("rec.onspeechend()")
    advance(30000)
    page.evaluate("() => { window.holdStart = true; rec.onerror({error:'network'}); }")
    advance(1000)
    wait_for(page, "!!window.rec")
    advance(9000)  # Reconnect attempted, service has not started listening yet.
    assert page.evaluate("notices") == []
    page.evaluate("rec.onstart()")
    advance(14999)
    assert page.evaluate("notices") == []
    advance(1)
    assert page.evaluate("notices") == [AR]
    assert page.get_by_role("status").filter(has_text=AR).is_visible()
    advance(135000)
    assert page.evaluate("notices") == [AR] and page.evaluate("spoken") == []

    # Some browsers deliver a transcript without the speech boundary events.
    page.evaluate("""() => { window.holdStart = false; rec.onresult({resultIndex:0,
        results:[Object.assign([{transcript:'مرحبا'}],{isFinal:false})]}); }""")
    advance(20000)
    page.locator("#liveMicToggle").dispatch_event("click")
    advance(90000)
    assert page.evaluate("notices") == [AR]
    page.locator("#liveMicToggle").dispatch_event("click")
    wait_for(page, "!!window.rec")
    advance(24999)
    assert page.evaluate("notices") == [AR]
    advance(1)
    assert page.evaluate("notices") == [AR, AR]
    page.evaluate("() => { rec.onspeechstart(); rec.onspeechend(); }")
    advance(44000)
    page.locator("#liveEndCall").dispatch_event("click")
    advance(90000)
    assert page.evaluate("notices") == [AR, AR]
    assert not page.locator("#liveVisionDialog").is_visible()
    page.locator("#startLiveVision").dispatch_event("click")
    wait_for(page, "document.querySelector('#liveMicToggle').getAttribute('aria-pressed') === 'true'")
    advance(450)
    wait_for(page, "!!window.rec")
    advance(44000)
    assert page.evaluate("notices") == [AR, AR]  # A fresh call has its full budget.
    advance(1000)
    assert page.evaluate("notices") == [AR, AR, AR]
    page.close()


def processing_and_playback(browser, url):
    page = open_call(browser, url, "en", False)
    page.locator("#liveCameraToggle").click()
    wait_for(page, "document.querySelector('#liveVideo').videoWidth > 0")
    advance = page.clock.fast_forward
    requests = []
    page.route("**/ask", lambda route: requests.append(route))
    advance(30000)
    page.locator("#liveQuestion").fill("What is here?")
    with page.expect_request(lambda req: req.url.endswith("/ask")):
        page.locator("#liveAskForm").dispatch_event("submit")
    advance(90000)  # Hold the request, then exercise Basir's spoken error guidance.
    assert page.evaluate("notices") == [] and len(requests) == 1
    requests[0].abort()
    wait_for(page, "spoken.length === 2")
    advance(60000)
    assert page.evaluate("notices") == [] and not page.evaluate("!!window.rec")
    page.evaluate("utterance.onend()")
    advance(450)
    wait_for(page, "!!window.rec")
    advance(14999)
    assert page.evaluate("notices") == []
    advance(1)
    assert page.evaluate("notices") == [EN]
    assert page.evaluate("spoken.at(-1)") == EN and not page.evaluate("!!window.rec")
    page.evaluate("utterance.onend()")
    advance(450)
    wait_for(page, "!!window.rec")
    advance(180000)
    assert page.evaluate("notices") == [EN] and page.evaluate("spoken").count(EN) == 1
    assert page.locator("#liveVisionDialog").is_visible() and len(requests) == 1
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv("BASIR_TEST_CHROMIUM"),
            args=["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
        )
        try:
            url = parser.parse_args().url
            speech_and_reconnect(browser, url)
            processing_and_playback(browser, url)
            print("PASS: 45s of listening, speech reset, exclusions, single reminder, Arabic/English, hang-up")
        finally:
            browser.close()
