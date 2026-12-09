"""Test spoken controls and ordinary questions through the live call UI."""
import argparse
import os

from playwright.sync_api import sync_playwright

from check_live_inactivity import open_call, wait_for


def say(page, text, final=True):
    page.evaluate("""([text, final]) => rec.onresult({resultIndex: 0,
      results: [Object.assign([{transcript: text}], {isFinal: final})]})""", [text, final])


def exercise(browser, url, lang):
    arabic = lang == "ar"
    page = open_call(browser, url, lang, screen_reader=arabic)
    requests = []
    page.route("**/ask", lambda route: (requests.append(route.request), route.abort()))
    notice = page.locator("#liveCommandNotice")
    camera = page.locator("#liveCameraToggle")
    video = page.locator("#liveVideo")

    def listen():
        page.clock.fast_forward(450)
        wait_for(page, "!!window.rec")

    def command(words, confirmation):
        count = len(requests)
        say(page, words)
        wait_for(page, "document.querySelector('#liveCommandNotice').textContent === " +
                 repr(confirmation))
        assert notice.is_visible() and notice.get_attribute("role") == "status"
        if not arabic:
            assert page.evaluate("spoken.at(-1)") == confirmation
            page.evaluate("utterance.onend()")
        listen()
        assert len(requests) == count

    off = "يا بصير، طَفِّي الكام لو سمحتي" if arabic else "Please switch the camera off."
    on = "افتح لي الكاميرا" if arabic else "Turn on my camera"
    flip = "بدّلي الكاميرا" if arabic else "flip the camera"
    end = "بصير، خلاص انهي المكالمة" if arabic else "hang up"
    say(page, end, final=False)
    assert page.locator("#liveVisionDialog").is_visible() and page.evaluate("!!rec")
    assert camera.get_attribute("aria-pressed") == "false"
    assert page.locator("#liveCameraOff").is_visible()
    if arabic:
        count = len(requests)
        say(page, "وش قدامي؟")
        wait_for(page, "document.querySelector('#liveCommandNotice').textContent === 'شغّل الكاميرا قبل طرح السؤال.'")
        listen()
        assert len(requests) == count and camera.get_attribute("aria-pressed") == "false"
    command(on, "الكاميرا قيد التشغيل." if arabic else "Camera is on.")
    page.evaluate("window.oldVideo = document.querySelector('#liveVideo').srcObject.getVideoTracks()[0]")
    command(off, "الكاميرا متوقفة" if arabic else "Camera is off")
    command("ممكن تطفي الكاميرا؟" if arabic else "Could you turn off the camera?",
            "الكاميرا متوقفة" if arabic else "Camera is off")
    assert camera.get_attribute("aria-pressed") == "false" and page.evaluate("oldVideo.readyState === 'ended'")
    command(on, "الكاميرا قيد التشغيل." if arabic else "Camera is on.")
    before = video.evaluate("v => v.srcObject.getVideoTracks()[0].getSettings().deviceId")
    command(flip, "تم تبديل الكاميرا." if arabic else "Camera switched.")
    after = video.evaluate("v => v.srcObject.getVideoTracks()[0].getSettings().deviceId")
    assert before != after and not requests
    if arabic:
        for question in ["كيف أطفي الكاميرا؟", "لا تقفل المكالمة", "وش معنى بدل الكاميرا؟",
                         "كيف انهي المكالمة؟", "How do I turn on the camera?", "Does the sign say hang up?", "What color is the square?", "صف لي المكان"]:
            with page.expect_request("**/ask"):
                say(page, question)
            wait_for(page, "!document.querySelector('#liveSend').disabled")
            listen()
            assert camera.get_attribute("aria-pressed") == "true"
        # A final command-shaped prefix followed by an interim qualifier is still one question.
        page.evaluate("""() => { window.parts = [
          Object.assign([{transcript:'turn off the camera'}], {isFinal:true}),
          Object.assign([{transcript:'is that what the sign says?'}], {isFinal:false})];
          rec.onresult({resultIndex:0,results:parts}); }""")
        assert camera.get_attribute("aria-pressed") == "true" and page.evaluate("!!rec")
        with page.expect_request("**/ask"):
            page.evaluate("() => { parts[1].isFinal=true; rec.onresult({resultIndex:1,results:parts}); }")
        wait_for(page, "!document.querySelector('#liveSend').disabled")
        listen()
        assert "turn off the camera is that" in page.locator("#liveQuestionText").inner_text()
        assert len(requests) == 9 and not page.evaluate("spoken")
    count = len(requests)
    say(page, end)
    assert not page.locator("#liveVisionDialog").is_visible()
    assert page.locator("#statusMessage").is_visible()
    page.clock.fast_forward(50)
    message = page.locator("#statusMessage").inner_text()
    assert message == page.locator("#liveStatus").inner_text()
    if not arabic:
        assert page.evaluate("spoken.at(-1)") == message
    assert len(requests) == count
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000/")
    url = parser.parse_args().url
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("BASIR_TEST_CHROMIUM"),
            args=["--no-sandbox", "--use-fake-device-for-media-stream=device-count=2",
                  "--use-fake-ui-for-media-stream"])
        try:
            for lang in ["ar", "en"]:
                exercise(browser, url, lang)
            print("PASS: four local commands in Arabic and English, two cameras, confirmations and question routing")
        finally:
            browser.close()
