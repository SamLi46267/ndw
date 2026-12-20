#!/usr/bin/env python3
"""Exercise synthetic warning snapshots at the static site's real / entry point.

Run with Playwright for Python and Chromium installed, against a local HTTP server
serving the repository root. Fixture data is injected into browser requests only.
"""
import os
import re
import sys
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect, sync_playwright


BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
NOW = datetime(2026, 7, 10, 4, 0, tzinfo=timezone.utc)
NOW_MS = int(NOW.timestamp() * 1000)
GUANGZHOU_ROUTE = "/alerts/v1/102255.json"
CMA_URL = "https://app.gjzwfw.gov.cn/jmopen/webapp/html5/zhyjssxx/index.html"
SYNTHETIC_NOTICE = {
    "AlertID": "synthetic-guangzhou-rain",
    "Type": "暴雨",
    "Level": "橙色",
    "HeadlineText": "【合成测试】暴雨橙色预警",
    "SenderName": "合成测试气象台",
    "Area": [{"Name": "广州市天河区", "StartTime": "2026-07-10T11:20:00+08:00", "EndTime": "2026-07-10T14:30:00+08:00"}],
    "Text": "【合成测试】防御指南：合成测试行动。",
    "Link": "https://example.test/synthetic-official-notice",
}


def open_home(browser, respond, *, desktop=False, hold_snapshot=False, path="/#/home"):
    context = browser.new_context(
        viewport={"width": 1440, "height": 900} if desktop else {"width": 390, "height": 844},
        timezone_id="America/Los_Angeles", service_workers="block",
    )
    page = context.new_page()
    page.add_init_script("if (!localStorage.getItem('app_lang')) localStorage.setItem('app_lang', JSON.stringify('zh'));")
    page.clock.set_fixed_time(NOW)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE + "/") else route.abort())
    context.route("**/public-data/warnings.json?*", respond)
    # Keep any homepage prefetches independent of the production archive and clock.
    context.route("**/public-data/global-history/index.json", lambda route: route.fulfill(json={"quake": [], "gdacs": []}))
    context.route("**/public-data/history-catalog/quake.json", lambda route: route.fulfill(json={"version": 1, "months": [], "rows": [], "places": [], "titles": []}))
    context.route("**/public-data/history-catalog/gdacs.json", lambda route: route.fulfill(json={"version": 1, "months": [], "rows": []}))
    context.route("**/public-data/source-health.json", lambda route: route.fulfill(status=503))

    if hold_snapshot:
        page.add_init_script("""
          const originalFetch = window.fetch.bind(window);
          const untilReleased = new Promise(resolve => { window.releaseWarningSnapshot = resolve; });
          window.fetch = (url, ...args) => String(url).startsWith('public-data/warnings.json')
            ? untilReleased.then(() => originalFetch(url, ...args)) : originalFetch(url, ...args);
        """)
    if not desktop:
        context.route("**/js/china-geo.js?*", lambda route: route.abort())
        page.add_init_script("""
          const getContext = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (...args) {
            return this.id === 'bgGlobe' ? null : getContext.apply(this, args);
          };
        """)
        session = context.new_cdp_session(page)
        session.send("Browser.setPermission", {
            "origin": BASE, "permission": {"name": "geolocation"}, "setting": "denied"
        })
    page.goto(BASE + path)
    prompt = page.locator("#analyticsPrompt")
    if prompt.is_visible():
        prompt.locator('[data-value="decline"]').click()
    return context, page, page.locator(".home-dashboard"), errors


def snapshot(checked_at, notices):
    return {"version": 1, "entries": {GUANGZHOU_ROUTE: {"checkedAt": checked_at, "data": notices}}}


def verify_fallback(panel, label="查看当地官方预警"):
    expect(panel.locator(".local-status strong")).to_have_text(label)
    expect(panel.locator(".hero").get_by_role("link", name=re.compile("中国气象局实时预警"))).to_have_attribute("href", CMA_URL)


def select_language(page, code):
    page.locator("#navbar .site-topbar .nav-lang-select").select_option(code)


def select_place(page, city, district):
    page.locator(".hero [data-action=open-picker]").click()
    page.locator('[data-action=select-province][data-name="广东省"]').click()
    page.locator(f'[data-action=select-city][data-name="{city}"]').click()
    page.locator(f'[data-action=select-district][data-name="{district}"]').click()


def main(browser):
    def open_china(browser, respond, **kwargs):
        return open_home(browser, respond, path="/#/china?section=alerts", **kwargs)

    context, page, panel, errors = open_china(
        browser, lambda route: route.fulfill(json=snapshot(NOW_MS - 20 * 60000, [SYNTHETIC_NOTICE]))
    )
    expect(panel.locator(".real-time-china-location strong")).to_have_text("广州市")
    expect(panel.locator(".local-status strong")).to_have_text("有生效预警")
    expect(panel.locator('.local-warning-card[data-urgency="orange"]')).to_have_count(1)
    select_place(page, "广州市", "天河区")
    expect(panel.locator(".real-time-china-location strong")).to_have_text("广州市 · 天河区")
    expect(panel.locator(".local-status strong")).to_have_text("有生效预警")
    card = panel.locator(".local-warning-card")
    for text in ["橙色", "暴雨", "广州市天河区", "合成测试气象台", "14:30", "合成测试行动"]:
        expect(card).to_contain_text(text)
    expect(card.get_by_role("link", name=re.compile("查看官方来源"))).to_have_attribute("href", SYNTHETIC_NOTICE["Link"])
    expect(card.get_by_role("link", name=re.compile("防御指南"))).to_have_attribute("href", "#/guide?topic=rainstorm")
    expect(panel).not_to_contain_text("11:40 北京时间")
    expect(panel).not_to_contain_text("12:00 北京时间")
    page.goto(BASE + "/#/settings?section=data-checks")
    expect(page.locator('.health-item').filter(has_text="WeatherCN").locator("time")).to_have_attribute("datetime", "2026-07-10T03:40:00.000Z")
    page.goto(BASE + "/#/china")
    expect(page.locator(".hero .local-status strong")).to_have_text("有生效预警")
    expect(page.locator("#chinaMapWrap svg")).to_have_count(0)
    expect(page.locator(".local-panel")).to_have_count(0)
    page.goto(BASE + "/#/real-time-data?section=alerts")
    expect(page.locator(".local-panel .local-warning-card")).to_contain_text("合成测试行动")
    expect(page).to_have_url(re.compile(r"#/china\?section=alerts$"))
    assert not errors, errors
    context.close()
    print("PASS active Guangzhou rain, manual district, China view without map")

    cached_mode = {"fail": False}
    def fresh_then_fail(route):
        if cached_mode["fail"]:
            route.fulfill(status=503)
        else:
            route.fulfill(json=snapshot(NOW_MS - 60000, []))

    context, page, panel, errors = open_china(browser, fresh_then_fail, hold_snapshot=True)
    verify_fallback(panel)
    expect(panel.locator(".local-status span")).to_be_visible()
    page.evaluate("window.releaseWarningSnapshot()")
    expect(panel.locator(".local-status strong")).to_have_text("暂无生效预警")
    select_place(page, "深圳市", "__ALL__")
    expect(panel.locator(".real-time-china-location strong")).to_have_text("深圳市")
    verify_fallback(panel)
    expect(panel.locator(".local-check-times")).to_have_count(0)
    select_place(page, "广州市", "__ALL__")
    expect(panel.locator(".local-status strong")).to_have_text("暂无生效预警")
    cached_mode["fail"] = True
    page.goto(BASE + "/#/china")
    page.locator(".hero [data-action=refresh]").click()
    expect(page.locator(".hero .local-status strong")).to_have_text("最近一次查询结果")
    expect(page.locator(".hero")).not_to_contain_text("11:59")
    expect(page.locator(".hero .stat-num")).to_have_text(["—", "—", "—", "—"])
    expect(page.locator("#mapCoverage")).to_contain_text("0 / 77")
    page.goto(BASE + "/#/china?section=alerts")
    verify_fallback(panel, "最近一次查询结果")
    assert not errors, errors
    context.close()
    print("PASS initial loading, fresh empty, unsupported city, failed refresh with fresh cached zero")

    reported_notice = {**SYNTHETIC_NOTICE, "IssueTime": "2026-07-10T11:15:00+08:00"}
    ended_notice = {**reported_notice, "Area": [{**SYNTHETIC_NOTICE["Area"][0], "EndTime": "2026-07-10T11:50:00+08:00"}]}
    cancelled_notice = {**reported_notice, "HeadlineText": "【合成测试】解除暴雨橙色预警"}
    fixtures = [
        ("stale empty", snapshot(NOW_MS - 7 * 3600000, []), "最近一次查询结果", "05:00", False),
        ("stale with a record in its stated period", snapshot(NOW_MS - 7 * 3600000, [reported_notice]), "最近一次预警记录", "05:00", True),
        ("warning ended after last successful check", snapshot(NOW_MS - 20 * 60000, [ended_notice]), "最近一次预警记录", "11:40", True),
        ("cancellation is historical", snapshot(NOW_MS - 60000, [cancelled_notice]), "最近一次预警记录", "11:59", True),
        ("cold start without records", None, "查看当地官方预警", "—", False),
    ]
    for name, payload, label, checked_at, has_record in fixtures:
        def respond(route):
            if payload is None:
                route.fulfill(status=503)
            else:
                route.fulfill(json=payload)

        context, page, panel, errors = open_china(browser, respond)
        expect(panel.locator(".local-status span")).to_have_count(0)
        verify_fallback(panel, label)
        expect(panel.locator(".hero").get_by_role("link", name=re.compile("广州市气象台预警信号"))).to_have_attribute("href", "https://www.tqyb.com.cn/weatherAlarm/")
        expect(panel.locator(".local-check-times")).to_have_count(0)
        if checked_at != "—":
            expect(panel).not_to_contain_text(checked_at + " 北京时间")
        expect(page.locator("#connectionNotice")).to_be_hidden()
        expect(panel.locator(".local-warning-card")).to_have_count(int(has_record))
        expect(panel.locator(".local-warning-card[data-urgency]")).to_have_count(0)
        if has_record:
            card = panel.locator(".local-warning-history")
            expect(card).to_contain_text("历史记录")
            expect(card).to_contain_text("11:15 北京时间 (UTC+08:00)")
            expect(card.locator(".local-agency-instructions")).to_have_count(0)
            expect(card.locator("h3 a")).to_have_attribute("href", "#/detail?id=wc_synthetic-guangzhou-rain&history=1")
        assert not errors, errors
        context.close()
        print("PASS " + name)

    feed = {"payload": snapshot(NOW_MS - 20 * 60000, [reported_notice])}
    context, page, panel, errors = open_china(browser, lambda route: route.fulfill(json=feed["payload"]))
    expect(panel.locator(".local-status strong")).to_have_text("有生效预警")
    feed["payload"] = {"version": 1, "entries": {}}
    for _ in range(2):
        page.reload()
        verify_fallback(panel, "最近一次预警记录")
        expect(panel.locator(".local-warning-history")).to_have_count(1)
    context.set_offline(True)
    verify_fallback(panel, "当前离线")
    expect(page.locator("#connectionNotice")).to_be_visible()
    expect(panel.locator(".local-warning-history")).to_have_count(1)
    expect(panel.locator(".local-agency-instructions")).to_have_count(0)
    assert not errors, errors
    context.close()
    print("PASS history persists across partial snapshots and reloads, with explicit offline wording")

    partial_notice = {**SYNTHETIC_NOTICE, "Area": [], "SenderName": "", "Text": "【合成测试】上游没有提供更多资料。",
                      "IssueTime": "2026-07-10T11:20:00+08:00",
                      "Link": "https://m.weathercn.com/zh/cn/example/102255/weather-warnings/102255"}
    context, page, panel, errors = open_china(
        browser, lambda route: route.fulfill(json=snapshot(NOW_MS - 60000, [partial_notice]))
    )
    card = panel.locator(".local-warning-card")
    expect(card.locator("dd")).to_have_text(["未提供", "未提供", re.compile("11:20 北京时间")])
    expect(card.locator(".local-agency-instructions")).to_have_count(0)
    verify_fallback(panel, "最近一次预警记录")
    card.get_by_role("link", name=re.compile("官方原文")).click()
    expect(page.locator(".official-notice")).to_have_attribute("open", "")
    expect(page.locator(".official-notice")).to_contain_text(partial_notice["Text"])
    assert not errors, errors
    context.close()
    print("PASS missing area, authority, effective times, and guidance remain unspecified")

    context, page, panel, errors = open_china(
        browser, lambda route: route.fulfill(json=snapshot(NOW_MS - 60000, [])), desktop=True
    )
    expect(panel.locator(".local-status strong")).to_have_text("暂无生效预警")
    expect(page.locator("#navbar .nav-links")).to_be_visible()
    expect(page.locator(".main-overview")).to_have_count(0)
    select_language(page, "en")
    expect(panel.locator(".local-status strong")).to_have_text("No active warnings")
    assert not errors, errors
    context.close()
    print("PASS desktop navigation and English status")

def verify_worldwide_places(browser, *, desktop=False):
    context, page, _, errors = open_home(
        browser, lambda route: route.fulfill(json=snapshot(NOW_MS - 60000, [SYNTHETIC_NOTICE])),
        desktop=desktop, path="/#/home",
    )
    page.route("**/public-data/global-earthquakes.json", lambda route: route.fulfill(json={
        "fetchedAt": NOW.isoformat(),
        "earthquakes": [{"id": "synthetic-tokyo", "magnitude": 5.5, "timestamp": NOW_MS - 60000,
                         "latitude": 35.71, "longitude": 139.75, "place": "Synthetic Tokyo earthquake"}],
    }))
    source = page.locator("[data-main-source]")
    for code, label in {
        "en": "WeatherCN API (CMA-authorized)",
        "es": "API WeatherCN (autorizada por la AMC)",
        "fr": "API WeatherCN (autorisée par l’AMC)",
        "it": "API WeatherCN (autorizzata dall’AMC)",
        "zh": "华风爱科天气API（中国气象局授权）",
    }.items():
        select_language(page, code)
        expect(source).to_have_text(label)
    select_language(page, "en")
    panel = page.locator(".main-landing [data-saved-panel]")
    expect(panel).to_have_count(1)
    expect(page.locator(".main-local, .main-overview")).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    if not desktop:
        assert page.evaluate("document.querySelector('#bgGlobe').getContext('2d') === null")
        panel.get_by_role("button", name="Add a place").click()
        page.get_by_role("button", name="Use my location").click()
        expect(panel.locator(".saved-place-status")).to_contain_text("Location unavailable")
    dialog = page.get_by_role("dialog", name="Add a place")
    for query, option, ident, source_label in (
        ("Japan", "Tokyo, Japan", "point:35.6900,139.7500", "USGS / GDACS"),
        ("California", "California", "us-CA", "US state or territory"),
        ("Guangzhou", "Guangzhou", "cn-440100", "China city"),
        ("-16.49, -68.12", "-16.49, -68.12", "point:-16.4900,-68.1200", "USGS / GDACS"),
    ):
        panel.get_by_role("button", name="Add a place").click()
        dialog.get_by_role("searchbox").fill(query)
        dialog.get_by_role("button", name=re.compile("^" + re.escape(option) + r"\b")).first.click()
        expect(dialog).not_to_be_visible()
        expect(panel.locator(f'[data-saved-id="{ident}"]')).to_contain_text(source_label)
    tokyo = panel.locator('[data-saved-id="point:35.6900,139.7500"]')
    expect(tokyo.locator(".saved-warning")).to_contain_text("Synthetic Tokyo earthquake")
    expect(panel.locator('[data-saved-id="point:-16.4900,-68.1200"] .saved-warning')).to_have_count(0)
    page.reload()
    expect(panel.locator("[data-saved-id]")).to_have_count(4)
    expect(panel.locator('[data-saved-id="point:35.6900,139.7500"] h3')).to_have_text("Tokyo, Japan")
    assert not errors, errors
    context.close()
    print(f"PASS worldwide location picker, regional coverage, coordinate fallback, and persistence ({desktop=})", flush=True)


def verify_real_time_data(browser, *, desktop=False):
    context, page, _, errors = open_home(
        browser, lambda route: route.fulfill(json=snapshot(NOW_MS - 60000, [SYNTHETIC_NOTICE])), desktop=desktop
    )
    def expect_reveal(chart, plot, animation):
        plot.scroll_into_view_if_needed()
        expect(chart).to_have_class(re.compile(r'\bchart-reveal\b'))
        assert plot.evaluate("el => getComputedStyle(el).animationName") == animation

    def check_sweep(panel):
        plot = panel.locator('.real-time-ring')
        expect_reveal(panel, plot, 'chart-sector-sweep')
        frames = plot.evaluate("""el => {
            const sweep = el.getAnimations().find(a => a.animationName === 'chart-sector-sweep');
            sweep.pause();
            return [0, 0.25, 0.5, 0.75, 1].map(progress => {
                sweep.currentTime = progress * sweep.effect.getTiming().duration;
                const style = getComputedStyle(el, '::before');
                return [parseFloat(style.getPropertyValue('--chart-sweep-angle')), style.backgroundImage];
            });
        }""")
        angles = [angle for angle, _ in frames]
        assert angles[0] == 0 and angles[-1] == 360, angles
        advances = [end - start for start, end in zip(angles, angles[1:])]
        assert advances[0] > advances[1] > advances[2] > advances[3] > 0, advances
        assert all(segments == frames[0][1] for _, segments in frames)
        assert '33.3333%' in frames[0][1] and '66.6667%' in frames[0][1], frames[0][1]

    select_language(page, "en")
    at = NOW.isoformat()
    good_gdacs = []
    for event_type in ("WF", "FL", "TC"):
        good_gdacs.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [1, 1]}, "properties": {
            "eventid": "synthetic-" + event_type, "eventtype": event_type, "_active": True,
            "iscurrent": True, "_currentFeed": True, "_verifiedAt": at, "datemodified": at,
        }})
    quake = {"id": "synthetic-quake", "magnitude": 5.4, "timestamp": NOW_MS - 120000,
             "latitude": 1, "longitude": 1}
    active_nws = {"id": "synthetic-alert", "status": "Actual", "messageType": "Alert", "severity": "Severe",
                  "event": "Synthetic test", "areaDesc": "Synthetic test area",
                  "sent": "2026-07-10T03:55:00Z", "effective": "2026-07-10T03:55:00Z",
                  "expires": "2026-07-10T05:00:00Z"}
    expired_nws = {**active_nws, "id": "synthetic-expired", "severity": "Extreme", "expires": "2026-07-10T03:59:00Z"}
    responses = {
        "gdacs-events.json": {"source": "GDACS", "currentFeed": "https://www.gdacs.org/xml/rss.xml",
                              "checkedAt": at, "features": good_gdacs},
        "global-earthquakes.json": {"fetchedAt": at, "earthquakes": [quake]},
        "nws-active-alerts.json": {"type": "FeatureCollection", "checkedAt": at, "features": [
            {"properties": active_nws}, {"properties": expired_nws},
        ]},
    }
    counts = {"global": ("GDACS", 3), "us": ("NWS", 1)}
    for region, (source, count) in counts.items():
        responses[f"alert-observations/{region}.json"] = {
            "version": 1, "source": source, "observations": [{"at": NOW_MS, "count": count}],
        }
    responses["alert-observations/china.json"] = {
        "version": 1, "source": "WeatherCN", "cities": {"440100": [{"at": NOW_MS, "count": 1}]},
    }
    for name, payload in responses.items():
        page.route("**/public-data/" + name, lambda route, _request, payload=payload: route.fulfill(json=payload))

    page.goto(BASE + "/#/real-time-data")
    expect(page.locator(".real-time-page > h1")).to_have_text("Real-time Data")
    if page.locator("#analyticsPrompt").is_visible():
        page.locator('#analyticsPrompt [data-value="decline"]').click()
    expect(page.locator('#navDrawer .site-nav-link[href="#/real-time-data"]')).to_have_attribute("aria-current", "page")
    expect(page.locator(".real-time-region > header > h2")).to_have_text(["Global Alerts", "United States"])
    global_panel = page.locator("[data-real-time-global]")
    expect(global_panel.locator(".real-time-bars")).to_have_count(2)
    gdacs = global_panel.locator('[data-chart-key="gdacs"]')
    gdacs_picker = gdacs.locator("select")
    expect(gdacs_picker).to_have_value("ring")
    gdacs_ring = gdacs.locator('[data-chart-format="ring"]')
    check_sweep(gdacs_ring)
    expect(gdacs.locator('[data-chart-format="ring"] .real-time-ring-key strong')).to_have_text(["1", "1", "1", "0", "0", "0"])
    expect(gdacs.locator(".real-time-bars")).not_to_be_visible()
    gdacs_picker.select_option("bar")
    expect(gdacs.locator(".real-time-bars")).to_be_visible()
    expect_reveal(gdacs.locator('[data-chart-format="bar"]'), gdacs.locator('.real-time-bars b').first, 'chart-bar-fill')
    colors = gdacs.locator(".real-time-bars li b").evaluate_all(
        "(nodes) => nodes.slice(0, 3).map(el => getComputedStyle(el).backgroundColor)"
    )
    assert len(set(colors)) == 3
    gdacs_picker.select_option("pie")
    gdacs_pie = gdacs.locator('[data-chart-format="pie"]')
    check_sweep(gdacs_pie)
    expect(gdacs.locator('[data-chart-format="ring"]')).not_to_be_visible()
    gdacs_picker.select_option("ring")
    assert gdacs_ring.locator('.real-time-ring').evaluate("el => getComputedStyle(el).animationName") == 'none'
    gdacs_picker.select_option("table")
    expect(gdacs.locator("table")).to_be_visible()
    expect(gdacs.locator("table tbody td")).to_have_text(["1", "1", "1", "0", "0", "0"])
    expect(global_panel.locator('[data-chart-format="ring"]:visible').get_by_text("5 ≤ M < 6")).to_be_visible()
    expect(page.locator(".real-time-global + .real-time-us")).to_have_count(1)
    expect(page.locator(".real-time-china, .real-time-coverage, [data-monitor-jump=china]")).to_have_count(0)
    map_masks = page.locator(".real-time-region").evaluate_all(
        "(nodes) => nodes.map(el => getComputedStyle(el, '::before').maskImage)"
    )
    assert len(map_masks) == 2 and all(name in mask for name, mask in zip(("global", "us"), map_masks))
    assert page.locator(".real-time-global").evaluate(
        "(el) => getComputedStyle(el, '::before').animationName"
    ) == "none"
    for key, count in {"global": 3, "us": 1}.items():
        trend = page.locator(f'.real-time-{key} .real-time-trend')
        expect(trend.locator('[data-observation-state="ready"]')).to_be_visible()
        expect(trend.locator('tr[data-observation-at]')).to_have_attribute('data-observation-count', str(count))
    us = page.locator('[data-chart-key="us-severity"]')
    expect(us.locator("select")).to_have_value("ring")
    us_ring = us.locator('[data-chart-format="ring"]')
    expect_reveal(us_ring, us_ring.locator('.real-time-ring'), 'chart-sector-sweep')
    expect(us.locator('[data-chart-format="ring"] .real-time-ring-key strong')).to_have_text(["0", "1", "0", "0", "0"])
    us.locator("select").select_option("bar")
    expect(us.locator(".real-time-bars")).to_be_visible()
    expect_reveal(us.locator('[data-chart-format="bar"]'), us.locator('.real-time-bars b').first, 'chart-bar-fill')
    page.emulate_media(reduced_motion="reduce")
    assert us.locator('.real-time-bars b').first.evaluate("el => getComputedStyle(el).animationName") == 'none'
    us_status = page.locator('[data-category-group="us-types"] .monitor-badge')
    expect(us_status).to_have_text("Published snapshot")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    page.set_viewport_size({"width": 1440, "height": 900})
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    context.set_offline(True)
    expect(global_panel.locator('[data-category-group="gdacs"] .monitor-badge')).to_have_text("Last reported")
    expect(gdacs_picker).to_have_value("table")
    expect(us.locator("select")).to_have_value("bar")
    expect(us_status).to_have_text("Last reported")
    expect(page.locator(".real-time-china")).to_have_count(0)
    context.set_offline(False)
    page.emulate_media(reduced_motion="no-preference")
    page.goto(BASE + "/#/china")
    china = page.locator(".china-map-panel .real-time-china")
    expect(china.locator(".local-panel")).to_have_count(0)
    expect(china.locator(".real-time-china-stats > section")).to_have_count(2)
    expect(china.locator("details.real-time-coverage")).to_have_count(1)
    assert 'china' in china.evaluate("el => getComputedStyle(el, '::before').maskImage")
    trend = china.locator('.real-time-trend')
    expect(trend.locator('[data-observation-state="ready"]')).to_be_visible()
    expect(trend.locator('tr[data-observation-at]')).to_have_attribute('data-observation-count', '1')
    china_ring = china.locator('[data-chart-format="ring"]')
    expect_reveal(china_ring, china_ring.locator('.real-time-ring'), 'chart-sector-sweep')
    page.emulate_media(reduced_motion="reduce")
    assert china_ring.locator('.real-time-ring').evaluate("el => getComputedStyle(el, '::before').maskImage") == 'none'
    page.goto(BASE + "/#/china?city=440100&section=alerts&level=orange")
    expect(page.locator("#localHeading")).to_be_focused()
    expect(page.locator(".local-panel .local-warning-card")).to_have_count(1)
    page.goto(BASE + "/#/china")
    expect(page.locator(".local-panel")).to_have_count(0)
    expect(page.locator('.china-map-panel a[href="#/china?section=alerts"]')).to_be_visible()
    assert not errors, errors
    context.close()
    print(f"PASS regional chart animations on {'desktop' if desktop else 'mobile'}, chart choices, reduced motion, and legacy links")


def verify_china_coverage(browser):
    fixture = snapshot(NOW_MS - 60000, [SYNTHETIC_NOTICE])
    fixture['entries'].update({
        '/alerts/v1/101924.json': {'checkedAt': NOW_MS - 359 * 60000, 'data': []},
        '/alerts/v1/106780.json': {'checkedAt': NOW_MS - 360 * 60000, 'data': []},
        '/alerts/v1/102323.json': {'checkedAt': NOW_MS, 'data': [{'invalid': True}]},
        '/alerts/v1/unsupported.json': {'checkedAt': NOW_MS, 'data': []},
    })
    for desktop in (False, True):
        context, page, _, errors = open_home(browser, lambda route: route.fulfill(json=fixture), desktop=desktop)
        select_language(page, "en")
        page.goto(BASE + '/#/china')
        card = page.locator('.real-time-coverage')
        expect(card.locator('summary')).to_have_text('China warning data coverage')
        card.locator('summary').click()
        expect(card.locator('.coverage-summary strong')).to_have_text('2 / 77')
        expect(card.locator('.coverage-note')).to_contain_text('past 6 hours')
        expect(card.locator('.coverage-key strong')).to_have_text(['2', '1', '74'])
        track = card.locator('.coverage-track')
        track.scroll_into_view_if_needed()
        expect(track).to_have_class('coverage-track chart-reveal')
        segments = track.locator('.coverage-segments')
        assert segments.evaluate("el => getComputedStyle(el).animationName") == 'coverage-fill'
        assert segments.evaluate("el => getComputedStyle(el, '::after').animationName") == 'coverage-sweep'
        page.emulate_media(reduced_motion='reduce')
        assert segments.evaluate("el => getComputedStyle(el).animationName") == 'none'
        assert segments.evaluate("el => getComputedStyle(el, '::after').animationName") == 'none'
        assert card.evaluate('el => el.scrollWidth <= el.clientWidth')
        context.set_offline(True)
        expect(card.locator('.real-time-chart-source')).to_contain_text('Saved snapshot')
        page.clock.set_fixed_time(NOW + timedelta(minutes=2))
        page.evaluate("window.dispatchEvent(new Event('offline'))")
        expect(card.locator('.coverage-key strong')).to_have_text(['1', '2', '74'])
        expect(track).to_have_class('coverage-track')
        assert not errors, errors
        context.close()

    context, page, _, errors = open_home(browser, lambda route: route.abort())
    page.goto(BASE + '/#/china')
    card = page.locator('.real-time-coverage')
    card.locator('summary').click()
    expect(card.locator('[role="status"]')).to_have_text('数据暂不可用')
    expect(card.locator('.coverage-track')).to_have_count(0)
    expect(card.locator('.coverage-summary')).to_have_count(0)
    assert not errors, errors
    context.close()
    print('PASS China coverage counts, cutoff, animation, offline snapshot, and unavailable data')


def verify_selected_city_card(browser):
    for fresh in (True, False):
        elapsed = 60000 if fresh else 25 * 3600000
        context, page, _, errors = open_home(
            browser, lambda route: route.fulfill(json=snapshot(NOW_MS - elapsed, [SYNTHETIC_NOTICE])),
            desktop=True,
        )
        select_language(page, "en")
        page.goto(BASE + "/#/china")
        city = page.locator('.ch-city[data-city="440100"]')
        expect(city).to_be_visible()
        city.press("Enter")
        box = page.locator("#cityInspection")
        expect(box.locator(".city-inspection-name")).to_have_text("Guangzhou")
        assert box.evaluate("""el => {
            const map = document.getElementById('chinaMapWrap').getBoundingClientRect();
            const city = el.getBoundingClientRect();
            return city.left > map.right && city.right <= innerWidth && city.top <= map.top;
        }""")
        if fresh:
            expect(box).to_have_attribute("data-alert-level", "orange")
            expect(box.locator(".city-inspection-count")).to_have_text("1 alert")
            expect(box.locator(".city-inspection-level")).to_have_text("Orange Alert")
            expect(box.locator(".city-inspection-notices li")).to_have_attribute("data-alert-level", "orange")
            assert box.evaluate("""el => getComputedStyle(el).borderInlineStartColor ===
                getComputedStyle(el.querySelector('.city-inspection-level')).color""")
            assert box.locator(".city-inspection-name").evaluate("el => parseFloat(getComputedStyle(el).fontSize)") >= 20
            page.set_viewport_size({"width": 390, "height": 844})
            expect(box.locator(".city-inspection-level")).to_be_visible()
            assert box.evaluate("el => el.getBoundingClientRect().bottom <= document.getElementById('chinaMapWrap').getBoundingClientRect().top")
            assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        else:
            assert box.get_attribute("data-alert-level") is None
            expect(box.locator(".city-inspection-level")).to_have_count(0)
            expect(box.locator(".city-inspection-count")).to_have_count(0)
            expect(box.get_by_role("link", name=re.compile("CMA live warnings"))).to_have_attribute("href", CMA_URL)
        assert not errors, errors
        context.close()
    print("PASS selected city highlights fresh severity and keeps historical data neutral")


def verify_map_weather_selection(browser):
    context, page, _, errors = open_home(
        browser, lambda route: route.fulfill(json=snapshot(NOW_MS - 60000, [])), desktop=True
    )
    def modelled_weather(route):
        latitude = float(re.search(r"latitude=([0-9.]+)", route.request.url)[1])
        if latitude > 39:
            temperature, code = 6, 73
        elif latitude > 30:
            temperature, code = 17, 63
        else:
            temperature, code = 27, 2
        route.fulfill(json={"current": {"time": "2026-07-10T11:45:00+08:00",
            "temperature_2m": temperature, "weather_code": code, "wind_speed_10m": 9, "is_day": 1}})

    page.route("https://api.open-meteo.com/v1/forecast?*", modelled_weather)
    page.goto(BASE + "/#/china")
    card = page.locator(".weather-card")
    expect(card.locator(".weather-temp")).to_contain_text("27")
    page.evaluate("""() => {
      const originalFetch = window.fetch.bind(window);
      const gate = new Promise(resolve => { window.releaseBeijingWeather = resolve; });
      window.fetch = async (url, ...options) => {
        const response = await originalFetch(url, ...options);
        if (String(url).startsWith('https://api.open-meteo.com/') &&
            Number(new URL(url).searchParams.get('latitude')) > 39) await gate;
        return response;
      };
    }""")
    beijing = page.locator('#chinaMapWrap .ch-city[data-city="110100"]')
    with page.expect_response(re.compile(r"open-meteo.*latitude=39")):
        beijing.press("Enter")
    expect(page.locator(".hero-city")).to_contain_text("北京市")
    expect(beijing).to_be_focused()
    expect(card).to_have_count(0)
    shanghai = page.locator('#chinaMapWrap .ch-city[data-city="310100"]')
    shanghai.locator(".ch-dot").click()
    expect(page.locator(".hero-city")).to_contain_text("上海市")
    expect(page.locator("#cityInspection")).to_contain_text("上海市")
    expect(card.locator(".weather-temp")).to_contain_text("17")
    expect(card.locator(".weather-art")).to_have_attribute("data-weather-scene", "rain")
    page.evaluate("window.releaseBeijingWeather()")
    expect(card.locator(".weather-temp")).to_contain_text("17")

    page.goto(BASE + "/#/map")
    page.locator('#expandedMap .ch-city[data-city="110100"]').press("Enter")
    box = page.locator("#cityInspection")
    expect(box).to_contain_text("北京市")
    assert box.evaluate("(el) => el.getBoundingClientRect().bottom <= document.getElementById('expandedMapViewport').getBoundingClientRect().top")
    page.locator('.expanded-map-page a.back-link').click()
    expect(page.locator(".hero-city")).to_contain_text("北京市")
    expect(card.locator(".weather-temp")).to_contain_text("6")
    expect(card.locator(".weather-art")).to_have_attribute("data-weather-scene", "snow")
    assert not errors, errors
    context.close()
    print("PASS map city changes update the weather, handle late results, and carry back from the expanded map")


def verify_weather_illustrations(browser):
    scenarios = [
        (0, "clear"), (2, "partly-cloudy"), (3, "cloudy"), (45, "mist"),
        (63, "rain"), (73, "snow"), (95, "storm"), (999, None),
    ]
    for code, scene in scenarios:
        desktop = code == 2
        context, page, _, errors = open_home(
            browser, lambda route: route.fulfill(json=snapshot(NOW_MS - 60000, [])),
            desktop=desktop,
        )
        weather = {"time": "2026-07-10T11:45:00+08:00", "temperature_2m": 27,
                   "wind_speed_10m": 9, "weather_code": code, "is_day": 0 if code == 0 else 1}
        page.route("https://api.open-meteo.com/v1/forecast?*", lambda route: route.fulfill(json={"current": weather}))
        page.goto(BASE + "/#/china")
        card = page.locator(".weather-card")
        expect(card).to_contain_text("27")
        art = card.locator(".weather-art")
        if scene:
            expect(art).to_have_attribute("data-weather-scene", scene)
            expect(art).to_have_attribute("aria-hidden", "true")
            assert art.bounding_box()["x"] > card.locator(".weather-card-reading").bounding_box()["x"]
        else:
            expect(art).to_have_count(0)
        if code == 0:
            expect(card.locator(".weather-art-night")).to_be_visible()
        if code == 2:
            cloud = art.locator(".weather-art-cloud")
            expect(cloud).to_have_css("animation-name", "weather-drift")
            page.emulate_media(reduced_motion="reduce")
            expect(cloud).to_have_css("animation-name", "none")
            expect(card.locator(".weather-text")).to_have_text("晴间多云")
            # Keep the illustration tied to the raw condition after translation.
            page.goto(BASE + "/#/home")
            select_language(page, "en")
            page.goto(BASE + "/#/china")
            expect(card.locator(".weather-text")).to_have_text("Partly Cloudy")
            expect(art).to_have_attribute("data-weather-scene", "partly-cloudy")
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        assert not errors, errors
        context.close()
    print("PASS weather scenes match modelled conditions, fit mobile, and honor reduced motion")

if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROME_BIN", "/usr/bin/chromium"))
        try:
            verify_worldwide_places(browser)
            verify_worldwide_places(browser, desktop=True)
            main(browser)
            verify_real_time_data(browser)
            verify_china_coverage(browser)
            verify_selected_city_card(browser)
            verify_map_weather_selection(browser)
            verify_weather_illustrations(browser)
        finally:
            browser.close()
