"""Offline UI regression for Selected Profile / Combined strategy scope.
Run with python tests/strategy_scope_browser.py. Uses disposable synthetic data,
blocks every remote request and never signs in or contacts a real account.
"""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    executable = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE")
    browser = p.chromium.launch(headless=True, **({"executable_path": executable} if executable else {}))
    page = browser.new_page(viewport={"width": 390, "height": 844}, service_workers="block")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", lambda route: route.fulfill(path="public/index.html", content_type="text/html") if route.request.url == "https://test.invalid/" else route.abort())
    page.goto("https://test.invalid/")
    page.add_style_tag(content=".finance-guide-overlay,.finance-auth-gate{display:none!important}")
    page.evaluate("""() => {
      financeAuthUser={id:'strategy-fixture'};
      FINANCE_STORAGE_KEY='strategy-fixture-snapshot';
      const due = financeCalendarLocalDate(new Date(Date.now()+6*86400000));
      const defaultProfile=financeBlankProfile('Default'), hers=financeBlankProfile('Hers'), his=financeBlankProfile('His');
      hers.payFourPlans=[{id:'hers-plan',owner:'her',includeCombined:true,store:'Synthetic',installments:[{dueDate:due,amountCents:5000,paid:false},{dueDate:due,amountCents:5000,paid:true}]}];
      his.payFourPlans=[{id:'his-plan',owner:'his',includeCombined:false,store:'Excluded',installments:[{dueDate:due,amountCents:6000,paid:false}]}];
      localStorage.setItem(FINANCE_STORAGE_KEY,JSON.stringify({financeProfiles:{default:defaultProfile,his,hers},months:{},esso:[],monthlyExpenses:[]}));
      localStorage.removeItem(financeProfileKey());
      document.body.classList.add('finance-authenticated');
    }""")
    snapshot = page.evaluate("localStorage.getItem(FINANCE_STORAGE_KEY)")
    page.locator("#msHome").click()
    assert page.locator("#msPanel").is_visible()
    assert page.locator("#msPayFourScope").input_value() == "selected"
    page.locator("#msCash").fill("200")
    page.locator("#msBuy").fill("175")
    assert page.locator("#msAfter").inner_text() == "$25.00 left after purchase"
    page.locator("#msPayFourScope").select_option("combined")
    assert page.locator("#msAfter").inner_text() == "$25.00 short after purchase"
    assert "opted-in" in page.locator("#msScope").inner_text()
    assert page.locator("#msDue").inner_text() == "Review 1 unpaid entries"
    assert page.locator("#msCash").input_value() == "200"
    assert page.locator("#msBuy").input_value() == "175"
    for width in (320,390,820,1280):
        page.set_viewport_size({"width":width,"height":844})
        assert page.locator("#msPanel").evaluate("(d)=>d.scrollWidth<=d.clientWidth+2")
        assert page.locator("#msPayFourScope").evaluate("(e)=>e.getBoundingClientRect().right<=innerWidth")
    page.locator("#msClose").click()
    page.locator("#msHome").click()
    assert page.locator("#msPayFourScope").input_value() == "selected"
    assert page.locator("#msCash").input_value() == ""
    assert page.evaluate("localStorage.getItem(FINANCE_STORAGE_KEY)") == snapshot
    page.locator("#msClose").click()
    page.evaluate("localStorage.setItem(financeProfileKey(),'shared|fixture-owner|fixture-profile')")
    page.locator("#msHome").click()
    assert page.locator("#msPayFourScope").is_disabled()
    assert "shared tracker is selected" in page.locator("#msScope").inner_text()
    assert not errors, errors
    browser.close()
print("Strategy UI scope, responsive widths, synthetic estimate and shared boundary passed.")
