from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(headless=True)
 a=b.new_page(viewport={'width':390,'height':844},service_workers='block')
 errors=[]
 a.on('pageerror',lambda e: errors.append(str(e)))
 a.route('**/*',lambda r:r.fulfill(path='index.html',content_type='text/html') if r.request.url=='https://test.invalid/' else r.abort())
 a.goto('https://test.invalid/')
 assert not a.locator('#financeNav').is_visible()
 assert not a.evaluate("document.documentElement.classList.contains('ajd-glass-on')")
 a.evaluate("document.body.classList.add('finance-authenticated');financeAuthUser={id:'test'};render()")
 a.add_style_tag(content='.finance-guide-overlay,.finance-auth-gate{display:none!important}')
 a.wait_for_timeout(2100)

 for k in ['expenses','calendar','paymentPlan','esso','his','her','dashboard','more']:
  a.locator('[data-go='+k+']').click(timeout=1200)
  assert a.locator('#financeNav [aria-current]').get_attribute('data-go') == k
 a.keyboard.press('Escape')
 for w in (320,390,820,1280):
  a.set_viewport_size({'width':w,'height':844})
  a.evaluate("financeNavigate(0)")
  a.locator('#homeAddExpense').click()
  assert a.input_value('#expenseDate')[:7]==a.input_value('#monthPicker')
  assert a.input_value('#expenseOwner')=='together'
  for mode in ['Single','Split']:
   a.locator('#expensePay'+mode+'Btn').click()
   assert a.evaluate("""()=>[...document.querySelectorAll('#financeExpenseDialog .finance-guide-scroll,#expenseForm,.expense-payment-split-grid')].every(e=>e.scrollWidth<=e.clientWidth+1)""")
  a.keyboard.press('Escape')
  assert a.evaluate("document.activeElement.id=='homeAddExpense'")
  for k in ('dashboard','expenses','calendar','paymentPlan','esso','allocation','payFour','purchasePlan','settings','todo','owed','profiles'):
   a.evaluate('(k)=>switchMainPage(k)',k)
   a.wait_for_timeout(35)
   issues=a.evaluate("""()=>[...document.querySelectorAll('#financeNav button,header, .container>section,.container>div')].filter(e=>e.offsetWidth && (e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.id||e.textContent.slice(0,16))""")
   if issues: print(w,k,issues,a.evaluate("""()=>[...document.querySelectorAll('#mainDashboardView *')].filter(e=>e.getBoundingClientRect().right>innerWidth-15).map(e=>e.className).slice(0,12)"""))
   if k in ["todo","owed"]: assert a.locator(".finance-shared-heading-tag").inner_text()=="Personal"
   if k=="payFour": assert a.locator("#p4Next").inner_text()=="No plans yet"
   assert not issues
 a.evaluate("switchMainPage('settings')")
 assert a.locator('#ajdGlassEnabled').count()==0
 a.add_init_script("window.events=[];window.financeTabs={postMessage:s=>events.push(JSON.parse(s))}")
 a.goto('https://test.invalid/')
 a.evaluate("document.body.classList.add('finance-authenticated')")
 a.wait_for_timeout(120)
 print('native',a.evaluate("events.slice(-2)"))
 for i in range(5):
  a.evaluate('(i)=>financeNavigate(i)',i)
  a.wait_for_timeout(40)
  assert a.evaluate('events.at(-1).index')==i
 a.evaluate('closeDrawer();document.body.classList.remove("finance-authenticated")')
 a.wait_for_timeout(50)
 assert not a.evaluate('events.at(-1).visible')

 assert not errors,errors
