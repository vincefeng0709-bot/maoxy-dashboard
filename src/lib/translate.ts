/**
 * 翻译服务：Google 优先（质量好，需要能访问外网），
 * 失败时自动降级到 MyMemory（国内直连可用，质量一般）。
 */

export interface TranslateResult {
  text: string
  /** 检测到的源语言代码 */
  detected?: string
  provider: 'google' | 'mymemory'
}

export interface LangOption {
  code: string
  label: string
}

export const TARGET_LANGS: LangOption[] = [
  { code: 'zh-CN', label: '中文' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'ru', label: 'Русский' },
]

export const SOURCE_LANGS: LangOption[] = [
  { code: 'auto', label: '自动检测' },
  ...TARGET_LANGS,
]

export const MAX_LENGTH = 5000
/** MyMemory 匿名调用的单次长度上限 */
const MYMEMORY_MAX = 500
const GOOGLE_TIMEOUT = 5000

export function langLabel(code?: string): string {
  if (!code) return ''
  return SOURCE_LANGS.find((l) => l.code === code || l.code.split('-')[0] === code)?.label ?? code
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ])
}

/** 源语言为 auto 且降级到不支持自动检测的服务时，用字符特征粗判 */
function guessSource(text: string): string {
  return /[一-鿿]/.test(text) ? 'zh-CN' : 'en'
}

async function translateByGoogle(
  text: string,
  from: string,
  to: string
): Promise<TranslateResult> {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx' +
    `&sl=${encodeURIComponent(from)}&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(text)}`
  const res = await withTimeout(fetch(url), GOOGLE_TIMEOUT)
  if (!res.ok) throw new Error(`google ${res.status}`)
  const data = (await res.json()) as [Array<[string, ...unknown[]]>, unknown, string]
  return {
    text: (data[0] ?? []).map((seg) => seg[0]).join(''),
    detected: data[2],
    provider: 'google',
  }
}

async function translateByMyMemory(
  text: string,
  from: string,
  to: string
): Promise<TranslateResult> {
  if (text.length > MYMEMORY_MAX) {
    throw new Error('备用翻译服务单次最多 500 字')
  }
  const source = from === 'auto' ? guessSource(text) : from
  const url =
    'https://api.mymemory.translated.net/get?q=' +
    encodeURIComponent(text) +
    `&langpair=${encodeURIComponent(source)}|${encodeURIComponent(to)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`mymemory ${res.status}`)
  const data = (await res.json()) as {
    responseData?: { translatedText?: string }
    responseStatus?: number | string
  }
  const out = data.responseData?.translatedText
  if (!out) throw new Error('mymemory empty')
  return { text: out, detected: source, provider: 'mymemory' }
}

export async function translate(
  text: string,
  from: string,
  to: string
): Promise<TranslateResult> {
  const trimmed = text.trim()
  if (!trimmed) return { text: '', provider: 'google' }
  if (trimmed.length > MAX_LENGTH) {
    throw new Error(`文本过长（${trimmed.length} 字），单次最多 ${MAX_LENGTH} 字`)
  }
  try {
    return await translateByGoogle(trimmed, from, to)
  } catch {
    // Google 不可达（未挂代理等）时降级
    return translateByMyMemory(trimmed, from, to)
  }
}

/** 生成 Google 翻译网页版链接，供长文本或需要深度编辑时跳转 */
export function googleTranslateUrl(text: string, from: string, to: string): string {
  return (
    `https://translate.google.com/?sl=${encodeURIComponent(from)}&tl=${encodeURIComponent(to)}` +
    `&text=${encodeURIComponent(text)}&op=translate`
  )
}
