"""Exercise Live Vision recovery in Chromium using injected recognition events and virtual media."""
import argparse
import os

from playwright.sync_api import expect, sync_playwright


FAKE_RECOGNIZER = """
localStorage.setItem("basir.preferences.v1", JSON.stringify({
  language: "ar", onboarded: true, screenReader: true, guidance: false
}));
window.attempts = [];
window.SpeechRecognition = class {
  start() {
    attempts.push(this);
    // Keep copies so tests can deliver already-queued events after abort().
    this.fail = this.onerror;
    this.end = this.onend;
    this.result = this.onresult;
    if (window.nextStart === "hang") { window.nextStart = null; return; }
    this.onstart();
  }
  abort() {}
};
window.finalEvent = {resultIndex: 0, results: [
  Object.assign([{transcript: "ما لون المربع؟"}], {isFinal: true})
]};
"""


def exercise(browser, url):
    page = browser.new_page(permissions=["camera", "microphone"], reduced_motion="reduce", bypass_csp=True)
    page.add_init_script(FAKE_RECOGNIZER)
    errors, submissions = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # Freeze browser timers so retry-state assertions are deterministic.
    page.clock.install(time="2030-01-01T00:00:00Z")
    page.clock.pause_at("2030-01-01T00:00:02Z")
    # Hold the request to test duplicate and late events during processing.
    page.route("**/ask", lambda route: submissions.append(route))
    page.goto(url)
    page.click("#startLiveVision")
    mic = page.locator("#liveMicToggle")
    status = page.locator("#liveCallStatus")
    # This test exercises actual question submission/recovery, so enable the
    # camera explicitly; camera-off voice control is covered by check_live_commands.py.
    page.wait_for_function("document.querySelector('#liveMicToggle').getAttribute('aria-pressed') === 'true'")
    page.locator("#liveCameraToggle").click()
    expect(page.locator("#liveCameraToggle")).to_have_attribute("aria-pressed", "true")
    page.clock.fast_forward(450)
    # Reset the recognizer once after the camera transition so this test's
    # retry counter starts from a clean, stable listening session.
    mic.click()
    expect(mic).to_have_attribute("aria-pressed", "false")
    page.evaluate("attempts.length = 0")
    mic.click()
    expect(mic).to_have_attribute("aria-pressed", "true")

    def turns():
        return page.evaluate("attempts.length")

    def wait_for_attempt(n):
        page.wait_for_function("(n) => attempts.length >= n", arg=n, timeout=10000)
        assert turns() == n

    def fail(error="network"):
        page.evaluate("""(error) => {
          const rec = attempts.at(-1);
          rec.fail({error});
          rec.end();
        }""", error)

    def advance(ms):
        page.clock.fast_forward(ms)

    wait_for_attempt(1)
    expect(page.locator("#liveSend")).to_be_enabled()
    assert page.evaluate("attempts[0].lang") == "ar-SA"
    assert not submissions

    # Repeated error/end pairs each own one delayed retry, even after onstart.
    for n, delay in enumerate([1000, 2000, 4000], start=1):
        fail()
        expect(mic).to_have_attribute("aria-pressed", "true")
        expect(status).to_contain_text(str(n))
        advance(delay - 150)
        assert turns() == n
        advance(151)
        wait_for_attempt(n + 1)
    fail()
    expect(mic).to_have_attribute("aria-pressed", "false")
    expect(status).to_contain_text("ثلاث")
    advance(20000)
    assert turns() == 4 and not submissions
    expect(page.locator("#liveSend")).to_be_enabled()

    # Manual restart creates a fresh budget. A final is consumed only once.
    mic.click()
    wait_for_attempt(5)
    fail()
    advance(1001)
    wait_for_attempt(6)
    with page.expect_request(lambda r: r.url.endswith("/ask")):
        page.evaluate("""() => {
          const rec = attempts.at(-1);
          rec.result(finalEvent);
          rec.result(finalEvent);
          rec.fail({error:"network"});
          rec.end();
        }""")
    expect(status).to_contain_text("إطار")
    advance(6000)
    assert turns() == 6 and len(submissions) == 1
    submissions[0].abort()
    expect(page.locator("#liveSend")).to_be_enabled()
    advance(500)
    wait_for_attempt(7)
    fail()
    expect(status).to_contain_text("1")
    mic.click()
    advance(20000)
    assert turns() == 7
    expect(mic).to_have_attribute("aria-pressed", "false")

    # A missing start event times out. Hang-up cancels its scheduled retry.
    page.evaluate("window.nextStart = 'hang'")
    mic.click()
    wait_for_attempt(8)
    advance(12001)
    expect(status).to_contain_text("المحاولة")
    page.click("#liveEndCall")
    advance(20000)
    assert turns() == 8

    # Queued events from the old call cannot affect the next one.
    page.click("#startLiveVision")
    wait_for_attempt(9)
    page.evaluate("() => { attempts[7].result(finalEvent); attempts[7].end(); }")
    fail("not-allowed")
    advance(20000)
    expect(mic).to_have_attribute("aria-pressed", "false")
    expect(status).to_contain_text("لم يُسمح")
    assert turns() == 9 and len(submissions) == 1 and not errors, errors
    # Normal silence re-arms quietly. An immediate end consumes the retry budget.
    mic.click()
    wait_for_attempt(10)
    advance(6000)
    fail("no-speech")
    advance(451)
    wait_for_attempt(11)
    page.evaluate("attempts.at(-1).end()")
    expect(status).to_contain_text("1")
    page.click("#liveEndCall")
    advance(5000)
    assert turns() == 11 and len(submissions) == 1
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000/")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(
            executable_path=os.getenv("BASIR_TEST_CHROMIUM"),
            args=["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
        )
        try:
            exercise(chromium, args.url)
            print("PASS: recovery, exhaustion, duplicate results, mute, hang-up, timeout and denial")
        finally:
            chromium.close()
