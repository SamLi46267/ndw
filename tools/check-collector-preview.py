"""Exercise actual bundled feed clients with controlled failures and legacy JMA data."""
import os, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1].rstrip('/')
captures = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if captures:
    captures.mkdir(exist_ok=True,parents=True)

def check(browser,width,mode):
    p = browser.new_page(viewport={'width':width,'height':850},has_touch=width<600,
                         service_workers='block',reduced_motion='reduce')
    errors = []
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.add_init_script("localStorage.setItem('app_lang', JSON.stringify('ja'));localStorage.setItem('ndw-theme','"+('dark' if width<600 else 'light')+"')")
    now = datetime.now(timezone.utc)
    def stamp(minutes):
        return (now-timedelta(minutes=minutes)).isoformat()
    requested = []
    def route(r):
        url = urlsplit(r.request.url)
        host = url.hostname
        if url.scheme in ('blob','data'):
            return r.continue_()
        if host in ['api.weather.gov','www.gdacs.org','earthquake.usgs.gov']:
            requested.append(host)
            if mode != 'direct':
                return r.abort()
            if host == 'api.weather.gov':
                return r.fulfill(json={'type':'FeatureCollection','features':[], 'updated':stamp(1)})
            if host == 'earthquake.usgs.gov':
                return r.fulfill(json={'type':'FeatureCollection','features':[],'metadata':{'generated':int(now.timestamp()*1000)}})
            return r.fulfill(content_type='application/xml',body=f'<rss><channel><pubDate>{stamp(1)}</pubDate></channel></rss>')
        if url.netloc != urlsplit(base).netloc:
            return r.abort()
        # For routine regression tests the live index may have changed. Only
        # capture screenshots from the actual staged snapshot.
        if not captures and url.path.endswith('japan-alerts.json'):
            return r.fulfill(json={'version':1,'source':'JMA','checkedAt':stamp(5),'alerts':[
                {'id':'ts:old','kind':'tsunami','event':'津波予報','effective':'2026-11-30T13:00:00+09:00'},
                {'id':'eq:old','kind':'earthquake','event':'Earthquake Information','urgency':'Immediate'}]})
        if url.path.endswith('nws-active-alerts.json'):
            return r.fulfill(json={'type':'FeatureCollection','features':[],'updated':stamp(361),
                                   'checkedAt':stamp(360 if mode=='expired' else 10)})
        if url.path.endswith('global-earthquakes.json'):
            return r.fulfill(json={'source':'USGS','earthquakes':[],'fetchedAt':stamp(25)})
        if url.path.endswith('gdacs-events.json'):
            return r.fulfill(json={'features':[],'source':'GDACS','currentFeed':'https://www.gdacs.org/xml/rss.xml','checkedAt':stamp(25)})
        return r.continue_()
    p.route('**/*',route)
    p.goto(base+'/#/regional?region=japan',timeout=45000)
    prompt=p.locator('#analyticsPrompt[open] [data-value=decline]')
    if prompt.count():
        prompt.click()
    expect(p.locator('.jma-active h2')).to_contain_text('—')
    expect(p.locator('[data-reg-portal]')).to_have_attribute('href','https://www.jma.go.jp/')
    expect(p.locator('[data-reg-list] .cap-chip')).to_have_count(0)
    expect(p.locator('[data-jma-group=forecast]')).to_have_count(1)
    p.locator('[data-jma-group=forecast] summary').click()
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if captures and mode=='direct':
        p.screenshot(path=str(captures/f'japan-{width}.png'))
    result = p.evaluate("""async () => {
      const [q,g,n] = await Promise.all([NDGlobalFeeds.quakes(),NDGlobalFeeds.gdacs(),
        NDLiveBulletins.loadCurrentBulletins(new AbortController().signal).then(d=>d.published).catch(()=>null)]);
      return [q.live,g.live,n,q.fetched,g.fetched];
    }""")
    direct = mode=='direct'
    assert result == [direct,direct,None if mode=='expired' else not direct,True,True],(mode,result,requested)
    assert set(requested)=={'api.weather.gov','www.gdacs.org','earthquake.usgs.gov'}, requested
    assert not errors,errors
    print('PASS',width,mode)
    p.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'))
    for width in [390,1320]:
        for mode in ['direct','fallback','expired']:
            check(browser,width,mode)
    browser.close()
