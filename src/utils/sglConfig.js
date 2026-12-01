/**
 * SGL 配置（sgl_config.h）解析与生成。
 *
 * 配置项清单、默认值、英文注释全部在运行时从 sgl_src/include/sgl_cfgfix.h 解析，
 * 库升级新增宏时无需改代码即可出现在配置页；这里只维护中文说明、分组与控件类型。
 */

export const CONFIG_GROUPS = [
  { id: 'display', code: 'Display & framebuffer', label: '显示与帧缓冲', desc: '屏幕像素格式、旋转、刷新与启动画面' },
  { id: 'input', code: 'Input & focus', label: '输入与焦点', desc: '事件队列、鼠标光标、焦点框' },
  { id: 'draw', code: 'Drawing & dirty areas', label: '绘制与脏区', desc: '局部刷新、图片缓冲与插值' },
  { id: 'monitor', code: 'Monitor & logging', label: '监控与日志', desc: '性能叠加层、日志与格式化' },
  { id: 'memory', code: 'Memory & objects', label: '内存与对象', desc: '堆算法、堆大小与对象名称' },
  { id: 'font', code: 'Built-in fonts', label: '内置字体', desc: '字体压缩、Flash 字体与各点阵字体开关' },
  { id: 'extra', code: 'Project specific macros', label: '工程扩展项', desc: 'sgl_cfgfix.h 未定义、但当前 sgl_config.h 中存在的宏（原样保留）' },
]

/** 常用宏的控件类型 / 中文说明；未列出的宏按文本输入处理。 */
const CONFIG_META = {
  CONFIG_SGL_FBDEV_PIXEL_DEPTH: { group: 'display', label: '屏幕像素位深', type: 'select', options: ['16', '24', '32'], note: '仿真端口固定使用 RGB565(16)，修改后主要影响导出到目标板的工程。' },
  CONFIG_SGL_FBDEV_ROTATION: { group: 'display', label: '屏幕旋转角度', type: 'select', options: ['0', '90', '180', '270'] },
  CONFIG_SGL_FBDEV_RUNTIME_ROTATION: { group: 'display', label: '运行时旋转', type: 'bool' },
  CONFIG_SGL_FBDEV_EVEN_COORDS: { group: 'display', label: '偶数坐标对齐', type: 'bool' },
  CONFIG_SGL_FBDEV_TE: { group: 'display', label: '撕裂效应 TE 信号', type: 'bool' },
  CONFIG_SGL_USE_FBDEV_VRAM: { group: 'display', label: '直接使用显存 VRAM', type: 'bool' },
  CONFIG_SGL_SYSTICK_MS: { group: 'display', label: '系统节拍间隔 (ms)', type: 'number', min: 1, max: 1000 },
  CONFIG_SGL_COLOR16_SWAP: { group: 'display', label: 'RGB565 字节序交换', type: 'bool' },
  CONFIG_SGL_BOOT_LOGO: { group: 'display', label: '显示启动 LOGO', type: 'bool' },

  CONFIG_SGL_EVENT_QUEUE_SIZE: { group: 'input', label: '事件队列大小', type: 'number', min: 2, max: 256, note: '必须是 2 的幂。' },
  CONFIG_SGL_MOUSE_CURSOR: {
    group: 'input', label: '鼠标光标（SGL 绘制）', type: 'bool',
    note: '控制 SGL 在 framebuffer 内绘制的软件光标；设为 0 后仿真与导出的工程都不再画光标。',
  },
  CONFIG_SGL_FOCUSED_COLOR: { group: 'input', label: '焦点框颜色', type: 'color' },
  CONFIG_SGL_FOCUSED_WIDTH: { group: 'input', label: '焦点框宽度', type: 'number', min: 0, max: 16, note: '设为 0 可关闭点击控件时的绿色焦点框。' },

  CONFIG_SGL_DIRTY_AREA_NUM_MAX: { group: 'draw', label: '最大脏区数量', type: 'number', min: 1, max: 256 },
  CONFIG_SGL_DIRTY_AREA_TRACE: { group: 'draw', label: '脏区调试描边', type: 'bool' },
  CONFIG_SGL_DIRTY_AREA_TRACE_COLOR: { group: 'draw', label: '脏区调试颜色', type: 'color' },
  CONFIG_SGL_PIXMAP_BILINEAR_INTERP: { group: 'draw', label: '位图双线性插值', type: 'bool' },
  CONFIG_SGL_IMG_BUFFER_LINES: { group: 'draw', label: '图片行缓冲行数', type: 'number', min: 0, max: 4096, note: '0 表示按整图高度分配。' },

  CONFIG_SGL_MONITOR_TRACE: { group: 'monitor', label: '性能监控叠加层', type: 'bool' },
  CONFIG_SGL_MONITOR_BG_COLOR: { group: 'monitor', label: '监控层背景色', type: 'color' },
  CONFIG_SGL_MONITOR_TEXT_COLOR: { group: 'monitor', label: '监控层文字色', type: 'color' },
  CONFIG_SGL_MONITOR_ALPHA: { group: 'monitor', label: '监控层透明度', type: 'number', min: 0, max: 255 },
  CONFIG_SGL_LOG_LEVEL: {
    group: 'monitor', label: '日志等级', type: 'select',
    options: ['0', '1', '2', '3', '4'],
    optionLabels: ['0 关闭', '1 错误', '2 警告', '3 信息', '4 跟踪'],
  },
  CONFIG_SGL_LOG_COLOR: { group: 'monitor', label: '彩色日志输出', type: 'bool' },
  CONFIG_SGL_SNPRINTF_FLOAT: { group: 'monitor', label: 'snprintf 浮点支持', type: 'bool' },

  CONFIG_SGL_HEAP_ALGO: {
    group: 'memory', label: '堆分配算法', type: 'select',
    options: ['lwmem', 'tlsf', 'mtlsf', 'umm_malloc', 'other'],
    note: '设计器仿真固定编译 lwmem 实现，修改此项只在导出到目标板工程时生效。',
  },
  CONFIG_SGL_HEAP_MEMORY_SIZE: { group: 'memory', label: 'GUI 堆大小 (字节)', type: 'number', min: 1024, max: 268435456 },
  CONFIG_SGL_TLSF_INDEX_MAX: { group: 'memory', label: 'TLSF 最大索引', type: 'number', min: 1, max: 64 },
  CONFIG_SGL_OBJ_USE_NAME: { group: 'memory', label: '对象名称支持', type: 'bool' },

  CONFIG_SGL_FONT_COMPRESSED: { group: 'font', label: '字体位图压缩', type: 'bool' },
  CONFIG_SGL_FONT_SMALL_TABLE: { group: 'font', label: '精简字体索引表', type: 'bool' },
  CONFIG_SGL_FLASH_FONT: { group: 'font', label: '外部 Flash 字体', type: 'bool' },
  CONFIG_SGL_FLASH_FONT_CACHE_SIZE: { group: 'font', label: 'Flash 字体预读缓存 (字节)', type: 'number', min: 0, max: 1048576 },
  CONFIG_SGL_FONT_SONG23: { group: 'font', label: '宋体 23 点阵', type: 'bool' },
  CONFIG_SGL_FONT_CONSOLAS14: { group: 'font', label: 'Consolas 14 点阵', type: 'bool' },
  CONFIG_SGL_FONT_CONSOLAS23: { group: 'font', label: 'Consolas 23 点阵', type: 'bool' },
  CONFIG_SGL_FONT_CONSOLAS24: { group: 'font', label: 'Consolas 24 点阵', type: 'bool' },
  CONFIG_SGL_FONT_CONSOLAS32: { group: 'font', label: 'Consolas 32 点阵', type: 'bool' },

  CONFIG_SGL_FONT_CONSOLAS24_COMPRESS: { group: 'extra', label: 'Consolas 24 压缩字体', type: 'bool', default: '1' },
  CONFIG_SGL_FONT_SGL_ICON_PLAYER32: { group: 'extra', label: 'SGL 播放器图标字体 32', type: 'bool', default: '1' },
}

/* 设计器内置点阵字体 -> sgl_config.h 里的编译开关。用到字体却没打开宏时会报未定义符号。 */
export const BUILTIN_FONT_MACROS = {
  consolas14: 'CONFIG_SGL_FONT_CONSOLAS14',
  consolas23: 'CONFIG_SGL_FONT_CONSOLAS23',
  consolas24: 'CONFIG_SGL_FONT_CONSOLAS24',
  consolas32: 'CONFIG_SGL_FONT_CONSOLAS32',
  song23: 'CONFIG_SGL_FONT_SONG23',
}

/**
 * 把界面用到的内置字体宏自动改成 1。
 * @param {string} configText 现有 sgl_config.h 文本（可为空）
 * @param {string[]} fonts 设计器中实际使用的内置字体 key
 * @returns {{ text: string, enabled: string[] }} 新文本与被改动的宏名
 */
export function enableBuiltinFontMacros(configText, fonts = []) {
  const macros = [...new Set(fonts.map((font) => BUILTIN_FONT_MACROS[font]).filter(Boolean))]
  let text = String(configText ?? '')
  const enabled = []
  for (const macro of macros) {
    const re = new RegExp(`^(\\s*#\\s*define\\s+${macro}\\s+)(\\S+)(.*)$`, 'm')
    const match = text.match(re)
    if (match) {
      if (stripOuterParens(match[2]) === '1') continue
      text = text.replace(re, (_line, head, _value, tail) => `${head}1${tail}`)
      enabled.push(macro)
      continue
    }
    // 头文件里没有该宏（精简配置）时补在 #endif 之前
    const line = `#define ${macro.padEnd(46)} 1  /* auto enabled: used by designer widgets */`
    const end = text.lastIndexOf('#endif')
    text = end >= 0
      ? `${text.slice(0, end)}${line}\n${text.slice(end)}`
      : `${text.replace(/\s*$/, '')}\n${line}\n`
    enabled.push(macro)
  }
  return { text, enabled }
}

/** 去掉包住整个值的一层或多层括号，`sgl_rgb(...)` 这类函数调用不受影响。 */
export function stripOuterParens(value) {
  let s = String(value ?? '').trim()
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0
    let closesAtEnd = false
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') depth++
      else if (s[i] === ')') {
        depth--
        if (depth === 0) {
          closesAtEnd = i === s.length - 1
          break
        }
      }
    }
    if (!closesAtEnd) break
    s = s.slice(1, -1).trim()
  }
  return s
}

/** 把 define 行尾的块注释与宏值拆开。 */
function splitValueComment(raw) {
  const text = String(raw ?? '').trim()
  const match = text.match(/\/\*\s*([\s\S]*?)\s*\*\/\s*$/)
  if (!match) return { value: stripOuterParens(text), comment: '' }
  return {
    value: stripOuterParens(text.slice(0, match.index)),
    comment: match[1].replace(/\s+/g, ' ').trim(),
  }
}

const DEFINE_RE = /^\s*#\s*define\s+(CONFIG_SGL_[A-Z0-9_]+)\s+(.+?)\s*$/

/** 解析 sgl_cfgfix.h：得到库中所有配置宏的定义顺序、默认值与英文注释。 */
export function parseCfgfix(text) {
  const defs = []
  const seen = new Set()
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = line.match(DEFINE_RE)
    if (!m) continue
    const name = m[1]
    if (seen.has(name)) continue
    seen.add(name)
    const { value, comment } = splitValueComment(m[2])
    if (!value) continue
    defs.push({ name, defaultValue: value, comment })
  }
  return defs
}

/** 解析 sgl_config.h：按出现顺序取出所有已显式设置的宏值。 */
export function parseConfigFile(text) {
  const entries = []
  const seen = new Set()
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = line.match(DEFINE_RE)
    if (!m) continue
    const name = m[1]
    if (seen.has(name)) continue
    seen.add(name)
    const { value } = splitValueComment(m[2])
    if (!value) continue
    entries.push({ name, value })
  }
  return entries
}

function metaFor(name) {
  return CONFIG_META[name] || { group: 'extra', label: name.replace(/^CONFIG_SGL_/, ''), type: 'text' }
}

/** 合并库定义与当前配置，得到配置页可直接渲染的条目列表。 */
export function createConfigItems(cfgfixText, configText = '') {
  const defs = parseCfgfix(cfgfixText)
  const current = new Map(parseConfigFile(configText).map((e) => [e.name, e.value]))
  const known = new Set(defs.map((d) => d.name))

  const items = defs.map((d) => {
    const meta = metaFor(d.name)
    return {
      name: d.name,
      label: meta.label,
      group: meta.group,
      type: meta.type || 'text',
      options: meta.options,
      optionLabels: meta.optionLabels,
      min: meta.min,
      max: meta.max,
      note: meta.note || '',
      comment: d.comment,
      defaultValue: d.defaultValue,
      value: current.has(d.name) ? current.get(d.name) : d.defaultValue,
      isExtra: false,
    }
  })

  // cfgfix 未定义但工程里已有的宏，必须原样保留，否则保存后会丢失并可能编译失败
  for (const e of parseConfigFile(configText)) {
    if (known.has(e.name)) continue
    const meta = metaFor(e.name)
    items.push({
      name: e.name,
      label: meta.label,
      group: 'extra',
      type: meta.type || 'text',
      options: meta.options,
      optionLabels: meta.optionLabels,
      min: meta.min,
      max: meta.max,
      note: meta.note || '',
      comment: 'not defined in sgl_cfgfix.h, kept from the project',
      defaultValue: meta.default ?? e.value,
      value: e.value,
      isExtra: true,
    })
  }
  return items
}

/** 条目是否与库默认值不同。 */
export function isModified(item) {
  return String(item.value).trim() !== String(item.defaultValue).trim()
}

/** 库里的英文注释偶尔混入全角标点，生成给 C 编译器的头文件时统一转成 ASCII。 */
function asciiComment(text) {
  return String(text ?? '')
    .replace(/，/g, ',')
    .replace(/；/g, ';')
    .replace(/：/g, ':')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 生成完整的 sgl_config.h 文本。 */
export function buildConfigHeader(items, options = {}) {
  const { onlyModified = false } = options
  const lines = [
    '//********************************************************************',
    '//* SGL Configuration File                                                        *',
    '//* Generated by SGLToolKit Designer                                              *',
    '//********************************************************************',
    '',
    '#ifndef __SGL_CONFIG_H__',
    '#define __SGL_CONFIG_H__',
    '',
  ]
  for (const group of CONFIG_GROUPS) {
    const list = items.filter((item) => item.group === group.id)
    const visible = onlyModified ? list.filter((item) => item.isExtra || isModified(item)) : list
    if (!visible.length) continue
    lines.push(`/* ---- ${group.code || group.label} ---- */`)
    for (const item of visible) {
      const name = item.name.padEnd(46)
      const note = asciiComment(item.comment) || item.name.replace(/^CONFIG_SGL_/, '')
      lines.push(`#define ${name} ${String(item.value).trim()}  /* ${note} */`)
    }
    lines.push('')
  }
  lines.push('#endif  //!__SGL_CONFIG_H__', '')
  return lines.join('\n')
}

/** 把 sgl_rgb(...) / SGL_COLOR_XXX 颜色宏转成 #rrggbb，供颜色输入框使用。 */
export function colorMacroToHex(value) {
  const s = stripOuterParens(String(value ?? '').trim())
  const named = { SGL_COLOR_BLACK: '#000000', SGL_COLOR_WHITE: '#ffffff', SGL_COLOR_RED: '#ff0000', SGL_COLOR_GREEN: '#00ff00', SGL_COLOR_BLUE: '#0000ff' }
  if (named[s.toUpperCase()]) return named[s.toUpperCase()]
  const m = s.match(/sgl_rgb\s*\(\s*(0x[0-9a-f]+|\d+)\s*,\s*(0x[0-9a-f]+|\d+)\s*,\s*(0x[0-9a-f]+|\d+)\s*\)/i)
  if (!m) return null
  const toByte = (v) => Math.max(0, Math.min(255, Number(v)))
  const hex = [m[1], m[2], m[3]].map((v) => toByte(v).toString(16).padStart(2, '0')).join('')
  return `#${hex}`
}

/** #rrggbb -> sgl_rgb(r, g, b)，保持 sgl_config.h 里的常用写法。 */
export function hexToColorMacro(hex) {
  const m = String(hex ?? '').match(/^#?([0-9a-f]{6})$/i)
  if (!m) return null
  const n = parseInt(m[1], 16)
  return `sgl_rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

/** 校验用户输入的宏值，返回错误文案（null 表示合法）。 */
export function validateConfigValue(item) {
  const v = String(item.value ?? '').trim()
  if (!v) return '值不能为空'
  if (item.type === 'bool') return v === '0' || v === '1' ? null : '只能是 0 或 1'
  if (item.type === 'number') {
    if (!/^-?\d+$/.test(v)) return '请输入整数'
    if (item.min !== undefined && Number(v) < item.min) return `不能小于 ${item.min}`
    if (item.max !== undefined && Number(v) > item.max) return `不能大于 ${item.max}`
    return null
  }
  if (item.type === 'select' && item.options && !item.options.includes(v)) return '请选择列表中的值'
  if (item.type === 'color' && !colorMacroToHex(v)) return '请填 sgl_rgb(r, g, b) 或 SGL_COLOR_XXX'
  if (/[^\w\s(),.+\-*\/<>|&!?:#"']/.test(v)) return '包含不支持的字符'
  return null
}
