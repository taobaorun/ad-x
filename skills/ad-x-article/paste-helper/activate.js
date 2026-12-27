// No standing host access. Each activation is scoped to the clicked article tab.
chrome.action.onClicked.addListener(async tab => {
  if (!/^https:\/\/x\.com\/compose\/articles(?:[/?#]|$)/.test(tab.url || '')) {
    await chrome.action.setBadgeText({ tabId: tab.id, text: 'X?' })
    await chrome.action.setTitle({ tabId: tab.id, title: '请先打开 X 文章的编辑页面' })
    return
  }
  try {
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' })
    await chrome.scripting.executeScript({ target: {tabId: tab.id}, files: ['paste.js'] })
  } catch {
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' })
  }
})
