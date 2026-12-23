"""Verify regional direct links and independent loading states on a staged site."""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1].rstrip('/')
captures = Path(sys.argv[2]) if len(sys.argv)>2 else None
portals = {'europe':'https://meteoalarm.org/', 'japan':'https://www.jma.go.jp/'}
if captures:
    captures.mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'))
    for width in [390, 1320]:
        errors = []
        for region,portal in portals.items():
            page=browser.new_page(viewport={'width':width,'height':850},has_touch=width<600,
                                  reduced_motion='reduce',service_workers='block')
            page.set_default_timeout(15000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith((base+'/','blob:','data:')) else r.abort())
            # Exercise the pre-rollout state independently of the latest checked-in data.
            for key in portals:
                page.route('**/public-data/'+key+'-alerts.json',lambda r:r.fulfill(json={'checkedAt':None,'alerts':[]}))
            page.add_init_script("localStorage.setItem('app_lang',JSON.stringify('ja'));localStorage.setItem('ndw-theme','"+('dark' if width<600 else 'light')+"')")
            page.goto(base+'/#/regional?region='+region)
            consent=page.locator('#analyticsPrompt[open] [data-value=decline]')
            if consent.count():
                consent.click()
            expect(page.locator('html')).to_have_attribute('lang','ja')
            expect(page.locator('.regional-notice .regional-building')).to_have_text('準備中')
            expect(page.locator('[data-reg-portal]')).to_have_attribute('href',portal)
            expect(page.locator('[data-reg-tab='+region+']')).to_have_attribute('aria-pressed','true')
            expect(page.locator('[data-reg-meta]')).to_contain_text('初回の定期取得待ち')
            expect(page.locator('[data-reg-meta]')).to_contain_text('—')
            expect(page.locator('[data-reg-list]')).to_be_empty()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if captures:
                page.screenshot(path=str(captures/f'{region}-{width}.png'))
            other='europe' if region=='japan' else 'japan'
            page.locator('[data-reg-tab='+other+']').click()
            expect(page.locator('[data-reg-portal]')).to_have_attribute('href',portals[other])
            expect(page.locator('[data-reg-meta]')).to_contain_text('初回の定期取得待ち')
            assert page.url.endswith('region='+other)
            if region=='japan':
                page.route('**/public-data/europe-alerts.json',lambda r:r.fulfill(status=503,body=''))
                page.goto(base+'/#/home')
                expect(page.locator('[data-reg-status=europe]')).to_have_text('利用不可')
                expect(page.locator('[data-reg-status=japan]')).to_have_text('初回の定期取得待ち')
                for key in portals:
                    expect(page.locator('[data-reg-count='+key+']')).to_have_text('—')
                expect(page.locator('[data-regional-home] .regional-building')).to_have_count(2)
            page.close()
            print('PASS',width,region)
        assert not errors,errors
    browser.close()
