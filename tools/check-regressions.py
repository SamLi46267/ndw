#!/usr/bin/env python3
"""Targeted browser regression tests for all seven Codex review fixes and performance/export invariants."""
import functools
import http.server
import json
import os
import re
import socketserver
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3099").rstrip("/")


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def start_test_server(state):
    """Serve repo files with switchable release markers and optional three.min.js latency."""

    class Handler(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path):
            clean = urlsplit(path).path
            return super().translate_path(clean)

        def log_message(self, format, *args):
            pass

        def send_bytes(self, content_type, data, status=200):
            body = data if isinstance(data, bytes) else data.encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            parsed = urlsplit(self.path)
            rel = state["release"]

            if state.get("release_mode") and parsed.path in ("/", "/index.html"):
                html = (ROOT / "index.html").read_text("utf-8")
                html = html.replace("js/app.js?v=perf2", f"js/app.js?v={rel}")
                html = re.sub(r"js/app\.js\?v=[^\"&]+", f"js/app.js?v={rel}", html)
                html = re.sub(r"css/interface\.css\?v=[^\"&]+", f"css/interface.css?v={rel}", html)
                return self.send_bytes("text/html; charset=utf-8", html)

            if state.get("release_mode") and parsed.path == "/sw.js":
                sw = (ROOT / "sw.js").read_text("utf-8")
                sw = re.sub(r"const CACHE = 'ndw-shell-[^']+';", f"const CACHE = 'ndw-shell-{rel}';", sw)
                return self.send_bytes("application/javascript; charset=utf-8", sw)

            if state.get("release_mode") and parsed.path == "/js/app.js":
                js = (ROOT / "js/app.js").read_text("utf-8") + f"\nwindow.__NDW_RELEASE__ = '{rel}';\n"
                return self.send_bytes("application/javascript; charset=utf-8", js)

            if state.get("release_mode") and parsed.path == "/css/interface.css":
                css = (ROOT / "css/interface.css").read_text("utf-8") + f'\n:root {{ --ndw-rel: "{rel}"; }}\n'
                return self.send_bytes("text/css; charset=utf-8", css)

            if state.get("release_mode") and parsed.path == "/public-data/rescue-contacts.json":
                org = "Rescue Release One" if rel == "rel1" else "Rescue Release Two"
                payload = {
                    "source": "Test",
                    "records": [{
                        "iso": "AU",
                        "region": "Australia",
                        "entryType": "organization",
                        "organization": org,
                        "city": "Sydney",
                        "state": "NSW",
                        "kind": "Volunteer search & rescue",
                        "services": "Search & rescue"
                    }]
                }
                return self.send_bytes("application/json; charset=utf-8", json.dumps(payload))

            if state.get("release_mode") and parsed.path == "/public-data/warnings.json":
                return self.send_bytes("application/json; charset=utf-8", '{"version":1,"entries":{}}')

            if parsed.path == "/js/three.min.js" and state.get("three_delay"):
                time.sleep(state["three_delay"])

            return super().do_GET()

    handler = functools.partial(Handler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


def decline_analytics_if_open(page):
    decline = page.locator('#analyticsPrompt [data-value="decline"]')
    if decline.is_visible():
        decline.click()


def test_sw_upgrade_and_rescue_network_first(browser):
    state = {"release": "rel1", "release_mode": True}
    server, url = start_test_server(state)
    errors = []
    try:
        context = browser.new_context(service_workers="allow", viewport={"width": 1280, "height": 800})
        page = context.new_page()
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.add_init_script("if (location.protocol.startsWith('http')) localStorage.setItem('app_lang', JSON.stringify('en'));")

        page.goto(url + "/#/home")
        decline_analytics_if_open(page)
        page.wait_for_function("() => window.NDWOfflineReady && navigator.serviceWorker.controller")
        assert page.evaluate("() => window.__NDW_RELEASE__") == "rel1"
        assert "rel1" in page.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--ndw-rel')")

        page.goto(url + "/#/rescue?iso=AU")
        expect(page.locator("#view")).to_contain_text("Rescue Release One")

        # Upgrade server to release 2 while SW rel1 initially controls the next navigation.
        state["release"] = "rel2"
        page.goto("about:blank")
        page.goto(url + "/#/home")
        page.wait_for_function("() => window.__NDW_RELEASE__ === 'rel2'")
        assert "rel2" in page.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--ndw-rel')")

        # Rescue directory must fetch release 2 from network while online.
        page.goto(url + "/#/rescue?iso=AU")
        expect(page.locator("#view")).to_contain_text("Rescue Release Two")

        # Wait for new SW release 2 to activate, clean release 1 cache, and finish precaching.
        page.wait_for_function(
            """async () => {
                if (!window.NDWOfflineReady) return false;
                const keys = await caches.keys();
                return keys.includes('ndw-shell-rel2') && !keys.includes('ndw-shell-rel1');
            }"""
        )

        # Go offline and verify release 2 shell and release 2 rescue directory answer from cache.
        context.set_offline(True)
        page.reload()
        expect(page.locator("#view")).to_contain_text("Rescue Release Two")
        assert page.evaluate("() => window.__NDW_RELEASE__") == "rel2"
        assert "rel2" in page.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--ndw-rel')")
        assert not errors, errors
        context.close()
        print("PASS SW two-release upgrade matches versioned URLs and serves rescue network-first + offline")
    finally:
        server.shutdown()
        server.server_close()


def test_globe_load_modes(browser_args):
    now_iso = datetime.now(timezone.utc).isoformat()
    state = {"release": "rel1", "release_mode": False, "three_delay": 0.35}
    server, delay_url = start_test_server(state)
    with sync_playwright() as p:
        gl_browser = p.chromium.launch(
            executable_path=os.environ.get("CHROME_BIN", "/usr/bin/chromium"),
            args=browser_args,
        )
        try:
            # 1. Slow Three.js load keeps tab responsive and mounts 3D globe once loaded.
            context = gl_browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
            slow_requests, errors = [], []

            def intercept_slow(route):
                parsed = urlsplit(route.request.url)
                if parsed.netloc != urlsplit(delay_url).netloc:
                    return route.abort()
                if parsed.path == "/js/three.min.js":
                    slow_requests.append(route.request.url)
                elif parsed.path == "/public-data/global-earthquakes.json":
                    return route.fulfill(json={"source": "USGS", "fetchedAt": now_iso, "earthquakes": []})
                elif parsed.path == "/public-data/gdacs-events.json":
                    return route.fulfill(json={"source": "GDACS", "checkedAt": now_iso, "features": []})
                return route.continue_()

            context.route("**/*", intercept_slow)
            page = context.new_page()
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
            page.goto(delay_url + "/#/global", wait_until="domcontentloaded")
            # Tab must remain responsive while Three.js is delayed.
            assert page.evaluate("() => 1 + 1") == 2
            expect(page.locator(".hazard-globe canvas.hazard-points")).to_be_visible()
            assert len(slow_requests) == 1
            assert not errors, errors
            context.close()

            # 2. Failed load, script without THREE, and script with broken THREE.
            for mode in ("abort", "no_three", "broken_three"):
                context = gl_browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
                requests, errors = [], []

                def intercept_mode(route):
                    parsed = urlsplit(route.request.url)
                    if parsed.netloc != urlsplit(BASE).netloc:
                        return route.abort()
                    if parsed.path == "/js/three.min.js":
                        requests.append(route.request.url)
                        if mode == "abort":
                            return route.abort()
                        if mode == "no_three":
                            return route.fulfill(content_type="application/javascript", body="window.__noThreeLoaded = true;")
                        return route.fulfill(content_type="application/javascript", body="window.THREE = {};")
                    if parsed.path == "/public-data/global-earthquakes.json":
                        return route.fulfill(json={"source": "USGS", "fetchedAt": now_iso, "earthquakes": []})
                    if parsed.path == "/public-data/gdacs-events.json":
                        return route.fulfill(json={"source": "GDACS", "checkedAt": now_iso, "features": []})
                    return route.continue_()

                context.route("**/*", intercept_mode)
                page = context.new_page()
                page.on("pageerror", lambda err: errors.append(str(err)))
                page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
                page.goto(BASE + "/#/global")
                decline_analytics_if_open(page)
                expect(page.locator(".gmap")).to_be_visible()
                expect(page.locator('[data-g="projection"][data-v="2d"]')).to_have_attribute("aria-pressed", "true")
                assert page.evaluate("() => 1 + 1") == 2
                assert len(requests) == 1
                # Re-selecting 3D must not re-fetch or freeze the tab.
                page.locator('[data-g="projection"][data-v="3d"]').click()
                expect(page.locator(".gmap")).to_be_visible()
                expect(page.locator('[data-g="projection"][data-v="2d"]')).to_have_attribute("aria-pressed", "true")
                assert len(requests) == 1
                assert page.evaluate("() => 1 + 1") == 2
                assert not errors, (mode, errors)
                context.close()
        finally:
            gl_browser.close()
            server.shutdown()
            server.server_close()
    print("PASS 3D globe handles slow load, abort, missing THREE, and broken THREE without retrying or freezing")


def test_gdacs_archive_dates(browser):
    # Case A: catalog with real datemodified at r[9] plus one row without datemodified.
    for case in ("with_modified", "start_only"):
        context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
        errors = []
        if case == "with_modified":
            rows = [
                ["WF", 101, "Red", "Fire Older Start Newer Update", "2024-01-05T18:00:00Z", [10, 20], [{"iso2": "ES", "countryname": "Spain"}], "2024-01", [0], "2024-01-20T18:00:00Z"],
                ["WF", 102, "Orange", "Fire Middle Update", "2024-01-10T18:00:00Z", [11, 21], [{"iso2": "FR", "countryname": "France"}], "2024-01", [0], "2024-01-15T18:00:00Z"],
                ["WF", 103, "Green", "Fire Newer Start No Update", "2024-02-15T18:00:00Z", [12, 22], [{"iso2": "IT", "countryname": "Italy"}], "2024-02", [0], None],
            ]
        else:
            rows = [
                ["WF", 201, "Green", "Fire Earlier Start", "2024-03-05T18:00:00Z", [10, 20], [{"iso2": "ES", "countryname": "Spain"}], "2024-03", [0]],
                ["WF", 202, "Red", "Fire Later Start", "2024-03-10T18:00:00Z", [11, 21], [{"iso2": "PT", "countryname": "Portugal"}], "2024-03", [0]],
            ]

        def intercept(route):
            parsed = urlsplit(route.request.url)
            if parsed.netloc != urlsplit(BASE).netloc:
                return route.abort()
            if parsed.path == "/public-data/history-catalog/gdacs.json":
                return route.fulfill(json={"version": 1, "months": ["2024-01"], "files": ["gdacs-2024-01"], "rows": rows})
            return route.continue_()

        context.route("**/*", intercept)
        page = context.new_page()
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
        page.goto(BASE + "/#/database?category=WF")
        decline_analytics_if_open(page)
        header = page.locator(".db-table thead th").first
        row_cells = page.locator(".db-table tbody tr td:first-child")
        names = page.locator(".db-table tbody tr td:nth-child(3)")

        if case == "with_modified":
            expect(header).to_have_text("Updated")
            expect(names).to_have_text([
                "Fire Older Start Newer Update",
                "Fire Middle Update",
                "Fire Newer Start No Update",
            ])
            expect(row_cells.nth(2)).to_contain_text("Start date:")
            expect(page.locator(".db-stats")).not_to_contain_text("02/15/2024")
            row_cells.nth(0).click()
            from_text = page.locator("#dbModal dialog .db-detail-grid div", has_text="From").inner_text()
            updated_text = page.locator("#dbModal dialog .db-detail-grid div", has_text="Updated").inner_text()
            assert "01/05/2024" in from_text and "01/20/2024" in updated_text, (from_text, updated_text)
            page.locator("#dbModal [data-action='db-close']").click()
            row_cells.nth(2).click()
            updated_text = page.locator("#dbModal dialog .db-detail-grid div", has_text="Updated").inner_text()
            assert "—" in updated_text, updated_text
        else:
            expect(header).to_have_text("Start date")
            expect(names).to_have_text(["Fire Later Start", "Fire Earlier Start"])
            row_cells.nth(0).click()
            updated_text = page.locator("#dbModal dialog .db-detail-grid div", has_text="Updated").inner_text()
            assert "—" in updated_text, updated_text
        assert not errors, errors
        context.close()
    print("PASS GDACS archive sorts by real datemodified and labels start date honestly when absent")


def test_us_archive_validation_and_retry(browser):
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
    errors = []
    stage = {"step": 0}
    index_payloads = [
        {"months": []},  # invalid index (array)
    ]
    month_payloads = [
        {"error": "bad"},
        [],
        {"2024-01-01": "not-an-array"},
        {},  # invalid empty object when index expects 2 alerts
        {"2024-01-01": [
            ["id-1", "2024-01-01T10:00:00Z", "Flood Warning", "Severe", ["CA"], "Alert"],
            ["id-2", "2024-01-01T12:00:00Z", "Wind Advisory", "Minor", ["NV"], "Alert"],
        ]},
    ]

    def intercept(route):
        parsed = urlsplit(route.request.url)
        if parsed.netloc != urlsplit(BASE).netloc:
            return route.abort()
        if parsed.path == "/public-data/nws-history/index.json":
            if stage["step"] == 0:
                return route.fulfill(json=index_payloads[0])
            return route.fulfill(json={"months": {"2024-01": 2}, "windows": []})
        if parsed.path == "/public-data/nws-history/2024-01.json":
            idx = min(max(stage["step"] - 1, 0), len(month_payloads) - 1)
            return route.fulfill(json=month_payloads[idx])
        return route.continue_()

    context.route("**/*", intercept)
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
    page.goto(BASE + "/#/database?category=us")
    decline_analytics_if_open(page)

    for step in range(5):
        expect(page.locator("#dbBody .state-box.error")).to_be_visible()
        expect(page.locator("#dbBody .db-table")).to_have_count(0)
        stage["step"] = step + 1
        page.locator('[data-action="db-retry"]').click()

    expect(page.locator("#dbBody .state-box.error")).to_have_count(0)
    expect(page.locator("#dbBody .db-table tbody tr")).to_have_count(2)
    expect(page.locator("#dbBody")).to_contain_text("Flood Warning")
    expect(page.locator("#dbBody")).to_contain_text("Wind Advisory")
    assert not errors, errors
    context.close()
    print("PASS U.S. archive rejects invalid index/monthly responses without caching and succeeds on retry")


def test_search_no_results_keyboard_accessibility(browser):
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
    errors = []

    def intercept(route):
        parsed = urlsplit(route.request.url)
        if parsed.netloc != urlsplit(BASE).netloc:
            return route.abort()
        if parsed.path == "/public-data/search-index.json":
            return route.fulfill(json={"version": 1, "documents": [], "shards": []})
        return route.continue_()

    context.route("**/*", intercept)
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
    page.goto(BASE + "/#/home")
    decline_analytics_if_open(page)
    page.locator("#navbar .nav-search-btn").click()
    search_input = page.locator("#ndSearchInput")
    history_toggle = page.locator("#ndSearchHistoryToggle")
    expect(search_input).to_be_focused()
    search_input.fill("zzzz-no-match-9999")
    expect(page.locator("#ndSearchList .search-empty")).to_be_visible()

    reached_forward = False
    for _ in range(4):
        page.keyboard.press("Tab")
        if history_toggle.evaluate("el => el === document.activeElement"):
            reached_forward = True
            break
    assert reached_forward, "Expected Tab to reach #ndSearchHistoryToggle when there are no results"

    page.keyboard.press("Tab")
    expect(search_input).to_be_focused()
    page.keyboard.press("Shift+Tab")
    expect(history_toggle).to_be_focused()
    assert not errors, errors
    context.close()
    print("PASS Search history toggle is reachable with both Tab and Shift+Tab when empty")


def test_historical_analytics_speedup_and_full_csv(browser):
    context = browser.new_context(service_workers="block", accept_downloads=True, viewport={"width": 1280, "height": 800})
    errors, catalog_requests, geo_extra_requests = [], [], []
    quake_ts = int(datetime(2024, 1, 5, 6, 30, tzinfo=timezone.utc).timestamp() * 1000)

    def intercept(route):
        parsed = urlsplit(route.request.url)
        if parsed.netloc != urlsplit(BASE).netloc:
            return route.abort()
        if "/public-data/history-catalog/" in parsed.path:
            catalog_requests.append(parsed.path)
        if parsed.path in ("/assets/database-regions.geojson", "/assets/database-waters.geojson"):
            geo_extra_requests.append(parsed.path)
        if parsed.path == "/public-data/history-catalog/quake.json":
            return route.fulfill(json={
                "version": 1,
                "months": ["2024-01"],
                "places": [["noPlace"]],
                "detailVersions": {"2024-01": "v-test"},
                "rows": [[quake_ts, 0, 5, 0, 0]],
            })
        if parsed.path == "/public-data/history-catalog/quake-2024-01.json":
            return route.fulfill(json={
                "version": "v-test",
                "rows": [[quake_ts, 139.456, 35.123, 12.5, 5.4, "Synthetic Full Detail Quake", "earthquake", "eq-csv-1"]],
            })
        if parsed.path == "/public-data/history-catalog/gdacs.json":
            return route.fulfill(json={"version": 1, "months": [], "files": [], "places": [], "rows": []})
        if parsed.path == "/public-data/nws-history/index.json":
            return route.fulfill(json={"months": {}, "windows": []})
        if parsed.path == "/public-data/nws-ipaws-history.json":
            return route.fulfill(json={"version": 1, "windows": [], "records": []})
        if parsed.path == "/public-data/china-warning-history.json":
            return route.fulfill(json={"source": "WeatherCN", "records": []})
        return route.continue_()

    context.route("**/*", intercept)
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
    page.goto(BASE + "/#/home")
    decline_analytics_if_open(page)
    expect(page.locator(".main-landing [data-saved-panel]")).to_be_visible()
    expect(page.locator('[data-action="load-main-history"]')).to_have_count(0)
    expect(page.locator("#mainHistory .hist-panel")).to_be_visible()
    expect(page.locator(".hist-panel strong[aria-live]").first).to_have_text("Matching records · 1")
    assert catalog_requests, "Cold load did not preload history catalogs"
    assert not geo_extra_requests, f"Cold load unexpectedly requested extra geojson: {geo_extra_requests}"

    def assert_overview_chart_layout():
        chart = page.locator('.hist-overview-chart .hist-plot[aria-label="Count / Time · UTC"]')
        expect(chart).to_be_visible()
        monthly_box = page.locator(".hist-overview .hist-monthly").bounding_box()
        chart_box = page.locator(".hist-overview .hist-overview-chart").bounding_box()
        records_box = page.locator(".hist-result-header").bounding_box()
        assert monthly_box and chart_box and records_box, "Missing overview layout boxes"
        assert monthly_box["y"] + monthly_box["height"] <= chart_box["y"] + 1, (monthly_box, chart_box)
        assert chart_box["y"] + chart_box["height"] <= records_box["y"] + 1, (chart_box, records_box)
        assert page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"), "Horizontal overflow detected"

    assert_overview_chart_layout()
    page.set_viewport_size({"width": 390, "height": 844})
    assert_overview_chart_layout()
    page.set_viewport_size({"width": 1280, "height": 800})

    with page.expect_download() as download_info:
        page.locator('button[data-hist="export"]').click()
    csv_text = Path(download_info.value.path()).read_text("utf-8-sig")
    assert "time_utc,source,hazard,places,severity,magnitude,latitude,longitude,title" in csv_text
    assert "5.4" in csv_text and "35.123" in csv_text and "139.456" in csv_text
    assert "Synthetic Full Detail Quake" in csv_text
    assert not errors, errors
    context.close()
    print("PASS Historical Analytics immediate preload, overview chart placement, and full-detail CSV export preserved")


def test_mini_games_upgrade(p, browser, browser_args):
    def assert_layout(page):
        box = page.evaluate("""() => {
          const title = document.querySelector('.game-head .game-title')?.getBoundingClientRect();
          const bar = document.querySelector('.game-toolbar')?.getBoundingClientRect();
          const hud = document.querySelector('#gameHUD')?.getBoundingClientRect();
          const windEl = document.querySelector('#gameWindBanner');
          const wind = windEl && !windEl.hidden ? windEl.getBoundingClientRect() : null;
          return {
            overflow: document.documentElement.scrollWidth > window.innerWidth,
            title: title ? title.toJSON() : null,
            bar: bar ? bar.toJSON() : null,
            hud: hud ? hud.toJSON() : null,
            wind: wind ? wind.toJSON() : null,
          };
        }""")
        assert not box["overflow"], f"Horizontal overflow on game page: {box}"
        t, b = box["title"], box["bar"]
        assert t and b, f"Missing title/toolbar geometry: {box}"
        overlap = not (b["x"] >= t["x"] + t["width"] - 1 or t["x"] >= b["x"] + b["width"] - 1 or
                       b["y"] >= t["y"] + t["height"] - 1 or t["y"] >= b["y"] + b["height"] - 1)
        assert not overlap, f"Toolbar overlaps game title: title={t}, bar={b}"
        w, h = box["wind"], box["hud"]
        if w and h:
            wh_overlap = not (w["x"] >= h["x"] + h["width"] - 1 or h["x"] >= w["x"] + w["width"] - 1 or
                              w["y"] >= h["y"] + h["height"] - 1 or h["y"] >= w["y"] + w["height"] - 1)
            assert not wh_overlap, f"Wind banner overlaps HUD: wind={w}, hud={h}"

    # 1. Verify controls, pause/help/restart/sound, Par, queueing, and 2D fallback parity
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
    errors = []
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
    page.goto(BASE + "/#/products")
    decline_analytics_if_open(page)
    page.locator('a[href="#/products?game=aqua"]').click()

    hud = page.locator("#gameHUD")
    expect(hud).to_be_visible()
    expect(hud).to_contain_text("Wind Calm", timeout=15000)
    expect(hud).to_contain_text("Ready")
    expect(page.locator("#gameWindBanner")).to_be_visible()
    expect(page.locator("#gameWindBanner")).to_have_attribute("data-wind-dir", "calm")
    expect(page.locator("#gameWindBanner")).to_contain_text("Calm")
    assert page.evaluate("() => document.querySelectorAll('#gameHUD > span').length === 6")
    assert_layout(page)

    # Sound toggle
    mute_btn = page.locator("#gameMuteBtn")
    expect(mute_btn).to_have_attribute("aria-pressed", "false")
    mute_btn.click()
    expect(mute_btn).to_have_attribute("aria-pressed", "true")
    expect(mute_btn).to_have_attribute("aria-label", "Sound: Off")
    mute_btn.click()
    expect(mute_btn).to_have_attribute("aria-pressed", "false")

    # Help pauses timer
    page.locator("#gameHelpBtn").click()
    expect(page.locator("#gameHelpPanel")).to_be_visible()
    t_help_1 = page.locator("#gameHUD span:nth-child(3) b").inner_text()
    page.wait_for_timeout(1100)
    t_help_2 = page.locator("#gameHUD span:nth-child(3) b").inner_text()
    assert t_help_1 == t_help_2, f"Timer ticked while Help was open: {t_help_1} -> {t_help_2}"
    page.locator("#gameHelpClose").click()
    expect(page.locator("#gameHelpPanel")).to_be_hidden()

    # Manual pause freezes timer; resume unfreezes
    page.locator("#gamePauseBtn").click()
    expect(page.locator(".game-panel")).to_contain_text("Game Paused")
    t_pause_1 = page.locator("#gameHUD span:nth-child(3) b").inner_text()
    page.wait_for_timeout(1100)
    t_pause_2 = page.locator("#gameHUD span:nth-child(3) b").inner_text()
    assert t_pause_1 == t_pause_2, f"Timer ticked while paused: {t_pause_1} -> {t_pause_2}"
    page.locator('[data-gp="resume"]').click()
    expect(page.locator(".game-panel")).to_have_count(0)

    # Press-and-hold directional aim + launch + restart
    right_btn = page.locator('[data-aqua-control="right"]')
    right_btn.scroll_into_view_if_needed()
    box_r = right_btn.bounding_box()
    page.mouse.move(box_r["x"] + box_r["width"] / 2, box_r["y"] + box_r["height"] / 2)
    page.mouse.down()
    page.wait_for_timeout(350)
    page.mouse.up()
    angle_after_hold = page.locator("#gameHUD span:nth-child(5) b").inner_text()
    assert not angle_after_hold.startswith("+0°/"), f"Hold aim did not change yaw: {angle_after_hold}"

    page.locator('[data-aqua-control="fire"]').click()
    page.locator("#gameRestartBtn").click()
    expect(hud).to_contain_text("Targets 0/1")
    page.set_viewport_size({"width": 390, "height": 844})
    assert_layout(page)
    page.set_viewport_size({"width": 1280, "height": 800})

    # PyroGuard checks
    page.goto(BASE + "/#/products?game=pyro")
    expect(hud).to_be_visible()
    expect(hud).to_contain_text("Par", timeout=15000)
    expect(hud).to_contain_text("Steps 0 / Par")
    expect(page.locator("#gameWindBanner")).to_be_hidden()
    assert_layout(page)

    surface = page.locator(".game-surface")
    surface.focus()
    page.keyboard.press("ArrowUp")
    page.wait_for_timeout(40)
    page.keyboard.press("ArrowUp")
    page.wait_for_function("() => document.querySelector('#gameHUD')?.textContent?.includes('Steps 2 / Par')", timeout=4000)

    page.locator('[data-pyro-move="right"]').click()
    page.wait_for_function("() => document.querySelector('#gameHUD')?.textContent?.includes('Steps 3 / Par')", timeout=4000)

    page.locator("#gameRestartBtn").click()
    expect(hud).to_contain_text("Steps 0 / Par")
    page.set_viewport_size({"width": 390, "height": 844})
    assert_layout(page)
    assert not errors, errors
    context.close()

    # 2. Verify 3D WebGL mode + direct surface raycast aiming
    gl_browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN", "/usr/bin/chromium"), args=browser_args)
    try:
        ctx3d = gl_browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
        err3d = []
        pg = ctx3d.new_page()
        pg.on("pageerror", lambda err: err3d.append(str(err)))
        pg.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
        pg.goto(BASE + "/#/products?game=aqua")
        surf3d = pg.locator("canvas.game-surface:not([data-render-mode='2d'])")
        expect(surf3d).to_be_visible()
        expect(pg.locator("#gameWindBanner")).to_be_visible()
        expect(pg.locator("#gameWindBanner")).to_have_attribute("data-wind-dir", "calm")
        surf3d.scroll_into_view_if_needed()
        surf_box = surf3d.bounding_box()
        pg.mouse.click(surf_box["x"] + surf_box["width"] * 0.72, surf_box["y"] + surf_box["height"] * 0.58)
        expect(pg.locator("#gameHUD span:nth-child(5) b")).not_to_have_text("+0°/20°")
        expect(pg.locator("#gameHUD span:nth-child(6)")).to_contain_text("● 0.")
        pg.goto(BASE + "/#/products?game=pyro")
        expect(pg.locator("canvas.game-surface:not([data-render-mode='2d'])")).to_be_visible()
        expect(pg.locator("#gameWindBanner")).to_be_hidden()
        pg.locator(".game-surface").focus()
        pg.keyboard.press("ArrowUp")
        pg.wait_for_function("() => document.querySelector('#gameHUD')?.textContent?.includes('Steps 1 / Par')", timeout=4000)
        assert not err3d, err3d
        ctx3d.close()
    finally:
        gl_browser.close()

    # 3. Verify 5-second countdown in both games and windy banner on AquaSentry Level 3 (explicit 2D fallback)
    ctx_clk = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
    clk_errors = []
    pg_clk = ctx_clk.new_page()
    pg_clk.on("pageerror", lambda err: clk_errors.append(str(err)))
    pg_clk.add_init_script("""
      localStorage.setItem('app_lang', JSON.stringify('en'));
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (String(type || '').toLowerCase().includes('webgl')) return null;
        return origGetContext.call(this, type, ...args);
      };
    """)
    pg_clk.clock.install()
    pg_clk.goto(BASE + "/#/products?game=aqua")
    decline_analytics_if_open(pg_clk)
    expect(pg_clk.locator("#gameHUD")).to_be_visible(timeout=15000)
    expect(pg_clk.locator("canvas.game-surface[data-render-mode='2d']")).to_be_visible()

    def advance_frames(target_page, ms_total, step=100):
        for _ in range(max(1, ms_total // step)):
            target_page.clock.run_for(step)

    def verify_countdown_cycle(target_page, restart_text):
        advance_frames(target_page, 200)
        cd = target_page.locator("#gameCountdown")
        expect(cd).to_be_hidden()
        steps_used = 0
        while cd.is_hidden() and steps_used < 160:
            target_page.clock.run_for(250)
            steps_used += 1
        expect(cd).to_be_visible()
        num = target_page.locator("#gameCountdown .game-countdown-num")
        expect(num).to_have_text("5")
        assert cd.evaluate("el => getComputedStyle(el).pointerEvents") == "none"
        expect(target_page.locator("#gameHUD .hud-urgent")).to_be_visible()
        crit_steps = 0
        while target_page.locator("#gameCountdown .game-countdown-num.is-critical").count() == 0 and crit_steps < 25:
            target_page.clock.run_for(250)
            crit_steps += 1
        expect(target_page.locator("#gameCountdown .game-countdown-num.is-critical")).to_be_visible()
        target_page.locator("#gamePauseBtn").click()
        expect(cd).to_be_hidden()
        target_page.locator('[data-gp="resume"]').click()
        expect(cd).to_be_visible()
        target_page.locator("#gameRestartBtn").click()
        expect(cd).to_be_hidden()
        expect(target_page.locator("#gameHUD")).to_contain_text(restart_text)

    verify_countdown_cycle(pg_clk, "Targets 0/1")

    def find_orange_swimmer_point(target_page):
        return target_page.evaluate("""() => {
          const cv = document.querySelector('canvas.game-surface');
          if (!cv) return null;
          const ctx = cv.getContext('2d');
          if (!ctx) return null;
          const w = cv.width, h = cv.height;
          const data = ctx.getImageData(0, 0, w, Math.floor(h * 0.85)).data;
          const maxDist = 18 * (window.devicePixelRatio || 1);
          let sumX = 0, sumY = 0, count = 0;
          let seedX = -1, seedY = -1;
          for (let y = 0; y < Math.floor(h * 0.85); y += 2) {
            for (let x = 16; x < w - 16; x += 2) {
              const i = (y * w + x) * 4;
              const r = data[i], g = data[i + 1], b = data[i + 2];
              if (r >= 240 && g >= 155 && g <= 188 && b >= 85 && b <= 122) {
                if (seedX < 0) { seedX = x; seedY = y; }
                if (Math.hypot(x - seedX, y - seedY) <= maxDist) {
                  sumX += x; sumY += y; count++;
                }
              }
            }
          }
          if (!count) return null;
          const rect = cv.getBoundingClientRect();
          const cx = sumX / count, cy = sumY / count;
          return { x: rect.left + (cx / w) * rect.width, y: rect.top + (cy / h) * rect.height };
        }""")

    def clear_calm_aqua_level(target_page, target_count):
        surf = target_page.locator("canvas.game-surface")
        hud_el = target_page.locator("#gameHUD")
        for shot in range(target_count):
            advance_frames(target_page, 100)
            pt = find_orange_swimmer_point(target_page)
            assert pt is not None, f"Could not find swimmer target {shot + 1}/{target_count}"
            surf.scroll_into_view_if_needed()
            pt = find_orange_swimmer_point(target_page)
            target_page.mouse.click(pt["x"], pt["y"])
            target_text = f"Targets {shot + 1}/{target_count}"
            hit_steps = 0
            while target_page.locator('[data-gp="next"]').count() == 0 and target_text not in hud_el.inner_text() and hit_steps < 45:
                target_page.clock.run_for(100)
                hit_steps += 1
            if shot < target_count - 1:
                cd_steps = 0
                while "● 0." in hud_el.inner_text() and cd_steps < 20:
                    target_page.clock.run_for(100)
                    cd_steps += 1
        for _ in range(45):
            if target_page.locator('[data-gp="next"]').count() > 0:
                break
            target_page.clock.run_for(100)
        expect(target_page.locator('[data-gp="next"]')).to_be_visible()
        target_page.locator('[data-gp="next"]').click()

    clear_calm_aqua_level(pg_clk, 1)
    expect(pg_clk.locator("#gameHUD")).to_contain_text("Level 2/7")
    clear_calm_aqua_level(pg_clk, 2)
    expect(pg_clk.locator("#gameHUD")).to_contain_text("Level 3/7")

    wind_banner = pg_clk.locator("#gameWindBanner.is-windy")
    expect(wind_banner).to_be_visible()
    wdir = wind_banner.get_attribute("data-wind-dir")
    assert wdir in ("left", "right"), f"Unexpected wind dir on level 3: {wdir}"
    expect(wind_banner).to_have_class(re.compile(r"is-" + wdir))
    expect(wind_banner).to_contain_text("m/s")
    assert pg_clk.locator("#gameWindBanner .game-wind-arrow svg").count() == 1
    assert pg_clk.locator("#gameWindBanner .game-wind-bars i").count() == 5
    assert pg_clk.locator("#gameWindBanner .game-wind-bars i.is-on").count() == 2
    assert_layout(pg_clk)
    pg_clk.set_viewport_size({"width": 390, "height": 844})
    expect(wind_banner).to_be_visible()
    assert_layout(pg_clk)
    pg_clk.set_viewport_size({"width": 1280, "height": 800})

    # Verify PyroGuard countdown too
    pg_clk.goto(BASE + "/#/products?game=pyro")
    expect(pg_clk.locator("#gameHUD")).to_be_visible(timeout=15000)
    expect(pg_clk.locator("#gameWindBanner")).to_be_hidden()
    verify_countdown_cycle(pg_clk, "Steps 0 / Par")

    # 4. Verify Deadeye/Awesome callout, buzzer-beater win, and post-buzzer miss timeout in AquaSentry
    pg_clk.goto(BASE + "/#/products?game=aqua")
    expect(pg_clk.locator("#gameHUD")).to_be_visible(timeout=15000)
    expect(pg_clk.locator("canvas.game-surface[data-render-mode='2d']")).to_be_visible()
    advance_frames(pg_clk, 100)

    # (c) Precision Deadeye callout + layout non-overlap on desktop and mobile
    pt_hit = find_orange_swimmer_point(pg_clk)
    assert pt_hit is not None
    pg_clk.locator("canvas.game-surface").scroll_into_view_if_needed()
    pt_hit = find_orange_swimmer_point(pg_clk)
    pg_clk.mouse.click(pt_hit["x"], pt_hit["y"])
    callout = pg_clk.locator("#gameCallout")
    for _ in range(45):
        if callout.is_visible():
            break
        pg_clk.clock.run_for(100)
    expect(callout).to_be_visible()
    assert callout.get_attribute("data-callout-kind") in ("deadeye", "awesome")
    assert callout.evaluate("el => getComputedStyle(el).pointerEvents") == "none"
    cbox = callout.bounding_box()
    wbox = pg_clk.locator("#gameWindBanner").bounding_box()
    assert cbox and wbox and cbox["y"] >= wbox["y"] + wbox["height"] - 1, f"Callout overlaps wind banner: {cbox} vs {wbox}"
    pg_clk.set_viewport_size({"width": 390, "height": 844})
    cbox_m = callout.bounding_box()
    wbox_m = pg_clk.locator("#gameWindBanner").bounding_box()
    assert cbox_m and wbox_m and cbox_m["y"] >= wbox_m["y"] + wbox_m["height"] - 1, f"Mobile callout overlaps wind banner: {cbox_m} vs {wbox_m}"
    pg_clk.set_viewport_size({"width": 1280, "height": 800})

    # (a) Buzzer beater: launch right before 0s, clock hits 0s while airborne, rescues target & clears level
    pg_clk.locator("#gameRestartBtn").click()
    expect(callout).to_be_hidden()
    advance_frames(pg_clk, 11800, step=200)
    expect(pg_clk.locator("#gameHUD")).to_contain_text("⏱ 1s")
    pg_clk.locator("canvas.game-surface").scroll_into_view_if_needed()
    pt_bz = find_orange_swimmer_point(pg_clk)
    assert pt_bz is not None
    pg_clk.mouse.click(pt_bz["x"], pt_bz["y"])
    advance_frames(pg_clk, 900, step=100)
    expect(pg_clk.locator("#gameHUD")).to_contain_text("⏱ 0s")
    expect(pg_clk.locator("#gameCountdown")).to_be_hidden()
    expect(pg_clk.locator('[data-gp="retry"]')).to_have_count(0)
    for _ in range(40):
        if pg_clk.locator('[data-gp="next"]').count() > 0:
            break
        pg_clk.clock.run_for(100)
    expect(pg_clk.locator('[data-gp="next"]')).to_be_visible()
    expect(callout).to_be_visible()
    expect(callout).to_have_attribute("data-callout-kind", "buzzer")
    expect(callout).to_contain_text("Buzzer Beater!")

    # (b) Post-buzzer miss: launch right before 0s off-target, stays alive at 0s, times out on splash
    pg_clk.locator("#gameRestartBtn").click()
    advance_frames(pg_clk, 11800, step=200)
    surf_box_miss = pg_clk.locator("canvas.game-surface").bounding_box()
    pg_clk.mouse.click(surf_box_miss["x"] + surf_box_miss["width"] * 0.12, surf_box_miss["y"] + surf_box_miss["height"] * 0.45)
    advance_frames(pg_clk, 900, step=100)
    expect(pg_clk.locator("#gameHUD")).to_contain_text("⏱ 0s")
    expect(pg_clk.locator('[data-gp="retry"]')).to_have_count(0)
    for _ in range(40):
        if pg_clk.locator('[data-gp="retry"]').count() > 0:
            break
        pg_clk.clock.run_for(100)
    expect(pg_clk.locator('[data-gp="retry"]')).to_be_visible()

    assert not clk_errors, clk_errors
    ctx_clk.close()
    print("PASS Mini-games controls, wind banner, 5s countdown, buzzer beater, callouts, 2D fallback, and 3D raycast verified")


def test_global_alerts_nav_and_live_list(browser):
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800})
    errors = []
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('en'));")
    page.goto(BASE + "/#/home")
    decline_analytics_if_open(page)

    desktop_nav = page.locator("#navbar .site-desktop-nav")
    expect(desktop_nav).to_be_visible()
    assert desktop_nav.locator('> a[href="#/global"]').count() == 0
    assert desktop_nav.locator('> a', has_text="Map").count() == 0

    alerts_trigger = desktop_nav.locator('[aria-controls="site-dropdown-alerts"]')
    alerts_trigger.hover()
    alerts_panel = page.locator("#site-dropdown-alerts")
    expect(alerts_panel).to_be_visible()
    expect(alerts_panel.locator('a[href="#/global"]')).to_have_text("Global Alerts")
    assert alerts_panel.locator('a[href="#/disasters?mode=live"]').count() == 0
    assert page.locator("#navbar a", has_text="Global Hazards").count() == 0

    alerts_panel.locator('a[href="#/global"]').click()
    expect(page.locator(".global-head h1")).to_have_text("Global Alerts Monitor")
    expect(alerts_trigger).to_have_attribute("aria-current", "page")
    live_btn = page.locator('[data-g="live-list"]')
    expect(live_btn).to_be_visible()
    expect(live_btn).to_have_text("Live disaster list")

    live_btn.click()
    dlg = page.locator("dialog.global-disaster-dialog")
    expect(dlg).to_be_visible()
    expect(dlg.locator("#globalLiveDialogTitle")).to_have_text("Live disaster list")
    expect(dlg.locator("[data-disaster-count]")).not_to_contain_text("Loading", timeout=15000)
    assert page.evaluate("() => location.hash.startsWith('#/global')")

    dlg.locator(".global-disaster-close").click()
    expect(dlg).to_be_hidden()
    assert not errors, errors
    context.close()
    print("PASS Global Alerts under Alerts and Live disaster list dialog verified")


def main():
    browser_args = ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN", "/usr/bin/chromium"))
        try:
            test_sw_upgrade_and_rescue_network_first(browser)
            test_gdacs_archive_dates(browser)
            test_us_archive_validation_and_retry(browser)
            test_search_no_results_keyboard_accessibility(browser)
            test_historical_analytics_speedup_and_full_csv(browser)
            test_global_alerts_nav_and_live_list(browser)
        finally:
            browser.close()
    test_globe_load_modes(browser_args)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN", "/usr/bin/chromium"))
        try:
            test_mini_games_upgrade(p, browser, browser_args)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
