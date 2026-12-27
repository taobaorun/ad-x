// This script runs only after a toolbar click. No account APIs or background
// clipboard reads. The editor decides whether to accept each paste event.
(() => {
  if (location.origin !== 'https://x.com' || !/^\/compose\/articles(?:\/|$)/.test(location.pathname)) return
  if (document.getElementById('adx-article-paste')) return
  const url = location.href
  const panel = document.createElement('div')
  panel.id = 'adx-article-paste'
  panel.style.cssText = 'position:fixed;top:12px;right:12px;max-width:min(460px,85vw);z-index:2147483647;padding:14px 18px;border:1px solid #ccc;border-radius:12px;background:white;color:#17202a;font:15px/1.6 system-ui;box-shadow:0 3px 20px #0003'
  const status = document.createElement('span')
  status.setAttribute('role', 'status')
  const stop = document.createElement('button')
  stop.textContent = '取消'
  stop.style.cssText = 'margin-left:10px;cursor:pointer;color:#993b27;background:white;border:1px solid #999;border-radius:6px;padding:4px 8px'
  panel.append(status,stop)
  document.body.append(panel)
  let stopped = false
  const timer = setTimeout(close, 90000)
  function disarm() {
    clearTimeout(timer)
    window.removeEventListener('paste', receive, true)
  }
  function close() {
    stopped = true
    disarm()
    panel.remove()
  }
  stop.onclick = close
  function finish(message) {
    disarm()
    status.textContent = message
    stop.textContent = '关闭'
  }
  status.textContent = '请在空白文章正文中粘贴「复制图文」的内容。90 秒内有效，仅一次。'

  // Parse in an inert template. Never forward an executable node, external
  // image or arbitrary attributes from the user's clipboard to the editor.
  function parts(html) {
    if (html.length > 64 * 1024 * 1024) throw Error('图文过大，请用分步复制。')
    const template = document.createElement('template')
    template.innerHTML = html
    const root = template.content
    const allowed = new Set('P H2 H3 STRONG EM I B S DEL BR OL UL LI BLOCKQUOTE CODE PRE A IMG'.split(' '))
    root.querySelectorAll('meta').forEach(el => el.remove())
    for (const el of root.querySelectorAll('*')) {
      if (!allowed.has(el.tagName)) throw Error('格式不匹配，请重新复制报告里的图文。')
      const link = el.getAttribute('href'), src = el.getAttribute('src')
      for (const attr of [...el.attributes]) el.removeAttribute(attr.name)
      if (el.tagName === 'A' && /^https?:\/\//i.test(link)) el.setAttribute('href',link)
      if (el.tagName === 'IMG') {
        if (!/^data:image\/(?:png|jpeg);base64,/.test(src) || el.parentNode.tagName !== 'P' ||
            el.parentNode.childElementCount !== 1 || el.parentNode.textContent.trim() || el.parentNode.parentNode !== root)
          throw Error('只接受报告中独立成段的本地图片。')
        el.setAttribute('src',src)
      }
    }
    const result = []
    let count = 0
    for (const el of root.childNodes) {
      if (el.nodeType !== 1) {
        if (el.nodeType === 3 && el.textContent.trim()) throw Error('正文格式不完整。')
        continue
      }
      const image = el.querySelector('img')
      if (image) {
        const [prefix, data] = image.getAttribute('src').split(',')
        const png = prefix.includes('/png')
        const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0))
        const file = new File([bytes], 'image-' + (++count) + (png ? '.png' : '.jpg'), {type:png ? 'image/png' : 'image/jpeg'})
        result.push({file})
      } else {
        if (!result.length || result.at(-1).file) result.push({html:'', plain:''})
        const item = result.at(-1)
        item.html += el.outerHTML + '\n'
        item.plain += el.textContent + '\n\n'
      }
    }
    if (!count || !result.some(i => i.plain?.trim())) throw Error('没有读到完整图文。请使用报告里的「复制图文」。')
    return {result,count}
  }

  const normalize = s => s.replace(/[\s\u200b\ufeff]/g,'')
  const media = editor => [...editor.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth > 32 && !i.closest('[role="button"]'))
  async function transfer(editor, result, count) {
    let images = 0
    const check = () => {
      if (stopped || !panel.isConnected || !editor.isConnected || document.hidden || location.href !== url ||
          !editor.contains(document.activeElement)) throw Error('页面或焦点发生变化。')
    }
    for (const [index, item] of result.entries()) {
      check()
      status.textContent = '处理第 ' + (index+1) + ' / ' + result.length + ' 项，已看到 ' + images + ' 张图。'
      const data = new DataTransfer()
      if (item.file) data.items.add(item.file)
      else {
        data.setData('text/plain',item.plain.trim())
        data.setData('text/html',item.html)
      }
      const before = normalize(editor.textContent)
      const previous = media(editor).length
      const range = document.createRange()
      const blocks = editor.querySelectorAll('[data-block=true], p, [data-contents=true] > div')
      const tail = blocks[blocks.length-1] || editor
      if (tail.closest('[contenteditable=false]')) throw Error('插图后没有可继续输入的位置。')
      range.selectNodeContents(tail)
      range.collapse(false)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      await new Promise(r => setTimeout(r, 120))
      check()
      if (!selection.isCollapsed || !editor.contains(selection.anchorNode)) throw Error('光标已移动。')
      editor.dispatchEvent(new ClipboardEvent('paste', {clipboardData:data,bubbles:true,cancelable:true,composed:true}))
      const deadline = Date.now() + (item.file ? 25000 : 4500)
      let stable = 0
      for (;;) {
        await new Promise(r => setTimeout(r, 160))
        check()
        const content = normalize(editor.textContent)
        const ok = item.file
          ? media(editor).length === previous + 1 && !editor.querySelector('[role=progressbar],[aria-busy=true]')
          : content === before + normalize(item.plain)
        stable = ok ? stable+1 : 0
        if (stable >= (item.file ? 6 : 2)) break
        if (Date.now() > deadline) throw Error('未确认第 ' + (index+1) + ' 项' + (item.file ? '图片' : '文字') + '已插入。')
      }
      if (item.file) images++
    }
    finish('已看到 ' + images + ' / ' + count + ' 张图。请核对图文位置和上传状态，再单独处理封面和标题。')
  }
  async function receive(e) {
    if (!e.isTrusted || !e.clipboardData || location.href !== url) return
    const editor = e.target.closest?.('[contenteditable=true]')
    if (!editor || !editor.querySelector('[data-contents=true], [data-block=true]')) return
    const html = e.clipboardData.getData('text/html')
    if (!html.includes('data:image/')) return
    e.preventDefault()
    e.stopImmediatePropagation()
    disarm()
    if (normalize(editor.textContent) || editor.querySelector('img,video,figure,[contenteditable=false]')) {
      finish('当前正文已有内容，未写入。请用报告里的「只补图片」。')
      return
    }
    try {
      const {result,count} = parts(html)
      if (!confirm('将正文和 ' + count + ' 张图片依次粘贴到当前 X 文章草稿。X 可能自动保存并上传图片。请保持页面和光标不动。不会发布。')) return close()
      await transfer(editor,result,count)
    } catch (error) {
      finish('已停止。' + error.message + ' 请检查现有内容，用分步复制继续，避免重复粘贴。')
    }
  }
  window.addEventListener('paste',receive,true)
})()
