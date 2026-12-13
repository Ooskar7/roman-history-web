"""Browser regressions for the built frontend and the local Spring Boot service."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect


def atlas_requests(page):
    return page.evaluate("""() => performance.getEntriesByType('resource')
      .map(entry => new URL(entry.name).pathname)
      .filter(path => path.startsWith('/atlas/') || path.includes('HistoricalMapV2Page'))""")


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def check_atlas(page, mobile):
    page.goto("/")
    expect(page.locator('a[href="/historical-map"]')).to_be_visible()
    assert not atlas_requests(page)
    page.get_by_role("link", name="Open interactive atlas").click()
    expect(page.locator("[data-region=egypt]")).to_have_attribute("data-controller", "rome")
    page.get_by_text("Compare nine turning points").click()
    page.locator(".atlas-comparisons").get_by_role("button", name="31 BC", exact=True).click()
    expect(page.locator("[data-region=egypt]")).to_have_attribute("data-controller", "ptolemies")
    expect(page.locator(".atlas-frame")).to_be_focused()
    button(page, "Next year").click()
    expect(page.locator("[data-region=egypt]")).to_have_attribute("data-controller", "rome")
    page.go_back()
    expect(page.locator("[data-region=egypt]")).to_have_attribute("data-controller", "ptolemies")

    page.goto("/historical-map-v2?year=200")
    page.reload()
    expect(page.locator(".atlas-province-lines")).to_be_visible()
    marker = page.locator("[data-site=alexandria] [data-kind=province]")
    if mobile:
        marker.tap()
    else:
        marker.hover()
        expect(page.get_by_role("tooltip")).to_contain_text("Aegyptus")
        marker.click()
    expect(page.locator("#atlas-selection")).to_contain_text("Aegyptus")
    button(page, "Zoom in").click()
    transform = page.locator(".atlas-map").evaluate("svg => svg.style.transform")
    button(page, "Fullscreen").click()
    expect(button(page, "Exit fullscreen")).to_be_focused()
    button(page, "Layers").click()
    page.get_by_label("Geographical labels").uncheck()
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_be_visible()
    button(page, "Next year").click()
    expect(page.locator(".atlas-province-lines")).to_have_count(0)
    page.keyboard.press("Escape")
    expect(button(page, "Fullscreen")).to_be_focused()
    expect(page.locator("#atlas-selection")).to_contain_text("Aegyptus")
    expect(page.locator(".atlas-labels")).to_have_count(0)
    assert page.locator(".atlas-map").evaluate("svg => svg.style.transform") == transform
    assert page.evaluate("document.body.scrollWidth <= innerWidth && !document.body.style.overflow")

    # The mounted timeline must keep working after losing connectivity.
    page.context.set_offline(True)
    try:
        page.get_by_role("slider").fill("1228")
        button(page, "Play").click()
        expect(page.get_by_role("slider")).to_have_attribute("aria-valuetext", "476 AD")
        expect(page.locator("[data-controller=east]")).to_be_visible()
        expect(page.locator("[data-controller=west]")).to_have_count(0)
        expect(button(page, "Play")).to_be_visible()
    finally:
        page.context.set_offline(False)
    assert len([p for p in atlas_requests(page) if p.endswith(".geojson")]) == 3


def check_classic(page):
    page.goto("/")
    page.locator('a[href="/historical-map"]').click()
    slider = page.locator("#historical-map-stage")
    for index in range(10):
        slider.press("Home" if index == 0 else "ArrowRight")
        expect(slider).to_have_value(str(index))
        page.wait_for_function("document.querySelector('.historical-map-image')?.naturalWidth > 0")
        year = page.locator(".historical-year-badge").inner_text()
        assert page.locator(".historical-info-panel .historical-eyebrow").inner_text().lower() == year.lower()
    page.locator(".historical-map-expandable").click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_have_count(0)
    assert not atlas_requests(page)


def check_articles(page):
    page.goto("/historical-map-v2?year=-30")
    page.locator('.atlas-panel a[href="/figure/21"]').click()
    expect(page.locator(".article-card header h1")).to_contain_text("Cleopatra")
    expect(page.locator(".markdown-article p").first).to_be_visible()
    page.goto("/")
    page.locator('a[href="/periods"]').click()
    page.locator('a[href^="/period/"]').first.click()
    expect(page.locator('.events-section a[href^="/event/"]').first).to_be_visible()
    search = page.locator("#event-search")
    search.fill("no-result-xyz")
    expect(page.locator('.events-section a[href^="/event/"]')).to_have_count(0)
    search.fill("")
    expect(page.locator('.events-section a[href^="/event/"]').first).to_be_visible()
    page.go_back()
    page.locator("input").first.fill("Julius Caesar")
    expect(page.locator('a[href="/figure/2"]').first).to_be_visible()
    page.locator('a[href="/event/6"]').first.click()
    expect(page.locator(".article-card header h1")).to_contain_text("Caesar")
    expect(page.locator('.markdown-article a[href^="/"]').first).to_be_visible()
    page.locator(".article-card img").first.click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_have_count(0)


def check_linked_articles(page):
    # Gather links from the built UI so missing registry entries and broken
    # page routes are caught even when the underlying API still responds.
    page.goto("/historical-map-v2")
    picker = page.get_by_label("Jump to event")
    expect(picker).to_be_visible()
    links = set()
    for index in picker.locator("option").evaluate_all("items => items.slice(1).map(item => item.value)"):
        picker.select_option(index)
        links.update(page.locator(".atlas-panel a").evaluate_all("items => items.map(item => item.pathname)"))
    assert len(links) >= 18, links
    for route in sorted(links):
        assert route.startswith(("/event/", "/figure/"))
        page.goto(route)
        expect(page.locator(".article-card header h1")).to_be_visible()
        expect(page.locator(".markdown-article p").first).to_be_visible()
    print(f"Verified {len(links)} distinct atlas articles")


def check_recovery(page):
    for name, retry in [("base", "Try again"), ("territories", "Retry historical layer"),
                        ("provinces", "Retry province lines")]:
        pattern = f"**/{name}.geojson"
        page.route(pattern, lambda route: route.abort("internetdisconnected"))
        page.goto("/historical-map-v2?year=200")
        expect(button(page, retry)).to_be_visible()
        page.unroute(pattern)
        button(page, retry).click()
        expect(page.locator(".atlas-province-lines")).to_be_visible()
        expect(page.locator("[data-site=roma]")).to_be_visible()
    page.route("**/HistoricalMapV2Page-*.js", lambda route: route.abort())
    page.goto("/historical-map-v2?year=117")
    expect(page.get_by_role("alert")).to_contain_text("interactive atlas could not open")
    assert page.get_by_text("Reload atlas").get_attribute("href").endswith("?year=117")
    page.locator('a[href="/historical-map"]').click()
    expect(page.locator("#historical-map-stage")).to_be_visible()


def check_delivery(page):
    public = Path(__file__).resolve().parents[2] / "public"
    for path in ["physical-v1/manifest.json", "political-v2/manifest.json", "political-v2/coverage.json",
                 "awmc-200/LICENSE.txt", "awmc-200/README.md"]:
        response = page.request.get("/atlas/" + path)
        assert response.ok and response.body() == (public / "atlas" / path).read_bytes(), path
    headers = {"Accept": "application/geo+json, application/json"}
    for path in ["physical-v1/base", "political-v2/territories", "awmc-200/provinces"]:
        url = f"/atlas/{path}.geojson"
        response = page.request.get(url, headers=headers)
        assert response.ok and response.headers["content-type"].startswith("application/geo+json"), url
        assert response.body() == (public / url.lstrip("/")).read_bytes(), url
        etag = response.headers["etag"]
        assert page.request.get(url, headers={**headers, "If-None-Match": etag}).status == 304
        print(url, response.headers.get("cache-control"), response.headers.get("content-encoding", "identity"))
    assert page.request.get("/atlas/missing.geojson", headers=headers).status == 404


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:4173")
    args = parser.parse_args()
    if urlparse(args.base).hostname not in ("localhost", "127.0.0.1"):
        parser.error("Use a loopback production preview")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        for width, height in [(1440, 1000), (390, 844)]:
            mobile = width < 600
            tab = browser.new_page(base_url=args.base, viewport={"width": width, "height": height},
                                   has_touch=mobile, is_mobile=mobile, reduced_motion="reduce")
            tab.set_default_timeout(10000)
            errors = []
            tab.on("pageerror", lambda error: errors.append(str(error)))
            check_atlas(tab, mobile)
            check_classic(tab)
            check_articles(tab)
            assert not errors, errors
            print(f"{width}px navigation, atlas, classic map, search and articles passed", flush=True)
            tab.close()
        tab = browser.new_page(base_url=args.base)
        check_delivery(tab)
        check_linked_articles(tab)
        check_recovery(tab)
        print("Delivery and failure recovery passed")
        browser.close()
