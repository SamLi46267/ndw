"""Exercise the Database route against local fixtures. Start a static server first."""
import os
import sys
from datetime import datetime, timezone
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3057'
t = int(datetime(2024, 1, 1, tzinfo=timezone.utc).timestamp()*1000)
first = [t, 38, 56, 0, 4, 'Synthetic event A', 'earthquake', 'q1']
second = [t+172800000, 5, 8, 0, 5, 'Synthetic event B', 'earthquake', 'q2']
fire = {'type':'Feature','geometry':{'type':'Point','coordinates':[14,24]},
        'properties':{'eventid':140,'episodeid':1,'eventtype':'WF','name':'Synthetic wildfire',
                      'alertlevel':'Red','country':'Libya','fromdate':'2024-01-01T12:00:00Z'}}
flood = {'type':'Feature','geometry':{'type':'Point','coordinates':[24,51]},
         'properties':{'eventid':140,'episodeid':1,'eventtype':'FL','name':'Synthetic flood',
                       'alertlevel':'Orange','country':'Ukraine','fromdate':'2024-01-03T12:00:00Z'}}
fixtures = {
    'gdacs-disaster-history': {'features':[fire,fire,flood]},
    'global-quakes-history': {'rows':[first, first, second]},
    'global-history/index': {'quake':['2020-01'], 'gdacs':[]},
    'global-history/quake-2020-01': {'rows':[]},
    'nws-history/index': {'months':{'2024-01':1}, 'windows':[]},
    'nws-history/2024-01': {'2024-01-01':[['n1','2024-01-01T03:00:00Z','Synthetic fog','Minor',['NY','PA'],'Alert']]},
    'nws-history/2024-01-01': [{'id':'n1','description':'Synthetic source text'}]
}

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'))
    for width in (390, 1380):
        ctx = browser.new_context(viewport={'width':width,'height':844},service_workers='block')
        failures = set()
        def intercept(route):
            url = urlsplit(route.request.url)
            if url.netloc != urlsplit(base).netloc:
                return route.abort()
            key = url.path.removeprefix('/public-data/').removesuffix('.json')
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
        page.locator('#analyticsPrompt [data-value="decline"]').click()
        total = page.locator('.hist-panel strong').first
        select = lambda key, val: page.locator(f'[data-filter={key}]').select_option(val)
        plot = page.locator('.hist-plot')
        records = page.locator('details[data-records]')
        expect(total).to_have_text('Matching records · 4')
        expect(page.locator('[data-filter=source]')).to_have_value('global')
        marks = plot.locator('[data-plot-pick]')
        expect(marks).to_have_count(3)
        assert len(set(plot.locator('[data-plot-pick] rect').evaluate_all("(rows)=>rows.map(r=>r.getAttribute('fill'))"))) > 1
        plot.scroll_into_view_if_needed()
        expect(plot.locator('.hist-plot-bar').first).to_have_css('animation-name','hist-column-grow')
        expect(records).not_to_have_attribute('open','')
        select('x','time')
        select('y','severity')
        expect(plot).to_have_attribute('aria-label','Alert severity / Time · UTC')
        expect(plot.locator('text').filter(has_text='2024-01-02')).to_have_count(1)
        expect(plot.locator('.hist-plot-marks title').filter(has_text='2024-01-02')).to_have_count(0)
        expect(plot.locator('.hist-plot-marks title').filter(has_text='Red')).to_have_count(1)
        select('chart','dot')
        expect(plot.locator('circle')).to_have_count(4)
        select('mode','percent')
        expect(plot.locator('.hist-plot-marks title').filter(has_text='25%')).to_have_count(4)
        page.locator('.hist-plot-values > summary').click()
        page.get_by_role('button',name='2024-01-01 · Red · 25%',exact=True).click()
        expect(total).to_have_text('Matching records · 1')
        expect(records.locator('[data-row]')).not_to_be_visible()
        records.locator(':scope > summary').click()
        records.locator('[data-row] summary').click()
        expect(records.locator('.hist-detail pre')).to_contain_text('Synthetic wildfire')
        records.locator(':scope > summary').click()
        expect(records.locator('[data-row]')).not_to_be_visible()
        page.locator('[data-hist=reset]').click()
        select('place','Sahara')
        expect(total).to_have_text('Matching records · 1')
        page.locator('[data-hist=reset]').click()
        select('place','Russia')
        expect(total).to_have_text('Matching records · 1')
        page.locator('[data-hist=reset]').click()
        select('y','value')
        select('chart','line')
        expect(plot.locator('.hist-plot-marks polyline')).to_have_count(0)
        select('source','quake')
        expect(total).to_have_text('Matching records · 2')
        select('batch','2020-01')
        expect(page.get_by_text('No matching archived records',exact=True)).to_be_visible()
        failures.add('gdacs-disaster-history')
        select('source','gdacs')
        expect(page.locator('[data-hist=retry]')).to_be_visible()
        expect(total).to_have_count(0)
        select('source','global')
        expect(page.get_by_role('status')).to_contain_text('Some archives could not be loaded')
        expect(total).to_have_text('Matching records · 2')
        failures.clear()
        select('source','us')
        expect(total).to_have_text('Matching records · 1')
        expect(page.locator('button[data-hist=place] b')).to_have_text(['100%','100%'])
        select('place','PA')
        records.locator(':scope > summary').click()
        records.locator('[data-row] summary').click()
        expect(page.locator('.hist-detail')).to_contain_text('Synthetic source text')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('[data-action=db-cat][data-v=earthquake]').click()
        expect(page.locator('.hist-panel')).to_have_count(0)
        page.locator('[data-action=db-cat][data-v=analytics]').click()
        expect(total).to_have_text('Matching records · 4')
        page.emulate_media(reduced_motion='reduce')
        plot.scroll_into_view_if_needed()
        expect(plot.locator('.hist-plot-marks')).to_have_css('animation-name', 'none')
        expect(plot.locator('.hist-plot-bar').first).to_have_css('transform','none')
        page.emulate_media(reduced_motion='no-preference')
        page.evaluate("localStorage.setItem('access_reduce_motion', JSON.stringify('1'))")
        page.reload()
        expect(page.locator('html')).to_have_class('reduce-motion')
        plot.scroll_into_view_if_needed()
        expect(plot.locator('.hist-plot-marks')).to_have_css('animation-name','none')
        assert not errors, errors
        ctx.close()
        print('PASS combined hazards, axes, charts, locations, folded records, and reduced motion at',width)
