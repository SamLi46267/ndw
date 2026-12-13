"""Check sticky navigation, mobile controls, and viewport-locked games on a local site."""
import os
import sys
from playwright.sync_api import expect, sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4383").rstrip("/")
VIEWPORTS = ((320, 568), (390, 844), (667, 375), (768, 1024), (980, 900), (981, 720), (1440, 900))


def check_navigation(page, width, height):
    page.goto(BASE + "/#/home", wait_until="domcontentloaded")
    decline = page.locator('#analyticsPrompt[open] [data-value="decline"]')
    if decline.is_visible():
        decline.click()
    header = page.locator("#navbar .site-topbar")
    expect(header).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    desktop = width > 980
    menu = page.locator("#navbar .nav-toggle:visible")
    drawer = page.locator("#navDrawer")
    utility = page.locator("#site-dropdown-utility") if desktop else drawer
    core = page.locator(".site-desktop-nav" if desktop else ".site-bottom-nav")
    if desktop:
        menu.hover()
        expect(menu).to_have_attribute("aria-expanded", "true")
        anchor = menu.bounding_box()
        bounds = utility.bounding_box()
        assert abs(bounds["y"] - anchor["y"] - anchor["height"]) <= 1
        assert abs(bounds["x"] + bounds["width"] - anchor["x"] - anchor["width"]) <= 1
        assert bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width
        utility.locator('a[href="#/settings"]').hover()
        expect(utility).to_be_visible()
        page.mouse.move(4, height - 4)
        expect(utility).not_to_be_visible()
        menu.focus()
        page.keyboard.press("Enter")
        page.keyboard.press("Tab")
        assert utility.evaluate("(panel) => panel.contains(document.activeElement)")
    else:
        menu.tap()
    settings = utility.locator('a[href="#/settings"]')
    expect(settings).to_be_visible()
    for href in ("#/map", "#/settings?section=sources", "#/settings?section=analytics"):
        expect(utility.locator(f'a[href="{href}"]')).to_have_count(0)
    expect(utility.locator('[data-action="show-disclaimer"]')).to_have_count(0)
    page.keyboard.press("Escape")
    expect(utility).not_to_be_visible()
    expect(menu).to_be_focused()
    if desktop:
        menu.click()
        expect(utility).to_be_visible()
        page.mouse.click(8, height - 8)
        expect(utility).not_to_be_visible()
    menu.click()
    settings.click()
    expect(utility).not_to_be_visible()
    expect(page.locator("#source-guide")).to_be_visible()
    expect(page.locator('#view [data-action="show-disclaimer"]')).to_be_visible()
    page.locator(".site-wordmark").click()
    expect(page.locator(".main-copy h1")).to_be_visible()
    page.locator(".nav-lang-select").select_option("en")
    expect(core.locator('a[href="#/rescue"]')).to_be_visible()
    expect(core.locator('a[href="#/rescue"].emergency-action')).to_have_count(0)
    expect(page.locator('.main-actions a')).to_have_text([
        "China weather & alerts →", "Open Global Hazards →", "U.S. weather alerts →", "Analytics ↓"
    ])
    expect(page.locator('#mainHistory')).to_have_attribute("aria-label", "Analytics")
    page.locator('.main-actions a[href="#/bulletins"]').click()
    expect(page).to_have_url(BASE + "/#/bulletins")
    expect(page.locator(".bulletins-page h1")).to_be_visible()
    page.locator(".site-wordmark").click()
    expect(page.locator(".main-copy h1")).to_be_visible()
    if desktop:
        core.locator('[aria-controls="site-dropdown-alerts"]').hover()
        alerts_panel = page.locator("#site-dropdown-alerts")
        emergency = page.locator('[aria-controls="site-dropdown-emergency"]')
        emergency_panel = page.locator("#site-dropdown-emergency")
    else:
        core.locator('[data-panel="alerts"]').click()
        alerts_panel = drawer
        emergency = page.locator('[data-panel="emergency"]:visible')
        emergency_panel = drawer
    for href in ("#/china?section=alerts", "#/bulletins", "#/disasters?mode=live"):
        expect(alerts_panel.locator(f'a[href="{href}"]')).to_be_visible()
    if desktop:
        emergency.hover()
        expect(alerts_panel).not_to_be_visible()
    else:
        page.keyboard.press("Escape")
        emergency.click()
    expect(emergency_panel.locator('a[href="#/rescue"].emergency-action')).to_have_count(0)
    expect(emergency_panel.locator('a[href="#/tools?section=first-aid"]')).to_be_visible()
    page.keyboard.press("Escape")
    expect(emergency_panel).not_to_be_visible()
    expect(page.locator(".main-copy h1")).to_have_text("See risk before it arrives.")
    page.evaluate("window.scrollTo(0,400)")
    assert abs(header.bounding_box()["y"]) <= 1
    if width < 981:
        bounds = core.bounding_box()
        assert bounds["y"] + bounds["height"] <= height + 1


def check_game(page, width, height, game):
    page.goto(BASE + "/#/products?game=" + game)
    expect(page.locator(".game-stage .game-surface:visible")).to_be_visible(timeout=25000)
    expect(page.locator("#gameHUD > span").first).to_be_visible()
    expect(page.locator("#navbar .site-topbar")).not_to_be_visible()
    expect(page.locator(".game-head p")).to_have_count(0)
    controls = page.locator(".game-side .game-controls:visible")
    expect(controls).to_be_visible()
    control_box = controls.bounding_box()
    stage_box = page.locator(".game-stage").bounding_box()
    assert control_box["y"] + control_box["height"] <= height + 1, (game, control_box)
    assert stage_box["height"] >= 120
    assert page.evaluate("document.documentElement.scrollHeight <= innerHeight + 1")
    side_by_side = width >= 900 or (width >= 600 and width > height)
    if side_by_side:
        expect(page.locator(".game-side .game-leaderboard")).to_be_visible()
        assert control_box["x"] >= stage_box["x"] + stage_box["width"] - 1
    help_button = page.locator("#gameHelpBtn")
    help_button.click()
    expect(page.locator("#gameHelpPanel")).to_be_visible()
    if not side_by_side:
        page.locator("#gameScoresBtn").click()
        expect(page.locator("#gameHelpScores .game-leaderboard")).to_be_visible()
    if width == 390 and game == "aqua":
        page.locator(".game-frame").evaluate("node => { node.dataset.rotationTest = 'running'; }")
        before = page.locator("#gameHUD span:nth-child(3)").inner_text()
        page.set_viewport_size({"width": 844, "height": 390})
        expect(page.locator(".game-frame")).to_have_attribute("data-rotation-test", "running")
        expect(page.locator("#gameHUD span:nth-child(3)")).to_have_text(before)
        page.wait_for_function("""() => {
          const stage = document.querySelector('.game-stage').getBoundingClientRect();
          const canvas = [...document.querySelectorAll('.game-stage .game-surface')]
            .find(surface => !surface.hidden).getBoundingClientRect();
          return Math.abs(canvas.width - stage.width) < 2 && Math.abs(canvas.height - stage.height) < 2;
        }""", timeout=10000)
        page.set_viewport_size({"width": width, "height": height})
    page.keyboard.press("Escape")
    expect(page.locator("#gameHelpPanel")).not_to_be_visible()
    expect(help_button).to_be_focused()
    page.locator(".game-back").click()
    expect(page.locator("#navbar .site-topbar")).to_be_visible()


with sync_playwright() as playwright:
    webkit = os.environ.get("NDW_WEBKIT") == "1"
    if webkit:
        browser = playwright.webkit.launch()
        devices = [playwright.devices[name] for name in ("iPhone 13", "iPad (gen 7) landscape")]
    else:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROME_BIN", "/usr/bin/chromium"),
            args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
        )
        devices = [{"viewport": {"width": w, "height": h}, "has_touch": w < 981} for w, h in VIEWPORTS]
    for device in devices:
        width, height = device["viewport"]["width"], device["viewport"]["height"]
        page = browser.new_page(**device, service_workers="block", reduced_motion="reduce", ignore_https_errors=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE + "/") else route.abort())
        page.add_init_script("localStorage.setItem('app_lang', JSON.stringify('fr'));")
        check_navigation(page, width, height)
        for game in ("aqua", "pyro"):
            check_game(page, width, height, game)
        assert not errors, errors
        page.close()
        print(f"PASS {browser.browser_type.name} {width}×{height} navigation and both games", flush=True)
    browser.close()
