"""Check the Real-time Data route with same-origin fixtures and all external traffic denied.

Run against a local static server with Chromium or set NDW_WEBKIT=1 for iPad WebKit.
"""
import os
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3058").rstrip("/")
NOW = datetime(2026, 7, 10, 4, tzinfo=timezone.utc)


def stamp(hours_ago):
    return (NOW - timedelta(hours=hours_ago)).isoformat()


def timestamp(hours_ago):
    return int((NOW - timedelta(hours=hours_ago)).timestamp() * 1000)


def observations(*entries):
    return [{"at": timestamp(hours_ago), "count": count} for hours_ago, count in entries]


def gdacs_event(event_id, event_type, episode, hours_ago):
    return {"type": "Feature", "geometry": {"type": "Point", "coordinates": [10, 10]},
            "properties": {"eventid": event_id, "eventtype": event_type, "episodeid": episode,
                           "_active": True, "iscurrent": True, "_currentFeed": True,
                           "_verifiedAt": stamp(hours_ago), "datemodified": stamp(hours_ago)}}


def nws_alert(alert_id, event, hours_ago, message_type="Alert", replaces=None):
    return {"properties": {"id": alert_id, "status": "Actual", "messageType": message_type,
                           "event": event, "severity": "Severe", "areaDesc": "Synthetic test area",
                           "sent": stamp(hours_ago), "effective": stamp(hours_ago), "expires": stamp(-2),
                           "geocode": {"UGC": ["CAZ001"]},
                           "references": [{"identifier": replaces}] if replaces else []}}


def fixture_data(scenario):
    gdacs = [gdacs_event("one", "WF", 2, 0.1), gdacs_event("one", "WF", 1, 0.2),
             gdacs_event("two", "FL", 1, 0.1)]
    nws = [nws_alert("one", "Flood Watch", 1),
           nws_alert("one-update", "Flood Warning", 0.2, "Update", "one"),
           nws_alert("two", "Winter Storm Watch", 1),
           nws_alert("two-cancel", "Winter Storm Watch", 0.1, "Cancel", "two")]
    china_notice = {"AlertID": "synthetic-guangzhou-rain", "Type": "暴雨", "Level": "橙色",
                    "HeadlineText": "Synthetic rain warning", "SenderName": "Synthetic meteorological agency",
                    "Area": [{"Name": "广州市天河区", "StartTime": stamp(1), "EndTime": stamp(-2)}]}
    now_observations = {
        "global": ("GDACS", observations((240, 9), (96, 3), (72, 4), (25, 7), (2.25, 0), (1.9, 4), (1.75, 5), (0.1, 2), (0.05, -1), (-1, 99))),
        "us": ("NWS", observations((72, 1), (5, 3), (0.1, 1))),
    }
    result = {
        "/public-data/gdacs-events.json": {"source": "GDACS", "currentFeed": "https://www.gdacs.org/xml/rss.xml",
                                           "checkedAt": stamp(0.1), "features": gdacs},
        "/public-data/global-earthquakes.json": {"source": "USGS", "fetchedAt": stamp(0.1), "earthquakes": [
            {"id": "synthetic-quake", "magnitude": 5.1, "timestamp": timestamp(1), "latitude": 1, "longitude": 1}
        ]},
        "/public-data/nws-active-alerts.json": {"type": "FeatureCollection", "checkedAt": stamp(0.1), "features": nws},
        "/public-data/warnings.json": {"version": 1, "entries": {
            "/alerts/v1/102255.json": {"checkedAt": timestamp(0.1), "data": [china_notice]},
            "/alerts/v1/101924.json": {"checkedAt": timestamp(0.1), "data": []},
        }},
        "/public-data/alert-observations/china.json": {"version": 1, "source": "WeatherCN", "cities": {
            "440100": observations((72, 7), (5, 2), (0.1, 1)),
            "110100": observations((72, 8), (0.1, 0)),
        }},
    }
    for region, (source, rows) in now_observations.items():
        result[f"/public-data/alert-observations/{region}.json"] = {"version": 1, "source": source, "observations": rows}

    if scenario == "degraded":
        result["/public-data/gdacs-events.json"]["checkedAt"] = stamp(7)
        for event in gdacs:
            event["properties"]["_verifiedAt"] = stamp(7)
        result["/public-data/nws-active-alerts.json"]["checkedAt"] = stamp(7)
        result["/public-data/warnings.json"] = None
        result["/public-data/alert-observations/us.json"] = None
        result["/public-data/alert-observations/china.json"]["cities"] = {"110100": observations((2, 8))}
    elif scenario == "empty":
        for key in ("gdacs-events", "nws-active-alerts"):
            result[f"/public-data/{key}.json"]["features"] = []
        for region in ("global", "us"):
            result[f"/public-data/alert-observations/{region}.json"]["observations"] = observations((72, 0), (0.1, 0))
        result["/public-data/warnings.json"]["entries"]["/alerts/v1/102255.json"]["data"] = []
        result["/public-data/alert-observations/china.json"]["cities"]["440100"] = observations((0.1, 0))
    return result


def visit(browser, device, scenario):
    context = browser.new_context(**device, service_workers="block")
    context.set_default_timeout(12000)
    external = []
    errors = []
    fixtures = fixture_data(scenario)

    def intercept(route):
        url = urlsplit(route.request.url)
        if url.netloc != urlsplit(BASE).netloc:
            external.append(url.hostname)
            return route.abort()
        if url.path in fixtures:
            payload = fixtures[url.path]
            return route.fulfill(status=503) if payload is None else route.fulfill(json=payload)
        return route.continue_()

    context.route("**/*", intercept)
    page = context.new_page()
    page.clock.set_fixed_time(NOW)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
      localStorage.setItem('app_lang', JSON.stringify('en'));
      localStorage.setItem('selected_region', JSON.stringify({
        city: '广州市', province: '广东省', adcode: '440100', district: ''
      }));
    """)
    page.goto(BASE + "/#/real-time-data")
    page.locator('#analyticsPrompt [data-value="decline"]').click()
    expect(page.get_by_role("heading", name="Real-time Data", exact=True)).to_be_visible()
    regions = {key: page.locator(f'.real-time-region[data-region="{key}"]') for key in ("global", "us")}
    expect(page.locator(".real-time-china, [data-monitor-jump=china]")).to_have_count(0)
    return context, page, regions, external, errors


def visit_china(page):
    page.goto(BASE + "/#/china")
    china = page.locator(".china-map-panel .real-time-china")
    expect(china).to_be_visible()
    return china


def count_summary(region, state, count=None):
    summary = region.locator(f'[data-monitor-status="{state}"]')
    expect(summary).to_be_visible()
    if count is not None:
        expect(region.locator('[data-monitor-count]')).to_have_attribute('data-monitor-count', str(count))
    elif state == "unavailable":
        expect(region.locator('[data-monitor-count]')).to_have_count(0)


def chart(region):
    return region.locator(".real-time-trend")


def set_range(region, hours):
    region.locator('select[id^="monitor-range-"]').select_option(str(hours))


def rows(region, entries):
    trend = chart(region)
    expect(trend.locator('[data-observation-state="ready"]')).to_be_visible()
    chart_rows = trend.locator('tr[data-observation-count][data-observation-at]')
    expect(chart_rows).to_have_count(len(entries))
    expected = {str(timestamp(hours_ago)): str(count) for hours_ago, count in entries}
    actual = chart_rows.evaluate_all("els => Object.fromEntries(els.map(el => [el.dataset.observationAt, el.dataset.observationCount]))")
    assert actual == expected, (actual, expected)


def check_current(browser, device):
    context, page, regions, external, errors = visit(browser, device, "current")
    global_region, us = regions["global"], regions["us"]
    global_card = global_region.locator('[data-category-group="gdacs"]')
    count_summary(global_card, "current", 2)
    expect(global_card.locator("time")).to_have_attribute("datetime", "2026-07-10T03:54:00.000Z")
    count_summary(global_region.locator('[data-category-group="earthquakes"]'), "current", 1)
    count_summary(us, "current", 1)
    expect(global_card.locator('[data-chart-format="ring"] .real-time-ring-key strong')).to_have_text(["1", "1", "0", "0", "0", "0"])
    expect(us.locator('[data-category-group="us-types"]')).to_contain_text('Flood Warning')
    expect(us.locator('[data-category-group="us-types"]')).not_to_contain_text('Winter Storm Watch')
    expect(us.locator('[data-category-group="us-types"]')).not_to_contain_text('Flood Watch')

    tooltip = page.locator(".hist-chart-tooltip")
    for mode in ("ring", "pie"):
        global_card.locator("[data-chart-view]").select_option(mode)
        graphic = global_card.locator(f'[data-chart-format="{mode}"] .real-time-ring')
        graphic.scroll_into_view_if_needed()
        sector = graphic.locator("[data-chart-value]").first
        expect(sector).to_be_visible()
        bounds = graphic.bounding_box()
        x = bounds["x"] + .93 * bounds["width"]
        y = bounds["y"] + .5 * bounds["height"]
        if device.get("has_touch"):
            page.touchscreen.tap(x, y)
        else:
            page.mouse.move(x, y)
        expect(tooltip).to_have_text(sector.get_attribute("data-chart-value"))
        expect(tooltip).to_contain_text("Count: 1 (50%)")
        page.keyboard.press("Escape")
        expect(tooltip).to_be_hidden()
    global_card.locator("[data-chart-view]").select_option("bar")
    bar = global_card.locator(".real-time-bars li").first
    bar.focus()
    expect(tooltip).to_have_text(bar.get_attribute("data-chart-value"))
    page.keyboard.press("ArrowRight")
    next_bar = global_card.locator(".real-time-bars li").nth(1)
    expect(next_bar).to_be_focused()
    expect(tooltip).to_have_text(next_bar.get_attribute("data-chart-value"))
    page.keyboard.press("Escape")
    expect(tooltip).to_be_hidden()

    set_range(global_region, 168)
    rows(global_region, [(96, 3), (72, 4), (25, 7), (0.1, 2)])
    expect(chart(global_region).locator('.monitor-trend-line')).to_have_count(2)
    set_range(global_region, 720)
    rows(global_region, [(240, 9), (96, 3), (72, 4), (25, 7), (0.1, 2)])
    set_range(global_region, 24)
    rows(global_region, [(2.25, 0), (1.75, 5), (0.1, 2)])
    dot = chart(global_region).locator('circle[data-observation-at="' + str(timestamp(2.25)) + '"]')
    dot.scroll_into_view_if_needed()
    if device.get("has_touch"):
        dot.tap()
    else:
        dot.hover()
    expect(tooltip).to_have_text("2026-07-10 01:45 UTC · Count: 0")
    page.keyboard.press("Escape")
    expect(tooltip).to_be_hidden()
    set_range(us, 168)
    rows(us, [(72, 1), (5, 3), (0.1, 1)])
    page.locator('[data-monitor-jump="us"]').click()
    expect(us.get_by_role("heading", name="United States", exact=True)).to_be_focused()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    china = visit_china(page)
    set_range(china, 168)
    rows(china, [(72, 7), (5, 2), (0.1, 1)])
    china.locator('[data-action="open-picker"]').click()
    page.locator('[data-action="select-province"][data-name="北京市"]').click()
    page.locator('[data-action="select-city"][data-name="北京市"]').click()
    page.locator('[data-action="select-district"][data-name="__ALL__"]').click()
    rows(china, [(72, 8), (0.1, 0)])
    expect(china.locator('.real-time-china-location strong')).to_contain_text('Beijing')

    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    assert not any(host and 'weathercn' in host.lower() for host in external), external
    context.close()


def check_degraded(browser, device):
    context, page, regions, _, errors = visit(browser, device, "degraded")
    count_summary(regions["global"].locator('[data-category-group="gdacs"]'), "previous", 2)
    count_summary(regions["us"], "unavailable")
    set_range(regions["global"], 24)
    rows(regions["global"], [(2.25, 0), (1.75, 5), (0.1, 2)])
    expect(chart(regions["us"]).locator('[data-observation-state="unavailable"]')).to_be_visible()
    expect(chart(regions["us"]).locator('tr[data-observation-count]')).to_have_count(0)
    china = visit_china(page)
    expect(chart(china).locator('[data-observation-state="empty"]')).to_be_visible()
    expect(chart(china).locator('tr[data-observation-count]')).to_have_count(0)
    page.goto(BASE + '/#/guide')
    expect(page.locator('main h1').first).to_be_visible()
    assert not errors, errors
    context.close()


def check_revision_recovery(browser, device):
    # Exercise the browser XML parser. Both messages have the same event and
    # episode ID, with the newer correction arriving last.
    context, page, regions, _, errors = visit(browser, device, "current")
    count_summary(regions["us"], "current", 1)
    count_summary(regions["global"].locator('[data-category-group="gdacs"]'), "current", 2)
    items = ''.join(f"""
      <item><gdacs:eventtype>FL</gdacs:eventtype><gdacs:eventid>test</gdacs:eventid>
      <gdacs:episodeid>4</gdacs:episodeid><pubDate>{stamp(age)}</pubDate>
      <gdacs:alertlevel>{level}</gdacs:alertlevel><point>41 12</point></item>"""
        for age, level in [(2, 'Green'), (1, 'Orange')])
    rss = f'<rss xmlns:gdacs="urn:test"><channel><pubDate>{stamp(.01)}</pubDate>{items}</channel></rss>'
    responses = [rss, '<rss><channel/></rss>']
    page.route('https://www.gdacs.org/xml/rss.xml', lambda route: route.fulfill(
        body=responses.pop(0), content_type="application/xml", headers={'access-control-allow-origin': '*'}))
    page.route('**/public-data/nws-active-alerts.json', lambda route: route.fulfill(
        json={"type": "FeatureCollection", "features": [], "checkedAt": stamp(0), "count": 4}))
    observed = page.evaluate("""async () => {
        const feeds = window.NDGlobalFeeds;
        const updated = await feeds.gdacs();
        const retained = await feeds.gdacs();
        const nws = window.NDLiveBulletins;
        await nws.loadCurrentBulletins(new AbortController().signal, {publishedOnly: true});
        return [updated.live, updated.data.features.length, updated.data.features[0]?.properties.alertlevel,
            retained.fetched, retained.data === updated.data, nws.status().fresh, nws.status().count];
    }""")
    assert observed == [True, 1, 'Orange', False, True, False, 1], observed
    assert not responses and not errors, (responses, errors)
    context.close()


def check_confirmed_empty(browser, device):
    context, page, regions, _, errors = visit(browser, device, "empty")
    count_summary(regions["global"].locator('[data-category-group="gdacs"]'), "current", 0)
    count_summary(regions["us"], "current", 0)
    for region in regions.values():
        set_range(region, 24)
        rows(region, [(0.1, 0)])
    china = visit_china(page)
    set_range(china, 24)
    rows(china, [(0.1, 0)])
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        if os.getenv("NDW_WEBKIT") == "1":
            browser = playwright.webkit.launch()
            devices = [playwright.devices["iPad (gen 7) landscape"]]
        else:
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROME_BIN", "/usr/bin/chromium"))
            devices = [{"viewport": {"width": width, "height": 844}, "has_touch": width == 390} for width in (390, 1380)]
        for device in devices:
            check_current(browser, device)
            check_degraded(browser, device)
            check_confirmed_empty(browser, device)
            check_revision_recovery(browser, device)
            print(f"PASS {browser.browser_type.name} {device['viewport']}: scoped trends, counts, gaps, degraded feeds, and confirmed zeros")
