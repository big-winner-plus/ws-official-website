const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: ['E:/web/BIG-WINNNER'] }));
const base = 'http://localhost:8787';
const apk = 'https://download.example.test/BigPay.apk';

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 430, height: 860 } });
    const errors = [], requests = [];
    let otpMode = 'success', registrationMode = 'failure', downloadMode = 'success', releaseRegister;
    await context.route('https://register.hnqzy.top/income-api/**', async route => {
      const request = route.request();
      const endpoint = new URL(request.url()).pathname.split('/').pop();
      const values = Object.fromEntries(new URLSearchParams(request.postData() || ''));
      requests.push({ endpoint, values });
      assert.equal(request.method(), 'POST');
      assert.match(request.headers()['content-type'], /^application\/x-www-form-urlencoded/);
      let data;
      if (endpoint === 'getDownloadLink') {
        data = { status: '200', dataList: { downloadLink: downloadMode === 'success' ? apk : 'javascript:alert(1)' } };
      } else if (endpoint === 'getOtp') {
        assert.deepEqual(values, { phone: '9876543210' });
        if (otpMode === 'network') return route.abort('failed');
        data = otpMode === 'success' ? { status: '200' } : { status: '400', message: 'OTP request rejected' };
      } else if (endpoint === 'register') {
        if (registrationMode === 'hold') await new Promise(resolve => { releaseRegister = resolve; });
        data = registrationMode === 'success' ? { status: 200, dataList: { downloadLink: apk } } : { status: '400', message: 'Wrong OTP' };
      } else throw new Error(`Unexpected endpoint: ${endpoint}`);
      await route.fulfill({ json: data });
    });
    await context.route(apk, route => route.fulfill({
      contentType: 'application/vnd.android.package-archive', headers: { 'Content-Disposition': 'attachment; filename=BigPay.apk' }, body: 'mock apk'
    }));
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const closeNotice = async () => page.locator('#notice button').click();
    const noticeText = async () => {
      await page.waitForFunction(() => document.querySelector('#notice').open);
      return page.locator('#notice-message').innerText();
    };
    await page.goto(`${base}/?inviteCode=ABC%2B123&logo=1&ch=channel%26test`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(await page.locator('.register-card').boundingBox(), { x: 15, y: 98, width: 405, height: 704 });
    assert(await page.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0)));
    await page.screenshot({ path: `${__dirname}/preview.png`, fullPage: true });
    await page.locator('#phone').fill('123');
    await page.locator('#send-otp').click();
    assert.equal(requests.filter(request => request.endpoint === 'getOtp').length, 0);
    await page.locator('#phone').fill('9876543210');
    otpMode = 'failure';
    await page.locator('#send-otp').click();
    assert.equal(await noticeText(), 'OTP request rejected');
    assert(await page.locator('#send-otp').isEnabled());
    await closeNotice();
    otpMode = 'network';
    await page.locator('#send-otp').click();
    assert.match(await noticeText(), /Unable to connect/);
    assert(await page.locator('#send-otp').isEnabled());
    await closeNotice();
    otpMode = 'success';
    await page.clock.install();
    await page.locator('#send-otp').click();
    assert.match(await noticeText(), /OTP sent/);
    assert(await page.locator('#send-otp').isDisabled());
    await closeNotice();
    await page.clock.fastForward(61000);
    assert(await page.locator('#send-otp').isEnabled());
    assert.equal(await page.locator('#send-otp').innerText(), 'Send OTP');
    await page.locator('#otp').fill('123456');
    await page.locator('#username').fill('abc123');
    assert.equal(await page.locator('#username').evaluate(input => input.checkValidity()), false);
    await page.locator('#username').fill('previewuser');
    await page.locator('#password').fill('onlyletters');
    assert.equal(await page.locator('#password').evaluate(input => input.checkValidity()), false);
    await page.locator('#password').fill('Preview123');
    await page.locator('.eye').first().click();
    assert.equal(await page.locator('#password').getAttribute('type'), 'text');
    await page.locator('.eye').first().click();
    assert.equal(await page.locator('#password').getAttribute('type'), 'password');
    await page.locator('#confirm-password').fill('different');
    assert.equal(await page.locator('#confirm-password').evaluate(input => input.checkValidity()), false);
    await page.locator('#confirm-password').fill('Preview123');
    await page.locator('.register').click();
    assert.equal(await noticeText(), 'Wrong OTP');
    assert(await page.locator('.register').isEnabled());
    assert.deepEqual(requests.find(request => request.endpoint === 'register').values, {
      phone: '9876543210', password: 'Preview123', account: 'previewuser', otp: '123456', inviteCode: 'ABC+123', logo: '1', ch: 'channel&test'
    });
    await closeNotice();
    await page.locator('[data-lang=hi]').click();
    assert.equal(await page.locator('#page-title').innerText(), 'अपना खाता बनाएं');
    await page.locator('[data-lang=en]').click();
    const downloadEvent = page.waitForEvent('download');
    await page.locator('#download-apk').click();
    await (await downloadEvent).cancel();
    await page.setViewportSize({ width: 1440, height: 960 });
    assert.equal((await page.locator('.page').boundingBox()).x, 505);
    await page.screenshot({ path: `${__dirname}/preview-desktop.png`, fullPage: true });
    registrationMode = 'hold';
    await page.locator('.register').click();
    await page.waitForFunction(() => document.querySelector('.register').disabled);
    while (!releaseRegister) await new Promise(resolve => setTimeout(resolve, 10));
    const count = requests.filter(request => request.endpoint === 'register').length;
    await page.locator('#register-form').evaluate(form => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    assert.equal(requests.filter(request => request.endpoint === 'register').length, count);
    registrationMode = 'success';
    releaseRegister();
    await page.waitForURL('**/success.html?**');
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('#page-title').innerText(), 'Registration successful');
    assert.deepEqual(Object.fromEntries(new URL(page.url()).searchParams), { inviteCode: 'ABC+123', logo: '1', ch: 'channel&test' });
    assert.equal(await page.evaluate(() => localStorage.getItem('bigWinnerApkDown')), apk);
    await page.locator('#continue-register').click();
    await page.waitForURL('**/index.html?**');
    assert.equal(new URL(page.url()).searchParams.get('inviteCode'), 'ABC+123');
    downloadMode = 'unsafe';
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#download-apk').click();
    assert.match(await noticeText(), /download link is unavailable/);
    assert.equal(await page.evaluate(() => localStorage.getItem('bigWinnerApkDown')), null);
    const mobile = await context.newPage();
    await mobile.setViewportSize({ width: 390, height: 844 });
    await mobile.goto(base, { waitUntil: 'networkidle' });
    assert.equal(await mobile.locator('.page').evaluate(node => node.offsetWidth), 430);
    assert.deepEqual(errors, []);
    console.log('PASS: API/form payloads, referrals, legacy validation, OTP success/failure/network retry and 60s cooldown, duplicate submission, registration failure/success redirect, download/cache/unsafe URL rejection, languages, unchanged geometry. All write requests mocked; no SMS or accounts created.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
