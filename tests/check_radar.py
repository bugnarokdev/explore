"""Browser regression checks for the static editorial desk."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import quote
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
catalog = json.loads((ROOT / "_editorial/catalog.json").read_text(encoding="utf-8"))
publications = catalog["publications"]
signal_count = sum(p["kind"] == "signal" for p in publications)
used_topics = {topic for pub in publications for topic in pub["tags"]}
source_count = len({source["url"] for pub in publications for source in pub.get("sources", [])})
search_count = len(publications) + len(used_topics) + source_count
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
            assert page.locator(".mascot img").evaluate("(el) => el.complete && el.naturalWidth === 192 && el.naturalHeight === 192")
            header = page.get_by_role("navigation", name="Main navigation")
            expect(header.get_by_role("link", name="Topics", exact=True)).to_be_visible()
            expect(header.get_by_role("link", name="Network", exact=True)).to_be_visible()
            assert header.evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"Header overflow at {width}px"
            header.get_by_role("link", name="Topics", exact=True).click()
            expect(page).to_have_url(url + "topics/")
            expect(page.get_by_role("heading", level=1)).to_contain_text("Topics")
            page.goto(url)
            assert page.locator("main > section").count() == 3
            assert page.locator("main .feature, main .evidence, main .closing, main .strip").count() == 0
            desk = page.locator("[data-radar]")
            expect(page.locator("#tab-radar")).to_have_attribute("aria-selected", "true")
            expect(page.locator("#signal-001")).to_be_visible()
            if signal_count >= 2:
                expect(page.locator("#signal-002.radar-lead")).to_be_visible()
            expect(page.locator("#signal-002 .radar-game-counter")).to_contain_text("4,003")
            expect(page.locator("#signal-002 .radar-game-impact")).to_contain_text("139 ASSESSMENTS")
            expect(page.locator("#signal-002 .radar-game-impact")).to_contain_text("21%")
            expect(page.locator("#signal-002 .radar-game-impact")).to_contain_text("2.7")
            assert page.locator("#signal-002").evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"SIG-002 overflow at {width}px"
            expect(page.locator("#investigations")).to_be_hidden()
            assert desk.evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"Radar overflow at {width}px"
            page.locator("#radar [data-filter=internet]").click()
            expect(page.locator("#radar [data-empty]")).to_be_visible()
            expect(page.locator("#signal-001")).to_be_hidden()
            page.locator("#radar [data-filter=engineering]").click()
            expect(page.locator("#signal-001")).to_be_visible()
            page.locator("#radar [data-filter=ai]").click()
            expect(page.locator("#signal-002")).to_be_visible()
            expect(page.locator("#signal-001")).to_be_hidden()
            page.locator("#signal-002 a.btn[href='signals/002-agents-play-games/']").click()
            expect(page).to_have_url(url + "signals/002-agents-play-games/")
            expect(page.get_by_role("heading", level=1)).to_contain_text("When AI agents lose the plot")
            expect(page.locator("#source-1")).to_be_visible()
            expect(page.locator("#revisions")).to_contain_text("v1.0")
            page.get_by_role("link", name="← Back to THE RADAR.").click()
            page.locator("#radar [data-filter=all]").click()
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
            # Old URLs open the correct tab, even if a filter hides the entry.
            page.goto(url + "#experiments")
            expect(page.locator("#investigations")).to_be_visible()
            page.locator("#investigations [data-filter=internet]").click()
            page.goto(url + "#experiment-002")
            expect(page.locator("#experiment-002")).to_be_visible()
            expect(page.locator("#investigations [data-filter=all]")).to_have_attribute("aria-pressed", "true")
            page.goto(url + "#inside-zed-title")
            expect(page.locator("#experiment-002")).to_be_visible()
            page.locator("#experiment-002 a.btn").click()
            expect(page).to_have_url(url + "investigations/002-inside-zed/")
            expect(page.get_by_role("heading", level=1)).to_contain_text("Inside Zed")
            expect(page.locator(".research-grid")).to_contain_text("66/66")
            expect(page.locator("#research-boundary")).to_contain_text("Graphical GPUI investigation remains open")
            assert page.locator(".evidence a").count() == 2
            assert page.locator("main").evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"Dossier 002 overflow at {width}px"
            page.get_by_role("link", name="← Back to investigations").click()
            expect(page).to_have_url(url + "#investigations")
            expect(page.locator("#experiment-001")).to_be_visible()
            page.locator("#experiment-001 a.btn").click()
            expect(page).to_have_url(url + "investigations/001-internet-border-office/")
            expect(page.get_by_role("heading", level=1)).to_contain_text("Different borders.")
            expect(page.locator(".diagram")).to_be_visible()
            assert page.locator(".languages a").count() == 6
            assert page.locator("main").evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"Dossier 001 overflow at {width}px"
            page.get_by_role("link", name="← Back to investigations").click()
            expect(page).to_have_url(url + "#investigations")
            page.goto(url + "#signal-001")
            expect(page.locator("#signal-001 .actions a.btn")).to_have_count(2)
            expect(page.locator("#signal-001 .actions")).not_to_contain_text("Related investigation")
            page.locator("#signal-001 .actions a.btn.primary").click()
            expect(page).to_have_url(url + "signals/001-discord-phoenix/")
            page.locator(".editorial-related a[href='../../investigations/002-inside-zed/']").click()
            expect(page).to_have_url(url + "investigations/002-inside-zed/")
            page.get_by_role("link", name="Related signal / SIG-001 / Discord Phoenix ↗").click()
            expect(page).to_have_url(url + "signals/001-discord-phoenix/")
            page.get_by_role("link", name="Explore the related dossier ↗").click()
            expect(page).to_have_url(url + "investigations/002-inside-zed/")
            # Topics, revision links and share cards work with the same responsive layout.
            page.goto(url + "signals/001-discord-phoenix/")
            expect(page.locator(".editorial-toc")).to_be_visible()
            page.locator(".editorial-toc a[href='#claims-are-not-measurements']").click()
            expect(page).to_have_url(url + "signals/001-discord-phoenix/#claims-are-not-measurements")
            expect(page.locator("#claims-are-not-measurements")).to_be_visible()
            page.locator(".editorial-meta a[href='#revisions']").click()
            expect(page.locator("#revisions")).to_contain_text("v1.0")
            page.locator("main .editorial-tags a[rel='tag']").filter(has_text="GPUI").click()
            expect(page).to_have_url(url + "topics/gpui/")
            expect(page.get_by_role("heading", level=1)).to_contain_text("GPUI")
            assert page.locator("main .radar-entry").count() == 2
            assert page.locator("main").evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"Topic overflow at {width}px"
            page.locator("main .radar-entry a.btn[href='../../investigations/002-inside-zed/']").click()
            expect(page).to_have_url(url + "investigations/002-inside-zed/")
            expect(page.locator("#revisions")).to_contain_text("v1.0")
            assert page.evaluate("""async (base) => {
              for (const name of ["inv-001", "inv-002", "sig-001", "sig-002"]) {
                const image = new Image();
                image.src = base + "assets/share/" + name + ".png";
                await image.decode();
                if (image.naturalWidth !== 1200 || image.naturalHeight !== 630) return false;
              }
              return true;
            }""", url)
            # Every new publication links into its own knowledge context.
            page.goto(url + "signals/002-agents-play-games/")
            page.locator('.publication-tools a[href="../../network/?focus=SIG-002"]').click()
            expect(page).to_have_url(url + "network/?focus=SIG-002")
            expect(page.locator("#network-focus")).to_have_value("SIG-002")
            expect(page.locator("#network-status")).to_contain_text("When AI agents lose the plot")
            page.locator("#network-focus").select_option("topic:performance")
            expect(page.locator(".network-node[role=button]")).to_have_count(2)
            page.goto(url + "signals/002-agents-play-games/")
            page.locator('.publication-tools a[href="../../search/?q=SIG-002&kind=publication"]').click()
            expect(page).to_have_url(url + "search/?q=SIG-002&kind=publication")
            expect(page.locator("#search-query")).to_have_value("SIG-002")
            expect(page.locator("#search-kind")).to_have_value("publication")
            expect(page.locator(".search-record:visible")).to_have_count(1)
            expect(page.locator(".search-record:visible")).to_contain_text("When AI agents lose the plot")
            page.goto(url + "signals/002-agents-play-games/")
            page.locator('.publication-tools a').filter(has_text="Primary source record").click()
            expect(page.locator(".knowledge-source:target")).to_contain_text("Tracebit")
            # Local search, source provenance and interactive graph.
            page.goto(url + "search/")
            expect(page.locator("#search-controls")).to_be_visible()
            expect(page.locator("#search-status")).to_contain_text(f"{search_count} of {search_count}")
            page.locator("#search-kind").select_option("publication")
            page.locator("#search-query").fill("gpui")
            expect(page.locator("#search-status")).to_contain_text(f"2 of {search_count}")
            expect(page.locator(".search-record:visible")).to_have_count(2)
            page.locator("#search-query").fill("not-a-real-explore-term")
            expect(page.locator("#search-empty")).to_be_visible()
            page.locator("#search-query").fill("dns")
            expect(page.locator(".search-record:visible")).to_have_count(1)
            page.locator(".search-record:visible h2 a").click()
            expect(page).to_have_url(url + "investigations/001-internet-border-office/")
            expect(page.locator(".publication-tools a[download]")).to_be_visible()
            with page.expect_download() as downloaded:
                page.locator(".publication-tools a[download]").click()
            assert downloaded.value.suggested_filename == "inv-001.md"
            assert downloaded.value.path().read_text(encoding="utf-8").startswith("# Internet Border Office.")
            page.get_by_role("navigation", name="Chronological publication navigation").get_by_role("link").click()
            expect(page).to_have_url(url + "investigations/002-inside-zed/")
            page.goto(url + "sources/")
            expect(page.locator(".knowledge-source")).to_have_count(source_count)
            page.goto(url + "network/")
            expect(page.locator("#network-controls")).to_be_visible()
            page.locator("#network-focus").select_option("topic:gpui")
            expect(page.locator("#network-status")).to_contain_text("2 direct connections")
            expect(page.locator(".network-node[role=button]")).to_have_count(2)
            node = page.locator('.network-node[data-node-id="SIG-001"]')
            node.focus()
            page.keyboard.press("Enter")
            expect(page.locator("#network-focus")).to_have_value("SIG-001")
            expect(page.locator("#network-status")).to_contain_text("14 direct connections")
            expect(page.locator("#network-focus")).to_be_focused()
            page.locator('.network-node[data-node-id="topic:gpui"]').click()
            expect(page.locator("#network-focus")).to_have_value("topic:gpui")
            assert page.locator("main").evaluate("(el) => el.scrollWidth <= el.clientWidth + 2"), f"Network overflow at {width}px"
            # Emulate the custom Pages 404 at a nested missing path.
            missing = url + "missing/nested/page/"
            page.route(missing, lambda route: route.fulfill(status=404, content_type="text/html; charset=utf-8",
                       body=(ROOT / "404.html").read_text(encoding="utf-8")))
            assert page.goto(missing).status == 404
            expect(page.get_by_role("heading", level=1)).to_contain_text("Lost in the lab")
            assert page.locator(".error-layout img").evaluate("(el) => el.complete && el.naturalWidth > 0")
            page.get_by_role("navigation", name="Recovery links").get_by_role("link", name="Search").click()
            expect(page).to_have_url(url + "search/")
            assert not errors, errors
            print(f"Enhanced navigation and knowledge tools passed at {width}px", flush=True)
            page.close()
        page = browser.new_page(java_script_enabled=False, viewport={"width": 1280, "height": 900})
        assert page.goto(url).ok
        for anchor in ("radar", "investigations", "lab-notes", "archive", "signal-001", "signal-002", "experiment-001", "experiment-002"):
            expect(page.locator("#" + anchor)).to_be_visible()
        expect(page.locator("#signal-002 .radar-game-board")).to_be_visible()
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
        page.locator("#tab-investigations").click()
        expect(page).to_have_url(url + "#investigations")
        page.locator("#experiment-001 a.btn").click()
        expect(page).to_have_url(url + "investigations/001-internet-border-office/")
        expect(page.get_by_role("heading", level=1)).to_contain_text("Different borders.")
        assert page.locator(".languages a").count() == 6
        page.get_by_role("link", name="← Back to investigations").click()
        page.locator("#experiment-002 a.btn").click()
        expect(page).to_have_url(url + "investigations/002-inside-zed/")
        expect(page.get_by_role("heading", level=1)).to_contain_text("Inside Zed")
        expect(page.locator("#research-boundary")).to_be_visible()
        page.get_by_role("link", name="← Back to investigations").click()
        page.goto(url + "#experiment-001")
        expect(page.locator("#experiment-001")).to_be_visible()
        page.goto(url + "signals/001-discord-phoenix/")
        page.locator("main .editorial-tags a[rel='tag']").filter(has_text="GPUI").click()
        expect(page).to_have_url(url + "topics/gpui/")
        assert page.locator("main .radar-entry").count() == 2
        page.locator("main .radar-entry a.btn[href='../../signals/001-discord-phoenix/']").click()
        expect(page.get_by_role("heading", level=1)).to_contain_text("Discord is rewriting the desktop")
        page.locator(".editorial-toc a[href='#revisions']").click()
        expect(page).to_have_url(url + "signals/001-discord-phoenix/#revisions")
        expect(page.locator("#revisions")).to_contain_text("v1.0")
        page.goto(url + "network/?focus=SIG-002")
        expect(page.locator("#network-controls")).to_be_hidden()
        expect(page.locator("#publication-sig-002")).to_be_visible()
        expect(page.locator("#publication-sig-002")).to_have_attribute("open", "")
        page.goto(url + "search/?q=SIG-002&kind=publication")
        expect(page.locator("#search-controls")).to_be_hidden()
        expect(page.locator(".search-record:visible")).to_have_count(search_count)
        page.goto(url + "network/")
        expect(page.locator("#network-controls")).to_be_hidden()
        expect(page.locator(".network-record")).to_have_count(len(publications))
        expect(page.locator(".network-record").first.locator("ul")).to_be_visible()
        page.locator(".network-record").first.locator("summary").click()
        expect(page.locator(".network-record").first.locator("ul")).to_be_hidden()
        page.locator(".network-record").first.locator("summary").click()
        expect(page.locator(".network-record").first.locator("ul")).to_be_visible()
        page.goto(url + "sources/")
        expect(page.locator(".knowledge-source")).to_have_count(source_count)
        print("No-JavaScript navigation, dossiers and knowledge tools passed", flush=True)
        browser.close()
    print("Radar: 3 viewport runs + no-JavaScript fallback passed.")
finally:
    server.shutdown()
