"""Exercise the main-page history section, legacy links and the Database route. Run with NDW_WEBKIT=1 for an iPad WebKit context."""
import os
import sys
from datetime import datetime, timezone
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3058'
water_cases = [
    ('Pacific Ocean', -150, 0),
    ('Atlantic Ocean', -40, 0),
    ('Indian Ocean', 85, -22),
    ('Gulf of Mexico', -90, 24),
    ('Pacific Ocean', 179, -25),
    ('Pacific Ocean', -179, -25),
]

def quake(day, lon, lat, ident):
    t = int(datetime(2024, 1, day, tzinfo=timezone.utc).timestamp()*1000)
    return [t, lon, lat, 0, 4, 'Synthetic quake '+ident, 'earthquake', ident]


def report(ident, code, severity, day, country, coords):
    return {'type':'Feature', 'geometry':{'type':'Point', 'coordinates':coords}, 'properties':{
        'eventid':ident,'episodeid':1,'eventtype':code,'name':'Synthetic '+code+' '+country,
        'alertlevel':severity,'country':country,'fromdate':f'2024-01-{day:02d}T12:00:00Z'}}


fire = report(140,'WF','Red',1,'Libya',[14,24])
flood = report(140,'FL','Orange',3,'Ukraine',[24,51])
russia_flood = report(141,'FL','Orange',3,'Russia',[38,56])
first = quake(1,38,56,'q1')
quakes = [first, first, quake(3,38,56,'q2'), quake(4,38,56,'q3')]
quakes += [quake(3,x,y,f'q-water-{i}') for i,(_,x,y) in enumerate(water_cases)]
quake_count = len(quakes)-1
total_count = quake_count+3
fixtures = {
    'gdacs-disaster-history': {'features':[fire,fire,flood,russia_flood]},
    # One earthquake exists only in the separate month, another overlaps the hot feed.
    'global-quakes-history': {'rows':[r for r in quakes if r[7] != 'q3']},
    'global-history/index': {'quake':['2024-01','2020-01'], 'gdacs':['2024-01']},
    'global-history/quake-2024-01': {'rows':[quakes[0],quakes[3]]},
    'global-history/gdacs-2024-01': {'features':[fire]},
    'global-history/quake-2020-01': {'rows':[]},
    'nws-history/index': {'months':{'2024-01':1}, 'windows':[]},
    'nws-history/2024-01': {'2024-01-01':[['n1','2024-01-01T03:00:00Z','Synthetic fog','Minor',['NY','PA'],'Alert']]},
    'nws-history/2024-01-01': [{'id':'n1','description':'Synthetic source text'}],
}

with sync_playwright() as pw:
    webkit = os.getenv('NDW_WEBKIT') == '1'
    browser = pw.webkit.launch() if webkit else pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'))
    sizes = [pw.devices['iPad (gen 7) landscape']] if webkit else [
        {'viewport':{'width':w,'height':844}} for w in (390,1380)
    ]
    for device in sizes:
        ctx = browser.new_context(**device,service_workers='block')
        failures = set()

        def intercept(route):
            url = urlsplit(route.request.url)
            if url.netloc != urlsplit(base).netloc:
                return route.abort()
            key = url.path.removeprefix('/public-data/').removesuffix('.json')
            if key.startswith(('analysis/', 'history-catalog/')):
                return route.fulfill(status=404,body='')
            if key in failures:
                return route.fulfill(status=503,body='')
            if key in fixtures:
                return route.fulfill(json=fixtures[key])
            return route.continue_()

        ctx.route('**/*',intercept)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.add_init_script("localStorage.setItem('app_lang',JSON.stringify('en'));")
        page.goto(base+'/#/database')
        page.locator('#analyticsPrompt [data-value=decline]').click()
        expect(page.locator('[data-action=db-cat][data-v=earthquake]')).to_have_attribute('aria-pressed','true')
        expect(page.locator('[data-action=db-cat][data-v=analytics], .hist-panel')).to_have_count(0)
        page.goto(base+'/#/home')
        page.locator('.main-actions [href="#/home?category=analytics"]').click()
        expect(page.locator('#mainHistory .hist-heading h2')).to_have_text('Analytics')
        total = page.locator('.hist-panel strong[aria-live]').first
        plot = page.locator('.hist-plot')
        records = page.locator('details[data-records]')

        def count(n):
            expect(total).to_have_text(f'Matching records · {n}')

        def select(key,val):
            page.locator(f'select[data-filter="{key}"]').select_option(val)

        def choose_place(column, place, query):
            trigger = page.locator(f'.hist-place-picker[data-filter="place-{column}"]')
            trigger.click()
            dialog = page.locator('dialog.hist-place-list')
            search = dialog.locator('input')
            expect(search).to_be_focused()
            search.fill('nonexistent place')
            expect(dialog.locator('[role="status"]')).to_be_visible()
            search.fill(query)
            expect(dialog.locator('.hist-place-options button:visible')).to_have_text([place])
            if column == 0:
                search.press('ArrowDown')
                dialog.locator('.hist-place-options button:visible').press('Enter')
            else:
                dialog.locator('.hist-place-options button:visible').click()
            expect(trigger).to_contain_text(place)
            expect(dialog).to_have_count(0)

        def radio(key,val):
            page.locator(f'input[data-filter="{key}"][value="{val}"]').locator('..').click()

        def action(name):
            page.locator(f'button[data-hist="{name}"]').click()

        count(total_count)
        expect(page.get_by_role('button',name='Generate plot',exact=True)).to_have_count(0)
        expect(page.get_by_role('navigation',name='Analytics navigation')).to_be_visible()
        expect(page.locator('.hist-monthly')).to_be_visible()
        page.locator('[data-hist=jump][value=records]').click()
        expect(records.locator(':scope > summary')).to_be_focused()
        page.locator('[data-hist=view][value=plot]').click()
        expect(page.get_by_text('X axis',exact=True)).to_be_visible()
        expect(page.get_by_text('Line',exact=True)).to_be_visible()
        expect(records).not_to_have_attribute('open','')
        expect(plot).to_have_attribute('aria-label','Count / Time · UTC')
        expect(plot.locator('polyline')).to_have_count(1)
        expect(plot.locator('text title').filter(has_text='2024-01-02')).to_have_count(0)
        assert plot.locator('line').count() > 3
        first_point = plot.locator('[data-chart-value]').first
        tooltip = page.locator('.hist-chart-tooltip')
        first_point.focus()
        expect(tooltip).to_contain_text('2024-01-01')
        first_point.press('ArrowRight')
        expect(tooltip).to_contain_text('2024-01-03')
        page.keyboard.press('Escape')
        expect(tooltip).to_be_hidden()
        if webkit:
            first_point.tap()
        else:
            first_point.hover()
        expect(tooltip).to_contain_text('2024-01-01')
        first_point.scroll_into_view_if_needed()
        before_scroll = page.evaluate('window.scrollY')
        if webkit:
            first_point.tap()
        else:
            first_point.click()
        expect(tooltip).to_contain_text('2024-01-01')
        count(total_count)
        assert page.evaluate('window.scrollY') == before_scroll

        radio('chart','area')
        expect(plot.locator('.hist-plot-marks polygon')).to_have_count(1)
        radio('y','severity')
        expect(plot).to_have_attribute('aria-label','Alert severity / Time · UTC')
        expect(plot.locator('.hist-plot-marks title').filter(has_text='Red')).to_have_count(1)
        plot.scroll_into_view_if_needed()
        expect(plot.locator('.hist-plot-marks')).to_have_css('animation-name','coverage-fill')
        radio('chart','dot')
        expect(plot.locator('circle').first).to_be_attached()
        page.locator('.hist-plot-values > summary').click()
        page.locator('.hist-plot-values').get_by_role('button',name='2024-01-01 · Red · 1',exact=True).click()
        count(1)
        expect(records.locator('[data-row]')).not_to_be_visible()
        records.locator(':scope > summary').click()
        records.locator('[data-row] summary').click()
        expect(records.locator('.hist-detail pre')).to_contain_text('Synthetic WF Libya')
        action('reset')

        for place,n in [('Sahara',1),('Russia',4),('Atlantic Ocean',1),('Indian Ocean',1),('Pacific Ocean',3),('Gulf of Mexico',1)]:
            select('place',place)
            count(n)
        action('reset')

        page.locator('.hist-map [data-place="Russia"]').first.click()
        count(4)
        clear_region = page.get_by_role('button',name='Show all regions')
        expect(clear_region).to_be_focused()
        page.locator('.hist-geo [data-hist=place][value=Russia]').click()
        count(total_count)
        expect(page.locator('.hist-geo')).to_be_focused()

        page.locator('.hist-geo [data-hist=place][value=Russia]').click()
        select('type','Wildfire')
        count(0)
        clear_region.click()
        count(1)
        expect(page.locator('[data-filter=type]')).to_have_value('Wildfire')
        expect(page.locator('[data-filter=place]')).to_have_value('')
        action('reset')

        start = page.locator('[data-filter=from]')
        end = page.locator('[data-filter=to]')
        start.fill('2024-01-04')
        end.fill('2024-01-04')
        count(total_count)
        action('apply-dates')
        count(1)
        # Emulate WebKit's date commit as a tap moves focus to Reset dates.
        page.evaluate("""() => {
          const date = document.querySelector('[data-filter=from]');
          const reset = document.querySelector('[data-hist=reset-dates]');
          date.value = '2024-01-03';
          date.focus();
          date.addEventListener('blur', () => date.dispatchEvent(new Event('change',{bubbles:true})), {once:true});
          reset.addEventListener('pointerdown', () => date.blur(), {once:true});
        }""")
        if webkit:
            page.locator('[data-hist=reset-dates]').tap()
        else:
            action('reset-dates')
        expect(start).to_have_value('')
        expect(end).to_have_value('')
        count(total_count)

        page.locator('[data-hist=view][value=compare]').click()
        expect(plot).to_have_count(0)
        expect(page.get_by_role('button',name='Compare',exact=True)).to_have_count(0)
        choose_place(0,'Russia','rus')
        select('hazard-0','Earthquake')
        choose_place(1,'Libya','liby')
        select('hazard-1','Wildfire')
        page.locator('[data-filter=place-1]').click()
        expect(page.locator('dialog.hist-place-list .hist-place-options button[value=Russia]')).to_have_count(0)
        page.keyboard.press('Escape')
        expect(page.locator('dialog.hist-place-list')).to_have_count(0)
        expect(plot).to_have_attribute('aria-label','Russia · Earthquake / Libya · Wildfire')
        expect(page.locator('.hist-compare-selected strong')).to_have_text(['3','1'])
        expect(plot.locator('polyline')).to_have_count(1)
        expect(page.locator('.hist-compare-highlight').first).to_have_text('4')
        action('add-place')
        choose_place(2,'Ukraine','UKRAINE')
        expect(page.locator('.hist-compare-table thead th')).to_have_count(4)
        expect(page.locator('.hist-compare-selected strong')).to_have_text(['3','1','1'])
        page.locator('[data-hist=remove-place][value="2"]').click()
        expect(page.locator('.hist-compare-table thead th')).to_have_count(3)
        select('compare-mode','percent')
        radio('compare-chart','bar')
        expect(page.locator('.hist-compare-selected strong')).to_have_text(['75%','100%'])
        expect(plot.locator('.hist-plot-bar')).to_have_count(4)
        start.fill('2024-01-04')
        end.fill('2024-01-04')
        action('apply-dates')
        expect(page.locator('.hist-compare-selected strong')).to_have_text(['100%','—'])
        action('reset-dates')
        expect(page.locator('.hist-compare-selected strong')).to_have_text(['75%','100%'])
        page.emulate_media(reduced_motion='reduce')
        expect(plot.locator('.hist-plot-marks')).to_have_css('animation-name','none')
        expect(plot.locator('.hist-plot-bar').first).to_have_css('transform','none')

        page.locator('[data-hist=view][value=plot]').click()
        select('source','quake')
        count(quake_count)
        select('batch','2020-01')
        expect(page.get_by_text('No matching archived records',exact=True)).to_be_visible()
        failures.add('gdacs-disaster-history')
        select('source','gdacs')
        expect(page.locator('[data-hist=retry]')).to_be_visible()
        expect(total).to_have_count(0)
        select('source','global')
        expect(page.locator('#mainHistory p[role=status]')).to_contain_text('Some archives could not be loaded')
        count(quake_count)
        failures.clear()
        select('source','us')
        select('place','PA')
        count(1)
        records.locator(':scope > summary').click()
        records.locator('[data-row] summary').click()
        expect(page.locator('.hist-detail')).to_contain_text('Synthetic source text')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.goto(base+'/#/database')
        expect(page.locator('.hist-panel')).to_have_count(0)
        page.goto(base+'/#/database?category=analytics')
        expect(page).to_have_url(base+'/#/home?category=analytics')
        count(total_count)
        next_month = [list(quake(1,38,56,f'feb-{i}')) for i in range(4)]
        for row in next_month:
            row[0] = int(datetime(2024, 2, 2, tzinfo=timezone.utc).timestamp()*1000)
        archive = fixtures['global-quakes-history']
        fixtures['global-quakes-history'] = {'rows':quakes+next_month}
        page.clock.set_fixed_time(datetime(2024,2,4,12,tzinfo=timezone.utc))
        page.reload()
        expect(page.locator('.hist-monthly')).to_be_visible()
        select('place','Russia')
        expect(page.locator('.hist-month-cards strong')).to_have_text(['3','4'])
        expect(page.locator('.hist-delta')).to_have_text('—')
        expect(page.locator('.hist-monthly')).to_contain_text('The sources represented differ')
        expect(page.locator('.hist-month-cards article').first).to_contain_text('GDACS · 1')
        expect(page.locator('.hist-month-cards article').last).to_contain_text('USGS / APIZERO · 4')
        select('source','quake')
        select('place','Russia')
        expect(page.locator('.hist-delta')).to_have_text('+2 · +100%')
        select('source','global')
        select('place','Libya')
        expect(page.locator('.hist-month-cards strong')).to_have_text(['1','—'])
        expect(page.locator('.hist-delta')).to_have_text('—')
        # A distant record in another location must not enlarge the chart buckets.
        far_record = list(quake(1,-150,0,'later'))
        far_record[0] = int(datetime(2025,1,1,tzinfo=timezone.utc).timestamp()*1000)
        fixtures['global-quakes-history'] = {'rows': quakes + [far_record] + [
            quake(4,38,56,f'busy-{i}') for i in range(250)
        ]}
        page.reload()
        select('place','Russia')
        page.locator('[data-hist=view][value=plot]').click()
        radio('y','value')
        for kind in ('line', 'area', 'bar', 'dot'):
            radio('chart',kind)
            expect(page.locator('.hist-plot-values tbody th')).to_have_text(
                ['2024-01-01','2024-01-03','2024-01-04'])
            expect(plot.locator('text title').filter(has_text='2024-01-02')).to_have_count(0)
            expect(plot.locator('.hist-plot-small-count')).to_have_text(['1','2'])
        fixtures['global-quakes-history'] = archive
        cross_border = {**flood, 'properties':{**flood['properties'],'country':'Ukraine, Russia'}}
        fixtures['gdacs-disaster-history'] = {'features':[fire,cross_border,russia_flood]}
        page.reload()
        select('source','gdacs')
        switch = page.locator('[data-filter=region-switch]')
        switch.select_option('Russia')
        count(2)
        expect(page.locator('.hist-geo [data-hist=place]')).to_have_count(1)
        expect(page.locator('.hist-geo [data-hist=place]')).to_contain_text('Russia')
        switch.select_option('Ukraine')
        count(1)
        expect(page.locator('.hist-geo [data-hist=place]')).to_have_count(1)
        switch.select_option('Russia')
        count(2)
        fixtures['gdacs-disaster-history'] = {'features':[fire,fire,flood,russia_flood]}

        sample_id = 'urn:oid:2.49.0.1.840.0.123.001.1.IPAWS'
        fixtures['nws-ipaws-history'] = {
            'version':1, 'windows':[['2024-10-01','2024-11-01',1]],
            'records':[[sample_id,'2024-10-15T04:00:00Z','Tornado Warning','Extreme',['KS'],'Alert','NWS Wichita KS']]
        }
        select('source','ipaws')
        count(1)
        page.locator('.hist-coverage > summary').click()
        expect(page.locator('.hist-coverage')).to_contain_text('2024-10-15')
        expect(page.locator('.hist-coverage')).to_contain_text('FEMA IPAWS')
        records.locator(':scope > summary').click()
        records.locator('[data-row] summary').click()
        expect(page.locator('.hist-detail pre')).to_contain_text(sample_id)
        select('source','us')
        expect(total).to_have_text('Matching records · 1')
        expect(page.locator('.hist-coverage')).not_to_contain_text('2024-10-15')

        page.goto(base+'/#/bulletins')
        viewport = page.locator('#nwsMapViewport')
        map_svg = viewport.locator('svg')
        expect(map_svg.locator('path.bulletin-state')).to_have_count(51)
        west = map_svg.locator('path[data-state=WA]')
        east = map_svg.locator('path[data-state=ME]')
        left = viewport.bounding_box()['x']
        right = left + viewport.bounding_box()['width']
        assert west.bounding_box()['x'] >= left
        assert east.bounding_box()['x'] + east.bounding_box()['width'] <= right
        assert viewport.evaluate('el => el.scrollWidth <= el.clientWidth')
        control = page.locator('[aria-controls=nwsMapViewport]')
        control.click()
        expect(viewport).to_have_attribute('data-map-active', '')
        if device['viewport']['width'] <= 660:
            assert viewport.evaluate('el => el.scrollWidth > el.clientWidth')
            viewport.evaluate('el => el.scrollLeft = el.scrollWidth')
        control.click()
        assert viewport.evaluate('el => el.scrollLeft === 0 && el.scrollWidth <= el.clientWidth')
        assert not errors, errors
        ctx.close()
        print('PASS date reset, observed chart dates, comparison, records, and map fit',browser.browser_type.name,device['viewport'])
