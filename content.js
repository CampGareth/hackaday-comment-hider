(function () {
  'use strict';

  let settings = {
    blockedUsers: [],
    mode: 'hide',
    aiBackend: 'on-device',
    apiKey: ''
  };

  // Stores original article innerHTML keyed by comment ID, so "show" can restore it
  const originalContent = new Map();

  // Reused across all on-device summary calls on the page
  let onDeviceSummarizer = null;

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getUsername(li) {
    const fn = li.querySelector('.comment-author .fn');
    return fn ? fn.textContent.trim() : null;
  }

  function isBlocked(username) {
    return settings.blockedUsers.some(
      u => u.trim().toLowerCase() === username.toLowerCase()
    );
  }

  function makePlaceholder(className, html) {
    const div = document.createElement('div');
    div.className = `hch-placeholder ${className}`;
    div.innerHTML = html;
    return div;
  }

  function setPlaceholder(article, commentId, placeholder) {
    if (!originalContent.has(commentId)) {
      originalContent.set(commentId, article.innerHTML);
    }
    article.innerHTML = '';
    article.appendChild(placeholder);

    const btn = placeholder.querySelector('.hch-show-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        article.innerHTML = originalContent.get(commentId) || '';
        const li = article.closest('li.comment');
        if (li) {
          li.removeAttribute('data-hch-processed');
          li.setAttribute('data-hch-revealed', 'true');
        }
      });
    }
  }

  function showSummary(article, commentId, safe, summary) {
    setPlaceholder(
      article, commentId,
      makePlaceholder(
        'hch-summary',
        `<span class="hch-label"><em>${safe}</em>: <q>${escapeHtml(summary)}</q></span>` +
        `<button class="hch-show-btn">Show</button>`
      )
    );
  }

  function showError(article, commentId, safe, msg) {
    setPlaceholder(
      article, commentId,
      makePlaceholder(
        'hch-error',
        `<span class="hch-label">${msg}</span>` +
        `<button class="hch-show-btn">Show</button>`
      )
    );
  }

  async function getOnDeviceSummarizer() {
    if (onDeviceSummarizer) return onDeviceSummarizer;

    if (!window.ai?.summarizer) {
      throw new Error('On-device AI not available — try Vivaldi/Chrome 138+ or choose a cloud backend.');
    }
    const capabilities = await window.ai.summarizer.capabilities();
    if (capabilities.available === 'no') {
      throw new Error('On-device summarizer is not supported on this device.');
    }
    onDeviceSummarizer = await window.ai.summarizer.create({
      type: 'headline',
      format: 'plain-text',
      length: 'short'
    });
    if (capabilities.available === 'after-download') {
      // Model needs to download first — wait for it
      await onDeviceSummarizer.ready;
    }
    return onDeviceSummarizer;
  }

  async function summariseOnDevice(text) {
    const summarizer = await getOnDeviceSummarizer();
    return await summarizer.summarize(text);
  }

  async function processComment(li) {
    const commentId = li.id;
    const username = getUsername(li);
    if (!username || !isBlocked(username)) return;

    const article = li.querySelector('article.comment-body');
    if (!article) return;

    const safe = escapeHtml(username);

    if (settings.mode === 'hide') {
      setPlaceholder(
        article, commentId,
        makePlaceholder(
          'hch-hidden',
          `<span class="hch-label">Comment by <em>${safe}</em> hidden</span>` +
          `<button class="hch-show-btn">Show</button>`
        )
      );
      return;
    }

    // Summarise mode
    const commentText = (li.querySelector('.comment-content') || {}).textContent || '';
    const cacheKey = `summary:${commentId}`;

    // Serve from cache without showing a spinner
    const cached = await chrome.storage.local.get(cacheKey);
    if (cached[cacheKey]) {
      showSummary(article, commentId, safe, cached[cacheKey]);
      return;
    }

    // Show loading spinner while we fetch
    if (!originalContent.has(commentId)) {
      originalContent.set(commentId, article.innerHTML);
    }
    article.innerHTML = '';
    article.appendChild(
      makePlaceholder('hch-loading', `<span class="hch-label">Summarising <em>${safe}</em>…</span>`)
    );

    let summary = null;
    try {
      if (settings.aiBackend === 'on-device') {
        summary = await summariseOnDevice(commentText);
      } else {
        const result = await chrome.runtime.sendMessage({
          type: 'SUMMARISE',
          commentId,
          text: commentText,
          backend: settings.aiBackend,
          apiKey: settings.apiKey
        });
        if (result?.error) throw new Error(result.error);
        summary = result?.summary || null;
      }

      if (summary) {
        // Cache on-device results locally (API results are cached in background.js)
        if (settings.aiBackend === 'on-device') {
          await chrome.storage.local.set({ [cacheKey]: summary });
        }
        article.innerHTML = '';
        showSummary(article, commentId, safe, summary);
      } else {
        throw new Error('Empty summary returned');
      }
    } catch (e) {
      console.error('[HCH]', e);
      article.innerHTML = '';
      showError(article, commentId, safe, `Could not summarise <em>${safe}</em>`);
    }
  }

  function processComments() {
    const unprocessed = document.querySelectorAll(
      'li.comment:not([data-hch-processed]):not([data-hch-revealed])'
    );
    unprocessed.forEach(li => {
      li.setAttribute('data-hch-processed', 'true');
      processComment(li).catch(err => console.error('[HCH]', err));
    });
  }

  async function init() {
    const stored = await chrome.storage.sync.get(['blockedUsers', 'mode', 'aiBackend', 'apiKey']);
    settings = {
      blockedUsers: stored.blockedUsers || [],
      mode: stored.mode || 'hide',
      aiBackend: stored.aiBackend || 'on-device',
      apiKey: stored.apiKey || ''
    };

    processComments();

    let debounce = null;
    const observer = new MutationObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(processComments, 250);
    });
    const root = document.querySelector('#comments') || document.body;
    observer.observe(root, { childList: true, subtree: true });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      if (changes.blockedUsers || changes.mode) {
        window.location.reload();
      }
      // Update API credentials live without a reload
      if (changes.apiKey) settings.apiKey = changes.apiKey.newValue || '';
      if (changes.aiBackend) settings.aiBackend = changes.aiBackend.newValue || 'on-device';
    });
  }

  init().catch(err => console.error('[HCH] init error:', err));
})();
