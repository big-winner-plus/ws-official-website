const text = {
  en: {
    title: 'Create your account', subtitle: 'Register with your phone number.',
    phone: 'Phone number', phonePlaceholder: 'Enter phone number', otpPlaceholder: 'Enter OTP',
    sendOtp: 'Send OTP', username: 'Username', usernamePlaceholder: 'Choose a username',
    password: 'Password', passwordPlaceholder: 'Create a password', confirmPassword: 'Confirm password',
    confirmPlaceholder: 'Confirm your password', register: 'Register', download: 'Download APK',
    noticeTitle: 'Please note', close: 'OK', show: 'Show password', hide: 'Hide password',
    mismatch: 'Passwords do not match.',
    usernameRule: 'Use 6–16 letters (A–Z) for your username.',
    passwordRule: 'Use 6–16 letters and numbers, including at least one of each.',
    otpSent: 'OTP sent. Please check your phone.', sending: 'Sending…', registering: 'Registering…',
    networkError: 'Unable to connect. Please check your connection and try again.',
    serviceError: 'The request failed. Please try again.', downloadError: 'The APK download link is unavailable. Please try again.',
    successTitle: 'Registration successful', successSubtitle: 'Your account is ready. Download the app to log in.',
    continueRegister: 'Continue register'
  },
  hi: {
    title: 'अपना खाता बनाएं', subtitle: 'अपने फ़ोन नंबर से रजिस्टर करें।',
    phone: 'फ़ोन नंबर', phonePlaceholder: 'फ़ोन नंबर दर्ज करें', otpPlaceholder: 'OTP दर्ज करें',
    sendOtp: 'OTP भेजें', username: 'यूज़रनेम', usernamePlaceholder: 'यूज़रनेम चुनें',
    password: 'पासवर्ड', passwordPlaceholder: 'पासवर्ड बनाएं', confirmPassword: 'पासवर्ड की पुष्टि करें',
    confirmPlaceholder: 'पासवर्ड दोबारा दर्ज करें', register: 'रजिस्टर करें', download: 'APK डाउनलोड करें',
    noticeTitle: 'कृपया ध्यान दें', close: 'ठीक है', show: 'पासवर्ड दिखाएं', hide: 'पासवर्ड छिपाएं',
    mismatch: 'पासवर्ड मेल नहीं खाते।',
    usernameRule: 'यूज़रनेम में 6–16 अंग्रेज़ी अक्षर (A–Z) रखें।',
    passwordRule: '6–16 अक्षर और अंक रखें, दोनों में से कम से कम एक होना चाहिए।',
    otpSent: 'OTP भेज दिया गया है। अपना फ़ोन देखें।', sending: 'भेज रहे हैं…', registering: 'रजिस्टर हो रहा है…',
    networkError: 'कनेक्ट नहीं हो सका। अपना कनेक्शन जांचें और दोबारा कोशिश करें।',
    serviceError: 'अनुरोध विफल हुआ। दोबारा कोशिश करें।', downloadError: 'APK डाउनलोड लिंक उपलब्ध नहीं है। दोबारा कोशिश करें।',
    successTitle: 'रजिस्ट्रेशन सफल', successSubtitle: 'आपका खाता तैयार है। लॉग इन करने के लिए ऐप डाउनलोड करें।',
    continueRegister: 'नया रजिस्ट्रेशन करें'
  }
};
const form = document.querySelector('#register-form');
const phone = document.querySelector('#phone');
const password = document.querySelector('#password');
const confirmation = document.querySelector('#confirm-password');
const notice = document.querySelector('#notice');
const apiBase = 'https://register.hnqzy.top/income-api/';
const query = new URLSearchParams(location.search);
const referral = Object.fromEntries(['inviteCode', 'logo', 'ch'].map(key => [key, query.get(key) || '']));
const sendButton = document.querySelector('#send-otp');
const registerButton = document.querySelector('.register');
const downloadButton = document.querySelector('#download-apk');
let language = query.get('lang') === 'hi' ? 'hi' : 'en';
let sending = false;
let registering = false;
let cooldownUntil = 0;
let cooldownTimer;
let downloadLink = '';
let downloadRequest;

function safeDownloadUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}
try { downloadLink = safeDownloadUrl(localStorage.getItem('bigWinnerApkDown')); } catch {}

async function post(endpoint, values = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(apiBase + endpoint, {
      method: 'POST', body: new URLSearchParams(values), credentials: 'omit', signal: controller.signal
    });
    if (!response.ok) throw new Error(text[language].networkError);
    let data;
    try { data = await response.json(); } catch { throw new Error(text[language].serviceError); }
    if (!data || String(data.status) !== '200') {
      throw new Error(typeof data?.message === 'string' && data.message.trim() ? data.message : text[language].serviceError);
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError' || error instanceof TypeError) throw new Error(text[language].networkError);
    throw error;
  } finally { clearTimeout(timeout); }
}

function saveDownloadLink(value) {
  const valid = safeDownloadUrl(value);
  if (!valid) return;
  downloadLink = valid;
  try { localStorage.setItem('bigWinnerApkDown', valid); } catch {}
}

function loadDownloadLink() {
  if (!downloadRequest) {
    downloadRequest = post('Login/getDownloadLink')
      .then(data => saveDownloadLink(data.dataList?.downloadLink))
      .catch(() => {})
      .finally(() => { downloadRequest = undefined; });
  }
  return downloadRequest;
}

function showNotice(message) {
  document.querySelector('#notice-message').textContent = message;
  if (!notice.open) notice.showModal();
}

function updateButtons() {
  if (sendButton) {
    const seconds = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
    sendButton.disabled = sending || seconds > 0;
    sendButton.textContent = sending ? text[language].sending : seconds ? `${seconds}s` : text[language].sendOtp;
    sendButton.setAttribute('aria-busy', String(sending));
    if (!seconds) clearInterval(cooldownTimer);
  }
  if (registerButton) {
    registerButton.disabled = registering;
    registerButton.textContent = text[language][registering ? 'registering' : 'register'];
    registerButton.setAttribute('aria-busy', String(registering));
  }
}

function validateConfirmation() {
  if (!form) return;
  confirmation.setCustomValidity(confirmation.value && confirmation.value !== password.value ? text[language].mismatch : '');
}
function validateRules() {
  if (!form) return;
  const username = document.querySelector('#username');
  username.setCustomValidity(username.value && !/^[a-zA-Z]{6,16}$/.test(username.value) ? text[language].usernameRule : '');
  password.setCustomValidity(password.value && !/^(?=.*[a-zA-Z])(?=.*\d)[a-zA-Z\d]{6,16}$/.test(password.value) ? text[language].passwordRule : '');
  validateConfirmation();
}
document.querySelectorAll('.eye').forEach(button => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(visible));
    button.setAttribute('aria-label', text[language][visible ? 'hide' : 'show']);
  });
});
document.querySelectorAll('[data-lang]').forEach(button => {
  button.addEventListener('click', () => {
    language = button.dataset.lang;
    document.documentElement.lang = language;
    document.title = `${text[language][form ? 'title' : 'successTitle']} · BIG WINNER`;
    document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = text[language][node.dataset.copy]; });
    document.querySelectorAll('[data-placeholder]').forEach(node => { node.placeholder = text[language][node.dataset.placeholder]; });
    document.querySelectorAll('[data-lang]').forEach(node => { node.setAttribute('aria-pressed', String(node.dataset.lang === language)); });
    document.querySelectorAll('.eye').forEach(node => { node.setAttribute('aria-label', text[language][node.getAttribute('aria-pressed') === 'true' ? 'hide' : 'show']); });
    phone?.setAttribute('aria-label', `${text[language].phone}, +91`);
    validateRules();
    updateButtons();
  });
});
form?.addEventListener('input', validateRules);
sendButton?.addEventListener('click', async () => {
  if (sending || Date.now() < cooldownUntil || !phone.reportValidity()) return;
  sending = true;
  updateButtons();
  try {
    await post('Login/getOtp', { phone: phone.value.trim() });
    cooldownUntil = Date.now() + 60000;
    cooldownTimer = setInterval(updateButtons, 1000);
    showNotice(text[language].otpSent);
  } catch (error) { showNotice(error.message); }
  finally { sending = false; updateButtons(); }
});
form?.addEventListener('submit', async event => {
  event.preventDefault();
  validateRules();
  if (registering || !form.reportValidity()) return;
  registering = true;
  updateButtons();
  try {
    const data = await post('Login/register', {
      phone: phone.value.trim(), password: password.value,
      account: document.querySelector('#username').value.trim(),
      otp: document.querySelector('#otp').value.trim(), ...referral
    });
    saveDownloadLink(data.dataList?.downloadLink);
    const nextQuery = new URLSearchParams(referral);
    if (language === 'hi') nextQuery.set('lang', 'hi');
    location.replace(`./success.html?${nextQuery}`);
  } catch (error) { showNotice(error.message); }
  finally { registering = false; updateButtons(); }
});
downloadButton.addEventListener('click', async () => {
  if (downloadButton.disabled) return;
  downloadButton.disabled = true;
  downloadButton.setAttribute('aria-busy', 'true');
  try {
    if (!downloadLink) await loadDownloadLink();
    if (downloadLink) location.assign(downloadLink);
    else showNotice(text[language].downloadError);
  } finally {
    downloadButton.disabled = false;
    downloadButton.setAttribute('aria-busy', 'false');
  }
});
const continueRegister = document.querySelector('#continue-register');
if (continueRegister) {
  continueRegister.addEventListener('click', () => {
    const nextQuery = new URLSearchParams(referral);
    if (language === 'hi') nextQuery.set('lang', 'hi');
    location.replace(`./index.html?${nextQuery}`);
  });
}
document.querySelector(`[data-lang="${language}"]`).click();
loadDownloadLink();
