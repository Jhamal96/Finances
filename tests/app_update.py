"""Publishes a new release while the app is open and checks that it installs itself."""
import os, re, subprocess, urllib.request
from playwright.sync_api import sync_playwright

PORT = 8790
URL = f"http://localhost:{PORT}/"
SHOTS = os.environ.get("SHOTS")
STUB = "window.supabase={createClient:()=>({auth:{onAuthStateChange:()=>{},getUser:()=>Promise.resolve({data:{user:null}})}})}"

server = subprocess.Popen(["node", "tests/update-server.mjs", str(PORT)], stdout=subprocess.PIPE, text=True)
assert server.stdout.readline().strip() == "ready"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark", device_scale_factor=2)
        page = ctx.new_page()
        page.clock.install()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        def outside(route):
            if route.request.url.startswith(URL): return route.continue_()
            if "supabase-js" in route.request.url: return route.fulfill(content_type="application/javascript", body=STUB)
            return route.abort()
        ctx.route("**/*", outside)
        def release(): return page.get_attribute('meta[name="finance-release"]', "content")
        def shot(name):
            if SHOTS: page.wait_for_timeout(300); page.screenshot(path=f"{SHOTS}/{name}.png")
        def wait(ms): page.clock.run_for(ms); page.wait_for_timeout(300)

        page.goto(URL); page.wait_for_load_state(); wait(3500)
        a = release()
        assert re.fullmatch(r"[0-9a-f]{12}", a)
        assert page.is_hidden("#financeUpdate"), "prompted without a new release"

        # The user has an entry stored on the device, then a release goes out while the app stays open.
        page.evaluate("localStorage.setItem('update_test_entry','kept')")
        b = urllib.request.urlopen(urllib.request.Request(URL + "test/publish", method="POST")).read().decode()
        assert a != b
        page.evaluate("window.dispatchEvent(new Event('focus'))"); page.wait_for_timeout(300)
        assert page.is_hidden("#financeUpdate"), "checked again within a minute"
        wait(61_000); page.evaluate("window.dispatchEvent(new Event('focus'))")
        page.wait_for_selector("#financeUpdate", state="visible")
        assert release() == a, "reloaded without being asked"
        shot("signed-out")

        # Every size and theme, signed in, beside the navigation bar. A stand-in class, not a real account.
        page.evaluate("document.body.classList.add('finance-authenticated');document.querySelectorAll('.finance-guide-overlay').forEach(e=>e.hidden=true);document.getElementById('financeAuthGate').style.display='none'")
        for scheme in ["dark", "light"]:
            page.emulate_media(color_scheme=scheme)
            for w in [320, 390, 820, 1280]:
                page.set_viewport_size({"width": w, "height": 844}); page.wait_for_timeout(250)
                bar, nav = page.locator("#financeUpdate").bounding_box(), page.locator("#financeNav").bounding_box()
                assert bar["x"] >= 0 and bar["x"] + bar["width"] <= w, (w, bar)
                assert bar["y"] + bar["height"] <= nav["y"], (w, bar, nav)
                assert page.locator("#financeUpdateText").bounding_box()["height"] < 30, (w, "label wraps")
                for button in ["#financeUpdateLater", "#financeUpdateNow"]:
                    assert page.locator(button).bounding_box()["height"] >= 44
                shot(f"home-{scheme}-{w}")

        page.set_viewport_size({"width": 390, "height": 844}); page.emulate_media(color_scheme="dark")
        page.evaluate("switchMainPage('settings')")
        page.click("#financeUpdateLater")
        assert page.is_hidden("#financeUpdate")
        assert page.inner_text("#financeVersionButton") == "Update now", "Later removed the only way to update"
        shot("settings")

        # An update waits for an unfinished cloud save.
        page.evaluate("locallyUnsynced=true")
        page.click("#financeVersionButton"); page.wait_for_timeout(200)
        assert "Saving your changes" in page.inner_text("#financeVersionStatus") and release() == a
        page.evaluate("locallyUnsynced=false")
        with page.expect_navigation(): page.clock.run_for(400)
        assert release() == b and "release B" in page.title()
        assert page.evaluate("localStorage.getItem('update_test_entry')") == "kept"
        wait(3500)
        assert page.is_hidden("#financeUpdate"), "prompted again after updating"

        # A release that fails to load must not leave the user in a prompt loop.
        ctx.route("**/version.json", lambda r: r.fulfill(json={"version": "never-served", "released": "2026-12-31T00:00:00Z"}))
        wait(61_000); page.evaluate("window.dispatchEvent(new Event('focus'))")
        page.wait_for_selector("#financeUpdate", state="visible")
        with page.expect_navigation(): page.click("#financeUpdateNow"); page.clock.run_for(400)
        wait(3500)
        assert page.is_hidden("#financeUpdate"), "prompt loop"

        ctx.route("**/version.json", lambda r: r.abort())
        page.reload(); page.wait_for_load_state()
        page.evaluate("document.body.classList.add('finance-authenticated');document.getElementById('financeAuthGate').style.display='none';switchMainPage('settings')")
        page.click("#financeVersionButton")
        page.wait_for_timeout(300)
        assert page.inner_text("#financeVersionStatus").startswith("Could not check")
        assert not errors, errors
        browser.close()
    print("Update found, held, installed once, entries kept, failure and offline paths passed.")
finally:
    server.kill()
