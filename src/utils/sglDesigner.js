/**
 * SGL UI 设计器 —— 组件定义、默认值与 C 代码生成
 */
import { BG_PIXMAP_SYMBOL } from './backgroundImage.js'

export const FONT_OPTIONS = [
  { value: 'consolas14', label: 'Consolas 14' },
  { value: 'consolas23', label: 'Consolas 23' },
  { value: 'consolas24', label: 'Consolas 24' },
  { value: 'consolas32', label: 'Consolas 32' },
  { value: 'song23', label: 'Song 23' },
]

export const ALIGN_OPTIONS = [
  { value: 'left', label: '左对齐' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '右对齐' },
]

/* 圆弧四种模式：实心/圆环 × 直角/圆角，一一对应 sgl_draw.h 的 SGL_ARC_MODE_* */
export const ARC_MODES = [
  { value: 'normal', label: '实心·直角', macro: 'SGL_ARC_MODE_NORMAL' },
  { value: 'ring', label: '圆环·直角', macro: 'SGL_ARC_MODE_RING' },
  { value: 'normal_smooth', label: '实心·圆角', macro: 'SGL_ARC_MODE_NORMAL_SMOOTH' },
  { value: 'ring_smooth', label: '圆环·圆角', macro: 'SGL_ARC_MODE_RING_SMOOTH' },
]

const ALIGN_MAP = {
  left: 'SGL_ALIGN_LEFT_MID',
  center: 'SGL_ALIGN_CENTER',
  right: 'SGL_ALIGN_RIGHT_MID',
}

export const SCREEN_PRESETS = [
  { label: '800 × 480', width: 800, height: 480 },
  { label: '1024 × 600', width: 1024, height: 600 },
  { label: '480 × 320', width: 480, height: 320 },
  { label: '480 × 272', width: 480, height: 272 },
  { label: '320 × 240', width: 320, height: 240 },
  { label: '240 × 240', width: 240, height: 240 },
]

const numberField = (key, label, min, max) => ({ key, label, type: 'number', min, max })
const colorField = (key, label, allowEmpty = false) => ({ key, label, type: 'color', allowEmpty })
const textField = (key, label) => ({ key, label, type: 'text' })
const textareaField = (key, label) => ({ key, label, type: 'textarea' })
const boolField = (key, label) => ({ key, label, type: 'checkbox' })
const selectField = (key, label, options) => ({ key, label, type: 'select', options })

export const WIDGET_DEFS = {
  label: {
    name: '标签',
    hint: '文本',
    defaultSize: { w: 180, h: 32 },
    defaults: {
      text: 'Label',
      font: 'consolas24',
      textColor: '#ffffff',
      bgColor: '',
      align: 'left',
      radius: 4,
      iconFontFile: '',
      iconFontName: '',
      iconFontPath: '',
      iconCode: 0,
      iconSize: 24,
    },
    fields: [
      textField('text', '文本'),
      selectField('font', '字体', FONT_OPTIONS),
      colorField('textColor', '文字颜色'),
      colorField('bgColor', '背景色（留空透明）', true),
      selectField('align', '对齐', ALIGN_OPTIONS),
      numberField('radius', '圆角', 0, 64),
    ],
  },
  button: {
    name: '按钮',
    hint: '点击',
    defaultSize: { w: 140, h: 44 },
    defaults: {
      text: 'Button',
      font: 'consolas24',
      textColor: '#000000',
      color: '#e6e6e6',
      borderColor: '#000000',
      borderWidth: 2,
      radius: 8,
      alpha: 255,
    },
    fields: [
      textField('text', '文本'),
      selectField('font', '字体', FONT_OPTIONS),
      colorField('textColor', '文字颜色'),
      colorField('color', '背景颜色'),
      colorField('borderColor', '边框颜色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      numberField('radius', '圆角', 0, 64),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  rect: {
    name: '矩形',
    hint: '面板',
    defaultSize: { w: 160, h: 100 },
    defaults: {
      color: '#2f6bff',
      radius: 8,
      borderWidth: 0,
      borderColor: '#ffffff',
      alpha: 255,
    },
    fields: [
      colorField('color', '填充颜色'),
      numberField('radius', '圆角', 0, 128),
      numberField('borderWidth', '边框宽度', 0, 16),
      colorField('borderColor', '边框颜色'),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  circle: {
    name: '圆形',
    hint: '圆',
    defaultSize: { w: 80, h: 80 },
    defaults: {
      color: '#ff6b3d',
      borderWidth: 0,
      borderColor: '#ffffff',
      alpha: 255,
    },
    fields: [
      colorField('color', '填充颜色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      colorField('borderColor', '边框颜色'),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  line: {
    name: '直线',
    hint: '线',
    defaultSize: { w: 120, h: 0 },
    defaults: {
      color: '#ffffff',
      width: 2,
    },
    fields: [
      colorField('color', '线条颜色'),
      numberField('width', '线宽', 1, 16),
    ],
  },
  ring: {
    name: '圆环',
    hint: '环',
    // 与 sgl_ring_set_radius 的 circle_zoom 对齐：直径必须是偶数
    defaultSize: { w: 80, h: 80 },
    defaults: {
      color: '#ffffff',
      width: 6,
      alpha: 255,
    },
    fields: [
      colorField('color', '圆环颜色'),
      numberField('width', '圆环宽度', 1, 255),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  roller: {
    name: '滚轮选择',
    hint: '滚轮',
    defaultSize: { w: 120, h: 96 },
    defaults: {
      options: 'Item 0\nItem 1\nItem 2\nItem 3\nItem 4',
      selectedIndex: 0,
      font: 'consolas23',
      textColor: '#000000',
      bgColor: '#ffffff',
      borderColor: '#000000',
      borderWidth: 1,
      selectedColor: '#7b7b7b',
      radius: 0,
      alpha: 255,
      infinite: false,
    },
    fields: [
      textareaField('options', '选项（每行一个）'),
      numberField('selectedIndex', '初始选中项', 0, 65535),
      selectField('font', '字体', FONT_OPTIONS),
      colorField('textColor', '文字颜色'),
      colorField('bgColor', '背景颜色'),
      colorField('selectedColor', '选中条颜色'),
      colorField('borderColor', '边框颜色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      numberField('radius', '圆角', 0, 64),
      numberField('alpha', '透明度', 0, 255),
      boolField('infinite', '无限循环'),
    ],
  },
  arc: {
    name: '圆弧',
    hint: '仪表',
    defaultSize: { w: 120, h: 120 },
    defaults: {
      color: '#5a86ff',
      bgColor: '#2a2f3a',
      startAngle: 0,
      endAngle: 270,
      mode: 'ring',
    },
    fields: [
      colorField('color', '进度颜色'),
      colorField('bgColor', '轨道颜色'),
      numberField('startAngle', '起始角度', 0, 360),
      numberField('endAngle', '结束角度', 0, 360),
      selectField('mode', '模式', ARC_MODES.map((m) => ({ value: m.value, label: m.label }))),
    ],
  },
  slider: {
    name: '滑块',
    hint: '拖动',
    defaultSize: { w: 180, h: 32 },
    defaults: {
      fillColor: '#5a86ff',
      trackColor: '#3a3f4a',
      knobColor: '#ffffff',
      value: 50,
      thickness: 6,
      direct: 'horizontal',
      radius: 8,
    },
    fields: [
      numberField('value', '数值', 0, 100),
      colorField('fillColor', '填充颜色'),
      colorField('trackColor', '轨道颜色'),
      colorField('knobColor', '滑块颜色'),
      numberField('thickness', '轨道厚度', 4, 24),
      selectField('direct', '方向', [
        { value: 'horizontal', label: '水平' },
        { value: 'vertical', label: '垂直' },
      ]),
      numberField('radius', '圆角（≤ 厚度/2）', 0, 64),
    ],
  },
  progress: {
    name: '进度条',
    hint: '进度',
    defaultSize: { w: 180, h: 20 },
    defaults: {
      trackColor: '#2f3542',
      fillColor: '#5a86ff',
      borderColor: '#3a404d',
      borderWidth: 1,
      radius: 6,
      value: 60,
    },
    fields: [
      numberField('value', '数值', 0, 100),
      colorField('trackColor', '轨道颜色'),
      colorField('fillColor', '填充颜色'),
      colorField('borderColor', '边框颜色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      numberField('radius', '圆角', 0, 64),
    ],
  },
  bar: {
    name: '条形进度',
    hint: '条形',
    defaultSize: { w: 160, h: 16 },
    defaults: {
      fillColor: '#5a86ff',
      trackColor: '#2f3542',
      radius: 6,
      value: 55,
      direct: 'horizontal',
    },
    fields: [
      numberField('value', '数值', 0, 100),
      colorField('fillColor', '填充颜色'),
      colorField('trackColor', '轨道颜色'),
      numberField('radius', '圆角', 0, 64),
      selectField('direct', '方向', [
        { value: 'horizontal', label: '水平' },
        { value: 'vertical', label: '垂直' },
      ]),
    ],
  },
  switch: {
    name: '开关',
    hint: '开关',
    defaultSize: { w: 64, h: 32 },
    defaults: {
      color: '#5a86ff',
      bgColor: '#3a3f4a',
      knobColor: '#ffffff',
      status: true,
      radius: 16,
      // SGL 的 sgl_switch_create() 默认 knob_margin = 1；边框宽度默认 0（不画边框）
      margin: 1,
      borderWidth: 0,
      borderColor: '#000000',
    },
    fields: [
      boolField('status', '开启'),
      colorField('color', '开启颜色'),
      colorField('bgColor', '关闭颜色'),
      colorField('knobColor', '滑块颜色'),
      numberField('radius', '圆角', 0, 64),
      numberField('margin', '滑块间距（可正可负）', -127, 127),
      numberField('borderWidth', '边框宽度', 0, 16),
      colorField('borderColor', '边框颜色'),
    ],
  },
  checkbox: {
    name: '复选框',
    hint: '勾选',
    defaultSize: { w: 160, h: 32 },
    defaults: {
      text: 'Checkbox',
      font: 'consolas23',
      textColor: '#ffffff',
      boxColor: '#5a86ff',
      checkColor: '#ffffff',
      status: true,
      radius: 4,
    },
    fields: [
      textField('text', '文本'),
      selectField('font', '字体', FONT_OPTIONS),
      colorField('textColor', '文字颜色'),
      colorField('boxColor', '选框颜色'),
      colorField('checkColor', '勾选颜色'),
      boolField('status', '勾选'),
      // SGL 勾选框圆角固定为「字体高度 / 4」，此处只影响对象焦点框
      numberField('radius', '对象圆角（不影响勾选框）', 0, 32),
    ],
  },
  led: {
    name: '指示灯',
    hint: 'LED',
    defaultSize: { w: 30, h: 30 },
    defaults: {
      onColor: '#00e676',
      offColor: '#1b3d24',
      bgColor: '#000000',
      status: true,
      alpha: 255,
    },
    fields: [
      boolField('status', '点亮'),
      colorField('onColor', '点亮颜色'),
      colorField('offColor', '熄灭颜色'),
      colorField('bgColor', '背景颜色'),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  textbox: {
    name: '文本框',
    hint: '输入',
    defaultSize: { w: 180, h: 36 },
    defaults: {
      text: 'Input text',
      font: 'consolas23',
      textColor: '#ffffff',
      bgColor: '#1f2430',
      borderColor: '#5a86ff',
      borderWidth: 1,
      radius: 6,
    },
    fields: [
      textField('text', '文本'),
      selectField('font', '字体', FONT_OPTIONS),
      colorField('textColor', '文字颜色'),
      colorField('bgColor', '背景颜色'),
      colorField('borderColor', '边框颜色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      numberField('radius', '圆角', 0, 64),
    ],
  },
  qrcode: {
    name: '二维码',
    hint: 'QR',
    defaultSize: { w: 96, h: 96 },
    defaults: {
      text: 'https://github.com/sgl-org/sgl',
      version: 5,
      ecc: '2',
      bgColor: '#ffffff',
      cellColor: '#000000',
      zone: 2,
      scale: 2,
      alpha: 255,
    },
    fields: [
      textField('text', '内容'),
      numberField('version', '版本 (1-40)', 1, 40),
      selectField('ecc', '纠错等级', [
        { value: '0', label: 'L (7%)' },
        { value: '1', label: 'M (15%)' },
        { value: '2', label: 'Q (25%)' },
        { value: '3', label: 'H (30%)' },
      ]),
      colorField('bgColor', '背景颜色'),
      colorField('cellColor', '模块颜色'),
      numberField('zone', '静区', 0, 16),
      numberField('scale', '缩放', 1, 8),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  icon: {
    name: '图标',
    hint: '字体图标',
    defaultSize: { w: 32, h: 32 },
    defaults: {
      fontFile: '',
      fontName: '',
      fontPath: '',
      code: 0xe800,
      char: '',
      size: 24,
      color: '#ffffff',
    },
    fields: [
      numberField('size', '字号', 8, 128),
      colorField('color', '图标颜色'),
    ],
  },
}

export const PALETTE = [
  'label',
  'button',
  'rect',
  'circle',
  'line',
  'ring',
  'roller',
  'arc',
  'slider',
  'progress',
  'bar',
  'switch',
  'checkbox',
  'led',
  'textbox',
  'qrcode',
]

let idSeed = 1

/**
 * 必须保持正圆（宽高相等）的控件类型。
 * 圆形和指示灯都是球形发光体，宽高不等会变成椭圆；圆环按 sgl_ring_set_radius
 * 的 circle_zoom 计算，直径还必须是偶数；圆弧、其它控件仍可自定义宽高比。
 */
const CIRCULAR_WIDGET_TYPES = ['circle', 'led', 'ring']

export function isCircularWidget(widget) {
  return !!widget && CIRCULAR_WIDGET_TYPES.includes(widget.type)
}

/**
 * 把正圆控件的宽高归一成同一个直径（取较小值，避免修正后越界）。
 * 返回是否发生了修正，供导入旧设计稿 / 恢复历史时统一使用。
 */
export function normalizeCircularSize(widget) {
  if (!isCircularWidget(widget)) return false
  const w = Math.max(1, Number(widget.w) || 1)
  const h = Math.max(1, Number(widget.h) || 1)
  let diameter = Math.min(w, h)
  if (widget.type === 'ring') {
    // radius = width / 2 是整数，奇数直径会让 circle_zoom 把对象缩掉 1px
    diameter = Math.max(2, Math.floor(diameter / 2) * 2)
    widget.width = clampRingWidth(widget.width, diameter)
  }
  widget.w = diameter
  widget.h = diameter
  return w !== diameter || h !== diameter
}

/**
 * 正圆控件拖拽缩放：算出保持正圆的包围盒。
 * box    —— 已按画布边界裁剪的 { left, top, right, bottom }
 * handle —— 'n' / 's' / 'e' / 'w' 或其组合（如 'se'）
 * orig   —— 拖拽开始时的 { x, y, w, h }
 * bounds —— 画布 { width, height }
 * 以变化更大的轴作为直径，没被拖动的边保持为锚点，超出画布时整体平移。
 */
export function circularResizeBox(box, handle, orig, bounds, minSize = 8) {
  let { left, top, right, bottom } = box
  const widthDelta = Math.abs(right - left - orig.w)
  const heightDelta = Math.abs(bottom - top - orig.h)
  let size = widthDelta >= heightDelta ? right - left : bottom - top
  size = Math.min(bounds.width, bounds.height, Math.max(minSize, size))
  if (handle.includes('w')) left = right - size
  else right = left + size
  if (handle.includes('n')) top = bottom - size
  else bottom = top + size
  if (left < 0) { right -= left; left = 0 }
  if (right > bounds.width) { left -= right - bounds.width; right = bounds.width }
  if (top < 0) { bottom -= top; top = 0 }
  if (bottom > bounds.height) { top -= bottom - bounds.height; bottom = bounds.height }
  return { left, top, right, bottom }
}

export function createWidget(type, x, y, width, height) {
  const def = WIDGET_DEFS[type]
  const size = def.defaultSize
  const w = width ?? size.w
  // 正圆控件从创建起就保证宽高一致
  const h = CIRCULAR_WIDGET_TYPES.includes(type) ? w : (height ?? size.h)
  const widget = {
    id: `w${Date.now().toString(36)}${idSeed++}`,
    type,
    name: def.name,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(w),
    h: Math.round(h),
    ...def.defaults,
  }
  normalizeCircularSize(widget)
  return widget
}

export function createProject() {
  return {
    version: 1,
    name: 'main_screen',
    width: 320,
    height: 240,
    bgColor: '#101118',
    // 画布背景图片：只存轻量元数据，真正的 RGB565 像素由 Designer.vue 单独持久化
    bgImage: null,
    // stretch = 整图拉伸铺满整个画布（默认）；cover = 等比铺满后居中裁剪
    bgFitMode: 'stretch',
    widgets: [],
    fonts: [],
  }
}

/* ---------------- C 代码生成 ---------------- */

function hexToRgb(hex) {
  const fallback = { r: 255, g: 255, b: 255 }
  if (!hex || typeof hex !== 'string') return fallback
  let value = hex.trim().replace('#', '')
  if (value.length === 3) {
    value = value.split('').map((c) => c + c).join('')
  }
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return fallback
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}

function cColor(hex) {
  const { r, g, b } = hexToRgb(hex)
  return `sgl_rgb(${r}, ${g}, ${b})`
}

function cString(text) {
  const escaped = String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
  return `"${escaped}"`
}

function utf8Bytes(text) {
  const bytes = []
  for (const ch of String(text ?? '')) {
    const code = ch.codePointAt(0)
    if (code <= 0x7f) bytes.push(code)
    else if (code <= 0x7ff) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    else if (code <= 0xffff) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
  }
  return bytes
}

/* 图标字形按 UTF-8 字节转义，避免 C 源文件编码问题 */
function cUtf8String(text) {
  const bytes = utf8Bytes(text)
  if (!bytes.length) return '""'
  return `"${bytes.map((b) => '\\x' + b.toString(16).padStart(2, '0')).join('')}"`
}

/* 图标本质上是一个使用图标字体的 Label 控件 */
export function isIconWidget(widget) {
  return !!widget && (
    widget.type === 'icon' ||
    (widget.type === 'label' && !!widget.iconFontFile)
  )
}

export function iconFontSize(widget) {
  const raw = widget?.type === 'icon' ? widget.size : (widget?.iconSize ?? widget?.size)
  const size = Number.parseInt(raw, 10)
  if (!Number.isFinite(size)) return 24
  return Math.min(128, Math.max(8, size))
}

export function iconFontSymbol(size) {
  return `designer_icons_${size}`
}

export function iconWidgetChar(widget) {
  if (!widget) return ''
  if (widget.type === 'icon') {
    return widget.char || (Number(widget.code) ? String.fromCodePoint(Number(widget.code)) : '')
  }
  return widget.text || (Number(widget.iconCode) ? String.fromCodePoint(Number(widget.iconCode)) : '')
}

export function iconWidgetColor(widget) {
  return widget.textColor || widget.color || '#ffffff'
}

function clampInt(value, min, max, fallback) {
  const num = Number.parseInt(value, 10)
  if (Number.isNaN(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

function emitIconLabel(lines, widget, v, x, y, w, h) {
  const size = iconFontSize(widget)
  const symbol = iconFontSymbol(size)
  lines.push(`    sgl_obj_t *${v} = sgl_label_create(root);`)
  lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
  lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
  lines.push(`    sgl_label_set_font(${v}, &${symbol});`)
  lines.push(`    sgl_label_set_text(${v}, ${cUtf8String(iconWidgetChar(widget))});`)
  lines.push(`    sgl_label_set_text_color(${v}, ${cColor(iconWidgetColor(widget))});`)
  lines.push(`    sgl_label_set_text_align(${v}, ${ALIGN_MAP.center || 'SGL_ALIGN_CENTER'});`)
}

function emitWidget(lines, widget, index, project) {
  const def = WIDGET_DEFS[widget.type]
  if (!def) return
  const v = `obj${index + 1}`
  const x = Math.round(widget.x)
  const y = Math.round(widget.y)
  const w = Math.max(1, Math.round(widget.w))
  const h = Math.max(1, Math.round(widget.h))
  const comment = `    /* ${index + 1}. ${def.name}${widget.name ? ' : ' + widget.name : ''} */`

  lines.push(comment)
  switch (widget.type) {
    case 'label': {
      if (isIconWidget(widget)) {
        emitIconLabel(lines, widget, v, x, y, w, h)
        break
      }
      lines.push(`    sgl_obj_t *${v} = sgl_label_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_label_set_font(${v}, &${widget.font || 'consolas24'});`)
      lines.push(`    sgl_label_set_text(${v}, ${cString(widget.text)});`)
      lines.push(`    sgl_label_set_text_color(${v}, ${cColor(widget.textColor)});`)
      lines.push(`    sgl_label_set_text_align(${v}, ${ALIGN_MAP[widget.align] || 'SGL_ALIGN_LEFT_MID'});`)
      if (widget.bgColor) {
        lines.push(`    sgl_label_set_bg_color(${v}, ${cColor(widget.bgColor)});`)
        if (Number(widget.radius) > 0) {
          lines.push(`    sgl_label_set_radius(${v}, ${clampInt(widget.radius, 0, 255, 0)});`)
        }
      }
      break
    }
    case 'icon': {
      emitIconLabel(lines, widget, v, x, y, w, h)
      break
    }
    case 'button': {
      lines.push(`    sgl_obj_t *${v} = sgl_button_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_button_set_font(${v}, &${widget.font || 'consolas24'});`)
      lines.push(`    sgl_button_set_text(${v}, ${cString(widget.text)});`)
      lines.push(`    sgl_button_set_text_color(${v}, ${cColor(widget.textColor)});`)
      lines.push(`    sgl_button_set_color(${v}, ${cColor(widget.color)});`)
      // SGL 控件创建时自带 2px 黑色默认边框；即使设计器里边框宽度为 0，
      // 也必须显式覆盖宽度和颜色，否则仿真仍会画出与画布不一致的黑边。
      lines.push(`    sgl_button_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 255, 0)});`)
      lines.push(`    sgl_button_set_border_color(${v}, ${cColor(widget.borderColor)});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_button_set_radius(${v}, ${clampInt(widget.radius, 0, 255, 0)});`)
      }
      lines.push(`    sgl_button_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      break
    }
    case 'rect': {
      lines.push(`    sgl_obj_t *${v} = sgl_rect_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_rect_set_color(${v}, ${cColor(widget.color)});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_rect_set_radius(${v}, ${clampInt(widget.radius, 0, 65535, 0)});`)
      }
      lines.push(`    sgl_rect_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 255, 0)});`)
      lines.push(`    sgl_rect_set_border_color(${v}, ${cColor(widget.borderColor)});`)
      lines.push(`    sgl_rect_set_main_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      break
    }
    case 'circle': {
      // 兜底：即使读到旧工程里宽高不等的数据，也按正圆导出，保证仿真与画布一致
      const diameter = Math.min(w, h)
      lines.push(`    sgl_obj_t *${v} = sgl_circle_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${diameter}, ${diameter});`)
      lines.push(`    sgl_circle_set_color(${v}, ${cColor(widget.color)});`)
      lines.push(`    sgl_circle_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 255, 0)});`)
      lines.push(`    sgl_circle_set_border_color(${v}, ${cColor(widget.borderColor)});`)
      lines.push(`    sgl_circle_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      break
    }
    case 'line': {
      lines.push(`    sgl_obj_t *${v} = sgl_line_create(root);`)
      lines.push(`    sgl_line_set_pos(${v}, ${x}, ${y}, ${x + w}, ${y + h});`)
      lines.push(`    sgl_line_set_width(${v}, ${clampInt(widget.width, 1, 255, 2)});`)
      lines.push(`    sgl_line_set_color(${v}, ${cColor(widget.color)});`)
      break
    }
    case 'ring': {
      const g = ringGeometry(widget)
      // sgl_ring_set_radius 内部调用 circle_zoom，直径必须是 2*radius，否则对象尺寸会被改写
      lines.push(`    sgl_obj_t *${v} = sgl_ring_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${g.diameter}, ${g.diameter});`)
      lines.push(`    sgl_ring_set_radius(${v}, ${g.inner}, ${g.outer});`)
      lines.push(`    sgl_ring_set_color(${v}, ${cColor(g.color)});`)
      lines.push(`    sgl_ring_set_alpha(${v}, ${g.alpha});`)
      break
    }
    case 'roller': {
      const g = rollerGeometry(widget, project?.fonts)
      lines.push(`    sgl_obj_t *${v} = sgl_roller_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_roller_set_option_dynamic(${v}, ${cString(widget.options || '')});`)
      lines.push(`    sgl_roller_set_text_font(${v}, &${widget.font || 'consolas23'});`)
      lines.push(`    sgl_roller_set_text_color(${v}, ${cColor(g.color)});`)
      lines.push(`    sgl_roller_set_bg_color(${v}, ${cColor(g.bgColor)});`)
      lines.push(`    sgl_roller_set_selected_color(${v}, ${cColor(g.selectedColor)});`)
      lines.push(`    sgl_roller_set_border_width(${v}, ${g.border});`)
      lines.push(`    sgl_roller_set_border_color(${v}, ${cColor(g.borderColor)});`)
      lines.push(`    sgl_roller_set_radius(${v}, ${g.radius});`)
      lines.push(`    sgl_roller_set_alpha(${v}, ${g.alpha});`)
      lines.push(`    sgl_roller_set_infinite_mode(${v}, ${g.infinite ? 'true' : 'false'});`)
      if (g.items.length) {
        // 库没有公开的“设置初始选中项”接口；选项、字体都已设置完毕，
        // 这里按 sgl_roller_sync_selection 的公式直接落到公开的滚动状态字段上。
        lines.push(`    {`)
        lines.push(`        sgl_roller_t *roller = sgl_container_of(${v}, sgl_roller_t, obj);`)
        lines.push(`        roller->item_selected = ${g.selectedIndex};`)
        lines.push(`        roller->text_offset = (uint16_t)sgl_separated_option_get_offset(roller->opt_text, ${g.selectedIndex});`)
        lines.push(`        roller->sc.offset = (int32_t)roller->item_selected * (sgl_font_get_height(roller->font) + 6);`)
        lines.push(`    }`)
      }
      break
    }
    case 'arc': {
      const g = arcGeometry(widget)
      lines.push(`    sgl_obj_t *${v} = sgl_arc_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_arc_set_radius(${v}, ${g.inner}, ${g.outer});`)
      lines.push(`    sgl_arc_set_color(${v}, ${cColor(widget.color)});`)
      lines.push(`    sgl_arc_set_bg_color(${v}, ${cColor(widget.bgColor)});`)
      lines.push(`    sgl_arc_set_start_angle(${v}, ${g.startAngle});`)
      lines.push(`    sgl_arc_set_end_angle(${v}, ${g.endAngle});`)
      lines.push(`    sgl_arc_set_mode(${v}, ${g.macro});`)
      break
    }
    case 'slider': {
      lines.push(`    sgl_obj_t *${v} = sgl_slider_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_slider_set_value(${v}, ${clampInt(widget.value, 0, 100, 50)});`)
      lines.push(`    sgl_slider_set_fill_color(${v}, ${cColor(widget.fillColor)});`)
      lines.push(`    sgl_slider_set_track_color(${v}, ${cColor(widget.trackColor)});`)
      lines.push(`    sgl_slider_set_knob_color(${v}, ${cColor(widget.knobColor)});`)
      // 库内部会把 thickness 钳到至少 4；显式下发 border 让 fill_pos 不再依赖父对象尺寸
      lines.push(`    sgl_slider_set_thickness(${v}, ${clampSliderThickness(widget.thickness)});`)
      lines.push(`    sgl_slider_set_border_width(${v}, 2);`)
      lines.push(`    sgl_slider_set_direct(${v}, ${widget.direct === 'vertical' ? 'SGL_DIRECT_VERTICAL' : 'SGL_DIRECT_HORIZONTAL'});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_slider_set_radius(${v}, ${clampInt(widget.radius, 0, 255, 0)});`)
      }
      break
    }
    case 'progress': {
      lines.push(`    sgl_obj_t *${v} = sgl_progress_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_progress_set_value(${v}, ${clampInt(widget.value, 0, 100, 60)});`)
      lines.push(`    sgl_progress_set_track_color(${v}, ${cColor(widget.trackColor)});`)
      lines.push(`    sgl_progress_set_fill_color(${v}, ${cColor(widget.fillColor)});`)
      lines.push(`    sgl_progress_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 255, 0)});`)
      lines.push(`    sgl_progress_set_border_color(${v}, ${cColor(widget.borderColor)});`)
      // 画布按库默认的 4px 条宽 / 4px 间隔 / 0 圆角复刻，显式下发避免库默认值变化后失配
      lines.push(`    sgl_progress_set_fill_width(${v}, 4);`)
      lines.push(`    sgl_progress_set_fill_gap(${v}, 4);`)
      lines.push(`    sgl_progress_set_fill_radius(${v}, 0);`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_progress_set_radius(${v}, ${clampInt(widget.radius, 0, 255, 0)});`)
      }
      break
    }
    case 'bar': {
      lines.push(`    sgl_obj_t *${v} = sgl_bar_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_bar_set_value(${v}, ${clampInt(widget.value, 0, 100, 55)});`)
      lines.push(`    sgl_bar_set_fill_color(${v}, ${cColor(widget.fillColor)});`)
      lines.push(`    sgl_bar_set_track_color(${v}, ${cColor(widget.trackColor)});`)
      // 画布按库默认 2px 黑边复刻，显式下发避免库默认值变化后失配
      lines.push(`    sgl_bar_set_border_width(${v}, 2);`)
      lines.push(`    sgl_bar_set_border_color(${v}, sgl_rgb(0, 0, 0));`)
      lines.push(`    sgl_bar_set_direct(${v}, ${widget.direct === 'vertical' ? 'SGL_DIRECT_VERTICAL' : 'SGL_DIRECT_HORIZONTAL'});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_bar_set_radius(${v}, ${clampInt(widget.radius, 0, 255, 0)});`)
      }
      break
    }
    case 'switch': {
      lines.push(`    sgl_obj_t *${v} = sgl_switch_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_switch_set_status(${v}, ${widget.status ? 'true' : 'false'});`)
      lines.push(`    sgl_switch_set_color(${v}, ${cColor(widget.color)});`)
      lines.push(`    sgl_switch_set_bg_color(${v}, ${cColor(widget.bgColor)});`)
      lines.push(`    sgl_switch_set_knob_color(${v}, ${cColor(widget.knobColor)});`)
      // 无条件下发边框宽度（默认 0），让仿真与画布一致；旧工程缺字段时按 0 兜底
      lines.push(`    sgl_switch_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 255, 0)});`)
      lines.push(`    sgl_switch_set_border_color(${v}, ${cColor(widget.borderColor || '#000000')});`)
      // margin 依赖控件高度，这里再钳一次，防止旧工程 / 手改数据导出越界值
      lines.push(`    sgl_switch_set_knob_margin(${v}, ${clampSwitchMargin(widget.margin ?? 1, h)});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_switch_set_radius(${v}, ${clampInt(widget.radius, 0, 65535, 0)});`)
      }
      break
    }
    case 'checkbox': {
      lines.push(`    sgl_obj_t *${v} = sgl_checkbox_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_checkbox_set_font(${v}, &${widget.font || 'consolas23'});`)
      lines.push(`    sgl_checkbox_set_text(${v}, ${cString(widget.text)});`)
      lines.push(`    sgl_checkbox_set_text_color(${v}, ${cColor(widget.textColor)});`)
      lines.push(`    sgl_checkbox_set_box_color(${v}, ${cColor(widget.boxColor)});`)
      lines.push(`    sgl_checkbox_set_check_color(${v}, ${cColor(widget.checkColor)});`)
      lines.push(`    sgl_checkbox_set_status(${v}, ${widget.status ? 'true' : 'false'});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_checkbox_set_radius(${v}, ${clampInt(widget.radius, 0, 255, 0)});`)
      }
      break
    }
    case 'led': {
      // SGL 的 LED 只按宽度取半径，宽高不等时会出现椭圆/黑色角块；统一按直径导出
      const diameter = Math.min(w, h)
      lines.push(`    sgl_obj_t *${v} = sgl_led_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${diameter}, ${diameter});`)
      lines.push(`    sgl_led_set_on_color(${v}, ${cColor(widget.onColor)});`)
      lines.push(`    sgl_led_set_off_color(${v}, ${cColor(widget.offColor)});`)
      lines.push(`    sgl_led_set_bg_color(${v}, ${cColor(widget.bgColor)});`)
      lines.push(`    sgl_led_set_status(${v}, ${widget.status ? 'true' : 'false'});`)
      lines.push(`    sgl_led_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      break
    }
    case 'textbox': {
      lines.push(`    sgl_obj_t *${v} = sgl_textbox_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_textbox_set_text_font(${v}, &${widget.font || 'consolas23'});`)
      lines.push(`    sgl_textbox_set_text(${v}, ${cString(widget.text)});`)
      lines.push(`    sgl_textbox_set_text_color(${v}, ${cColor(widget.textColor)});`)
      lines.push(`    sgl_textbox_set_bg_color(${v}, ${cColor(widget.bgColor)});`)
      lines.push(`    sgl_textbox_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 255, 0)});`)
      lines.push(`    sgl_textbox_set_border_color(${v}, ${cColor(widget.borderColor)});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_textbox_set_radius(${v}, ${clampInt(widget.radius, 0, 255, 0)});`)
      }
      break
    }
    case 'qrcode': {
      lines.push(`    sgl_obj_t *${v} = sgl_qrcode_create(root);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_qrcode_set_version(${v}, ${clampInt(widget.version, 1, 40, 5)});`)
      lines.push(`    sgl_qrcode_set_ecc(${v}, ${clampInt(widget.ecc, 0, 3, 2)});`)
      lines.push(`    sgl_qrcode_set_text(${v}, ${cString(widget.text)});`)
      lines.push(`    sgl_qrcode_set_bg_color(${v}, ${cColor(widget.bgColor)});`)
      lines.push(`    sgl_qrcode_set_cell_color(${v}, ${cColor(widget.cellColor)});`)
      lines.push(`    sgl_qrcode_set_zone(${v}, ${clampInt(widget.zone, 0, 255, 2)});`)
      lines.push(`    sgl_qrcode_set_scale(${v}, ${clampInt(widget.scale, 1, 255, 2)});`)
      lines.push(`    sgl_qrcode_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      break
    }
    default:
      break
  }
  lines.push('')
}

export function generateC(project) {
  const lines = []
  lines.push('/*')
  lines.push(' * Auto-generated by SGLToolKit UI Designer')
  lines.push(` * Project : ${project.name || 'main_screen'}`)
  lines.push(` * Screen  : ${project.width} x ${project.height}`)
  lines.push(' */')
  lines.push('')
  lines.push('#include <sgl.h>')
  lines.push('')

  const hasBackground = Boolean(project.bgImage && project.bgImage.id)
  if (hasBackground) {
    lines.push('/* 画布背景图片：RGB565 位图由 designer_bg_image.c 提供 */')
    lines.push(`extern const sgl_pixmap_t ${BG_PIXMAP_SYMBOL};`)
    lines.push('')
  }

  const visibleWidgets = project.widgets.filter((widget) => !widget.hidden)
  const iconSizes = [...new Set(
    visibleWidgets.filter((widget) => isIconWidget(widget)).map((widget) => iconFontSize(widget)),
  )].sort((a, b) => a - b)
  if (iconSizes.length) {
    lines.push('/* 图标字体：相同字号的图标已合并生成 */')
    iconSizes.forEach((size) => {
      lines.push(`extern const sgl_font_t ${iconFontSymbol(size)};`)
    })
    lines.push('')
  }

  const uiFonts = collectUiFontGroups(project)
  if (uiFonts.length) {
    lines.push('/* 本地字体：仅转换界面中实际出现的字符 */')
    uiFonts.forEach((font) => {
      lines.push(`extern const sgl_font_t ${font.symbol};`)
    })
    lines.push('')
  }

  lines.push('void sgl_designer_ui_create(sgl_obj_t *parent)')
  lines.push('{')
  lines.push('    sgl_obj_t *root = parent ? parent : sgl_screen_act();')
  lines.push('')
  lines.push('    if (parent == NULL) {')
  lines.push(`        sgl_page_set_color(root, ${cColor(project.bgColor || '#101118')});`)
  // sgl_page_set_color 会把 page->pixmap 清成 NULL，背景图必须在它之后设置
  if (hasBackground) {
    lines.push(`        sgl_page_set_pixmap(root, &${BG_PIXMAP_SYMBOL});`)
  }
  lines.push('    }')
  lines.push('')
  visibleWidgets.forEach((widget, index) => emitWidget(lines, widget, index, project))
  if (visibleWidgets.length === 0) {
    lines.push('    /* 画布还是空的，从左侧拖入组件开始设计 */')
    lines.push('')
  }
  lines.push('}')
  lines.push('')
  return lines.join('\n')
}

/**
 * SGL 内置点阵字体的真实高度（sgl_font_t.font_height）。
 * 复选框勾选框的边长就等于它；注意 consolas32 实际是 34，不能拿 CSS 字号代替。
 */
export const SGL_FONT_HEIGHTS = {
  consolas14: 14,
  consolas23: 23,
  consolas24: 24,
  consolas32: 34,
  song23: 23,
}

/* ---------------- 圆弧（Arc）模式与几何 ---------------- */

/** 归一化圆弧模式，兼容旧项目里只保存了 normal/ring 的情况。 */
export function normalizeArcMode(mode) {
  return ARC_MODES.some((m) => m.value === mode) ? mode : 'ring'
}

/** 模式值映射到 sgl_draw.h 的 SGL_ARC_MODE_* 宏。 */
export function arcModeMacro(mode) {
  const found = ARC_MODES.find((m) => m.value === normalizeArcMode(mode))
  return found ? found.macro : 'SGL_ARC_MODE_RING'
}

/**
 * 复刻 sgl_src/widgets/arc/sgl_arc.c 与 generateC 里的半径推导：
 * outer = max(4, round(min/2) - 2)，inner = max(1, outer - max(6, round(min*0.16)))。
 * 同时给出画布预览需要的模式标志：ring = 是否画背景整圆轨道，smooth = 端点是否圆角。
 */
export function arcGeometry(widget) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const min = Math.min(w, h)
  const outer = Math.max(4, Math.round(min / 2) - 2)
  const thickness = Math.max(6, Math.round(min * 0.16))
  const inner = Math.max(1, outer - thickness)

  const mode = normalizeArcMode(widget?.mode)
  const isRing = mode === 'ring' || mode === 'ring_smooth'
  const isSmooth = mode === 'normal_smooth' || mode === 'ring_smooth'

  let startAngle = clampInt(widget?.startAngle, 0, 360, 0)
  let endAngle = clampInt(widget?.endAngle, 0, 360, 270)
  let span = endAngle - startAngle
  if (span <= 0) span += 360
  span = Math.min(360, span)

  return {
    w,
    h,
    cx: w / 2,
    cy: h / 2,
    inner,
    outer,
    thickness,
    mid: (inner + outer) / 2,
    strokeWidth: outer - inner,
    mode,
    macro: arcModeMacro(mode),
    isRing,
    isSmooth,
    startAngle,
    endAngle,
    span,
    // pathLength=100 时：负偏移把起点沿顺时针推到 startAngle，长度按跨度百分比
    dashArray: `${(span / 360) * 100} 100`,
    dashOffset: -((startAngle % 360) / 360) * 100,
    color: widget?.color || '#5a86ff',
    bgColor: widget?.bgColor || '#2a2f3a',
  }
}

/* ---------------- 圆环（Ring）几何 ---------------- */

/** 环宽是 uint8_t，且 sgl_ring_set_radius 要求 inner = outer - width >= 0。 */
export function clampRingWidth(width, diameter) {
  const outer = Math.max(1, Math.floor(Math.max(2, Number(diameter) || 2) / 2))
  return Math.min(255, outer - 1, Math.max(1, clampInt(width, 1, 255, 2)))
}

/**
 * 复刻 sgl_ring_construct_cb + sgl_draw_fill_ring：
 * - sgl_ring_set_radius(obj, inner, outer) 通过 circle_zoom 把对象固定在 2*outer 的正方形内；
 * - 绘制中心是像素中心 (outer - 0.5, outer - 0.5)，外半径 outer、内半径 outer - width。
 * 画布用 SVG stroke 画同一条环带，圆心也按像素中心取，避免整体偏移半像素。
 */
export function ringGeometry(widget) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const diameter = Math.max(2, Math.floor(Math.min(w, h) / 2) * 2)
  const outer = diameter / 2
  const width = clampRingWidth(widget?.width, diameter)
  const inner = outer - width
  return {
    w,
    h,
    diameter,
    outer,
    inner,
    width,
    cx: outer - 0.5,
    cy: outer - 0.5,
    r: outer - width / 2,
    color: widget?.color || '#ffffff',
    alpha: clampInt(widget?.alpha, 0, 255, 255),
  }
}

/* ---------------- 滚轮选择（Roller）几何 ---------------- */

/** 与 sgl_color_mixer(white, black, 128) 在 RGB565 下的结果近似（约 #7b7b7b）。 */
export const ROLLER_DEFAULT_SELECTED_COLOR = '#7b7b7b'

/** SGL 字体高度：内置点阵字体有真实高度，自定义字体按字号近似。 */
export function rollerFontHeight(widget, fonts = []) {
  const custom = (fonts || []).find((item) => item?.symbol === widget?.font)
  if (custom) return clampInt(custom.size, 8, 128, 24)
  return SGL_FONT_HEIGHTS[widget?.font] || 24
}

/** 与 sgl_separated_option_get_count 一致：末尾的空行不算选项。 */
export function rollerOptions(widget) {
  const text = String(widget?.options ?? '')
  if (!text) return []
  const items = text.split('\n')
  if (items.length > 1 && items[items.length - 1] === '') items.pop()
  return items
}

/**
 * 复刻 sgl_roller_construct_cb 的静态布局：
 * - item_h = font_height + 6；
 * - 选中带在控件高度内垂直居中：band_y1 = y + (widget_h - item_h) / 2（C 整数除法向零截断）；
 * - 背景用 sgl_draw_rect，边框在 coords 内侧；选中带 x 方向避开边框；
 * - 选项 j 的绘制起点 = band_y1 + (j - selected_index) * item_h，超出控件的部分被 area 裁掉。
 */
export function rollerGeometry(widget, fonts = []) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const fontHeight = rollerFontHeight(widget, fonts)
  const itemHeight = fontHeight + 6
  const border = clampInt(widget?.borderWidth, 0, 255, 1)
  const bandTop = Math.trunc((h - itemHeight) / 2)
  const items = rollerOptions(widget)
  const selectedIndex = items.length
    ? Math.min(items.length - 1, Math.max(0, clampInt(widget?.selectedIndex, 0, 65535, 0)))
    : 0
  const infinite = Boolean(widget?.infinite)
  return {
    w,
    h,
    fontHeight,
    itemHeight,
    border,
    bandTop,
    items,
    selectedIndex,
    infinite,
    radius: clampInt(widget?.radius, 0, 255, 0),
    color: widget?.textColor || '#000000',
    bgColor: widget?.bgColor || '#ffffff',
    selectedColor: widget?.selectedColor || ROLLER_DEFAULT_SELECTED_COLOR,
    borderColor: widget?.borderColor || '#000000',
    alpha: clampInt(widget?.alpha, 0, 255, 255),
  }
}

/**
 * 复刻 sgl_src/widgets/checkbox/sgl_checkbox.c 的 sgl_checkbox_construct_cb：
 * - 勾选框边长 box_w = sgl_font_get_height(font)，圆角 box_w / 4；
 * - 选中时用 sgl_draw_line_fill_slanted 画两条线，端点由 off_20/off_50/off_40/off_72/off_26 算出；
 * - 线宽参数 lw = box_w >> 3，实际全不透明核心 + 抗锯齿边总宽约 2 * lw。
 * 返回画布预览复现这些像素所需的 SVG 参数。
 */
export function checkboxMarkGeometry(size) {
  const bw = Math.max(1, Math.round(size))
  const off20 = (bw * 205) >> 10
  const off50 = bw >> 1
  const off40 = (bw * 410) >> 10
  const off72 = (bw * 737) >> 10
  const off26 = (bw * 266) >> 10
  return {
    size: bw,
    radius: Math.floor(bw / 4),
    d: `M${off20} ${off50} L${off40} ${off72} L${off72} ${off26}`,
    width: Math.max(1, bw >> 3) * 2,
  }
}

/* ---------------- 开关（Switch）几何 ---------------- */

/**
 * 开关的 margin 可正可负，但绝对值必须严格小于控件高度的一半。
 * 取整后上界为 ceil(h/2)-1（h=32 → ±15，h=31 → ±15，h=1 → 0）。
 * sgl_switch_t.knob_margin 是 int8_t，再收敛到 ±127。
 */
export function switchMaxMargin(height) {
  const h = Math.max(1, Math.round(Number(height) || 1))
  return Math.max(0, Math.min(127, Math.ceil(h / 2) - 1))
}

export function clampSwitchMargin(margin, height) {
  const max = switchMaxMargin(height)
  const n = Math.round(Number(margin))
  if (!Number.isFinite(n)) return 0
  return Math.min(max, Math.max(-max, n))
}

/** 导入旧工程、改高度或缩放后把 margin 收回合法范围；返回是否发生修正。 */
export function normalizeSwitchMargin(widget) {
  if (!widget || widget.type !== 'switch') return false
  const raw = Number.isFinite(Number(widget.margin)) ? widget.margin : 1
  const clamped = clampSwitchMargin(raw, widget.h)
  if (widget.margin === clamped) return false
  widget.margin = clamped
  return true
}

/**
 * 逐行复刻 sgl_src/widgets/switch/sgl_switch.c 的 sgl_switch_construct_cb。
 *
 * SGL 的坐标是闭区间（x2 = x1 + w - 1，故 obj_h = h - 1），矩形的像素
 * 宽高是 x2-x1+1；C 的整数除法一律向零截断，这里用 Math.trunc 对应。
 * border 来自 obj->border：sgl_obj_set_border_width 会把它限制在 min(w,h)/2。
 *
 * margin >= 0：滑块向内缩（knob_offset = margin + border）；
 * margin <  0：外框向内缩（bg_inset = -margin），滑块相对变大并超出外框。
 */
export function switchGeometry(widget) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const margin = clampSwitchMargin(widget?.margin ?? 1, h)
  const wantBorder = Math.round(Number(widget?.borderWidth) || 0)
  const border = Math.max(0, Math.min(wantBorder, Math.floor(w / 2), Math.floor(h / 2)))
  const radius = Math.max(0, Math.round(Number(widget?.radius) || 0))
  const objH = h - 1

  let knobOffset, knobSize, bgInset
  if (margin >= 0) {
    knobOffset = margin + border
    knobSize = objH - 2 * knobOffset
    bgInset = 0
  } else {
    knobOffset = border
    knobSize = objH - 2 * knobOffset
    bgInset = -margin
  }
  knobSize = Math.max(0, knobSize)

  const bgDrawH = objH - 2 * bgInset
  // C 里 bg_r 可能为负（极矮控件），滑块半径仍按这个原始值计算；
  // 只有交给 CSS 的 border-radius 才需要夹到 0（SGL 对 radius<=0 画直角，等价）。
  const bgRRaw = Math.min(radius, Math.trunc(bgDrawH / 2) - 1)
  const bgR = Math.max(0, bgRRaw)

  let knobR = margin >= 0
    ? bgRRaw - Math.trunc(knobOffset / 2) - 2 * border + 1
    : Math.min(radius - border + 1, Math.trunc(knobSize / 2))
  if (knobR < 0) knobR = 2

  // 闭区间：绘制宽度 = knob_size + 1
  const knobPx = knobSize + 1
  const left = widget?.status
    ? w - 1 - knobOffset - knobSize
    : knobOffset

  return {
    margin,
    border,
    body: {
      left: bgInset,
      top: bgInset,
      width: Math.max(0, w - 2 * bgInset),
      height: Math.max(0, h - 2 * bgInset),
      radius: bgR,
      border,
      borderColor: widget?.borderColor || '#000000',
      background: widget?.status ? widget.color : widget.bgColor,
    },
    knob: {
      left,
      top: knobOffset,
      size: knobPx,
      radius: knobR,
      background: widget?.knobColor || '#ffffff',
    },
  }
}

/* ---------------- 滑块（Slider）几何 ---------------- */

/** sgl_slider_set_thickness() 内部用 sgl_max(thickness, 4)，轨道至少 4px。 */
export function clampSliderThickness(thickness) {
  const n = Math.round(Number(thickness))
  return Math.min(255, Math.max(4, Number.isFinite(n) ? n : 6))
}

/**
 * 逐行复刻 sgl_src/widgets/slider/sgl_slider.c 的 sgl_slider_construct_cb。
 *
 * SGL 坐标是闭区间（x2 = x1 + w - 1），C 的整数除法一律向零截断，这里用 Math.trunc。
 * - knob_r = (h 或 w) / 2 - 2，轨道两端各让出 knob_r + 1；
 * - bar 高度 / 宽度 = thickness，居中放置；
 * - fill_pos = x1 + w*value/100 - border（水平）或 y2 - h*value/100 + border（垂直），
 *   再 sgl_clamp 到轨道两端；border = min3(2, w/2, h/2)；
 * - 水平时先画 fill（左）后画 track（右），垂直时先画 fill（下）后画 track（上），
 *   后画的 track 会覆盖 fill_pos 那一行/列；
 * - 圆角 radius = min(thickness/2, obj->radius)，obj->radius 经 sgl_obj_set_radius 按短边收敛；
 * - 滑块是 sgl_draw_fill_circle(cx, cy, knob_r)，直径 2*knob_r，
 *   像素范围 [cx-knob_r+1, cx+knob_r]（圆心落在 cx+0.5）。
 *
 * 返回相对控件左上角的像素几何，供画布预览与 C 导出共用同一套数值。
 */
export function sliderGeometry(widget) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const value = Math.min(100, Math.max(0, Math.round(Number(widget?.value) || 0)))
  const thickness = clampSliderThickness(widget?.thickness ?? 6)
  const vertical = widget?.direct === 'vertical'
  const border = Math.min(2, Math.trunc(w / 2), Math.trunc(h / 2))

  let objRadius = Math.min(255, Math.max(0, Math.round(Number(widget?.radius) || 0)))
  if (objRadius > 0) {
    const dMin = Math.min(w, h)
    const half = Math.trunc(dMin / 2)
    if (objRadius >= half) objRadius = (dMin & 1) ? half : Math.trunc((dMin - 1) / 2)
    objRadius = objRadius & 0xFFF
  }
  const barRadius = Math.min(Math.trunc(thickness / 2), objRadius)
  const knobR = Math.trunc((vertical ? w : h) / 2) - 2
  const knobSize = Math.max(0, 2 * knobR)

  let bar, fillLength, knob, fillPos
  if (!vertical) {
    const barLeft = knobR + 1
    const barRight = w - knobR - 2
    const barTop = Math.trunc((h - thickness) / 2)
    const fillRaw = Math.trunc(w * value / 100) - border
    // sgl_clamp(val, lo, hi) = max(lo, min(val, hi))，lo > hi 时结果是 lo
    fillPos = Math.max(barLeft, Math.min(fillRaw, barRight))
    bar = {
      left: barLeft,
      top: barTop,
      width: Math.max(0, barRight - barLeft + 1),
      height: thickness,
      radius: barRadius,
    }
    fillLength = Math.max(0, fillPos - barLeft)
    const cy = barTop + Math.trunc((thickness - 1) / 2)
    knob = { left: fillPos - knobR + 1, top: cy - knobR + 1, size: knobSize }
  } else {
    const barTop = knobR + 1
    const barBottom = h - knobR - 2
    const barLeft = Math.trunc((w - thickness) / 2)
    const fillRaw = (h - 1) - Math.trunc(h * value / 100) + border
    fillPos = Math.max(barTop, Math.min(fillRaw, barBottom))
    bar = {
      left: barLeft,
      top: barTop,
      width: thickness,
      height: Math.max(0, barBottom - barTop + 1),
      radius: barRadius,
    }
    fillLength = Math.max(0, barBottom - fillPos)
    const cx = barLeft + Math.trunc((thickness - 1) / 2)
    knob = { left: cx - knobR + 1, top: fillPos - knobR + 1, size: knobSize }
  }

  return {
    direct: vertical ? 'vertical' : 'horizontal',
    thickness,
    value,
    border,
    knobR,
    barRadius,
    bar,
    fillPos,
    fillLength,
    knob,
    fillColor: widget?.fillColor || '#5a86ff',
    trackColor: widget?.trackColor || '#3a3f4a',
    knobColor: widget?.knobColor || '#ffffff',
  }
}

/* ---------------- 进度条（Progress）几何 ---------------- */

/**
 * 逐行复刻 sgl_src/widgets/progress/sgl_progress.c 的 sgl_progress_construct_cb。
 *
 * 库默认 knob_width=4、interval=4、knob_radius=0，且设计器 C 导出无条件下发这三个值，
 * 所以填充不是整块色带，而是宽 5px（闭区间 x1..x2）、间隔 3px、周期 8px 的竖条。
 * - knob.x1 = radius/2 + border；knob.x2 = x1 - radius/2 - 2 + (w-1)*value/100 - (border-1)；
 * - 填充上下边各让出 border+1 / border-1；
 * - 首条 rect.x1 = x1 - interval*2 + border + 1，用 knob.x1 裁掉左侧越界部分；
 * - while (rect.x2 <= knob.x2) 决定最后一条，超出 knob.x2 的部分由 sgl_draw_fill_rect 裁剪。
 *
 * 返回相对控件左上角的闭区间像素几何，供画布预览与 C 导出共用同一套数值。
 */
export function progressGeometry(widget) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const value = Math.min(100, Math.max(0, Math.round(Number(widget?.value) || 0)))
  const borderWidth = clampInt(widget?.borderWidth ?? 0, 0, 255, 0)

  let objRadius = clampInt(widget?.radius ?? 0, 0, 255, 0)
  if (objRadius > 0) {
    const dMin = Math.min(w, h)
    const half = Math.trunc(dMin / 2)
    if (objRadius >= half) objRadius = (dMin & 1) ? half : Math.trunc((dMin - 1) / 2)
    objRadius &= 0x0fff
  }

  // sgl_obj_set_border_width 还会按控件短边收敛
  const border = Math.min(borderWidth, Math.trunc(w / 2), Math.trunc(h / 2))
  const knobWidth = 4
  const interval = 4
  const knobRadius = 0
  const fillRadius = Math.min(objRadius, knobRadius, Math.trunc(knobWidth / 2))

  const halfR = Math.trunc(objRadius / 2)
  const rawLeft = halfR + border
  const rawRight = -halfR - 2 + Math.trunc((w - 1) * value / 100) - (border - 1)
  const rawTop = border + 1
  const rawBottom = h - border - 1

  const left = Math.max(0, Math.min(rawLeft, w - 1))
  const knobRight = Math.min(w - 1, rawRight)
  const top = Math.max(0, Math.min(rawTop, h - 1))
  const bottom = Math.min(h - 1, rawBottom)

  // 复刻 while (rect.x2 <= knob.x2)：rect.x2 初值为 0，最后一次可能画到 knob.x2 之后，
  // 但 sgl_draw_fill_rect 会裁剪，所以有效右边界取两者的较小值。
  const stripeStart = -interval * 2 + border + 1
  let rectX1 = stripeStart
  let rectX2 = 0
  let lastStripeEnd = -1
  let guard = 0
  while (rectX2 <= knobRight && guard++ < 10000) {
    rectX2 = rectX1 + knobWidth
    lastStripeEnd = rectX2
    rectX1 = rectX2 + interval
  }
  const right = Math.min(knobRight, lastStripeEnd)

  return {
    borderWidth,
    border,
    objRadius,
    fillRadius,
    knobWidth,
    interval,
    left,
    right,
    width: Math.max(0, right - left + 1),
    top,
    bottom,
    height: Math.max(0, bottom - top + 1),
    stripeStart,
    stripeWidth: knobWidth + 1,
    stripePeriod: knobWidth + interval,
    stripeOffset: stripeStart - left,
    fillColor: widget?.fillColor || '#5a86ff',
    trackColor: widget?.trackColor || '#2f3542',
    borderColor: widget?.borderColor || '#3a404d',
  }
}

/* ---------------- 条形进度（Bar）几何 ---------------- */

/**
 * 逐行复刻 sgl_src/widgets/bar/sgl_bar.c 的 sgl_bar_construct_cb。
 *
 * 库默认 border=2（受短边收敛）、border_color=black，且设计器 C 导出显式下发这两个值。
 * SGL 先用 fill_color 画整条圆角矩形、再把右侧/上侧 desc_area 换成 track_color 重画，
 * 两次共用同一个圆角矩形，所以填充只有外侧两角是圆的，分割边始终是直边。
 */
export function barGeometry(widget) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const value = Math.min(100, Math.max(0, Math.round(Number(widget?.value) || 0)))
  const vertical = widget?.direct === 'vertical'

  let objRadius = clampInt(widget?.radius ?? 0, 0, 255, 0)
  if (objRadius > 0) {
    const dMin = Math.min(w, h)
    const half = Math.trunc(dMin / 2)
    if (objRadius >= half) objRadius = (dMin & 1) ? half : Math.trunc((dMin - 1) / 2)
    objRadius &= 0x0fff
  }

  // SGL_BAR_BORDER_WIDTH=2，sgl_obj_set_border_width 再按短边收敛
  const borderWidth = 2
  const border = Math.min(borderWidth, Math.trunc(w / 2), Math.trunc(h / 2))
  const innerRadius = Math.max(0, objRadius - border)

  let knobPos, fillStart, fillEnd, fillLength
  // sgl_bar_construct_cb 先画 fill 再画 track，track 会覆盖 knob_pos 那一行/列，
  // 所以 fill 的可视终点是 knob_pos 的前一个像素。
  if (vertical) {
    knobPos = (h - 1) - Math.trunc(h * value / 100) + border
    fillStart = Math.max(0, Math.min(knobPos + 1, h - 1))
    fillEnd = h - 1 - border // 绝对定位以 padding box 为边界，不能再盖到下边框上
    fillLength = Math.max(0, fillEnd - Math.max(fillStart, border) + 1)
  } else {
    knobPos = Math.trunc(w * value / 100) - border
    fillStart = 0
    fillEnd = Math.min(w - border, knobPos) // 右端是开区间，track 从 knob_pos 开始覆盖
    fillLength = Math.max(0, fillEnd - border)
  }

  return {
    vertical,
    value,
    objRadius,
    borderWidth,
    border,
    innerRadius,
    knobPos,
    fillStart,
    fillEnd,
    fillLength,
    fillColor: widget?.fillColor || '#5a86ff',
    trackColor: widget?.trackColor || '#2f3542',
  }
}

/**
 * 收集图标组件，按字号合并，供后端调用 sgl_font_conv 生成字体文件。
 * resolvePath 用于把组件里的字体文件名解析成当前释放出的绝对路径。
 */
export function collectIconGroups(project, resolvePath) {
  const groups = new Map()
  project.widgets
    .filter((widget) => isIconWidget(widget) && !widget.hidden)
    .forEach((widget) => {
      const path = resolvePath ? resolvePath(widget) : (widget.iconFontPath || widget.fontPath)
      let code = Number(widget.type === 'icon' ? widget.code : widget.iconCode)
      if (!Number.isFinite(code)) {
        const char = iconWidgetChar(widget)
        if (char) code = String(char).codePointAt(0)
      }
      if (!path || !Number.isFinite(code)) return
      const size = iconFontSize(widget)
      if (!groups.has(size)) groups.set(size, { size, bpp: 4, sources: new Map() })
      const group = groups.get(size)
      if (!group.sources.has(path)) group.sources.set(path, new Set())
      group.sources.get(path).add(code)
    })

  return [...groups.values()]
    .map((group) => ({
      size: group.size,
      bpp: group.bpp,
      sources: [...group.sources.entries()].map(([path, codes]) => ({
        path,
        codes: [...codes].sort((a, b) => a - b),
      })),
    }))
    .filter((group) => group.sources.length > 0)
}

const TEXT_WIDGET_TYPES = new Set(['label', 'button', 'checkbox', 'textbox', 'roller'])

/**
 * 收集界面中实际使用的本地系统字体及其字符。
 * 仅供后端按字符子集转换，不会转换所有字体或全部字形。
 */
export function collectUiFontGroups(project) {
  const fonts = Array.isArray(project.fonts) ? project.fonts : []
  if (!fonts.length) return []
  const bySymbol = new Map()
  project.widgets
    .filter((widget) => !widget.hidden && TEXT_WIDGET_TYPES.has(widget.type) && !isIconWidget(widget))
    .forEach((widget) => {
      const font = fonts.find((item) => item.symbol === widget.font)
      if (!font || !font.path) return
      if (!bySymbol.has(font.symbol)) {
        bySymbol.set(font.symbol, {
          symbol: font.symbol,
          path: font.path,
          size: Math.max(8, Math.min(128, Number(font.size) || 24)),
          chars: new Set([0x20]),
        })
      }
      const group = bySymbol.get(font.symbol)
      // 滚轮显示的是逐行选项，不是 text 字段
      const text = widget.type === 'roller' ? String(widget.options || '') : String(widget.text || '')
      for (const char of Array.from(text)) {
        const code = char.codePointAt(0)
        if (Number.isFinite(code) && code >= 0x20) group.chars.add(code)
      }
    })
  return [...bySymbol.values()].map((group) => ({
    ...group,
    chars: [...group.chars].sort((a, b) => a - b),
  }))
}
