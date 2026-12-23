import os
from playwright.sync_api import sync_playwright
def capture(page,name):
    page.wait_for_timeout(400)
    if os.getenv('CAPTURE_DEMO'):
        page.screenshot(path=name+'.jpg',type='jpeg',quality=76)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=['--no-sandbox'])
    def login(role):
        page=browser.new_page(viewport={'width':1360,'height':920})
        page.goto('http://127.0.0.1:8080')
        page.fill('#identifier',role+'@demo.invalid')
        page.fill('#password','Practice-225')
        page.locator('button[type=submit]').click()
        page.wait_for_url('**/dashboard')
        return page
    page=login('trainer')
    page.locator('.studio summary').click()
    page.get_by_text('English sample',exact=True).click()
    page.locator('.drafts article').first.wait_for()
    capture(page,'studio')
    def confirm_duplicate(dialog):
        assert dialog.type == 'confirm' and 'similar question' in dialog.message
        dialog.accept()
    page.on('dialog',confirm_duplicate)
    with page.expect_response(lambda r: r.url.endswith('/approve')) as approval:
        page.locator('.drafts article').first.get_by_text('Approve',exact=True).click()
    assert approval.value.status == 201
    page.wait_for_function("document.querySelectorAll('.drafts article').length===3")
    page=login('student')
    eid=page.evaluate("""async()=>{const {token}=JSON.parse(localStorage.getItem('session')); const response=await fetch('/api/exams',{headers:{Authorization:'Bearer '+token}});return (await response.json()).find(x=>x.adaptive)._id}""")
    page.goto('http://127.0.0.1:8080/exam/'+eid)
    page.get_by_text('Start Exam',exact=True).click()
    page.locator('.studio .option-label').first.wait_for()
    page.get_by_text('Exam help',exact=True).click()
    page.locator('.tutor [role=status]').wait_for()
    capture(page,'adaptive')
    for i in range(10):
        page.locator('.studio small').filter(has_text=str(i+1)+' / 10').wait_for()
        page.locator('.studio .option-label').first.click()
    page.get_by_text('Review evidence',exact=True).first.click()
    page.locator('.tutor [role=status]').first.wait_for()
    capture(page,'review')

    # The same exam in two tabs: the first tab never touches the question, but submits first
    api='''async([role,method,path,body])=>{const login=await (await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:role,password:'Practice-225'})})).json();
      const r=await fetch('/api'+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+login.token},body:body?JSON.stringify(body):undefined});return r.json()}'''
    q=page.evaluate(api,['trainer@demo.invalid','POST','/questions',{'question':'Two tabs?','options':['no','yes'],'correctIndex':1,'subject':'CI','topic':'CI','severity':'easy'}])
    exam=page.evaluate(api,['trainer@demo.invalid','POST','/exams',{'title':'Two tabs','practice':True,'questionIds':[q['_id']],'expiryTime':'2099-01-01T00:00:00Z'}])
    page.evaluate(api,['admin','PATCH','/exams/'+exam['_id']+'/approve',None])
    url='http://127.0.0.1:8080/exam/'+exam['_id']
    tabs=browser.new_context(storage_state=page.context.storage_state())
    page=tabs.new_page()
    page.goto(url)
    page.get_by_text('Start Exam',exact=True).click()
    page.get_by_label('B. yes').wait_for()
    second=tabs.new_page()
    second.goto(url)
    second.get_by_label('B. yes').click()
    second.get_by_text('1 of 1 answered · saved').wait_for()
    assert page.get_by_label('B. yes').is_checked(), 'the first tab did not follow'
    page.get_by_text('Submit Exam',exact=True).click()
    page.get_by_text('1/1',exact=True).wait_for()
    browser.close()
