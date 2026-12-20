"""Exercise the real WebGL surface and selectable overlay entirely offline.

Run with Python, Playwright, Pillow and Chromium. Pass an output directory
to also save overhead and oblique screenshots using the real satellite map.
"""
import io
import math
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://globe.test/'
VIEWS = [(90, 6), (65, 2), (-90, 6), (-65, 2)]
LONGITUDE = 20
# Distinct calibration targets at both poles, near each pole, on either
# side of the cap join, and across the date line. No external data requests.
TARGETS = [(90, 0), (88, 20), (88, 100), (82, -30), (81, 178), (80, 48),
           (68, 18), (67, 31), (62, 10)]
CHANNEL = [1, 0, 0, 2, 2, 2, 2, 2, 2]


def calibration():
    image = Image.new('RGB', (2048, 1024))
    draw = ImageDraw.Draw(image)
    for sign in (1, -1):
        for (lat, lon), channel in zip(TARGETS, CHANNEL):
            x = (.5 + lon / 360) * image.width
            y = (.5 - sign * lat / 180) * image.height
            width = 1024 if lat == 90 else 4 / math.cos(math.radians(lat))
            for shift in (-2048, 0, 2048):
                draw.rectangle((x + shift - width, y - 4, x + shift + width, y + 4),
                               fill=['red', 'lime', 'blue'][channel])
    buf = io.BytesIO()
    image.save(buf, 'PNG')
    return buf.getvalue()


def project(lat, lon, tilt, zoom, size):
    # Orthographic projection independent of THREE and the marker renderer.
    phi, delta, angle = map(math.radians, (lat, lon - LONGITUDE, tilt))
    x = math.cos(phi) * math.sin(delta)
    y = math.cos(angle) * math.sin(phi) - math.sin(angle) * math.cos(phi) * math.cos(delta)
    radius = size * .455 * zoom
    return size / 2 + radius * x, size / 2 - radius * y


def run(browser, output=None):
    size = 640
    image = calibration() if not output else None
    page = browser.new_page(viewport={'width': size, 'height': size}, reduced_motion='reduce', has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def serve(route):
        path = route.request.url.removeprefix(BASE)
        if not path:
            route.fulfill(content_type='text/html', body="""<!DOCTYPE html>
                <link rel="stylesheet" href="css/hazard-globe.css">
                <div class="hazard-globe"></div>
                <script src="js/three.min.js"></script>
                <script src="js/hazard-markers.js"></script>
                <script src="js/hazard-globe.js"></script>""")
        elif image and path == 'assets/world-satellite.jpg':
            route.fulfill(content_type='image/png', body=image)
        elif path.startswith(('assets/', 'css/', 'js/')) and '..' not in path:
            route.fulfill(path=ROOT / path)
        else:
            route.abort()

    page.route('**/*', serve)
    page.goto(BASE)
    page.evaluate("""async real => {
        const countries = real ? await (await fetch('assets/world-countries.geojson')).json() : null;
        window.globe = NDHazardGlobe.mount(document.querySelector('.hazard-globe'), {
            countries, lang: 'en', onSelect(key) { window.chosen = key; },
            onView(view) { window.view = view; }
        });
        if (!globe) throw Error('WebGL unavailable');
        await Promise.all([...document.images].map(image => image.decode()));
    }""", bool(output))
    for tilt, zoom in VIEWS:
        page.evaluate("""([lat,lon,z]) => {
            globe.setMarkers([]);
            globe.reset();
            globe.focus(lat,lon);
            globe.zoomBy(z);
        }""", [tilt, LONGITUDE, zoom])
        page.wait_for_function('([a,z])=>window.view?.lat===a && view.zoom===z', arg=[tilt, zoom])
        if output:
            page.screenshot(path=output / f'polar-{tilt}-{zoom}.png')
            continue
        pixels = Image.open(io.BytesIO(page.screenshot()))
        markers = []
        for i, ((lat, lon), channel) in enumerate(zip(TARGETS, CHANNEL)):
            lat = math.copysign(lat, tilt)
            x, y = project(lat, lon, tilt, zoom, size)
            if not (12 < x < size - 12 and 12 < y < size - 12):
                continue
            color = pixels.getpixel((int(x), int(y)))
            assert color[channel] > 145, (tilt, lat, lon, x, y, color)
            markers.append(dict(key=str(i), kind='quake', lat=lat, lon=lon, type='EQ', label=f'Point {i}'))
        assert len(markers) >= 4
        page.evaluate('rows=>globe.setMarkers(rows)', markers)
        page.wait_for_function("()=>globe.visible('0')")
        for row in markers:
            x, y = project(row['lat'], row['lon'], tilt, zoom, size)
            point = page.evaluate('key=>globe.point(key)', row['key'])
            assert point and math.hypot(x - point['x'], y - point['y']) < .01
            page.evaluate('window.chosen = null')
            page.touchscreen.tap(x, y)
            # Neighbouring coordinates now share an accessible list. The
            # exact geographic point must still resolve to the right report.
            if page.locator('.hazard-choices[open]').count():
                page.locator(f'.hazard-choices [data-event-key="{row["key"]}"]').tap(timeout=2000)
            assert page.evaluate('window.chosen') == row['key']
        print(f'PASS {tilt}°, {zoom}×, {len(markers)} texture and alert targets')
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
            args=['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'])
        run(browser)
        if len(sys.argv) > 1:
            run(browser, Path(sys.argv[1]))
        browser.close()
