#!/usr/bin/env python3
"""Check analytics via the real homepage and routes using a local SDK stub."""
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3003"
SITE_ID = "abcdef0123456789abcdef0123456789"
CONSENT_KEY = "ndw-cloudflare-analytics-consent:" + SITE_ID
CONFIG = (Path(__file__).resolve().parents[1] / "js" / "config.js").read_text()
STUB = """
window.mockBeacon = JSON.parse(document.querySelector('[data-cf-beacon]').dataset.cfBeacon);
"""


RUM_STUB = STUB + """
const pingRum = () => fetch('https://cloudflareinsights.com/cdn-cgi/rum', { method: 'POST', mode: 'cors', body: 'ok' }).catch(() => {});
addEventListener('hashchange', pingRum);
addEventListener('online', pingRum);
"""


def open_test(browser, *, configured=False, consent=False, fail=False, service_workers="block", rum_on_events=False):
    context = browser.new_context(service_workers=service_workers, viewport={"width": 390, "height": 844})
    requests, errors = [], []

    def intercept(route):
        url = urlsplit(route.request.url)
        if url.hostname in ("static.cloudflareinsights.com", "cloudflareinsights.com"):
            requests.append(route.request.url)
            if fail:
                route.abort()
            elif url.hostname == "cloudflareinsights.com":
                route.fulfill(status=204, headers={"access-control-allow-origin": "*"}, body="")
            else:
                route.fulfill(content_type="application/javascript", body=RUM_STUB if rum_on_events else STUB)
        elif route.request.url.startswith(BASE + "/"):
            if url.path == "/js/config.js":
                token = SITE_ID if configured else ""
                route.fulfill(content_type="application/javascript",
                              body=CONFIG + f"\nwindow.__modules.config.cloudflareWebAnalyticsToken = '{token}';")
            elif url.path == "/public-data/warnings.json":
                route.fulfill(json={"version": 1, "entries": {}})
            else:
                route.continue_()
        else:
            route.abort()

    context.route("**/*", intercept)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    if consent:
        page.add_init_script(f"localStorage.setItem('{CONSENT_KEY}', '1');")
    page.goto(BASE + "/")
    return context, page, requests, errors


def run(browser):
    context, page, requests, errors = open_test(browser, service_workers="allow")
    expect(page.locator(".main-landing [data-saved-panel]")).to_be_visible()
    page.wait_for_function("() => window.NDWOfflineReady && navigator.serviceWorker.controller")
    context.set_offline(True)
    page.goto(BASE + "/#/guide")
    page.reload()
    expect(page.locator(".guide-content")).to_be_visible()
    expect(page.locator("#analyticsPrompt")).not_to_be_visible()
    assert not requests and not errors
    context.close()
    print("PASS unconfigured homepage and service-worker-cached guide stay tracking-free")

    for choice in ("accept", "decline"):
        context, page, requests, errors = open_test(browser, configured=True)
        banner = page.locator("#analyticsPrompt")
        expect(page.locator(".main-landing [data-saved-panel]")).to_be_visible()
        expect(banner).to_be_visible()
        assert not requests
        assert banner.evaluate("(el) => el.hasAttribute('open') && !el.matches(':modal') && getComputedStyle(el).borderRadius === '0px'")
        assert "cloudflare" not in banner.inner_text().lower()
        assert banner.locator("button").evaluate_all(
            "(buttons) => buttons.every(button => getComputedStyle(button).borderRadius === '0px')"
        )
        banner.locator(f'[data-value="{choice}"]').press("Enter")
        expect(banner).not_to_be_visible()
        if choice == "accept":
            page.wait_for_function("() => window.mockBeacon?.token")
        else:
            assert not requests
        page.reload()
        expect(banner).not_to_be_visible()
        if choice == "accept":
            page.wait_for_function("() => window.mockBeacon?.token")
        else:
            assert not requests
        assert not errors
        if choice == "decline":
            page.evaluate("scrollTo(0, 200)")
            page.wait_for_function("() => scrollY >= 100 && document.querySelector('#bgGlobe').getBoundingClientRect().top <= -100")
        request_count = len(requests)
        next_visit = context.new_page()
        next_visit.goto(BASE + "/")
        expect(next_visit.locator("#analyticsPrompt")).not_to_be_visible()
        if choice == "accept":
            next_visit.wait_for_function("() => window.mockBeacon?.token")
            assert len(requests) == request_count + 1
        else:
            assert len(requests) == request_count
        context.close()
    print("PASS consent persists in a fresh tab, controls are square, and the globe scrolls with the page")

    context, page, requests, errors = open_test(browser, configured=True)
    expect(page.locator(".main-landing [data-saved-panel]")).to_be_visible()
    assert not requests
    page.keyboard.press("Escape")
    page.goto(BASE + "/#/settings")
    toggle = page.locator('[data-action="toggle-analytics"]')
    expect(toggle).not_to_be_checked()
    toggle.check()
    page.wait_for_function("() => window.mockBeacon?.token")
    expect(toggle).to_be_checked()
    assert page.evaluate("mockBeacon") == {"token": SITE_ID, "spa": False}
    toggle.uncheck()
    expect(toggle).not_to_be_checked()
    page.wait_for_function("() => !window.mockBeacon")
    assert len(requests) == 1 and not errors
    context.close()
    print("PASS opt-in and withdrawal through Settings")

    for width in (320, 1440):
        context, page, requests, errors = open_test(browser, configured=True)
        page.set_viewport_size({"width": width, "height": 700})
        banner = page.locator("#analyticsPrompt")
        expect(banner.locator(".analytics-privacy")).to_be_visible()
        assert banner.evaluate("(el) => el.scrollWidth <= el.clientWidth")
        positions = banner.evaluate("""el => {
            const animation = el.getAnimations().find(item => item.animationName === 'analytics-slide-down');
            animation.pause();
            animation.currentTime = 0;
            const startBottom = el.getBoundingClientRect().bottom;
            animation.currentTime = animation.effect.getTiming().duration / 2;
            const middleTop = el.getBoundingClientRect().top;
            animation.finish();
            return { startBottom, middleTop, endTop: el.getBoundingClientRect().top };
        }""")
        assert abs(positions["startBottom"]) <= 1, positions
        assert positions["middleTop"] < 0 < positions["endTop"], positions
        page.emulate_media(reduced_motion="reduce")
        expect(banner).to_have_css("animation-name", "none")
        page.emulate_media(reduced_motion="no-preference")
        page.evaluate("wx.setStorageSync('access_reduce_motion', '1')")
        page.reload()
        expect(banner).to_be_visible()
        expect(banner).to_have_css("animation-name", "none")
        expect(banner.locator('[data-action="manage-analytics"]')).to_be_visible()
        banner.locator('[data-action="manage-analytics"]').click()
        expect(banner).not_to_be_visible()
        expect(page.locator("#settingsAnalytics")).to_be_focused()
        expect(page.locator('[data-action="toggle-analytics"]')).not_to_be_checked()
        assert not requests and not errors
        context.close()
    print("PASS consent drop-down, reduced motion, and Manage settings at phone and desktop widths")


    context, page, requests, errors = open_test(browser, configured=True, consent=True)
    page.wait_for_function("() => window.mockBeacon?.token")
    for route in ["china?city=440100", "china?level=red", "global?search=private-query",
                  "detail?id=private-emergency", "china?city=310100"]:
        page.goto(BASE + "/#/" + route)
        page.wait_for_function("(route) => location.hash === '#/' + route", arg=route)
    assert len(requests) == 1 and not errors
    context.close()
    print("PASS SPA route changes do not reload the beacon")

    context, page, requests, errors = open_test(browser, configured=True, consent=True, fail=True)
    page.wait_for_function('() => window.NDAnalytics?.enabled() && !document.querySelector(\'script[src*="static.cloudflareinsights.com"]\')')
    page.goto(BASE + "/#/china")
    expect(page.locator(".hero .local-status")).to_be_visible()
    context.set_offline(True)
    page.goto(BASE + "/#/guide")
    expect(page.locator(".guide-content")).to_be_visible()
    assert len(requests) == 1 and not errors
    context.close()
    print("PASS blocked SDK leaves warning and offline guide views functional")

    context, tab1, requests, errors = open_test(browser, configured=True, rum_on_events=True)
    tab1.locator('#analyticsPrompt [data-value="accept"]').click()
    tab1.wait_for_function("() => window.mockBeacon?.token")
    tab2 = context.new_page()
    tab2.on("pageerror", lambda error: errors.append(str(error)))
    tab2.goto(BASE + "/#/home")
    tab2.wait_for_function("() => window.mockBeacon?.token")
    with tab2.expect_request("https://cloudflareinsights.com/**"):
        tab2.goto(BASE + "/#/china")
    tab2.evaluate("() => { window.__beforeOptOut = true; }")
    tab1.goto(BASE + "/#/settings")
    toggle1 = tab1.locator('[data-action="toggle-analytics"]')
    expect(toggle1).to_be_checked()
    toggle1.uncheck()
    tab1.wait_for_function("() => !window.mockBeacon && window.NDAnalytics && !window.NDAnalytics.enabled()")
    tab2.wait_for_function("() => !window.__beforeOptOut && !window.mockBeacon && window.NDAnalytics && !window.NDAnalytics.enabled()")
    expect(tab1.locator('[data-action="toggle-analytics"]')).not_to_be_checked()
    after_opt_out = len(requests)
    for route in ("china", "global", "settings", "guide"):
        tab2.goto(BASE + "/#/" + route)
        tab2.wait_for_function("(route) => location.hash === '#/' + route", arg=route)
        if route == "settings":
            expect(tab2.locator('[data-action="toggle-analytics"]')).not_to_be_checked()
    context.set_offline(True)
    context.set_offline(False)
    tab2.evaluate("() => window.dispatchEvent(new Event('online'))")
    tab2.wait_for_function("() => navigator.onLine && !window.mockBeacon && !window.NDAnalytics.enabled()")
    assert len(requests) == after_opt_out and not errors
    context.close()
    print("PASS two-tab opt-out stops tracking across open tabs")

    context, tab1, requests, errors = open_test(browser, configured=True, rum_on_events=True)
    tab1.locator('#analyticsPrompt [data-value="accept"]').click()
    tab1.wait_for_function("() => window.mockBeacon?.token")
    tab2 = context.new_page()
    tab2.on("pageerror", lambda error: errors.append(str(error)))
    tab2.add_init_script("""
      (() => {
        let online = false;
        Object.defineProperty(Navigator.prototype, 'onLine', {
          configurable: true,
          get() { return online; }
        });
        window.__goOnline = () => {
          online = true;
          window.dispatchEvent(new Event('online'));
        };
      })();
    """)
    tab2.goto(BASE + "/#/home")
    tab2.wait_for_function("() => window.NDAnalytics && window.NDAnalytics.enabled() && !window.mockBeacon")
    expect(tab2.locator("#analyticsPrompt")).not_to_be_visible()
    tab1.goto(BASE + "/#/settings")
    tab1.locator('[data-action="toggle-analytics"]').uncheck()
    tab1.wait_for_function("() => !window.mockBeacon && window.NDAnalytics && !window.NDAnalytics.enabled()")
    before_reconnect_check = len(requests)
    tab2.evaluate("() => window.__goOnline()")
    tab2.wait_for_function("() => navigator.onLine === true && window.NDAnalytics && !window.NDAnalytics.enabled() && !window.mockBeacon")
    tab2.goto(BASE + "/#/settings")
    expect(tab2.locator('[data-action="toggle-analytics"]')).not_to_be_checked()
    tab2.goto(BASE + "/#/china")
    tab2.wait_for_function("() => location.hash === '#/china'")
    assert len(requests) == before_reconnect_check and not errors
    context.close()
    print("PASS offline tab rechecks stored consent before restarting analytics on reconnect")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROME_BIN", "/usr/bin/chromium"))
        try:
            run(browser)
        finally:
            browser.close()
