"""Browser regression checks for the static editorial desk."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import quote
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT.parent)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/{quote(ROOT.name)}/"

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width in (320, 390, 1280):
            page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            assert page.goto(url).ok
            desk = page.locator("[data-radar]")
            expect(desk.get_by_role("tab", name="01 / On the radar 01 signal")).to_have_attribute("aria-selected", "true")
            expect(page.locator("#signal-001")).to_be_visible()
            expect(page.locator("#investigations")).to_be_hidden()
            assert desk.evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"Radar overflow at {width}px"
            page.locator("#radar [data-filter=internet]").click()
            expect(page.locator("#radar [data-empty]")).to_be_visible()
            expect(page.locator("#signal-001")).to_be_hidden()
            page.locator("#radar [data-filter=engineering]").click()
            expect(page.locator("#signal-001")).to_be_visible()
            page.locator("#tab-investigations").click()
            expect(page.locator("#investigations")).to_be_visible()
            expect(page.locator("#radar")).to_be_hidden()
            page.locator("#investigations [data-filter=internet]").click()
            expect(page.locator("#investigations [data-category=internet]")).to_be_visible()
            expect(page.locator("#investigations [data-category=engineering]")).to_be_hidden()
            page.locator("#tab-investigations").focus()
            page.keyboard.press("ArrowRight")
            expect(page.locator("#tab-lab-notes")).to_be_focused()
            expect(page.locator("#lab-notes")).to_be_visible()
            page.keyboard.press("End")
            expect(page.locator("#archive")).to_be_visible()
            page.keyboard.press("Home")
            expect(page.locator("#radar")).to_be_visible()
            page.go_back()
            expect(page.locator("#archive")).to_be_visible()
            page.go_forward()
            expect(page.locator("#radar")).to_be_visible()
            page.locator("#radar [data-filter=ai]").click()
            page.evaluate("location.hash = 'signal-001'")
            expect(page.locator("#signal-001")).to_be_visible()
            page.goto(url + "#archive")
            expect(page.locator("#archive")).to_be_visible()
            page.goto(url + "#open-questions")
            expect(page.locator("#lab-notes")).to_be_visible()
            page.goto(url + "#signal-001")
            expect(page.locator("#signal-001")).to_be_visible()
            page.locator("#signal-001 a[href='signals/001-discord-phoenix/']").click()
            expect(page.get_by_role("heading", level=1)).to_contain_text("Discord is rewriting the desktop")
            expect(page.locator("#source-6")).to_be_visible()
            expect(page.locator("#source-7")).to_be_visible()
            page.get_by_role("link", name="← Back to THE RADAR.").click()
            expect(page.locator("#signal-001")).to_be_visible()
            assert page.locator("#experiment-001 a[href]").count() >= 2
            expect(page.locator("#experiment-002")).to_be_visible()
            assert not errors, errors
            print(f"Enhanced navigation passed at {width}px", flush=True)
            page.close()
        page = browser.new_page(java_script_enabled=False, viewport={"width": 1280, "height": 900})
        assert page.goto(url).ok
        for anchor in ("radar", "investigations", "lab-notes", "archive", "signal-001", "experiment-001", "experiment-002"):
            expect(page.locator("#" + anchor)).to_be_visible()
        expect(page.locator("#radar [data-filters]")).to_be_hidden()
        expect(page.locator("html")).to_have_css("scroll-behavior", "auto")
        page.locator("#tab-archive").click()
        expect(page).to_have_url(url + "#archive")
        page.locator("#tab-radar").click()
        expect(page).to_have_url(url + "#radar")
        # Also exercise a direct click after jumping to the distant archive.
        page.locator("#tab-archive").click()
        expect(page).to_have_url(url + "#archive")
        page.locator("#signal-001 a[href='signals/001-discord-phoenix/']").click()
        expect(page.get_by_role("heading", level=1)).to_contain_text("Discord is rewriting the desktop")
        page.get_by_role("link", name="← Back to THE RADAR.").click()
        expect(page).to_have_url(url + "#signal-001")
        expect(page.locator("#signal-001")).to_be_visible()
        expect(page.locator("#archive")).to_be_visible()
        print("No-JavaScript navigation passed", flush=True)
        browser.close()
    print("Radar: 3 viewport runs + no-JavaScript fallback passed.")
finally:
    server.shutdown()
