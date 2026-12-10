const form = document.querySelector('#fault-form');
const vehicle = document.querySelector('#vehicle');
const faultCode = document.querySelector('#fault-code');
const description = document.querySelector('#description');
const characterCount = document.querySelector('#character-count');
const exampleFeedback = document.querySelector('#example-feedback');
const exampleButtons = document.querySelectorAll('[data-example]');
const saveCheck = document.querySelector('#save-check');
const clearForm = document.querySelector('#clear-form');
const submitButton = document.querySelector('#submit-button');
const submitLabel = document.querySelector('#submit-label');
const emptyResult = document.querySelector('#empty-result');
const resultContent = document.querySelector('#result-content');
const reportActions = document.querySelector('#report-actions');
const reportFeedback = document.querySelector('#report-feedback');
const historyContent = document.querySelector('#history-content');
const historyFeedback = document.querySelector('#history-feedback');
const serverStatus = document.querySelector('#server-status');
const serverLabel = document.querySelector('#server-label');
const historyKey = 'leydiag-bs6-reports-v1';
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

let activeReport = null;

const serverLabels = {
  ready: 'Local model ready',
  loading: 'Local model loading',
  offline: 'Local model offline',
};

const urgencyLabels = {
  low: 'Low urgency',
  medium: 'Moderate urgency',
  high: 'High urgency',
  stop_engine: 'Stop engine',
};

const otherResults = {
  unknown_code: [
    'Fault code not recognized',
    'Check the code and the selected vehicle or engine profile on your scanner. You can also add the dashboard warning or symptoms and try again.',
  ],
  unsupported: [
    'This issue is outside the tool’s scope',
    'Enter a fault code, warning, or symptom for an Ashok Leyland BS6 vehicle.',
  ],
  refuse_tamper: [
    'Emissions bypass request declined',
    'Enter the fault code or warning that led to this request to get troubleshooting guidance.',
  ],
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function isReportResult(result) {
  if (!result || typeof result.status !== 'string') return false;
  if (Object.hasOwn(otherResults, result.status)) return true;
  return result.status === 'diagnose'
    && typeof result.system === 'string'
    && typeof result.code === 'string'
    && typeof result.safe_to_drive === 'boolean'
    && Object.hasOwn(urgencyLabels, result.severity)
    && Array.isArray(result.steps)
    && result.steps.every((step) => typeof step === 'string');
}

function showMessage(title, message, tone = 'neutral') {
  const card = element('div', '', 'result-message');
  card.dataset.tone = tone;
  card.append(element('h3', title), element('p', message));
  resultContent.replaceChildren(card);
}

function driveGuidance(result) {
  if (result.severity === 'stop_engine') return ['Pull over safely and stop the engine.'];
  if (!result.safe_to_drive) return ['The model advises against continuing to drive.'];
  return ['Driving safety needs confirmation.', 'Have a qualified technician confirm whether you can continue.'];
}

function renderDiagnosis(result) {
  const summary = element('div', '', 'result-summary');
  const system = element('div');
  system.append(element('h3', result.system));
  if (result.code) system.append(element('p', 'Fault code ' + result.code, 'fault-code'));

  const urgency = element('span', urgencyLabels[result.severity], 'urgency');
  urgency.dataset.level = result.severity;
  summary.append(system, urgency);

  const [guidanceTitle, guidanceDetail] = driveGuidance(result);
  const guidance = element('div', '', 'drive-guidance');
  guidance.dataset.stop = String(!result.safe_to_drive || result.severity === 'stop_engine');
  guidance.append(element('strong', guidanceTitle));
  if (guidanceDetail) guidance.append(element('span', guidanceDetail));

  const checks = element('div', '', 'checks');
  checks.append(element('h4', 'Suggested checks'));
  if (result.steps.length) {
    const steps = element('ol');
    for (const step of result.steps) steps.append(element('li', step));
    checks.append(steps);
  } else {
    checks.append(element('p', 'Share the fault code and symptoms with a qualified technician for the next checks.'));
  }

  resultContent.replaceChildren(summary, guidance, checks);
}

function clearReport() {
  activeReport = null;
  reportActions.hidden = true;
  reportFeedback.textContent = '';
  resultContent.replaceChildren(emptyResult.content.cloneNode(true));
}

function showReport(report) {
  activeReport = report;
  reportFeedback.textContent = '';
  reportActions.hidden = false;
  if (report.result.status === 'diagnose') {
    renderDiagnosis(report.result);
  } else {
    showMessage(...otherResults[report.result.status]);
  }
}

function reportText(report) {
  const { input, result, createdAt } = report;
  const lines = ['LeyDiag BS6 diagnostic report', dateFormat.format(new Date(createdAt))];
  if (input.vehicle) lines.push('Truck model: ' + input.vehicle);
  if (input.code) lines.push('Entered fault code: ' + input.code);
  if (input.symptoms) lines.push('Reported symptoms: ' + input.symptoms);
  lines.push('');
  if (result.status === 'diagnose') {
    lines.push('Likely system: ' + result.system);
    if (result.code) lines.push('Model fault code: ' + result.code);
    lines.push('Urgency: ' + urgencyLabels[result.severity], ...driveGuidance(result));
    if (result.steps.length) {
      lines.push('', 'Suggested checks', ...result.steps.map((step, index) => (index + 1) + '. ' + step));
    } else {
      lines.push('Share the fault code and symptoms with a qualified technician for the next checks.');
    }
  } else {
    lines.push(...otherResults[result.status]);
  }
  lines.push('', 'Preliminary guidance. Have a qualified technician confirm the fault and any repair.');
  return lines.join('\n') + '\n';
}

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(historyKey) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((report) => report
      && typeof report.id === 'string'
      && Number.isFinite(Date.parse(report.createdAt))
      && report.input
      && ['vehicle', 'code', 'symptoms'].every((key) => typeof report.input[key] === 'string')
      && isReportResult(report.result)).slice(0, 10);
  } catch {
    return [];
  }
}

function writeHistory(reports) {
  localStorage.setItem(historyKey, JSON.stringify(reports.slice(0, 10)));
}

function renderHistory() {
  const reports = readHistory();
  if (!reports.length) {
    historyContent.replaceChildren(element('p', 'Saved reports will appear here after a fault check.', 'history-empty'));
    return;
  }

  const list = element('ul', '', 'history-list');
  for (const report of reports) {
    const { input, result, createdAt } = report;
    const title = result.status === 'diagnose' ? result.system : otherResults[result.status][0];
    const context = [input.vehicle, input.code || result.code, dateFormat.format(new Date(createdAt))]
      .filter(Boolean).join(' · ');
    const info = element('div', '', 'history-info');
    info.append(element('strong', title, 'history-title'), element('span', context, 'history-details'));

    const view = element('button', 'View report', 'secondary-button');
    view.type = 'button';
    view.dataset.openReport = '';
    view.disabled = submitButton.disabled;
    view.setAttribute('aria-label', 'View report for ' + title);
    view.addEventListener('click', () => {
      showReport(report);
      resultContent.focus();
    });

    const remove = element('button', 'Remove', 'quiet-button');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remove report for ' + title);
    remove.addEventListener('click', () => {
      try {
        writeHistory(readHistory().filter((item) => item.id !== report.id));
        renderHistory();
        document.querySelector('#recent-checks').focus();
        historyFeedback.textContent = 'Report removed from recent checks.';
      } catch {
        historyFeedback.textContent = 'This browser could not update the saved reports.';
      }
    });

    const actions = element('div', '', 'history-actions');
    actions.append(view, remove);
    const item = element('li');
    item.append(info, actions);
    list.append(item);
  }
  historyContent.replaceChildren(list);
}

function updateDescription() {
  characterCount.textContent = description.value.length + ' / ' + description.maxLength;
  description.setCustomValidity('');
}

function setBusy(busy) {
  submitButton.disabled = busy;
  clearForm.disabled = busy;
  saveCheck.disabled = busy;
  for (const field of [vehicle, faultCode, description]) field.readOnly = busy;
  for (const button of exampleButtons) button.disabled = busy;
  for (const button of historyContent.querySelectorAll('[data-open-report]')) button.disabled = busy;
  submitLabel.textContent = busy ? 'Checking fault…' : 'Check fault';
}

async function refreshServerStatus() {
  let state = 'offline';
  try {
    const response = await fetch('/api/status', { cache: 'no-store' });
    if (response.ok) {
      const { status } = await response.json();
      if (Object.hasOwn(serverLabels, status)) state = status;
    }
  } catch {
    // The page can still show reports saved in this browser.
  }
  if (serverStatus.dataset.state !== state) {
    serverStatus.dataset.state = state;
    serverLabel.textContent = serverLabels[state];
  }
}

description.addEventListener('input', updateDescription);
faultCode.addEventListener('input', () => description.setCustomValidity(''));

for (const button of exampleButtons) {
  button.addEventListener('click', () => {
    const current = description.value.trim();
    const example = button.dataset.example;
    if (current.includes(example)) {
      exampleFeedback.textContent = 'This symptom is already in the description.';
    } else {
      const combined = current ? current + '\n' + example : example;
      if (combined.length > description.maxLength) {
        exampleFeedback.textContent = 'There is not enough space to add this symptom.';
      } else {
        description.value = combined;
        updateDescription();
        exampleFeedback.textContent = button.textContent + ' added to your description.';
      }
    }
    description.focus();
    description.setSelectionRange(description.value.length, description.value.length);
  });
}

form.addEventListener('reset', (event) => {
  event.preventDefault();
  for (const field of [vehicle, faultCode, description]) field.value = '';
  updateDescription();
  clearReport();
  vehicle.focus();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  const input = {
    vehicle: vehicle.value.trim(),
    code: faultCode.value.trim(),
    symptoms: description.value.trim(),
  };
  if (!input.code && !input.symptoms) {
    description.setCustomValidity('Enter a fault code or describe what you noticed.');
    description.reportValidity();
    return;
  }

  const fault = [
    input.vehicle ? 'Truck: Ashok Leyland BS6 ' + input.vehicle : '',
    input.code ? 'Fault code: ' + input.code : '',
    input.symptoms,
  ].filter(Boolean).join('\n');
  const shouldSave = saveCheck.checked;

  setBusy(true);
  clearReport();
  showMessage('Checking the fault…', 'The local model may take a moment to respond.');

  try {
    const response = await fetch('/api/diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: fault }),
    });
    const result = await response.json();
    if (!response.ok) {
      showMessage('Couldn’t check this fault', result.error || 'Try again in a moment.', 'error');
    } else if (isReportResult(result)) {
      const report = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), input, result };
      showReport(report);
      if (shouldSave) {
        try {
          writeHistory([report, ...readHistory()]);
          renderHistory();
          historyFeedback.textContent = '';
        } catch {
          reportFeedback.textContent = 'This browser could not save the report. You can still download it.';
        }
      }
    } else {
      showMessage('Couldn’t read the result', 'Try again with the exact fault code or dashboard warning.', 'error');
    }
  } catch {
    showMessage('Connection interrupted', 'Make sure the LeyDiag web app is running and try again.', 'error');
  } finally {
    setBusy(false);
    if (document.activeElement === document.body || document.activeElement === submitButton) {
      resultContent.focus();
    }
    void refreshServerStatus();
  }
});

document.querySelector('#copy-report').addEventListener('click', async () => {
  if (!activeReport) return;
  try {
    await navigator.clipboard.writeText(reportText(activeReport));
    reportFeedback.textContent = 'Summary copied.';
  } catch {
    reportFeedback.textContent = 'Copy is unavailable. You can download the report instead.';
  }
});

document.querySelector('#download-report').addEventListener('click', () => {
  if (!activeReport) return;
  const file = new Blob([reportText(activeReport)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = element('a');
  link.href = url;
  link.download = 'leydiag-report-' + activeReport.createdAt.slice(0, 10) + '.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  reportFeedback.textContent = 'Report download started.';
});

window.addEventListener('storage', (event) => {
  if (event.key === historyKey || event.key === null) renderHistory();
});

clearReport();
updateDescription();
renderHistory();
void refreshServerStatus();
setInterval(() => {
  if (!document.hidden) void refreshServerStatus();
}, 15000);
