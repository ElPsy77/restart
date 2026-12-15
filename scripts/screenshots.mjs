// Скриншоты для App Store и Google Play + баннер и иконка для Google Play → папка store/.
// Запуск: npm run screenshots   (нужен установленный Microsoft Edge или Google Chrome)
// Проверка остальных экранов (новости, профиль, вывод средств...): npm run screenshots -- --check <папка>
//
// Скрипт сам запускает dev-сервер Vite и браузер без окна. Запросы к Supabase подменяются
// демо-данными из screenshot-fixtures.mjs: входить в аккаунт не нужно, в базу ничего не пишется.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { createServer } from 'vite'
import { demoSession, respond } from './screenshot-fixtures.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'store')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const DEVICES = [
  // App Store: экран iPhone 6,9″ — 1290 × 2796
  { dir: 'screenshots/iphone-6.9', width: 430, height: 932, scale: 3, size: [1290, 2796] },
  // Google Play: телефон 9:16 — 1080 × 1920
  { dir: 'screenshots/android-phone', width: 405, height: 720, scale: 8 / 3, size: [1080, 1920] },
]

// версия для компьютера — только для проверки: npm run screenshots -- --check <папка> --desktop
const DESKTOP = { dir: 'desktop', width: 1440, height: 900, scale: 1, size: [1440, 900], mobile: false }

const MATCH_PAIRS = [
  ['apple', 'алма'],
  ['banana', 'банан'],
  ['grape', 'жүзім'],
  ['juice', 'шырын'],
]

// сдаться в текущем задании («Жауабы») и перейти к следующему
async function skipTask(page) {
  await page.click('.task-extra button', 'Жауабы')
  await page.waitFor('.sheet .sheet__btn')
  await page.click('.sheet .sheet__btn')
  await sleep(200)
}

// на коротком экране прокручиваем, чтобы своя строка рейтинга не пряталась под панелью навигации
const scrollToMe = `(() => {
  const me = document.querySelector('.rank.me')
  const nav = document.querySelector('.navbar')
  const overlap = me.getBoundingClientRect().bottom + 16 - nav.getBoundingClientRect().top
  if (overlap > 0) me.closest('.screen').scrollTop += overlap
})()`

// Сценарии для магазинов: каждый открывает экран и делает снимки через snap(имя). Не больше 8 кадров (лимит Google Play).
const FLOWS = [
  { path: '/', ready: '.banner', run: (page, snap) => snap('01-home') },
  {
    path: '/lesson/1',
    ready: '.option',
    run: async (page, snap) => {
      await page.click('.option', 'x = 3')
      await page.click('.btn--primary', 'Тексеру')
      await page.waitFor('.sheet')
      await snap('02-correct-answer')
    },
  },
  {
    path: '/lesson/9',
    ready: '.match',
    run: async (page, snap) => {
      for (const [left, right] of MATCH_PAIRS) {
        await page.click('.match__col:first-child .option', left)
        await page.click('.match__col:last-child .option', right)
      }
      await snap('04-match')
      await page.click('.btn--primary', 'Тексеру')
      await page.waitFor('.sheet .sheet__btn')
      await page.click('.sheet .sheet__btn')
      for (let i = 0; i < 3; i++) await skipTask(page)
      await page.waitFor('.audio')
      await page.click('.option', 'жүзім')
      await snap('03-audio-task')
    },
  },
  {
    path: '/lesson/1',
    ready: '.option',
    run: async (page, snap) => {
      for (let i = 0; i < 4; i++) await skipTask(page)
      // последнее задание — с картинкой: отвечаем верно и завершаем урок
      await page.waitFor('.task-image')
      await page.click('.option', '24 м')
      await page.click('.btn--primary', 'Тексеру')
      await page.waitFor('.sheet .sheet__btn')
      await page.click('.sheet .sheet__btn')
      await page.waitFor('.streak-pop')
      await snap('05-streak')
      await page.click('.streak-pop .btn')
      await page.waitFor('.result')
      await snap('06-result')
    },
  },
  {
    path: '/leaderboard',
    ready: '.rank.me',
    run: async (page, snap) => {
      await page.eval(scrollToMe)
      await snap('07-leaderboard')
    },
  },
  {
    path: '/repeat',
    ready: '.weak',
    run: async (page, snap) => {
      await page.click('.promo__toggle')
      await page.waitFor('.path__item')
      await snap('08-repeat')
    },
  },
]

// Экраны только для проверки (--check): в магазины не идут
const ADMIN_FLOWS = [
  { path: '/admin', ready: '.adm-card b', run: (page, snap) => snap('admin-overview') },
  { path: '/admin/content', ready: '.adm-table tbody tr', run: (page, snap) => snap('admin-subjects') },
  { path: '/admin/content/s/1', ready: '.adm-table tbody tr', run: (page, snap) => snap('admin-chapters') },
  {
    path: '/admin/content/l/1',
    ready: '.adm-table tbody tr',
    run: async (page, snap) => {
      await snap('admin-lesson')
      await page.click('.adm-table .adm-link', 'Изменить')
      await page.waitFor('.adm-modal')
      await snap('admin-task-editor')
    },
  },
  { path: '/admin/news', ready: '.adm-table tbody tr', run: (page, snap) => snap('admin-news') },
  { path: '/admin/notifications', ready: '.adm-table tbody tr', run: (page, snap) => snap('admin-notifications') },
  { path: '/admin/reports', ready: '.adm-table tbody tr', run: (page, snap) => snap('admin-reports') },
  { path: '/admin/withdrawals', ready: '.adm-table tbody tr', run: (page, snap) => snap('admin-withdrawals') },
  { path: '/admin/students', ready: '.adm-table tbody tr', run: (page, snap) => snap('admin-students') },
]

const CHECK_FLOWS = [
  ...ADMIN_FLOWS,
  {
    // окно должно появиться внизу видимой части, даже когда главная прокручена
    path: '/',
    ready: '.banner',
    run: async (page, snap) => {
      await page.eval(`document.querySelector('.home').scrollTop = 99999`)
      await page.eval(`document.querySelectorAll('.lesson-btn.current')[1].click()`)
      await page.waitFor('.sheet')
      await snap('home-scrolled-sheet')
    },
  },
  { path: '/login', anon: true, ready: '.auth--login', run: (page, snap) => snap('login') },
  { path: '/register', anon: true, ready: '.auth .field', run: (page, snap) => snap('register') },
  {
    path: '/news',
    ready: '.news-card',
    run: async (page, snap) => {
      await page.eval(`document.querySelectorAll('.news-card__head')[1].click()`)
      await page.waitFor('.news-card__body img')
      await snap('news')
    },
  },
  { path: '/notifications', ready: '.note', run: (page, snap) => snap('notifications') },
  { path: '/lesson/1/video', ready: '.materials', run: (page, snap) => snap('video') },
  {
    path: '/lesson/1',
    ready: '.option',
    run: async (page, snap) => {
      await page.click('.option', 'x = 5')
      await page.click('.btn--primary', 'Тексеру')
      await page.waitFor('.sheet__report')
      await snap('answer-wrong')
      await page.click('.sheet__report')
      await page.waitFor('.report__input')
      await snap('report')
    },
  },
  {
    path: '/lesson/1',
    ready: '.option',
    run: async (page, snap) => {
      await skipTask(page)
      await page.click('.task-head__close')
      await page.waitFor('.confirm__text')
      await snap('exit-confirm')
    },
  },
  {
    path: '/weekly-test',
    ready: '.task-kicker',
    run: async (page, snap) => {
      await snap('weekly-test')
      for (let i = 0; i < 5; i++) await skipTask(page)
      await page.waitFor('.result')
      await snap('weekly-result')
    },
  },
  {
    path: '/profile',
    ready: '.profile-cards',
    run: async (page, snap) => {
      await snap('profile')
      await page.click('.profile-logout')
      await page.waitFor('.sheet--white')
      await snap('profile-logout')
    },
  },
  {
    path: '/profile',
    ready: '.profile-row--bonus',
    run: async (page, snap) => {
      await page.click('.profile-row--bonus')
      await page.waitFor('.balance__send')
      await page.click('.balance__send')
      await page.waitFor('.withdraw__input input')
      await page.type('.withdraw__input input', '99999')
      await snap('withdraw-error')
      await page.type('.withdraw__input input', '1000')
      await page.click('.btn--primary', 'Өтінім жіберу')
      await page.waitFor('.sent')
      await snap('withdraw-sent')
    },
  },
  {
    path: '/profile',
    ready: '.profile-cards',
    run: async (page, snap) => {
      await page.eval(`[...document.querySelectorAll('.profile-row')].find((r) => r.textContent.includes('Құпиясөзді')).click()`)
      await page.waitFor('.password-form')
      await snap('password')
    },
  },
]

function supabaseUrl() {
  for (const file of ['.env', '.env.example']) {
    const p = path.join(root, file)
    if (!existsSync(p)) continue
    const m = readFileSync(p, 'utf8').match(/^VITE_SUPABASE_URL=(.+)$/m)
    if (m) return new URL(m[1].trim())
  }
  throw new Error('В .env нет VITE_SUPABASE_URL')
}

function findBrowser() {
  return [
    process.env.BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/microsoft-edge',
  ].find((p) => p && existsSync(p))
}

async function launchBrowser(profileDir) {
  const exe = findBrowser()
  if (!exe) throw new Error('Не найден Microsoft Edge или Google Chrome. Укажите путь к браузеру в переменной BROWSER_PATH.')
  const proc = spawn(
    exe,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--disable-background-networking',
      '--hide-scrollbars',
      '--mute-audio',
      // ответы-подмены приходят «с другого домена»: отключаем CORS только в этом временном профиле
      '--disable-web-security',
      'about:blank',
    ],
    { stdio: 'ignore' },
  )
  // браузер пишет выбранный порт DevTools в файл DevToolsActivePort
  const portFile = path.join(profileDir, 'DevToolsActivePort')
  let port = ''
  for (let i = 0; i < 150 && !port; i++) {
    await sleep(100)
    if (existsSync(portFile)) port = readFileSync(portFile, 'utf8').split('\n')[0].trim()
  }
  if (!port) {
    proc.kill()
    throw new Error('Браузер не запустился')
  }
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const pageTarget = targets.find((t) => t.type === 'page')
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
  return { proc, wsUrl: pageTarget.webSocketDebuggerUrl, browserWsUrl: version.webSocketDebuggerUrl }
}

// Закрываем браузер штатно, чтобы вместе с ним завершились и дочерние процессы.
// Если не вышло — завершаем всё дерево процессов (простой kill на Windows оставляет «сирот»).
async function closeBrowser({ proc, browserWsUrl }) {
  const exited = new Promise((r) => (proc.exitCode !== null ? r() : proc.once('exit', r)))
  try {
    const browser = await connect(browserWsUrl)
    await Promise.race([browser.send('Browser.close'), sleep(3000)])
    browser.close()
  } catch {
    /* браузер уже закрыт */
  }
  const closed = await Promise.race([exited.then(() => true), sleep(5000).then(() => false)])
  if (!closed) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' })
    else proc.kill('SIGKILL')
    await exited
  }
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = () => reject(new Error('Нет соединения с браузером'))
  })
  let lastId = 0
  const pending = new Map()
  const listeners = new Map()
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    if (msg.id) {
      const p = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`))
      else p.resolve(msg.result)
    } else {
      for (const fn of listeners.get(msg.method) ?? []) fn(msg.params)
    }
  }
  return {
    send: (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++lastId
        pending.set(id, { resolve, reject, method })
        ws.send(JSON.stringify({ id, method, params }))
      }),
    on: (method, fn) => listeners.set(method, [...(listeners.get(method) ?? []), fn]),
    close: () => ws.close(),
  }
}

function pageHelpers(cdp) {
  const page = {
    async eval(expression) {
      const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result.value
    },
    async waitFor(selector, timeout = 20000) {
      const until = Date.now() + timeout
      while (Date.now() < until) {
        if (await page.eval(`!!document.querySelector(${JSON.stringify(selector)})`)) return
        await sleep(100)
      }
      throw new Error(`Не появился элемент ${selector}`)
    },
    async click(selector, text) {
      const found = await page.eval(`(() => {
        const els = [...document.querySelectorAll(${JSON.stringify(selector)})]
        const el = ${text == null ? 'els[0]' : `els.find((e) => e.textContent.trim() === ${JSON.stringify(text)})`}
        if (!el) return false
        el.click()
        return true
      })()`)
      if (!found) throw new Error(`Не найден ${selector} «${text ?? ''}»`)
      await sleep(150)
    },
    // ввод в поле так, чтобы React увидел изменение
    async type(selector, text) {
      await page.eval(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)})
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set
        setter.call(el, ${JSON.stringify(text)})
        el.dispatchEvent(new Event('input', { bubbles: true }))
      })()`)
      await sleep(150)
    },
    // ждём шрифты и картинки, чтобы на снимке не было пустых мест
    async settle() {
      await page.eval(`(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((img) =>
          img.complete ? null : new Promise((r) => { img.onload = img.onerror = r })))
      })()`)
      await sleep(500)
    },
    async capture() {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
      return Buffer.from(data, 'base64')
    },
  }
  return page
}

// PNG без прозрачности, точно нужного размера: так требуют оба магазина
async function savePng(buf, file, [width, height]) {
  await mkdir(path.dirname(file), { recursive: true })
  let img = sharp(buf)
  const meta = await img.metadata()
  if (meta.width !== width || meta.height !== height) img = img.resize(width, height, { fit: 'fill' })
  await img.flatten({ background: '#ffffff' }).removeAlpha().png({ compressionLevel: 9 }).toFile(file)
  console.log(`  ✓ ${path.relative(root, file).replaceAll('\\', '/')}`)
}

async function main() {
  const checkArg = process.argv.indexOf('--check')
  const checkDir = checkArg > 0 ? path.resolve(process.argv[checkArg + 1] ?? path.join(tmpdir(), 'restart-check')) : null
  const supa = supabaseUrl()
  const storageKey = `sb-${supa.hostname.split('.')[0]}-auth-token`

  const server = await createServer({ root, logLevel: 'error', server: { port: 5190, strictPort: false, open: false } })
  await server.listen()
  const base = server.resolvedUrls.local[0]
  const origin = new URL(base).origin

  const profileDir = await mkdtemp(path.join(tmpdir(), 'restart-shots-'))
  let browser
  let cdp
  try {
    browser = await launchBrowser(profileDir)
    cdp = await connect(browser.wsUrl)
    const page = pageHelpers(cdp)
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')

    // все запросы к Supabase отвечаем демо-данными
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: `${supa.origin}/*` }] })
    cdp.on('Fetch.requestPaused', async ({ requestId, request }) => {
      try {
        const raw =
          request.postData ??
          (request.postDataEntries ?? []).map((e) => Buffer.from(e.bytes ?? '', 'base64').toString('utf8')).join('')
        const { status, data, headers = {} } = respond({
          method: request.method,
          url: request.url,
          headers: request.headers,
          body: raw ? JSON.parse(raw) : null,
        })
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: status,
          responseHeaders: [
            { name: 'Content-Type', value: 'application/json; charset=utf-8' },
            { name: 'Access-Control-Allow-Origin', value: '*' },
            { name: 'Access-Control-Expose-Headers', value: 'Content-Range' },
            ...Object.entries(headers).map(([name, value]) => ({ name, value: String(value) })),
          ],
          body: data == null ? '' : Buffer.from(JSON.stringify(data)).toString('base64'),
        })
      } catch (err) {
        console.error('Ошибка подмены запроса', request.url, err)
        await cdp.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {})
      }
    })

    // до запуска приложения: демо-сессия, предмет «Математика», без анимаций и мигающего курсора
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        if (location.origin === ${JSON.stringify(origin)}) {
          if (sessionStorage.getItem('restart.anon')) localStorage.removeItem(${JSON.stringify(storageKey)})
          else localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(JSON.stringify(demoSession()))})
          localStorage.setItem('restart.subject', '1')
          document.addEventListener('DOMContentLoaded', () => {
            const s = document.createElement('style')
            s.textContent = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}'
            document.head.appendChild(s)
          })
        }`,
    })

    async function runFlows(flows, device, dir) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: device.width,
        height: device.height,
        deviceScaleFactor: device.scale,
        mobile: device.mobile ?? true,
      })
      for (const flow of flows) {
        // anon — экран без входа в аккаунт (вход, регистрация)
        await cdp.send('Page.navigate', { url: base })
        await page.waitFor('#root')
        await page.eval(flow.anon ? `sessionStorage.setItem('restart.anon', '1')` : `sessionStorage.removeItem('restart.anon')`)
        await cdp.send('Page.navigate', { url: new URL(flow.path, base).href })
        await page.waitFor(flow.ready)
        await page.settle()
        await flow.run(page, async (name) => {
          await page.settle()
          await savePng(await page.capture(), path.join(dir, `${name}.png`), device.size)
        })
      }
    }

    if (checkDir) {
      console.log(`проверка → ${checkDir}`)
      // --only <текст>: только сценарии, в адресе которых есть этот текст (например, --only admin)
      const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : ''
      const flows = [...FLOWS, ...CHECK_FLOWS].filter((f) => f.path.includes(only))
      await runFlows(flows, process.argv.includes('--desktop') ? DESKTOP : DEVICES[0], checkDir)
      return
    }

    for (const device of DEVICES) {
      console.log(`${device.dir} (${device.size.join(' × ')})`)
      const dir = path.join(out, device.dir)
      await rm(dir, { recursive: true, force: true })
      await runFlows(FLOWS, device, dir)
    }

    console.log('google-play')
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false })
    await cdp.send('Page.navigate', { url: new URL('store/feature-graphic.html', base).href })
    await page.waitFor('.fg')
    await page.settle()
    await savePng(await page.capture(), path.join(out, 'google-play', 'feature-graphic.png'), [1024, 500])
    await copyFile(path.join(root, 'public', 'icons', 'icon-512.png'), path.join(out, 'google-play', 'icon-512.png'))
    console.log('  ✓ store/google-play/icon-512.png')
  } finally {
    cdp?.close()
    if (browser) await closeBrowser(browser)
    await server.close()
    await rm(profileDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
