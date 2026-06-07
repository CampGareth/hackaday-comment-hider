chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SUMMARISE') {
    handleSummarise(message)
      .then(sendResponse)
      .catch(err => sendResponse({ error: err.message }));
    return true; // keep channel open for async response
  }
});

async function handleSummarise({ commentId, text, backend, apiKey }) {
  const cacheKey = `summary:${commentId}`;
  const cached = await chrome.storage.local.get(cacheKey);
  if (cached[cacheKey]) {
    return { summary: cached[cacheKey] };
  }

  let summary;
  if (backend === 'claude') {
    summary = await summariseWithClaude(text, apiKey);
  } else {
    summary = await summariseWithOpenAI(text, apiKey);
  }

  await chrome.storage.local.set({ [cacheKey]: summary });
  return { summary };
}

async function summariseWithClaude(text, apiKey) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 50,
      messages: [{
        role: 'user',
        content: `Summarise this comment in 10 words or fewer. Reply with only the summary, no extra text:\n\n${text}`
      }]
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Claude API ${response.status}: ${body}`);
  }

  const data = await response.json();
  return data.content[0].text.trim();
}

async function summariseWithOpenAI(text, apiKey) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      max_tokens: 50,
      messages: [{
        role: 'user',
        content: `Summarise this comment in 10 words or fewer. Reply with only the summary, no extra text:\n\n${text}`
      }]
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI API ${response.status}: ${body}`);
  }

  const data = await response.json();
  return data.choices[0].message.content.trim();
}
