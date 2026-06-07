(function () {
  'use strict';

  const newUserInput = document.getElementById('new-user');
  const addBtn = document.getElementById('add-btn');
  const blockedList = document.getElementById('blocked-list');
  const emptyMsg = document.getElementById('empty-msg');
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  const aiSection = document.getElementById('ai-section');
  const aiBackendSelect = document.getElementById('ai-backend');
  const apiKeySection = document.getElementById('api-key-section');
  const apiKeyInput = document.getElementById('api-key');
  const saveKeyBtn = document.getElementById('save-key-btn');
  const keySavedMsg = document.getElementById('key-saved-msg');

  let blockedUsers = [];

  function renderList() {
    blockedList.innerHTML = '';
    if (blockedUsers.length === 0) {
      emptyMsg.classList.remove('hidden');
      return;
    }
    emptyMsg.classList.add('hidden');
    blockedUsers.forEach(username => {
      const li = document.createElement('li');
      li.innerHTML =
        `<span class="username">${escapeHtml(username)}</span>` +
        `<button class="remove-btn" data-user="${escapeHtml(username)}">Remove</button>`;
      blockedList.appendChild(li);
    });
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateApiKeyVisibility() {
    const needsKey = aiBackendSelect.value !== 'on-device';
    apiKeySection.classList.toggle('hidden', !needsKey);
  }

  function saveBlockedUsers() {
    chrome.storage.sync.set({ blockedUsers });
  }

  addBtn.addEventListener('click', () => {
    const name = newUserInput.value.trim();
    if (!name) return;
    if (blockedUsers.map(u => u.toLowerCase()).includes(name.toLowerCase())) {
      newUserInput.value = '';
      return;
    }
    blockedUsers.push(name);
    saveBlockedUsers();
    renderList();
    newUserInput.value = '';
    newUserInput.focus();
  });

  newUserInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addBtn.click();
  });

  blockedList.addEventListener('click', e => {
    const btn = e.target.closest('.remove-btn');
    if (!btn) return;
    const user = btn.dataset.user;
    blockedUsers = blockedUsers.filter(u => u !== user);
    saveBlockedUsers();
    renderList();
  });

  modeRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      const mode = radio.value;
      chrome.storage.sync.set({ mode });
      aiSection.classList.toggle('hidden', mode !== 'summarise');
    });
  });

  aiBackendSelect.addEventListener('change', () => {
    chrome.storage.sync.set({ aiBackend: aiBackendSelect.value });
    updateApiKeyVisibility();
  });

  saveKeyBtn.addEventListener('click', () => {
    chrome.storage.sync.set({ apiKey: apiKeyInput.value });
    keySavedMsg.classList.remove('hidden');
    setTimeout(() => keySavedMsg.classList.add('hidden'), 2000);
  });

  // Load saved settings on open
  chrome.storage.sync.get(['blockedUsers', 'mode', 'aiBackend', 'apiKey'], stored => {
    blockedUsers = stored.blockedUsers || [];
    renderList();

    const mode = stored.mode || 'hide';
    const radio = document.querySelector(`input[name="mode"][value="${mode}"]`);
    if (radio) radio.checked = true;
    aiSection.classList.toggle('hidden', mode !== 'summarise');

    aiBackendSelect.value = stored.aiBackend || 'on-device';
    apiKeyInput.value = stored.apiKey || '';
    updateApiKeyVisibility();

    newUserInput.focus();
  });
})();
