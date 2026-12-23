from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(headless=True)
 a=b.new_page(viewport={'width':390,'height':844},service_workers='block',color_scheme='dark')
 a.set_default_timeout(4000)
 errors=[]
 a.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  if r.request.url=='https://test.invalid/':return r.fulfill(path='index.html',content_type='text/html')
  if 'supabase-js' in r.request.url:return r.fulfill(content_type='application/javascript',body="""window.supabase={createClient:()=>({auth:{onAuthStateChange:f=>window.change=f,getUser:()=>new Promise(resolve=>window.resume=resolve)}})}""")
  return r.abort()
 a.route('**/*',route)
 a.goto('https://test.invalid/')
 a.wait_for_timeout(800)

 assert a.is_visible('#financeLaunch')
 assert not a.is_visible('#financeAuthGate')
 a.evaluate("resume({data:{user:null}})")
 a.wait_for_selector('#financeLaunch',state='hidden')
 assert a.is_visible('#financeAuthGate')
 a.emulate_media(color_scheme='light',reduced_motion='reduce')
 a.goto('https://test.invalid/')
 a.evaluate("""()=>{
    financeLoadProfile=async()=>{};recoverFinanceMirror=async()=>{};
    syncFromCloud=()=>new Promise(resolve=>window.completeSync=resolve);
    financeLoadTodos=financeLoadOwed=async()=>{};
    financeMaybeShowTodoReminder=financeMaybeShowOwedReminder=()=>{};
    resume({data:{user:{id:'test',email:'test@example.invalid'}}});
 }""")
 a.wait_for_function('!!window.completeSync')

 assert a.is_visible('#financeLaunch')
 a.evaluate('completeSync(false)')
 a.wait_for_selector('#financeLaunch',state='hidden')
 a.add_style_tag(content='.finance-guide-overlay{display:none!important}')
 for w in [320,390,820,1280]:
  a.set_viewport_size({'width':w,'height':844})
  for page in ['dashboard','esso','expenses','calendar','allocation','todo','profiles','owed','payFour','purchasePlan','paymentPlan','settings']:
   a.evaluate("(v)=>switchMainPage(v)",page)
   assert not a.locator('.container>.actions').count()
   assert a.is_visible('#exportBtn')==(page=='settings')
   assert a.is_visible('#financePageTools')==(page=='settings')
  assert a.input_value('#financePrintView')=='paymentPlan'
  a.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
  a.wait_for_timeout(130)

  assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
 a.evaluate("window.print=()=>window.printed=true")
 a.click('#financePageTools button:text("Print")')
 assert a.evaluate('window.printed') and a.is_visible('#mainPaymentPlanView')
 a.evaluate("switchMainPage('settings')")
 with a.expect_download() as dl:a.click('#exportBtn')
 assert 'json' in dl.value.suggested_filename
 assert not errors,errors
 print('launch, settings, printing, backup passed')
