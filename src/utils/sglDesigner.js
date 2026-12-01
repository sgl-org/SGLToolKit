/**
 * SGL UI 设计器 —— 组件定义、默认值与 C 代码生成
 */
import { BG_PIXMAP_SYMBOL } from './backgroundImage.js'
import { formatHexLines } from './iconPixmap.js'

export const FONT_OPTIONS = [
  { value: 'consolas14', label: 'Consolas 14' },
  { value: 'consolas23', label: 'Consolas 23' },
  { value: 'consolas24', label: 'Consolas 24' },
  { value: 'consolas32', label: 'Consolas 32' },
  { value: 'song23', label: 'Song 23' },
]

/** 设计器里可选的内置点阵字体（自定义系统字体不在其中）。 */
export const BUILTIN_FONT_KEYS = FONT_OPTIONS.map((option) => option.value)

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

/* 波形图预览用的整数波形：id 必须与 generateC 里 designer_scope_wave() 的 switch 一致。
 * 画布与仿真使用同一套整数公式，避免浮点差异导致首帧画面不一致。 */
export const SCOPE_MAX_CHANNELS = 4
export const SCOPE_WAVE_SHAPES = [
  { value: 'mixed', label: '混合（正弦/方波/三角/锯齿）', id: -1 },
  { value: 'sine', label: '正弦波', id: 0 },
  { value: 'square', label: '方波', id: 1 },
  { value: 'triangle', label: '三角波', id: 2 },
  { value: 'sawtooth', label: '锯齿波', id: 3 },
  { value: 'none', label: '不显示波形', id: -2 },
]
export const SCOPE_CHANNEL_COLORS = ['#00e676', '#ffd54f', '#40c4ff', '#ff5252']

/* 菜单：与 sgl_menu.h 的 SGL_MENU_STACK_MAX 一致，根页面也算一层 */
export const MENU_MAX_PAGES = 8
/* 内置点阵字的固定步进（px），从各字体表的 adv_w 推导，供右对齐文本定位 */
export const MENU_FONT_ADVANCE = {
  consolas14: 7,
  consolas23: 12,
  consolas24: 12,
  consolas32: 17,
  song23: 12,
}

/* 日历：星期名与 sgl_calendar.c 的 sgl_cal_week_names[] 一致（首列固定周一，
 * 由编译期宏 SGL_CALENDAR_WEEK_START 决定，设计器按默认值 1 渲染）。 */
export const CALENDAR_WEEK_NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

/* 下拉框：与 sgl_dropdown.c 的 SGL_DROPDOWN_OPTION_PAD / SPACE 一致。
 * 选项是 '\n' 分隔字符串，直接交给 sgl_dropdown_set_option_static()；
 * 画布按 construct_cb 的静态首帧逐像素复刻（收起态或展开态）。 */
export const DROPDOWN_OPTION_PAD = 3
export const DROPDOWN_OPTION_SPACE = 3
export const DROPDOWN_TEXT_BUF_BYTES = 127
export const DEFAULT_DROPDOWN_OPTIONS =
  'Option 1\nOption 2\nOption 3\nOption 4\nOption 5\nOption 6\nOption 7'

/* 标签页：与 sgl_tabview.h 的 SGL_TABVIEW_TAB_MAX 一致；bar_height=0 时
 * 底层按 sgl_font_get_height(font) + 12 自动推导，且字段是 uint8_t。 */
export const TABVIEW_TAB_MAX = 8
export const TABVIEW_BAR_AUTO_PAD = 12
export const DEFAULT_TABVIEW_TABS = 'Tab 1\nTab 2\nTab 3'

/* 条形码：与 sgl_barcode.h 的宏、枚举一一对应。载荷按 UTF-8 字节截断到 48 字节，
 * 与 sgl_barcode_set_text() 的 strlen + memcpy 行为保持一致。 */
export const BARCODE_TEXT_MAX_LEN = 48
export const BARCODE_TYPE_OPTIONS = [
  { value: 'auto', label: '自动（偶数位数字优先 C）', macro: 'SGL_BARCODE_CODE128_AUTO' },
  { value: 'b', label: 'Code 128 B', macro: 'SGL_BARCODE_CODE128_B' },
  { value: 'c', label: 'Code 128 C（偶数位数字）', macro: 'SGL_BARCODE_CODE128_C' },
]
export const BARCODE_ALIGN_OPTIONS = [
  { value: 'center', label: '居中', macro: 'SGL_BARCODE_ALIGN_CENTER' },
  { value: 'left', label: '左对齐', macro: 'SGL_BARCODE_ALIGN_LEFT' },
  { value: 'right', label: '右对齐', macro: 'SGL_BARCODE_ALIGN_RIGHT' },
]

/* 表格：与 sgl_table.h 的 SGL_TABLE_COL_MAX / SGL_TABLE_CELL_PAD / SGL_TABLE_ROW_PAD 对齐 */
export const TABLE_COL_MAX = 8
export const TABLE_CELL_PAD = 4
export const TABLE_ROW_PAD = 3
export const TABLE_ZEBRA_MIX = 28
export const TABLE_ALIGN_OPTIONS = [
  { value: 'left', label: '左对齐', macro: 'SGL_TABLE_ALIGN_LEFT' },
  { value: 'center', label: '居中', macro: 'SGL_TABLE_ALIGN_CENTER' },
  { value: 'right', label: '右对齐', macro: 'SGL_TABLE_ALIGN_RIGHT' },
]

/** 默认表格数据：表头 + 5 行 ASCII 文本，内置点阵字即可显示。 */
export function createTableCells() {
  return [
    ['Item', 'Value', 'State'],
    ['CPU', '72%', 'OK'],
    ['MEM', '1.2G', 'OK'],
    ['NET', '12M/s', 'Up'],
    ['DISK', '64G', 'Idle'],
    ['TEMP', '46C', 'Warn'],
  ]
}

/* Code 128 码表：索引 = 码值，每 6 位为 bar/space/bar/space/bar/space 的窄模块宽。
 * 必须与 sgl_barcode.c 的 code128_tab[] 字节级一致，否则画布与仿真会出现不同的条带。 */
const CODE128_PATTERNS =
  '212222' + '222122' + '222221' + '121223' + '121322' + '131222' + '122213' + '122312' +
  '132212' + '221213' + '221312' + '231212' + '112232' + '122132' + '122231' + '113222' +
  '123122' + '123221' + '223211' + '221132' + '221231' + '213212' + '223112' + '312131' +
  '311222' + '321122' + '321221' + '312212' + '322112' + '322211' + '212123' + '212321' +
  '232121' + '111323' + '131123' + '131321' + '112313' + '132113' + '132311' + '211313' +
  '231113' + '231311' + '112133' + '112331' + '132131' + '113123' + '113321' + '133121' +
  '313121' + '211331' + '231131' + '213113' + '213311' + '213131' + '311123' + '311321' +
  '331121' + '312113' + '312311' + '332111' + '314111' + '221411' + '431111' + '111224' +
  '111422' + '121124' + '121421' + '141122' + '141221' + '112214' + '112412' + '122114' +
  '122411' + '142112' + '142211' + '241211' + '221114' + '413111' + '241112' + '134111' +
  '111242' + '121142' + '121241' + '114212' + '124112' + '124211' + '411212' + '421112' +
  '421211' + '212141' + '214121' + '412121' + '111143' + '111341' + '131141' + '114113' +
  '114311' + '411113' + '411311' + '113141' + '114131' + '311141' + '411131' + '211412' +
  '211214' + '211232'
const CODE128_STOP_PATTERN = '2331112'

let menuPageSeed = 1

/** 菜单默认页面树：根页面 + 一个子页面，演示 SGL_MENU_TYPE_SUBMENU。 */
export function createMenuPages() {
  const childId = `page${menuPageSeed++}`
  const rootId = `page${menuPageSeed++}`
  return [
    {
      id: rootId,
      title: 'Main Menu',
      items: [
        { text: 'Play', type: 'action' },
        { text: 'Settings', type: 'submenu', target: childId },
        { text: 'About', type: 'action' },
      ],
    },
    {
      id: childId,
      title: 'Settings',
      items: [
        { text: 'Sound', type: 'action' },
        { text: 'Display', type: 'action' },
      ],
    },
  ]
}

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
  scope: {
    name: '波形图',
    hint: '示波器',
    defaultSize: { w: 200, h: 120 },
    defaults: {
      channelCount: '2',
      previewWave: 'mixed',
      cycles: 2,
      amplitude: 80,
      vMin: -32768,
      vMax: 32767,
      bgColor: '#000000',
      gridColor: '#808080',
      gridDashed: false,
      borderColor: '#000000',
      borderWidth: 1,
      radius: 0,
      alpha: 255,
      ch1Color: SCOPE_CHANNEL_COLORS[0],
      ch1Width: 1,
      ch2Color: SCOPE_CHANNEL_COLORS[1],
      ch2Width: 1,
      ch3Color: SCOPE_CHANNEL_COLORS[2],
      ch3Width: 1,
      ch4Color: SCOPE_CHANNEL_COLORS[3],
      ch4Width: 1,
    },
    fields: [
      selectField('channelCount', '通道数', [
        { value: '1', label: '1 通道' },
        { value: '2', label: '2 通道' },
        { value: '3', label: '3 通道' },
        { value: '4', label: '4 通道' },
      ]),
      selectField('previewWave', '预览波形', SCOPE_WAVE_SHAPES.map((s) => ({ value: s.value, label: s.label }))),
      numberField('cycles', '周期数', 1, 16),
      numberField('amplitude', '幅值（%）', 0, 100),
      numberField('vMin', '值域下限', -32768, 32767),
      numberField('vMax', '值域上限', -32768, 32767),
      colorField('bgColor', '背景颜色'),
      colorField('gridColor', '网格颜色'),
      boolField('gridDashed', '虚线网格'),
      colorField('borderColor', '边框颜色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      numberField('radius', '圆角', 0, 64),
      numberField('alpha', '波形透明度', 0, 255),
      colorField('ch1Color', '通道 1 颜色'),
      numberField('ch1Width', '通道 1 线宽', 1, 16),
      colorField('ch2Color', '通道 2 颜色'),
      numberField('ch2Width', '通道 2 线宽', 1, 16),
      colorField('ch3Color', '通道 3 颜色'),
      numberField('ch3Width', '通道 3 线宽', 1, 16),
      colorField('ch4Color', '通道 4 颜色'),
      numberField('ch4Width', '通道 4 线宽', 1, 16),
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
  barcode: {
    name: '条形码',
    hint: 'Code 128',
    defaultSize: { w: 240, h: 80 },
    defaults: {
      text: 'SGL-BARCODE-DEMO',
      codeSet: 'auto',
      font: 'consolas14',
      showText: true,
      align: 'center',
      moduleWidth: 0,
      moduleMax: 3,
      quietZone: 10,
      barHeight: 0,
      bgColor: '#ffffff',
      barColor: '#000000',
      alpha: 255,
      radius: 0,
    },
    fields: [
      textField('text', '编码内容'),
      selectField('codeSet', '码制', BARCODE_TYPE_OPTIONS.map((item) => ({ value: item.value, label: item.label }))),
      selectField('font', '可读文字字体', FONT_OPTIONS),
      boolField('showText', '显示可读文字'),
      selectField('align', '水平对齐', BARCODE_ALIGN_OPTIONS.map((item) => ({ value: item.value, label: item.label }))),
      numberField('moduleWidth', '模块宽度（0=自动）', 0, 16),
      numberField('moduleMax', '自动模块上限', 1, 16),
      numberField('quietZone', '静区（模块）', 0, 32),
      numberField('barHeight', '条纹高度（0=填充）', 0, 4095),
      colorField('bgColor', '背景颜色'),
      colorField('barColor', '条纹 / 文字颜色'),
      numberField('alpha', '透明度', 0, 255),
      numberField('radius', '背景圆角', 0, 64),
    ],
  },
  table: {
    name: '表格',
    hint: '网格',
    defaultSize: { w: 320, h: 160 },
    defaults: {
      cells: createTableCells(),
      cols: 3,
      colWidths: [0, 0, 0],
      colAligns: ['left', 'left', 'left'],
      header: true,
      zebra: true,
      selRow: -1,
      font: 'consolas14',
      rowHeight: 0,
      pad: TABLE_CELL_PAD,
      lineWidth: 1,
      borderWidth: 1,
      bgColor: '#ffffff',
      headerColor: '#c8ccc8',
      lineColor: '#787c78',
      borderColor: '#000000',
      textColor: '#000000',
      selColor: '#787c78',
      selTextColor: '#ffffff',
      alpha: 255,
      radius: 0,
    },
    fields: [
      { key: 'cells', label: '表格数据', type: 'tableCells' },
      boolField('header', '首行为表头'),
      boolField('zebra', '奇数行浅色条纹'),
      numberField('selRow', '选中行（-1=无）', -1, 4095),
      selectField('font', '字体', FONT_OPTIONS),
      numberField('rowHeight', '行高（0=按字体）', 0, 4095),
      numberField('pad', '单元格左右内边距', 0, 255),
      numberField('lineWidth', '网格线宽（0=无）', 0, 16),
      colorField('bgColor', '表格背景色'),
      colorField('headerColor', '表头背景色'),
      colorField('lineColor', '网格线颜色'),
      colorField('borderColor', '外边框颜色'),
      colorField('textColor', '单元格文字色'),
      colorField('selColor', '选中行背景色'),
      colorField('selTextColor', '选中行文字色'),
      numberField('borderWidth', '外边框宽度', 0, 16),
      numberField('alpha', '透明度', 0, 255),
      numberField('radius', '外圆角', 0, 64),
    ],
  },
  stepper: {
    name: '步进器',
    hint: '数值加减',
    defaultSize: { w: 130, h: 40 },
    defaults: {
      value: 50,
      minValue: 0,
      maxValue: 100,
      step: 1,
      decimals: 0,
      wrap: false,
      font: 'consolas14',
      bgColor: '#2e3440',
      btnColor: '#3a4252',
      btnPressColor: '#4098e7',
      textColor: '#e5e9f0',
      signColor: '#d2dae8',
      signPressColor: '#ffffff',
      signDisColor: '#5a6272',
      borderColor: '#000000',
      borderWidth: 1,
      radius: 6,
    },
    fields: [
      numberField('value', '当前值（定点）', -2147483648, 2147483647),
      numberField('minValue', '最小值（定点）', -2147483648, 2147483647),
      numberField('maxValue', '最大值（定点）', -2147483648, 2147483647),
      numberField('step', '步长（定点，>0）', 1, 2147483647),
      numberField('decimals', '小数位（0-4）', 0, 4),
      boolField('wrap', '到达边界后循环'),
      selectField('font', '数值字体', FONT_OPTIONS),
      colorField('bgColor', '中间背景色'),
      colorField('btnColor', '按钮背景色'),
      colorField('btnPressColor', '按钮按下色（运行时）'),
      colorField('textColor', '数值文字色'),
      colorField('signColor', '加减号颜色'),
      colorField('signPressColor', '加减号按下色（运行时）'),
      colorField('signDisColor', '加减号禁用色'),
      colorField('borderColor', '边框颜色'),
      numberField('borderWidth', '边框宽度', 0, 255),
      numberField('radius', '外圆角', 0, 255),
    ],
  },
  dropdown: {
    name: '下拉框',
    hint: '选项列表',
    defaultSize: { w: 180, h: 26 },
    defaults: {
      options: DEFAULT_DROPDOWN_OPTIONS,
      selected: 0,
      visibleRows: 4,
      // 与 sgl_dropdown_create() 的 is_open=false 初始态一致：拖进画布默认收起
      isOpen: false,
      font: 'consolas14',
      bgColor: '#ffffff',
      textColor: '#000000',
      borderColor: '#000000',
      selColor: sglColorMixer565('#ffffff', '#000000', 128),
      borderWidth: 1,
      radius: 4,
      alpha: 255,
    },
    fields: [
      textareaField('options', '选项列表'),
      numberField('selected', '选中项（0 起）', 0, 255),
      numberField('visibleRows', '最大可见行数', 1, 32),
      boolField('isOpen', '首帧展开列表'),
      selectField('font', '字体', FONT_OPTIONS),
      colorField('bgColor', '背景颜色'),
      colorField('textColor', '文字颜色'),
      colorField('borderColor', '边框颜色'),
      colorField('selColor', '选中项背景色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      numberField('radius', '外圆角', 0, 64),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  tabview: {
    name: '标签页',
    hint: '多页容器',
    defaultSize: { w: 240, h: 160 },
    defaults: {
      // sgl_tabview_create() 本身不带任何页签，设计器给 3 个 ASCII 演示标题
      tabs: DEFAULT_TABVIEW_TABS,
      active: 0,
      font: 'consolas14',
      barHeight: 0,
      // 以下默认值与 sgl_tabview_create() 的宏初值一一对应
      bgColor: '#ffffff',
      borderColor: '#000000',
      textColor: '#000000',
      textActiveColor: '#000000',
      borderWidth: 2,
      radius: 0,
      alpha: 255,
    },
    fields: [
      textareaField('tabs', '标签页'),
      numberField('active', '当前页', 0, TABVIEW_TAB_MAX - 1),
      selectField('font', '标签字体', FONT_OPTIONS),
      numberField('barHeight', '栏高', 0, 255),
      colorField('bgColor', '背景色'),
      colorField('borderColor', '边框色'),
      colorField('textColor', '文字色'),
      colorField('textActiveColor', '选中文字色'),
      numberField('borderWidth', '边框宽度', 0, 16),
      numberField('radius', '外圆角', 0, 64),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  calendar: {
    name: '日历',
    hint: '月历',
    defaultSize: { w: 280, h: 260 },
    defaults: {
      font: 'consolas14',
      year: 2026,
      month: 11,
      day: 30,
      todayEnabled: true,
      todayYear: 2026,
      todayMonth: 11,
      todayDay: 30,
      bgColor: '#ffffff',
      textColor: '#000000',
      weekdayColor: '#000000',
      otherMonthColor: '#aaaaaa',
      highlightColor: '#0078d7',
      selTextColor: '#ffffff',
      alpha: 255,
    },
    fields: [
      selectField('font', '字体', FONT_OPTIONS),
      numberField('year', '显示年份', 1970, 9999),
      numberField('month', '显示月份', 1, 12),
      numberField('day', '选中日期', 1, 31),
      boolField('todayEnabled', '标记今天（圆环）'),
      numberField('todayYear', '今天·年', 1970, 9999),
      numberField('todayMonth', '今天·月', 1, 12),
      numberField('todayDay', '今天·日', 1, 31),
      colorField('bgColor', '面板背景色'),
      colorField('textColor', '当月日期色'),
      colorField('weekdayColor', '星期文字色'),
      colorField('otherMonthColor', '邻月日期色'),
      colorField('highlightColor', '高亮色（选中/今天/箭头）'),
      colorField('selTextColor', '选中日期文字色'),
      numberField('alpha', '透明度', 0, 255),
    ],
  },
  menu: {
    name: '菜单',
    hint: '列表',
    defaultSize: { w: 260, h: 240 },
    defaults: {
      pages: createMenuPages(),
      font: 'consolas23',
      bgColor: '#ffffff',
      textColor: '#000000',
      titleBgColor: '#155ea0',
      titleTextColor: '#ffffff',
      selColor: '#2777c4',
      selTextColor: '#ffffff',
      cardColor: '',
      cardBorderColor: '',
      selBorderColor: '#2777c4',
      cardRadius: 4,
      cardBorderWidth: 2,
      radius: 0,
      alpha: 255,
    },
    fields: [
      { key: 'pages', label: '菜单页面', type: 'menuPages' },
      selectField('font', '字体', FONT_OPTIONS),
      colorField('titleBgColor', '标题 / 底栏背景'),
      colorField('titleTextColor', '标题 / 底栏文字'),
      colorField('bgColor', '列表背景色'),
      colorField('textColor', '菜单项文字色'),
      colorField('cardColor', '卡片背景（留空自动）', true),
      colorField('cardBorderColor', '卡片边框（留空自动）', true),
      numberField('cardRadius', '卡片圆角', 0, 64),
      colorField('selColor', '选中项背景色'),
      colorField('selBorderColor', '选中项边框色'),
      colorField('selTextColor', '选中项文字色'),
      numberField('cardBorderWidth', '选中边框宽度', 0, 16),
      numberField('radius', '控件外圆角', 0, 64),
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
  'scope',
  'barcode',
  'menu',
  'calendar',
  'table',
  'stepper',
  'dropdown',
  'tabview',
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
    // 父控件 id：放在标签页上方时自动指向该标签页，导出时作为 create() 的 parent
    parentId: '',
    // 手动选择父控件后保持该选择，不再按几何自动吸附标签页
    parentManual: false,
    // 挂在标签页时所属的页序号（0 起），不同页显示不同内容
    parentPage: 0,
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
    // 菜单项图标资源：ARGB8565 位图（3 字节/像素），像素以 base64 随设计稿保存
    menuIcons: [],
  }
}

/* ---------------- 父子控件关系（标签页作为容器） ---------------- */

/** 可以作为子控件父级的容器控件类型。 */
export const CONTAINER_WIDGET_TYPES = ['tabview']

export function isContainerWidget(widget) {
  return !!widget && CONTAINER_WIDGET_TYPES.includes(widget.type)
}

/** 控件中心点（画布绝对坐标）。 */
function widgetCenter(widget) {
  return {
    x: widget.x + Math.max(1, widget.w) / 2,
    y: widget.y + Math.max(1, widget.h) / 2,
  }
}

/** 标签页的页数（与 sgl_tabview_add_tab 的上限一致）。 */
export function tabviewPageCount(tabview) {
  return tabviewTabs(tabview?.tabs).length
}

/** 标签页当前显示页，越界时与 sgl_tabview_set_active 一样停留在第 0 页。 */
export function tabviewActivePage(tabview) {
  const count = tabviewPageCount(tabview)
  return count > 0 ? clampInt(tabview?.active, 0, count - 1, 0) : 0
}

/**
 * 计算控件应挂在哪个父控件下：控件中心点落在更底层（z 序在前）的标签页范围内，
 * 就把该标签页作为父控件。没有命中时返回 ''。
 */
export function resolveWidgetParentId(widgets, widget) {
  const index = widgets.indexOf(widget)
  if (index <= 0) return ''
  const center = widgetCenter(widget)
  for (let i = index - 1; i >= 0; i--) {
    const parent = widgets[i]
    if (!parent || parent.hidden || !isContainerWidget(parent)) continue
    // 没有任何页签时 add_tab 不会生成页面对象，不能作为父控件
    if (tabviewPageCount(parent) <= 0) continue
    const right = parent.x + Math.max(1, parent.w)
    const bottom = parent.y + Math.max(1, parent.h)
    if (center.x >= parent.x && center.x <= right && center.y >= parent.y && center.y <= bottom) {
      return parent.id
    }
  }
  return ''
}

/** candidate 是否挂在 ancestor 下面（沿 parentId 向上查找），用于阻止父子成环。 */
export function isWidgetDescendant(widgets, candidate, ancestor) {
  if (!candidate || !ancestor) return false
  const byId = new Map(widgets.map((item) => [item.id, item]))
  let current = byId.get(candidate.parentId)
  let guard = 0
  while (current && guard++ <= widgets.length) {
    if (current.id === ancestor.id) return true
    current = byId.get(current.parentId)
  }
  return false
}

/** 刷新单个控件的父控件与所在页，返回是否发生变化。 */
export function syncWidgetParent(widgets, widget) {
  if (!widget) return false
  const byId = new Map(widgets.map((item) => [item.id, item]))
  const previousId = widget.parentId || ''
  let manual = !!widget.parentManual
  if (manual && previousId) {
    const parent = byId.get(previousId)
    // 父控件被删除 / 隐藏 / 会形成环时，退回自动规则；手动选「屏幕（无）」时保持无父控件
    if (!parent || parent === widget || parent.hidden || isWidgetDescendant(widgets, parent, widget)) {
      manual = false
    }
  }
  const nextId = manual ? previousId : resolveWidgetParentId(widgets, widget)
  const parent = nextId ? byId.get(nextId) || null : null
  const count = parent && parent.type === 'tabview' ? tabviewPageCount(parent) : 0
  const sameParent = nextId === previousId
  const existing = Number(widget.parentPage)
  const page = parent && parent.type === 'tabview' && count > 0
    // 首次挂到标签页时落在画布当前显示的页；之后保持用户选定的页
    ? (sameParent && Number.isFinite(existing)
      ? Math.min(Math.max(Math.trunc(existing), 0), count - 1)
      : tabviewActivePage(parent))
    : 0
  let changed = false
  if (widget.parentId !== nextId) {
    widget.parentId = nextId
    changed = true
  }
  if (!!widget.parentManual !== manual) {
    widget.parentManual = manual
    changed = true
  }
  if ((Number(widget.parentPage) || 0) !== page) {
    widget.parentPage = page
    changed = true
  }
  return changed
}

/** 按当前几何与层级重算所有控件的父控件（新增 / 拖动 / 导入 / 图层变化后调用）。 */
export function syncAllWidgetParents(widgets) {
  let changed = false
  for (const widget of widgets) {
    if (syncWidgetParent(widgets, widget)) changed = true
  }
  return changed
}

/** 控件自身 border 在 SGL 中的有效值（sgl_obj_set_border_width 会按短边收敛）。 */
function objectBorderInset(widget, fonts = []) {
  let border = 0
  switch (widget.type) {
    case 'slider':
    case 'bar':
      border = 2
      break
    case 'roller':
      border = rollerGeometry(widget, fonts).border
      break
    case 'dropdown':
      border = dropdownGeometry(widget, fonts).border
      break
    case 'scope':
      border = scopeGeometry(widget).borderWidth
      break
    case 'table':
      border = clampInt(widget.borderWidth, 0, 16, 1)
      break
    default:
      border = clampInt(widget.borderWidth, 0, 255, 0)
  }
  return Math.min(border, Math.floor(Math.max(1, widget.w) / 2), Math.floor(Math.max(1, widget.h) / 2))
}

/**
 * 画布裁剪区域：SGL 绘制子控件时用父控件的 fill 区域裁剪
 * （coords 内缩 border），并逐级与上层 fill 求交；标签页的子控件挂在页面对象上，
 * 裁剪到页面内容区（内缩 border 再让出标签栏）。返回相对控件自身左上角的 inset。
 */
export function widgetClipInsets(widget, widgets, fonts = []) {
  if (!widget || !widget.parentId) return null
  const byId = new Map(widgets.map((item) => [item.id, item]))
  const width = Math.max(1, widget.w)
  const height = Math.max(1, widget.h)
  let left = widget.x
  let top = widget.y
  let right = widget.x + width
  let bottom = widget.y + height
  let current = byId.get(widget.parentId)
  let guard = 0
  while (current && guard++ <= widgets.length) {
    if (current.hidden) break
    let fill
    if (current.type === 'tabview') {
      // 没有页签时导出会退回 root，不参与裁剪
      if (tabviewPageCount(current) <= 0) break
      const geo = tabviewGeometry(current, fonts)
      fill = {
        x: current.x + geo.border,
        y: current.y + geo.border + geo.barH,
        w: Math.max(0, current.w - geo.border * 2),
        h: Math.max(0, current.h - geo.border * 2 - geo.barH),
      }
    } else {
      const border = objectBorderInset(current, fonts)
      fill = {
        x: current.x + border,
        y: current.y + border,
        w: Math.max(0, current.w - border * 2),
        h: Math.max(0, current.h - border * 2),
      }
    }
    left = Math.max(left, fill.x)
    top = Math.max(top, fill.y)
    right = Math.min(right, fill.x + fill.w)
    bottom = Math.min(bottom, fill.y + fill.h)
    current = current.parentId ? byId.get(current.parentId) : null
  }
  const insetLeft = Math.min(width, Math.max(0, left - widget.x))
  const insetTop = Math.min(height, Math.max(0, top - widget.y))
  const insetRight = Math.min(width - insetLeft, Math.max(0, widget.x + width - right))
  const insetBottom = Math.min(height - insetTop, Math.max(0, widget.y + height - bottom))
  if (insetLeft === 0 && insetTop === 0 && insetRight === 0 && insetBottom === 0) return null
  return { top: insetTop, right: insetRight, bottom: insetBottom, left: insetLeft }
}

/** 收集要跟随某个父控件一起移动的后代控件（不含选中集合本身）。 */
export function collectChildWidgets(widgets, parentIds) {
  const ids = new Set(parentIds)
  const result = []
  for (const widget of widgets) {
    if (ids.has(widget.id)) continue
    let parentId = widget.parentId
    let guard = 0
    while (parentId && guard++ <= widgets.length) {
      if (ids.has(parentId)) {
        result.push({ widget, anchorId: parentId })
        break
      }
      parentId = widgets.find((item) => item.id === parentId)?.parentId || ''
    }
  }
  return result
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

/** scope 采样缓冲区符号：与设计器 C 导出的可见控件序号一一对应（从 1 开始）。 */
export function scopeBufferSymbol(index) {
  return `designer_scope_buf_${index}`
}

/**
 * 生成波形整数发生器。画布的 scopeWaveValue() 与这里的 C 函数逐行对应：
 * 全部是 int32 整数运算，避免浏览器 Math.sin 与嵌入式 sinf 的舍入差。
 * 只在设计稿里存在需要预填充波形的 scope 时才插入，避免 TCC 的未使用告警。
 */
function emitScopeWaveHelper(lines) {
  lines.push('/* 波形预览：与设计器画布逐点一致的整数波形发生器（无浮点、不依赖 math 库） */')
  lines.push('static int16_t designer_scope_wave(uint8_t shape, int i, int cap, int cycles, int amp)')
  lines.push('{')
  lines.push('    int32_t p = ((int32_t)i * cycles * 360) / cap % 360;')
  lines.push('    int32_t q = p % 180;')
  lines.push('    int32_t t;')
  lines.push('    int32_t v;')
  lines.push('    switch (shape) {')
  lines.push('    case 1:  /* 方波 */')
  lines.push('        v = (p < 180) ? 32767 : -32767;')
  lines.push('        break;')
  lines.push('    case 2:  /* 三角波 */')
  lines.push('        t = (p < 180) ? p : (360 - p);')
  lines.push('        v = ((2 * t - 180) * 32767) / 180;')
  lines.push('        break;')
  lines.push('    case 3:  /* 锯齿波 */')
  lines.push('        v = ((p * 2 * 32767) / 360) - 32767;')
  lines.push('        break;')
  lines.push('    default: /* 正弦波：0..180 度半周期的抛物线近似 */')
  lines.push('        t = (4 * q * (180 - q) * 32767) / 32400;')
  lines.push('        v = (p < 180) ? t : -t;')
  lines.push('        break;')
  lines.push('    }')
  lines.push('    return (int16_t)((v * amp) / 100);')
  lines.push('}')
  lines.push('')
}

/** 归一化菜单页面树：最多 8 层（SGL_MENU_STACK_MAX），补齐 id / 字段。 */
export function menuPages(widget) {
  const raw = Array.isArray(widget?.pages) ? widget.pages : []
  const pages = raw.slice(0, MENU_MAX_PAGES).map((page, i) => ({
    id: String(page?.id || `page${i + 1}`),
    title: String(page?.title ?? ''),
    items: (Array.isArray(page?.items) ? page.items : []).map((item) => ({
      text: String(item?.text ?? ''),
      type: item?.type === 'submenu' ? 'submenu' : 'action',
      target: String(item?.target ?? ''),
      iconId: String(item?.iconId ?? ''),
    })),
  }))
  const seen = new Set()
  pages.forEach((page, i) => {
    if (!page.id || seen.has(page.id)) page.id = `page${i + 1}_${menuPageSeed++}`
    seen.add(page.id)
  })
  return pages.length ? pages : [{ id: 'page1', title: '', items: [] }]
}

/**
 * 把设计稿中的菜单图标资源规范化成 Map。
 * 与「图标转换栏」的输出一致：固定 ARGB8565，3 字节/像素。
 */
export function normalizeMenuIcons(project) {
  const raw = Array.isArray(project?.menuIcons) ? project.menuIcons : []
  const icons = new Map()
  raw.forEach((asset) => {
    const id = String(asset?.id || '')
    const width = Math.round(Number(asset?.width) || 0)
    const height = Math.round(Number(asset?.height) || 0)
    if (!id || icons.has(id) || width <= 0 || height <= 0 || asset?.format !== 'ARGB8565') return
    if (typeof asset.pixels !== 'string') return
    let binary
    try {
      binary = atob(asset.pixels)
    } catch {
      return
    }
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    if (bytes.length !== width * height * 3) return
    icons.set(id, { id, name: String(asset.name || ''), width, height, bytes })
  })
  return icons
}

/** 菜单图标：画布与 C 都按 sgl_menu_draw_page() 的 text_x 右移 4px。 */
export const MENU_ICON_PAD = 4

/** 生成菜单图标的静态 pixmap 数组，返回 iconId -> C 符号映射。 */
function emitMenuIcons(lines, visibleWidgets, icons) {
  const used = new Set()
  visibleWidgets.forEach((widget) => {
    if (widget.type !== 'menu') return
    menuPages(widget).forEach((page) => page.items.forEach((item) => {
      if (item.iconId && icons.has(item.iconId)) used.add(item.iconId)
    }))
  })
  if (!used.size) return new Map()

  const symbols = new Map()
  lines.push('/* 菜单项图标：ARGB8565（RGB565 低字节在前 + Alpha），与图标转换栏格式一致 */')
  ;[...used].sort().forEach((iconId, index) => {
    const asset = icons.get(iconId)
    const symbol = `designer_menu_icon_${index + 1}`
    const bitmap = `${symbol}_bitmap`
    symbols.set(iconId, `&${symbol}`)
    lines.push(`static const uint8_t ${bitmap}[${asset.bytes.length}] = {`)
    lines.push(formatHexLines(asset.bytes, 16, '    ').replace(/\n$/, ''))
    lines.push('};')
    lines.push(`static const sgl_icon_pixmap_t ${symbol} = { ${asset.width}, ${asset.height}, ${bitmap} };`)
    lines.push('')
  })
  return symbols
}

/** sgl_color_mixer() 在 RGB565（默认像素深度）下的逐通道实现。 */
export function sglColorMixer565(fgHex, bgHex, factor) {
  const to565 = (hex) => {
    const { r, g, b } = hexToRgb(hex)
    return { r: r >> 3, g: g >> 2, b: b >> 3 }
  }
  const fg = to565(fgHex)
  const bg = to565(bgHex)
  const f5 = (factor + 4) >> 3
  const mix = (a, b, mask) => (b + Math.floor(((a - b) * f5) / 32)) & mask
  const packed = (mix(fg.r, bg.r, 0x1f) << 11) |
                 (mix(fg.g, bg.g, 0x3f) << 5) |
                 mix(fg.b, bg.b, 0x1f)
  return '#' + [
    ((packed >> 11) & 0x1f) << 3,
    ((packed >> 5) & 0x3f) << 2,
    (packed & 0x1f) << 3,
  ].map((v) => v.toString(16).padStart(2, '0')).join('')
}

/** 卡片默认色由库在 create() 时从标题栏色/列表色混出，画布必须自行算一遍。 */
export function menuColors(widget) {
  const bgColor = widget?.bgColor || '#ffffff'
  const titleBgColor = widget?.titleBgColor || '#155ea0'
  const selColor = widget?.selColor || '#2777c4'
  return {
    bgColor,
    textColor: widget?.textColor || '#000000',
    titleBgColor,
    titleTextColor: widget?.titleTextColor || '#ffffff',
    selColor,
    selTextColor: widget?.selTextColor || '#ffffff',
    cardColor: widget?.cardColor || sglColorMixer565(titleBgColor, bgColor, 26),
    cardBorderColor: widget?.cardBorderColor || sglColorMixer565(titleBgColor, bgColor, 80),
    selBorderColor: widget?.selBorderColor || selColor,
  }
}

export function menuFontHeight(widget, fonts = []) {
  const custom = Array.isArray(fonts) ? fonts.find((item) => item.symbol === widget?.font) : null
  if (custom && custom.path) return Math.max(8, Math.min(128, Number(custom.size) || 24))
  return SGL_FONT_HEIGHTS[widget?.font] || 24
}

export function menuFontAdvance(widget, fonts = []) {
  const height = menuFontHeight(widget, fonts)
  return MENU_FONT_ADVANCE[widget?.font] || Math.max(1, Math.round(height * 0.55))
}

/** 内置点阵字是等宽的；右对齐文本按字符步进估算，和 sgl_font_get_string_width 一致。 */
export function menuTextWidth(text, widget, fonts = []) {
  return Array.from(String(text ?? '')).length * menuFontAdvance(widget, fonts)
}

/** 子页面先定义，父页面才能引用；环上的边按 action 处理，避免前向引用。 */
export function menuPageOrder(pages) {
  const byId = new Map()
  pages.forEach((page, i) => { if (!byId.has(page.id)) byId.set(page.id, i) })
  const order = []
  const done = new Set()
  const visiting = new Set()
  const visit = (index) => {
    if (done.has(index) || visiting.has(index)) return
    visiting.add(index)
    for (const item of pages[index].items) {
      if (item.type !== 'submenu') continue
      const child = byId.get(item.target)
      if (child !== undefined) visit(child)
    }
    visiting.delete(index)
    done.add(index)
    order.push(index)
  }
  for (let i = 0; i < pages.length; i++) visit(i)
  return order
}

function menuSubmenuTarget(pages, positions, pageIndex, item) {
  if (item.type !== 'submenu') return -1
  const target = pages.findIndex((page) => page.id === item.target)
  if (target < 0 || target === pageIndex) return -1
  if (positions.get(target) >= positions.get(pageIndex)) return -1
  return target
}

/** 生成菜单页面描述符；静态表放在 sgl_designer_ui_create() 之前。 */
function emitMenuDefinitions(lines, visibleWidgets, iconSymbols = new Map()) {
  const menus = visibleWidgets
    .map((widget, index) => ({ widget, n: index + 1 }))
    .filter((entry) => entry.widget.type === 'menu')
  if (!menus.length) return

  lines.push('/* 菜单页面表：子页面先定义，父页面才能引用（对应 sgl_menu_def_t） */')
  for (const { widget, n } of menus) {
    const pages = menuPages(widget)
    const order = menuPageOrder(pages)
    const positions = new Map(order.map((pageIndex, pos) => [pageIndex, pos]))
    const targets = pages.map((page, pageIndex) => page.items.map((item) =>
      menuSubmenuTarget(pages, positions, pageIndex, item)))
    const hasAction = targets.some((row) => row.includes(-1))

    if (hasAction) {
      lines.push(`static void designer_menu_action_${n}(sgl_obj_t *menu, int16_t index)`)
      lines.push('{')
      lines.push('    SGL_UNUSED(menu);')
      lines.push('    SGL_UNUSED(index);')
      lines.push('}')
    }
    for (const pageIndex of order) {
      const page = pages[pageIndex]
      const itemsSymbol = `designer_menu_items_${n}_${pageIndex}`
      const defSymbol = `designer_menu_def_${n}_${pageIndex}`
      const rootTarget = targets[pageIndex]
      if (page.items.length) {
        lines.push(`static const sgl_menu_item_t ${itemsSymbol}[] = {`)
        page.items.forEach((item, itemIndex) => {
          const target = rootTarget[itemIndex]
          const action = target >= 0
            ? 'NULL'
            : (hasAction ? `designer_menu_action_${n}` : 'NULL')
          const submenu = target >= 0 ? `&designer_menu_def_${n}_${target}` : 'NULL'
          const type = target >= 0 ? 'SGL_MENU_TYPE_SUBMENU' : 'SGL_MENU_TYPE_ACTION'
          const icon = item.iconId && iconSymbols.has(item.iconId) ? iconSymbols.get(item.iconId) : 'NULL'
          lines.push(`    { ${cString(item.text)}, ${type}, ${action}, ${submenu}, ${icon} },`)
        })
        lines.push('};')
      } else {
        // 空页面不能生成空初始化列表，C89/TCC 不接受
        lines.push(`static const sgl_menu_item_t ${itemsSymbol}[1];`)
      }
      const itemNum = page.items.length
        ? `(uint16_t)(sizeof(${itemsSymbol}) / sizeof(${itemsSymbol}[0]))`
        : '0'
      lines.push(`static const sgl_menu_def_t ${defSymbol} = { ${cString(page.title)}, ${itemsSymbol}, ${itemNum} };`)
    }
    lines.push('')
  }
}

function emitIconLabel(lines, widget, v, x, y, w, h, parentVar = 'root') {
  const size = iconFontSize(widget)
  const symbol = iconFontSymbol(size)
  lines.push(`    sgl_obj_t *${v} = sgl_label_create(${parentVar});`)
  lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
  lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
  lines.push(`    sgl_label_set_font(${v}, &${symbol});`)
  lines.push(`    sgl_label_set_text(${v}, ${cUtf8String(iconWidgetChar(widget))});`)
  lines.push(`    sgl_label_set_text_color(${v}, ${cColor(iconWidgetColor(widget))});`)
  lines.push(`    sgl_label_set_text_align(${v}, ${ALIGN_MAP.center || 'SGL_ALIGN_CENTER'});`)
}

function emitWidget(lines, widget, index, project, parentVar = 'root', originX = 0, originY = 0) {
  const def = WIDGET_DEFS[widget.type]
  if (!def) return
  const v = `obj${index + 1}`
  // 子控件坐标相对父控件（标签页内是页面对象）左上角：导出时把画布绝对坐标换算成相对坐标
  const x = Math.round(widget.x) - Math.round(originX)
  const y = Math.round(widget.y) - Math.round(originY)
  const w = Math.max(1, Math.round(widget.w))
  const h = Math.max(1, Math.round(widget.h))
  const comment = `    /* ${index + 1}. ${def.name}${widget.name ? ' : ' + widget.name : ''} */`

  lines.push(comment)
  switch (widget.type) {
    case 'label': {
      if (isIconWidget(widget)) {
        emitIconLabel(lines, widget, v, x, y, w, h, parentVar)
        break
      }
      lines.push(`    sgl_obj_t *${v} = sgl_label_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_button_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_rect_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_circle_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${diameter}, ${diameter});`)
      lines.push(`    sgl_circle_set_color(${v}, ${cColor(widget.color)});`)
      lines.push(`    sgl_circle_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 255, 0)});`)
      lines.push(`    sgl_circle_set_border_color(${v}, ${cColor(widget.borderColor)});`)
      lines.push(`    sgl_circle_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      break
    }
    case 'line': {
      lines.push(`    sgl_obj_t *${v} = sgl_line_create(${parentVar});`)
      lines.push(`    sgl_line_set_pos(${v}, ${x}, ${y}, ${x + w}, ${y + h});`)
      lines.push(`    sgl_line_set_width(${v}, ${clampInt(widget.width, 1, 255, 2)});`)
      lines.push(`    sgl_line_set_color(${v}, ${cColor(widget.color)});`)
      break
    }
    case 'ring': {
      const g = ringGeometry(widget)
      // sgl_ring_set_radius 内部调用 circle_zoom，直径必须是 2*radius，否则对象尺寸会被改写
      lines.push(`    sgl_obj_t *${v} = sgl_ring_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${g.diameter}, ${g.diameter});`)
      lines.push(`    sgl_ring_set_radius(${v}, ${g.inner}, ${g.outer});`)
      lines.push(`    sgl_ring_set_color(${v}, ${cColor(g.color)});`)
      lines.push(`    sgl_ring_set_alpha(${v}, ${g.alpha});`)
      break
    }
    case 'roller': {
      const g = rollerGeometry(widget, project?.fonts)
      lines.push(`    sgl_obj_t *${v} = sgl_roller_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_arc_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_slider_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_progress_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_bar_create(${parentVar});`)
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
    case 'scope': {
      const g = scopeGeometry(widget)
      const sym = index + 1
      const buf = scopeBufferSymbol(sym)
      lines.push(`    sgl_obj_t *${v} = sgl_scope_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      if (g.radius > 0) {
        lines.push(`    sgl_obj_set_radius(${v}, ${g.radius});`)
      }
      // 边框宽度必须先下发：sgl_scope_set_border_width 会重置 FIFO 并重算 cap，
      // cap = 控件宽度 - 2 * 边框宽度，正好是 designer_scope_buf 的第二维长度。
      lines.push(`    sgl_scope_set_border_width(${v}, ${g.borderWidth});`)
      lines.push(`    sgl_scope_set_border_color(${v}, ${cColor(g.borderColor)});`)
      lines.push(`    sgl_scope_set_bg_color(${v}, ${cColor(g.bgColor)});`)
      lines.push(`    sgl_scope_set_grid_color(${v}, ${cColor(g.gridColor)});`)
      lines.push(`    sgl_scope_set_grid_dashed(${v}, ${g.gridDashed ? 1 : 0});`)
      lines.push(`    sgl_scope_set_alpha(${v}, ${g.alpha});`)
      lines.push(`    sgl_scope_set_vrange(${v}, ${g.vMin}, ${g.vMax});`)
      lines.push(`    sgl_scope_set_waveform_buffers(${v}, (int16_t *)${buf}, ${g.channels});`)
      // 颜色/线宽接口要求 channel < channel_count，必须在绑定缓冲区之后下发
      for (let ch = 0; ch < g.channels; ch++) {
        lines.push(`    sgl_scope_set_waveform_color(${v}, ${ch}, ${cColor(g.colors[ch])});`)
        lines.push(`    sgl_scope_set_waveform_width(${v}, ${ch}, ${g.lineWidths[ch]});`)
      }
      if (g.valid && g.shapes.length) {
        lines.push(`    /* 预填充静态示例波形：画布与仿真使用同一套整数公式 */`)
        lines.push(`    for (int c = 0; c < ${g.channels}; c++) {`)
        lines.push(`        for (int i = 0; i < ${g.cap}; i++) {`)
        lines.push(`            sgl_scope_append_data(${v}, (uint8_t)c, designer_scope_wave(`)
        lines.push(`                designer_scope_shapes_${sym}[c], i, ${g.cap}, designer_scope_cycles_${sym}[c], ${g.amplitude}));`)
        lines.push(`        }`)
        lines.push(`    }`)
      }
      break
    }
    case 'menu': {
      const colors = menuColors(widget)
      lines.push(`    sgl_obj_t *${v} = sgl_menu_create(root, &designer_menu_def_${index + 1}_0);`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      // sgl_menu_set_radius 按当前宽高收敛，必须在 set_size 之后下发
      lines.push(`    sgl_menu_set_radius(${v}, ${clampInt(widget.radius, 0, 4095, 0)});`)
      lines.push(`    sgl_menu_set_font(${v}, &${widget.font || 'consolas23'});`)
      lines.push(`    sgl_menu_set_bg_color(${v}, ${cColor(colors.bgColor)});`)
      lines.push(`    sgl_menu_set_text_color(${v}, ${cColor(colors.textColor)});`)
      lines.push(`    sgl_menu_set_title_color(${v}, ${cColor(colors.titleBgColor)}, ${cColor(colors.titleTextColor)});`)
      lines.push(`    sgl_menu_set_selected_color(${v}, ${cColor(colors.selColor)}, ${cColor(colors.selTextColor)});`)
      lines.push(`    sgl_menu_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      lines.push(`    sgl_menu_set_card_style(${v}, ${cColor(colors.cardColor)}, ${cColor(colors.cardBorderColor)}, ${clampInt(widget.cardRadius, 0, 32767, 4)});`)
      lines.push(`    sgl_menu_set_sel_style(${v}, ${cColor(colors.selColor)}, ${cColor(colors.selBorderColor)}, ${cColor(colors.selTextColor)}, ${clampInt(widget.cardBorderWidth, 0, 255, 2)});`)
      break
    }
    case 'calendar': {
      const date = calendarDate(widget)
      const today = calendarToday(widget)
      lines.push(`    sgl_obj_t *${v} = sgl_calendar_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_calendar_set_font(${v}, &${widget.font || 'consolas14'});`)
      lines.push(`    sgl_calendar_set_bg_color(${v}, ${cColor(widget.bgColor || '#ffffff')});`)
      lines.push(`    sgl_calendar_set_text_color(${v}, ${cColor(widget.textColor || '#000000')});`)
      lines.push(`    sgl_calendar_set_weekday_color(${v}, ${cColor(widget.weekdayColor || '#000000')});`)
      lines.push(`    sgl_calendar_set_other_month_color(${v}, ${cColor(widget.otherMonthColor || '#aaaaaa')});`)
      lines.push(`    sgl_calendar_set_highlight_color(${v}, ${cColor(widget.highlightColor || '#0078d7')});`)
      lines.push(`    sgl_calendar_set_sel_text_color(${v}, ${cColor(widget.selTextColor || '#ffffff')});`)
      lines.push(`    sgl_calendar_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      // set_today 只标记圆环，不切换显示月份；固定先下发 today、再由 set_date 决定显示月与选中日
      if (widget.todayEnabled) {
        lines.push(`    sgl_calendar_set_today(${v}, ${today.year}, ${today.month}, ${today.day});`)
      }
      lines.push(`    sgl_calendar_set_date(${v}, ${date.year}, ${date.month}, ${date.day});`)
      break
    }
    case 'table': {
      const table = normalizeTableData(widget)
      const colors = tableColors(widget)
      lines.push(`    sgl_obj_t *${v} = sgl_table_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      if (Number(widget.radius) > 0) {
        lines.push(`    sgl_obj_set_radius(${v}, ${clampInt(widget.radius, 0, 64, 0)});`)
      }
      lines.push(`    sgl_table_set_border_width(${v}, ${clampInt(widget.borderWidth, 0, 16, 1)});`)
      lines.push(`    sgl_table_set_border_color(${v}, ${cColor(colors.borderColor)});`)
      lines.push(`    sgl_table_set_font(${v}, &${widget.font || 'consolas14'});`)
      // 必须先定列数/行数，再绑定静态数组与逐列设置，否则数组按旧 cols 索引
      lines.push(`    sgl_table_set_col_num(${v}, ${table.cols});`)
      lines.push(`    sgl_table_set_row_num(${v}, ${table.rows});`)
      lines.push(`    sgl_table_set_cells(${v}, designer_table_cells_${index + 1});`)
      for (let col = 0; col < table.cols; col++) {
        if (table.colWidths[col]) {
          lines.push(`    sgl_table_set_column_width(${v}, ${col}, ${table.colWidths[col]});`)
        }
        if (table.colAligns[col] !== 'left') {
          lines.push(`    sgl_table_set_column_align(${v}, ${col}, ${TABLE_ALIGN_OPTIONS.find((item) => item.value === table.colAligns[col]).macro});`)
        }
      }
      // header 会清除第 0 行的选中，因此选中行必须在它之后下发
      lines.push(`    sgl_table_set_header(${v}, ${widget.header ? 'true' : 'false'});`)
      lines.push(`    sgl_table_set_zebra(${v}, ${widget.zebra ? 'true' : 'false'});`)
      lines.push(`    sgl_table_set_row_height(${v}, ${clampInt(widget.rowHeight, 0, 65535, 0)});`)
      lines.push(`    sgl_table_set_cell_padding(${v}, ${clampInt(widget.pad, 0, 255, TABLE_CELL_PAD)});`)
      lines.push(`    sgl_table_set_bg_color(${v}, ${cColor(colors.bgColor)});`)
      lines.push(`    sgl_table_set_header_color(${v}, ${cColor(colors.headerColor)});`)
      lines.push(`    sgl_table_set_line_color(${v}, ${cColor(colors.lineColor)});`)
      lines.push(`    sgl_table_set_line_width(${v}, ${clampInt(widget.lineWidth, 0, 255, 1)});`)
      lines.push(`    sgl_table_set_text_color(${v}, ${cColor(colors.textColor)});`)
      lines.push(`    sgl_table_set_selected_color(${v}, ${cColor(colors.selColor)});`)
      lines.push(`    sgl_table_set_selected_text_color(${v}, ${cColor(colors.selTextColor)});`)
      lines.push(`    sgl_table_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      if (Number(widget.selRow) >= 0) {
        lines.push(`    sgl_table_set_selected_row(${v}, ${clampInt(widget.selRow, 0, 65535, 0)});`)
      }
      break
    }
    case 'stepper': {
      const g = stepperGeometry(widget)
      lines.push(`    sgl_obj_t *${v} = sgl_stepper_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_stepper_set_radius(${v}, ${g.radius});`)
      lines.push(`    sgl_stepper_set_font(${v}, &${widget.font || 'consolas14'});`)
      // range 会钳位当前值，必须在 set_value 之前下发；min > max 时 C 会自动交换
      lines.push(`    sgl_stepper_set_range(${v}, ${g.minValue}, ${g.maxValue});`)
      lines.push(`    sgl_stepper_set_step(${v}, ${g.step});`)
      lines.push(`    sgl_stepper_set_decimals(${v}, ${g.decimals});`)
      lines.push(`    sgl_stepper_set_wrap(${v}, ${g.wrap ? 1 : 0});`)
      lines.push(`    sgl_stepper_set_value(${v}, ${g.value});`)
      lines.push(`    sgl_obj_set_border_width(${v}, ${g.border});`)
      lines.push(`    sgl_stepper_set_bg_color(${v}, ${cColor(g.colors.bgColor)});`)
      lines.push(`    sgl_stepper_set_btn_color(${v}, ${cColor(g.colors.btnColor)});`)
      lines.push(`    sgl_stepper_set_text_color(${v}, ${cColor(g.colors.textColor)});`)
      lines.push(`    sgl_stepper_set_sign_color(${v}, ${cColor(g.colors.signColor)});`)
      lines.push(`    sgl_stepper_set_border_color(${v}, ${cColor(g.colors.borderColor)});`)
      break
    }
    case 'dropdown': {
      const g = dropdownGeometry(widget)
      lines.push(`    sgl_obj_t *${v} = sgl_dropdown_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      // 收起态尺寸即 header 高度（option_h 由 set_open 首次推导），必须在 set_open 之前
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_dropdown_set_text_font(${v}, &${widget.font || 'consolas14'});`)
      // set_option_static 会把 item_selected 重置为 0，选中项必须在它之后下发
      lines.push(`    sgl_dropdown_set_option_static(${v}, designer_dropdown_options_${index + 1});`)
      lines.push(`    sgl_dropdown_set_visible_rows(${v}, ${g.visibleRows});`)
      lines.push(`    sgl_dropdown_set_selected_index(${v}, ${g.selected});`)
      lines.push(`    sgl_dropdown_set_border_width(${v}, ${g.border});`)
      lines.push(`    sgl_dropdown_set_bg_color(${v}, ${cColor(g.colors.bgColor)});`)
      lines.push(`    sgl_dropdown_set_border_color(${v}, ${cColor(g.colors.borderColor)});`)
      lines.push(`    sgl_dropdown_set_text_color(${v}, ${cColor(g.colors.textColor)});`)
      lines.push(`    sgl_dropdown_set_selected_color(${v}, ${cColor(g.colors.selColor)});`)
      lines.push(`    sgl_dropdown_set_radius(${v}, ${g.radius});`)
      lines.push(`    sgl_dropdown_set_alpha(${v}, ${g.alpha});`)
      // set_open 依赖 font / item_num / max_visible_item / option_h，必须最后下发
      lines.push(`    sgl_dropdown_set_open(${v}, ${g.isOpen ? 'true' : 'false'});`)
      break
    }
    case 'tabview': {
      const g = tabviewGeometry(widget)
      const sym = `designer_tabview_tabs_${index + 1}`
      lines.push(`    sgl_obj_t *${v} = sgl_tabview_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      // set_font / set_bar_height / set_border_width 都会重排页面，必须在 add_tab 之前
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      lines.push(`    sgl_tabview_set_font(${v}, &${widget.font || 'consolas14'});`)
      lines.push(`    sgl_tabview_set_bar_height(${v}, ${g.barHeightRaw});`)
      lines.push(`    sgl_tabview_set_border_width(${v}, ${g.bgBorder});`)
      lines.push(`    sgl_tabview_set_radius(${v}, ${g.radius});`)
      lines.push(`    sgl_tabview_set_alpha(${v}, ${g.alpha});`)
      lines.push(`    sgl_tabview_set_bg_color(${v}, ${cColor(g.colors.bgColor)});`)
      lines.push(`    sgl_tabview_set_border_color(${v}, ${cColor(g.colors.borderColor)});`)
      lines.push(`    sgl_tabview_set_text_color(${v}, ${cColor(g.colors.textColor)});`)
      lines.push(`    sgl_tabview_set_text_active_color(${v}, ${cColor(g.colors.textActiveColor)});`)
      g.tabs.forEach((_, tabIndex) => {
        lines.push(`    sgl_tabview_add_tab(${v}, ${sym}[${tabIndex}]);`)
      })
      // 越界索引底层会忽略并停留在第 0 页，这里下发几何钳位后的实际值
      lines.push(`    sgl_tabview_set_active(${v}, ${g.active});`)
      break
    }
    case 'switch': {
      lines.push(`    sgl_obj_t *${v} = sgl_switch_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_checkbox_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_led_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_textbox_create(${parentVar});`)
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
      lines.push(`    sgl_obj_t *${v} = sgl_qrcode_create(${parentVar});`)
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
    case 'barcode': {
      const g = barcodeGeometry(widget)
      lines.push(`    sgl_obj_t *${v} = sgl_barcode_create(${parentVar});`)
      lines.push(`    sgl_obj_set_pos(${v}, ${x}, ${y});`)
      lines.push(`    sgl_obj_set_size(${v}, ${w}, ${h});`)
      if (g.radius > 0) {
        lines.push(`    sgl_obj_set_radius(${v}, ${g.radius});`)
      }
      lines.push(`    sgl_barcode_set_font(${v}, &${widget.font || 'consolas14'});`)
      // set_text 先下发载荷，随后的 set_type / set_quiet_zone 会重新编码
      lines.push(`    sgl_barcode_set_text(${v}, ${cString(widget.text)});`)
      lines.push(`    sgl_barcode_set_type(${v}, ${barcodeTypeMacro(widget.codeSet)});`)
      lines.push(`    sgl_barcode_set_module_width(${v}, ${clampInt(widget.moduleWidth, 0, 255, 0)});`)
      lines.push(`    sgl_barcode_set_module_max(${v}, ${clampInt(widget.moduleMax ?? 3, 1, 255, 3)});`)
      lines.push(`    sgl_barcode_set_quiet_zone(${v}, ${clampInt(widget.quietZone ?? 10, 0, 255, 10)});`)
      lines.push(`    sgl_barcode_set_bar_height(${v}, ${clampInt(widget.barHeight, 0, 65535, 0)});`)
      lines.push(`    sgl_barcode_set_bar_color(${v}, ${cColor(g.barColor)});`)
      lines.push(`    sgl_barcode_set_bg_color(${v}, ${cColor(g.bgColor)});`)
      lines.push(`    sgl_barcode_set_alpha(${v}, ${clampInt(widget.alpha, 0, 255, 255)});`)
      lines.push(`    sgl_barcode_set_show_text(${v}, ${widget.showText ? 'true' : 'false'});`)
      lines.push(`    sgl_barcode_set_align(${v}, ${barcodeAlignMacro(widget.align)});`)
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

  /* 波形图：可见控件序号（1 起）决定缓冲区符号，emitWidget 与这里共用同一套编号 */
  const scopeGeoms = new Map()
  visibleWidgets.forEach((widget, index) => {
    if (widget.type === 'scope') scopeGeoms.set(index + 1, scopeGeometry(widget))
  })
  if (scopeGeoms.size) {
    const needsWave = [...scopeGeoms.values()].some((g) => g.valid && g.shapes.length > 0)
    if (needsWave) emitScopeWaveHelper(lines)
    lines.push('/* 波形图采样缓冲区：每通道长度必须等于绘图区宽度 (cap) */')
    for (const [sym, g] of scopeGeoms) {
      const buf = scopeBufferSymbol(sym)
      lines.push(`static int16_t ${buf}[${g.channels}][${Math.max(1, g.cap)}];`)
      if (g.valid && g.shapes.length) {
        lines.push(`static const uint8_t designer_scope_shapes_${sym}[${g.channels}] = { ${g.shapes.join(', ')} };`)
        lines.push(`static const uint8_t designer_scope_cycles_${sym}[${g.channels}] = { ${g.cycles.join(', ')} };`)
      }
    }
    lines.push('')
  }

  const menuIcons = normalizeMenuIcons(project)
  const menuIconSymbols = emitMenuIcons(lines, visibleWidgets, menuIcons)
  emitMenuDefinitions(lines, visibleWidgets, menuIconSymbols)

  /* 下拉框：'\n' 分隔的静态选项文本，sgl_dropdown_set_option_static() 只持有指针不复制 */
  const dropdownSymbols = new Map()
  visibleWidgets.forEach((widget, index) => {
    if (widget.type === 'dropdown') dropdownSymbols.set(index + 1, `designer_dropdown_options_${index + 1}`)
  })
  if (dropdownSymbols.size) {
    lines.push('/* 下拉框选项：每行一个选项，以换行分隔 */')
    for (const index of dropdownSymbols.keys()) {
      const text = dropdownOptions(visibleWidgets[index - 1].options).join('\n')
      lines.push(`static const char ${dropdownSymbols.get(index)}[] = ${cString(text)};`)
    }
    lines.push('')
  }

  /* 标签页：sgl_tabview_add_tab() 只持有标题指针不复制，必须用静态字符串 */
  const tabviewSymbols = new Map()
  visibleWidgets.forEach((widget, index) => {
    if (widget.type === 'tabview') tabviewSymbols.set(index + 1, `designer_tabview_tabs_${index + 1}`)
  })
  if (tabviewSymbols.size) {
    lines.push('/* 标签页标题：每行一个页签，最多 SGL_TABVIEW_TAB_MAX 个 */')
    for (const [index, sym] of tabviewSymbols) {
      const tabs = tabviewTabs(visibleWidgets[index - 1].tabs)
      const items = tabs.length ? tabs.map((text) => cString(text)).join(', ') : 'NULL'
      lines.push(`static const char *const ${sym}[] = { ${items} };`)
    }
    lines.push('')
  }

  /* 表格：静态单元格按行主序保存，数组长度必须等于 rows * cols */
  const tableSymbols = new Map()
  visibleWidgets.forEach((widget, index) => {
    if (widget.type === 'table') tableSymbols.set(index + 1, `designer_table_cells_${index + 1}`)
  })
  if (tableSymbols.size) {
    lines.push('/* 表格单元格：行主序，sgl_table_set_cells() 只持有指针不复制 */')
    for (const [index, sym] of tableSymbols) {
      const table = normalizeTableData(visibleWidgets[index - 1])
      const flat = table.cells.flat()
      lines.push(`static const char *const ${sym}[] = { ${flat.map((text) => cString(text)).join(', ')} };`)
      if (flat.length !== table.rows * table.cols) {
        throw new Error(`表格 ${sym} 的单元格数量与 rows * cols 不一致`)
      }
    }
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
  // 控件可以手动指定任意父控件：先按父子依赖排序（父控件必须先创建），
  // 再按数组顺序保持画布层级；标签页的子控件挂到对应页面对象下。
  const entries = visibleWidgets.map((widget, index) => ({ widget, index }))
  const emitAll = () => entries.forEach((entry) => emitWidget(lines, entry.widget, entry.index, project))
  if (!visibleWidgets.some((widget) => widget.parentId)) {
    emitAll()
  } else {
    const entryById = new Map()
    entries.forEach((entry) => {
      if (!entryById.has(entry.widget.id)) entryById.set(entry.widget.id, entry)
    })
    const ordered = []
    const orderedSet = new Set()
    const visiting = new Set()
    const visitEntry = (entry) => {
      if (!entry || orderedSet.has(entry) || visiting.has(entry)) return
      visiting.add(entry)
      visitEntry(entryById.get(entry.widget.parentId))
      visiting.delete(entry)
      if (!orderedSet.has(entry)) {
        orderedSet.add(entry)
        ordered.push(entry)
      }
    }
    entries.forEach(visitEntry)

    const emittedEntries = new Set()
    for (const entry of ordered) {
      const { widget, index } = entry
      const parentEntry = widget.parentId ? entryById.get(widget.parentId) : null
      const attach = parentEntry && parentEntry !== entry && emittedEntries.has(parentEntry) ? parentEntry : null
      if (!attach) {
        emitWidget(lines, widget, index, project)
      } else if (attach.widget.type === 'tabview') {
        const pageCount = tabviewPageCount(attach.widget)
        if (pageCount <= 0) {
          emitWidget(lines, widget, index, project)
        } else {
          const page = Math.min(Math.max(Math.trunc(Number(widget.parentPage) || 0), 0), pageCount - 1)
          // 页面区域 = 标签页内缩 border 后再让出标签栏高度（sgl_tabview_layout）
          const geo = tabviewGeometry(attach.widget, project.fonts)
          emitWidget(
            lines, widget, index, project,
            `sgl_tabview_get_page(obj${attach.index + 1}, ${page})`,
            Math.round(attach.widget.x) + geo.border,
            Math.round(attach.widget.y) + geo.border + geo.barH,
          )
        }
      } else {
        emitWidget(
          lines, widget, index, project,
          `obj${attach.index + 1}`,
          Math.round(attach.widget.x),
          Math.round(attach.widget.y),
        )
      }
      emittedEntries.add(entry)
    }
  }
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

/* ---------------- 日历（Calendar）日期算法与几何 ---------------- */

/** 闰年判断，与 sgl_cal_is_leap 一致。 */
export function calendarIsLeap(year) {
  return ((year % 4 === 0) && (year % 100 !== 0)) || (year % 400 === 0)
}

/** 某月天数，与 sgl_cal_days_in_month 一致。 */
export function calendarDaysInMonth(year, month) {
  const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  const m = clampInt(month, 1, 12, 1)
  if (m === 2 && calendarIsLeap(year)) return 29
  return days[m - 1]
}

/** 某月 1 号星期（0=周日..6=周六），复刻 sgl_cal_weekday_of_1st 的 Sakamoto 算法。 */
export function calendarWeekdayOf1st(year, month) {
  const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4]
  const m = clampInt(month, 1, 12, 1)
  const y = m < 3 ? year - 1 : year
  const value = (y + Math.trunc(y / 4) - Math.trunc(y / 100) + Math.trunc(y / 400) + t[m - 1] + 1) % 7
  return value < 0 ? value + 7 : value
}

function calendarNormalizeMonth(year, month) {
  let y = year
  let m = month
  while (m < 1) { m += 12; y -= 1 }
  while (m > 12) { m -= 12; y += 1 }
  return { year: y, month: m }
}

/** 归一化选中日期：年份/月份/日期都钳到合法范围，日期不超过当月天数。 */
export function calendarDate(widget) {
  const year = clampInt(widget?.year, 1970, 9999, 2026)
  const month = clampInt(widget?.month, 1, 12, 11)
  const day = clampInt(widget?.day, 1, calendarDaysInMonth(year, month), 30)
  return { year, month, day }
}

/** 归一化「今天」标记日期，规则同 calendarDate。 */
export function calendarToday(widget) {
  const year = clampInt(widget?.todayYear, 1970, 9999, 2026)
  const month = clampInt(widget?.todayMonth, 1, 12, 11)
  const day = clampInt(widget?.todayDay, 1, calendarDaysInMonth(year, month), 30)
  return { year, month, day }
}

/** 第 index 格（0..41）对应的日期，与 sgl_cal_cell_to_date 完全一致。 */
export function calendarCellToDate(year, month, index) {
  // SGL_CALENDAR_WEEK_START = 1：(wday + 7 - 1) % 7
  const firstCol = (calendarWeekdayOf1st(year, month) + 6) % 7
  const dim = calendarDaysInMonth(year, month)
  let d = index - firstCol + 1
  let y = year
  let m = month
  if (d < 1) {
    const prev = calendarNormalizeMonth(y, m - 1)
    y = prev.year
    m = prev.month
    d += calendarDaysInMonth(y, m)
  } else if (d > dim) {
    d -= dim
    const next = calendarNormalizeMonth(y, m + 1)
    y = next.year
    m = next.month
  }
  return { year: y, month: m, day: d, inMonth: m === month }
}

/** 日历首帧布局，逐像素复刻 sgl_cal_metrics() / sgl_calendar_construct_cb() 的 DRAW_MAIN。 */
export function calendarGeometry(widget, fonts = []) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const fontH = menuFontHeight(widget, fonts)
  const advance = menuFontAdvance(widget, fonts)
  // SGL_CAL_HEAD_PAD=4, SGL_CAL_WEEK_PAD=2；obj->border 默认为 0
  const headH = fontH + 8
  const weekH = fontH + 4
  const cellW = Math.floor(w / 7)
  const cellH = Math.floor((h - headH - weekH) / 6)
  const gridTop = headH + weekH
  const alpha = clampInt(widget?.alpha, 0, 255, 255)

  const sel = calendarDate(widget)
  const today = calendarToday(widget)
  const todayEnabled = !!widget?.todayEnabled

  const colors = {
    bg: widget?.bgColor || '#ffffff',
    text: widget?.textColor || '#000000',
    weekday: widget?.weekdayColor || '#000000',
    other: widget?.otherMonthColor || '#aaaaaa',
    highlight: widget?.highlightColor || '#0078d7',
    selText: widget?.selTextColor || '#ffffff',
  }

  const titleText = `${sel.year}-${String(sel.month).padStart(2, '0')}`
  const titleW = titleText.length * advance
  const title = { text: titleText, x: Math.trunc((w - 1 - titleW) / 2), y: 4 }

  const aw = Math.trunc(headH / 4)
  const arrowCy = Math.trunc(headH / 2)
  const arrows = {
    left: { x: 6, y: arrowCy - aw, size: aw },
    right: { x: w - 1 - 6 - aw, y: arrowCy - aw, size: aw },
  }

  const weekNames = CALENDAR_WEEK_NAMES.map((name, i) => ({
    text: name,
    x: Math.trunc(i * cellW + (cellW - name.length * advance) / 2),
    y: headH + 2,
  }))

  const cells = []
  for (let index = 0; index < 42; index++) {
    const col = index % 7
    const row = Math.trunc(index / 7)
    const x1 = col * cellW
    const y1 = gridTop + row * cellH
    const cx = Math.trunc((2 * x1 + cellW - 1) / 2)
    const cy = Math.trunc((2 * y1 + cellH - 1) / 2)
    let radius = Math.trunc(Math.min(cellW, cellH) / 2) - 2
    if (radius < 2) radius = 2
    const date = calendarCellToDate(sel.year, sel.month, index)
    const selected = date.inMonth && date.year === sel.year && date.month === sel.month && date.day === sel.day
    const isToday = todayEnabled && date.year === today.year && date.month === today.month && date.day === today.day
    const text = String(date.day)
    const textW = text.length * advance
    cells.push({
      index, col, row,
      x: x1, y: y1, w: cellW, h: cellH,
      cx, cy, radius,
      day: date.day, inMonth: date.inMonth, selected, today: isToday,
      text, textX: cx - Math.trunc(textW / 2), textY: cy - Math.trunc(fontH / 2),
      color: selected ? colors.selText : (date.inMonth ? colors.text : colors.other),
    })
  }

  return {
    w, h, fontH, advance, alpha,
    headH, weekH, cellW, cellH, gridTop,
    colors, title, arrows, weekNames, cells,
    sel, today, todayEnabled,
  }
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

/* ---------------- 波形图（Scope）几何 ---------------- */

/** 归一化预览波形模式，兼容旧工程或手改数据。 */
export function normalizeScopeWave(mode) {
  return SCOPE_WAVE_SHAPES.some((s) => s.value === mode) ? mode : 'mixed'
}

/** sgl_obj_set_radius 的收敛规则：按短边的一半截断，最后只保留 12 bit。 */
export function clampScopeRadius(radius, w, h) {
  let r = clampInt(radius ?? 0, 0, 65535, 0)
  const dMin = Math.max(1, Math.min(w, h))
  const half = Math.trunc(dMin / 2)
  if (r >= half) r = (dMin & 1) ? half : Math.trunc((dMin - 1) / 2)
  return r & 0xfff
}

/** 每个通道的波形 id：混合模式依次分配正弦/方波/三角/锯齿；none 不生成样本。 */
export function scopeChannelShapes(widget) {
  const count = clampInt(widget?.channelCount, 1, SCOPE_MAX_CHANNELS, 2)
  const mode = normalizeScopeWave(widget?.previewWave)
  if (mode === 'none') return []
  if (mode === 'mixed') return [0, 1, 2, 3].slice(0, count)
  const id = SCOPE_WAVE_SHAPES.find((s) => s.value === mode)?.id ?? 0
  return Array.from({ length: count }, () => id)
}

/** 每个通道的周期数：单一波形时逐通道错开，避免多条曲线完全重合。 */
export function scopeChannelCycles(widget) {
  const count = clampInt(widget?.channelCount, 1, SCOPE_MAX_CHANNELS, 2)
  const base = clampInt(widget?.cycles, 1, 16, 2)
  const mixed = normalizeScopeWave(widget?.previewWave) === 'mixed'
  return Array.from({ length: count }, (_, ch) => Math.min(255, mixed ? base : base + ch))
}

/** 与 C 导出的 designer_scope_wave() 逐行对应：纯整数、无浮点、无 math 库。 */
export function scopeWaveValue(shapeId, i, cap, cycles, amplitude) {
  const n = Math.max(1, Math.trunc(Number(cap) || 1))
  const cyc = clampInt(cycles, 1, 255, 2)
  const amp = clampInt(amplitude, 0, 100, 80)
  const p = Math.trunc((Math.trunc(Number(i) || 0) * cyc * 360) / n) % 360
  const q = p % 180
  let t
  let v
  switch (shapeId) {
    case 1: // 方波
      v = p < 180 ? 32767 : -32767
      break
    case 2: // 三角波
      t = p < 180 ? p : 360 - p
      v = Math.trunc(((2 * t - 180) * 32767) / 180)
      break
    case 3: // 锯齿波
      v = Math.trunc((p * 2 * 32767) / 360) - 32767
      break
    default: // 正弦波：半周期抛物线近似
      t = Math.trunc((4 * q * (180 - q) * 32767) / 32400)
      v = p < 180 ? t : -t
      break
  }
  return Math.max(-32768, Math.min(32767, Math.trunc((v * amp) / 100)))
}

/**
 * 复刻 sgl_scope.c 的 scope_map_y：Q16 定点映射 + 闭区间钳制。
 * int32_t 乘法溢出时按二进制补码回绕，与 gcc / TCC 的实际行为一致。
 */
export function scopeMapY(value, geom) {
  const wrapped = (Math.trunc((Math.trunc(Number(value) || 0) - geom.vMin) * geom.scaleQ16)) | 0
  const y = geom.plotBottom - (wrapped >> 16)
  return Math.max(geom.plotTop, Math.min(geom.plotBottom, y))
}

/**
 * 复刻 sgl_scope_construct_cb 的静态布局：
 * - border = min3(border_width, w/2, h/2)（sgl_obj_set_border_width）；
 * - cap（绘图区宽度）= w - 2*border，每个样本恰好占一列；
 * - 网格是 cap*g/4 与 plot_h*g/4（g=1..3）的 1px 实线或 3/3 虚线；
 * - 每列画 [min(y,prev_y)-lw_lo, max(y,prev_y)+lw_hi] 的竖直像素段。
 * 返回画布预览与 C 导出共用的几何、样本和网格数据。
 */
export function scopeGeometry(widget) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const channels = clampInt(widget?.channelCount, 1, SCOPE_MAX_CHANNELS, 2)
  const borderWidth = clampInt(widget?.borderWidth ?? 1, 0, 255, 1)
  const border = Math.min(borderWidth, Math.floor(w / 2), Math.floor(h / 2))
  const cap = w - 2 * border
  const plotH = h - 2 * border
  const valid = cap > 0 && plotH > 0
  const plotLeft = border
  const plotTop = border
  const plotRight = border + cap - 1
  const plotBottom = border + plotH - 1

  // sgl_scope_set_vrange 在 v_max <= v_min 时直接忽略，保持库默认满量程
  let vMin = clampInt(widget?.vMin ?? -32768, -32768, 32767, -32768)
  let vMax = clampInt(widget?.vMax ?? 32767, -32768, 32767, 32767)
  if (vMax <= vMin) {
    vMin = -32768
    vMax = 32767
  }
  const span = vMax - vMin
  const scaleQ16 = Math.trunc(((Math.max(1, plotH) - 1) * 65536) / span)

  const alpha = clampInt(widget?.alpha ?? 255, 0, 255, 255)
  const amplitude = clampInt(widget?.amplitude ?? 80, 0, 100, 80)
  const gridDashed = Boolean(widget?.gridDashed)
  const gridColor = widget?.gridColor || '#808080'
  const bgColor = widget?.bgColor || '#000000'
  const borderColor = widget?.borderColor || '#000000'
  const radius = clampScopeRadius(widget?.radius, w, h)
  const colors = Array.from(
    { length: channels },
    (_, i) => widget?.[`ch${i + 1}Color`] || SCOPE_CHANNEL_COLORS[i],
  )
  const lineWidths = Array.from(
    { length: channels },
    (_, i) => clampInt(widget?.[`ch${i + 1}Width`] ?? 1, 1, 255, 1),
  )

  const shapes = valid ? scopeChannelShapes(widget) : []
  const cycles = valid ? scopeChannelCycles(widget) : []
  const samples = shapes.map((shape, ch) => Array.from(
    { length: Math.max(1, cap) },
    (_, i) => scopeWaveValue(shape, i, cap, cycles[ch], amplitude),
  ))

  const gridLines = []
  if (valid) {
    for (let g = 1; g < 4; g++) {
      const x = plotLeft + Math.trunc(cap * g / 4) + 0.5
      gridLines.push({ x1: x, y1: plotTop + 0.5, x2: x, y2: plotBottom + 0.5, dashed: gridDashed })
      const y = plotTop + Math.trunc(plotH * g / 4) + 0.5
      gridLines.push({ x1: plotLeft + 0.5, y1: y, x2: plotRight + 0.5, y2: y, dashed: gridDashed })
    }
  }

  return {
    w,
    h,
    channels,
    borderWidth,
    border,
    cap,
    plotH,
    plotLeft,
    plotTop,
    plotRight,
    plotBottom,
    valid,
    vMin,
    vMax,
    span,
    scaleQ16,
    alpha,
    amplitude,
    bgColor,
    gridColor,
    gridDashed,
    // SGL_SCOPE_GRID_ALPHA = 128，网格颜色按 50% 混到背景上
    gridOpacity: 128 / 255,
    borderColor,
    radius,
    colors,
    lineWidths,
    shapes,
    cycles,
    samples,
    gridLines,
  }
}

/**
 * 复刻 scope_draw_channel 的逐列竖直跨度，输出一条由 1px 宽矩形组成的 SVG path。
 * 不能用零长度的 line：SVG 的 butt linecap 对零长度子路径不渲染，方波的平顶、
 * 平底以及任何相邻样本相同的列都会消失，而 C 每列至少画一个像素。
 */
export function scopeChannelPath(geom, channel) {
  const values = geom.samples[channel]
  if (!geom.valid || !values) return ''
  const lw = geom.lineWidths[channel] || 1
  const lwLo = Math.trunc((lw - 1) / 2)
  const lwHi = Math.trunc(lw / 2)
  const parts = []
  let prevY = scopeMapY(values[0], geom)
  for (let i = 0; i < values.length; i++) {
    const y = scopeMapY(values[i], geom)
    let lo = Math.min(y, prevY) - lwLo
    let hi = Math.max(y, prevY) + lwHi
    prevY = y
    // 跨度整体落在绘图区之外时 C 会跳过这一列，且仍推进 prev_y
    if (hi < geom.plotTop || lo > geom.plotBottom) continue
    lo = Math.max(lo, geom.plotTop)
    hi = Math.min(hi, geom.plotBottom)
    // 像素格 [x, x+1] × [lo, hi+1]，闭区间覆盖 lo..hi 共 hi-lo+1 行
    const x = geom.plotLeft + i
    parts.push(`M${x} ${lo}h1v${hi - lo + 1}h-1z`)
  }
  return parts.join('')
}

/* ---------------- 条形码（Code 128）编码与几何 ---------------- */

/** 与 sgl_barcode_set_text() 一致：按 UTF-8 字节截断，不做字符级裁剪。 */
export function barcodePayload(widget) {
  const bytes = utf8Bytes(widget?.text ?? '').slice(0, BARCODE_TEXT_MAX_LEN)
  return { bytes, text: bytes.map((byte) => String.fromCharCode(byte)).join('') }
}

/** 偶数位纯数字，Code 128 C 才能把两个字符压进一个码字。 */
function barcodeIsCodeCFriendly(bytes) {
  if (!bytes.length || (bytes.length & 1)) return false
  return bytes.every((byte) => byte >= 0x30 && byte <= 0x39)
}

/** Code 128 B 覆盖 ASCII 32..127，与 sgl_barcode.c 的边界完全对齐。 */
function barcodeIsCodeBFriendly(bytes) {
  if (!bytes.length) return false
  return bytes.every((byte) => byte >= 0x20 && byte <= 0x7f)
}

export function barcodeTypeMacro(type) {
  return BARCODE_TYPE_OPTIONS.find((item) => item.value === type)?.macro || BARCODE_TYPE_OPTIONS[0].macro
}

export function barcodeAlignMacro(align) {
  return BARCODE_ALIGN_OPTIONS.find((item) => item.value === align)?.macro || BARCODE_ALIGN_OPTIONS[0].macro
}

/**
 * 逐字节复刻 sgl_barcode.c 的 barcode_encode()：码制选择、起始码、校验码、
 * 静区与总模块数都与 C 共用同一套整数运算，供画布和 C 探针逐点对拍。
 */
export function barcodeEncode(widget) {
  const { bytes, text } = barcodePayload(widget)
  const type = BARCODE_TYPE_OPTIONS.some((item) => item.value === widget?.codeSet) ? widget.codeSet : 'auto'
  const quiet = clampInt(widget?.quietZone ?? 10, 0, 255, 10)
  const invalid = { valid: false, values: [], symNum: 0, modules: 0, text, bytes, type, quiet }
  if (!bytes.length) return invalid

  const useC = type !== 'b' && barcodeIsCodeCFriendly(bytes)
  let values
  if (useC) {
    values = [105]
    for (let i = 0; i < bytes.length; i += 2) {
      values.push((bytes[i] - 0x30) * 10 + (bytes[i + 1] - 0x30))
    }
  } else {
    if (!barcodeIsCodeBFriendly(bytes)) return invalid
    values = [104]
    bytes.forEach((byte) => values.push(byte - 0x20))
  }

  let sum = values[0]
  for (let i = 1; i < values.length; i++) sum += i * values[i]
  values.push(sum % 103)

  return {
    valid: true,
    values,
    symNum: values.length,
    modules: values.length * 11 + 13 + quiet * 2,
    text,
    bytes,
    type,
    quiet,
  }
}

/**
 * 复刻 sgl_barcode_construct_cb() 的静态首帧布局：背景、静区、条带、可读文字。
 * module_px=0 时模块宽度按控件宽度自适应并受 moduleMax 限制；显式宽度仍会
 * 在放不下时逐像素收窄，保证画布与仿真不会出现被裁掉的条带。
 */
export function barcodeGeometry(widget, fonts = []) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const encoded = barcodeEncode(widget)
  const fontH = menuFontHeight(widget, fonts)
  const advance = menuFontAdvance(widget, fonts)
  const radius = clampScopeRadius(widget?.radius, w, h)
  const alpha = clampInt(widget?.alpha, 0, 255, 255)
  const bgColor = widget?.bgColor || '#ffffff'
  const barColor = widget?.barColor || '#000000'
  const showText = !!widget?.showText

  // SGL_BARCODE_TEXT_GAP = 2
  const textH = showText ? fontH + 2 : 0
  const requestedBarHeight = clampInt(widget?.barHeight ?? 0, 0, 65535, 0)
  const availableH = h - textH
  let barHeight = requestedBarHeight ? Math.min(requestedBarHeight, availableH) : availableH
  if (barHeight < 1) barHeight = 0

  const valid = encoded.valid && barHeight > 0
  let module = 0
  let symbolWidth = 0
  let x = 0
  const bars = []

  if (valid) {
    module = clampInt(widget?.moduleWidth ?? 0, 0, 255, 0)
    if (!module) {
      module = Math.trunc(w / encoded.modules)
      const moduleMax = clampInt(widget?.moduleMax ?? 3, 1, 255, 3)
      if (module > moduleMax) module = moduleMax
    }
    while (module > 1 && module * encoded.modules > w) module--
    if (module < 1) module = 1

    symbolWidth = module * encoded.modules
    if (symbolWidth > w) symbolWidth = w
    const align = BARCODE_ALIGN_OPTIONS.some((item) => item.value === widget?.align) ? widget.align : 'center'
    if (align === 'left') x = 0
    else if (align === 'right') x = w - symbolWidth
    else x = Math.trunc((w - symbolWidth) / 2)

    let cursor = x + module * encoded.quiet
    const patterns = encoded.values
      .map((value) => CODE128_PATTERNS.slice(value * 6, value * 6 + 6))
      .concat(CODE128_STOP_PATTERN)
    patterns.forEach((pattern, symbol) => {
      for (let element = 0; element < pattern.length; element++) {
        const barW = Number(pattern[element]) * module
        if ((element & 1) === 0) {
          bars.push({ x: cursor, y: 0, w: barW, h: barHeight, symbol, element })
        }
        cursor += barW
      }
    })
  }

  const textW = encoded.bytes.length * advance
  let textX = x + Math.trunc((symbolWidth - textW) / 2)
  if (textX < 0) textX = 0
  if (textX + textW > w) textX = w - textW

  return {
    w, h, radius, alpha, bgColor, barColor, showText,
    encoded, valid,
    fontH, advance,
    textH, barHeight,
    module, symbolWidth, x,
    quietPx: module * encoded.quiet,
    bars,
    text: encoded.text,
    textX,
    // y2 = bar_top + bar_height - 1，再 +1 + SGL_BARCODE_TEXT_GAP
    textY: barHeight + 2,
    textVisible: valid && showText,
  }
}

/* ---------------- 表格（Table）数据与几何 ---------------- */

/** sgl_color_invert() 在 RGB565 下的逐通道实现，用于选中文字与滚动条颜色。 */
function sglColorInvert565(hex) {
  const { r, g, b } = hexToRgb(hex)
  const packed = (((r >> 3) ^ 0x1f) << 11) | (((g >> 2) ^ 0x3f) << 5) | ((b >> 3) ^ 0x1f)
  return '#' + [
    ((packed >> 11) & 0x1f) << 3,
    ((packed >> 5) & 0x3f) << 2,
    (packed & 0x1f) << 3,
  ].map((v) => v.toString(16).padStart(2, '0')).join('')
}

/**
 * 把工程里的二位数组归一成 SGL 需要的行主序单元格。
 * 列数钳到 SGL_TABLE_COL_MAX，缺项补空串，避免 C 数组越界。
 */
export function normalizeTableData(widget) {
  const cols = clampInt(widget?.cols, 1, TABLE_COL_MAX, 3)
  const rawRows = Array.isArray(widget?.cells) ? widget.cells : []
  const cells = rawRows.map((row) => {
    const source = Array.isArray(row) ? row : []
    return Array.from({ length: cols }, (_, col) => String(source[col] ?? ''))
  })
  if (!cells.length) cells.push(Array.from({ length: cols }, () => ''))
  const colWidths = Array.from({ length: cols }, (_, col) =>
    clampInt(widget?.colWidths?.[col], 0, 65535, 0))
  const colAligns = Array.from({ length: cols }, (_, col) =>
    TABLE_ALIGN_OPTIONS.some((item) => item.value === widget?.colAligns?.[col])
      ? widget.colAligns[col]
      : 'left')
  return { cells, rows: cells.length, cols, colWidths, colAligns }
}

/** 默认色按 sgl_table_create() 的混色规则推导，显式导出避免库默认值变化后失配。 */
export function tableColors(widget) {
  const bgColor = widget?.bgColor || '#ffffff'
  const borderColor = widget?.borderColor || '#000000'
  const lineColor = widget?.lineColor || sglColorMixer565('#000000', '#ffffff', 128)
  const textColor = widget?.textColor || '#000000'
  return {
    bgColor,
    borderColor,
    lineColor,
    headerColor: widget?.headerColor || sglColorMixer565('#000000', '#ffffff', 48),
    textColor,
    selColor: widget?.selColor || sglColorMixer565('#ffffff', '#000000', 128),
    selTextColor: widget?.selTextColor || sglColorInvert565(textColor),
    zebraColor: sglColorMixer565(lineColor, bgColor, TABLE_ZEBRA_MIX),
    scrollColor: sglColorInvert565(bgColor),
  }
}

export function tableColumnEdges(width, data) {
  let fixed = 0
  let autoNum = 0
  for (let col = 0; col < data.cols; col++) {
    if (data.colWidths[col]) fixed += data.colWidths[col]
    else autoNum++
  }
  const autoW = autoNum ? Math.max(1, Math.floor((width - fixed) / autoNum)) : 0
  const edges = [0]
  let x = 0
  for (let col = 0; col < data.cols; col++) {
    x += data.colWidths[col] || autoW
    edges.push(x)
  }
  if (x <= width) edges[data.cols] = width
  return edges
}

/**
 * 复刻 sgl_table_construct_cb() 的静态首帧：边框内区域、表头、斑马纹、选中行、
 * 网格线、单元格文字裁剪以及 sgl_scroll_draw_bar() 的滚动条。
 */
export function tableGeometry(widget, fonts = []) {
  const data = normalizeTableData(widget)
  const colors = tableColors(widget)
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const radius = clampInt(widget?.radius, 0, 64, 0)
  const border = clampInt(widget?.borderWidth, 0, 16, 1)
  const alpha = clampInt(widget?.alpha, 0, 255, 255)
  const fontH = menuFontHeight(widget, fonts)
  const rowH = clampInt(widget?.rowHeight, 0, 4095, 0) || fontH + 2 * TABLE_ROW_PAD
  const header = !!widget?.header
  const zebra = !!widget?.zebra
  const firstRow = header ? 1 : 0

  const inner = {
    x: border,
    y: border,
    w: Math.max(0, w - 2 * border),
    h: Math.max(0, h - 2 * border),
  }
  inner.x2 = inner.x + inner.w - 1
  inner.y2 = inner.y + inner.h - 1
  const headerH = header ? rowH : 0
  const viewY1 = inner.y + headerH
  const viewY2 = inner.y2
  const viewH = Math.max(0, viewY2 - viewY1 + 1)
  const maxScroll = Math.max(0, (data.rows - firstRow) * rowH - viewH)

  let selRow = clampInt(widget?.selRow, -1, data.rows - 1, -1)
  if (header && selRow === 0) selRow = -1 // sgl_table_set_header 会清除表头选中
  let offset = 0
  if (selRow >= 0) {
    // sgl_table_set_selected_row() 的 table_ensure_visible() 最小滚动量
    const top = (selRow - firstRow) * rowH
    const bottom = top + rowH
    if (top < offset) offset = top
    else if (bottom > offset + viewH) offset = bottom - viewH
    offset = Math.max(0, Math.min(offset, maxScroll))
  }
  const startRow = firstRow + Math.floor(offset / rowH)
  const startY = viewY1 - (offset % rowH)

  const edges = tableColumnEdges(inner.w, data)
  const lineW = clampInt(widget?.lineWidth, 0, 16, 1)
  const pad = clampInt(widget?.pad, 0, 255, TABLE_CELL_PAD)

  const rowBoxes = []
  for (let row = startRow, y = startY; row < data.rows && y < viewY2; row++, y += rowH) {
    rowBoxes.push({
      row,
      x: inner.x,
      y,
      w: inner.w,
      h: rowH,
      selected: row === selRow,
      zebra: zebra && ((row - firstRow) & 1) !== 0,
    })
  }

  const vLines = []
  if (lineW) {
    for (let col = 1; col < data.cols; col++) {
      vLines.push({
        x: inner.x + edges[col] - Math.floor(lineW / 2),
        y: inner.y,
        w: lineW,
        h: Math.max(0, inner.h),
      })
    }
  }
  const hLines = []
  if (lineW) {
    for (let row = firstRow, y = startY; row <= data.rows && y < viewY2; row++, y += rowH) {
      if (y >= viewY1) hLines.push({ x: inner.x, y, w: inner.w, h: lineW })
    }
  }

  const cells = []
  const pushCells = (row, y, height, textColor, yMin) => {
    for (let col = 0; col < data.cols; col++) {
      const text = data.cells[row][col]
      if (!text) continue
      const cellX = inner.x + edges[col]
      const cellW = edges[col + 1] - edges[col]
      if (cellW <= 0) continue
      const textW = menuTextWidth(text, widget, fonts)
      let x
      if (data.colAligns[col] === 'right') x = cellX + cellW - pad - textW
      else if (data.colAligns[col] === 'center') x = cellX + Math.floor((cellW - textW) / 2)
      else x = cellX + pad
      const clipY = Math.max(y, yMin)
      const clipBottom = y + height - 1
      if (clipY > clipBottom) continue
      cells.push({
        index: cells.length,
        text,
        x,
        y: y + Math.floor((height - fontH) / 2),
        color: textColor,
        clip: { x: cellX, y: clipY, w: cellW, h: clipBottom - clipY + 1 },
      })
    }
  }
  for (const row of rowBoxes) {
    pushCells(row.row, row.y, row.h, row.selected ? colors.selTextColor : colors.textColor, viewY1)
  }
  if (headerH) pushCells(0, inner.y, headerH, colors.textColor, inner.y)

  let scrollbar = null
  if (maxScroll > 0) {
    let vMargin = border + 1
    if (vMargin * 2 >= viewH) vMargin = Math.floor(viewH / 2) - 1
    if (vMargin < 1) vMargin = 1
    let thumbH = Math.floor((viewH * viewH) / (viewH + maxScroll))
    if (thumbH < 8) thumbH = 8
    if (thumbH > viewH - 2 * vMargin) thumbH = viewH - 2 * vMargin
    if (thumbH < 1) thumbH = 1
    let thumbY = viewY1 + vMargin + Math.floor((offset * (viewH - 2 * vMargin - thumbH)) / maxScroll)
    if (thumbY < viewY1 + vMargin) thumbY = viewY1 + vMargin
    if (thumbY + thumbH > viewY2 + 1 - vMargin) thumbY = viewY2 + 1 - vMargin - thumbH
    const barX2 = w - 1 - (radius >= 1 ? radius : 1)
    const barX1 = Math.max(0, barX2 - 4 + 1)
    scrollbar = {
      x: barX1,
      y: Math.max(0, thumbY),
      w: Math.max(0, barX2 - barX1 + 1),
      h: thumbH,
      radius: 2,
    }
  }

  return {
    w, h, radius, border, alpha, fontH, rowH, header, headerH, zebra,
    data, colors, inner, viewY1, viewY2, viewH, maxScroll,
    selRow, offset, edges, lineW, pad,
    rowBoxes, vLines, hLines, cells, scrollbar,
  }
}

/* ---------------- 步进器（Stepper）数值与几何 ---------------- */

/* sgl_stepper.c 的 _sp_pow10[]：定点值 = 真实值 * 10^decimals */
const STEPPER_POW10 = [1, 10, 100, 1000, 10000]

/**
 * 复刻 sgl_stepper_format()，结果最多 15 字符（s->buf[16] 还留一个 NUL）。
 * 与 C 一样先输出整数部分，再补小数位，超长时按字符截断。
 */
export function stepperFormatValue(widget) {
  const decimals = clampInt(widget?.decimals, 0, 4, 0)
  const divisor = STEPPER_POW10[decimals]
  const raw = clampInt(widget?.value, -2147483648, 2147483647, 0)
  const abs = Math.abs(raw)
  let text = raw < 0 ? '-' : ''
  text += String(Math.floor(abs / divisor))
  if (decimals > 0) text += '.' + String(abs % divisor).padStart(decimals, '0')
  return text.slice(0, 15)
}

/**
 * 复刻 sgl_stepper_construct_cb() 的静态首帧：左右按钮、加减号、居中数值与边框。
 * 按下态只在运行时出现，画布固定按未按下绘制；禁用边界按 wrap/range 推导。
 */
export function stepperGeometry(widget, fonts = []) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const radius = clampInt(widget?.radius, 0, 255, 6)
  const border = clampInt(widget?.borderWidth, 0, 255, 1)
  const decimals = clampInt(widget?.decimals, 0, 4, 0)
  const step = clampInt(widget?.step, 1, 2147483647, 1)
  const wrap = !!widget?.wrap

  let minValue = clampInt(widget?.minValue, -2147483648, 2147483647, 0)
  let maxValue = clampInt(widget?.maxValue, -2147483648, 2147483647, 100)
  if (minValue > maxValue) [minValue, maxValue] = [maxValue, minValue]
  // sgl_stepper_set_value() 会按当前 range 钳位，画布必须显示钳位后的值
  const value = Math.min(maxValue, Math.max(minValue, clampInt(widget?.value, -2147483648, 2147483647, 0)))
  const decDisabled = !wrap && value <= minValue
  const incDisabled = !wrap && value >= maxValue

  const colors = {
    bgColor: widget?.bgColor || '#2e3440',
    btnColor: widget?.btnColor || '#3a4252',
    btnPressColor: widget?.btnPressColor || '#4098e7',
    textColor: widget?.textColor || '#e5e9f0',
    signColor: widget?.signColor || '#d2dae8',
    signPressColor: widget?.signPressColor || '#ffffff',
    signDisColor: widget?.signDisColor || '#5a6272',
    borderColor: widget?.borderColor || '#000000',
  }

  const btnW = Math.max(1, Math.min(h, Math.floor(w / 3)))
  const leftBtn = { x: 0, y: 0, w: btnW, h }
  const rightBtn = { x: w - btnW, y: 0, w: btnW, h }

  const signHalf = Math.max(Math.floor(h / 6), 4)
  const signThick = Math.max(Math.floor(h / 10), 2) | 1
  const signInset = Math.floor((signThick - 1) / 2)
  const cy = Math.floor(h / 2)
  const makeSign = (cx, isPlus, disabled) => {
    const color = disabled ? colors.signDisColor : colors.signColor
    return {
      cx,
      color,
      hRect: { x: cx - signHalf, y: cy - signInset, w: 2 * signHalf + 1, h: signThick, color },
      vRect: isPlus
        ? { x: cx - signInset, y: cy - signHalf, w: signThick, h: 2 * signHalf + 1, color }
        : null,
    }
  }
  const signs = {
    left: makeSign(Math.floor(btnW / 2), false, decDisabled),
    right: makeSign(w - Math.floor(btnW / 2), true, incDisabled),
  }

  const fontH = menuFontHeight(widget, fonts)
  const text = stepperFormatValue({ ...widget, value })
  const textW = menuTextWidth(text, widget, fonts)
  const textX = btnW + Math.floor((w - 2 * btnW - textW) / 2)
  const textY = Math.floor((h - fontH) / 2)
  const textClip = { x: btnW, y: 0, w: Math.max(0, w - 2 * btnW + 2), h }

  return {
    w, h, radius, border, colors, value, minValue, maxValue, step, decimals, wrap,
    decDisabled, incDisabled, btnW, leftBtn, rightBtn, signs,
    fontH, text, textW, textX, textY, textClip,
  }
}

/* ---------------- 下拉框（Dropdown）选项与几何 ---------------- */

/**
 * 复刻 sgl_separated_option_get_count()：'\n' 分隔，末尾换行不产生额外空项。
 * 空字符串没有选项；"\n" 只有一个空选项。
 */
export function dropdownOptions(text) {
  const raw = String(text ?? '')
  if (!raw) return []
  const parts = raw.split('\n')
  if (parts.length > 1 && parts[parts.length - 1] === '') parts.pop()
  return parts
}

/** sgl_dropdown_construct_cb() 用 text_buf[128] 按字节截断选项文本。 */
export function dropdownClipText(text) {
  const bytes = utf8Bytes(text)
  if (bytes.length <= DROPDOWN_TEXT_BUF_BYTES) return String(text ?? '')
  return new TextDecoder().decode(new Uint8Array(bytes.slice(0, DROPDOWN_TEXT_BUF_BYTES)))
}

/** 复刻 sgl_dropdown_set_border_width() -> sgl_obj_set_border_width() 的 min3 钳位。 */
function dropdownBorder(widget, w, h) {
  return Math.max(0, Math.min(clampInt(widget?.borderWidth, 0, 16, 1), Math.floor(w / 2), Math.floor(h / 2)))
}

/** 复刻 sgl_dropdown_set_radius() -> sgl_obj_set_radius() 的收敛。 */
function dropdownRadius(widget, w, h) {
  const dMin = Math.min(w, h)
  let radius = clampInt(widget?.radius, 0, 64, 4)
  if (radius >= Math.floor(dMin / 2)) {
    radius = dMin % 2 ? Math.floor(dMin / 2) : Math.floor((dMin - 1) / 2)
  }
  return Math.max(0, radius) & 0xfff
}

/**
 * 复刻 sgl_dropdown_construct_cb(SGL_EVENT_DRAW_MAIN) 的静态首帧：
 * 收起态只画标题栏背景、选中项文字与 V 形箭头；展开态在 option_h+1 处
 * 追加列表背景、逐行文字、选中项高亮与 sgl_scroll_draw_bar() 滚动条。
 * is_open 由新增的 sgl_dropdown_set_open() 下发，画布与仿真首帧一致。
 */
export function dropdownGeometry(widget, fonts = []) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const fontH = menuFontHeight(widget, fonts)
  const itemH = fontH + 2 * DROPDOWN_OPTION_SPACE
  const itemPad = Math.max(dropdownRadius(widget, w, h), dropdownBorder(widget, w, h) + DROPDOWN_OPTION_PAD)
  const radius = dropdownRadius(widget, w, h)
  const border = dropdownBorder(widget, w, h)
  const alpha = clampInt(widget?.alpha, 0, 255, 255)
  const isOpen = !!widget?.isOpen

  const rawOptions = dropdownOptions(widget?.options)
  const options = rawOptions.map(dropdownClipText)
  const itemNum = options.length
  const selected = itemNum ? Math.min(itemNum - 1, Math.max(0, clampInt(widget?.selected, 0, 255, 0))) : -1
  const visibleRows = clampInt(widget?.visibleRows, 1, 32, 4)
  const visibleItems = Math.min(itemNum, visibleRows)
  const listH = itemH * visibleItems
  // option_h 在底层是 uint8_t，set_open() 对超高标题栏钳到 255，画布必须同步
  const optionH = Math.min(h, 255)
  const expandedH = isOpen ? optionH + 1 + listH : optionH

  const colors = {
    bgColor: widget?.bgColor || '#ffffff',
    textColor: widget?.textColor || '#000000',
    borderColor: widget?.borderColor || '#000000',
    selColor: widget?.selColor || sglColorMixer565('#ffffff', '#000000', 128),
    scrollColor: sglColorInvert565(widget?.bgColor || '#ffffff'),
  }

  // 标题栏：bg_coords.y2 = y1 + option_h - 1
  const header = { x: 0, y: 0, w, h: optionH }
  const textPosY = Math.trunc((optionH - fontH + 1) / 2)
  const headerText = selected >= 0
    ? { text: options[selected], x: itemPad, y: textPosY }
    : null

  // V 形箭头：icon_h = option_h/3，size = icon_h - 1
  const iconH = Math.trunc(optionH / 3)
  const iconW = 2 * (iconH - 1)
  const size = iconH - 1
  const ix = (w - 1) - iconW - radius - border - 2
  const iy = Math.trunc((optionH - iconH + 1) / 2) + (isOpen ? 2 : 0)
  const chevron = size > 0 ? {
    path: `M${ix} ${iy}L${ix + size} ${iy + size}L${ix + 2 * size} ${iy}`,
    lineWidth: Math.max(2, Math.trunc(iconH / 8)),
  } : null

  const list = { x: 0, y1: optionH + 1, y2: optionH + 1 + listH - 1, w, h: listH }
  const rows = []
  let scrollbar = null
  if (isOpen && visibleItems > 0) {
    const bgArea = { x1: 0, x2: w - 1, y1: Math.max(list.y1, 0), y2: Math.min(list.y2, optionH + listH) }
    let drawTextY = list.y1 + DROPDOWN_OPTION_SPACE // sc.offset == 0
    for (let index = 0; index < itemNum; index++) {
      if (drawTextY >= bgArea.y2) break
      const select = {
        x1: border,
        x2: (w - 1) - border,
        y1: drawTextY - DROPDOWN_OPTION_SPACE + 1,
        y2: drawTextY - DROPDOWN_OPTION_SPACE + 1 + itemH - 1,
      }
      let highlight = null
      if (index === selected) {
        if (select.y1 >= list.y1 + radius && select.y2 <= list.y2 - radius) {
          highlight = { clip: bgArea, rect: select, radius: 0 }
        } else if (select.y1 <= list.y1 + radius) {
          highlight = {
            clip: select,
            rect: { x1: select.x1, x2: select.x2, y1: list.y1 + border, y2: select.y1 + itemH + radius + 1 },
            radius,
          }
        } else if (select.y2 >= list.y2 - radius) {
          highlight = {
            clip: select,
            rect: { x1: select.x1, x2: select.x2, y1: select.y1 - itemH - radius - 1, y2: list.y2 - border },
            radius,
          }
        }
      }
      rows.push({ index, text: options[index], x: itemPad, y: drawTextY, selected: index === selected, highlight })
      drawTextY += itemH
    }

    // sgl_scroll_draw_bar(surf, obj, &sc, max_scroll, &bg_coords, invert(bg_color))
    const maxScroll = Math.max(0, itemNum * itemH - listH)
    if (maxScroll > 0) {
      const viewportH = list.y2 - list.y1 + 1
      let vMargin = border + 1
      if (vMargin * 2 >= viewportH) vMargin = Math.floor(viewportH / 2) - 1
      if (vMargin < 1) vMargin = 1
      let thumbH = Math.floor((viewportH * viewportH) / (viewportH + maxScroll))
      if (thumbH < 8) thumbH = 8
      if (thumbH > viewportH - 2 * vMargin) thumbH = viewportH - 2 * vMargin
      if (thumbH < 1) thumbH = 1
      let thumbY = list.y1 + vMargin
      if (thumbY < list.y1 + vMargin) thumbY = list.y1 + vMargin
      if (thumbY + thumbH > list.y2 + 1 - vMargin) thumbY = list.y2 + 1 - vMargin - thumbH
      const barX2 = (w - 1) - (radius >= 1 ? radius : 1)
      const barX1 = Math.max(0, barX2 - 4 + 1)
      // sgl_scroll_reset() 把 bar_alpha 设为 128
      scrollbar = { x: barX1, y: thumbY, w: Math.max(0, barX2 - barX1 + 1), h: thumbH, radius: 2, alpha: 128 }
    }
  }

  return {
    w, h, optionH, expandedH, fontH, itemH, itemPad, radius, border, alpha,
    isOpen, options, itemNum, selected, visibleRows, visibleItems, listH,
    colors, header, headerText, textPosY, chevron, list, rows, scrollbar,
  }
}

/**
 * 标签页标题：'\n' 分隔，末尾换行不产生额外空项；底层 SGL_TABVIEW_TAB_MAX
 * 限制最多 8 个页签，超出的直接截断（add_tab() 会返回 NULL）。
 */
export function tabviewTabs(text) {
  const raw = String(text ?? '')
  if (!raw) return []
  const parts = raw.split('\n')
  if (parts.length > 1 && parts[parts.length - 1] === '') parts.pop()
  return parts.slice(0, TABVIEW_TAB_MAX)
}

/** sgl_tabview_set_radius() 走的是通用 sgl_obj_set_radius() 钳位，随后写回 bg.radius。 */
function tabviewRadius(widget, w, h) {
  return dropdownRadius(widget, w, h)
}

/**
 * 逐像素复刻 sgl_tabview_construct_cb(SGL_EVENT_DRAW_MAIN) 的静态首帧：
 *   1. sgl_draw_rect() 画整个背景 + 边框；
 *   2. 每个页签按 tab_coords() 等分标签栏，居中画标题（SGL_ALIGN_CENTER）；
 *   3. i>0 时画 1px 竖向分隔线；当前页签在 cell.y2-2 处画 3px 指示条；
 *   4. 标签栏底部 bar.y2 画 1px 基线。
 * 注意底层只把 tab_color / tab_active_color / bar.color 算出来用于按下反馈，
 * 静态首帧并不填充按钮底色，因此设计器同样不画色块，也不导出这几个 setter。
 */
export function tabviewGeometry(widget, fonts = []) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const fontH = menuFontHeight(widget, fonts)
  const barHeightRaw = clampInt(widget?.barHeight, 0, 255, 0)
  // bar_height 是 uint8_t：0 表示自动 (font_h + 12)，转换按字节回绕
  const barH = barHeightRaw || ((fontH + TABVIEW_BAR_AUTO_PAD) & 0xff)
  // tv->bg.border 是 setter 直传的原值；obj->border 才是 sgl_obj_set_border_width
  // 按当前尺寸 min3 钳位后的值，标签栏几何用的是后者
  const bgBorder = clampInt(widget?.borderWidth, 0, 16, 2)
  const border = Math.max(0, Math.min(bgBorder, Math.floor(w / 2), Math.floor(h / 2)))
  const radius = tabviewRadius(widget, w, h)
  const alpha = clampInt(widget?.alpha, 0, 255, 255)

  const tabs = tabviewTabs(widget?.tabs)
  const tabCount = tabs.length
  const rawActive = clampInt(widget?.active, 0, 255, 0)
  // sgl_tabview_set_active() 对越界索引直接 return，active 保持 create 的 0
  const active = rawActive >= 0 && rawActive < tabCount ? rawActive : 0

  const colors = {
    bgColor: widget?.bgColor || '#ffffff',
    borderColor: widget?.borderColor || '#000000',
    textColor: widget?.textColor || '#000000',
    textActiveColor: widget?.textActiveColor || '#000000',
  }

  // sgl_draw_rect(): 填充区按 desc->border 内缩，圆角半径 = radius - border
  const bg = {
    x: bgBorder,
    y: bgBorder,
    w: Math.max(0, w - 2 * bgBorder),
    h: Math.max(0, h - 2 * bgBorder),
    radius: Math.max(0, radius - bgBorder),
  }
  const frame = {
    x: bgBorder / 2,
    y: bgBorder / 2,
    w: Math.max(0, w - bgBorder),
    h: Math.max(0, h - bgBorder),
    radius,
    width: bgBorder,
  }

  // sgl_tabview_bar_coords(): 局部坐标下 obj->coords = (0,0)-(w-1,h-1)
  const bar = {
    x1: border,
    x2: w - 1 - border,
    y1: border,
    y2: border + barH - 1,
  }
  const barW = bar.x2 - bar.x1 + 1
  const barPxH = bar.y2 - bar.y1 + 1
  const cellW = tabCount > 0 ? Math.trunc(barW / tabCount) : 0

  const cells = tabs.map((text, index) => {
    const x1 = bar.x1 + cellW * index
    const x2 = index === tabCount - 1 ? bar.x2 : x1 + cellW - 1
    const cw = x2 - x1 + 1
    const textW = menuTextWidth(text, widget, fonts)
    // sgl_get_align_pos(SGL_ALIGN_CENTER)：C 的整数除法向零截断
    const textX = x1 + Math.trunc((cw - textW) / 2)
    const textY = bar.y1 + Math.trunc((barPxH - fontH) / 2)
    return {
      index,
      text,
      x1, x2, y1: bar.y1, y2: bar.y2, w: cw, h: barPxH,
      textX, textY, textW,
      active: index === active,
      separator: index > 0 ? { x: x1, y: bar.y1, w: 1, h: barPxH } : null,
      // sgl_draw_fill_hline(y=cell.y2-2, width=3) => y1=y-1, y2=y+1
      indicator: index === active
        ? { x: Math.min(x1, x2), y: bar.y2 - 3, w: Math.abs(x2 - x1) + 1, h: 3 }
        : null,
    }
  })

  const baseline = tabCount > 0
    ? { x: Math.min(bar.x1, bar.x2), y: bar.y2, w: Math.abs(barW), h: 1 }
    : null

  return {
    w, h, fontH, barHeightRaw, barH, barW, barPxH, cellW,
    bgBorder, border, radius, alpha,
    tabs, tabCount, active, colors,
    bg, frame, bar, cells, baseline,
  }
}

/**
 * 复刻 sgl_menu_draw_page() 的静态首帧布局：标题栏、卡片列表、右侧箭头、
 * 右下角 Exit 与右上角 n/m 页码。选中项固定为第 0 项，和 sgl_menu_create()
 * 初始化 stack[0].selected = 0、sc.offset = 0 完全一致。
 */
export function menuGeometry(widget, fonts = [], icons = {}) {
  const w = Math.max(1, Math.round(Number(widget?.w) || 1))
  const h = Math.max(1, Math.round(Number(widget?.h) || 1))
  const fontH = menuFontHeight(widget, fonts)
  const titleH = fontH + 6
  const softH = fontH + 4
  const itemH = fontH + 12

  const minDim = Math.min(w, h)
  let outerRadius = clampInt(widget?.radius, 0, 4095, 0)
  if (outerRadius >= minDim / 2) outerRadius = (minDim % 2) ? Math.floor(minDim / 2) : Math.floor((minDim - 1) / 2)
  const cardRadius = Math.min(
    clampInt(widget?.cardRadius, 0, 32767, 4),
    Math.max(0, Math.floor((itemH - 4) / 2)),
  )

  const pages = menuPages(widget)
  const items = pages[0].items
  const listTop = titleH
  const listBottom = h - softH
  const viewH = listBottom - listTop
  const maxScroll = Math.max(0, items.length * itemH - viewH)
  const rows = []
  for (let i = 0; i < items.length; i++) {
    const y = listTop + i * itemH
    if (y >= listBottom) break
    const cardY = y + 2
    const cardBottom = y + itemH - 3
    const aw = Math.floor((fontH - 1) / 2)
    const ax = w - 1 - 6 - 6 - aw
    const cy = y + 6 + Math.floor(fontH / 2)
    const cardH = cardBottom - cardY + 1
    const iconAsset = items[i].iconId && icons ? icons[items[i].iconId] : null
    let textX = 6 + cardRadius
    let icon = null
    if (iconAsset && iconAsset.url && Number(iconAsset.width) > 0 && Number(iconAsset.height) > 0) {
      const iconW = Math.round(Number(iconAsset.width))
      const iconH = Math.round(Number(iconAsset.height))
      icon = {
        x: textX,
        y: cardY + Math.trunc((cardH - iconH) / 2),
        w: iconW,
        h: iconH,
        url: iconAsset.url,
      }
      textX += iconW + MENU_ICON_PAD
    }
    rows.push({
      index: i,
      item: items[i],
      selected: i === 0,
      y,
      card: { x: 6, y: cardY, w: Math.max(1, w - 12), h: cardH, radius: cardRadius },
      textX,
      textY: y + 6,
      icon,
      arrow: items[i].type === 'submenu'
        ? { x: ax, y: cy - aw, size: aw }
        : null,
    })
  }

  const counter = items.length ? `1/${items.length}` : ''
  const rightText = 'Exit'
  let scrollbar = null
  if (maxScroll > 0) {
    let vMargin = 1 // obj->border 默认为 0
    if (vMargin * 2 >= viewH) vMargin = Math.floor(viewH / 2) - 1
    if (vMargin < 1) vMargin = 1
    let thumbH = Math.floor((viewH * viewH) / (viewH + maxScroll))
    if (thumbH < 8) thumbH = 8
    if (thumbH > viewH - 2 * vMargin) thumbH = viewH - 2 * vMargin
    if (thumbH < 1) thumbH = 1
    const barX2 = w - 1 - (outerRadius >= 1 ? outerRadius : 1)
    const barX1 = Math.max(0, barX2 - 4 + 1)
    scrollbar = { x: barX1, y: listTop + vMargin, w: barX2 - barX1 + 1, h: thumbH, radius: 2 }
  }

  return {
    w, h, fontH, titleH, softH, itemH,
    listTop, listBottom, maxScroll,
    outerRadius, cardRadius,
    cardBorderWidth: clampInt(widget?.cardBorderWidth, 0, 255, 2),
    alpha: clampInt(widget?.alpha, 0, 255, 255),
    pageTitle: pages[0].title,
    counter,
    counterX: w - 1 - 6 - menuTextWidth(counter, widget, fonts),
    softY: h - softH + 2,
    rightText,
    rightX: w - 1 - 6 - menuTextWidth(rightText, widget, fonts),
    rows,
    scrollbar,
    ...menuColors(widget),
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

const TEXT_WIDGET_TYPES = new Set(['label', 'button', 'checkbox', 'textbox', 'roller', 'menu', 'calendar', 'barcode', 'table', 'stepper', 'dropdown', 'tabview'])

/**
 * 收集界面中实际使用的内置点阵字体。
 * 这些字体由 sgl_src/fonts/*.c 提供，必须在 sgl_config.h 里打开对应的
 * CONFIG_SGL_FONT_* 宏，否则生成代码引用字体符号时会编译/链接失败。
 */
export function collectBuiltinFonts(project) {
  const used = new Set()
  for (const widget of project?.widgets || []) {
    if (widget.hidden || isIconWidget(widget)) continue
    if (!TEXT_WIDGET_TYPES.has(widget.type)) continue
    if (BUILTIN_FONT_KEYS.includes(widget.font)) used.add(widget.font)
  }
  return [...used]
}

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
      // 滚轮显示逐行选项；菜单还有页面标题、菜单项和运行时生成的页码/软键文字；
      // 日历的标题、星期名与日期数字都是运行时生成，需预先收集字符集
      let text
      if (widget.type === 'roller') text = String(widget.options || '')
      else if (widget.type === 'barcode') text = String(widget.text || '')
      else if (widget.type === 'table') text = normalizeTableData(widget).cells.flat().join('')
      else if (widget.type === 'stepper') text = stepperFormatValue(widget)
      else if (widget.type === 'dropdown') text = dropdownOptions(widget.options).join('')
      else if (widget.type === 'tabview') text = tabviewTabs(widget.tabs).join('')
      else if (widget.type === 'calendar') {
        text = CALENDAR_WEEK_NAMES.join('') + '0123456789-'
      } else if (widget.type === 'menu') {
        text = menuPages(widget)
          .flatMap((page) => [page.title, ...page.items.map((item) => item.text)])
          .concat(['Select', 'Exit', 'Back', '0123456789/'])
          .join('')
      } else text = String(widget.text || '')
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
