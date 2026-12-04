"""Run with installed Playwright + Chromium. Tests the real FastAPI app with its configured model."""
import io
import os
import json
import sys
import threading
import time
import socket
from pathlib import Path

import uvicorn
from PIL import Image
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from basir_api import app, runtime

def exercise():
    sock = socket.socket()
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, log_level='warning'))
    thread = threading.Thread(target=server.run, kwargs={'sockets':[sock]}, daemon=True)
    thread.start()
    while not server.started:
        time.sleep(.05)
    out = ROOT / 'docs' / 'qa'
    out.mkdir(exist_ok=True)
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv('BASIR_TEST_CHROMIUM'), args=['--no-sandbox', '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
            page = browser.new_page(viewport={'width':1440,'height':1000}, bypass_csp=True, reduced_motion='reduce')
            errors=[]
            page.on('pageerror', lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{port}/',wait_until='domcontentloaded')
            page.locator('#welcomeScreenReader').check()
            page.locator('#welcomePreview').click()
            expect(page.locator('#welcomeAudioStatus')).not_to_be_empty(timeout=10000)
            page.locator('#startButton').press('Enter')
            expect(page.locator('#uploadButton')).to_be_focused()
            page.locator('#askButton').click()
            expect(page.locator('#liveError')).to_contain_text('ارفع')
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#welcomeDialog')).not_to_be_visible()
            for width in (320,375,390,430,768,1024,1280,1440,1920):
                page.set_viewport_size({'width':width,'height':{390:844,768:1024,1024:768}.get(width,1000)})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
                if width <= 1100:
                    page.locator('#openSettings').click()
                    expect(page.locator('#closeSettings')).to_be_focused()
                    page.keyboard.press('Escape')
                    expect(page.locator('#openSettings')).to_be_focused()
                if width in (390,768,1440):
                    page.screenshot(path=str(out/f'basir-{width}.png'),full_page=True,timeout=60000)
            page.locator('#openCameraBtn').click()
            expect(page.locator('#capturePhotoBtn')).to_be_enabled(timeout=10000)
            page.locator('#capturePhotoBtn').click()
            expect(page.locator('#imageName')).to_have_text('basir-photo.jpg')
            page.locator('#removeImage').click()
            buf=io.BytesIO()
            Image.new('RGB',(300,220),'blue').save(buf,format='PNG')
            # Use a browser File and DataTransfer, as a desktop drop would.
            page.locator('#dropzone').evaluate("""(el, bytes) => {
                const files = new DataTransfer();
                files.items.add(new File([Uint8Array.from(bytes)], 'dropped.png', {type:'image/png'}));
                el.dispatchEvent(new DragEvent('drop', {bubbles:true, cancelable:true, dataTransfer:files}));
            }""",list(buf.getvalue()))
            expect(page.locator('#imageName')).to_have_text('dropped.png')
            with page.expect_file_chooser() as chooser:
                page.locator('#replaceImage').click()
            chooser.value.set_files({'name':'blue.png','mimeType':'image/png','buffer':buf.getvalue()})
            expect(page.locator('#imageName')).to_have_text('blue.png')
            page.locator('#instructions').click()
            expect(page.locator('#helpDialog')).to_be_visible()
            page.keyboard.press('Escape')
            expect(page.locator('#helpDialog')).not_to_be_visible()
            page.locator('#question').fill('What color is the image?')
            page.locator('#languageToggle').click()
            expect(page.locator('html')).to_have_attribute('dir','ltr')
            expect(page.locator('#question')).to_have_value('What color is the image?')
            expect(page.locator('#imageName')).to_have_text('blue.png')
            for width in (320,375,390,430,768,1024,1280,1440,1920):
                page.set_viewport_size({'width':width,'height':900})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
            limit=time.monotonic()+100
            while not runtime.ready and time.monotonic()<limit and runtime.status!='unavailable':
                time.sleep(.2)
            assert runtime.ready,runtime.health()
            page.locator('#question').press('Enter')
            expect(page.locator('#answer')).to_be_visible(timeout=90000)
            print('Actual model answer:',page.locator('#answer').inner_text())
            page.locator('#anotherQuestionBtn').click()
            expect(page.locator('#question')).to_be_focused()
            page.locator('#showHistory').click()
            expect(page.locator('#historyList li')).to_have_count(1)
            page.locator('#clearHistory').click()
            expect(page.locator('#historyList li')).to_have_count(0)
            page.locator('#removeImage').click()
            expect(page.locator('#uploadButton')).to_be_visible()
            page.locator('#contrast').check()
            page.locator('#fontSize-choice').click()
            page.keyboard.press('End')
            page.keyboard.press('Enter')
            expect(page.locator('body')).to_have_class(__import__('re').compile('high-contrast'))
            page.set_viewport_size({'width':320,'height':740})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if os.getenv('AXE_PATH'):
                page.add_script_tag(path=os.environ['AXE_PATH'])
                result=page.evaluate('''async () => (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))''')
                print('Automated AA findings',json.dumps(result),flush=True)
            assert not errors,errors
            browser.close()
    finally:
        server.should_exit=True
        thread.join(8)

if __name__=='__main__':
    exercise()
