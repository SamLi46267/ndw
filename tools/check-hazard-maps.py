"""Offline Playwright checks against the staged site or a local checkout.

Uses the repository's own publications at the later of the China and quake snapshots,
not a hardcoded count. The optional second server is a clean pre-redesign copy
of the same data. Run with Python, Chromium and Playwright. Set NDW_WEBKIT=1
for touch and tablet checks with Playwright WebKit.
"""
from datetime import datetime, timezone
import re
import time
import os
import sys
from urllib.request import urlopen
import json
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4418").rstrip("/")
REFERENCE = sys.argv[2].rstrip("/") if len(sys.argv) > 2 else None
with urlopen(BASE + "/public-data/global-earthquakes.json") as response:
    published = json.load(response)
QUAKE_FETCH = datetime.fromisoformat(published["fetchedAt"].replace('Z', '+00:00')).astimezone(timezone.utc)
# The two collectors publish independently. Never date a China observation
# in the future relative to the browser. Stale quake counts retain their
# original 24-hour window, while fresh ones roll forward with the clock.
with urlopen(BASE + "/public-data/warnings.json") as response:
    AS_OF = max(QUAKE_FETCH, datetime.fromtimestamp(json.load(response)['generatedAt'] / 1000, timezone.utc))
QUAKE_END = AS_OF if (AS_OF - QUAKE_FETCH).total_seconds() < 3600 else QUAKE_FETCH
VALID = {str(q['id']) for q in published['earthquakes']
         if q.get('event_type') in (None, 'earthquake', '地震', '')
         and 0 <= QUAKE_END.timestamp() * 1000 - q['timestamp'] <= 86400000}

# Observe the real drawing calls. No test hooks are included in the product.
TRACE = """() => {
    const observe = (name, decorate) => {
        let api;
        Object.defineProperty(window, name, { configurable: true, get() {return api;},
            set(value) { api = decorate(value); } });
    };
    window.maps = {};
    observe('NDHazardMarkers', api => ({
        ...api,
        draw(ctx, groups, compact) {
            const surface = ctx.canvas.className;
            maps[surface] = { groups, canvas:ctx.canvas, trace:(maps[surface]?.trace || 0)+1 };
            return api.draw(ctx, groups, compact);
        }
    }));
    observe('NDHazardGlobe', api => ({
        ...api,
        mount(host, options) {
            const result = api.mount(host, {...options, onView(view, spin) {
                window.mapView = view;
                options.onView(view, spin);
            }});
            return result;
        }
    }));
    localStorage.setItem('app_lang','"en"');
    localStorage.setItem('ndw-theme', matchMedia('(pointer:coarse)').matches ? 'light' : 'dark');
}"""


def open_page(browser, width, height, url, script=TRACE, fallback=False):
    mobile = width < 600 or browser.browser_type.name == 'webkit'
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=mobile, is_mobile=mobile,
                            reduced_motion='reduce', service_workers='block', timezone_id="UTC")
    page.set_default_timeout(30000)
    page.clock.set_fixed_time(AS_OF)
    expect.set_options(timeout=15000)
    page.add_init_script('(' + script + ')()')
    if fallback:
        page.add_init_script("""{
          const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(type, ...args) {
              return type.includes('webgl') ? null : get.call(this, type, ...args);
          };
        }""")
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url + '/', 'blob:', 'data:')) else r.abort())
    page.goto(url + '/#/home', wait_until='domcontentloaded')
    consent = page.locator('#analyticsPrompt[open] [data-value=decline]')
    if consent.count():
        consent.click()
    return page, errors


def until(page, expression, arg=None):
    # Playwright's browser-side wait_for_function uses eval, blocked by the
    # production CSP. Poll in the test runner rather than relaxing that policy.
    deadline = time.monotonic() + 22
    while not page.evaluate(expression, arg):
        if time.monotonic() > deadline:
            raise AssertionError('Timed out waiting for ' + expression)
        page.wait_for_timeout(66)


def prior(browser):
    # Capture exactly what the old homepage forwarded to its point renderer.
    page, errors = open_page(browser, 1280, 820, REFERENCE, """() => {
        localStorage.setItem('app_lang','"en"');
        let modules;
        Object.defineProperty(window, '__modules', { configurable:true, get:() => modules, set(value) {
            modules = value;
            let api;
            Object.defineProperty(value, 'holo-globe', { configurable:true, get:() => api, set(next) {
                api = next;
                const create = api.create;
                api.create = (...args) => {
                    const old = create(...args);
                    const set = old.setDisasters;
                    old.setDisasters = rows => { window.oldRows = rows; return set(rows); };
                    return old;
                };
            }});
        }});
    }""")
    until(page, 'window.oldRows?.length > 0')
    rows = page.evaluate("""() => oldRows.map(item => [item.lat,item.lng]).sort()""")
    print('BASELINE published earthquake and GDACS points', len(rows))
    assert not errors, errors
    page.close()
    return rows


def wait_map(page, surface):
    until(page, """name => {
        const m = maps[name]; return m?.canvas.isConnected && m.groups.length;
    }""", arg=surface)


def keys(page, surface):
    wait_map(page, surface)
    result = page.evaluate('n => maps[n].groups.flatMap(g => g.rows.map(row => row.key))', surface)
    assert len(set(result)) == len(result)
    return set(result)


def group_target(page, surface):
    wait_map(page, surface)
    page.locator('.' + surface).evaluate("e => e.scrollIntoView({block:'center',behavior:'instant'})")
    point = page.evaluate("""surface => {
        const {canvas,groups} = maps[surface];
        const box = canvas.getBoundingClientRect();
        for (const group of groups) {
            const X=group.x+box.left, Y=group.y+box.top;
            if (X < 24 || X > innerWidth - 28 || Y < 86 || Y > innerHeight - 84 || group.rows.length < 2) continue;
            const target = document.elementFromPoint(X,Y);
            if (!target?.closest('.hazard-points,.gmap,.orbit-scene') || target.closest('button')) continue;
            return [X,Y,group.rows.map(row=>row.key)];
        }
    }""", surface)
    assert point, ('no grouped target', surface)
    return point


def hit_group(page, surface, mobile):
    x, y, group = group_target(page, surface)
    if mobile:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(x, y)
        expect(page.locator('.hazard-globe-label:visible')).to_contain_text('UTC')
        page.mouse.click(x, y)
    choices = page.locator('.hazard-choices[open] [data-event-key]')
    expect(choices).to_have_count(len(group))
    assert set(choices.evaluate_all('buttons=>buttons.map(node=>node.dataset.eventKey)')) == set(group)
    if surface == 'orbit-points':
        page.keyboard.press("Escape")
    else:
        chosen = group[1]
        choices.nth(1).tap() if mobile else choices.nth(1).click()
        expect(page.locator('.gmap-summary')).to_have_attribute('data-event', chosen)
        expect(page.locator('.gmap-summary')).to_be_visible()
        page.locator('[data-g=close-summary]').click()
    expect(page.locator('.hazard-choices')).to_have_count(0)


def check_hover_motion(browser):
    page, errors = open_page(browser, 1280, 820, BASE)
    expect(page.locator('.orbit-scene')).to_have_class(re.compile('earth-ready'))
    page.emulate_media(reduced_motion='no-preference')
    expect(page.locator('.main-hero')).not_to_have_class(re.compile('orbit-still'))
    for surface in ('orbit-points', 'hazard-points'):
        if surface == 'hazard-points':
            page.goto(BASE + '/#/global', wait_until='domcontentloaded')
            expect(page.locator('[data-rotating="true"]')).to_be_visible()
        # Sample after rotation starts, since enabling motion changes longitude.
        until(page, 's=>maps[s]?.trace > 4', surface)
        x, y, _ = group_target(page, surface)
        page.mouse.move(x, y)
        card = page.locator('.hazard-globe-label:visible')
        expect(card).to_contain_text('UTC')
        # Check the projected longitude of a real point, not only the toggle.
        sample = page.evaluate("""s => {
            const {groups,trace} = maps[s];
            const center = maps[s].canvas.clientWidth / 2;
            const {key,x} = groups.flatMap(g=>g.rows).filter(r=>Math.abs(r.lat)<70)
                .sort((a,b)=>Math.abs(a.x-center)-Math.abs(b.x-center))[0];
            return {s,key,x,trace};
        }""", surface)
        until(page, """({s,key,x,trace}) => maps[s].trace > trace+2 &&
            maps[s].groups.some(g=>g.rows.some(r=>r.key===key && Math.abs(r.x-x)>.05))""", sample)
        expect(card).to_be_visible()
        page.mouse.move(1, 1)
    assert not errors, errors
    page.close()
    print('PASS hover keeps both globes turning')


def check_home(page, mobile, reference, fallback):
    if not fallback:
        expect(page.locator('.orbit-scene')).to_have_class(re.compile('earth-ready'))
    wait_map(page, 'orbit-points')
    # Reduced motion keeps the reporting surface and controls, with no sky animation.
    expect(page.locator('.main-hero')).to_have_class(re.compile('orbit-still'))
    field = page.locator('.orbit-field')
    expect(field).to_have_attribute('aria-hidden', 'true')
    assert field.evaluate('el=>el.getAnimations().length') == 0
    cue = page.locator('.hero-scroll')
    expect(cue).to_be_in_viewport(ratio=1)
    cue.tap() if mobile else cue.click()
    expect(page.locator('#homeOverview')).to_be_focused()
    expect(page.locator('.home-intro')).to_be_in_viewport(ratio=1)
    page.evaluate('scrollTo({top:0,behavior:"instant"})')
    expect(cue).to_be_in_viewport(ratio=1)
    expect(page.locator('[data-monitor=global] time')).to_have_count(2)
    expect(page.locator('[data-monitor=china] time')).to_have_count(1)
    page.locator('.orbit-reports').click()
    dialog = page.locator('.hazard-choices[open]')
    all_keys = dialog.locator('[data-event-key]').evaluate_all('els=>els.map(e=>e.dataset.eventKey)')
    assert len(all_keys) == len(set(all_keys))
    assert {key[6:] for key in all_keys if key.startswith('quake:')} == VALID
    assert int(page.locator('[data-monitor=global] strong.hm-value').first.inner_text()) == len(VALID)
    for key, source in [('city:', 'china'), ('gdacs:', 'global')]:
        kpi = page.locator(f'[data-monitor={source}] strong.hm-value').nth(int(source == 'global'))
        assert sum(k.startswith(key) for k in all_keys) == int(kpi.inner_text())
    if reference is not None:
        actual = page.evaluate("""() => {
            const now=Date.now(), q=NDGlobalFeeds.quakes.latest();
            return NDGlobal.liveMarkers(q,GdacsStatus.quakeWindow(q,now),
                NDGlobalFeeds.gdacsWindow(NDGlobalFeeds.gdacs.latest(),now),now).map(r=>[r.lat,r.lon]).sort();
        }""")
        assert actual == reference, (len(actual),len(reference))
    selector = dialog.locator('select')
    selector.select_option('EQ')
    expect(dialog.locator('button[data-event-key]:visible')).to_have_count(len(VALID))
    selector.select_option('')
    page.keyboard.press('Escape')
    expect(page.locator('.hazard-choices')).to_have_count(0)
    # Floating labels are optional when no unobstructed slot is available.
    # Every one must refer to an actual report in the same snapshot.
    tags = page.locator('.orbit-tag:visible')
    assert set(tags.evaluate_all('tags=>tags.map(tag=>tag.group.rows[0].key)')) <= set(all_keys)
    if tags.count():
        tag = tags.first
        detail = page.locator('.orbit-detail')
        tag.tap() if mobile else tag.hover()
        expect(detail).to_contain_text(tag.evaluate('el=>el.group.rows[0].source'))
        expect(detail).to_contain_text(tag.evaluate('el=>el.group.rows[0].label'))
        lat, lon = tag.evaluate('el=>[el.group.rows[0].lat,el.group.rows[0].lon]')
        coords = detail.locator('.orbit-coords').inner_text()
        matches = re.fullmatch(r'([0-9.]+)° ([NS]) / ([0-9.]+)° ([WE])', ' '.join(coords.split()))
        assert matches, coords
        assert abs(float(matches[1]) * (-1 if matches[2] == 'S' else 1) - lat) <= .00501
        assert abs(float(matches[3]) * (-1 if matches[4] == 'W' else 1) - lon) <= .00501
        expect(detail).to_contain_text('UTC')
        page.keyboard.press('Escape')
        expect(detail).to_be_hidden()
        tag.focus()
        page.keyboard.press('Enter')
        expect(detail.locator('.orbit-open')).to_be_focused()
        page.keyboard.press('Escape')
        expect(tag).to_be_focused()
    before = page.locator('.orbit-earth').bounding_box()['width']
    zoom = page.locator('.orbit-zoom button')
    zoom.last.click()
    until(page, 'w=>document.querySelector(".orbit-earth").getBoundingClientRect().width>w+6', arg=before)
    zoom.first.click()
    until(page, 'w=>Math.abs(document.querySelector(".orbit-earth").getBoundingClientRect().width-w)<1', arg=before)
    hit_group(page, 'orbit-points', mobile)
    y = page.locator('.home-monitors').bounding_box()['y']
    scene = page.locator('.orbit-scene')
    distance = round(scene.bounding_box()['height'] * .37)
    page.evaluate('top=>window.scrollTo({top,behavior:"instant"})', distance)
    page.wait_for_timeout(170)
    assert abs(before - page.locator('.orbit-earth').bounding_box()['width']) < 1
    page.emulate_media(reduced_motion='no-preference')
    until(page, 'w=>document.querySelector(".orbit-earth").getBoundingClientRect().width<w-6', arg=before)
    if not fallback:
        expect(page.locator('.main-hero')).not_to_have_class(re.compile('orbit-still'))
        page.locator('.orbit-toggle').evaluate('button => button.click()')
    expect(page.locator('.main-hero')).to_have_class(re.compile('orbit-still'))
    # Verify the shrinking globe stays clipped inside the hero scene with no
    # horizontal overflow or layout shift on the dashboard cards below.
    earth = page.locator('.orbit-earth').bounding_box()
    assert earth['width'] < before - 6, (before, earth)
    assert page.evaluate("getComputedStyle(document.querySelector('.orbit-scene')).overflow === 'hidden'")
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert abs(page.locator('.home-monitors').bounding_box()['y'] + distance - y) < 1
    page.evaluate('window.scrollTo({top:200,behavior:"instant"})')
    page.wait_for_timeout(300)
    width = page.locator('.orbit-earth').bounding_box()['width']
    assert width < before - 18, (before, width)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert abs(page.locator('.home-monitors').bounding_box()['y'] + 200 - y) < 1
    # Independently project the exact coordinates through the rendered
    # sphere transform. The distance to its center cannot exceed the radius.
    error = page.evaluate("""() => {
        const box=document.querySelector('.orbit-earth').getBoundingClientRect(),
              {canvas,groups}=maps['orbit-points'], b=canvas.getBoundingClientRect();
        const r=box.width/2, cx=box.left-b.left+r, cy=box.top-b.top+r;
        const tilt=23*Math.PI/180;
        const rows=groups.flatMap(g=>g.rows);
        const delta = row => Math.atan2((row.x-cx)/r,
            ((row.y-cy)/r+Math.sin(row.lat*Math.PI/180)*Math.cos(tilt))/Math.sin(tilt));
        const centered=rows.find(row=>Math.abs(row.lat)<65);
        const meridian = centered.lon*Math.PI/180-delta(centered);
        return Math.max(...rows.map(row=>{
            const phi=row.lat*Math.PI/180, d=row.lon*Math.PI/180-meridian;
            const X=cx+r*Math.cos(phi)*Math.sin(d);
            const Y=cy-r*(Math.sin(phi)*Math.cos(tilt)-Math.cos(phi)*Math.cos(d)*Math.sin(tilt));
            return Math.hypot(row.x-X,row.y-Y);
        }));
    }""")
    assert error < 1, error
    page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
    until(page, 'w=>Math.abs(document.querySelector(".orbit-earth").getBoundingClientRect().width-w)<1', arg=before)
    page.emulate_media(reduced_motion='reduce')
    print('PASS homepage', 'mobile' if mobile else 'desktop', 'fallback' if fallback else 'WebGL',
          len(all_keys), 'positions, shrink/reverse, reduced motion, layout and registration', round(error, 3))
    return {k for k in all_keys if not k.startswith('city:')}


def select_on_globe(page, mobile):
    # Project known inland points independently of the map's country picker.
    # Avoid actual report targets, including invisible parts of touch targets.
    page.locator('.hazard-points').evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
    point = page.evaluate("""() => {
        const {canvas, groups} = maps['hazard-points'];
        const b = canvas.getBoundingClientRect(), d = Math.PI / 180;
        const r = Math.min(b.width,b.height) * .455, a = mapView.lat * d;
        for (const [country, lat, lon] of [
            ['Australia',-25,134],['Australia',-29,121],['Australia',-32,141],
            ['Australia',-20,132],['Mongolia',47,105],['China',34,105],['China',38,90],
            ['Russia',61,101],['Russia',59,123],['Russia',63,87],['Russia',65,136]
        ]) {
            const p = lat*d, diff = (lon-mapView.lon)*d;
            const x = b.width/2 + r*Math.cos(p)*Math.sin(diff);
            const y = b.height/2 - r*(Math.sin(p)*Math.cos(a)-Math.cos(p)*Math.cos(diff)*Math.sin(a));
            if (document.elementFromPoint(b.left+x, b.top+y) !== canvas) continue;
            if (groups.some(g=>Math.hypot(x-g.x,y-g.y)<27 ||
                g.rows.some(t=>Math.hypot(x-t.x,y-t.y)<10))) continue;
            return [country,b.left+x,b.top+y];
        }
    }""")
    assert point, "No uncovered inland point"
    country,x,y = point
    if mobile:
        page.touchscreen.tap(x,y)
    else:
        page.mouse.click(x,y)
    expect(page.locator('[data-g=clear-country]')).to_contain_text(country)


def check_maps(page, mobile, expect_keys, fallback):
    page.goto(BASE + '/#/global', wait_until='domcontentloaded')
    if not fallback:
        surface = 'hazard-points'
        initial = keys(page, surface)
        assert initial.issubset(expect_keys)
        hit_group(page, surface, mobile)
        assert keys(page, surface) == initial
        select_on_globe(page, mobile)
        assert keys(page, surface) == initial
        page.locator('[data-g=clear-country]').click()
        assert keys(page, surface) == initial
        page.locator('.hazard-points').focus()
        page.keyboard.press('ArrowLeft')
        until(page, 'window.mapView.lon!==115')
        page.locator('[data-g=zoom][data-v=in]').click()
        until(page, 'mapView.zoom>1')
        page.locator('[data-g=zoom][data-v=reset]').click()
        until(page, 'mapView.zoom===1')
        page.locator('[data-g=projection][data-v="2d"]').click()
    surface = 'flat-points'
    all_keys = keys(page, surface)
    assert all_keys == expect_keys, (len(all_keys), len(expect_keys), list(all_keys ^ expect_keys)[:3])
    expect(page.locator('[data-map-count]')).to_have_text(str(len(all_keys)))
    hit_group(page, surface, mobile)
    assert keys(page, surface) == all_keys
    if page.locator('.global-map-options:not([open])').count():
        page.locator('.global-map-options summary').click()
    select = page.locator('[data-g=country-select]')
    select.select_option(index=2)
    expect(page.locator('[data-g=clear-country]')).to_be_visible()
    assert keys(page, surface) == all_keys
    page.locator('[data-g=clear-country]').click()
    expect(select).to_have_value('')
    toggle = page.locator('.gside-mobile-toggle[aria-expanded=false]')
    if toggle.is_visible():
        toggle.click()
    page.locator('[data-g=list-source][data-v=quake]').click()
    expect(page.locator('[data-list-source=quake]')).to_be_visible()
    assert keys(page, surface) == all_keys
    page.locator('[data-g=gdacstype]').select_option('EQ')
    assert keys(page, surface) == {k for k in all_keys if k.startswith('quake:')}
    page.locator('[data-g=gdacstype]').select_option('all')
    assert keys(page, surface) == all_keys
    page.locator('[data-g=mode][data-v=history]').click()
    page.locator('.playback-bars button').last.click(timeout=45000)
    until(page, 'document.querySelector(".playback-bars button[aria-pressed=true]")')
    assert len(keys(page, surface)) < len(all_keys)
    page.goto(BASE + '/#/home', wait_until='domcontentloaded')
    wait_map(page, 'orbit-points')
    page.locator('.orbit-reports').click()
    after = page.locator('.hazard-choices [data-event-key]').evaluate_all('els=>els.map(e=>e.dataset.eventKey)')
    assert {k for k in after if not k.startswith('city:')} == all_keys
    print('PASS maps', 'mobile' if mobile else 'desktop', len(all_keys),
          'consistent groups, selection, source & type filters, playback isolation' if not fallback else 'without WebGL')


if __name__ == '__main__':
    with sync_playwright() as pw:
        webkit = os.getenv('NDW_WEBKIT') == '1'
        if webkit:
            browser = pw.webkit.launch()
            devices = [(1024, 768, False), (390, 844, False), (390, 844, True)]
        else:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'),
                                         args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
            devices = [(1280, 820, False), (390, 844, False), (390, 844, True)]
        reference = prior(browser) if REFERENCE else None
        for width, height, fallback in devices:
            print(browser.browser_type.name, width, height)
            page, errors = open_page(browser, width, height, BASE, fallback=fallback)
            current = check_home(page, webkit or width < 600, reference, fallback)
            check_maps(page, webkit or width < 600, current, fallback)
            assert not errors, errors
            page.close()
        if not webkit:
            check_hover_motion(browser)
        browser.close()
