import { initViewer } from './viewer.js';

initViewer(document.querySelector('#viewer'));

const menu = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#nav-links');
menu.hidden = false;
menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') === 'false'));
});
navigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || menu.getAttribute('aria-expanded') !== 'true') return;
  menu.setAttribute('aria-expanded', 'false');
  menu.focus();
});

const form = document.querySelector('[data-order-form]');
const packageInputs = [...form.elements.package];
const prices = { 基础档: 3000, 标准档: 5000, 高级档: 8000 };
const unitsInputs = document.querySelectorAll('[data-units]');
const steppers = document.querySelectorAll('[data-unit-step]');
const selectedPackage = () => form.elements.package.value;
const currency = new Intl.NumberFormat('zh-CN');
const price = (amount) => '¥' + currency.format(amount);
let units = 1;

function updateQuote(editing) {
  for (const input of unitsInputs) {
    if (input !== editing) input.value = units;
  }
  for (const button of steppers) {
    button.disabled = Number(button.dataset.unitStep) < 0 ? units <= 1 : units >= 50;
  }
  for (const card of document.querySelectorAll('[data-plan]')) {
    card.querySelector('[data-total]').value = price(prices[card.dataset.plan] * units);
  }
  const plan = selectedPackage();
  document.querySelector('[data-order-quote]').value = [plan, units + ' 套', '参考总价 ' + price(prices[plan] * units)].join(' · ');
}

for (const input of unitsInputs) {
  const reflect = () => {
    units = Math.min(50, Math.max(1, Math.trunc(input.valueAsNumber) || 1));
    updateQuote(input);
  };
  input.addEventListener('input', reflect);
  input.addEventListener('change', () => {
    reflect();
    input.value = units;
  });
}
for (const button of steppers) {
  button.addEventListener('click', () => {
    units += Number(button.dataset.unitStep);
    updateQuote();
  });
}
for (const input of packageInputs) input.addEventListener('change', () => updateQuote());
for (const link of document.querySelectorAll('[data-package]')) {
  link.addEventListener('click', () => {
    form.elements.package.value = link.dataset.package;
    updateQuote();
    if (!form.hidden) {
      requestAnimationFrame(() => packageInputs.find((item) => item.checked)?.focus({ preventScroll: true }));
    }
  });
}

const upload = form.querySelector('[data-upload]');
const fileInput = form.elements.planFile;
const fileRow = form.querySelector('[data-file-row]');
const uploadError = document.querySelector('#upload-error');
const submitError = form.querySelector('[data-submit-error]');
const submit = form.querySelector('[type="submit"]');
const success = document.querySelector('[data-success]');
let file;
let sending = false;

function updateFile(nextFile) {
  file = nextFile;
  uploadError.textContent = '';
  if (file && !/\.(jpe?g|png|pdf)$/i.test(file.name)) {
    uploadError.textContent = '请选择 JPG、PNG 或 PDF 文件。';
  } else if (file && (!file.size || file.size > 10 * 1024 * 1024)) {
    uploadError.textContent = '请选择大于 0 KB、且不超过 10 MB 的文件。';
  }
  fileInput.setAttribute('aria-invalid', String(Boolean(uploadError.textContent)));
  fileRow.hidden = !file;
  fileRow.querySelector('[data-file-name]').textContent = file?.name ?? '';
}

fileInput.addEventListener('change', () => updateFile(fileInput.files[0]));
upload.addEventListener('dragover', (event) => {
  event.preventDefault();
  upload.classList.add('is-dragging');
});
upload.addEventListener('dragleave', (event) => {
  if (!upload.contains(event.relatedTarget)) upload.classList.remove('is-dragging');
});
upload.addEventListener('drop', (event) => {
  event.preventDefault();
  upload.classList.remove('is-dragging');
  if (event.dataTransfer.files.length) {
    fileInput.value = '';
    updateFile(event.dataTransfer.files[0]);
  }
});
form.querySelector('[data-remove-file]').addEventListener('click', () => {
  fileInput.value = '';
  updateFile();
  fileInput.focus();
});

const requiredFields = [
  [form.elements.name, document.querySelector('#name-error'), '请填写称呼，方便我们联系你。'],
  [form.elements.contact, document.querySelector('#contact-error'), '请留下手机号或微信号。'],
];
for (const [field, error] of requiredFields) {
  field.addEventListener('input', () => {
    error.textContent = '';
    field.removeAttribute('aria-invalid');
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return;
  submitError.textContent = '';
  let firstInvalid;
  for (const [field, error, message] of requiredFields) {
    const invalid = !field.value.trim();
    field.setAttribute('aria-invalid', String(invalid));
    error.textContent = invalid ? message : '';
    if (invalid) firstInvalid ??= field;
  }
  if (uploadError.textContent || firstInvalid) {
    (uploadError.textContent ? fileInput : firstInvalid).focus();
    return;
  }

  const body = new FormData(form);
  body.set('units', units);
  if (file) body.set('planFile', file);
  else body.delete('planFile');
  const rows = [
    ['套餐', body.get('package') + ' · ' + units + ' 套'],
    ['称呼', body.get('name').trim()],
    ['联系方式', body.get('contact').trim()],
    ['户型图', file?.name ?? '未上传'],
    ['楼盘 / 备注', body.get('note').trim() || '—'],
  ];

  sending = true;
  submit.disabled = true;
  submit.textContent = '正在提交…';
  form.setAttribute('aria-busy', 'true');
  try {
    const response = await fetch(form.action, { method: 'POST', body });
    if (!response.ok) throw new Error('Lead submission failed');
    const summary = success.querySelector('[data-summary]');
    summary.replaceChildren(...rows.map(([label, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      return row;
    }));
    form.hidden = true;
    success.hidden = false;
    success.focus();
  } catch {
    submitError.textContent = '提交暂时失败，已保留填写内容，请稍后重试。';
  } finally {
    sending = false;
    submit.disabled = false;
    submit.textContent = '立即提交需求';
    form.removeAttribute('aria-busy');
  }
});

success.querySelector('[data-again]').addEventListener('click', () => {
  form.reset();
  units = 1;
  updateFile();
  updateQuote();
  success.hidden = true;
  form.hidden = false;
  packageInputs.find((item) => item.checked).focus();
});

updateQuote();
