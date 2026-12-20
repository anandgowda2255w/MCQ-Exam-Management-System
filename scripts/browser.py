import os,base64
from playwright.sync_api import sync_playwright
def capture(page,name):
    page.wait_for_timeout(400)
    data=base64.b64encode(page.screenshot(type='jpeg',quality=76)).decode()
    if os.getenv('CAPTURE_DEMO'):
        for pos in range(0,len(data),4000):
            print('DEMOIMAGE_'+name+' '+data[pos:pos+4000])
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
    page.locator('.drafts article').first.get_by_text('Approve',exact=True).click()
    page.wait_for_function("document.querySelectorAll('.drafts article').length===3")
    page=login('student')
    eid=page.evaluate("""async()=>{const {token}=JSON.parse(localStorage.getItem('session')); const response=await fetch('/api/exams',{headers:{Authorization:'Bearer '+token}});return (await response.json()).find(x=>x.adaptive)._id}""")
    page.goto('http://127.0.0.1:8080/exam/'+eid)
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
    browser.close()
