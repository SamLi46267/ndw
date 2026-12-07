"""Exercise the Database route against local fixtures. Start a static server first."""
import os
import sys
from datetime import datetime, timezone
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3055'
t = int(datetime(2024, 1, 1, tzinfo=timezone.utc).timestamp()*1000)
first = [t, 5, 8, 0, 4, 'Synthetic event A', 'earthquake', 'q1']
second = [t+172800000, 5, 8, 0, 5, 'Synthetic event B', 'earthquake', 'q2']
fixtures = {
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
        def intercept(route):
            url = urlsplit(route.request.url)
            if url.netloc != urlsplit(base).netloc:
                return route.abort()
            key = url.path.removeprefix('/public-data/').removesuffix('.json')
            if key in fixtures:
                return route.fulfill(json=fixtures[key])
            if key == 'gdacs-disaster-history':
                return route.fulfill(status=503,body='')
            return route.continue_()
        ctx.route('**/*',intercept)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.add_init_script("localStorage.setItem('app_lang',JSON.stringify('en'));")
        page.goto(base+'/#/database')
        page.locator('#analyticsPrompt [data-value="decline"]').click()
        total = page.locator('.hist-panel strong').first
        expect(total).to_have_text('Matching records · 2')
        timeline = page.locator('.hist-bars').first
        timeline.scroll_into_view_if_needed()
        expect(timeline).to_have_class('hist-bars chart-reveal')
        fill = timeline.locator('i').first
        expect(fill).to_have_css('animation-name', 'chart-bar-fill')
        expect(fill).to_have_css('animation-timing-function', 'cubic-bezier(0.16, 1, 0.3, 1)')
        expect(fill).to_have_css('transform', 'none')
        map_chart = page.locator('.hist-map')
        map_chart.scroll_into_view_if_needed()
        expect(map_chart.locator('circle').first).to_have_css('animation-name', 'hist-map-reveal')
        expect(page.locator('.hist-gap')).to_contain_text('2024-01-02')
        page.locator('[data-filter=mode]').select_option('percent')
        bar = page.locator('button[data-hist=period]').first
        expect(bar).to_contain_text('50%')
        bar.click()
        expect(total).to_have_text('Matching records · 1')
        expect(page.locator('section[data-records] summary')).to_contain_text('Synthetic event A')
        page.locator('section[data-records] summary').click()
        page.locator('.hist-detail summary').click()
        expect(page.locator('.hist-detail pre')).to_contain_text('q1')
        page.locator('[data-hist=reset]').click()
        page.locator('[data-filter=from]').fill('2024-01-03')
        expect(total).to_contain_text('1')
        page.locator('[data-filter=to]').fill('2024-01-01')
        expect(page.get_by_role('status')).to_contain_text('End date')
        page.locator('[data-hist=reset]').click()
        page.locator('[data-filter=batch]').select_option('2020-01')
        expect(page.get_by_text('No matching archived records',exact=True)).to_be_visible()
        page.locator('[data-filter=source]').select_option('gdacs')
        expect(page.locator('[data-hist=retry]')).to_be_visible()
        expect(total).to_have_count(0)
        page.locator('[data-filter=source]').select_option('us')
        expect(total).to_have_text('Matching records · 1')
        expect(page.locator('button[data-hist=place] b')).to_have_text(['100%','100%'])
        page.locator('[data-filter=place]').select_option('PA')
        page.locator('section[data-records] summary').click()
        expect(page.locator('.hist-detail')).to_contain_text('Synthetic source text')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('[data-action=db-cat][data-v=earthquake]').click()
        expect(page.locator('.hist-panel')).to_have_count(0)
        page.locator('[data-action=db-cat][data-v=analytics]').click()
        expect(total).to_have_text('Matching records · 2')

        page.emulate_media(reduced_motion='reduce')
        timeline.scroll_into_view_if_needed()
        expect(fill).to_have_css('animation-name', 'none')
        expect(fill).to_have_css('transform', 'none')
        expect(map_chart.locator('circle').first).to_have_css('opacity', '1')
        page.emulate_media(reduced_motion='no-preference')
        page.evaluate("localStorage.setItem('access_reduce_motion', JSON.stringify('1'))")
        page.reload()
        expect(page.locator('html')).to_have_class('reduce-motion')
        timeline.scroll_into_view_if_needed()
        expect(fill).to_have_css('animation-name', 'none')
        expect(fill).to_have_css('transform', 'none')
        assert not errors, errors
        ctx.close()
        print('PASS Database navigation, missing observations, percentages, record drill-down and chart motion at',width)
