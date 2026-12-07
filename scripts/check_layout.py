"""Check the bilingual settings and responsive layout against a running Basir server."""
import argparse
import io
import os
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

VIEWPORTS = (
    (320, 568), (375, 812), (390, 844), (430, 932), (768, 1024),
    (1024, 768), (1280, 800), (1440, 900), (1920, 1080),
)


def capture(page, directory, name, full_page=True):
    if directory is None:
        return
    directory.mkdir(parents=True, exist_ok=True)
    pixels = page.screenshot(full_page=full_page, animations="disabled")
    with Image.open(io.BytesIO(pixels)) as image:
        image.convert("RGB").save(directory / name, quality=90, method=6)


def audit(page, axe_path):
    if not axe_path:
        return
    page.add_script_tag(path=axe_path)
    findings = page.evaluate("""async () => (await axe.run(document, {runOnly: {
      type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']
    }})).violations.map(v => [v.id, v.nodes.map(node => node.target)])""")
    assert not findings, findings


def check_options(page, control_id, width, height):
    trigger = page.locator(f"#{control_id}-choice")
    trigger.click()
    menu = page.locator(f"#{control_id}-options")
    expect(menu.get_by_role("option", selected=True)).to_have_count(1)
    rect = menu.bounding_box()
    assert rect and rect["x"] >= 0 and rect["y"] >= 0, rect
    assert rect["x"] + rect["width"] <= width + 0.5, rect
    assert rect["y"] + rect["height"] <= height + 0.5, rect
    page.keyboard.press("Escape")
    expect(trigger).to_be_focused()


def check(url, browser_name, captures, axe_path):
    with sync_playwright() as playwright:
        browser_type = getattr(playwright, browser_name)
        executable = os.getenv("BASIR_TEST_CHROMIUM") if browser_name == "chromium" else None
        browser = browser_type.launch(executable_path=executable)
        page = browser.new_page(viewport={"width": 390, "height": 844},
                                reduced_motion="reduce", bypass_csp=bool(axe_path))
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        audit(page, axe_path)
        check_options(page, "welcomeLanguage", 390, 844)
        check_options(page, "welcomeVoice", 390, 844)
        page.locator("#startButton").click()
        page.reload()
        page.evaluate("document.fonts.ready")
        page.wait_for_selector("#connectionStatus[data-ready]", state="attached")
        for language in ("ar", "en"):
            if language == "en":
                page.locator("#languageToggle").click()
            expect(page.locator("html")).to_have_attribute("dir", "rtl" if language == "ar" else "ltr")
            for width, height in VIEWPORTS:
                page.set_viewport_size({"width": width, "height": height})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (language, width)
                if language == "ar" and width in (390, 768, 1440):
                    page.evaluate("scrollTo(0, 0)")
                    capture(page, captures, f"basir-{width}.webp")
                    audit(page, axe_path)
                if width <= 1100:
                    page.locator("#openSettings").click()
                for control_id in ("language", "voice", "fontSize"):
                    check_options(page, control_id, width, height)
                if language == "ar" and width == 390:
                    page.locator("#voice-choice").click()
                    capture(page, captures, "basir-switches-390.webp", full_page=False)
                    audit(page, axe_path)
                    page.keyboard.press("Escape")
                if width <= 1100:
                    page.keyboard.press("Escape")
                    expect(page.locator("#openSettings")).to_be_focused()
        page.locator("#fontSize-choice").click()
        page.keyboard.press("End")
        page.keyboard.press("Enter")
        page.locator("#contrast").check()
        page.set_viewport_size({"width": 320, "height": 568})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        audit(page, axe_path)

        # Exercise Live Vision controls with browser-owned media APIs mocked.
        page.evaluate("""() => {
          const makeTrack = (kind) => ({
            kind, readyState: 'live',
            stop() { this.readyState = 'ended'; },
            getSettings() { return {
              echoCancellation: true, facingMode: 'environment',
              deviceId: kind === 'video' ? 'fake-camera' : 'fake-microphone'
            }; },
            addEventListener() {}
          });
          const makeStream = (kind) => {
            const track = makeTrack(kind);
            return {
              getTracks: () => [track],
              getAudioTracks: () => kind === 'audio' ? [track] : [],
              getVideoTracks: () => kind === 'video' ? [track] : []
            };
          };
          Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            value: {
              getUserMedia: async ({audio, video}) => makeStream(audio ? 'audio' : 'video'),
              enumerateDevices: async () => []
            }
          });
          window.BasirMicMeter = () => () => {};
          HTMLMediaElement.prototype.play = () => Promise.resolve();
          window.SpeechRecognition = class {
            start() { this.onstart?.(); }
            stop() { this.onend?.(); }
            abort() { this.onend?.(); }
          };
        }""")
        page.locator("#startLiveVision").click()
        expect(page.locator("#liveVisionDialog")).to_have_js_property("open", True)
        # Privacy-first startup: microphone can listen for voice commands while
        # camera remains off until the user explicitly enables it.
        expect(page.locator("#liveCameraToggle")).to_have_attribute("aria-pressed", "false")
        expect(page.locator("#liveMicToggle")).to_have_attribute("aria-pressed", "true")
        page.locator("#liveCameraToggle").click()
        expect(page.locator("#liveCameraToggle")).to_have_attribute("aria-pressed", "true")
        page.locator("#liveFlipCamera").click()
        expect(page.locator("#liveCameraToggle")).to_have_attribute("aria-pressed", "true")
        page.locator("#liveMicToggle").click()
        expect(page.locator("#liveMicToggle")).to_have_attribute("aria-pressed", "false")
        page.locator("#liveCameraToggle").click()
        expect(page.locator("#liveCameraToggle")).to_have_attribute("aria-pressed", "false")
        page.locator("#liveCameraToggle").click()
        expect(page.locator("#liveCameraToggle")).to_have_attribute("aria-pressed", "true")
        page.locator("#liveMicToggle").click()
        expect(page.locator("#liveMicToggle")).to_have_attribute("aria-pressed", "true")
        page.locator("#liveEndCall").click()
        expect(page.locator("#liveVisionDialog")).to_have_js_property("open", False)

        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
    parser.add_argument("--screenshots", type=Path, help="Save WebP full-page and mobile settings captures")
    args = parser.parse_args()
    check(args.url, args.browser, args.screenshots, os.getenv("AXE_PATH"))
    print("Passed both languages and all nine widths.")
