from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(headless=True)
 a=b.new_page(viewport={'width':390,'height':844},service_workers='block',color_scheme='dark',reduced_motion='reduce')
 a.set_default_timeout(2600)
 errors=[]
 a.on('pageerror',lambda e:errors.append(str(e)))
 a.on('dialog',lambda d:d.accept())
 a.route('**/*',lambda r:r.fulfill(path='index.html',content_type='text/html') if r.request.url=='https://test.invalid/' else r.abort())
 def start():
  a.goto('https://test.invalid/')
  a.add_style_tag(content='.finance-guide-overlay,.finance-auth-gate,.ajd-opening{display:none!important}')
  a.evaluate("""()=>{
    document.body.classList.add('finance-authenticated');financeAuthUser={id:'test'};
    supabaseClient.rpc=async (fn,args)=>{
      if(fn==='finance_household_cas')localStorage.mock=JSON.stringify(args.p_payload);
      return {data:{ok:true,revision:1,payload:JSON.parse(localStorage.mock||'{}')}};
    };
    switchMainPage('esso');
  }""")
 start()
 a.click('#epNew')
 a.fill('#epName','December payout')
 a.fill('#epTotal','1250.10')
 for owner,amt,purpose,dest in [('his','250.10','Car repairs','Checking'),('her','400','Tuition','Savings'),('combined','600.01','Rent','Joint checking')]:
  a.click('#epAdd')
  row=a.locator('#epLines fieldset').last
  row.locator('select').select_option(owner)
  row.locator('.epAmount').fill(amt)
  row.locator('.epPurpose').fill(purpose)
  row.locator('.epWhere').fill(dest)
 assert a.is_disabled('#epSave'),a.inner_text('#epBalance')
 row.locator('.epAmount').fill('500')
 assert '$100.00' in a.inner_text('#epBalance')
 for w in [320,390,820,1280]:
  a.set_viewport_size({'width':w,'height':844})
  a.emulate_media(color_scheme='light' if w in (320,1280) else 'dark')
  a.evaluate("ep('Scroll').scrollTop=0")
  a.wait_for_timeout(100)

  assert a.evaluate("ep('Scroll').scrollWidth<=ep('Scroll').clientWidth")
 a.click('#epSave')
 a.wait_for_function("ep('Status').textContent==='Plan saved.'")
 assert a.evaluate("JSON.parse(localStorage.mock).essoPlans[0].totalCents===125010")
 start()
 assert 'Joint checking' in a.inner_text('#epList')
 a.locator('#epDestinations summary').first.click()
 assert a.inner_text('#essoTotalAmount')=='$0.00'
 for w in (1280,390,320):
  a.set_viewport_size({'width':w,'height':844})
  a.emulate_media(color_scheme='dark' if w==390 else 'light')
  a.wait_for_timeout(100)

  assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
 a.click('#epList .btn-secondary')
 a.locator('.epRemove').first.click()
 a.click('#epSave')
 a.wait_for_function("ep('Status').textContent==='Plan saved.'")
 assert '$350.10' in a.inner_text('#epList')
 a.click('#epNew')
 a.fill('#epName','January')
 a.fill('#epTotal','700')
 a.click('#epAdd')
 a.fill('.epAmount','150.25')
 a.fill('.epPurpose','Trip')
 a.select_option('.epOwner','his')
 a.fill('.epWhere',' savings ')
 a.click('#epSave')
 a.wait_for_function("ep('Status').textContent==='Plan saved.'")
 assert a.locator('#epList article').count()==2
 assert '$1,950.10' in a.inner_text('#epAmounts')
 assert '$899.85' in a.inner_text('#epAmounts')
 assert a.locator('#epDestinations details').count()==2
 first=a.locator('#epDestinations summary').first
 assert '$550.25' in first.inner_text()
 first.click()
 assert 'His · January' in a.inner_text('#epDestinations')
 assert 'Hers · December payout' in a.inner_text('#epDestinations')
 a.select_option('#epScope',label='January')
 assert '$549.75' in a.inner_text('#epAmounts')
 assert a.locator('#epDestinations details').count()==1
 a.locator('.epDelete').first.click()
 a.wait_for_function("ep('Status').textContent==='Plan deleted.'")
 assert a.locator('#epList article').count()==1
 assert '$350.10' in a.inner_text('#epAmounts')
 assert '$400.00' in a.inner_text('#epDestinations')
 assert not errors,errors
 print('ESSO passed')
 a.click('.epQuick')
 assert not a.is_visible('#epName')
 assert a.locator('.epWhere').count()==1
 a.fill('.epWhere','Savings')
 a.fill('.epAmount','350.11')
 assert a.is_disabled('#epSave')
 a.fill('.epAmount','200.10')
 a.select_option('.epOwner','his')
 for width in (320,390,820,1280):
  a.set_viewport_size({'width':width,'height':844})
  a.emulate_media(color_scheme='dark' if width==390 else 'light')
  a.wait_for_timeout(90)

  assert a.evaluate("ep('Scroll').scrollWidth<=ep('Scroll').clientWidth")
 a.click('#epSave')
 a.wait_for_function("ep('Status').textContent==='Allocation saved.'")
 start()
 assert '$600.10' in a.inner_text('#epDestinations')
 assert '$150.00' in a.inner_text('#epAmounts')
 a.click('.epQuick')
 a.fill('.epWhere','Checking')
 a.fill('.epAmount','150')
 a.click('#epSave')
 a.wait_for_function("ep('Status').textContent==='Allocation saved.'")
 assert a.is_disabled('.epQuick')
 a.click('#epList .btn-secondary')
 assert a.is_visible('#epName')
 assert a.locator('.epWhere').count()==4
 a.keyboard.press('Escape')
 a.click('#epNew')
 a.fill('#epName','March')
 a.fill('#epTotal','1000')
 a.click('#epSave')
 a.wait_for_function("ep('Status').textContent==='Plan saved.'")
 a.locator('.epQuick').first.click()
 assert '$1,000.00 available' in a.inner_text('#epContext')
 a.fill('.epWhere','Joint savings')
 a.fill('.epAmount','125')
 a.click('#epSave')
 a.wait_for_function("ep('Status').textContent==='Allocation saved.'")
 assert '$875.00' in a.inner_text('#epAmounts')
 assert not errors,errors
 print('Quick allocation passed')
