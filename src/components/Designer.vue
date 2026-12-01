<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { open, save } from '@tauri-apps/plugin-dialog'
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs'
import SglConfigDialog from './SglConfigDialog.vue'
import {
  WIDGET_DEFS,
  PALETTE,
  FONT_OPTIONS,
  SCREEN_PRESETS,
  createWidget,
  createProject,
  generateC,
  collectIconGroups,
  collectUiFontGroups,
  collectBuiltinFonts,
  syncAllWidgetParents,
  collectChildWidgets,
  isWidgetDescendant,
  widgetClipInsets,
  isIconWidget,
  isCircularWidget,
  normalizeCircularSize,
  circularResizeBox,
  iconFontSize,
  iconWidgetChar,
  iconWidgetColor,
  SGL_FONT_HEIGHTS,
  checkboxMarkGeometry,
  ringGeometry,
  rollerGeometry,
  arcGeometry,
  sliderGeometry,
  progressGeometry,
  barGeometry,
  switchGeometry,
  switchMaxMargin,
  clampSwitchMargin,
  normalizeSwitchMargin,
  scopeGeometry,
  scopeChannelPath,
  barcodeGeometry,
  menuPages,
  menuGeometry,
  menuFontHeight,
  createMenuPages,
  MENU_MAX_PAGES,
  calendarGeometry,
  TABLE_COL_MAX,
  TABLE_ALIGN_OPTIONS,
  normalizeTableData,
  tableGeometry,
  stepperGeometry,
  dropdownGeometry,
  tabviewGeometry,
  tabviewTabs,
  tabviewPageCount,
  tabviewActivePage,
  TABVIEW_TAB_MAX,
} from '../utils/sglDesigner'
import { createConfigItems, buildConfigHeader, enableBuiltinFontMacros } from '../utils/sglConfig'
import { normalizeImageFile } from '../utils/iconFile'
import { encodeIconBitmap, decodeIconBitmap } from '../utils/iconPixmap'
import {
  backgroundTargetSize,
  adaptBackgroundRgba,
  normalizeBgFitMode,
  rgbaToRgb565,
  rgb565ToBase64,
  base64ToRgb565,
  rgb565ToPreviewDataUrl,
  normalizeBackgroundAsset,
} from '../utils/backgroundImage'

const STORAGE_KEY = 'sglDesignerProject'
const GRID_STORAGE_KEY = 'sglDesignerGridSize'
const GRID_SNAP_STORAGE_KEY = 'sglDesignerGridSnap'
const BOTTOM_HEIGHT_STORAGE_KEY = 'sglDesignerBottomHeight'
const CUSTOM_ICON_FONTS_KEY = 'sglDesignerCustomIconFonts'
const BG_STORAGE_KEY = 'sglDesignerBackgroundAsset'

const project = reactive(createProject())
const canvasRef = ref(null)
const viewportRef = ref(null)
const viewport = reactive({ w: 900, h: 600 })
const selectedId = ref(null)
const selectedIds = ref([])
const zoomMode = ref('1')
const gridEnabled = ref(true)
const gridSnap = ref(true)
const gridSize = ref(16)
const activeTab = ref('inspect')
const bottomTab = ref('assets')
const bottomCollapsed = ref(false)
const bottomHeight = ref(150)
const bottomResizing = ref(false)
const menuOpen = ref('')
const mousePos = reactive({ x: 0, y: 0 })
const consoleLog = ref([])
const buildLogs = ref([])
const buildLogRef = ref(null)
const historySteps = ref(0)
const message = ref(null)
const busy = ref(false)
const screenPreset = ref('320x240')
const canUndo = ref(false)
const canRedo = ref(false)
const showSglConfig = ref(false)
const sglConfigDialogRef = ref(null)

/* 画布背景图片的 RGB565 像素较大，不放进 project：历史快照、自动保存只存轻量元数据。
 * 当前资源单独持久化到 BG_STORAGE_KEY，历史里按 id 从内存缓存恢复（最多保留 8 份）。 */
const BG_ASSET_CACHE_LIMIT = 8
const BG_SOURCE_CACHE_LIMIT = 3
const bgAssetCache = new Map()
const bgPreviewCache = new Map()
/* 原图 RGBA 只在内存里留几份，用于切换填充方式 / 改画布尺寸时重新高质量适配，
 * 不写进 localStorage，也不进 .sgld（那里只需要转换后的 RGB565 结果）。 */
const bgSourceCache = new Map()
let bgAsset = null
let bgRefitTimer = null
const bgPreview = ref('')
const bgBusy = ref(false)

/* 内置图标字体与图标库 */
const builtinFonts = ref([])
const iconFontFile = ref('')
const iconFontSearch = ref('')
const iconFontGlyphs = ref([])
const iconFontLoading = ref(false)
const iconGlyphLimit = ref(240)
const iconDefaultSize = ref(24)
const iconFontFamilies = reactive({})
const iconReplaceMode = ref(false)
const iconFontPending = new Set()
const iconGlyphCache = new Map()
const iconFontBytesCache = new Map()
const iconFontObjectUrls = reactive({})
const iconFontFaces = new Map()

/* 用户自己导入的图标字体：只记录本机绝对路径，刷新后依然可用。
 * file 与 path 都用绝对路径做标识，避免与内置字体的文件名冲突。 */
function fontLabelFromPath(path) {
  const base = String(path).split(/[\\/]/).pop() || String(path)
  return base.replace(/\.[^.]+$/, '') || base
}

function readCustomIconFonts() {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_ICON_FONTS_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter((item) => item && typeof item.path === 'string' && item.path.trim())
      .map((item) => ({
        file: item.path,
        path: item.path,
        name: String(item.name || fontLabelFromPath(item.path)),
        custom: true,
      }))
  } catch {
    return []
  }
}

const customIconFonts = ref(readCustomIconFonts())

function persistCustomIconFonts() {
  try {
    const list = customIconFonts.value.map((font) => ({ name: font.name, path: font.path }))
    localStorage.setItem(CUSTOM_ICON_FONTS_KEY, JSON.stringify(list))
  } catch (err) {
    console.warn('保存自定义图标字体失败', err)
  }
}

const currentCustomFont = computed(
  () => customIconFonts.value.find((font) => font.file === iconFontFile.value) || null,
)

/* 本地系统字体的画布预览：symbol -> 通过 FontFace 注册出来的 CSS family */
const uiFontFamilies = reactive({})
const uiFontPending = new Set()
const uiFontFailed = new Set()

let messageTimer = null
let saveTimer = null
let historyTimer = null
let unlistenBuild = null
let disposed = false
let bottomResizeStart = null
let history = []
let historyIndex = -1
let dragState = null
let resizeObserver = null
/* 组件库 / 资源库的指针拖拽状态（不依赖 HTML5 DnD，兼容 Tauri WebView2） */
let paletteDragState = null
let paletteGhost = null
let suppressPaletteClick = false

const VISUAL_WIDGETS = ['slider', 'progress', 'bar', 'arc', 'ring', 'scope', 'barcode', 'menu', 'calendar', 'table', 'stepper', 'dropdown', 'tabview']
const PRIMARY_WIDGETS = PALETTE.filter((type) => !VISUAL_WIDGETS.includes(type))

const generatedCode = computed(() => generateC(project))
const selectedWidget = computed(() => project.widgets.find((w) => w.id === selectedId.value) || null)

/* 选中控件挂在标签页下时，允许指定它属于哪一页；画布只显示标签页当前页上的控件 */
const selectedTabviewParent = computed(() => {
  const widget = selectedWidget.value
  if (!widget?.parentId) return null
  const parent = project.widgets.find((item) => item.id === widget.parentId)
  return parent && parent.type === 'tabview' ? parent : null
})
const selectedTabviewPages = computed(() => (selectedTabviewParent.value ? tabviewTabs(selectedTabviewParent.value.tabs) : []))

/* 可选的父控件：排除自己和自己的后代（否则会形成环），隐藏控件不参与生成也不能当父控件 */
const parentWidgetOptions = computed(() => {
  const widget = selectedWidget.value
  if (!widget) return []
  const excluded = new Set([widget.id])
  let grew = true
  while (grew) {
    grew = false
    for (const item of project.widgets) {
      if (!excluded.has(item.id) && item.parentId && excluded.has(item.parentId)) {
        excluded.add(item.id)
        grew = true
      }
    }
  }
  return project.widgets
    .filter((item) => !item.hidden && !excluded.has(item.id))
    .map((item) => ({ value: item.id, label: item.name || item.type }))
})

function onParentWidgetChange(event) {
  const widget = selectedWidget.value
  if (!widget) return
  const id = String(event.target.value || '')
  widget.parentManual = true
  widget.parentId = id
  const parent = id ? project.widgets.find((item) => item.id === id) : null
  widget.parentPage = parent && parent.type === 'tabview' ? tabviewActivePage(parent) : 0
  pushHistory()
}

/* 拾取父控件：进入后点击画布上的任意控件即可设为父控件，Esc / 空白处取消 */
const parentPickMode = ref(false)

function cancelParentPick() {
  parentPickMode.value = false
}

function toggleParentPick() {
  if (parentPickMode.value) {
    cancelParentPick()
    return
  }
  if (!selectedWidget.value) return
  parentPickMode.value = true
  setMessage('点击画布上的控件，将其设为当前控件的父控件（Esc 取消）', 'info')
}

function applyPickedParent(target) {
  const widget = selectedWidget.value
  if (!widget || !target) {
    cancelParentPick()
    return
  }
  if (target.id === widget.id) {
    setMessage('不能把控件自己设为父控件，请点击其它控件', 'error')
    return
  }
  if (isWidgetDescendant(project.widgets, target, widget)) {
    setMessage('不能把该控件的子控件设为父控件（会形成循环）', 'error')
    return
  }
  if (target.hidden) {
    setMessage('隐藏的控件不能作为父控件', 'error')
    return
  }
  widget.parentManual = true
  widget.parentId = target.id
  widget.parentPage = target.type === 'tabview' ? tabviewActivePage(target) : 0
  cancelParentPick()
  pushHistory()
  setMessage(`已将 ${widget.name} 的父控件设为 ${target.name}`, 'success')
}

function onCanvasMouseDown(event) {
  const target = event.target
  const onWidget = target?.closest?.('.ds-widget')
  if (parentPickMode.value) {
    if (!onWidget) {
      event.preventDefault()
      cancelParentPick()
      setMessage('已取消父控件拾取', 'info')
    }
    return
  }
  // 保持原有行为：点击画布本身（非控件、非辅助层）取消选择
  if (target === canvasRef.value) clearSelection()
}

function onViewportMouseDown() {
  if (parentPickMode.value) {
    cancelParentPick()
    setMessage('已取消父控件拾取', 'info')
    return
  }
  clearSelection()
}

function widgetOnActivePage(widget) {
  if (!widget?.parentId) return true
  const parent = project.widgets.find((item) => item.id === widget.parentId)
  if (!parent || parent.type !== 'tabview') return true
  if (tabviewPageCount(parent) <= 0) return true
  return (Number(widget.parentPage) || 0) === tabviewActivePage(parent)
}

function onParentPageChange(event) {
  const widget = selectedWidget.value
  if (!widget) return
  const count = selectedTabviewPages.value.length
  widget.parentPage = clampNumber(event.target.value, 0, Math.max(0, count - 1), 0)
  pushHistory()
}

/* 画布上点击标签栏页签：切换标签页当前页，便于查看 / 编辑各页控件 */
function onTabviewCellClick(widget, index) {
  const count = tabviewPageCount(widget)
  if (count <= 0) return
  const page = Math.min(Math.max(index, 0), count - 1)
  if (tabviewActivePage(widget) === page) return
  widget.active = page
  pushHistory()
}

const fontOptions = computed(() => [
  ...FONT_OPTIONS,
  ...(project.fonts || []).map((font) => ({ value: font.symbol, label: `${font.name} ${font.size}px` })),
])

const systemFonts = ref([])
const systemFontsLoading = ref(false)
const systemFontsLoaded = ref(false)
const systemFontQuery = ref('')
const systemFontPick = ref('')
const systemFontSize = ref(24)
const filteredSystemFonts = computed(() => {
  const q = systemFontQuery.value.trim().toLowerCase()
  const list = q ? systemFonts.value.filter((font) => font.name.toLowerCase().includes(q)) : systemFonts.value
  return list.slice(0, 200)
})
const selectedDef = computed(() => (selectedWidget.value ? WIDGET_DEFS[selectedWidget.value.type] : null))
const layerList = computed(() => project.widgets.slice().reverse())
const selectedWidgets = computed(() => project.widgets.filter((widget) => selectedIds.value.includes(widget.id)))
const selectionCount = computed(() => selectedIds.value.length)
const hasGroupSelection = computed(() => selectedWidgets.value.some((widget) => !!widget.groupId))
const isIconSelection = computed(() => isIconWidget(selectedWidget.value))

const validationErrors = computed(() => {
  const list = []
  project.widgets.forEach((widget, index) => {
    const name = widget.name || `组件 ${index + 1}`
    if (widget.x + widget.w > project.width + 0.5 || widget.y + Math.max(1, widget.h) > project.height + 0.5) {
      list.push(`${name}：超出画布边界`)
    }
    if (widget.w < 1 || (widget.type !== 'line' && widget.h < 1)) {
      list.push(`${name}：尺寸无效`)
    }
    if (['label', 'button', 'textbox', 'checkbox'].includes(widget.type) && !isIconWidget(widget) && !String(widget.text || '').trim()) {
      list.push(`${name}：文本为空`)
    }
    if (['label', 'button'].includes(widget.type) && !isIconWidget(widget) && /[^\x00-\x7F]/.test(String(widget.text || ''))) {
      list.push(`${name}：包含非 ASCII 字符，内置点阵字体可能无法显示`)
    }
    if (isIconWidget(widget)) {
      if (!(widget.iconFontFile || widget.fontFile)) list.push(`${name}：未选择图标字体`)
      if (!iconWidgetChar(widget)) list.push(`${name}：未选择图标`)
    }
  })
  return list
})

const filteredIconGlyphs = computed(() => {
  const query = iconFontSearch.value.trim().toLowerCase()
  if (!query) return iconFontGlyphs.value
  return iconFontGlyphs.value.filter((glyph) => {
    const hex = glyph.code.toString(16)
    return glyph.name.toLowerCase().includes(query) || hex.includes(query) || `u+${hex}`.includes(query)
  })
})

const visibleIconGlyphs = computed(() => filteredIconGlyphs.value.slice(0, iconGlyphLimit.value))

const iconSizeOptions = Array.from({ length: 121 }, (_, index) => index + 8)

const fitScale = computed(() => {
  const vw = viewport.w - 32
  const vh = viewport.h - 64
  if (vw <= 0 || vh <= 0) return 1
  return Math.max(0.2, Math.min(vw / project.width, vh / project.height, 1.5))
})

const scale = computed(() => {
  if (zoomMode.value === 'fit') return fitScale.value
  const value = Number(zoomMode.value)
  return Number.isFinite(value) && value > 0 ? value : 1
})

const canvasStyle = computed(() => ({
  width: `${project.width}px`,
  height: `${project.height}px`,
  // 预览图由转换后的 RGB565 反解码生成，与仿真/目标板看到的是同一份像素
  backgroundColor: project.bgColor,
  backgroundImage: bgPreview.value ? `url("${bgPreview.value}")` : 'none',
  backgroundSize: '100% 100%',
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'center',
  transform: `scale(${scale.value})`,
}))

const stageStyle = computed(() => ({
  width: `${project.width * scale.value}px`,
  height: `${project.height * scale.value}px`,
}))

const commonFields = [
  { key: 'x', label: 'X', type: 'number', min: 0, max: 100000 },
  { key: 'y', label: 'Y', type: 'number', min: 0, max: 100000 },
  { key: 'w', label: '宽', type: 'number', min: 0, max: 100000 },
  { key: 'h', label: '高', type: 'number', min: 0, max: 100000 },
]

/* ---------------- 历史记录 ---------------- */

function snapshot() {
  return JSON.stringify(project)
}

function refreshHistoryFlags() {
  canUndo.value = historyIndex > 0
  canRedo.value = historyIndex >= 0 && historyIndex < history.length - 1
  historySteps.value = history.length
}

function pushHistory() {
  if (historyTimer) {
    clearTimeout(historyTimer)
    historyTimer = null
  }
  // 落点/层级/尺寸变化后，统一刷新「标签页 -> 子控件」的父子关系
  syncAllWidgetParents(project.widgets)
  const snap = snapshot()
  if (historyIndex >= 0 && history[historyIndex] === snap) return
  history = history.slice(0, historyIndex + 1)
  history.push(snap)
  if (history.length > 80) history.shift()
  historyIndex = history.length - 1
  refreshHistoryFlags()
}

function scheduleHistory() {
  if (historyTimer) clearTimeout(historyTimer)
  historyTimer = setTimeout(pushHistory, 320)
}

function applySnapshot(text) {
  try {
    replaceProject(JSON.parse(text))
    // 背景图数据不在历史快照里，按 id 从内存缓存切回对应的那一份
    const id = String(project.bgImage?.id || '')
    const cached = id ? bgAssetCache.get(id) || null : null
    activateBgAsset(cached)
    if (id && !cached) project.bgImage = null
    selectedIds.value = selectedIds.value.filter((id) => project.widgets.some((w) => w.id === id))
    if (!selectedIds.value.includes(selectedId.value)) {
      selectedId.value = selectedIds.value[0] || null
    }
    refreshHistoryFlags()
  } catch (err) {
    console.error('恢复历史失败', err)
  }
}

function undo() {
  if (historyIndex <= 0) return
  historyIndex -= 1
  applySnapshot(history[historyIndex])
}

function redo() {
  if (historyIndex >= history.length - 1) return
  historyIndex += 1
  applySnapshot(history[historyIndex])
}

/* ---------------- 工程数据 ---------------- */

function normalizeProject(data) {
  const base = createProject()
  const next = {
    ...base,
    ...data,
    widgets: Array.isArray(data?.widgets)
      ? data.widgets
          .filter((w) => w && WIDGET_DEFS[w.type])
          .map((w) => {
            let source = w
            // 兼容旧工程：图标控件迁移为使用图标字体的 Label
            if (w.type === 'icon') {
              const char = w.char || (Number(w.code) ? String.fromCodePoint(Number(w.code)) : '')
              source = {
                ...w,
                type: 'label',
                text: char,
                textColor: w.color || w.textColor || '#ffffff',
                iconFontFile: w.fontFile || '',
                iconFontName: w.fontName || '',
                iconFontPath: w.fontPath || '',
                iconCode: Number(w.code) || (char ? char.codePointAt(0) : 0),
                iconSize: Number(w.size) || 24,
              }
            }
            const merged = { ...WIDGET_DEFS[source.type].defaults, ...source }
            if (merged.type === 'label' && merged.iconFontFile && !merged.text && Number(merged.iconCode) > 0) {
              merged.text = String.fromCodePoint(Number(merged.iconCode))
            }
            // 旧设计稿里可能存在椭圆，导入 / 恢复历史时统一修正为正圆
            normalizeCircularSize(merged)
            // 旧设计稿的开关没有 margin，或高度变小后 margin 越界，都要收回合法范围
            normalizeSwitchMargin(merged)
            return merged
          })
      : [],
    fonts: Array.isArray(data?.fonts)
      ? data.fonts
          .filter((font) => font && font.symbol && font.path)
          .map((font) => ({
            id: Number(font.id) || 0,
            symbol: String(font.symbol),
            name: String(font.name || '系统字体'),
            path: String(font.path),
            size: clampNumber(font.size, 8, 128, 24),
          }))
      : [],
  }
  // 导入 / 撤销 / 恢复历史后按几何重算父子关系：标签页上方的控件挂到标签页下
  syncAllWidgetParents(next.widgets)
  next.width = clampNumber(next.width, 64, 4096, 320)
  next.height = clampNumber(next.height, 64, 4096, 240)
  if (!next.bgColor) next.bgColor = '#101118'
  next.bgFitMode = normalizeBgFitMode(data?.bgFitMode)
  const bg = data?.bgImage
  next.bgImage = bg && typeof bg === 'object' && bg.id
    ? {
        id: String(bg.id),
        name: String(bg.name || '背景图片'),
        width: clampNumber(bg.width, 1, 8191, next.width),
        height: clampNumber(bg.height, 1, 8191, next.height),
      }
    : null
  return next
}

function replaceProject(data) {
  // 导入 / 新建 / 撤销会整体换掉工程，取消还没执行的背景图重算，避免覆盖新资源
  if (bgRefitTimer) {
    clearTimeout(bgRefitTimer)
    bgRefitTimer = null
  }
  const next = normalizeProject(data)
  Object.keys(project).forEach((key) => delete project[key])
  Object.assign(project, next)
  syncMenuIconUrls()
  syncScreenPreset()
}

function loadSaved() {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (!saved) return
  try {
    replaceProject(JSON.parse(saved))
  } catch (err) {
    console.warn('读取本地设计稿失败', err)
  }
  restoreBgAssetFromStorage()
}

function syncScreenPreset() {
  const matched = SCREEN_PRESETS.find((p) => p.width === project.width && p.height === project.height)
  screenPreset.value = matched ? `${matched.width}x${matched.height}` : 'custom'
}

/* ---------------- 画布背景图片 ----------------
 * 选图时把「整张原图」按画布尺寸做 Lanczos3 高质量缩放后转成 RGB565 小端字节，
 * 默认拉伸铺满整个屏幕；也可切换为等比铺满后居中裁剪。画布预览、仿真、导出的
 * C 代码都用这一份数据，因此三者一致；SGL 侧用 sgl_page_set_pixmap 绘制整屏，
 * 目标板无需运行时缩放。
 */

const BG_IMAGE_MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  bmp: 'image/bmp', webp: 'image/webp', gif: 'image/gif',
}

function activateBgAsset(asset, persist = true) {
  bgAsset = asset || null
  if (!bgAsset) {
    bgPreview.value = ''
  } else {
    // 资源记录的是实际生成它时用的填充方式，UI 显示必须跟真实像素一致
    project.bgFitMode = normalizeBgFitMode(bgAsset.mode)
    bgAssetCache.set(bgAsset.id, bgAsset)
    while (bgAssetCache.size > BG_ASSET_CACHE_LIMIT) {
      const oldest = bgAssetCache.keys().next().value
      if (oldest === bgAsset.id) break
      bgAssetCache.delete(oldest)
      bgPreviewCache.delete(oldest)
      bgSourceCache.delete(oldest)
    }
    if (bgPreviewCache.has(bgAsset.id)) {
      bgPreview.value = bgPreviewCache.get(bgAsset.id)
    } else {
      try {
        bgPreview.value = rgb565ToPreviewDataUrl(
          base64ToRgb565(bgAsset.pixels), bgAsset.width, bgAsset.height,
        )
        bgPreviewCache.set(bgAsset.id, bgPreview.value)
      } catch (err) {
        console.warn('生成背景图预览失败', err)
        bgPreview.value = ''
      }
    }
  }
  if (!persist) return
  try {
    if (bgAsset) localStorage.setItem(BG_STORAGE_KEY, JSON.stringify(bgAsset))
    else localStorage.removeItem(BG_STORAGE_KEY)
  } catch (err) {
    console.warn('保存背景图片失败', err)
    setMessage('背景图片太大，无法写入本地缓存，请立即保存设计稿文件（.sgld 会包含图片数据）', 'error')
  }
}

function restoreBgAssetFromStorage() {
  let stored = null
  try {
    stored = normalizeBackgroundAsset(JSON.parse(localStorage.getItem(BG_STORAGE_KEY) || 'null'))
  } catch {
    stored = null
  }
  const wantedId = String(project.bgImage?.id || '')
  const usable = stored && (!wantedId || stored.id === wantedId) ? stored : null
  const asset = usable || (wantedId ? bgAssetCache.get(wantedId) || null : null)
  if (asset) {
    activateBgAsset(asset, false)
    project.bgImage = {
      id: asset.id, name: asset.name, width: asset.width, height: asset.height,
    }
  } else {
    activateBgAsset(null, false)
    if (wantedId) {
      project.bgImage = null
      setMessage('背景图片数据未找到，请重新选择图片', 'error')
    }
  }
}

function newBgAssetId() {
  return `bg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

/** 把缓存的原图按当前画布尺寸、背景色和填充方式重新适配成 RGB565 资源。 */
function buildBgAsset(source, mode) {
  const target = backgroundTargetSize(project.width, project.height)
  const fitted = adaptBackgroundRgba(
    source.rgba, source.width, source.height, target.width, target.height, mode,
  )
  const rgb565 = rgbaToRgb565(fitted, target.width, target.height, project.bgColor)
  return {
    id: newBgAssetId(),
    name: source.name,
    width: target.width,
    height: target.height,
    mode: normalizeBgFitMode(mode),
    pixels: rgb565ToBase64(rgb565),
  }
}

function cacheBgSource(id, source) {
  bgSourceCache.set(id, source)
  while (bgSourceCache.size > BG_SOURCE_CACHE_LIMIT) {
    const oldest = bgSourceCache.keys().next().value
    if (oldest === id) break
    bgSourceCache.delete(oldest)
  }
}

/** 复用原图缓存重新转换；不写历史快照，历史只记录资源 id 与填充方式。 */
function rebuildBackground(mode = project.bgFitMode) {
  const currentId = String(project.bgImage?.id || '')
  const source = currentId ? bgSourceCache.get(currentId) : null
  if (!source) return false
  const asset = buildBgAsset(source, mode)
  cacheBgSource(asset.id, source)
  project.bgImage = {
    id: asset.id, name: asset.name, width: asset.width, height: asset.height,
  }
  activateBgAsset(asset)
  return true
}

async function onBgFitModeChange(event) {
  const mode = normalizeBgFitMode(event.target.value)
  if (!project.bgImage) {
    project.bgFitMode = mode
    return
  }
  if (mode === normalizeBgFitMode(bgAsset?.mode)) return
  bgBusy.value = true
  await nextTick()
  try {
    if (!rebuildBackground(mode)) {
      activateBgAsset(bgAsset) // 回滚下拉框到这份资源实际使用的模式
      setMessage('原图缓存已失效，请重新选择图片以切换填充方式', 'error')
      return
    }
    pushHistory()
    setMessage(mode === 'cover' ? '已切换为等比裁剪铺满' : '已切换为整图拉伸铺满', 'success')
  } finally {
    bgBusy.value = false
  }
}

/* 画布尺寸或背景色变化后，用原图重新做一次高质量适配，保证始终整屏铺满。 */
watch(
  () => [project.width, project.height, project.bgColor],
  () => {
    if (!project.bgImage) return
    if (bgRefitTimer) clearTimeout(bgRefitTimer)
    bgRefitTimer = setTimeout(() => rebuildBackground(), 400)
  },
)

async function chooseBackgroundImage() {
  if (bgBusy.value) return
  let objectUrl = ''
  try {
    const selected = await open({
      title: '选择画布背景图片',
      multiple: false,
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp', 'gif'] }],
    })
    if (!selected) return
    const path = Array.isArray(selected) ? selected[0] : selected
    bgBusy.value = true
    await nextTick() // 让「处理中」状态先渲染出来，大图缩放会占住主线程
    const base64 = await invoke('read_file_as_base64', { path })
    const ext = String(path).split('.').pop().toLowerCase()
    objectUrl = URL.createObjectURL(new Blob([base64ToBytes(base64)], {
      type: BG_IMAGE_MIME[ext] || 'image/png',
    }))
    const image = new Image()
    image.src = objectUrl
    await image.decode()
    const srcCanvas = document.createElement('canvas')
    srcCanvas.width = image.naturalWidth
    srcCanvas.height = image.naturalHeight
    const ctx = srcCanvas.getContext('2d', { willReadFrequently: true })
    if (!ctx || !srcCanvas.width || !srcCanvas.height) throw new Error('无法读取图片尺寸')
    ctx.drawImage(image, 0, 0)
    const source = {
      rgba: ctx.getImageData(0, 0, srcCanvas.width, srcCanvas.height).data,
      width: srcCanvas.width,
      height: srcCanvas.height,
      name: String(path).split(/[\\/]/).pop() || '背景图片',
    }
    const target = backgroundTargetSize(project.width, project.height)
    const asset = buildBgAsset(source, project.bgFitMode)
    cacheBgSource(asset.id, source)
    project.bgImage = {
      id: asset.id, name: asset.name, width: asset.width, height: asset.height,
    }
    activateBgAsset(asset)
    pushHistory()
    const hint = target.downscaled ? '（画布较大，已按比例缩到上限）' : ''
    setMessage(`背景图片已设置：${asset.name} · ${asset.width}×${asset.height} RGB565${hint}`, 'success')
  } catch (err) {
    setMessage(`设置背景图片失败：${err}`, 'error')
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    bgBusy.value = false
  }
}

function clearBackgroundImage() {
  const id = String(project.bgImage?.id || '')
  if (id) bgSourceCache.delete(id)
  project.bgImage = null
  activateBgAsset(null)
  pushHistory()
  setMessage('已清除画布背景图片', 'success')
}

/** 仿真 / 导出 C 时把 RGB565 数据交给 Rust 生成 designer_bg_image.c */
function backgroundPayload() {
  if (!project.bgImage) return null
  if (!bgAsset || bgAsset.id !== project.bgImage.id) {
    throw new Error('背景图片数据缺失，请重新选择图片后再运行或导出')
  }
  return { width: bgAsset.width, height: bgAsset.height, pixels: bgAsset.pixels }
}

function applyScreenPreset() {
  const preset = SCREEN_PRESETS.find((p) => `${p.width}x${p.height}` === screenPreset.value)
  if (!preset) return
  project.width = preset.width
  project.height = preset.height
  clampWidgetsToScreen()
  pushHistory()
}

function setScreenDimension(key, value) {
  const size = clampNumber(value, 64, 4096, key === 'width' ? 320 : 240)
  project[key] = size
  clampWidgetsToScreen()
  syncScreenPreset()
  scheduleHistory()
}

function clampWidgetsToScreen() {
  project.widgets.forEach((w) => {
    w.x = clampNumber(w.x, 0, Math.max(0, project.width - Math.max(1, w.w)), 0)
    w.y = clampNumber(w.y, 0, Math.max(0, project.height - Math.max(1, w.h)), 0)
  })
}

/* ---------------- 工具函数 ---------------- */

function clampNumber(value, min, max, fallback) {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function hexToRgb(hex) {
  const fallback = { r: 255, g: 255, b: 255 }
  if (!hex) return fallback
  let value = String(hex).replace('#', '')
  if (value.length === 3) value = value.split('').map((c) => c + c).join('')
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return fallback
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/* 按 t（0 = a，1 = b）混合两个 #RRGGBB 颜色 */
function mixHexColor(a, b, t) {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  const mix = (x, y) => Math.round(x + (y - x) * t)
  return `rgb(${mix(ca.r, cb.r)}, ${mix(ca.g, cb.g)}, ${mix(ca.b, cb.b)})`
}

/**
 * LED 画布预览：复现 SGL sgl_led_construct_cb 的发光球效果。
 * SGL 内部按 (d/r)^4 把中心色混合到 bg_color，中心保持纯亮色、边缘迅速变暗；
 * 用 closest-side 让渐变 100% 正好落在圆的边界上（默认 farthest-corner 会偏亮）。
 */
function ledBackground(widget) {
  const core = widget.status ? (widget.onColor || '#00e676') : (widget.offColor || '#1b3d24')
  const edge = widget.bgColor || '#000000'
  const stops = [
    [0, 0], [38, 0], [50, 0.04], [62, 0.14], [75, 0.31], [87, 0.60], [100, 1],
  ]
  const gradient = stops.map(([pos, t]) => `${mixHexColor(core, edge, t)} ${pos}%`).join(', ')
  return `radial-gradient(circle closest-side at 50% 50%, ${gradient})`
}

function customFont(font) {
  return (project.fonts || []).find((item) => item.symbol === font) || null
}

function fontPx(font) {
  const item = customFont(font)
  if (item) return clampNumber(item.size, 8, 128, 24)
  return { consolas14: 14, consolas23: 23, consolas24: 24, consolas32: 32, song23: 23 }[font] || 24
}

/* SGL 的复选框完全按字体高度画：icon 边长 = sgl_font_get_height(font)，
 * 圆角 = box_w / 4（与 widget.radius 无关，sgl_checkbox_set_radius 只改对象焦点框）。 */
function checkBoxSize(widget) {
  const font = widget?.font
  const item = customFont(font)
  if (item) return clampNumber(item.size, 8, 128, 24)
  return SGL_FONT_HEIGHTS[font] || fontPx(font)
}

function checkMark(widget) {
  return checkboxMarkGeometry(checkBoxSize(widget))
}

/* 开关画布完全按 sgl_switch_construct_cb 的几何绘制：外框可带边框、滑块是圆角矩形
 * （不一定是正圆），正负 margin 分别缩小滑块 / 缩小外框。 */
function switchBodyStyle(widget) {
  const { body } = switchGeometry(widget)
  return {
    left: `${body.left}px`,
    top: `${body.top}px`,
    width: `${body.width}px`,
    height: `${body.height}px`,
    borderRadius: `${body.radius}px`,
    background: body.background,
    border: body.border > 0 ? `${body.border}px solid ${body.borderColor}` : 'none',
  }
}

function switchKnobStyle(widget) {
  const { knob } = switchGeometry(widget)
  return {
    left: `${knob.left}px`,
    top: `${knob.top}px`,
    width: `${knob.size}px`,
    height: `${knob.size}px`,
    borderRadius: `${knob.radius}px`,
    background: knob.background,
  }
}

// SGL 内置字体是 4bpp 点阵（sgl_src/fonts/*.c），没有对应的 TTF 可供 WebView 加载，
// 画布只能用同族的矢量字体近似；song23 是中文宋体点阵，绝不能按 Consolas 等宽显示。
const BUILTIN_FONT_FAMILIES = {
  consolas14: 'Consolas, "Courier New", monospace',
  consolas23: 'Consolas, "Courier New", monospace',
  consolas24: 'Consolas, "Courier New", monospace',
  consolas32: 'Consolas, "Courier New", monospace',
  song23: '"SimSun", "宋体", "Songti SC", "Noto Serif CJK SC", serif',
}

function fontFamily(font) {
  const item = customFont(font)
  if (item) {
    if (uiFontFamilies[font]) return uiFontFamilies[font]
    // FontFace 加载失败时的兜底：Rust 拼出的 name 带 Bold/Medium 等样式名，
    // CSS 一般匹配不到，再补一个去掉样式名的家族名提高命中率。
    const name = String(item.name || '').trim()
    const family = name
      .replace(/\s+(Bold|Italic|Oblique|Medium|Light|SemiBold|Regular|Black|Thin|ExtraBold|粗体|斜体|细体|中等|常规|加粗)$/i, '')
      .trim()
    return family && family !== name
      ? `"${name}", "${family}", sans-serif`
      : `"${name}", sans-serif`
  }
  return BUILTIN_FONT_FAMILIES[font] || 'Consolas, "Courier New", monospace'
}

function uiFaceFamily(symbol) {
  return `sglUiFont_${String(symbol).replace(/[^a-zA-Z0-9_]/g, '_')}`
}

/**
 * 把 sgl_font_conv 实际使用的那一份字体文件注册进 WebView。
 * 之前靠 CSS 字体名去系统里匹配：Rust 拼出的 name 可能带 Bold/Medium 等样式名，
 * CSS 往往匹配不上而回退 sans-serif，导致画布显示的完全不是选中的字体。
 */
async function registerUiFont(font) {
  const symbol = font?.symbol
  if (!symbol || !font.path || uiFontFamilies[symbol] || uiFontPending.has(symbol) || uiFontFailed.has(symbol)) return
  uiFontPending.add(symbol)
  try {
    const base64 = await invoke('read_file_as_base64', { path: font.path })
    const bytes = base64ToBytes(base64)
    const ext = String(font.path).split(/[\\/]/).pop().split('.').pop().toLowerCase()
    const mime = ext === 'otf' || ext === 'otc' ? 'font/otf' : 'font/ttf'
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
    const face = new FontFace(uiFaceFamily(symbol), `url(${url})`)
    await face.load()
    document.fonts.add(face)
    uiFontFamilies[symbol] = uiFaceFamily(symbol)
  } catch (err) {
    console.warn('加载系统字体预览失败，回退到字体名', symbol, err)
    uiFontFailed.add(symbol)
  } finally {
    uiFontPending.delete(symbol)
  }
}

function ensureUiFonts() {
  ;(project.fonts || []).forEach((font) => registerUiFont(font))
}

async function loadSystemFonts() {
  if (systemFontsLoading.value || systemFontsLoaded.value) return
  systemFontsLoading.value = true
  try {
    const list = await invoke('list_system_fonts')
    systemFonts.value = Array.isArray(list) ? list : []
    systemFontsLoaded.value = true
  } catch (err) {
    console.warn('读取系统字体失败', err)
    setMessage(`读取系统字体失败：${err}`, 'error')
  } finally {
    systemFontsLoading.value = false
  }
}

function systemFontUseCount(font) {
  return project.widgets.filter((widget) => widget.font === font.symbol).length
}

function addSystemFont() {
  if (!systemFontPick.value) {
    setMessage('请先选择系统字体', 'error')
    return
  }
  const meta = systemFonts.value.find((font) => font.path === systemFontPick.value)
  const name = meta?.name || systemFontPick.value.split(/[\\/]/).pop().replace(/\.[^.]+$/, '')
  const size = clampNumber(systemFontSize.value, 8, 128, 24)
  const id = Math.max(0, ...(project.fonts || []).map((font) => Number(font.id) || 0)) + 1
  const symbol = `sysfont_${id}`
  pushHistory()
  if (!Array.isArray(project.fonts)) project.fonts = []
  project.fonts.push({ id, symbol, name, path: systemFontPick.value, size })
  systemFontPick.value = ''
  setMessage(`已添加系统字体：${name} ${size}px`, 'success')
}

function applySystemFont(font) {
  const widget = selectedWidget.value
  if (!widget || !['label', 'button', 'checkbox', 'textbox', 'roller'].includes(widget.type) || isIconWidget(widget)) {
    setMessage('请先选择一个文本控件', 'error')
    return
  }
  pushHistory()
  widget.font = font.symbol
  setMessage(`已将 ${font.name} 应用到 ${widget.name}`, 'success')
}

function removeSystemFont(font) {
  const used = systemFontUseCount(font)
  if (used > 0) {
    setMessage(`该字体正被 ${used} 个控件使用，无法删除`, 'error')
    return
  }
  pushHistory()
  project.fonts = project.fonts.filter((item) => item.symbol !== font.symbol)
  setMessage(`已删除字体：${font.name}`, 'success')
}

function alignFlex(align) {
  if (align === 'center') return 'center'
  if (align === 'right') return 'flex-end'
  return 'flex-start'
}

function widgetBoxStyle(widget, index = 0) {
  const extra = widget.type === 'line' ? 6 : 0
  return {
    left: `${widget.x}px`,
    top: `${widget.y}px`,
    width: `${Math.max(1, widget.w)}px`,
    height: `${Math.max(1, widget.h + extra)}px`,
    // SGL 按创建顺序绘制：先创建的在底层，后创建的覆盖在上面。
    // 画布必须照此设置层级，不能让“选中”状态临时把控件提到最前。
    zIndex: index + 1,
  }
}

function widgetInnerStyle(widget) {
  return {
    width: `${Math.max(1, widget.w)}px`,
    height: `${Math.max(1, widget.h)}px`,
    // 与 SGL 一致：超出父控件（标签页为页面内容区）的部分不显示
    clipPath: widgetClipPath(widget) || undefined,
  }
}

function widgetClipPath(widget) {
  const insets = widgetClipInsets(widget, project.widgets, project.fonts)
  if (!insets) return ''
  return `inset(${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px)`
}

/* ---------------- 预览辅助 ---------------- */

/* 圆弧画布预览完全复用 C 导出的半径/模式几何：
 * ring 系列才画 bgColor 整圆轨道；smooth 系列端点用 round，其余用 butt（直角）。 */
function arcTrackStyle(widget) {
  const g = arcGeometry(widget)
  return {
    cx: g.cx,
    cy: g.cy,
    r: g.mid,
    stroke: g.bgColor,
    'stroke-width': g.strokeWidth,
  }
}

function arcValueStyle(widget) {
  const g = arcGeometry(widget)
  return {
    cx: g.cx,
    cy: g.cy,
    r: g.mid,
    stroke: g.color,
    'stroke-width': g.strokeWidth,
    'stroke-dasharray': g.dashArray,
    'stroke-dashoffset': g.dashOffset,
    'stroke-linecap': g.isSmooth ? 'round' : 'butt',
  }
}

/* 圆环画布按 sgl_draw_fill_ring 的像素中心与内外半径绘制。
 * SGL 外缘半径 = outer，内缘 = outer - width，正好对应一条 stroke。 */
function ringStyle(widget) {
  const g = ringGeometry(widget)
  return {
    cx: g.cx,
    cy: g.cy,
    r: g.r,
    stroke: g.color,
    'stroke-width': g.width,
    opacity: g.alpha / 255,
  }
}

/* 滚轮：背景边框、居中选中带、逐行文字都直接取 rollerGeometry 的 C 公式结果。 */
function rollerBoxStyle(widget) {
  const g = rollerGeometry(widget, project.fonts)
  return {
    background: g.bgColor,
    border: `${g.border}px solid ${g.borderColor}`,
    borderRadius: `${g.radius}px`,
    opacity: g.alpha / 255,
    '--text-family': fontFamily(widget.font),
  }
}

function rollerBandStyle(widget) {
  const g = rollerGeometry(widget, project.fonts)
  // 绝对定位的包含块是 padding box，已经位于边框内侧；SGL 的 band_area 也是 coords + border
  return {
    top: `${g.bandTop}px`,
    left: '0',
    right: '0',
    height: `${g.itemHeight}px`,
    background: g.selectedColor,
  }
}

function rollerRows(widget) {
  const g = rollerGeometry(widget, project.fonts)
  if (!g.items.length) return []
  // band_y1 + (j - selected) * item_h；把可见范围外的行也算出来，靠父元素 overflow 裁掉
  const span = Math.ceil(g.h / g.itemHeight) + 2
  const rows = []
  for (let delta = -span; delta <= span; delta++) {
    const top = g.bandTop + delta * g.itemHeight
    if (top > g.h - 1 || top + g.itemHeight < 0) continue
    const index = g.selectedIndex + delta
    let itemIndex = index
    if (itemIndex < 0 || itemIndex >= g.items.length) {
      if (!g.infinite) continue
      itemIndex = ((index % g.items.length) + g.items.length) % g.items.length
    }
    rows.push({
      key: `${index}-${itemIndex}`,
      text: g.items[itemIndex],
      style: {
        top: `${top}px`,
        height: `${g.itemHeight}px`,
        lineHeight: `${g.itemHeight}px`,
        fontSize: `${fontPx(widget.font)}px`,
        color: g.color,
      },
    })
  }
  return rows
}

/* 滑块画布完全按 sgl_slider_construct_cb 的几何绘制：轨道按 thickness 居中、
 * 两端让出 knob_r+1、填充与轨道共用同一个带圆角的轨道矩形（SGL 用 desc_area 裁剪），
 * 滑块是直径 2*knob_r 的圆，位置由 fill_pos 而非 value% 决定。 */
function sliderBarStyle(widget) {
  const g = sliderGeometry(widget)
  return {
    left: `${g.bar.left}px`,
    top: `${g.bar.top}px`,
    width: `${g.bar.width}px`,
    height: `${g.bar.height}px`,
    borderRadius: `${g.bar.radius}px`,
  }
}

function sliderFillStyle(widget) {
  const g = sliderGeometry(widget)
  if (g.direct === 'vertical') {
    // SGL 垂直滑块：fill 在下方，从 fill_pos+1 到轨道底部
    return { background: g.fillColor, left: '0', right: '0', bottom: '0', height: `${g.fillLength}px` }
  }
  // 水平：fill 在左侧，从轨道起点到 fill_pos-1
  return { background: g.fillColor, left: '0', top: '0', bottom: '0', width: `${g.fillLength}px` }
}

function sliderKnobStyle(widget) {
  const g = sliderGeometry(widget)
  return {
    background: g.knobColor,
    left: `${g.knob.left}px`,
    top: `${g.knob.top}px`,
    width: `${g.knob.size}px`,
    height: `${g.knob.size}px`,
  }
}

/* 进度条画布完全按 sgl_progress_construct_cb 绘制：轨道圆角按固定后的 radius，
 * 填充是 4px 条宽 + 4px 步进（闭区间共 5px 实色、3px 透明）的竖条，受 knob 区域裁剪。 */
function progressTrackStyle(widget) {
  const g = progressGeometry(widget)
  return {
    background: g.trackColor,
    border: `${g.borderWidth}px solid ${g.borderColor}`,
    borderRadius: `${g.objRadius}px`,
  }
}

function progressFillStyle(widget) {
  const g = progressGeometry(widget)
  return {
    // 绝对定位以 padding box 为原点，需扣掉轨道边框宽度才能落到 C 的控件坐标
    left: `${g.left - g.borderWidth}px`,
    top: `${g.top - g.borderWidth}px`,
    width: `${g.width}px`,
    height: `${g.height}px`,
    // 用「一个周期」的小背景图平铺，background-position 才能精确对齐 C 的首条起点；
    // repeating-linear-gradient 在 background-size:auto 时铺满整个元素，偏移会失真。
    backgroundImage: `linear-gradient(90deg, ${g.fillColor} 0 ${g.stripeWidth}px, transparent ${g.stripeWidth}px ${g.stripePeriod}px)`,
    backgroundSize: `${g.stripePeriod}px 100%`,
    backgroundRepeat: 'repeat',
    backgroundPosition: `${g.stripeOffset}px 0`,
    borderRadius: g.fillRadius ? `${g.fillRadius}px` : '0',
  }
}

/* 条形进度按 sgl_bar_construct_cb 绘制：fill 与 track 共用同一个带圆角的矩形，
 * 分割边是直边；SGL 默认 2px 黑边，圆角按控件短边收敛。 */
function barTrackStyle(widget) {
  const g = barGeometry(widget)
  return {
    background: g.trackColor,
    border: `${g.borderWidth}px solid #000000`,
    borderRadius: `${g.objRadius}px`,
  }
}

function barFillStyle(widget) {
  const g = barGeometry(widget)
  if (g.vertical) {
    return {
      background: g.fillColor,
      left: '0',
      right: '0',
      top: `${Math.max(0, g.fillStart - g.border)}px`,
      height: `${g.fillLength}px`,
      borderRadius: `0 0 ${g.innerRadius}px ${g.innerRadius}px`,
    }
  }
  return {
    background: g.fillColor,
    left: '0',
    top: '0',
    bottom: '0',
    width: `${g.fillLength}px`,
    borderRadius: `${g.innerRadius}px 0 0 ${g.innerRadius}px`,
  }
}

/* 波形图：背景/边框、四等分网格、逐通道波形全部取自 scopeGeometry 的 C 几何。
 * 画布要为每条网格线和每个通道各取一次数据，这里按控件全部相关属性做轻量缓存。 */
const scopeViewCache = new Map()

function scopeView(widget) {
  const key = [
    widget.id, widget.w, widget.h, widget.channelCount, widget.previewWave,
    widget.cycles, widget.amplitude, widget.vMin, widget.vMax,
    widget.bgColor, widget.gridColor, widget.gridDashed, widget.borderColor,
    widget.borderWidth, widget.radius, widget.alpha,
    ...[1, 2, 3, 4].flatMap((i) => [widget[`ch${i}Color`], widget[`ch${i}Width`]]),
  ].join('|')
  const cached = scopeViewCache.get(key)
  if (cached) return cached
  const g = scopeGeometry(widget)
  const view = {
    w: g.w,
    h: g.h,
    border: g.border,
    radius: g.radius,
    bgColor: g.bgColor,
    borderColor: g.borderColor,
    gridColor: g.gridColor,
    gridOpacity: g.gridOpacity,
    gridLines: g.gridLines,
    channels: g.samples.map((_, ch) => ({
      key: ch,
      d: scopeChannelPath(g, ch),
      color: g.colors[ch],
      opacity: g.alpha / 255,
    })),
  }
  if (scopeViewCache.size > 8) scopeViewCache.clear()
  scopeViewCache.set(key, view)
  return view
}

/* 菜单：静态首帧的标题栏、卡片、箭头、页码与滚动条全部取自 menuGeometry()，
 * 属性面板编辑页面树后 key 会随之变化，画布立即重绘。 */
const menuViewCache = new Map()
const menuIconUrls = reactive({})
const menuIconRevision = ref(0)
const menuIconBusy = ref(false)

function menuView(widget) {
  const key = JSON.stringify([
    widget.id, widget.w, widget.h, widget.font, fontPx(widget.font),
    menuIconRevision.value, menuPages(widget),
    widget.bgColor, widget.textColor, widget.titleBgColor, widget.titleTextColor,
    widget.selColor, widget.selTextColor, widget.cardColor, widget.cardBorderColor,
    widget.selBorderColor, widget.cardRadius, widget.cardBorderWidth, widget.radius, widget.alpha,
  ])
  const cached = menuViewCache.get(key)
  if (cached) return cached
  const view = menuGeometry(widget, project.fonts, menuIconPreviewMap())
  if (menuViewCache.size > 8) menuViewCache.clear()
  menuViewCache.set(key, view)
  return view
}

/* ---------------- 菜单项图标资源 ---------------- */

/** 把工程里保存的 ARGB8565 位图解码成画布可直接显示的 PNG data URL。 */
function ensureMenuIconUrl(asset) {
  if (menuIconUrls[asset.id]) return menuIconUrls[asset.id]
  const rgba = decodeIconBitmap(base64ToBytes(asset.pixels), asset.width, asset.height, 'ARGB8565')
  const canvas = document.createElement('canvas')
  canvas.width = asset.width
  canvas.height = asset.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建图标预览画布')
  context.putImageData(new ImageData(new Uint8ClampedArray(rgba), asset.width, asset.height), 0, 0)
  const url = canvas.toDataURL('image/png')
  menuIconUrls[asset.id] = url
  return url
}

function menuIconPreviewMap() {
  const map = {}
  for (const asset of Array.isArray(project.menuIcons) ? project.menuIcons : []) {
    const width = Math.round(Number(asset?.width) || 0)
    const height = Math.round(Number(asset?.height) || 0)
    if (!asset?.id || !menuIconUrls[asset.id] || width <= 0 || height <= 0) continue
    map[asset.id] = { url: menuIconUrls[asset.id], width, height }
  }
  return map
}

/** 工程整体替换（导入 / 撤销 / 新建）后重建预览缓存。 */
function syncMenuIconUrls() {
  Object.keys(menuIconUrls).forEach((key) => delete menuIconUrls[key])
  for (const asset of Array.isArray(project.menuIcons) ? project.menuIcons : []) {
    const width = Math.round(Number(asset?.width) || 0)
    const height = Math.round(Number(asset?.height) || 0)
    if (!asset?.id || !asset.pixels || width <= 0 || height <= 0) continue
    try {
      ensureMenuIconUrl(asset)
    } catch (err) {
      console.warn('菜单图标预览解码失败', asset.id, err)
    }
  }
  menuIconRevision.value++
}

function bytesToBase64(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunk))
  }
  return btoa(binary)
}

/** 读取图片并按 SGL 的 ARGB8565 图标格式转换，自动缩放到菜单卡片可用高度。 */
async function chooseMenuItemIcon(pageIndex, itemIndex) {
  if (menuIconBusy.value) return
  let selected
  try {
    selected = await open({
      title: '选择菜单项图标',
      multiple: false,
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp', 'gif', 'ico', 'cur', 'icns'] }],
    })
  } catch (err) {
    setMessage(`选择图标失败：${err}`, 'error')
    return
  }
  if (!selected) return
  const path = Array.isArray(selected) ? selected[0] : selected
  const name = String(path).split(/[\\/]/).pop() || '菜单图标'
  menuIconBusy.value = true
  await nextTick()
  let objectUrl = ''
  try {
    const base64 = await invoke('read_file_as_base64', { path })
    const normalized = await normalizeImageFile(base64ToBytes(base64), name)
    let width = normalized.width
    let height = normalized.height
    let rgba = normalized.rgba
    if (!rgba || !width || !height) {
      objectUrl = URL.createObjectURL(new Blob([normalized.bytes], { type: normalized.mime || 'image/png' }))
      const image = new Image()
      image.src = objectUrl
      await image.decode()
      width = image.naturalWidth
      height = image.naturalHeight
      const source = document.createElement('canvas')
      source.width = width
      source.height = height
      const sourceContext = source.getContext('2d', { willReadFrequently: true })
      if (!sourceContext) throw new Error('无法读取图标像素')
      sourceContext.drawImage(image, 0, 0)
      rgba = sourceContext.getImageData(0, 0, width, height).data
    }
    if (!width || !height) throw new Error('图片尺寸无效')

    const maxHeight = Math.max(8, Math.min(64, menuFontHeight(selectedWidget.value, project.fonts)))
    const maxWidth = 64
    if (height > maxHeight || width > maxWidth) {
      const scale = Math.min(maxHeight / height, maxWidth / width)
      const scaledWidth = Math.max(1, Math.round(width * scale))
      const scaledHeight = Math.max(1, Math.round(height * scale))
      const source = document.createElement('canvas')
      source.width = width
      source.height = height
      source.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0)
      const scaled = document.createElement('canvas')
      scaled.width = scaledWidth
      scaled.height = scaledHeight
      const context = scaled.getContext('2d', { willReadFrequently: true })
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(source, 0, 0, scaledWidth, scaledHeight)
      rgba = context.getImageData(0, 0, scaledWidth, scaledHeight).data
      width = scaledWidth
      height = scaledHeight
    }

    const bitmap = encodeIconBitmap(rgba, width, height, 'ARGB8565')
    const asset = {
      id: `mi${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      name, width, height,
      format: 'ARGB8565',
      pixels: bytesToBase64(bitmap),
    }
    if (!Array.isArray(project.menuIcons)) project.menuIcons = []
    project.menuIcons.push(asset)
    menuEditorPages()[pageIndex].items[itemIndex].iconId = asset.id
    ensureMenuIconUrl(asset)
    menuIconRevision.value++
    pushHistory()
    setMessage(`菜单项图标已设置：${name} · ${width}×${height} ARGB8565`, 'success')
  } catch (err) {
    setMessage(`设置菜单项图标失败：${err}`, 'error')
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    menuIconBusy.value = false
  }
}

function clearMenuItemIcon(pageIndex, itemIndex) {
  menuEditorPages()[pageIndex].items[itemIndex].iconId = ''
  pushHistory()
}

/* ---------------- 表格属性编辑 ---------------- */

function tableEditorData(widget) {
  return normalizeTableData(widget)
}

function onTableCellInput(rowIndex, colIndex, event) {
  const widget = selectedWidget.value
  if (!widget) return
  const data = normalizeTableData(widget)
  if (!data.cells[rowIndex] || colIndex >= data.cols) return
  data.cells[rowIndex][colIndex] = event.target.value
  widget.cells = data.cells
  scheduleHistory()
}

function addTableRow() {
  const widget = selectedWidget.value
  if (!widget) return
  const data = normalizeTableData(widget)
  data.cells.push(Array.from({ length: data.cols }, () => ''))
  widget.cells = data.cells
  pushHistory()
}

function removeTableRow(rowIndex) {
  const widget = selectedWidget.value
  if (!widget) return
  const data = normalizeTableData(widget)
  if (data.cells.length <= 1) return
  data.cells.splice(rowIndex, 1)
  widget.cells = data.cells
  if (Number(widget.selRow) >= data.cells.length) widget.selRow = -1
  pushHistory()
}

function changeTableCols(delta) {
  const widget = selectedWidget.value
  if (!widget) return
  const data = normalizeTableData(widget)
  const cols = Math.min(TABLE_COL_MAX, Math.max(1, data.cols + delta))
  if (cols === data.cols) return
  widget.cols = cols
  widget.cells = data.cells.map((row) => Array.from({ length: cols }, (_, col) => row[col] || ''))
  widget.colWidths = Array.from({ length: cols }, (_, col) => data.colWidths[col] || 0)
  widget.colAligns = Array.from({ length: cols }, (_, col) => data.colAligns[col] || 'left')
  pushHistory()
}

function onTableColWidth(colIndex, event) {
  const widget = selectedWidget.value
  if (!widget) return
  const data = normalizeTableData(widget)
  if (colIndex >= data.cols) return
  data.colWidths[colIndex] = clampNumber(event.target.value, 0, 65535, 0)
  widget.colWidths = data.colWidths
  scheduleHistory()
}

function onTableColAlign(colIndex, event) {
  const widget = selectedWidget.value
  if (!widget) return
  const data = normalizeTableData(widget)
  if (colIndex >= data.cols) return
  data.colAligns[colIndex] = event.target.value
  widget.colAligns = data.colAligns
  pushHistory()
}

/* ---------------- 日历首帧视图 ---------------- */

const calendarViewCache = new Map()

function calendarView(widget) {
  const key = JSON.stringify([
    widget.id, widget.w, widget.h, widget.font, fontPx(widget.font),
    widget.year, widget.month, widget.day,
    widget.todayEnabled, widget.todayYear, widget.todayMonth, widget.todayDay,
    widget.bgColor, widget.textColor, widget.weekdayColor, widget.otherMonthColor,
    widget.highlightColor, widget.selTextColor, widget.alpha,
  ])
  const cached = calendarViewCache.get(key)
  if (cached) return cached
  const view = calendarGeometry(widget, project.fonts)
  if (calendarViewCache.size > 8) calendarViewCache.clear()
  calendarViewCache.set(key, view)
  return view
}

/* ---------------- 条形码首帧视图 ---------------- */

const barcodeViewCache = new Map()

function barcodeView(widget) {
  const key = JSON.stringify([
    widget.id, widget.w, widget.h, widget.text, widget.codeSet, widget.font, fontPx(widget.font),
    widget.showText, widget.align, widget.moduleWidth, widget.moduleMax, widget.quietZone,
    widget.barHeight, widget.bgColor, widget.barColor, widget.alpha, widget.radius,
  ])
  const cached = barcodeViewCache.get(key)
  if (cached) return cached
  const view = barcodeGeometry(widget, project.fonts)
  if (barcodeViewCache.size > 8) barcodeViewCache.clear()
  barcodeViewCache.set(key, view)
  return view
}

/* ---------------- 表格首帧视图 ---------------- */

const tableViewCache = new Map()

function tableView(widget) {
  const data = normalizeTableData(widget)
  const key = JSON.stringify([
    widget.id, widget.w, widget.h, widget.font, fontPx(widget.font),
    data, widget.header, widget.zebra, widget.selRow, widget.rowHeight,
    widget.pad, widget.lineWidth, widget.borderWidth, widget.radius,
    widget.bgColor, widget.headerColor, widget.lineColor, widget.borderColor,
    widget.textColor, widget.selColor, widget.selTextColor, widget.alpha,
  ])
  const cached = tableViewCache.get(key)
  if (cached) return cached
  const view = tableGeometry(widget, project.fonts)
  if (tableViewCache.size > 8) tableViewCache.clear()
  tableViewCache.set(key, view)
  return view
}

/* ---------------- 步进器首帧视图 ---------------- */

const stepperViewCache = new Map()

function stepperView(widget) {
  const key = JSON.stringify([
    widget.id, widget.w, widget.h, widget.value, widget.minValue, widget.maxValue,
    widget.step, widget.decimals, widget.wrap, widget.font, fontPx(widget.font),
    widget.bgColor, widget.btnColor, widget.btnPressColor, widget.textColor,
    widget.signColor, widget.signPressColor, widget.signDisColor,
    widget.borderColor, widget.borderWidth, widget.radius,
  ])
  const cached = stepperViewCache.get(key)
  if (cached) return cached
  const view = stepperGeometry(widget, project.fonts)
  if (stepperViewCache.size > 8) stepperViewCache.clear()
  stepperViewCache.set(key, view)
  return view
}

/* ---------------- 下拉框首帧视图 ---------------- */

const dropdownViewCache = new Map()

function dropdownView(widget) {
  const key = JSON.stringify([
    widget.id, widget.w, widget.h, widget.options, widget.selected,
    widget.visibleRows, widget.isOpen, widget.font, fontPx(widget.font),
    widget.bgColor, widget.textColor, widget.borderColor, widget.selColor,
    widget.borderWidth, widget.radius, widget.alpha,
  ])
  const cached = dropdownViewCache.get(key)
  if (cached) return cached
  const view = dropdownGeometry(widget, project.fonts)
  if (dropdownViewCache.size > 8) dropdownViewCache.clear()
  dropdownViewCache.set(key, view)
  return view
}

/* ---------------- 标签页首帧视图 ---------------- */

const tabviewViewCache = new Map()

function tabviewView(widget) {
  const key = JSON.stringify([
    widget.id, widget.w, widget.h, widget.tabs, widget.active,
    widget.font, fontPx(widget.font), widget.barHeight,
    widget.bgColor, widget.borderColor, widget.textColor, widget.textActiveColor,
    widget.borderWidth, widget.radius, widget.alpha,
  ])
  const cached = tabviewViewCache.get(key)
  if (cached) return cached
  const view = tabviewGeometry(widget, project.fonts)
  if (tabviewViewCache.size > 8) tabviewViewCache.clear()
  tabviewViewCache.set(key, view)
  return view
}

/* ---------------- 选择 / 拖拽 / 缩放 ---------------- */

function isSelected(widget) {
  return selectedIds.value.includes(widget.id)
}

function syncPrimarySelection() {
  if (!selectedIds.value.length) {
    selectedId.value = null
    return
  }
  if (!selectedIds.value.includes(selectedId.value)) {
    selectedId.value = selectedIds.value[selectedIds.value.length - 1]
  }
}

function selectWidget(id, event) {
  if (parentPickMode.value) cancelParentPick()
  if (!id) {
    clearSelection()
    return
  }
  const widget = project.widgets.find((w) => w.id === id)
  if (!widget) return
  const additive = !!(event && (event.ctrlKey || event.metaKey || event.shiftKey))
  const groupIds = widget.groupId
    ? project.widgets.filter((w) => w.groupId === widget.groupId).map((w) => w.id)
    : [widget.id]

  if (additive) {
    const allSelected = groupIds.every((gid) => selectedIds.value.includes(gid))
    if (allSelected) {
      selectedIds.value = selectedIds.value.filter((gid) => !groupIds.includes(gid))
    } else {
      selectedIds.value = [...new Set([...selectedIds.value, ...groupIds])]
    }
  } else {
    selectedIds.value = [...new Set(groupIds)]
  }

  if (selectedIds.value.includes(id)) selectedId.value = id
  syncPrimarySelection()
  if (selectedId.value) activeTab.value = 'inspect'
}

function clearSelection() {
  if (parentPickMode.value) cancelParentPick()
  selectedId.value = null
  selectedIds.value = []
}

/* 选中画布上的全部控件（含隐藏控件），供 Ctrl / Cmd + A 与「编辑」菜单调用 */
function selectAllWidgets() {
  selectedIds.value = project.widgets.map((widget) => widget.id)
  // 保留已有主选中项，便于右侧检查器继续显示同一个控件；没有则取第一个
  if (!selectedIds.value.includes(selectedId.value)) {
    selectedId.value = selectedIds.value[0] || null
  }
  if (selectedId.value) activeTab.value = 'inspect'
}

function startDrag(event, widget, handle) {
  if (event.button !== 0 || busy.value) return
  if (parentPickMode.value) {
    // 拾取父控件模式下，点击控件不进入拖动，而是把它设为当前控件的父控件
    event.preventDefault()
    event.stopPropagation()
    applyPickedParent(widget)
    return
  }
  event.preventDefault()
  event.stopPropagation()

  if (event.ctrlKey || event.metaKey || event.shiftKey) {
    selectWidget(widget.id, event)
    return
  }
  if (!isSelected(widget)) selectWidget(widget.id)

  const ids = selectedIds.value.length ? selectedIds.value.slice() : [widget.id]
  const originals = new Map()
  project.widgets.forEach((item) => {
    if (ids.includes(item.id)) {
      originals.set(item.id, { x: item.x, y: item.y, w: item.w, h: item.h })
    }
  })
  // 拖动标签页时，挂在它下面的控件要跟着一起移动（保持相对位置）
  const followers = new Map()
  if (!handle) {
    collectChildWidgets(project.widgets, ids).forEach(({ widget: child, anchorId }) => {
      followers.set(child.id, { x: child.x, y: child.y, w: child.w, h: child.h, anchorId })
    })
  }
  dragState = {
    ids,
    primaryId: widget.id,
    handle: handle || '',
    startX: event.clientX,
    startY: event.clientY,
    originals,
    followers,
    moved: false,
  }
  window.addEventListener('mousemove', onDragMove)
  window.addEventListener('mouseup', onDragEnd)
}

/** 按父控件（选中集合里的祖先）的实际位移同步跟随控件。 */
function syncDragFollowers() {
  if (!dragState) return
  dragState.followers.forEach((orig, id) => {
    const child = project.widgets.find((w) => w.id === id)
    const anchor = project.widgets.find((w) => w.id === orig.anchorId)
    const anchorOrig = dragState.originals.get(orig.anchorId)
    if (!child || !anchor || !anchorOrig) return
    child.x = orig.x + (anchor.x - anchorOrig.x)
    child.y = orig.y + (anchor.y - anchorOrig.y)
  })
}

function onDragMove(event) {
  if (!dragState) return
  const dx = (event.clientX - dragState.startX) / scale.value
  const dy = (event.clientY - dragState.startY) / scale.value
  if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) dragState.moved = true

  const step = gridSnap.value ? Math.max(1, gridSize.value) : 1
  const snap = (value) => Math.round(value / step) * step

  if (!dragState.handle) {
    dragState.originals.forEach((orig, id) => {
      const widget = project.widgets.find((w) => w.id === id)
      if (!widget) return
      const maxX = Math.max(0, project.width - Math.max(1, orig.w))
      const maxY = Math.max(0, project.height - Math.max(1, orig.h))
      widget.x = clamp(snap(orig.x + dx), 0, maxX)
      widget.y = clamp(snap(orig.y + dy), 0, maxY)
    })
    syncDragFollowers()
    return
  }

  const widget = project.widgets.find((w) => w.id === dragState.primaryId)
  const orig = dragState.originals.get(dragState.primaryId)
  if (!widget || !orig) return
  const minH = widget.type === 'line' ? 0 : 8

  let left = orig.x
  let top = orig.y
  let right = orig.x + orig.w
  let bottom = orig.y + orig.h
  if (dragState.handle.includes('w')) left = snap(orig.x + dx)
  if (dragState.handle.includes('e')) right = snap(orig.x + orig.w + dx)
  if (dragState.handle.includes('n')) top = snap(orig.y + dy)
  if (dragState.handle.includes('s')) bottom = snap(orig.y + orig.h + dy)

  left = clamp(left, 0, project.width - 8)
  right = clamp(right, left + 8, project.width)
  top = clamp(top, 0, project.height - Math.max(1, minH))
  bottom = clamp(bottom, top + minH, project.height)

  if (isCircularWidget(widget)) {
    // 正圆控件等比缩放：单边手柄也只改变直径，不会产生椭圆
    const box = circularResizeBox(
      { left, top, right, bottom },
      dragState.handle,
      orig,
      { width: project.width, height: project.height },
      Math.max(1, minH),
    )
    left = box.left
    top = box.top
    right = box.right
    bottom = box.bottom
  }

  widget.x = left
  widget.y = top
  widget.w = Math.max(1, right - left)
  widget.h = Math.max(minH, bottom - top)
  if (isCircularWidget(widget)) normalizeCircularSize(widget)
  normalizeSwitchMargin(widget)
}

function snapWidgetToGrid(widget, snapSize = true) {
  if (!gridSnap.value) return
  const grid = Math.max(4, gridSize.value || 16)
  let width = Math.max(1, widget.w)
  let height = Math.max(1, widget.h)
  if (snapSize && !isIconWidget(widget)) {
    width = Math.max(grid, Math.round(width / grid) * grid)
    height = widget.type === 'line' ? widget.h : Math.max(grid, Math.round(height / grid) * grid)
  }
  width = Math.min(width, project.width)
  height = Math.min(height, project.height)
  if (isCircularWidget(widget)) {
    // 画布宽高不同时，上面的分别裁剪可能把圆变成椭圆，这里重新统一直径
    width = Math.min(width, height)
    height = width
  }
  widget.w = width
  widget.h = height
  if (isCircularWidget(widget)) normalizeCircularSize(widget)
  normalizeSwitchMargin(widget)
  widget.x = clamp(Math.round(widget.x / grid) * grid, 0, Math.max(0, project.width - Math.max(1, width)))
  widget.y = clamp(Math.round(widget.y / grid) * grid, 0, Math.max(0, project.height - Math.max(1, height)))
}

function setGridSize(value) {
  gridSize.value = clampNumber(value, 4, 128, 16)
}

function startBottomResize(event) {
  if (event.button !== 0) return
  event.preventDefault()
  bottomResizing.value = true
  bottomResizeStart = {
    y: event.clientY,
    height: bottomHeight.value,
    max: Math.max(120, (viewport.h || 300) + bottomHeight.value - 120),
  }
  window.addEventListener('mousemove', onBottomResizeMove)
  window.addEventListener('mouseup', onBottomResizeEnd)
}

function onBottomResizeMove(event) {
  if (!bottomResizeStart) return
  const delta = bottomResizeStart.y - event.clientY
  bottomHeight.value = clamp(Math.round(bottomResizeStart.height + delta), 80, bottomResizeStart.max)
}

function onBottomResizeEnd() {
  window.removeEventListener('mousemove', onBottomResizeMove)
  window.removeEventListener('mouseup', onBottomResizeEnd)
  bottomResizeStart = null
  bottomResizing.value = false
}

function onDragEnd() {
  window.removeEventListener('mousemove', onDragMove)
  window.removeEventListener('mouseup', onDragEnd)
  if (dragState && dragState.moved) {
    if (gridSnap.value) {
      dragState.ids.forEach((id) => {
        const widget = project.widgets.find((w) => w.id === id)
        if (widget) snapWidgetToGrid(widget)
      })
    }
    // 对齐网格后重新按父控件位移贴回跟随控件，避免相对位置漂移
    syncDragFollowers()
    pushHistory()
  }
  dragState = null
}

function onCanvasMouseMove(event) {
  if (!canvasRef.value) return
  const rect = canvasRef.value.getBoundingClientRect()
  mousePos.x = Math.round((event.clientX - rect.left) / scale.value)
  mousePos.y = Math.round((event.clientY - rect.top) / scale.value)
}

/* ---------------- 拖入新组件（鼠标拖拽，兼容 Tauri WebView2） ---------------- */

function startWidgetDrag(event, type) {
  startPaletteDrag(event, { kind: 'widget', type, label: WIDGET_DEFS[type]?.name || type })
}

function startIconDrag(event, glyph) {
  const font = builtinFonts.value.find((item) => item.file === iconFontFile.value)
  if (!font) {
    setMessage('请先选择图标字体', 'error')
    return
  }
  startPaletteDrag(event, {
    kind: 'icon',
    glyph,
    icon: {
      file: font.file,
      name: font.name,
      path: font.path,
      code: glyph.code,
      char: glyph.char,
      glyphName: glyph.name,
    },
    label: `${glyph.name}  U+${glyph.code.toString(16).toUpperCase()}`,
  })
}

function startPaletteDrag(event, payload) {
  if (event.button !== 0 || busy.value) return
  event.preventDefault()
  suppressPaletteClick = false
  paletteDragState = {
    ...payload,
    startX: event.clientX,
    startY: event.clientY,
    active: false,
    overCanvas: false,
  }
  window.addEventListener('mousemove', onPaletteDragMove)
  window.addEventListener('mouseup', onPaletteDragEnd)
}

function createPaletteGhost(label) {
  const ghost = document.createElement('div')
  ghost.textContent = label || '控件'
  Object.assign(ghost.style, {
    position: 'fixed',
    left: '-9999px',
    top: '-9999px',
    zIndex: '99999',
    pointerEvents: 'none',
    padding: '4px 10px',
    borderRadius: '4px',
    background: '#2f3b30',
    border: '1px solid #7fb07f',
    color: '#d6f0d6',
    font: '12px "Segoe UI", "Microsoft YaHei", sans-serif',
    whiteSpace: 'nowrap',
    boxShadow: '0 6px 18px rgba(0,0,0,.4)',
  })
  document.body.appendChild(ghost)
  paletteGhost = ghost
}

function canvasPointAt(clientX, clientY) {
  const rect = canvasRef.value?.getBoundingClientRect()
  if (!rect || clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null
  return {
    x: (clientX - rect.left) / scale.value,
    y: (clientY - rect.top) / scale.value,
  }
}

function onPaletteDragMove(event) {
  const state = paletteDragState
  if (!state) return
  if (!state.active) {
    if (Math.abs(event.clientX - state.startX) < 4 && Math.abs(event.clientY - state.startY) < 4) return
    state.active = true
    createPaletteGhost(state.label)
  }
  event.preventDefault()
  state.overCanvas = !!canvasPointAt(event.clientX, event.clientY)
  canvasRef.value?.classList.toggle('ds-drop-active', state.overCanvas)
  if (paletteGhost) {
    paletteGhost.style.left = `${event.clientX + 12}px`
    paletteGhost.style.top = `${event.clientY + 12}px`
    paletteGhost.style.opacity = state.overCanvas ? '1' : '0.65'
  }
}

function suppressClickOnce() {
  suppressPaletteClick = true
  // click 与 mouseup 在同一轮任务中派发；若没有 click（落点在画布上），下一轮自动复位
  setTimeout(() => { suppressPaletteClick = false }, 0)
}

function onPaletteDragEnd(event) {
  window.removeEventListener('mousemove', onPaletteDragMove)
  window.removeEventListener('mouseup', onPaletteDragEnd)
  const state = paletteDragState
  paletteDragState = null
  paletteGhost?.remove()
  paletteGhost = null
  canvasRef.value?.classList.remove('ds-drop-active')
  if (!state) return
  if (!state.active) {
    // 单击：直接在这里添加，并抑制紧随的 click（不依赖 click 是否派发）
    suppressClickOnce()
    applyPaletteClick(state)
    return
  }
  suppressClickOnce() // 抑制拖拽结束后紧随的 click
  const point = canvasPointAt(event.clientX, event.clientY)
  if (!point) return
  if (state.kind === 'icon' && state.icon) {
    const { file, name, path, code, char, glyphName } = state.icon
    createIconWidget({ file, name, path }, { code, char, name: glyphName }, point.x, point.y)
  } else if (state.kind === 'widget' && WIDGET_DEFS[state.type]) {
    addWidget(state.type, point.x, point.y)
  }
}

function cancelPaletteDrag() {
  window.removeEventListener('mousemove', onPaletteDragMove)
  window.removeEventListener('mouseup', onPaletteDragEnd)
  paletteDragState = null
  paletteGhost?.remove()
  paletteGhost = null
  canvasRef.value?.classList.remove('ds-drop-active')
}

function applyPaletteClick(state) {
  if (state.kind === 'icon' && state.glyph) addIconWidget(state.glyph)
  else if (state.kind === 'widget' && WIDGET_DEFS[state.type]) addWidgetFromPalette(state.type)
}

function consumePaletteClick() {
  if (!suppressPaletteClick) return false
  suppressPaletteClick = false
  return true
}

function onWidgetTileClick(type) {
  if (consumePaletteClick()) return
  addWidgetFromPalette(type)
}

function onIconCellClick(glyph) {
  if (consumePaletteClick()) return
  addIconWidget(glyph)
}

function addWidgetFromPalette(type) {
  addWidget(type, project.width / 2, project.height / 2)
}

function addWidget(type, centerX, centerY) {
  const widget = createWidget(type, 0, 0)
  widget.x = clamp(Math.round(centerX - widget.w / 2), 0, Math.max(0, project.width - widget.w))
  widget.y = clamp(Math.round(centerY - widget.h / 2), 0, Math.max(0, project.height - Math.max(1, widget.h)))
  project.widgets.push(widget)
  selectedId.value = widget.id
  selectedIds.value = [widget.id]
  activeTab.value = 'inspect'
  pushHistory()
}

/* ---------------- 属性编辑 ---------------- */

function isSwitchMarginField(field) {
  return field.key === 'margin' && selectedWidget.value?.type === 'switch'
}

function numberFieldMin(field) {
  return isSwitchMarginField(field) ? -switchMaxMargin(selectedWidget.value?.h) : field.min
}

function numberFieldMax(field) {
  return isSwitchMarginField(field) ? switchMaxMargin(selectedWidget.value?.h) : field.max
}

function onFieldInput(field, event) {
  if (!selectedWidget.value) return
  const target = event.target
  let value
  if (field.type === 'checkbox') value = target.checked
  else if (field.type === 'number') value = target.value === '' ? 0 : Number(target.value)
  else value = target.value

  if (selectedWidget.value.type === 'icon' && field.key === 'size') {
    const size = clampNumber(value, 8, 128, 24)
    selectedWidget.value.size = size
    selectedWidget.value.w = size + 6
    selectedWidget.value.h = size + 6
    scheduleHistory()
    return
  }

  if (isCircularWidget(selectedWidget.value) && (field.key === 'w' || field.key === 'h')) {
    // 正圆控件必须保持正圆：修改宽或高时，另一个同步为同一数值
    const size = Number.isFinite(value) ? value : 0
    selectedWidget.value.w = size
    selectedWidget.value.h = size
    normalizeCircularSize(selectedWidget.value)
    scheduleHistory()
    return
  }

    selectedWidget.value[field.key] = value
    if (selectedWidget.value.type === 'ring' && field.key === 'width') normalizeCircularSize(selectedWidget.value)
    // margin 的合法范围依赖高度：输入时钳制，改高度时同步收回
  if (selectedWidget.value.type === 'switch') {
    if (field.key === 'margin') selectedWidget.value.margin = clampSwitchMargin(value, selectedWidget.value.h)
    else normalizeSwitchMargin(selectedWidget.value)
  }
  scheduleHistory()
}

function menuEditorPages() {
  const widget = selectedWidget.value
  if (!widget) return []
  if (!Array.isArray(widget.pages)) widget.pages = createMenuPages()
  return widget.pages
}

function menuTargetOptions(widget, currentId) {
  return menuPages(widget)
    .filter((page) => page.id !== currentId)
    .map((page) => ({ value: page.id, label: page.title || page.id }))
}

function onMenuPageTitleInput(pageIndex, event) {
  menuEditorPages()[pageIndex].title = event.target.value
  scheduleHistory()
}

function addMenuPage() {
  const pages = menuEditorPages()
  if (pages.length >= MENU_MAX_PAGES) return
  pages.push({
    id: `page${Date.now().toString(36)}${pages.length}`,
    title: `页面 ${pages.length + 1}`,
    items: [{ text: '菜单项', type: 'action', iconId: '' }],
  })
  scheduleHistory()
}

function removeMenuPage(pageIndex) {
  if (pageIndex <= 0) return
  const pages = menuEditorPages()
  const removedId = pages[pageIndex].id
  pages.splice(pageIndex, 1)
  // 子页面被删掉后，指向它的条目退回普通动作项，避免悬空引用
  pages.forEach((page) => page.items.forEach((item) => {
    if (item.type === 'submenu' && item.target === removedId) item.type = 'action'
  }))
  scheduleHistory()
}

function addMenuItem(pageIndex) {
  menuEditorPages()[pageIndex].items.push({ text: '菜单项', type: 'action', iconId: '' })
  scheduleHistory()
}

function removeMenuItem(pageIndex, itemIndex) {
  menuEditorPages()[pageIndex].items.splice(itemIndex, 1)
  scheduleHistory()
}

function onMenuItemInput(pageIndex, itemIndex, event) {
  menuEditorPages()[pageIndex].items[itemIndex].text = event.target.value
  scheduleHistory()
}

function onMenuItemType(pageIndex, itemIndex, event) {
  const pages = menuEditorPages()
  const page = pages[pageIndex]
  const item = page.items[itemIndex]
  item.type = event.target.value
  if (item.type === 'submenu') {
    const candidate = pages.find((other) => other.id !== page.id)
    item.target = candidate ? candidate.id : ''
  } else {
    item.target = ''
  }
  scheduleHistory()
}

function onMenuSubmenuTarget(pageIndex, itemIndex, event) {
  menuEditorPages()[pageIndex].items[itemIndex].target = event.target.value
  scheduleHistory()
}

function onProjectNameInput(event) {
  project.name = event.target.value
  scheduleHistory()
}

function onProjectColorInput(value) {
  project.bgColor = value
  scheduleHistory()
}

function updateCommon(field, event) {
  onFieldInput(field, event)
}

/* ---------------- 图层操作 ---------------- */

function deleteSelected() {
  if (!selectedIds.value.length) return
  const ids = new Set(selectedIds.value)
  project.widgets = project.widgets.filter((widget) => !ids.has(widget.id))
  selectedId.value = null
  selectedIds.value = []
  pushHistory()
}

function duplicateSelected() {
  if (!selectedWidget.value) return
  const copy = JSON.parse(JSON.stringify(selectedWidget.value))
  copy.id = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
  copy.name = `${copy.name || copy.type} 副本`
  delete copy.groupId
  copy.x = clamp(copy.x + 12, 0, Math.max(0, project.width - copy.w))
  copy.y = clamp(copy.y + 12, 0, Math.max(0, project.height - Math.max(1, copy.h)))
  project.widgets.push(copy)
  selectedId.value = copy.id
  selectedIds.value = [copy.id]
  pushHistory()
}

function moveLayer(dir) {
  if (!selectedId.value) return
  const index = project.widgets.findIndex((w) => w.id === selectedId.value)
  const target = index + dir
  if (index < 0 || target < 0 || target >= project.widgets.length) return
  const [item] = project.widgets.splice(index, 1)
  project.widgets.splice(target, 0, item)
  pushHistory()
}

function toggleHidden(widget) {
  widget.hidden = !widget.hidden
  pushHistory()
}

/* ---------------- 对齐 / 分布 / 缩放 / 组合 ---------------- */

function selectionBounds(list) {
  const x1 = Math.min(...list.map((w) => w.x))
  const y1 = Math.min(...list.map((w) => w.y))
  const x2 = Math.max(...list.map((w) => w.x + Math.max(1, w.w)))
  const y2 = Math.max(...list.map((w) => w.y + Math.max(1, w.h)))
  return { x1, y1, x2, y2 }
}

function alignSelection(mode) {
  const list = selectedWidgets.value
  if (!list.length) return
  const single = list.length === 1
  const bounds = single
    ? { x1: 0, y1: 0, x2: project.width, y2: project.height }
    : selectionBounds(list)
  const width = bounds.x2 - bounds.x1
  const height = bounds.y2 - bounds.y1

  list.forEach((widget) => {
    if (mode === 'left') widget.x = Math.round(bounds.x1)
    else if (mode === 'hcenter') widget.x = Math.round(bounds.x1 + (width - widget.w) / 2)
    else if (mode === 'right') widget.x = Math.round(bounds.x2 - widget.w)
    else if (mode === 'top') widget.y = Math.round(bounds.y1)
    else if (mode === 'vcenter') widget.y = Math.round(bounds.y1 + (height - Math.max(1, widget.h)) / 2)
    else if (mode === 'bottom') widget.y = Math.round(bounds.y2 - Math.max(1, widget.h))
    widget.x = clamp(widget.x, 0, Math.max(0, project.width - Math.max(1, widget.w)))
    widget.y = clamp(widget.y, 0, Math.max(0, project.height - Math.max(1, widget.h)))
  })
  pushHistory()
}

function distributeSelection(axis) {
  const list = selectedWidgets.value.slice()
  if (list.length < 3) return

  if (axis === 'h') {
    list.sort((a, b) => a.x - b.x)
    const first = list[0]
    const last = list[list.length - 1]
    const total = list.reduce((sum, widget) => sum + Math.max(1, widget.w), 0)
    const span = last.x + last.w - first.x
    const gap = (span - total) / (list.length - 1)
    let cursor = first.x
    list.forEach((widget) => {
      widget.x = Math.round(cursor)
      cursor += Math.max(1, widget.w) + gap
    })
  } else {
    list.sort((a, b) => a.y - b.y)
    const first = list[0]
    const last = list[list.length - 1]
    const total = list.reduce((sum, widget) => sum + Math.max(1, widget.h), 0)
    const span = last.y + Math.max(1, last.h) - first.y
    const gap = (span - total) / (list.length - 1)
    let cursor = first.y
    list.forEach((widget) => {
      widget.y = Math.round(cursor)
      cursor += Math.max(1, widget.h) + gap
    })
  }
  pushHistory()
}

function scaleSelection(factor) {
  const list = selectedWidgets.value
  if (!list.length) return
  list.forEach((widget) => {
    const centerX = widget.x + Math.max(1, widget.w) / 2
    const centerY = widget.y + Math.max(1, widget.h) / 2
    if (isIconWidget(widget)) {
      const size = clamp(Math.round(iconFontSize(widget) * factor), 8, 128)
      if (widget.type === 'icon') widget.size = size
      else widget.iconSize = size
      widget.w = size + 6
      widget.h = size + 6
    } else {
      widget.w = Math.max(4, Math.round(widget.w * factor))
      widget.h = widget.type === 'line' ? widget.h : Math.max(4, Math.round(Math.max(1, widget.h) * factor))
    }
    widget.x = clamp(Math.round(centerX - widget.w / 2), 0, Math.max(0, project.width - widget.w))
    widget.y = clamp(Math.round(centerY - Math.max(1, widget.h) / 2), 0, Math.max(0, project.height - Math.max(1, widget.h)))
    snapWidgetToGrid(widget)
    normalizeSwitchMargin(widget)
    if (isCircularWidget(widget)) {
      normalizeCircularSize(widget)
      widget.x = clamp(widget.x, 0, Math.max(0, project.width - widget.w))
      widget.y = clamp(widget.y, 0, Math.max(0, project.height - widget.h))
    }
  })
  pushHistory()
}

function mergeSelected() {
  const list = selectedWidgets.value
  if (list.length < 2) return
  const groupId = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
  list.forEach((widget) => {
    widget.groupId = groupId
  })
  pushHistory()
  setMessage(`已合并 ${list.length} 个控件为一个组合`, 'success')
}

function ungroupSelected() {
  const groups = new Set(selectedWidgets.value.map((widget) => widget.groupId).filter(Boolean))
  if (!groups.size) return
  project.widgets.forEach((widget) => {
    if (groups.has(widget.groupId)) delete widget.groupId
  })
  pushHistory()
  setMessage('已取消组合', 'success')
}

/* ---------------- 缩放 / 视图 ---------------- */

function updateViewportSize() {
  if (!viewportRef.value) return
  const rect = viewportRef.value.getBoundingClientRect()
  viewport.w = rect.width
  viewport.h = rect.height
}

function stepZoom(dir) {
  const options = [0.5, 0.75, 1, 1.5, 2]
  const current = scale.value
  if (dir > 0) {
    zoomMode.value = String(options.find((v) => v > current + 0.001) || 2)
  } else {
    zoomMode.value = String([...options].reverse().find((v) => v < current - 0.001) || 0.5)
  }
}

function fitZoom() {
  zoomMode.value = 'fit'
}

/* ---------------- 菜单 ---------------- */

function toggleMenu(name) {
  menuOpen.value = menuOpen.value === name ? '' : name
}

function menuDo(action) {
  menuOpen.value = ''
  const actions = {
    new: newProject,
    import: importProjectFile,
    save: saveProjectFile,
    undo,
    redo,
    selectAll: selectAllWidgets,
    duplicate: duplicateSelected,
    delete: deleteSelected,
    export: exportCFile,
    run: runSimulation,
    stop: stopSimulation,
    fit: fitZoom,
    help: showHelp,
  }
  const fn = actions[action]
  if (fn) fn()
}

function showHelp() {
  setMessage('拖动左侧组件到画布；选中组件后在右侧检查器调整参数；点击工具栏播放按钮可用 SGL + SDL2 仿真运行。', 'info')
}

/* ---------------- SGL 库配置 ---------------- */

function openSglConfig() {
  menuOpen.value = ''
  showSglConfig.value = true
}

function onSglConfigSaved(payload) {
  const path = payload?.path ? `（${payload.path}）` : ''
  logConsole(`SGL 配置已保存${path}；下次运行仿真会按新配置全量重编译 SGL。`, 'success')
}

/* ---------------- 消息 / 控制台 ---------------- */

function logConsole(text, type = 'info') {
  const now = new Date()
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
  consoleLog.value.unshift({ time, text: String(text), type })
  if (consoleLog.value.length > 200) consoleLog.value.pop()
}

function clearConsole() {
  consoleLog.value = []
}

function appendBuildLog(line) {
  const text = String(line ?? '')
  if (!text) return
  buildLogs.value.push(text)
  if (buildLogs.value.length > 600) {
    buildLogs.value.splice(0, buildLogs.value.length - 600)
  }
  nextTick(() => {
    const el = buildLogRef.value
    const scroller = el ? el.closest('.ds-bottom-body') : null
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  })
}

function clearBuildLogs() {
  buildLogs.value = []
}

function setMessage(text, type = 'info') {
  message.value = { text, type }
  logConsole(text, type)
  if (messageTimer) clearTimeout(messageTimer)
  if (type !== 'error') {
    messageTimer = setTimeout(() => {
      message.value = null
    }, 5000)
  }
}

/* ---------------- 文件操作 ---------------- */

async function saveProjectFile() {
  try {
    const path = await save({
      title: '保存设计稿',
      defaultPath: `${project.name || 'ui_design'}.sgld`,
      filters: [{ name: 'SGL 设计稿', extensions: ['sgld'] }, { name: 'JSON', extensions: ['json'] }],
    })
    if (!path) return
    // 设计稿文件自包含背景图数据，拷到别的机器打开也能还原（本地缓存只用于自动恢复）
    const payload = { ...project }
    if (bgAsset && project.bgImage && bgAsset.id === project.bgImage.id) {
      payload.bgImageAsset = bgAsset
    }
    await writeTextFile(path, JSON.stringify(payload, null, 2))
    setMessage(`设计稿已保存：${path}`, 'success')
  } catch (err) {
    setMessage(`保存失败：${err}`, 'error')
  }
}

async function importProjectFile() {
  try {
    const selected = await open({
      title: '打开设计稿',
      multiple: false,
      filters: [{ name: 'SGL 设计稿', extensions: ['sgld', 'json'] }],
    })
    if (!selected) return
    const path = Array.isArray(selected) ? selected[0] : selected
    const content = await readTextFile(path)
    const data = JSON.parse(content)
    const asset = normalizeBackgroundAsset(data.bgImageAsset)
    delete data.bgImageAsset
    replaceProject(data)
    if (asset && (!data.bgImage?.id || asset.id === data.bgImage.id)) {
      project.bgImage = {
        id: asset.id, name: asset.name, width: asset.width, height: asset.height,
      }
      activateBgAsset(asset)
    } else {
      activateBgAsset(null)
      project.bgImage = null
    }
    selectedId.value = null
    selectedIds.value = []
    pushHistory()
    setMessage('设计稿已导入', 'success')
  } catch (err) {
    setMessage(`导入失败：${err}`, 'error')
  }
}

/* 记录自动开启内置字体宏的结果，导出提示里复用 */
function noteEnabledFonts(enabled) {
  if (!enabled.length) return ''
  logConsole(`已自动开启内置字体配置：${enabled.join('、')}`, 'info')
  return '（已自动开启用到的内置字体）'
}

/* 导出 C 代码时一并带上 SGL 配置：优先用配置页里当前编辑的内容（含未保存修改），
 * 否则读取真正参与仿真编译的 sgl_config.h；读取失败时交给 Rust 侧从源码树兜底。
 * 界面用到的内置点阵字体必须在配置里打开对应宏，否则目标工程编译会报未定义符号。 */
async function resolveSglConfigForExport() {
  const fonts = collectBuiltinFonts(project)
  const dialog = sglConfigDialogRef.value
  if (typeof dialog?.currentHeader === 'function' && dialog.isDirty()) {
    if (dialog.hasErrors()) throw new Error('SGL 配置中有不合法的值，请先修正后再导出')
    const { text, enabled } = enableBuiltinFontMacros(dialog.currentHeader(), fonts)
    const fontNote = noteEnabledFonts(enabled)
    return { content: text, note: `${fontNote}（含配置页未保存的修改）` }
  }
  try {
    const data = await invoke('sgl_config_read')
    // 源码树里若没有配置文件，按 sgl_cfgfix.h 的默认值完整生成一份
    const content = data.config?.trim()
      ? data.config
      : buildConfigHeader(createConfigItems(data.cfgfix || '', ''))
    const { text, enabled } = enableBuiltinFontMacros(content, fonts)
    return { content: text, note: noteEnabledFonts(enabled) }
  } catch (err) {
    logConsole(`读取 SGL 配置失败，导出时将由后端读取源码树中的 sgl_config.h：${err}`, 'info')
    return { content: null, note: '' }
  }
}

/* 运行仿真前把用到的内置字体宏写进实际参与编译的 sgl_config.h，避免链接缺字体符号。 */
async function ensureBuiltinFontConfig() {
  const fonts = collectBuiltinFonts(project)
  if (!fonts.length) return
  try {
    const data = await invoke('sgl_config_read')
    const content = data.config?.trim()
      ? data.config
      : buildConfigHeader(createConfigItems(data.cfgfix || '', ''))
    const { text, enabled } = enableBuiltinFontMacros(content, fonts)
    if (!enabled.length) return
    await invoke('sgl_config_write', { content: text })
    logConsole(`已自动开启内置字体配置：${enabled.join('、')}`, 'info')
  } catch (err) {
    logConsole(`自动开启内置字体配置失败，仿真仍会继续：${err}`, 'error')
  }
}

async function exportCFile() {
  try {
    // 只选目录；SGL 内置点阵字体属于目标工程自带，这里只导出 UI 源码、sgl_config.h 与新生成的字体 C 文件
    const selected = await open({
      title: '选择 C 代码导出目录（含 SGL 配置）',
      directory: true,
      multiple: false,
    })
    if (!selected) return
    const outputDir = Array.isArray(selected) ? selected[0] : selected

    const { content: sglConfig, note: configNote } = await resolveSglConfigForExport()
    const groups = collectIconGroups(project, resolveIconPath)
    const uiFonts = collectUiFontGroups(project)
    const background = backgroundPayload()
    const files = await invoke('designer_export_c_files', {
      outputDir,
      uiCode: generatedCode.value,
      uiFileName: `${project.name || 'ui_design'}.c`,
      groups,
      uiFonts,
      sglConfig,
      background,
    })

    const list = Array.isArray(files) ? files : []
    const names = list.map((file) => String(file).split(/[\\/]/).pop())
    const hint = '提示：把 sgl_config.h 放到目标工程的 sgl_src/ 目录；'
      + (background
        ? 'designer_bg_image.c（画布背景图）需与 UI 源码一起加入编译。'
        : '生成的字体 C 文件需与 UI 源码一起加入编译。')
    logConsole(`导出目录：${outputDir}\n${names.join('\n')}\n${hint}`, 'info')
    const summary = names.length > 3
      ? `${names.slice(0, 3).join('、')} 等 ${names.length} 个`
      : names.join('、')
    setMessage(
      `已导出 ${list.length} 个文件到 ${outputDir}${configNote}${summary ? `：${summary}` : ''}；` +
      (background ? '背景图 C 文件需与 UI 源码一起编译' : '把 sgl_config.h 放到目标工程 sgl_src/ 下'),
      'success',
    )
  } catch (err) {
    setMessage(`导出失败：${err}`, 'error')
  }
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(generatedCode.value)
    setMessage(
      project.bgImage
        ? '已复制 UI 代码；背景图片数据在 designer_bg_image.c，请用「导出 C 代码」一并导出'
        : '已复制到剪贴板',
      'success',
    )
  } catch (err) {
    setMessage('复制失败，请手动选择代码复制', 'error')
  }
}

function newProject() {
  if (!window.confirm('新建会清空当前画布，是否继续？')) return
  replaceProject(createProject())
  bgSourceCache.clear()
  activateBgAsset(null)
  selectedId.value = null
  selectedIds.value = []
  pushHistory()
}

/* ---------------- 仿真 ---------------- */

async function runSimulation() {
  if (busy.value) return
  busy.value = true
  clearBuildLogs()
  bottomTab.value = 'build'
  bottomCollapsed.value = false
  try {
    const iconGroups = collectIconGroups(project, resolveIconPath)
    const uiFonts = collectUiFontGroups(project)
    const background = backgroundPayload()
    // 用到的内置字体必须先写进 sgl_config.h，否则仿真链接会报字体符号未定义
    await ensureBuiltinFontConfig()
    // 编译进度与启动结果由 Rust 通过 designer-build-log 实时写入底部「编译」面板，
    // 不在画布上方弹出「编译完成」等提示
    await invoke('designer_run_simulation', {
      code: generatedCode.value,
      width: project.width,
      height: project.height,
      title: `SGL Designer - ${project.name || 'main_screen'}`,
      iconGroups,
      uiFonts,
      background,
    })
  } catch (err) {
    const text = String(err)
    appendBuildLog(`[ERROR] ${text}`)
    logConsole(text, 'error')
  } finally {
    busy.value = false
  }
}

async function stopSimulation() {
  try {
    await invoke('designer_stop_simulation')
    logConsole('已停止仿真窗口', 'success')
  } catch (err) {
    logConsole(String(err), 'error')
  }
}

/* ---------------- 键盘快捷键 ---------------- */

function isEditableTarget(target) {
  if (!target) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

function onKeyDown(event) {
  if (isEditableTarget(event.target)) return
  if (parentPickMode.value && event.key === 'Escape') {
    event.preventDefault()
    cancelParentPick()
    setMessage('已取消父控件拾取', 'info')
    return
  }
  const mod = event.ctrlKey || event.metaKey
  if (mod && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
    return
  }
  if (mod && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    redo()
    return
  }
  if (mod && event.key.toLowerCase() === 's') {
    event.preventDefault()
    saveProjectFile()
    return
  }
  if (mod && event.key.toLowerCase() === 'd') {
    event.preventDefault()
    duplicateSelected()
    return
  }
  if (mod && event.key.toLowerCase() === 'a') {
    // 阻止 WebView 默认的「全选页面文本」，改为全选画布控件
    event.preventDefault()
    selectAllWidgets()
    return
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (selectedId.value) {
      event.preventDefault()
      deleteSelected()
    }
    return
  }
  if (event.key === 'Escape') {
    menuOpen.value = ''
    clearSelection()
    return
  }
  if (selectedWidget.value && event.key.startsWith('Arrow')) {
    event.preventDefault()
    const step = event.shiftKey ? 10 : 1
    const w = selectedWidget.value
    if (event.key === 'ArrowLeft') w.x = Math.max(0, w.x - step)
    if (event.key === 'ArrowRight') w.x = Math.min(Math.max(0, project.width - w.w), w.x + step)
    if (event.key === 'ArrowUp') w.y = Math.max(0, w.y - step)
    if (event.key === 'ArrowDown') w.y = Math.min(Math.max(0, project.height - Math.max(1, w.h)), w.y + step)
    scheduleHistory()
  }
}

/* ---------------- 内置图标字体 ---------------- */

function base64ToBytes(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function iconFaceFamily(file) {
  return `sglIconFont_${String(file).replace(/[^a-zA-Z0-9]/g, '_')}`
}

async function registerIconFace(file, bytes) {
  if (iconFontFamilies[file]) return
  const mime = /\.otf$/i.test(file) ? 'font/otf' : 'font/ttf'
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
  try {
    const face = new FontFace(iconFaceFamily(file), `url(${url})`)
    await face.load()
    document.fonts.add(face)
    iconFontFamilies[file] = iconFaceFamily(file)
    iconFontObjectUrls[file] = url
    iconFontFaces.set(file, face)
  } catch (err) {
    URL.revokeObjectURL(url)
    console.warn('注册图标字体失败', file, err)
  }
}

/* 内置字体和用户导入的字体都按 file 找路径再读字节，缓存后预览 / 取模共用。 */
async function readIconFontBytes(file) {
  if (!file) return null
  if (iconFontBytesCache.has(file)) return iconFontBytesCache.get(file)
  const font = builtinFonts.value.find((item) => item.file === file)
  if (!font) return null
  const base64 = await invoke('read_file_as_base64', { path: font.path })
  const bytes = base64ToBytes(base64)
  iconFontBytesCache.set(file, bytes)
  return bytes
}

async function loadBuiltinFonts() {
  if (builtinFonts.value.length) return builtinFonts.value
  let fonts = []
  try {
    const list = await invoke('list_builtin_icon_fonts')
    fonts = Array.isArray(list) ? list : []
  } catch (err) {
    console.error('读取内置图标字体失败', err)
    logConsole(`读取内置图标字体失败：${err}`, 'error')
  }
  // 用户导入的字体是本机绝对路径，文件被移动/删除后自动从资源列表里清掉
  const validCustom = []
  for (const font of customIconFonts.value) {
    try {
      const base64 = await invoke('read_file_as_base64', { path: font.path })
      iconFontBytesCache.set(font.file, base64ToBytes(base64))
      validCustom.push(font)
    } catch (err) {
      logConsole(`自定义图标字体已失效，已从资源列表移除：${font.path}（${err}）`, 'error')
    }
  }
  if (validCustom.length !== customIconFonts.value.length) {
    customIconFonts.value = validCustom
    persistCustomIconFonts()
  }
  builtinFonts.value = [...fonts, ...validCustom]
  if (!iconFontFile.value && builtinFonts.value.length) {
    const preferred = builtinFonts.value.find((font) => /fontawesome/i.test(font.file))
    iconFontFile.value = (preferred || builtinFonts.value[0]).file
  }
  return builtinFonts.value
}

async function ensureIconFont(file) {
  if (!file || iconFontFamilies[file] || iconFontPending.has(file)) return
  iconFontPending.add(file)
  try {
    const bytes = await readIconFontBytes(file)
    if (bytes) await registerIconFace(file, bytes)
  } catch (err) {
    console.warn('加载图标字体失败', file, err)
  } finally {
    iconFontPending.delete(file)
  }
}

function iconFontFileOf(widget) {
  return widget?.iconFontFile || widget?.fontFile || ''
}

function ensureProjectIconFonts() {
  project.widgets
    .filter((widget) => isIconWidget(widget))
    .forEach((widget) => {
      const file = iconFontFileOf(widget)
      if (!file) return
      const font = builtinFonts.value.find((item) => item.file === file)
      if (font) {
        if (widget.type === 'label') widget.iconFontPath = font.path
        else widget.fontPath = font.path
      }
      ensureIconFont(file)
    })
}

async function loadIconGlyphs(file) {
  if (!file) return
  if (iconGlyphCache.has(file)) {
    iconFontGlyphs.value = iconGlyphCache.get(file)
    ensureIconFont(file)
    return
  }
  const font = builtinFonts.value.find((item) => item.file === file)
  if (!font) return
  iconFontLoading.value = true
  try {
    const bytes = await readIconFontBytes(file)
    if (!bytes) throw new Error('找不到图标字体文件')
    const opentype = await import('opentype.js')
    const parsed = opentype.parse(bytes.buffer)
    const seen = new Set()
    const glyphs = []
    for (const [name, glyph] of Object.entries(parsed.glyphs.glyphs)) {
      if (!glyph || glyph.unicode === undefined || glyph.unicode === null) continue
      const code = glyph.unicode
      if (code <= 0x20 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) || seen.has(code)) continue
      let visible = false
      try {
        visible = !!(glyph.path && glyph.path.commands && glyph.path.commands.length)
      } catch {
        visible = false
      }
      if (!visible) continue
      seen.add(code)
      glyphs.push({ code, char: String.fromCodePoint(code), name: String(glyph.name || name) })
    }
    glyphs.sort((a, b) => a.code - b.code)
    iconGlyphCache.set(file, glyphs)
    iconFontGlyphs.value = glyphs
    await registerIconFace(file, bytes)
  } catch (err) {
    console.error('解析图标字体失败', file, err)
    setMessage(`解析图标字体失败：${err}`, 'error')
    iconFontGlyphs.value = []
  } finally {
    iconFontLoading.value = false
  }
}

function onIconFontChange() {
  iconFontSearch.value = ''
  iconGlyphLimit.value = 240
  loadIconGlyphs(iconFontFile.value)
}

/* ---------------- 用户自己的图标字体 ---------------- */

/* 选本地 TTF/OTF 加入资源列表：与内置字体共用同一套预览、拖入画布、取模流程。
 * 只限制 FreeType 能直接读取的 ttf/otf，避免 woff 在 sgl_font_conv 里取模失败。 */
async function addCustomIconFonts() {
  let paths = []
  try {
    const selected = await open({
      directory: false,
      multiple: true,
      title: '添加自己的图标字体（可多选，TTF / OTF）',
      filters: [
        { name: '图标字体文件', extensions: ['ttf', 'otf'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    })
    paths = (Array.isArray(selected) ? selected : selected ? [selected] : [])
      .map((item) => String(item))
      .filter(Boolean)
  } catch (err) {
    console.error('选择图标字体失败', err)
    setMessage(`选择图标字体失败：${err}`, 'error')
    return
  }
  if (!paths.length) return

  await loadBuiltinFonts()
  const entries = []
  let failed = 0
  for (const path of paths) {
    const file = path
    if (customIconFonts.value.some((font) => font.file === file)) continue
    try {
      const base64 = await invoke('read_file_as_base64', { path: file })
      const bytes = base64ToBytes(base64)
      const opentype = await import('opentype.js')
      const parsed = opentype.parse(bytes.buffer)
      if (!parsed?.glyphs?.glyphs) throw new Error('字体缺少字形表')
      entries.push({ file, path: file, name: fontLabelFromPath(file), custom: true, bytes })
    } catch (err) {
      failed += 1
      setMessage(`无法读取图标字体「${fontLabelFromPath(file)}」：${err}`, 'error')
    }
  }

  if (!entries.length) {
    if (!failed) setMessage('所选字体已在资源列表中', 'info')
    return
  }

  for (const entry of entries) {
    customIconFonts.value.push({ file: entry.file, path: entry.path, name: entry.name, custom: true })
    builtinFonts.value.push({ file: entry.file, path: entry.path, name: entry.name, custom: true })
    iconFontBytesCache.set(entry.file, entry.bytes)
    await registerIconFace(entry.file, entry.bytes)
  }
  persistCustomIconFonts()
  iconFontFile.value = entries[entries.length - 1].file
  iconFontSearch.value = ''
  iconGlyphLimit.value = 240
  await loadIconGlyphs(iconFontFile.value)
  setMessage(`已添加 ${entries.length} 个自定义图标字体：${entries.map((item) => item.name).join('、')}`, 'success')
}

/* 只从资源列表移除，不删除磁盘文件；正在被图标控件引用时不许移除。 */
function removeCustomIconFont() {
  const font = currentCustomFont.value
  if (!font) return
  const used = project.widgets.filter(
    (widget) => isIconWidget(widget) && iconFontFileOf(widget) === font.file,
  ).length
  if (used > 0) {
    setMessage(`该字体正被 ${used} 个图标控件使用，无法移除`, 'error')
    return
  }
  customIconFonts.value = customIconFonts.value.filter((item) => item.file !== font.file)
  persistCustomIconFonts()
  builtinFonts.value = builtinFonts.value.filter((item) => item.file !== font.file)
  iconGlyphCache.delete(font.file)
  iconFontBytesCache.delete(font.file)
  iconFontPending.delete(font.file)
  const face = iconFontFaces.get(font.file)
  if (face) {
    document.fonts.delete(face)
    iconFontFaces.delete(font.file)
  }
  if (iconFontObjectUrls[font.file]) {
    URL.revokeObjectURL(iconFontObjectUrls[font.file])
    delete iconFontObjectUrls[font.file]
  }
  delete iconFontFamilies[font.file]
  if (iconFontFile.value === font.file) {
    iconFontGlyphs.value = []
    iconFontFile.value = builtinFonts.value[0]?.file || ''
    iconFontSearch.value = ''
    iconGlyphLimit.value = 240
    loadIconGlyphs(iconFontFile.value)
  }
  setMessage(`已从资源列表移除：${font.name}（磁盘文件未删除）`, 'success')
}

async function openIconLibrary(replace = false, tab = 'assets') {
  iconReplaceMode.value = !!replace
  bottomTab.value = tab
  bottomCollapsed.value = false
  await loadBuiltinFonts()
  if (!iconFontGlyphs.value.length) {
    await loadIconGlyphs(iconFontFile.value)
  } else {
    ensureIconFont(iconFontFile.value)
  }
}

function resolveIconPath(widget) {
  const file = iconFontFileOf(widget)
  return builtinFonts.value.find((font) => font.file === file)?.path || widget.iconFontPath || widget.fontPath || ''
}

function iconFamilyFor(widget) {
  return iconFontFamilies[iconFontFileOf(widget)] || 'inherit'
}

function iconCodeFor(widget) {
  let code = Number(widget?.iconCode)
  if (!Number.isFinite(code) || code <= 0) code = Number(widget?.code)
  if (!Number.isFinite(code) || code <= 0) {
    const char = iconWidgetChar(widget)
    code = char ? char.codePointAt(0) : 0
  }
  return code
}

function onIconSizeChange(event) {
  const widget = selectedWidget.value
  if (!isIconWidget(widget)) return
  const size = clampNumber(event.target.value, 8, 128, 24)
  if (widget.type === 'icon') widget.size = size
  else widget.iconSize = size
  widget.w = size + 6
  widget.h = size + 6
  pushHistory()
}

function onIconColorChange(event) {
  const widget = selectedWidget.value
  if (!isIconWidget(widget)) return
  if (widget.type === 'icon') widget.color = event.target.value
  else widget.textColor = event.target.value
  pushHistory()
}

function addIconWidget(glyph) {
  const font = builtinFonts.value.find((item) => item.file === iconFontFile.value)
  if (!font) {
    setMessage('请先选择图标字体', 'error')
    return
  }

  if (iconReplaceMode.value && isIconWidget(selectedWidget.value)) {
    const target = selectedWidget.value
    if (target.type === 'icon') {
      Object.assign(target, {
        fontFile: font.file,
        fontName: font.name,
        fontPath: font.path,
        code: glyph.code,
        char: glyph.char,
      })
    } else {
      // 图标控件本质是使用图标字体的 Label
      Object.assign(target, {
        text: glyph.char,
        iconFontFile: font.file,
        iconFontName: font.name,
        iconFontPath: font.path,
        iconCode: glyph.code,
      })
    }
    iconReplaceMode.value = false
    pushHistory()
    ensureIconFont(font.file)
    setMessage(`已更换图标：${font.name} U+${glyph.code.toString(16).toUpperCase()}`, 'success')
    return
  }

  createIconWidget(font, glyph, project.width / 2, project.height / 2)
}

function createIconWidget(font, glyph, centerX, centerY) {
  const size = clampNumber(iconDefaultSize.value, 8, 128, 24)
  const boxSize = size + 6
  const widget = createWidget('label', 0, 0)
  Object.assign(widget, {
    name: glyph.name || `icon_${glyph.code.toString(16)}`,
    text: glyph.char,
    textColor: widget.textColor || '#ffffff',
    iconFontFile: font.file,
    iconFontName: font.name,
    iconFontPath: font.path,
    iconCode: glyph.code,
    iconSize: size,
    w: boxSize,
    h: boxSize,
  })
  widget.x = clamp(Math.round(centerX - boxSize / 2), 0, Math.max(0, project.width - boxSize))
  widget.y = clamp(Math.round(centerY - boxSize / 2), 0, Math.max(0, project.height - boxSize))
  snapWidgetToGrid(widget, false)
  project.widgets.push(widget)
  selectedId.value = widget.id
  selectedIds.value = [widget.id]
  activeTab.value = 'inspect'
  iconReplaceMode.value = false
  pushHistory()
  ensureIconFont(font.file)
  logConsole(`已添加图标：${font.name} U+${glyph.code.toString(16).toUpperCase()}`, 'success')
  return widget
}

/* ---------------- 二维码预览 ---------------- */

const qrCache = new Map()

function qrCells(widget) {
  const key = `${widget.text || ''}`
  if (qrCache.has(key)) return qrCache.get(key)
  const size = 21
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const rand = () => {
    hash ^= hash << 13
    hash ^= hash >>> 17
    hash ^= hash << 5
    return (hash >>> 0) / 4294967296
  }
  const finder = (x, y, ox, oy) => {
    const dx = x - ox
    const dy = y - oy
    if (dx < 0 || dx > 6 || dy < 0 || dy > 6) return null
    const edge = dx === 0 || dx === 6 || dy === 0 || dy === 6
    const center = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
    return edge || center
  }
  const cells = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let filled = null
      if (x < 7 && y < 7) filled = finder(x, y, 0, 0)
      else if (x >= size - 7 && y < 7) filled = finder(x, y, size - 7, 0)
      else if (x < 7 && y >= size - 7) filled = finder(x, y, 0, size - 7)
      if (filled === null) filled = rand() > 0.52
      if (filled) cells.push([x, y])
    }
  }
  qrCache.set(key, cells)
  return cells
}

/* ---------------- 生命周期 ---------------- */

onMounted(() => {
  loadSaved()
  ensureUiFonts()
  const savedGrid = Number(localStorage.getItem(GRID_STORAGE_KEY))
  if (Number.isFinite(savedGrid) && savedGrid > 0) {
    gridSize.value = clampNumber(savedGrid, 4, 128, 16)
  }
  const savedSnap = localStorage.getItem(GRID_SNAP_STORAGE_KEY)
  if (savedSnap !== null) gridSnap.value = savedSnap !== '0'
  const savedBottom = Number(localStorage.getItem(BOTTOM_HEIGHT_STORAGE_KEY))
  if (Number.isFinite(savedBottom) && savedBottom > 0) {
    bottomHeight.value = clampNumber(savedBottom, 80, Math.max(120, Math.round(window.innerHeight * 0.7)), 150)
  }
  pushHistory()
  updateViewportSize()
  if (window.ResizeObserver && viewportRef.value) {
    resizeObserver = new ResizeObserver(() => updateViewportSize())
    resizeObserver.observe(viewportRef.value)
  }
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('blur', cancelPaletteDrag)
  logConsole('设计器已就绪，从左侧拖入组件开始设计', 'info')
  loadBuiltinFonts().then(() => {
    ensureProjectIconFonts()
    loadIconGlyphs(iconFontFile.value)
  })

  listen('designer-build-log', (event) => appendBuildLog(event.payload))
    .then((unlisten) => {
      if (disposed) unlisten()
      else unlistenBuild = unlisten
    })
    .catch((err) => console.warn('监听编译日志失败', err))
})

onBeforeUnmount(() => {
  disposed = true
  if (bgRefitTimer) clearTimeout(bgRefitTimer)
  if (bottomResizeStart) onBottomResizeEnd()
  cancelPaletteDrag()
  if (unlistenBuild) {
    unlistenBuild()
    unlistenBuild = null
  }
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('blur', cancelPaletteDrag)
  window.removeEventListener('mousemove', onDragMove)
  window.removeEventListener('mouseup', onDragEnd)
  if (resizeObserver) resizeObserver.disconnect()
  if (historyTimer) clearTimeout(historyTimer)
  if (saveTimer) clearTimeout(saveTimer)
  if (messageTimer) clearTimeout(messageTimer)
})

watch(
  () => project.widgets.filter((widget) => isIconWidget(widget)).map((widget) => iconFontFileOf(widget)).join('|'),
  () => ensureProjectIconFonts(),
)

// 工程里的本地字体一有变化就把对应字体文件注册成 WebView 的 @font-face
watch(
  () => (project.fonts || []).map((font) => `${font.symbol}|${font.path}|${font.size}`).join('\n'),
  () => {
    uiFontFailed.clear()
    ensureUiFonts()
  },
  { immediate: true }
)

watch(iconFontSearch, () => {
  iconGlyphLimit.value = 240
})

watch(gridSize, (value) => {
  localStorage.setItem(GRID_STORAGE_KEY, String(value))
})

watch(gridSnap, (value) => {
  localStorage.setItem(GRID_SNAP_STORAGE_KEY, value ? '1' : '0')
})

watch(activeTab, (tab) => {
  if (tab === 'fonts') loadSystemFonts()
})

watch(bottomHeight, (value) => {
  localStorage.setItem(BOTTOM_HEIGHT_STORAGE_KEY, String(value))
})

watch(
  project,
  () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
      } catch (err) {
        console.warn('自动保存失败', err)
      }
    }, 600)
  },
  { deep: true }
)
</script>

<template>
  <div class="page-container designer-page" @dragover.prevent @drop.prevent>
    <!-- 顶部菜单栏 -->
    <div class="ds-menubar">
      <div class="ds-menu" @click.stop="toggleMenu('file')">
        <span class="ds-menu-label" :class="{ active: menuOpen === 'file' }">文件</span>
        <div v-if="menuOpen === 'file'" class="ds-dropdown">
          <button class="ds-menu-item" @click="menuDo('new')">新建设计稿</button>
          <button class="ds-menu-item" @click="menuDo('import')">打开设计稿...</button>
          <button class="ds-menu-item" @click="menuDo('save')">保存设计稿...</button>
        </div>
      </div>
      <div class="ds-menu" @click.stop="toggleMenu('edit')">
        <span class="ds-menu-label" :class="{ active: menuOpen === 'edit' }">编辑</span>
        <div v-if="menuOpen === 'edit'" class="ds-dropdown">
          <button class="ds-menu-item" :disabled="!canUndo" @click="menuDo('undo')">撤销</button>
          <button class="ds-menu-item" :disabled="!canRedo" @click="menuDo('redo')">重做</button>
          <div class="ds-menu-sep"></div>
          <button class="ds-menu-item" :disabled="!project.widgets.length" @click="menuDo('selectAll')">全选控件 (Ctrl+A)</button>
          <div class="ds-menu-sep"></div>
          <button class="ds-menu-item" :disabled="!selectedWidget" @click="menuDo('duplicate')">复制组件</button>
          <button class="ds-menu-item" :disabled="!selectedWidget" @click="menuDo('delete')">删除组件</button>
        </div>
      </div>
      <div class="ds-menu" @click.stop="toggleMenu('export')">
        <span class="ds-menu-label" :class="{ active: menuOpen === 'export' }">导出</span>
        <div v-if="menuOpen === 'export'" class="ds-dropdown">
          <button class="ds-menu-item" title="选择目录，导出 UI 源码、sgl_config.h 与图标/本地字体 C 文件（SGL 内置字体不导出）" @click="menuDo('export')">导出 C 代码到目录...</button>
          <div class="ds-menu-sep"></div>
          <button class="ds-menu-item" @click="menuDo('run')">仿真运行</button>
          <button class="ds-menu-item" @click="menuDo('stop')">停止仿真</button>
        </div>
      </div>
      <div class="ds-menu" @click.stop="toggleMenu('help')">
        <span class="ds-menu-label" :class="{ active: menuOpen === 'help' }">帮助</span>
        <div v-if="menuOpen === 'help'" class="ds-dropdown">
          <button class="ds-menu-item" @click="menuDo('help')">使用说明</button>
        </div>
      </div>
      <div class="ds-menubar-title">{{ project.name }}</div>
      <div class="ds-menubar-right">SGL UI Designer</div>
    </div>
    <div v-if="menuOpen" class="ds-backdrop" @click="menuOpen = ''"></div>

    <!-- 工具栏 -->
    <div class="ds-toolbar">
      <button class="ds-icon-btn" title="新建设计稿" @click="menuDo('new')">
        <svg viewBox="0 0 16 16"><path d="M3 1.5 H9.5 L12.5 4.5 V14.5 H3 Z" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M9.5 1.5 V4.5 H12.5 M7.5 7.5 V12 M5.2 9.7 H9.8" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
      </button>
      <button class="ds-icon-btn" title="打开设计稿..." @click="menuDo('import')">
        <svg viewBox="0 0 16 16"><path d="M1.5 4 H6 L7.5 6 H14.5 V13.5 H1.5 Z" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M1.5 7 H14.5" stroke="currentColor" stroke-width="1.3" /></svg>
      </button>
      <button class="ds-icon-btn" title="保存设计稿..." @click="menuDo('save')">
        <svg viewBox="0 0 16 16"><path d="M2 2 H11.5 L14 4.5 V14 H2 Z" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M5 2 V6.5 H10.5 V2 M5 9.5 H11 V14 H5 Z" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
      </button>
      <span class="ds-toolbar-sep"></span>
      <button class="ds-icon-btn" :disabled="!canUndo" title="撤销 (Ctrl+Z)" @click="undo">
        <svg viewBox="0 0 16 16"><path d="M6 3 L2 6.5 L6 10" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M2 6.5 H9 A4 4 0 0 1 9 14.5 H6" fill="none" stroke="currentColor" stroke-width="1.4" /></svg>
      </button>
      <button class="ds-icon-btn" :disabled="!canRedo" title="重做 (Ctrl+Y)" @click="redo">
        <svg viewBox="0 0 16 16"><path d="M10 3 L14 6.5 L10 10" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M14 6.5 H7 A4 4 0 0 0 7 14.5 H10" fill="none" stroke="currentColor" stroke-width="1.4" /></svg>
      </button>
      <span class="ds-toolbar-sep"></span>
      <button class="ds-icon-btn" title="导出 C 代码到目录..." @click="menuDo('export')">
        <svg viewBox="0 0 16 16"><path d="M3 1.5 H9.5 L12.5 4.5 V14.5 H3 Z" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M9.5 1.5 V4.5 H12.5 M5 8 H10.5 M8.5 6 L10.5 8 L8.5 10" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
      </button>
      <button class="ds-icon-btn" title="复制生成的 C 代码" @click="copyCode">
        <svg viewBox="0 0 16 16"><rect x="5" y="5" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M11 5 V3 H2 V12 H5" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
      </button>
      <button class="ds-icon-btn" title="使用说明" @click="showHelp">
        <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M6.2 6.2 A1.9 1.9 0 1 1 8 8.6 V9.6" fill="none" stroke="currentColor" stroke-width="1.3" /><circle cx="8" cy="11.6" r="0.8" fill="currentColor" /></svg>
      </button>
      <span class="ds-toolbar-sep"></span>
      <span class="ds-meta">屏幕: <b>1</b></span>
      <span class="ds-meta">组件: <b>{{ project.widgets.length }}</b></span>
      <span class="ds-toolbar-sep"></span>
      <span class="ds-meta mono">Mouse X: {{ mousePos.x }} Y: {{ mousePos.y }}</span>
      <span class="ds-toolbar-spacer"></span>
      <button class="ds-cfg-btn" title="配置 SGL 库：编辑 sgl_config.h 的全部配置项" @click="openSglConfig">
        <svg viewBox="0 0 16 16"><path d="M2 4 H14 M2 8 H14 M2 12 H14" stroke="currentColor" stroke-width="1.2" fill="none" /><circle cx="5.5" cy="4" r="1.8" fill="currentColor" /><circle cx="10.5" cy="8" r="1.8" fill="currentColor" /><circle cx="6.5" cy="12" r="1.8" fill="currentColor" /></svg>
        SGL 配置
      </button>
      <span class="ds-toolbar-sep"></span>
      <button class="ds-icon-btn" title="缩小" @click="stepZoom(-1)">
        <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M10.5 10.5 L14 14 M5 7 H9" stroke="currentColor" stroke-width="1.4" /></svg>
      </button>
      <select class="ds-select ds-zoom" v-model="zoomMode">
        <option value="fit">适应</option>
        <option value="0.5">50%</option>
        <option value="0.75">75%</option>
        <option value="1">100%</option>
        <option value="1.5">150%</option>
        <option value="2">200%</option>
      </select>
      <button class="ds-icon-btn" title="放大" @click="stepZoom(1)">
        <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M10.5 10.5 L14 14 M5 7 H9 M7 5 V9" stroke="currentColor" stroke-width="1.4" /></svg>
      </button>
      <button class="ds-icon-btn" title="适应窗口" @click="fitZoom">
        <svg viewBox="0 0 16 16"><path d="M2 6 V2 H6 M10 2 H14 V6 M14 10 V14 H10 M6 14 H2 V10" fill="none" stroke="currentColor" stroke-width="1.4" /></svg>
      </button>
      <span class="ds-toolbar-sep"></span>
      <label class="ds-check"><input type="checkbox" v-model="gridEnabled" /> 栅格</label>
      <input
        class="ds-input ds-grid-input"
        type="number"
        min="4"
        max="128"
        step="1"
        :value="gridSize"
        :disabled="!gridEnabled && !gridSnap"
        title="栅格大小（px）"
        @change="setGridSize($event.target.value)"
      />
      <span class="ds-grid-unit">px</span>
      <label class="ds-check" title="拖动和缩放时强制吸附到栅格"><input type="checkbox" v-model="gridSnap" /> 吸附</label>
      <span class="ds-toolbar-sep"></span>
      <button class="ds-run-btn" :disabled="busy" title="编译并打开 SDL 仿真窗口" @click="runSimulation">
        <svg viewBox="0 0 16 16"><path d="M4 2.5 L13 8 L4 13.5 Z" fill="currentColor" /></svg>
        {{ busy ? '编译中' : '运行' }}
      </button>
      <button class="ds-stop-btn" title="停止仿真" @click="stopSimulation">
        <svg viewBox="0 0 16 16"><rect x="4" y="4" width="8" height="8" fill="currentColor" /></svg>
      </button>
    </div>

    <transition name="fade">
      <div v-if="message" class="ds-message" :class="message.type" @click="message = null">
        <span class="ds-message-text">{{ message.text }}</span>
        <span class="ds-message-close">×</span>
      </div>
    </transition>

    <div class="ds-main">
      <!-- 左侧：屏幕树 + 组件库 -->
      <aside class="ds-left">
        <div class="ds-section-head">屏幕</div>
        <div class="ds-tree">
          <div class="ds-tree-root" :class="{ active: !selectedId }" @click="clearSelection">
            <span class="ds-screen-glyph"></span>
            <span class="ds-tree-name">{{ project.name }}</span>
          </div>
          <div
            v-for="widget in project.widgets"
            :key="widget.id"
            class="ds-tree-item"
            :class="{ active: isSelected(widget), off: widget.hidden }"
            @click="selectWidget(widget.id, $event)"
          >
            <span class="ds-tree-dot"></span>
            <span class="ds-tree-name">{{ widget.name }}</span>
            <button class="ds-eye" :title="widget.hidden ? '显示' : '隐藏'" @click.stop="toggleHidden(widget)">
              {{ widget.hidden ? '○' : '●' }}
            </button>
          </div>
          <div v-if="!project.widgets.length" class="ds-empty-small">暂无组件</div>
        </div>

        <div class="ds-section-head">组件</div>
        <div class="ds-widget-grid">
          <div
            v-for="type in PRIMARY_WIDGETS"
            :key="type"
            class="ds-tile"
            @mousedown="startWidgetDrag($event, type)"
            @click="onWidgetTileClick(type)"
          >
            <span class="ds-tile-icon" :class="`ico-${type}`"></span>
            <span class="ds-tile-name">{{ WIDGET_DEFS[type].name }}</span>
          </div>
          <div class="ds-tile" title="从内置图标字体中选择图标" @click="openIconLibrary()">
            <span class="ds-tile-icon ico-icon"></span>
            <span class="ds-tile-name">图标</span>
          </div>
        </div>

        <div class="ds-section-head">可视化</div>
        <div class="ds-widget-grid">
          <div
            v-for="type in VISUAL_WIDGETS"
            :key="type"
            class="ds-tile"
            @mousedown="startWidgetDrag($event, type)"
            @click="onWidgetTileClick(type)"
          >
            <span class="ds-tile-icon" :class="`ico-${type}`"></span>
            <span class="ds-tile-name">{{ WIDGET_DEFS[type].name }}</span>
          </div>
        </div>

        <div class="ds-section-head">画布</div>
        <div class="ds-widget-grid single">
          <div class="ds-tile" @click="clearSelection">
            <span class="ds-tile-icon ico-screen"></span>
            <span class="ds-tile-name">Screen</span>
          </div>
        </div>
        <div class="ds-left-tip">拖拽组件到画布，或单击添加到中心</div>
      </aside>

      <!-- 中间：画布 + 底部面板 -->
      <div class="ds-center">
        <div class="ds-commandbar">
          <span class="ds-cmd-group-label">对齐</span>
          <button class="ds-cmd-btn" title="左对齐（单选时相对画布）" :disabled="!selectionCount" @click="alignSelection('left')">
            <svg viewBox="0 0 16 16"><path d="M2 2V14" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="4" y="3.5" width="9" height="3" fill="currentColor" /><rect x="4" y="9.5" width="5.5" height="3" fill="currentColor" /></svg>
          </button>
          <button class="ds-cmd-btn" title="水平居中" :disabled="!selectionCount" @click="alignSelection('hcenter')">
            <svg viewBox="0 0 16 16"><path d="M8 1.5V14.5" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="3.5" y="3.5" width="9" height="3" fill="currentColor" /><rect x="5" y="9.5" width="6" height="3" fill="currentColor" /></svg>
          </button>
          <button class="ds-cmd-btn" title="右对齐" :disabled="!selectionCount" @click="alignSelection('right')">
            <svg viewBox="0 0 16 16"><path d="M14 2V14" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="3" y="3.5" width="9" height="3" fill="currentColor" /><rect x="6.5" y="9.5" width="5.5" height="3" fill="currentColor" /></svg>
          </button>
          <span class="ds-cmd-sep"></span>
          <button class="ds-cmd-btn" title="顶部对齐" :disabled="!selectionCount" @click="alignSelection('top')">
            <svg viewBox="0 0 16 16"><path d="M2 2H14" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="3.5" y="4" width="3" height="9" fill="currentColor" /><rect x="9.5" y="4" width="3" height="5.5" fill="currentColor" /></svg>
          </button>
          <button class="ds-cmd-btn" title="垂直居中" :disabled="!selectionCount" @click="alignSelection('vcenter')">
            <svg viewBox="0 0 16 16"><path d="M1.5 8H14.5" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="3.5" y="3.5" width="3" height="9" fill="currentColor" /><rect x="9.5" y="5" width="3" height="6" fill="currentColor" /></svg>
          </button>
          <button class="ds-cmd-btn" title="底部对齐" :disabled="!selectionCount" @click="alignSelection('bottom')">
            <svg viewBox="0 0 16 16"><path d="M2 14H14" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="3.5" y="3" width="3" height="9" fill="currentColor" /><rect x="9.5" y="6.5" width="3" height="5.5" fill="currentColor" /></svg>
          </button>
          <span class="ds-cmd-sep"></span>
          <span class="ds-cmd-group-label">分布</span>
          <button class="ds-cmd-btn" title="水平等距分布（至少 3 个）" :disabled="selectionCount < 3" @click="distributeSelection('h')">
            <svg viewBox="0 0 16 16"><rect x="1.5" y="3" width="2.5" height="10" fill="currentColor" /><rect x="6.75" y="3" width="2.5" height="10" fill="currentColor" /><rect x="12" y="3" width="2.5" height="10" fill="currentColor" /></svg>
          </button>
          <button class="ds-cmd-btn" title="垂直等距分布（至少 3 个）" :disabled="selectionCount < 3" @click="distributeSelection('v')">
            <svg viewBox="0 0 16 16"><rect x="3" y="1.5" width="10" height="2.5" fill="currentColor" /><rect x="3" y="6.75" width="10" height="2.5" fill="currentColor" /><rect x="3" y="12" width="10" height="2.5" fill="currentColor" /></svg>
          </button>
          <span class="ds-cmd-sep"></span>
          <button class="ds-cmd-btn danger" title="删除选中控件 (Delete)" :disabled="!selectionCount" @click="deleteSelected">
            <svg viewBox="0 0 16 16"><path d="M3 4H13M6 4V2.5H10V4M4.5 4L5 14H11L11.5 4M7 7V11.5M9 7V11.5" fill="none" stroke="currentColor" stroke-width="1.2" /></svg>
          </button>
          <button class="ds-cmd-btn" title="放大 10%" :disabled="!selectionCount" @click="scaleSelection(1.1)">
            <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M10.5 10.5L14 14M5 7H9M7 5V9" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
          </button>
          <button class="ds-cmd-btn" title="缩小 10%" :disabled="!selectionCount" @click="scaleSelection(0.9)">
            <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.3" /><path d="M10.5 10.5L14 14M5 7H9" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
          </button>
          <span class="ds-cmd-sep"></span>
          <button class="ds-cmd-btn" title="合并为组合（多选后一起移动）" :disabled="selectionCount < 2" @click="mergeSelected">
            <svg viewBox="0 0 16 16"><rect x="2" y="2" width="7.5" height="7.5" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="6.5" y="6.5" width="7.5" height="7.5" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
          </button>
          <button class="ds-cmd-btn" title="取消组合" :disabled="!hasGroupSelection" @click="ungroupSelected">
            <svg viewBox="0 0 16 16"><rect x="1.5" y="1.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.3" /><rect x="8.5" y="8.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
          </button>
          <span class="ds-commandbar-spacer"></span>
          <span class="ds-cmd-meta">{{ selectionCount ? `已选择 ${selectionCount} 个控件` : '单击选择，Ctrl / Shift 多选，Ctrl + A 全选' }}</span>
        </div>
        <section ref="viewportRef" class="ds-canvas-viewport" @mousedown.self="onViewportMouseDown">
          <div class="ds-stage-column">
            <div class="ds-screen-tab">
              <span class="ds-screen-dot"></span>
              {{ project.name }}
              <span class="ds-screen-size">{{ project.width }} × {{ project.height }}</span>
            </div>
            <div class="ds-canvas-stage" :style="stageStyle">
              <div
                ref="canvasRef"
                class="ds-canvas"
                :class="{ 'ds-pick-parent': parentPickMode }"
                :style="canvasStyle"
                @mousemove="onCanvasMouseMove"
                @mousedown="onCanvasMouseDown"
              >
                <div
                  v-if="gridEnabled"
                  class="ds-canvas-grid"
                  :style="{ backgroundSize: `${gridSize}px ${gridSize}px` }"
                ></div>
                <div
                  v-for="(widget, widgetIndex) in project.widgets"
                  v-show="!widget.hidden && widgetOnActivePage(widget)"
                  :key="widget.id"
                  class="ds-widget"
                  :class="{ selected: isSelected(widget) }"
                  :style="widgetBoxStyle(widget, widgetIndex)"
                  @mousedown="startDrag($event, widget, '')"
                >
                  <div
                    class="ds-widget-inner"
                    :class="{ 'ds-widget-inner-dropdown': widget.type === 'dropdown' && dropdownView(widget).isOpen }"
                    :style="widgetInnerStyle(widget)"
                  >
                    <div
                      v-if="widget.type === 'label' && !isIconWidget(widget)"
                      class="pv-label"
                      :style="{
                        color: widget.textColor,
                        fontSize: fontPx(widget.font) + 'px',
                        '--text-family': fontFamily(widget.font),
                        background: widget.bgColor || 'transparent',
                        borderRadius: widget.radius + 'px',
                        justifyContent: alignFlex(widget.align),
                      }"
                    >{{ widget.text }}</div>

                    <div
                      v-else-if="isIconWidget(widget)"
                      class="pv-icon"
                      :style="{
                        color: iconWidgetColor(widget),
                        fontSize: iconFontSize(widget) + 'px',
                        '--icon-family': iconFamilyFor(widget),
                      }"
                    >{{ iconWidgetChar(widget) }}</div>

                    <div
                      v-else-if="widget.type === 'button'"
                      class="pv-button"
                      :style="{
                        background: widget.color,
                        color: widget.textColor,
                        border: `${widget.borderWidth}px solid ${widget.borderColor}`,
                        borderRadius: widget.radius + 'px',
                        opacity: widget.alpha / 255,
                        fontSize: fontPx(widget.font) + 'px',
                        '--text-family': fontFamily(widget.font),
                      }"
                    >{{ widget.text }}</div>

                    <div
                      v-else-if="widget.type === 'rect'"
                      class="pv-rect"
                      :style="{
                        background: widget.color,
                        border: `${widget.borderWidth}px solid ${widget.borderColor}`,
                        borderRadius: widget.radius + 'px',
                        opacity: widget.alpha / 255,
                      }"
                    ></div>

                    <div
                      v-else-if="widget.type === 'circle'"
                      class="pv-circle"
                      :style="{
                        background: widget.color,
                        border: `${widget.borderWidth}px solid ${widget.borderColor}`,
                        opacity: widget.alpha / 255,
                      }"
                    ></div>

                    <svg v-else-if="widget.type === 'line'" class="pv-line" :width="Math.max(1, widget.w)" :height="Math.max(1, widget.h)">
                      <line x1="0" y1="0" :x2="widget.w" :y2="widget.h" :stroke="widget.color" :stroke-width="widget.width" />
                    </svg>

                    <svg v-else-if="widget.type === 'ring'" class="pv-ring" :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`">
                      <circle v-bind="ringStyle(widget)" fill="none" />
                    </svg>

                    <div v-else-if="widget.type === 'roller'" class="pv-roller" :style="rollerBoxStyle(widget)">
                      <div class="pv-roller-band" :style="rollerBandStyle(widget)"></div>
                      <div
                        v-for="row in rollerRows(widget)"
                        :key="row.key"
                        class="pv-roller-row"
                        :style="row.style"
                      >{{ row.text }}</div>
                    </div>

                    <svg v-else-if="widget.type === 'arc'" class="pv-arc" :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`">
                      <circle
                        v-if="arcGeometry(widget).isRing"
                        v-bind="arcTrackStyle(widget)"
                        fill="none"
                      />
                      <circle
                        v-bind="arcValueStyle(widget)"
                        fill="none"
                        pathLength="100"
                        :transform="`rotate(-90 ${arcGeometry(widget).cx} ${arcGeometry(widget).cy})`"
                      />
                    </svg>

                    <div v-else-if="widget.type === 'slider'" class="pv-slider">
                      <div class="pv-slider-bar" :style="sliderBarStyle(widget)">
                        <div class="pv-slider-track" :style="{ background: widget.trackColor }"></div>
                        <div class="pv-slider-fill" :style="sliderFillStyle(widget)"></div>
                      </div>
                      <div class="pv-slider-knob" :style="sliderKnobStyle(widget)"></div>
                    </div>

                    <div
                      v-else-if="widget.type === 'progress'"
                      class="pv-progress"
                      :style="progressTrackStyle(widget)"
                    >
                      <div class="pv-progress-fill" :style="progressFillStyle(widget)"></div>
                    </div>

                    <div
                      v-else-if="widget.type === 'bar'"
                      class="pv-bar"
                      :style="barTrackStyle(widget)"
                    >
                      <div class="pv-bar-fill" :style="barFillStyle(widget)"></div>
                    </div>

                    <svg
                      v-else-if="widget.type === 'scope'"
                      class="pv-scope"
                      :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`"
                      preserveAspectRatio="none"
                    >
                      <rect
                        x="0"
                        y="0"
                        :width="scopeView(widget).w"
                        :height="scopeView(widget).h"
                        :rx="scopeView(widget).radius"
                        :fill="scopeView(widget).bgColor"
                      />
                      <rect
                        v-if="scopeView(widget).border > 0"
                        :x="scopeView(widget).border / 2"
                        :y="scopeView(widget).border / 2"
                        :width="scopeView(widget).w - scopeView(widget).border"
                        :height="scopeView(widget).h - scopeView(widget).border"
                        :rx="Math.max(0, scopeView(widget).radius - scopeView(widget).border)"
                        fill="none"
                        :stroke="scopeView(widget).borderColor"
                        :stroke-width="scopeView(widget).border"
                      />
                      <line
                        v-for="(line, lineIndex) in scopeView(widget).gridLines"
                        :key="`scope-grid-${lineIndex}`"
                        :x1="line.x1"
                        :y1="line.y1"
                        :x2="line.x2"
                        :y2="line.y2"
                        :stroke="scopeView(widget).gridColor"
                        :stroke-opacity="scopeView(widget).gridOpacity"
                        :stroke-dasharray="line.dashed ? '3 3' : null"
                        stroke-width="1"
                      />
                      <path
                        v-for="channel in scopeView(widget).channels"
                        :key="`scope-ch-${channel.key}`"
                        :d="channel.d"
                        :fill="channel.color"
                        :fill-opacity="channel.opacity"
                      />
                    </svg>

                    <svg
                      v-else-if="widget.type === 'menu'"
                      class="pv-menu"
                      :style="{ '--text-family': fontFamily(widget.font) }"
                      :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <clipPath :id="`menu-clip-${widget.id}`">
                          <rect
                            x="0"
                            :y="menuView(widget).listTop"
                            :width="menuView(widget).w"
                            :height="Math.max(0, menuView(widget).listBottom - menuView(widget).listTop)"
                          />
                        </clipPath>
                      </defs>
                      <rect
                        x="0"
                        y="0"
                        :width="menuView(widget).w"
                        :height="menuView(widget).h"
                        :rx="menuView(widget).outerRadius"
                        :fill="menuView(widget).titleBgColor"
                        :fill-opacity="menuView(widget).alpha / 255"
                      />
                      <rect
                        x="0"
                        :y="menuView(widget).listTop"
                        :width="menuView(widget).w"
                        :height="Math.max(0, menuView(widget).listBottom - menuView(widget).listTop)"
                        :fill="menuView(widget).bgColor"
                        :fill-opacity="menuView(widget).alpha / 255"
                      />
                      <g :clip-path="`url(#menu-clip-${widget.id})`">
                        <g v-for="row in menuView(widget).rows" :key="`menu-row-${row.index}`">
                          <rect
                            :x="row.card.x"
                            :y="row.card.y"
                            :width="row.card.w"
                            :height="row.card.h"
                            :rx="row.card.radius"
                            :fill="row.selected ? menuView(widget).selColor : menuView(widget).cardColor"
                            :stroke="row.selected ? menuView(widget).selBorderColor : menuView(widget).cardBorderColor"
                            :stroke-width="row.selected ? menuView(widget).cardBorderWidth : 1"
                          />
                          <image
                            v-if="row.icon"
                            :x="row.icon.x"
                            :y="row.icon.y"
                            :width="row.icon.w"
                            :height="row.icon.h"
                            :href="row.icon.url"
                            preserveAspectRatio="none"
                          />
                          <text
                            class="pv-menu-text"
                            :x="row.textX"
                            :y="row.textY"
                            dominant-baseline="text-before-edge"
                            :font-size="menuView(widget).fontH"
                            :fill="row.selected ? menuView(widget).selTextColor : menuView(widget).textColor"
                          >{{ row.item.text }}</text>
                          <path
                            v-if="row.arrow"
                            :d="`M${row.arrow.x} ${row.arrow.y}l${row.arrow.size} ${row.arrow.size}l-${row.arrow.size} ${row.arrow.size}`"
                            fill="none"
                            :stroke="row.selected ? menuView(widget).selTextColor : menuView(widget).textColor"
                            stroke-width="2"
                          />
                        </g>
                        <rect
                          v-if="menuView(widget).scrollbar"
                          :x="menuView(widget).scrollbar.x"
                          :y="menuView(widget).scrollbar.y"
                          :width="menuView(widget).scrollbar.w"
                          :height="menuView(widget).scrollbar.h"
                          :rx="menuView(widget).scrollbar.radius"
                          :fill="menuView(widget).titleBgColor"
                        />
                      </g>
                      <text
                        class="pv-menu-text"
                        x="6"
                        y="3"
                        dominant-baseline="text-before-edge"
                        :font-size="menuView(widget).fontH"
                        :fill="menuView(widget).titleTextColor"
                      >{{ menuView(widget).pageTitle }}</text>
                      <text
                        class="pv-menu-text"
                        :x="menuView(widget).counterX"
                        y="3"
                        dominant-baseline="text-before-edge"
                        :font-size="menuView(widget).fontH"
                        :fill="menuView(widget).titleTextColor"
                      >{{ menuView(widget).counter }}</text>
                      <text
                        class="pv-menu-text"
                        x="6"
                        :y="menuView(widget).softY"
                        dominant-baseline="text-before-edge"
                        :font-size="menuView(widget).fontH"
                        :fill="menuView(widget).titleTextColor"
                      >Select</text>
                      <text
                        class="pv-menu-text"
                        :x="menuView(widget).rightX"
                        :y="menuView(widget).softY"
                        dominant-baseline="text-before-edge"
                        :font-size="menuView(widget).fontH"
                        :fill="menuView(widget).titleTextColor"
                      >{{ menuView(widget).rightText }}</text>
                    </svg>

                    <svg
                      v-else-if="widget.type === 'calendar'"
                      class="pv-calendar"
                      :style="{ '--text-family': fontFamily(widget.font) }"
                      :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`"
                      preserveAspectRatio="none"
                    >
                      <rect
                        x="0"
                        y="0"
                        :width="calendarView(widget).w"
                        :height="calendarView(widget).h"
                        :fill="calendarView(widget).colors.bg"
                        :fill-opacity="calendarView(widget).alpha / 255"
                      />
                      <!-- 日期网格：先画每格背景与高亮，再画星期行与表头覆盖溢出像素 -->
                      <g v-for="cell in calendarView(widget).cells" :key="`cal-cell-${cell.index}`">
                        <rect
                          :x="cell.x"
                          :y="cell.y"
                          :width="cell.w"
                          :height="cell.h"
                          :fill="calendarView(widget).colors.bg"
                          :fill-opacity="calendarView(widget).alpha / 255"
                        />
                        <circle
                          v-if="cell.selected"
                          :cx="cell.cx + 0.5"
                          :cy="cell.cy + 0.5"
                          :r="cell.radius"
                          :fill="calendarView(widget).colors.highlight"
                          :fill-opacity="calendarView(widget).alpha / 255"
                        />
                        <circle
                          v-else-if="cell.today"
                          :cx="cell.cx + 0.5"
                          :cy="cell.cy + 0.5"
                          :r="Math.max(1, cell.radius - 1)"
                          fill="none"
                          :stroke="calendarView(widget).colors.highlight"
                          stroke-width="2"
                          :stroke-opacity="calendarView(widget).alpha / 255"
                        />
                        <text
                          class="pv-calendar-text"
                          :x="cell.textX"
                          :y="cell.textY"
                          dominant-baseline="text-before-edge"
                          :font-size="calendarView(widget).fontH"
                          :fill="cell.color"
                          :fill-opacity="calendarView(widget).alpha / 255"
                        >{{ cell.text }}</text>
                      </g>
                      <!-- 星期行 -->
                      <rect
                        x="0"
                        :y="calendarView(widget).headH"
                        :width="calendarView(widget).w"
                        :height="calendarView(widget).weekH"
                        :fill="calendarView(widget).colors.bg"
                        :fill-opacity="calendarView(widget).alpha / 255"
                      />
                      <text
                        v-for="(week, wi) in calendarView(widget).weekNames"
                        :key="`cal-week-${wi}`"
                        class="pv-calendar-text"
                        :x="week.x"
                        :y="week.y"
                        dominant-baseline="text-before-edge"
                        :font-size="calendarView(widget).fontH"
                        :fill="calendarView(widget).colors.weekday"
                        :fill-opacity="calendarView(widget).alpha / 255"
                      >{{ week.text }}</text>
                      <!-- 表头：年月标题 + 左右箭头 -->
                      <rect
                        x="0"
                        y="0"
                        :width="calendarView(widget).w"
                        :height="calendarView(widget).headH"
                        :fill="calendarView(widget).colors.bg"
                        :fill-opacity="calendarView(widget).alpha / 255"
                      />
                      <text
                        class="pv-calendar-text"
                        :x="calendarView(widget).title.x"
                        :y="calendarView(widget).title.y"
                        dominant-baseline="text-before-edge"
                        :font-size="calendarView(widget).fontH"
                        :fill="calendarView(widget).colors.text"
                        :fill-opacity="calendarView(widget).alpha / 255"
                      >{{ calendarView(widget).title.text }}</text>
                      <path
                        :d="`M${calendarView(widget).arrows.left.x + calendarView(widget).arrows.left.size} ${calendarView(widget).arrows.left.y}L${calendarView(widget).arrows.left.x} ${calendarView(widget).arrows.left.y + calendarView(widget).arrows.left.size}L${calendarView(widget).arrows.left.x + calendarView(widget).arrows.left.size} ${calendarView(widget).arrows.left.y + 2 * calendarView(widget).arrows.left.size}`"
                        fill="none"
                        :stroke="calendarView(widget).colors.highlight"
                        stroke-width="2"
                        :stroke-opacity="calendarView(widget).alpha / 255"
                      />
                      <path
                        :d="`M${calendarView(widget).arrows.right.x} ${calendarView(widget).arrows.right.y}L${calendarView(widget).arrows.right.x + calendarView(widget).arrows.right.size} ${calendarView(widget).arrows.right.y + calendarView(widget).arrows.right.size}L${calendarView(widget).arrows.right.x} ${calendarView(widget).arrows.right.y + 2 * calendarView(widget).arrows.right.size}`"
                        fill="none"
                        :stroke="calendarView(widget).colors.highlight"
                        stroke-width="2"
                        :stroke-opacity="calendarView(widget).alpha / 255"
                      />
                    </svg>

                    <svg
                      v-else-if="widget.type === 'barcode'"
                      class="pv-barcode"
                      :style="{ '--text-family': fontFamily(widget.font) }"
                      :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`"
                      preserveAspectRatio="none"
                    >
                      <rect
                        x="0"
                        y="0"
                        :width="barcodeView(widget).w"
                        :height="barcodeView(widget).h"
                        :rx="barcodeView(widget).radius"
                        :fill="barcodeView(widget).bgColor"
                        :fill-opacity="barcodeView(widget).alpha / 255"
                      />
                      <rect
                        v-for="(bar, barIndex) in barcodeView(widget).bars"
                        :key="`barcode-bar-${barIndex}`"
                        :x="bar.x"
                        :y="bar.y"
                        :width="bar.w"
                        :height="bar.h"
                        :fill="barcodeView(widget).barColor"
                        :fill-opacity="barcodeView(widget).alpha / 255"
                      />
                      <text
                        v-if="barcodeView(widget).textVisible"
                        class="pv-barcode-text"
                        :x="barcodeView(widget).textX"
                        :y="barcodeView(widget).textY"
                        dominant-baseline="text-before-edge"
                        :font-size="barcodeView(widget).fontH"
                        :fill="barcodeView(widget).barColor"
                        :fill-opacity="barcodeView(widget).alpha / 255"
                      >{{ barcodeView(widget).text }}</text>
                    </svg>

                    <svg
                      v-else-if="widget.type === 'stepper'"
                      class="pv-stepper"
                      :style="{ '--text-family': fontFamily(widget.font) }"
                      :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <clipPath :id="`stepper-left-${widget.id}`">
                          <rect x="0" y="0" :width="stepperView(widget).btnW" :height="stepperView(widget).h" />
                        </clipPath>
                        <clipPath :id="`stepper-right-${widget.id}`">
                          <rect :x="stepperView(widget).w - stepperView(widget).btnW" y="0" :width="stepperView(widget).btnW" :height="stepperView(widget).h" />
                        </clipPath>
                        <clipPath :id="`stepper-text-${widget.id}`">
                          <rect
                            :x="stepperView(widget).textClip.x"
                            :y="stepperView(widget).textClip.y"
                            :width="stepperView(widget).textClip.w"
                            :height="stepperView(widget).textClip.h"
                          />
                        </clipPath>
                      </defs>
                      <rect
                        x="0"
                        y="0"
                        :width="stepperView(widget).w"
                        :height="stepperView(widget).h"
                        :rx="stepperView(widget).radius"
                        :fill="stepperView(widget).colors.bgColor"
                      />
                      <rect
                        x="0"
                        y="0"
                        :width="stepperView(widget).btnW"
                        :height="stepperView(widget).h"
                        :rx="stepperView(widget).radius"
                        :fill="stepperView(widget).colors.btnColor"
                        :clip-path="`url(#stepper-left-${widget.id})`"
                      />
                      <rect
                        :x="stepperView(widget).w - stepperView(widget).btnW"
                        y="0"
                        :width="stepperView(widget).btnW"
                        :height="stepperView(widget).h"
                        :rx="stepperView(widget).radius"
                        :fill="stepperView(widget).colors.btnColor"
                        :clip-path="`url(#stepper-right-${widget.id})`"
                      />
                      <rect
                        :x="stepperView(widget).signs.left.hRect.x"
                        :y="stepperView(widget).signs.left.hRect.y"
                        :width="stepperView(widget).signs.left.hRect.w"
                        :height="stepperView(widget).signs.left.hRect.h"
                        :fill="stepperView(widget).signs.left.color"
                      />
                      <rect
                        :x="stepperView(widget).signs.right.hRect.x"
                        :y="stepperView(widget).signs.right.hRect.y"
                        :width="stepperView(widget).signs.right.hRect.w"
                        :height="stepperView(widget).signs.right.hRect.h"
                        :fill="stepperView(widget).signs.right.color"
                      />
                      <rect
                        v-if="stepperView(widget).signs.right.vRect"
                        :x="stepperView(widget).signs.right.vRect.x"
                        :y="stepperView(widget).signs.right.vRect.y"
                        :width="stepperView(widget).signs.right.vRect.w"
                        :height="stepperView(widget).signs.right.vRect.h"
                        :fill="stepperView(widget).signs.right.color"
                      />
                      <text
                        class="pv-stepper-text"
                        :clip-path="`url(#stepper-text-${widget.id})`"
                        :x="stepperView(widget).textX"
                        :y="stepperView(widget).textY"
                        dominant-baseline="text-before-edge"
                        :font-size="stepperView(widget).fontH"
                        :fill="stepperView(widget).colors.textColor"
                      >{{ stepperView(widget).text }}</text>
                      <rect
                        v-if="stepperView(widget).border > 0"
                        :x="stepperView(widget).border / 2"
                        :y="stepperView(widget).border / 2"
                        :width="stepperView(widget).w - stepperView(widget).border"
                        :height="stepperView(widget).h - stepperView(widget).border"
                        :rx="Math.max(0, stepperView(widget).radius - stepperView(widget).border / 2)"
                        fill="none"
                        :stroke="stepperView(widget).colors.borderColor"
                        :stroke-width="stepperView(widget).border"
                      />
                    </svg>

                    <svg
                      v-else-if="widget.type === 'table'"
                      class="pv-table"
                      :style="{ '--text-family': fontFamily(widget.font) }"
                      :viewBox="`0 0 ${Math.max(1, widget.w)} ${Math.max(1, widget.h)}`"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <clipPath :id="`table-inner-${widget.id}`">
                          <rect
                            :x="tableView(widget).inner.x"
                            :y="tableView(widget).inner.y"
                            :width="tableView(widget).inner.w"
                            :height="tableView(widget).inner.h"
                          />
                        </clipPath>
                        <clipPath
                          v-for="cell in tableView(widget).cells"
                          :key="`table-clip-${cell.index}`"
                          :id="`table-cell-${widget.id}-${cell.index}`"
                        >
                          <rect
                            :x="cell.clip.x"
                            :y="cell.clip.y"
                            :width="cell.clip.w"
                            :height="cell.clip.h"
                          />
                        </clipPath>
                      </defs>
                      <rect
                        x="0"
                        y="0"
                        :width="tableView(widget).w"
                        :height="tableView(widget).h"
                        :rx="tableView(widget).radius"
                        :fill="tableView(widget).colors.bgColor"
                        :fill-opacity="tableView(widget).alpha / 255"
                      />
                      <rect
                        v-if="tableView(widget).border > 0"
                        :x="tableView(widget).border / 2"
                        :y="tableView(widget).border / 2"
                        :width="tableView(widget).w - tableView(widget).border"
                        :height="tableView(widget).h - tableView(widget).border"
                        :rx="Math.max(0, tableView(widget).radius - tableView(widget).border / 2)"
                        fill="none"
                        :stroke="tableView(widget).colors.borderColor"
                        :stroke-width="tableView(widget).border"
                      />
                      <g :clip-path="`url(#table-inner-${widget.id})`">
                        <rect
                          v-for="row in tableView(widget).rowBoxes"
                          :key="`table-row-${row.row}`"
                          :x="row.x"
                          :y="row.y"
                          :width="row.w"
                          :height="row.h"
                          :fill="row.selected ? tableView(widget).colors.selColor : (row.zebra ? tableView(widget).colors.zebraColor : tableView(widget).colors.bgColor)"
                          :fill-opacity="tableView(widget).alpha / 255"
                        />
                        <rect
                          v-if="tableView(widget).headerH > 0"
                          :x="tableView(widget).inner.x"
                          :y="tableView(widget).inner.y"
                          :width="tableView(widget).inner.w"
                          :height="tableView(widget).headerH"
                          :fill="tableView(widget).colors.headerColor"
                          :fill-opacity="tableView(widget).alpha / 255"
                        />
                        <rect
                          v-for="(line, lineIndex) in tableView(widget).vLines"
                          :key="`table-vline-${lineIndex}`"
                          :x="line.x"
                          :y="line.y"
                          :width="line.w"
                          :height="line.h"
                          :fill="tableView(widget).colors.lineColor"
                          :fill-opacity="tableView(widget).alpha / 255"
                        />
                        <rect
                          v-for="(line, lineIndex) in tableView(widget).hLines"
                          :key="`table-hline-${lineIndex}`"
                          :x="line.x"
                          :y="line.y"
                          :width="line.w"
                          :height="line.h"
                          :fill="tableView(widget).colors.lineColor"
                          :fill-opacity="tableView(widget).alpha / 255"
                        />
                        <text
                          v-for="cell in tableView(widget).cells"
                          :key="`table-cell-${cell.index}`"
                          class="pv-table-text"
                          :clip-path="`url(#table-cell-${widget.id}-${cell.index})`"
                          :x="cell.x"
                          :y="cell.y"
                          dominant-baseline="text-before-edge"
                          :font-size="tableView(widget).fontH"
                          :fill="cell.color"
                          :fill-opacity="tableView(widget).alpha / 255"
                        >{{ cell.text }}</text>
                        <rect
                          v-if="tableView(widget).scrollbar"
                          :x="tableView(widget).scrollbar.x"
                          :y="tableView(widget).scrollbar.y"
                          :width="tableView(widget).scrollbar.w"
                          :height="tableView(widget).scrollbar.h"
                          :rx="tableView(widget).scrollbar.radius"
                          :fill="tableView(widget).colors.scrollColor"
                          fill-opacity="0.5"
                        />
                      </g>
                    </svg>

                    <svg
                      v-else-if="widget.type === 'dropdown'"
                      class="pv-dropdown"
                      :style="{
                        '--text-family': fontFamily(widget.font),
                        width: dropdownView(widget).w + 'px',
                        height: Math.max(widget.h, dropdownView(widget).expandedH) + 'px',
                      }"
                      :viewBox="`0 0 ${dropdownView(widget).w} ${Math.max(widget.h, dropdownView(widget).expandedH)}`"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <clipPath :id="`dropdown-header-${widget.id}`">
                          <rect x="0" y="0" :width="dropdownView(widget).w" :height="dropdownView(widget).optionH" />
                        </clipPath>
                        <clipPath :id="`dropdown-list-${widget.id}`">
                          <rect
                            x="0"
                            :y="dropdownView(widget).list.y1"
                            :width="dropdownView(widget).list.w"
                            :height="dropdownView(widget).list.h"
                          />
                        </clipPath>
                        <template v-for="row in dropdownView(widget).rows" :key="`dropdown-hl-clip-${row.index}`">
                          <clipPath v-if="row.highlight" :id="`dropdown-highlight-${widget.id}-${row.index}`">
                            <rect
                              :x="row.highlight.clip.x1"
                              :y="row.highlight.clip.y1"
                              :width="row.highlight.clip.x2 - row.highlight.clip.x1 + 1"
                              :height="row.highlight.clip.y2 - row.highlight.clip.y1 + 1"
                            />
                          </clipPath>
                        </template>
                      </defs>
                      <rect
                        x="0"
                        y="0"
                        :width="dropdownView(widget).w"
                        :height="dropdownView(widget).optionH"
                        :rx="dropdownView(widget).radius"
                        :fill="dropdownView(widget).colors.bgColor"
                        :fill-opacity="dropdownView(widget).alpha / 255"
                      />
                      <rect
                        v-if="dropdownView(widget).border > 0"
                        :x="dropdownView(widget).border / 2"
                        :y="dropdownView(widget).border / 2"
                        :width="dropdownView(widget).w - dropdownView(widget).border"
                        :height="dropdownView(widget).optionH - dropdownView(widget).border"
                        :rx="Math.max(0, dropdownView(widget).radius - dropdownView(widget).border / 2)"
                        fill="none"
                        :stroke="dropdownView(widget).colors.borderColor"
                        :stroke-width="dropdownView(widget).border"
                        :stroke-opacity="dropdownView(widget).alpha / 255"
                      />
                      <text
                        v-if="dropdownView(widget).headerText"
                        class="pv-dropdown-text"
                        :clip-path="`url(#dropdown-header-${widget.id})`"
                        :x="dropdownView(widget).headerText.x"
                        :y="dropdownView(widget).headerText.y"
                        dominant-baseline="text-before-edge"
                        :font-size="dropdownView(widget).fontH"
                        :fill="dropdownView(widget).colors.textColor"
                        :fill-opacity="dropdownView(widget).alpha / 255"
                      >{{ dropdownView(widget).headerText.text }}</text>
                      <path
                        v-if="dropdownView(widget).chevron"
                        :d="dropdownView(widget).chevron.path"
                        fill="none"
                        :stroke="dropdownView(widget).colors.textColor"
                        :stroke-width="dropdownView(widget).chevron.lineWidth"
                        :stroke-opacity="dropdownView(widget).alpha / 255"
                        :clip-path="`url(#dropdown-header-${widget.id})`"
                      />
                      <g v-if="dropdownView(widget).isOpen && dropdownView(widget).visibleItems > 0">
                        <rect
                          :x="dropdownView(widget).list.x"
                          :y="dropdownView(widget).list.y1"
                          :width="dropdownView(widget).list.w"
                          :height="dropdownView(widget).list.h"
                          :rx="dropdownView(widget).radius"
                          :fill="dropdownView(widget).colors.bgColor"
                          :fill-opacity="dropdownView(widget).alpha / 255"
                        />
                        <rect
                          v-if="dropdownView(widget).border > 0"
                          :x="dropdownView(widget).border / 2"
                          :y="dropdownView(widget).list.y1 + dropdownView(widget).border / 2"
                          :width="dropdownView(widget).w - dropdownView(widget).border"
                          :height="dropdownView(widget).list.h - dropdownView(widget).border"
                          :rx="Math.max(0, dropdownView(widget).radius - dropdownView(widget).border / 2)"
                          fill="none"
                          :stroke="dropdownView(widget).colors.borderColor"
                          :stroke-width="dropdownView(widget).border"
                          :stroke-opacity="dropdownView(widget).alpha / 255"
                        />
                        <template v-for="row in dropdownView(widget).rows" :key="`dropdown-row-${row.index}`">
                          <rect
                            v-if="row.highlight"
                            :clip-path="`url(#dropdown-highlight-${widget.id}-${row.index})`"
                            :x="row.highlight.rect.x1"
                            :y="row.highlight.rect.y1"
                            :width="row.highlight.rect.x2 - row.highlight.rect.x1 + 1"
                            :height="row.highlight.rect.y2 - row.highlight.rect.y1 + 1"
                            :rx="row.highlight.radius"
                            :fill="dropdownView(widget).colors.selColor"
                            :fill-opacity="dropdownView(widget).alpha / 255"
                          />
                          <text
                            class="pv-dropdown-text"
                            :clip-path="`url(#dropdown-list-${widget.id})`"
                            :x="row.x"
                            :y="row.y"
                            dominant-baseline="text-before-edge"
                            :font-size="dropdownView(widget).fontH"
                            :fill="dropdownView(widget).colors.textColor"
                            :fill-opacity="dropdownView(widget).alpha / 255"
                          >{{ row.text }}</text>
                        </template>
                        <rect
                          v-if="dropdownView(widget).scrollbar"
                          :x="dropdownView(widget).scrollbar.x"
                          :y="dropdownView(widget).scrollbar.y"
                          :width="dropdownView(widget).scrollbar.w"
                          :height="dropdownView(widget).scrollbar.h"
                          :rx="dropdownView(widget).scrollbar.radius"
                          :fill="dropdownView(widget).colors.scrollColor"
                          :fill-opacity="dropdownView(widget).scrollbar.alpha / 255"
                        />
                      </g>
                    </svg>

                    <svg
                      v-else-if="widget.type === 'tabview'"
                      class="pv-tabview"
                      :style="{ '--text-family': fontFamily(widget.font) }"
                      :viewBox="`0 0 ${tabviewView(widget).w} ${tabviewView(widget).h}`"
                      preserveAspectRatio="none"
                    >
                      <!-- 1. sgl_draw_rect()：背景填充 + 外边框 -->
                      <rect
                        :x="tabviewView(widget).bg.x"
                        :y="tabviewView(widget).bg.y"
                        :width="tabviewView(widget).bg.w"
                        :height="tabviewView(widget).bg.h"
                        :rx="tabviewView(widget).bg.radius"
                        :fill="tabviewView(widget).colors.bgColor"
                        :fill-opacity="tabviewView(widget).alpha / 255"
                      />
                      <rect
                        v-if="tabviewView(widget).frame.width > 0"
                        :x="tabviewView(widget).frame.x"
                        :y="tabviewView(widget).frame.y"
                        :width="tabviewView(widget).frame.w"
                        :height="tabviewView(widget).frame.h"
                        :rx="Math.max(0, tabviewView(widget).frame.radius - tabviewView(widget).frame.width / 2)"
                        fill="none"
                        :stroke="tabviewView(widget).colors.borderColor"
                        :stroke-width="tabviewView(widget).frame.width"
                        :stroke-opacity="tabviewView(widget).alpha / 255"
                      />
                      <!-- 2. 逐页签：竖向分隔线、当前页指示条、居中标题（裁剪区是 obj->area） -->
                      <template v-for="cell in tabviewView(widget).cells" :key="`tabview-cell-${cell.index}`">
                        <rect
                          v-if="cell.separator"
                          :x="cell.separator.x"
                          :y="cell.separator.y"
                          :width="cell.separator.w"
                          :height="cell.separator.h"
                          :fill="tabviewView(widget).colors.borderColor"
                          :fill-opacity="tabviewView(widget).alpha / 255"
                        />
                        <rect
                          v-if="cell.indicator"
                          :x="cell.indicator.x"
                          :y="cell.indicator.y"
                          :width="cell.indicator.w"
                          :height="cell.indicator.h"
                          :fill="tabviewView(widget).colors.textActiveColor"
                          :fill-opacity="tabviewView(widget).alpha / 255"
                        />
                        <text
                          class="pv-tabview-text"
                          :x="cell.textX"
                          :y="cell.textY"
                          dominant-baseline="text-before-edge"
                          :font-size="tabviewView(widget).fontH"
                          :fill="cell.active ? tabviewView(widget).colors.textActiveColor : tabviewView(widget).colors.textColor"
                          :fill-opacity="tabviewView(widget).alpha / 255"
                        >{{ cell.text }}</text>
                        <!-- 点击页签切换当前页（只影响设计器画布显示，与运行时点击一致） -->
                        <rect
                          class="pv-tabview-hit"
                          :x="cell.x1"
                          :y="cell.y1"
                          :width="cell.w"
                          :height="cell.h"
                          fill="transparent"
                          @click.stop="onTabviewCellClick(widget, cell.index)"
                        />
                      </template>
                      <!-- 3. 标签栏底部基线 -->
                      <rect
                        v-if="tabviewView(widget).baseline"
                        :x="tabviewView(widget).baseline.x"
                        :y="tabviewView(widget).baseline.y"
                        :width="tabviewView(widget).baseline.w"
                        :height="tabviewView(widget).baseline.h"
                        :fill="tabviewView(widget).colors.borderColor"
                        :fill-opacity="tabviewView(widget).alpha / 255"
                      />
                    </svg>

                    <div v-else-if="widget.type === 'switch'" class="pv-switch">
                      <div class="pv-switch-body" :style="switchBodyStyle(widget)"></div>
                      <div class="pv-switch-knob" :style="switchKnobStyle(widget)"></div>
                    </div>

                    <div v-else-if="widget.type === 'checkbox'" class="pv-checkbox" :style="{ '--text-family': fontFamily(widget.font) }">
                      <span
                        class="pv-check-box"
                        :style="{
                          width: checkMark(widget).size + 'px',
                          height: checkMark(widget).size + 'px',
                          background: widget.status ? widget.boxColor : 'transparent',
                          border: widget.status ? '0' : `2px solid ${widget.boxColor}`,
                          borderRadius: checkMark(widget).radius + 'px',
                        }"
                      >
                        <svg
                          v-if="widget.status"
                          :viewBox="`0 0 ${checkMark(widget).size} ${checkMark(widget).size}`"
                          class="pv-check-mark"
                        >
                          <path
                            :d="checkMark(widget).d"
                            fill="none"
                            :stroke="widget.checkColor"
                            :stroke-width="checkMark(widget).width"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          />
                        </svg>
                      </span>
                      <span :style="{ color: widget.textColor, fontSize: fontPx(widget.font) + 'px' }">{{ widget.text }}</span>
                    </div>

                    <div
                      v-else-if="widget.type === 'led'"
                      class="pv-led"
                      :style="{
                        background: ledBackground(widget),
                        opacity: widget.alpha / 255,
                      }"
                    ></div>

                    <div
                      v-else-if="widget.type === 'textbox'"
                      class="pv-textbox"
                      :style="{
                        background: widget.bgColor,
                        border: `${widget.borderWidth}px solid ${widget.borderColor}`,
                        borderRadius: widget.radius + 'px',
                        color: widget.textColor,
                        fontSize: fontPx(widget.font) + 'px',
                        '--text-family': fontFamily(widget.font),
                      }"
                    >{{ widget.text }}</div>

                    <svg v-else-if="widget.type === 'qrcode'" class="pv-qrcode" viewBox="0 0 21 21" preserveAspectRatio="none">
                      <rect x="0" y="0" width="21" height="21" :fill="widget.bgColor" />
                      <rect
                        v-for="(cell, index) in qrCells(widget)"
                        :key="index"
                        :x="cell[0]"
                        :y="cell[1]"
                        width="1"
                        height="1"
                        :fill="widget.cellColor"
                      />
                    </svg>
                  </div>

                  <template v-if="selectedIds.length === 1 && widget.id === selectedId">
                    <span
                      v-for="handle in ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']"
                      :key="handle"
                      class="ds-handle"
                      :class="`handle-${handle}`"
                      @mousedown.stop="startDrag($event, widget, handle)"
                    ></span>
                    <span class="ds-selection-tag">{{ widget.name }} · {{ Math.round(widget.w) }}×{{ Math.round(widget.h) }}</span>
                  </template>
                </div>
              </div>
            </div>
          </div>
          <div v-if="project.widgets.length === 0" class="ds-canvas-hint">从左侧拖入组件开始设计</div>
        </section>

        <div
          v-if="!bottomCollapsed"
          class="ds-bottom-resizer"
          :class="{ active: bottomResizing }"
          title="拖动调整底部面板高度"
          @mousedown="startBottomResize"
        ></div>

        <!-- 底部面板 -->
        <div
          class="ds-bottom"
          :class="{ collapsed: bottomCollapsed }"
          :style="bottomCollapsed ? undefined : { height: bottomHeight + 'px' }"
        >
          <div class="ds-bottom-tabs">
            <button class="ds-bottom-tab" :class="{ active: bottomTab === 'assets' }" @click="openIconLibrary(false, 'assets')">
              资源 <span class="ds-count">{{ builtinFonts.length }}</span>
            </button>
            <button class="ds-bottom-tab" :class="{ active: bottomTab === 'console' }" @click="bottomTab = 'console'">
              控制台 <span class="ds-count">{{ consoleLog.length }}</span>
            </button>
            <button class="ds-bottom-tab" :class="{ active: bottomTab === 'errors' }" @click="bottomTab = 'errors'">
              错误 <span class="ds-count" :class="{ warn: validationErrors.length }">{{ validationErrors.length }}</span>
            </button>
            <button class="ds-bottom-tab" :class="{ active: bottomTab === 'code' }" @click="bottomTab = 'code'">代码</button>
            <button class="ds-bottom-tab" :class="{ active: bottomTab === 'build' }" @click="bottomTab = 'build'">
              编译 <span class="ds-count">{{ buildLogs.length }}</span>
            </button>
            <span class="ds-bottom-spacer"></span>
            <button v-if="bottomTab === 'console'" class="ds-mini-btn" @click="clearConsole">清空</button>
            <button v-if="bottomTab === 'build'" class="ds-mini-btn" @click="clearBuildLogs">清空</button>
            <template v-if="bottomTab === 'code'">
              <button class="ds-mini-btn" @click="copyCode">复制</button>
              <button class="ds-mini-btn" title="选择目录，导出 UI 源码、sgl_config.h 与图标/本地字体 C 文件（SGL 内置字体不导出）" @click="exportCFile">导出 C 文件</button>
            </template>
            <button class="ds-collapse-btn" :title="bottomCollapsed ? '展开面板' : '收起面板'" @click="bottomCollapsed = !bottomCollapsed">
              <svg viewBox="0 0 16 16"><path :d="bottomCollapsed ? 'M4 10 L8 6 L12 10' : 'M4 6 L8 10 L12 6'" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
            </button>
          </div>
          <div class="ds-bottom-body">
            <div v-if="bottomTab === 'assets'" class="ds-icons">
              <div class="ds-icons-toolbar">
                <select class="ds-input ds-select-inline ds-icon-font-select" v-model="iconFontFile" @change="onIconFontChange">
                  <option v-for="font in builtinFonts" :key="font.file" :value="font.file" :title="font.path">
                    {{ font.custom ? '自定义 · ' : '' }}{{ font.name }}
                  </option>
                </select>
                <button
                  class="ds-mini-btn"
                  title="从电脑添加自己的 TTF / OTF 图标字体（可多选），添加后即可预览、拖入画布并参与取模"
                  @click="addCustomIconFonts"
                >+ 添加字体</button>
                <button
                  v-if="currentCustomFont"
                  class="ds-mini-btn danger"
                  title="把当前自定义字体从资源列表移除（不会删除磁盘文件）"
                  @click="removeCustomIconFont"
                >移除</button>
                <input v-model="iconFontSearch" class="ds-input ds-icon-search" type="text" placeholder="搜索图标名称或 Unicode" />
                <label class="ds-check">字号
                  <select v-model.number="iconDefaultSize" class="ds-select ds-icon-size">
                    <option v-for="size in iconSizeOptions" :key="size" :value="size">{{ size }}</option>
                  </select>
                </label>
                <span class="ds-icons-count">{{ filteredIconGlyphs.length }} 个图标</span>
                <span class="ds-icons-hint">拖拽或单击图标添加到画布 · 相同字号会合并生成字体</span>
              </div>
              <div v-if="iconFontLoading" class="ds-bottom-empty">正在解析图标字体...</div>
              <div v-else-if="!builtinFonts.length" class="ds-bottom-empty">暂无图标字体，点「+ 添加字体」导入自己的 TTF / OTF 字体</div>
              <div v-else class="ds-icon-wrap">
                <button
                  v-for="glyph in visibleIconGlyphs"
                  :key="glyph.code"
                  class="ds-icon-cell"
                  :title="`${glyph.name}  U+${glyph.code.toString(16).toUpperCase()}（拖拽或单击添加到画布）`"
                  @mousedown="startIconDrag($event, glyph)"
                  @click="onIconCellClick(glyph)"
                >
                  <span class="ds-icon-glyph" :style="{ '--icon-family': iconFontFamilies[iconFontFile] || 'inherit' }">{{ glyph.char }}</span>
                </button>
                <span v-if="!visibleIconGlyphs.length" class="ds-bottom-empty">没有匹配的图标</span>
              </div>
              <button
                v-if="visibleIconGlyphs.length < filteredIconGlyphs.length"
                class="ds-load-more"
                @click="iconGlyphLimit += 240"
              >加载更多（剩余 {{ filteredIconGlyphs.length - visibleIconGlyphs.length }}）</button>
            </div>

            <div v-else-if="bottomTab === 'console'" class="ds-console">
              <div v-for="(line, index) in consoleLog" :key="index" class="ds-console-line" :class="line.type">
                <span class="ds-console-time">{{ line.time }}</span>
                <span class="ds-console-text">{{ line.text }}</span>
              </div>
              <div v-if="!consoleLog.length" class="ds-bottom-empty">暂无输出</div>
            </div>

            <div v-else-if="bottomTab === 'errors'" class="ds-errors">
              <div v-for="(err, index) in validationErrors" :key="index" class="ds-error-line">
                <span class="ds-error-dot"></span>{{ err }}
              </div>
              <div v-if="!validationErrors.length" class="ds-bottom-empty ok">未发现明显问题</div>
            </div>

            <div v-else-if="bottomTab === 'build'" ref="buildLogRef" class="ds-build">
              <div
                v-for="(line, index) in buildLogs"
                :key="index"
                class="ds-build-line"
                :class="{ error: /\[ERROR\]|失败|error/i.test(line), ok: /完成|已启动/.test(line) }"
              >{{ line }}</div>
              <div v-if="!buildLogs.length" class="ds-bottom-empty">点击“运行”后，内置 TCC 编译与图标字体生成的日志会显示在这里（无需 gcc / CMake / make）</div>
            </div>

            <pre v-else class="ds-code">{{ generatedCode }}</pre>
          </div>
        </div>
      </div>

      <!-- 右侧：检查器 -->
      <aside class="ds-right">
        <div class="ds-inspector-tabs">
          <button class="ds-inspector-tab" :class="{ active: activeTab === 'inspect' }" @click="activeTab = 'inspect'">检查器</button>
          <button class="ds-inspector-tab" :class="{ active: activeTab === 'layers' }" @click="activeTab = 'layers'">图层</button>
          <button class="ds-inspector-tab" :class="{ active: activeTab === 'history' }" @click="activeTab = 'history'">历史</button>
          <button class="ds-inspector-tab" :class="{ active: activeTab === 'fonts' }" @click="activeTab = 'fonts'">字体</button>
        </div>

        <div class="ds-inspector-body">
          <div v-if="activeTab === 'inspect'" class="ds-pane">
            <div v-if="selectionCount > 1" class="ds-multi-note">
              已选择 {{ selectionCount }} 个控件，命令栏的对齐、分布、缩放和删除会作用于全部选中项。
            </div>
            <template v-if="selectedWidget">
              <details class="ds-group" open>
                <summary>对象</summary>
                <div class="ds-group-body">
                  <div class="ds-row">
                    <label class="ds-label">类型</label>
                    <span class="ds-value">{{ selectedDef.name }}</span>
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">名称</label>
                    <input class="ds-input" type="text" :value="selectedWidget.name" @input="onFieldInput({ key: 'name', type: 'text' }, $event)" />
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">父控件</label>
                    <div class="ds-parent-pick">
                      <select class="ds-input" :value="selectedWidget.parentId || ''" @change="onParentWidgetChange">
                        <option value="">屏幕（无）</option>
                        <option v-for="option in parentWidgetOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                      </select>
                      <button
                        class="ds-mini-btn"
                        :class="{ active: parentPickMode }"
                        :title="parentPickMode ? '取消拾取 (Esc)' : '在画布上直接点选父控件'"
                        @click="toggleParentPick"
                      >{{ parentPickMode ? '取消' : '拾取' }}</button>
                    </div>
                  </div>
                  <p class="ds-hint-text">父控件在导出时作为 create() 的 parent；可点「拾取」后直接在画布上点选。手动选择后不会再随位置自动改挂标签页。</p>
                </div>
              </details>

              <details class="ds-group" open>
                <summary>位置与尺寸</summary>
                <div class="ds-group-body">
                  <div v-for="field in commonFields" :key="field.key" class="ds-row">
                    <label class="ds-label">{{ field.label }}</label>
                    <input class="ds-input" type="number" :min="field.min" :value="selectedWidget[field.key]" @input="updateCommon(field, $event)" />
                  </div>
                  <p v-if="isCircularWidget(selectedWidget)" class="ds-hint-text">圆形、指示灯与圆环始终保持正圆（长宽一致）：修改宽或高，另一个会同步为相同数值；圆环直径还会收敛为偶数。</p>
                </div>
              </details>

              <details v-if="selectedTabviewParent" class="ds-group" open>
                <summary>所属标签页</summary>
                <div class="ds-group-body">
                  <div class="ds-row">
                    <label class="ds-label">父控件</label>
                    <span class="ds-value">{{ selectedTabviewParent.name }}</span>
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">所在页</label>
                    <select class="ds-input" :value="selectedWidget.parentPage || 0" @change="onParentPageChange">
                      <option v-for="(title, index) in selectedTabviewPages" :key="index" :value="index">
                        {{ index + 1 }}. {{ title || '（空标题）' }}
                      </option>
                    </select>
                  </div>
                  <p class="ds-hint-text">控件只在这一页显示；画布会跟随标签页的「当前页」切换显示，导出时挂到对应页面对象下。</p>
                </div>
              </details>

              <details class="ds-group" open>
                <summary>{{ isIconSelection ? '图标（Label）' : selectedDef.name }} 参数</summary>
                <div class="ds-group-body">
                  <div
                    v-for="field in (isIconSelection ? [] : selectedDef.fields)"
                    :key="field.key"
                    class="ds-row"
                    :class="{ 'ds-row-full': field.type === 'menuPages' || field.type === 'tableCells' }"
                  >
                    <label v-if="field.type !== 'menuPages' && field.type !== 'tableCells'" class="ds-label">{{ field.label }}</label>

                    <input
                      v-if="field.type === 'number'"
                      class="ds-input"
                      type="number"
                      :min="numberFieldMin(field)"
                      :max="numberFieldMax(field)"
                      :value="selectedWidget[field.key]"
                      @input="onFieldInput(field, $event)"
                    />

                    <input
                      v-else-if="field.type === 'text'"
                      class="ds-input"
                      type="text"
                      :value="selectedWidget[field.key]"
                      @input="onFieldInput(field, $event)"
                    />

                    <textarea
                      v-else-if="field.type === 'textarea'"
                      class="ds-input ds-textarea"
                      rows="4"
                      :value="selectedWidget[field.key]"
                      @input="onFieldInput(field, $event)"
                    ></textarea>

                    <div v-else-if="field.type === 'color'" class="ds-color">
                      <input class="ds-swatch" type="color" :value="selectedWidget[field.key] || '#000000'" @input="onFieldInput(field, $event)" />
                      <input
                        class="ds-input ds-color-text"
                        type="text"
                        :placeholder="field.allowEmpty ? '透明' : '#RRGGBB'"
                        :value="selectedWidget[field.key]"
                        @input="onFieldInput(field, $event)"
                      />
                    </div>

                    <select
                      v-else-if="field.type === 'select'"
                      class="ds-input ds-select-inline"
                      :value="selectedWidget[field.key]"
                      @change="onFieldInput(field, $event)"
                    >
                      <option
                        v-for="option in (field.key === 'font' ? fontOptions : field.options)"
                        :key="option.value"
                        :value="option.value"
                      >{{ option.label }}</option>
                    </select>

                    <label v-else-if="field.type === 'checkbox'" class="ds-switch-row">
                      <input type="checkbox" :checked="selectedWidget[field.key]" @change="onFieldInput(field, $event)" />
                      <span>{{ selectedWidget[field.key] ? '已启用' : '未启用' }}</span>
                    </label>

                    <div v-else-if="field.type === 'menuPages'" class="ds-menu-pages">
                      <div v-for="(page, pageIndex) in menuPages(selectedWidget)" :key="page.id || pageIndex" class="ds-menu-page">
                        <div class="ds-menu-page-head">
                          <span class="ds-menu-page-tag">{{ pageIndex === 0 ? '根页面' : `子页面 ${pageIndex}` }}</span>
                          <input class="ds-input" type="text" :value="page.title" placeholder="页面标题" @input="onMenuPageTitleInput(pageIndex, $event)" />
                          <button v-if="pageIndex > 0" class="ds-mini-btn" title="删除该页面" @click="removeMenuPage(pageIndex)">删除</button>
                        </div>
                        <div v-for="(item, itemIndex) in page.items" :key="itemIndex" class="ds-menu-item-row">
                          <input class="ds-input ds-menu-item-text" type="text" :value="item.text" placeholder="菜单项文字" @input="onMenuItemInput(pageIndex, itemIndex, $event)" />
                          <select class="ds-input ds-menu-item-type" :value="item.type" @change="onMenuItemType(pageIndex, itemIndex, $event)">
                            <option value="action">动作</option>
                            <option value="submenu">子菜单</option>
                          </select>
                          <button
                            class="ds-mini-btn ds-menu-icon-btn"
                            :title="item.iconId ? '更换图标' : '添加图标'"
                            :disabled="menuIconBusy"
                            @click="chooseMenuItemIcon(pageIndex, itemIndex)"
                          ><img v-if="item.iconId && menuIconUrls[item.iconId]" :src="menuIconUrls[item.iconId]" alt="" /><svg v-else viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M464 64H48C21.49 64 0 85.49 0 112v288c0 26.51 21.49 48 48 48h416c26.51 0 48-21.49 48-48V112c0-26.51-21.49-48-48-48zm-6 336H54a6 6 0 0 1-6-6V118a6 6 0 0 1 6-6h404a6 6 0 0 1 6 6v276a6 6 0 0 1-6 6zM128 160c0-17.67 14.33-32 32-32s32 14.33 32 32-14.33 32-32 32-32-14.33-32-32zm320 192H64l96-112 60 70 60-70 72 84 32-36 64 64z" /></svg></button>
                          <button v-if="item.iconId" class="ds-mini-btn" title="清除图标" @click="clearMenuItemIcon(pageIndex, itemIndex)">清空</button>
                          <button class="ds-mini-btn" title="删除菜单项" @click="removeMenuItem(pageIndex, itemIndex)">×</button>
                          <select
                            v-if="item.type === 'submenu'"
                            class="ds-input ds-menu-item-target"
                            :value="item.target"
                            @change="onMenuSubmenuTarget(pageIndex, itemIndex, $event)"
                          >
                            <option v-for="option in menuTargetOptions(selectedWidget, page.id)" :key="option.value" :value="option.value">{{ option.label }}</option>
                          </select>
                        </div>
                        <button class="ds-mini-btn" @click="addMenuItem(pageIndex)">+ 菜单项</button>
                      </div>
                      <button v-if="menuPages(selectedWidget).length < MENU_MAX_PAGES" class="ds-mini-btn" @click="addMenuPage">+ 子页面</button>
                      <p class="ds-hint-text">画布与仿真首帧显示根页面；点击带箭头的条目进入子页面。最多 {{ MENU_MAX_PAGES }} 层（含根页面）。</p>
                    </div>

                    <div v-else-if="field.type === 'tableCells'" class="ds-table-cells">
                      <div class="ds-table-toolbar">
                        <span>列数 {{ tableEditorData(selectedWidget).cols }} / {{ TABLE_COL_MAX }}</span>
                        <button class="ds-mini-btn" title="减少一列" :disabled="tableEditorData(selectedWidget).cols <= 1" @click="changeTableCols(-1)">− 列</button>
                        <button class="ds-mini-btn" title="增加一列" :disabled="tableEditorData(selectedWidget).cols >= TABLE_COL_MAX" @click="changeTableCols(1)">+ 列</button>
                        <button class="ds-mini-btn" @click="addTableRow">+ 行</button>
                      </div>
                      <div v-for="(row, rowIndex) in tableEditorData(selectedWidget).cells" :key="rowIndex" class="ds-table-row">
                        <input
                          v-for="(text, colIndex) in row"
                          :key="colIndex"
                          class="ds-input ds-table-cell"
                          type="text"
                          :value="text"
                          :placeholder="`R${rowIndex + 1}C${colIndex + 1}`"
                          @input="onTableCellInput(rowIndex, colIndex, $event)"
                        />
                        <button class="ds-mini-btn" title="删除该行" @click="removeTableRow(rowIndex)">×</button>
                      </div>
                      <div class="ds-table-col-config">
                        <div v-for="(width, colIndex) in tableEditorData(selectedWidget).colWidths" :key="colIndex" class="ds-table-col-item">
                          <span>列{{ colIndex + 1 }}</span>
                          <input
                            class="ds-input"
                            type="number"
                            min="0"
                            title="列宽（0=自动分配）"
                            :value="width"
                            @input="onTableColWidth(colIndex, $event)"
                          />
                          <select class="ds-input" :value="tableEditorData(selectedWidget).colAligns[colIndex]" @change="onTableColAlign(colIndex, $event)">
                            <option v-for="option in TABLE_ALIGN_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                          </select>
                        </div>
                      </div>
                      <p class="ds-hint-text">首行可作表头；列宽为 0 时按 SGL 规则平分剩余宽度，超宽文字按单元格裁剪。内置点阵字只含 ASCII，中文请用本地字体。</p>
                    </div>
                  </div>

                  <p v-if="selectedWidget.type === 'switch'" class="ds-hint-text">
                    滑块间距可正可负：正值让内部滑块缩小，负值让外框缩小、滑块超出外框；
                    绝对值必须小于控件高度的一半（当前允许 ±{{ switchMaxMargin(selectedWidget.h) }}）。
                  </p>

                  <p v-if="selectedWidget.type === 'scope'" class="ds-hint-text">
                    每通道采样缓冲区长度自动等于绘图区宽度（当前 {{ scopeGeometry(selectedWidget).cap }} px）。
                    「预览波形」用于静态展示，导出 C 时会预填充同一套整数波形，仿真首帧与画布一致；
                    运行时调用 sgl_scope_append_data() 写入真实采样值即可滚动刷新。
                  </p>

                  <p v-if="selectedWidget.type === 'barcode'" class="ds-hint-text">
                    采用 Code 128 编码，载荷最多 48 字节且必须是 ASCII 32..127；「自动」对偶数位纯数字使用更紧凑的 Code 128 C。
                    模块宽度为 0 时按控件宽度自适应并受「自动模块上限」限制，放不下时逐像素收窄；静区按「模块」计数，两侧各留一份。
                    内置点阵字只含 ASCII，若可读文字用中文请在字体里选择已导入的本地字体。
                  </p>

                  <p v-if="selectedWidget.type === 'menu'" class="ds-hint-text">
                    卡片背景/边框留空时按 SGL 默认规则由标题栏色与列表色混色得到；画布首帧固定选中第一项，
                    与 sgl_menu_create() 的初始状态一致。导出 C 会生成 sgl_menu_def_t 页面表及子菜单引用。
                    内置点阵字只含 ASCII，若菜单项用中文请在「字体」里选择已导入的本地字体。
                    每个菜单项可单独添加图标：图片按「图标转换」栏的 ARGB8565 格式转换，等比缩放到卡片可用高度，
                    图标数据与页面表一起随设计稿保存并导出到生成的 C 代码。
                  </p>

                  <p v-if="selectedWidget.type === 'calendar'" class="ds-hint-text">
                    画布与仿真首帧显示「显示年份 / 月份」并选中指定日期；「今天」用圆环标记，仅在启用时下发。
                    星期首列固定为周一（由 SGL 编译期宏 SGL_CALENDAR_WEEK_START 决定，设计器不提供该选项）。
                    左/右箭头可翻月、点击日期可改选，运行时用 sgl_calendar_get_date() 读取结果。
                  </p>

                  <p v-if="selectedWidget.type === 'table'" class="ds-hint-text">
                    画布按 sgl_table_construct_cb() 复刻首帧：表头固定、奇数行斑马纹、选中行高亮与滚动条位置都由选中行推导。
                    导出 C 会生成行主序静态字符串数组与逐列宽度/对齐设置；运行时可改用 sgl_table_set_cell_cb() 提供动态数据。
                  </p>

                  <p v-if="selectedWidget.type === 'stepper'" class="ds-hint-text">
                    数值按定点整数保存：真实值 = 当前值 / 10^小数位，范围与步长同样按定点填写（例如 2.5 且 1 位小数时填 25）。
                    「到达边界后循环」对应 sgl_stepper_set_wrap()，关闭时到达边界的按钮与符号会自动置灰；画布固定显示未按下状态。
                    内置点阵字只含 ASCII 数字、负号和小数点；本地字体字符集会自动包含当前显示值。
                  </p>

                  <p v-if="selectedWidget.type === 'dropdown'" class="ds-hint-text">
                    选项每行一项，生成静态字符串交给 sgl_dropdown_set_option_static()；单行按底层 text_buf[128] 以字节截断。
                    新建时默认收起；勾选「首帧展开列表」对应 sgl_dropdown_set_open()，展开时控件高度临时撑到标题栏 + 可见行数，画布与仿真首帧一致。
                    运行时可点击标题栏展开/收起；内置点阵字只含 ASCII，中文选项请选择已导入的本地字体。
                  </p>

                  <p v-if="selectedWidget.type === 'tabview'" class="ds-hint-text">
                    标签每行一个，最多 {{ TABVIEW_TAB_MAX }} 页；「当前页」从 0 起，越界时底层 sgl_tabview_set_active() 会忽略并停在第 0 页。
                    「栏高」填 0 时按字体高度 + 12 自动计算；页签等分标签栏、标题居中，底层按整个控件区域裁剪文字，标题过长会溢出到相邻页签。
                    底层静态首帧只画背景、边框、分隔线、选中指示条与文字，sgl_tabview_set_tab_color() / set_bar_color() 等按钮底色不影响首帧，设计器不导出。
                    「选中文字色」同时也是指示条颜色，默认值与边框同为黑色，想突出选中态可改成其它颜色。
                    导出的每个页面是空容器，运行时用 sgl_tabview_get_page() 取回页面对象再添加子控件；内置点阵字只含 ASCII，中文标题请选择本地字体。
                  </p>

                  <template v-if="isIconSelection">
                    <div class="ds-row">
                      <label class="ds-label">字号</label>
                      <input
                        class="ds-input"
                        type="number"
                        min="8"
                        max="128"
                        :value="iconFontSize(selectedWidget)"
                        @change="onIconSizeChange"
                      />
                    </div>
                    <div class="ds-row">
                      <label class="ds-label">图标颜色</label>
                      <input
                        class="ds-color"
                        type="color"
                        :value="iconWidgetColor(selectedWidget)"
                        @change="onIconColorChange"
                      />
                    </div>
                    <div class="ds-row">
                      <label class="ds-label">字体</label>
                      <span class="ds-value">{{ selectedWidget.iconFontName || selectedWidget.fontName || '未选择' }}</span>
                    </div>
                    <div class="ds-row">
                      <label class="ds-label">Unicode</label>
                      <span class="ds-value mono">U+{{ (iconCodeFor(selectedWidget) || 0).toString(16).toUpperCase() }}</span>
                    </div>
                    <div class="ds-btn-row">
                      <button class="ds-mini-btn" @click="openIconLibrary(true)">更换图标</button>
                    </div>
                  </template>
                </div>
              </details>

              <details class="ds-group" open>
                <summary>操作</summary>
                <div class="ds-group-body">
                  <div class="ds-btn-row">
                    <button class="ds-mini-btn" @click="moveLayer(1)">上移</button>
                    <button class="ds-mini-btn" @click="moveLayer(-1)">下移</button>
                    <button class="ds-mini-btn" @click="duplicateSelected">复制</button>
                    <button class="ds-mini-btn danger" @click="deleteSelected">删除</button>
                  </div>
                </div>
              </details>
            </template>

            <template v-else>
              <details class="ds-group" open>
                <summary>画布</summary>
                <div class="ds-group-body">
                  <div class="ds-row">
                    <label class="ds-label">工程名</label>
                    <input class="ds-input" type="text" :value="project.name" @input="onProjectNameInput" />
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">预设</label>
                    <select class="ds-input ds-select-inline" v-model="screenPreset" @change="applyScreenPreset">
                      <option v-for="p in SCREEN_PRESETS" :key="`${p.width}x${p.height}`" :value="`${p.width}x${p.height}`">{{ p.label }}</option>
                      <option value="custom">自定义</option>
                    </select>
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">宽</label>
                    <input class="ds-input" type="number" min="64" max="4096" :value="project.width" @change="setScreenDimension('width', $event.target.value)" />
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">高</label>
                    <input class="ds-input" type="number" min="64" max="4096" :value="project.height" @change="setScreenDimension('height', $event.target.value)" />
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">背景色</label>
                    <div class="ds-color">
                      <input class="ds-swatch" type="color" :value="project.bgColor" @input="onProjectColorInput($event.target.value)" />
                      <input class="ds-input ds-color-text" type="text" :value="project.bgColor" @input="onProjectColorInput($event.target.value)" />
                    </div>
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">背景图片</label>
                    <div class="ds-bg-actions">
                      <button class="ds-mini-btn" :disabled="bgBusy" @click="chooseBackgroundImage">{{ bgBusy ? '处理中…' : (project.bgImage ? '更换' : '选择图片') }}</button>
                      <button class="ds-mini-btn danger" :disabled="!project.bgImage || bgBusy" @click="clearBackgroundImage">清除</button>
                    </div>
                  </div>
                  <div class="ds-row">
                    <label class="ds-label">填充方式</label>
                    <select class="ds-input ds-select-inline" :value="project.bgFitMode" :disabled="bgBusy" @change="onBgFitModeChange">
                      <option value="stretch">拉伸铺满（整图完整显示）</option>
                      <option value="cover">等比裁剪铺满（不变形）</option>
                    </select>
                  </div>
                  <div class="ds-row" v-if="project.bgImage">
                    <label class="ds-label">图片预览</label>
                    <div class="ds-bg-info">
                      <img v-if="bgPreview" class="ds-bg-thumb" :src="bgPreview" alt="背景图预览" />
                      <div class="ds-bg-text">
                        <span class="ds-bg-name" :title="project.bgImage.name">{{ project.bgImage.name }}</span>
                        <span class="ds-bg-meta">{{ project.bgImage.width }}×{{ project.bgImage.height }} · RGB565 · {{ project.bgFitMode === 'cover' ? '等比裁剪' : '拉伸铺满' }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </details>

              <details class="ds-group" open>
                <summary>操作提示</summary>
                <div class="ds-group-body">
                  <ul class="ds-hints">
                    <li>从左侧拖入组件，单击组件后在右侧调整参数</li>
                    <li>拖拽组件移动，拖拽控制点缩放</li>
                    <li>方向键微调，Shift + 方向键 10 像素</li>
                    <li>Delete 删除，Ctrl + A 全选，Ctrl + Z / Y 撤销重做</li>
                    <li>运行按钮会用 SGL + SDL2 打开真实渲染窗口</li>
                  </ul>
                </div>
              </details>
            </template>
          </div>

          <div v-else-if="activeTab === 'layers'" class="ds-pane">
            <div class="ds-btn-row">
              <button class="ds-mini-btn" :disabled="!selectedWidget" @click="moveLayer(1)">上移</button>
              <button class="ds-mini-btn" :disabled="!selectedWidget" @click="moveLayer(-1)">下移</button>
              <button class="ds-mini-btn danger" :disabled="!selectedWidget" @click="deleteSelected">删除</button>
            </div>
            <div v-if="!layerList.length" class="ds-bottom-empty">暂无组件</div>
            <div
              v-for="widget in layerList"
              :key="widget.id"
              class="ds-layer"
              :class="{ active: isSelected(widget), off: widget.hidden }"
              @click="selectWidget(widget.id, $event)"
            >
              <span class="ds-tree-dot"></span>
              <span class="ds-layer-name">{{ widget.name }}</span>
              <span class="ds-layer-type">{{ WIDGET_DEFS[widget.type].name }}</span>
              <button class="ds-eye" @click.stop="toggleHidden(widget)">{{ widget.hidden ? '○' : '●' }}</button>
            </div>
          </div>

          <div v-else-if="activeTab === 'history'" class="ds-pane">
            <div class="ds-history-stat">
              <div class="ds-history-num">{{ historySteps }}</div>
              <div class="ds-history-label">历史快照</div>
            </div>
            <div class="ds-btn-row">
              <button class="ds-mini-btn" :disabled="!canUndo" @click="undo">撤销</button>
              <button class="ds-mini-btn" :disabled="!canRedo" @click="redo">重做</button>
            </div>
            <p class="ds-hint-text">每次拖拽、缩放或修改参数都会生成历史快照，最多保留 80 步。</p>
          </div>

          <div v-else class="ds-pane">
            <div v-for="font in FONT_OPTIONS" :key="font.value" class="ds-font-item">
              <div class="ds-font-name">{{ font.label }}</div>
              <div class="ds-font-sample" :style="{ fontSize: fontPx(font.value) + 'px', '--text-family': fontFamily(font.value) }">Aa 0123 SGL</div>
            </div>
            <p class="ds-hint-text">内置字体是 SGL 的 4bpp 点阵（主要覆盖 ASCII），画布用同族矢量字体近似预览，字形以仿真窗口为准。</p>

            <div class="ds-font-section">
              <div class="ds-font-section-title">本地系统字体</div>
              <div class="ds-row">
                <label class="ds-label">字体</label>
                <input v-model="systemFontQuery" class="ds-input" type="text" placeholder="搜索系统字体" />
              </div>
              <div class="ds-row">
                <label class="ds-label">选择</label>
                <select v-model="systemFontPick" class="ds-input ds-select-inline">
                  <option value="">请选择</option>
                  <option v-for="font in filteredSystemFonts" :key="font.path" :value="font.path">{{ font.name }}</option>
                </select>
              </div>
              <div class="ds-row">
                <label class="ds-label">字号</label>
                <input v-model.number="systemFontSize" class="ds-input" type="number" min="8" max="128" />
              </div>
              <div class="ds-btn-row">
                <button class="ds-mini-btn" :disabled="systemFontsLoading" @click="addSystemFont">添加字体</button>
                <button class="ds-mini-btn" :disabled="systemFontsLoading" @click="loadSystemFonts">刷新列表</button>
              </div>
              <div v-if="systemFontsLoading" class="ds-hint-text">正在读取系统字体...</div>
              <div v-else-if="!systemFonts.length" class="ds-hint-text">未读取到系统字体，可点击“刷新列表”。</div>
              <div v-else class="ds-hint-text">共 {{ systemFonts.length }} 个系统字体，最多显示前 200 个。</div>

              <div v-for="font in project.fonts || []" :key="font.symbol" class="ds-font-item">
                <div class="ds-font-title-row">
                  <div class="ds-font-name">{{ font.name }} · {{ font.size }}px</div>
                  <button class="ds-mini-btn" @click="applySystemFont(font)">应用</button>
                  <button class="ds-mini-btn danger" @click="removeSystemFont(font)">删除</button>
                </div>
                <div
                  class="ds-font-sample"
                  :style="{ fontSize: Math.min(font.size, 32) + 'px', '--text-family': fontFamily(font.symbol) }"
                >Aa 0123 中文</div>
                <div v-if="systemFontUseCount(font)" class="ds-hint-text">已被 {{ systemFontUseCount(font) }} 个控件使用</div>
              </div>
              <p class="ds-hint-text">画布直接加载所选字体文件预览；编译只转换界面实际用到的字符，仿真按设定字号生成 4bpp 点阵，笔画细节会与浏览器抗锯齿渲染略有差异。</p>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <div class="ds-statusbar">
      <span>{{ selectionCount > 1 ? `已选择 ${selectionCount} 个控件` : (selectedWidget ? `已选择：${selectedWidget.name}` : '就绪') }}</span>
      <span v-if="validationErrors.length" class="ds-status-warn">{{ validationErrors.length }} 个警告</span>
      <span class="ds-status-right">SGL UI Designer · {{ project.width }}×{{ project.height }} · {{ Math.round(scale * 100) }}%{{ gridEnabled ? ` · 栅格 ${gridSize}px` : '' }}{{ gridSnap ? ' · 吸附' : '' }}</span>
    </div>

    <SglConfigDialog
      v-if="showSglConfig"
      ref="sglConfigDialogRef"
      @close="showSglConfig = false"
      @saved="onSglConfigSaved"
    />
  </div>
</template>

<style scoped>
/* ============ SquareLine 风格深色编辑器 ============ */
.designer-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #1b1b1b;
  overflow: hidden;
  color: #cfcfcf;
  font-size: 12px;
  user-select: none;
}

.designer-page,
.designer-page * {
  font-family: "Segoe UI", "Microsoft YaHei", Arial, sans-serif !important;
}

.designer-page pre,
.designer-page code,
.designer-page .mono {
  font-family: Consolas, "Courier New", monospace !important;
}

/* ---------- 菜单栏 ---------- */
.ds-menubar {
  height: 28px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 0 4px;
  background: #202020;
  border-bottom: 1px solid #333;
  position: relative;
  z-index: 20;
}
.ds-menu {
  position: relative;
  height: 100%;
  display: flex;
  align-items: center;
}
.ds-menu-label {
  padding: 0 12px;
  height: 100%;
  display: flex;
  align-items: center;
  font-size: 12px;
  color: #bdbdbd;
  cursor: default;
  border: 1px solid transparent;
}
.ds-menu-label:hover,
.ds-menu-label.active {
  background: #2f2f2f;
  color: #fff;
  border-color: #4c4c4c;
}
.ds-dropdown {
  position: absolute;
  top: 27px;
  left: 0;
  min-width: 168px;
  background: #2a2a2b;
  border: 1px solid #444;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  padding: 4px 0;
  z-index: 30;
}
.ds-menu-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 6px 14px;
  background: transparent;
  border: none;
  color: #d2d2d2;
  font-size: 12px;
  cursor: pointer;
}
.ds-menu-item:hover:not(:disabled) {
  background: #3a4a3c;
  color: #fff;
}
.ds-menu-item:disabled {
  color: #6a6a6a;
  cursor: default;
}
.ds-menu-sep {
  height: 1px;
  background: #3c3c3c;
  margin: 4px 0;
}
.ds-menubar-title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  font-size: 12px;
  color: #e0e0e0;
  letter-spacing: 0.5px;
  pointer-events: none;
}
.ds-menubar-right {
  margin-left: auto;
  padding-right: 8px;
  font-size: 10.5px;
  color: #767676;
  letter-spacing: 0.5px;
}
.ds-backdrop {
  position: fixed;
  inset: 0;
  z-index: 15;
}

/* ---------- 工具栏 ---------- */
.ds-toolbar {
  height: 38px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  background: #262626;
  border-bottom: 1px solid #333;
}
.ds-icon-btn {
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #b9b9b9;
  cursor: pointer;
  padding: 0;
}
.ds-icon-btn svg {
  width: 15px;
  height: 15px;
}
.ds-icon-btn:hover:not(:disabled) {
  background: #343434;
  border-color: #454545;
  color: #fff;
}
.ds-icon-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.ds-cfg-btn {
  height: 26px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 9px;
  border-radius: 4px;
  border: 1px solid #3c6a9e;
  background: #2b4a70;
  color: #e8f2ff;
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
}
.ds-cfg-btn svg { width: 13px; height: 13px; }
.ds-cfg-btn:hover { background: #35628f; border-color: #4a9eff; }
.ds-toolbar-sep {
  width: 1px;
  height: 18px;
  background: #3c3c3c;
  margin: 0 6px;
}
.ds-toolbar-spacer {
  flex: 1;
}
.ds-meta {
  font-size: 11px;
  color: #8f8f8f;
  white-space: nowrap;
}
.ds-meta b {
  color: #d8d8d8;
  font-weight: 600;
}
.ds-select {
  height: 24px;
  background: #1e1e1e;
  border: 1px solid #3d3d3d;
  border-radius: 3px;
  color: #d2d2d2;
  font-size: 11px;
  padding: 0 4px;
  outline: none;
}
.ds-zoom {
  width: 68px;
}
.ds-check {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #9a9a9a;
  white-space: nowrap;
}
.ds-run-btn,
.ds-stop-btn {
  height: 26px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: 4px;
  border: 1px solid #3f7a44;
  background: #2f6b35;
  color: #eafaea;
  font-size: 11.5px;
  padding: 0 10px;
  cursor: pointer;
}
.ds-run-btn svg,
.ds-stop-btn svg {
  width: 12px;
  height: 12px;
}
.ds-run-btn:hover:not(:disabled) {
  background: #3a8443;
  border-color: #4caf50;
}
.ds-run-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
.ds-stop-btn {
  background: #2a2a2a;
  border-color: #4a3a3a;
  color: #d98b8b;
  padding: 0 7px;
}
.ds-stop-btn:hover {
  background: #3a2a2a;
  border-color: #7a4a4a;
  color: #ffb0b0;
}

/* ---------- 画布命令栏 ---------- */
.ds-commandbar {
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0 8px;
  background: #232323;
  border-bottom: 1px solid #333;
}
.ds-cmd-group-label {
  font-size: 10px;
  color: #767676;
  letter-spacing: 1px;
  margin: 0 3px;
}
.ds-cmd-btn {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: #a8a8a8;
  cursor: pointer;
}
.ds-cmd-btn svg {
  width: 14px;
  height: 14px;
}
.ds-cmd-btn:hover:not(:disabled) {
  background: #343434;
  border-color: #4a4a4a;
  color: #fff;
}
.ds-cmd-btn:disabled {
  opacity: 0.3;
  cursor: default;
}
.ds-cmd-btn.danger:hover:not(:disabled) {
  background: #4a2c2c;
  border-color: #8a5050;
  color: #ffc0c0;
}
.ds-cmd-sep {
  width: 1px;
  height: 16px;
  background: #3c3c3c;
  margin: 0 5px;
}
.ds-commandbar-spacer {
  flex: 1;
}
.ds-cmd-meta {
  font-size: 10.5px;
  color: #7d7d7d;
  white-space: nowrap;
}
.ds-multi-note {
  background: #2c3b2e;
  border: 1px solid #3f5d43;
  color: #a9d3ae;
  font-size: 10.5px;
  line-height: 1.6;
  padding: 5px 7px;
  border-radius: 3px;
  margin-bottom: 6px;
}

/* ---------- 消息 ---------- */
.ds-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 10px;
  font-size: 11.5px;
  border-bottom: 1px solid #333;
  cursor: pointer;
  flex-shrink: 0;
}
.ds-message.info { background: #1e2a35; color: #9dc7e8; }
.ds-message.success { background: #1e2f23; color: #9ed8ab; }
.ds-message.error { background: #35201f; color: #f0a3a3; white-space: pre-wrap; }
.ds-message-text {
  flex: 1;
  max-height: 100px;
  overflow: auto;
  word-break: break-word;
}
.ds-message-close { font-size: 14px; line-height: 1; }

/* ---------- 主区域 ---------- */
.ds-main {
  flex: 1;
  display: flex;
  min-height: 0;
}

/* ---------- 左侧 ---------- */
.ds-left {
  width: 188px;
  flex-shrink: 0;
  background: #232323;
  border-right: 1px solid #333;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.ds-section-head {
  height: 22px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 0 8px;
  margin-top: 6px;
  background: #2c2c2c;
  border-top: 1px solid #383838;
  border-bottom: 1px solid #383838;
  font-size: 10.5px;
  font-weight: 600;
  color: #9d9d9d;
  letter-spacing: 1.5px;
}
.ds-tree {
  padding: 3px 0;
  flex-shrink: 0;
  max-height: 190px;
  overflow-y: auto;
}
.ds-tree-root,
.ds-tree-item {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 8px;
  cursor: pointer;
  border-left: 2px solid transparent;
}
.ds-tree-root:hover,
.ds-tree-item:hover {
  background: #2c2c2c;
}
.ds-tree-root.active,
.ds-tree-item.active {
  background: #2c3b2e;
  border-left-color: #4caf50;
}
.ds-tree-item {
  padding-left: 22px;
}
.ds-tree-item.off { opacity: 0.45; }
.ds-tree-name {
  flex: 1;
  font-size: 11.5px;
  color: #cfcfcf;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ds-tree-root.active .ds-tree-name,
.ds-tree-item.active .ds-tree-name {
  color: #b9e6be;
}
.ds-screen-glyph {
  width: 14px;
  height: 10px;
  border: 1px solid #7fae84;
  border-radius: 1px;
  background: #1e3322;
  flex-shrink: 0;
}
.ds-tree-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6d6d6d;
  flex-shrink: 0;
}
.ds-tree-item.active .ds-tree-dot {
  background: #4caf50;
  box-shadow: 0 0 4px rgba(76, 175, 80, 0.8);
}
.ds-eye {
  border: none;
  background: transparent;
  color: #7c7c7c;
  font-size: 10px;
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
}
.ds-eye:hover { color: #bdbdbd; }
.ds-empty-small {
  font-size: 10.5px;
  color: #6c6c6c;
  padding: 6px 10px;
}

.ds-widget-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  padding: 5px;
  flex-shrink: 0;
}
.ds-widget-grid.single {
  grid-template-columns: repeat(3, 1fr);
}
.ds-tile {
  height: 44px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  background: #2b2b2b;
  border: 1px solid #383838;
  border-radius: 3px;
  cursor: grab;
  transition: border-color 0.12s, background 0.12s;
}
.ds-tile:hover {
  background: #333;
  border-color: #5a8f5f;
}
.ds-tile:active { cursor: grabbing; }
.ds-tile-name {
  font-size: 10px;
  color: #b9b9b9;
  line-height: 1;
  white-space: nowrap;
}
.ds-tile-icon {
  width: 18px;
  height: 14px;
  border: 1px solid #8d8d8d;
  border-radius: 2px;
  position: relative;
  flex-shrink: 0;
  background: #1e1e1e;
}
.ico-label {
  border: none;
  background: repeating-linear-gradient(#a9a9a9 0 1px, transparent 1px 4px);
  height: 10px;
}
.ico-button {
  background: #5d5d5d;
  border-color: #9a9a9a;
  border-radius: 4px;
}
.ico-rect {
  background: #3d5a41;
  border-color: #64a86d;
}
.ico-circle {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #4b4b4b;
  border-color: #9a9a9a;
}
.ico-line {
  border: none;
  background: linear-gradient(160deg, transparent 44%, #b0b0b0 45%, #b0b0b0 52%, transparent 53%);
}
.ico-ring {
  width: 14px;
  height: 14px;
  border: 3px solid #9a9a9a;
  border-radius: 50%;
  background: transparent;
}
.ico-roller {
  width: 14px;
  height: 16px;
  background: #d8d8d8;
  border-color: #8d8d8d;
}
.ico-roller::after {
  content: "";
  position: absolute;
  left: 1px;
  right: 1px;
  top: 5px;
  height: 4px;
  background: #7b7b7b;
  box-shadow: 0 4px 0 #9a9a9a, 0 -4px 0 #9a9a9a;
}
.ico-switch {
  width: 20px;
  height: 11px;
  border-radius: 6px;
  background: #3d5a41;
  border-color: #64a86d;
}
.ico-switch::after {
  content: "";
  position: absolute;
  right: 1px;
  top: 1px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d8d8d8;
}
.ico-checkbox {
  border-color: #64a86d;
  background: #2d3f31;
}
.ico-checkbox::after {
  content: "";
  position: absolute;
  left: 3px;
  top: 3px;
  width: 8px;
  height: 4px;
  border-left: 1.5px solid #9fdfa7;
  border-bottom: 1.5px solid #9fdfa7;
  transform: rotate(-45deg);
}
.ico-led {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: none;
  background: radial-gradient(circle closest-side at 50% 50%, #8df7a8 0%, #4caf50 42%, #1a6b2c 80%, #08220f 100%);
}
.ico-textbox {
  background: #1e1e1e;
}
.ico-textbox::after {
  content: "";
  position: absolute;
  left: 3px;
  top: 5px;
  width: 10px;
  height: 1px;
  background: #8d8d8d;
}
.ico-qrcode {
  background-image: repeating-conic-gradient(#cfcfcf 0 25%, #1e1e1e 0 50%);
  background-size: 5px 5px;
}
.ico-slider {
  border: none;
  background: linear-gradient(#b0b0b0, #b0b0b0) center / 100% 2px no-repeat;
}
.ico-slider::after {
  content: "";
  position: absolute;
  left: 6px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d8d8d8;
}
.ico-progress {
  border: none;
  background: linear-gradient(90deg, #4caf50 0 25%, transparent 25% 37%, #4caf50 37% 68%, transparent 68% 80%, #4caf50 80% 100%);
}
.ico-bar {
  border: none;
  background: #3a3a3a;
}
.ico-bar::after {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  width: 65%;
  height: 100%;
  background: #4caf50;
}
.ico-arc {
  border: 2px solid #4caf50;
  border-radius: 50%;
  background: transparent;
  clip-path: polygon(50% 50%, 100% 0, 100% 100%, 0 100%, 0 0, 50% 0);
}
.ico-scope {
  width: 20px;
  height: 14px;
  background-color: #0d1a12;
  border-color: #64a86d;
  background-image:
    repeating-linear-gradient(0deg, transparent 0 3px, rgba(120, 170, 130, 0.32) 3px 4px),
    repeating-linear-gradient(90deg, transparent 0 3px, rgba(120, 170, 130, 0.32) 3px 4px);
}
.ico-scope::after {
  content: "";
  position: absolute;
  left: 1px;
  right: 1px;
  top: 1px;
  bottom: 1px;
  background: #4caf50;
  clip-path: polygon(
    0 62%, 16% 62%, 22% 22%, 32% 82%, 42% 22%, 52% 82%, 62% 22%, 68% 62%, 100% 62%,
    100% 72%, 68% 72%, 62% 32%, 52% 92%, 42% 32%, 32% 92%, 22% 32%, 16% 72%, 0 72%
  );
}
.ico-barcode {
  width: 18px;
  height: 16px;
  background-color: #e8eef5;
  border-color: #7aa8d6;
  overflow: hidden;
}
.ico-barcode::after {
  content: "";
  position: absolute;
  left: 2px;
  right: 2px;
  top: 2px;
  bottom: 2px;
  background: repeating-linear-gradient(
    90deg,
    #1b1f24 0 1px, transparent 1px 2px,
    #1b1f24 2px 4px, transparent 4px 5px,
    #1b1f24 5px 6px, transparent 6px 8px
  );
}
.ico-menu {
  width: 18px;
  height: 16px;
  background-color: #155ea0;
  border-color: #7aa8d6;
  background-image: linear-gradient(to bottom, transparent 0 4px, #e8eef5 4px 5px, transparent 5px);
}
.ico-menu::after {
  content: "";
  position: absolute;
  left: 2px;
  right: 2px;
  top: 6px;
  bottom: 2px;
  background: linear-gradient(to bottom,
    #cbd8e6 0 1px, transparent 1px 3px,
    #cbd8e6 3px 4px, transparent 4px 6px,
    #cbd8e6 6px 7px);
}
.ico-calendar {
  width: 16px;
  height: 16px;
  background-color: #e8eef5;
  border-color: #7aa8d6;
  background-image: linear-gradient(to bottom, #155ea0 0 4px, transparent 4px);
}
.ico-calendar::after {
  content: "";
  position: absolute;
  inset: 2px;
  top: 5px;
  background-image:
    linear-gradient(to right, #7d9fc2 0 1px, transparent 1px),
    linear-gradient(to bottom, #7d9fc2 0 1px, transparent 1px);
  background-size: 4px 4px;
  opacity: 0.75;
}
.ico-table {
  width: 18px;
  height: 16px;
  background-color: #e8eef5;
  border-color: #7aa8d6;
  background-image: linear-gradient(to bottom, #155ea0 0 4px, transparent 4px);
}
.ico-table::after {
  content: "";
  position: absolute;
  inset: 2px;
  top: 5px;
  border: 1px solid #7d9fc2;
  background-image:
    linear-gradient(to right, #7d9fc2 0 1px, transparent 1px),
    linear-gradient(to bottom, #7d9fc2 0 1px, transparent 1px);
  background-size: 6px 4px;
  opacity: 0.75;
}
.ico-stepper {
  width: 22px;
  height: 14px;
  background-color: #2e3440;
  border-color: #7aa8d6;
  background-image: linear-gradient(90deg, #3a4252 0 7px, transparent 7px 15px, #3a4252 15px 100%);
}
.ico-stepper::before,
.ico-stepper::after {
  position: absolute;
  top: 0;
  width: 7px;
  height: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #d2dae8;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}
.ico-stepper::before {
  content: "-";
  left: 0;
}
.ico-stepper::after {
  content: "+";
  right: 0;
}
/* 下拉框磁贴：标题栏 + 右侧 V 形箭头 + 下方展开的两行选项 */
.ico-dropdown {
  width: 22px;
  height: 16px;
  background-color: #2e3440;
  border-color: #7aa8d6;
  overflow: hidden;
}
.ico-dropdown::before {
  content: "";
  position: absolute;
  right: 2px;
  top: 4px;
  width: 5px;
  height: 5px;
  border-right: 1px solid #d2dae8;
  border-bottom: 1px solid #d2dae8;
  transform: rotate(45deg);
}
.ico-dropdown::after {
  content: "";
  position: absolute;
  left: 1px;
  right: 1px;
  top: 10px;
  height: 5px;
  background: linear-gradient(to bottom,
    #4a6f95 0 2px, transparent 2px 3px,
    #3a4252 3px 5px);
  border-top: 1px solid #7aa8d6;
}
/* 标签页磁贴：顶部三个等分页签 + 首个页签底部的选中指示条 */
.ico-tabview {
  width: 22px;
  height: 16px;
  background-color: #2e3440;
  border-color: #7aa8d6;
}
.ico-tabview::before {
  content: "";
  position: absolute;
  left: 1px;
  top: 1px;
  right: 1px;
  height: 5px;
  background-color: #3a4252;
  background-image: linear-gradient(to right,
    transparent 0 6px, #7aa8d6 6px 7px,
    transparent 7px 13px, #7aa8d6 13px 14px,
    transparent 14px 100%);
  border-bottom: 1px solid #7aa8d6;
}
.ico-tabview::after {
  content: "";
  position: absolute;
  left: 1px;
  top: 5px;
  width: 6px;
  height: 2px;
  background: #40c4ff;
}
.ico-icon {
  border: none;
  background: transparent;
  width: 16px;
  height: 16px;
}
.ico-icon::after {
  content: "★";
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #d0b45a;
  font-size: 15px;
  line-height: 1;
}
.ico-screen {
  width: 16px;
  height: 12px;
  border-color: #8fae92;
  background: #203024;
}
.ico-screen::after {
  content: "";
  position: absolute;
  left: 5px;
  bottom: -4px;
  width: 4px;
  height: 4px;
  border-left: 1px solid #8fae92;
  border-right: 1px solid #8fae92;
}
.ds-left-tip {
  padding: 4px 8px 10px;
  font-size: 10px;
  color: #6c6c6c;
  line-height: 1.5;
}

/* ---------- 中间画布 ---------- */
.ds-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #2b2b2b;
}
.ds-canvas-viewport {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow: auto;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 16px;
  background-color: #2b2b2b;
  background-image: radial-gradient(#3d3d3d 1px, transparent 1px);
  background-size: 16px 16px;
}
.ds-stage-column {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  margin: auto;
}
.ds-screen-tab {
  height: 24px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 0 12px;
  background: #343434;
  border: 1px solid #414141;
  border-bottom: none;
  border-radius: 4px 4px 0 0;
  font-size: 11px;
  color: #c8c8c8;
  max-width: 100%;
}
.ds-screen-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4caf50;
}
.ds-screen-size {
  color: #7d7d7d;
  font-size: 10px;
  margin-left: 4px;
}
.ds-canvas-stage {
  position: relative;
  flex-shrink: 0;
}
.ds-canvas {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: top left;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
  outline: 1px solid #444;
}
.ds-canvas-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image: linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
  background-size: 16px 16px;
  z-index: 0;
}
.ds-canvas-hint {
  position: absolute;
  pointer-events: none;
  color: rgba(255, 255, 255, 0.25);
  font-size: 12px;
  letter-spacing: 1px;
}
/* ---------- 画布控件 ---------- */
.ds-widget {
  position: absolute;
  cursor: move;
  z-index: 1;
}
.ds-widget:hover {
  outline: 1px dashed rgba(76, 175, 80, 0.8);
  outline-offset: 1px;
}
.ds-widget.selected {
  outline: 1px solid #4caf50;
  outline-offset: 0;
}
.ds-widget-inner {
  position: relative;
  pointer-events: none;
  overflow: hidden;
  display: flex;
}
/* SGL 展开时 obj->coords.y2 被拉长，列表会越出 set_size() 的原始高度。
   画布必须解除裁剪，才能与仿真首帧显示同一片展开区域。 */
.ds-widget-inner-dropdown {
  overflow: visible;
  display: block;
}
.pv-label,
.pv-button,
.pv-textbox,
.pv-checkbox,
.pv-checkbox > span,
.pv-roller-row {
  /* 全局存在 font-family !important，行内 font-family 会被压掉；
     只能像图标字体那样用 CSS 变量把「控件选中的字体」传进这条 !important 规则。
     checkbox 的文字在子 span、roller 的文字在每一行，变量从父元素继承下来，必须一并声明，
     否则会被 .designer-page * 的全局 !important 规则改回界面字体。 */
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  /* 尽量靠近 SGL 点阵字体的逐字推进，避免浏览器字距/连字带来的偏差 */
  font-kerning: none;
  font-variant-ligatures: none;
  /* SGL 点阵字体是灰度 4bpp 抗锯齿，没有 ClearType 子像素彩边。
     opacity < 1 会让 Chromium 把文字画进独立透明层，强制改用灰度抗锯齿；
     0.999 肉眼不可见，也不会改变文字颜色。 */
  -webkit-font-smoothing: antialiased;
  opacity: 0.999;
}
.pv-label {
  width: 100%;
  display: flex;
  align-items: center;
  white-space: nowrap;
  overflow: hidden;
  line-height: 1.1;
}
.pv-button,
.pv-textbox {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  overflow: hidden;
}
.pv-textbox {
  justify-content: flex-start;
  padding: 0 6px;
}
.pv-rect,
.pv-circle,
.pv-led {
  width: 100%;
  height: 100%;
}
.pv-icon {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  overflow: hidden;
  font-family: var(--icon-family, inherit) !important;
}
.pv-circle,
.pv-led { border-radius: 50%; }
.pv-line {
  overflow: visible;
  position: absolute;
  left: 0;
  top: 0;
}
.pv-arc { width: 100%; height: 100%; }
.pv-ring { width: 100%; height: 100%; display: block; }
.pv-roller {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-kerning: none;
  font-variant-ligatures: none;
  -webkit-font-smoothing: antialiased;
  opacity: 0.999;
}
.pv-roller-band {
  position: absolute;
  height: 100%;
}
.pv-roller-row {
  position: absolute;
  left: 0;
  right: 0;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
}
.pv-slider {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
/* 轨道矩形由 SGL 的 bar + desc_area 裁剪得到：圆角只作用于整条轨道，
 * fill / track 是同一矩形上被裁出的两段，不能各自设圆角。 */
.pv-slider-bar { position: absolute; overflow: hidden; }
.pv-slider-track,
.pv-slider-fill { position: absolute; }
.pv-slider-track { inset: 0; }
.pv-slider-knob {
  position: absolute;
  border-radius: 50%;
}
.pv-progress,
.pv-bar {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.pv-progress-fill,
.pv-bar-fill {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
}
/* 波形图：1px 网格与逐列竖直波形段都按 SGL 的像素网格画，关闭抗锯齿 */
.pv-scope {
  width: 100%;
  height: 100%;
  display: block;
  shape-rendering: crispEdges;
}
/* 条形码：条带按 SGL 的窄模块网格绘制，关闭抗锯齿避免扫描边缘变灰 */
.pv-barcode {
  width: 100%;
  height: 100%;
  display: block;
  shape-rendering: crispEdges;
}
.pv-barcode-text {
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-weight: 400;
  white-space: pre;
}
/* 表格：背景、网格线与文字按 SGL 像素布局绘制，文字按单元格裁剪 */
.pv-table {
  width: 100%;
  height: 100%;
  display: block;
  shape-rendering: crispEdges;
}
.pv-table-text {
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-weight: 400;
  white-space: pre;
}
/* 下拉框：展开列表溢出 .ds-widget 的原始高度，SVG 绝对定位到 inner 左上角 */
.pv-dropdown {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  shape-rendering: crispEdges;
  overflow: visible;
}
.pv-dropdown-text {
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-weight: 400;
  white-space: pre;
}
/* 标签页：背景/分隔线/指示条/标题按 sgl_tabview_construct_cb() 的像素顺序绘制 */
.pv-tabview {
  width: 100%;
  height: 100%;
  display: block;
  shape-rendering: crispEdges;
}
.pv-tabview-text {
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-weight: 400;
  white-space: pre;
}
.pv-tabview-hit { cursor: pointer; }
.pv-stepper,
.pv-stepper-text {
  shape-rendering: crispEdges;
}
.pv-stepper-text {
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-weight: 400;
  white-space: pre;
}
/* 菜单：标题栏/卡片/箭头按 SGL 像素布局绘制，文字用设计器字体族 */
.pv-menu {
  width: 100%;
  height: 100%;
  display: block;
  shape-rendering: crispEdges;
}
.pv-menu-text {
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-weight: 400;
  white-space: pre;
}
.pv-calendar {
  width: 100%;
  height: 100%;
  display: block;
  shape-rendering: crispEdges;
}
.pv-calendar-text {
  font-family: var(--text-family, Consolas, "Courier New", monospace) !important;
  font-weight: 400;
  white-space: pre;
}
.pv-switch {
  position: relative;
  width: 100%;
  height: 100%;
}
.pv-switch-body {
  position: absolute;
  box-sizing: border-box;
}
.pv-switch-knob {
  position: absolute;
  /* SGL 切换时有 180ms 的 ease-out 动画，这里用左侧位移近似 */
  transition: left 0.18s ease-out;
}
.pv-checkbox {
  width: 100%;
  display: flex;
  align-items: center;
  /* SGL: text_x = align_pos.x + box_w + 4 */
  gap: 4px;
  white-space: nowrap;
  overflow: hidden;
  line-height: 1.1;
}
.pv-check-box {
  /* 宽高 / 圆角 / 边框由 sgl_checkbox_construct_cb 的参数决定，行内样式覆盖 */
  width: 23px;
  height: 23px;
  border: 2px solid;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.pv-check-mark {
  width: 100%;
  height: 100%;
  display: block;
}
.pv-qrcode { width: 100%; height: 100%; display: block; }

.ds-handle {
  position: absolute;
  width: 7px;
  height: 7px;
  background: #4caf50;
  border: 1px solid #1c3d20;
  border-radius: 1px;
  z-index: 20;
}
.handle-nw { left: -4px; top: -4px; cursor: nwse-resize; }
.handle-n { left: 50%; top: -4px; margin-left: -3px; cursor: ns-resize; }
.handle-ne { right: -4px; top: -4px; cursor: nesw-resize; }
.handle-e { right: -4px; top: 50%; margin-top: -3px; cursor: ew-resize; }
.handle-se { right: -4px; bottom: -4px; cursor: nwse-resize; }
.handle-s { left: 50%; bottom: -4px; margin-left: -3px; cursor: ns-resize; }
.handle-sw { left: -4px; bottom: -4px; cursor: nesw-resize; }
.handle-w { left: -4px; top: 50%; margin-top: -3px; cursor: ew-resize; }
.ds-selection-tag {
  position: absolute;
  left: 0;
  top: -18px;
  background: #4caf50;
  color: #10250f;
  font-size: 9.5px;
  font-weight: 600;
  line-height: 1;
  padding: 3px 5px;
  border-radius: 3px 3px 3px 0;
  white-space: nowrap;
  pointer-events: none;
}

/* ---------- 底部面板 ---------- */
.ds-bottom {
  height: 150px;
  flex-shrink: 0;
  background: #262626;
  border-top: 1px solid #333;
  display: flex;
  flex-direction: column;
}
.ds-bottom.collapsed { height: 26px; }
.ds-bottom.collapsed .ds-bottom-body { display: none; }
.ds-bottom-resizer {
  height: 5px;
  flex-shrink: 0;
  cursor: row-resize;
  background: #232323;
  border-top: 1px solid #3a3a3a;
  position: relative;
  transition: background 0.12s ease;
}
.ds-bottom-resizer::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 1px;
  width: 40px;
  height: 2px;
  border-radius: 1px;
  transform: translateX(-50%);
  background: #464646;
}
.ds-bottom-resizer:hover,
.ds-bottom-resizer.active {
  background: #2f3b30;
}
.ds-bottom-resizer:hover::after,
.ds-bottom-resizer.active::after {
  background: #7fb07f;
}
.ds-collapse-btn {
  width: 20px;
  height: 20px;
  margin-left: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #3d3d3d;
  border-radius: 3px;
  background: #2b2b2b;
  color: #9a9a9a;
  cursor: pointer;
  padding: 0;
}
.ds-collapse-btn svg { width: 12px; height: 12px; }
.ds-collapse-btn:hover { color: #e0e0e0; border-color: #555; }
.ds-bottom-tabs {
  height: 26px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0 6px;
  background: #202020;
  border-bottom: 1px solid #333;
}
.ds-bottom-tab {
  height: 100%;
  border: none;
  background: transparent;
  color: #8f8f8f;
  font-size: 11px;
  padding: 0 10px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}
.ds-bottom-tab:hover { color: #cfcfcf; }
.ds-bottom-tab.active {
  color: #e8e8e8;
  border-bottom-color: #4caf50;
}
.ds-count {
  display: inline-block;
  min-width: 14px;
  padding: 0 3px;
  margin-left: 2px;
  border-radius: 7px;
  background: #3a3a3a;
  color: #a8a8a8;
  font-size: 9.5px;
  line-height: 13px;
  text-align: center;
}
.ds-count.warn {
  background: #4a2f2f;
  color: #e8a1a1;
}
.ds-bottom-spacer { flex: 1; }
.ds-mini-btn {
  height: 20px;
  padding: 0 8px;
  border: 1px solid #434343;
  border-radius: 3px;
  background: #303030;
  color: #c4c4c4;
  font-size: 10.5px;
  cursor: pointer;
}
.ds-mini-btn:hover:not(:disabled) {
  background: #3c4a3e;
  border-color: #5a8f5f;
  color: #e2f5e4;
}
.ds-mini-btn:disabled { opacity: 0.4; cursor: default; }
.ds-mini-btn.danger:hover:not(:disabled) {
  background: #4a2c2c;
  border-color: #8a5050;
  color: #ffc0c0;
}
/* 父控件：下拉 + 画布拾取按钮 */
.ds-parent-pick {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
.ds-parent-pick .ds-input { flex: 1; min-width: 0; }
.ds-parent-pick .ds-mini-btn { flex-shrink: 0; }
.ds-mini-btn.active {
  background: #24303b;
  border-color: #4a9eff;
  color: #8ec5ff;
}
/* 拾取父控件时的画布提示：十字光标 + 悬停控件虚线框 */
.ds-canvas.ds-pick-parent,
.ds-canvas.ds-pick-parent .ds-widget { cursor: crosshair; }
.ds-canvas.ds-pick-parent .ds-widget:hover {
  outline: 2px dashed #4a9eff;
  outline-offset: 1px;
}
.ds-bottom-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 8px;
}
.ds-assets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ds-icons {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ds-icons-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ds-icon-font-select {
  flex: none;
  width: 190px;
}
.ds-icon-search {
  flex: 1;
  min-width: 120px;
  max-width: 240px;
}
.ds-icon-size {
  width: 56px;
  margin-left: 4px;
}
.ds-icons-count {
  font-size: 10.5px;
  color: #8b8b8b;
}
.ds-icons-hint {
  font-size: 10px;
  color: #6d6d6d;
}
.ds-icon-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
.ds-icon-cell {
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: #2c2c2c;
  border: 1px solid #383838;
  border-radius: 3px;
  color: #d2d2d2;
  cursor: grab;
}
.ds-icon-cell:active {
  cursor: grabbing;
}
.ds-icon-cell:hover {
  background: #2c3b2e;
  border-color: #4caf50;
  color: #fff;
}
.ds-icon-glyph {
  font-size: 20px;
  line-height: 1;
  font-family: var(--icon-family, inherit) !important;
}
.ds-load-more {
  align-self: flex-start;
  margin-top: 4px;
  height: 22px;
  padding: 0 10px;
  background: #303030;
  border: 1px solid #434343;
  border-radius: 3px;
  color: #bdbdbd;
  font-size: 10.5px;
  cursor: pointer;
}
.ds-load-more:hover {
  background: #3c4a3e;
  border-color: #5a8f5f;
  color: #e2f5e4;
}
.ds-asset {
  width: 76px;
  height: 58px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: #2c2c2c;
  border: 1px solid #3a3a3a;
  border-radius: 3px;
  cursor: pointer;
}
.ds-asset:hover { border-color: #5a8f5f; }
.ds-asset.active {
  border-color: #4caf50;
  background: #2c3b2e;
}
.ds-asset-icon {
  width: 18px;
  height: 14px;
  border: 1px solid #8d8d8d;
  border-radius: 2px;
  position: relative;
  background: #1e1e1e;
}
.ds-asset-name {
  font-size: 9.5px;
  color: #c8c8c8;
  max-width: 68px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ds-asset-type {
  font-size: 9px;
  color: #6f6f6f;
}
.ds-console {
  font-size: 11px;
  line-height: 1.65;
}
.ds-console-line {
  display: flex;
  gap: 8px;
  color: #b5b5b5;
  padding: 1px 0;
}
.ds-console-line.success { color: #9ed8ab; }
.ds-console-line.error { color: #f0a3a3; }
.ds-console-time {
  color: #6f6f6f;
  flex-shrink: 0;
  font-family: Consolas, monospace !important;
}
.ds-console-text { word-break: break-word; }
.ds-errors { font-size: 11px; }
.ds-error-line {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #d8b28a;
  padding: 2px 0;
}
.ds-error-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #d08a3c;
  flex-shrink: 0;
}
.ds-bottom-empty {
  color: #6f6f6f;
  font-size: 11px;
  padding: 8px;
}
.ds-bottom-empty.ok { color: #7fae84; }
.ds-build {
  font-size: 10.5px;
  line-height: 1.55;
  color: #b9c4b9;
  white-space: pre-wrap;
  word-break: break-word;
}
.ds-build-line {
  padding: 0 2px;
}
.ds-build-line.error {
  color: #f0a3a3;
}
.ds-build-line.ok {
  color: #9ed8ab;
}
.ds-code {
  margin: 0;
  color: #c8d3f5;
  font-size: 10.5px;
  line-height: 1.5;
  white-space: pre;
  padding: 2px;
}

/* ---------- 右侧 ---------- */
.ds-right {
  width: 286px;
  flex-shrink: 0;
  background: #232323;
  border-left: 1px solid #333;
  display: flex;
  flex-direction: column;
}
.ds-inspector-tabs {
  height: 30px;
  flex-shrink: 0;
  display: flex;
  align-items: stretch;
  background: #202020;
  border-bottom: 1px solid #333;
  padding: 0 4px;
}
.ds-inspector-tab {
  flex: 1;
  border: none;
  background: transparent;
  color: #8c8c8c;
  font-size: 11px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  padding: 0;
}
.ds-inspector-tab:hover { color: #cfcfcf; }
.ds-inspector-tab.active {
  color: #f0f0f0;
  border-bottom-color: #4caf50;
}
.ds-inspector-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.ds-pane { padding: 6px; }
.ds-group {
  background: #262626;
  border: 1px solid #363636;
  border-radius: 3px;
  margin-bottom: 5px;
}
.ds-group summary {
  height: 24px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  background: #2e2e2e;
  color: #bdbdbd;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.6px;
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.ds-group summary::-webkit-details-marker { display: none; }
.ds-group summary::before {
  content: "";
  width: 0;
  height: 0;
  border-left: 4px solid #8f8f8f;
  border-top: 3px solid transparent;
  border-bottom: 3px solid transparent;
  margin-right: 6px;
  transform: rotate(90deg);
  transition: transform 0.12s;
}
.ds-group:not([open]) summary::before { transform: rotate(0deg); }
.ds-group-body { padding: 6px 8px; }
.ds-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  margin-bottom: 3px;
}
.ds-label {
  width: 74px;
  flex-shrink: 0;
  font-size: 10.5px;
  color: #909090;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ds-value {
  font-size: 11px;
  color: #cfcfcf;
}
.ds-input {
  flex: 1;
  min-width: 0;
  height: 23px;
  background: #1d1d1d;
  border: 1px solid #3b3b3b;
  border-radius: 3px;
  color: #d2d2d2;
  font-size: 11px;
  padding: 0 5px;
  outline: none;
}
.ds-textarea {
  height: auto;
  min-height: 62px;
  padding: 4px 5px;
  line-height: 1.45;
  resize: vertical;
}
.ds-input:focus {
  border-color: #4caf50;
  box-shadow: 0 0 0 1px rgba(76, 175, 80, 0.25);
}
.ds-select-inline {
  padding: 0 2px;
}
.ds-color {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}
.ds-swatch {
  width: 23px;
  height: 23px;
  padding: 0;
  border: 1px solid #444;
  border-radius: 3px;
  background: none;
  cursor: pointer;
  flex-shrink: 0;
}
.ds-color-text { text-transform: lowercase; }
.ds-bg-actions { flex: 1; min-width: 0; display: flex; gap: 4px; }
.ds-bg-actions .ds-mini-btn { flex: 1; }
.ds-bg-info { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; }
.ds-bg-thumb {
  width: 36px;
  height: 26px;
  flex-shrink: 0;
  object-fit: cover;
  border: 1px solid #444;
  border-radius: 3px;
  background: #1d1d1d;
}
.ds-bg-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ds-bg-name {
  font-size: 10.5px;
  color: #cfcfcf;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ds-bg-meta { font-size: 9.5px; color: #7f8b80; }
.ds-switch-row {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  color: #a8a8a8;
}
.ds-btn-row {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  padding: 2px 0;
}
.ds-hints {
  margin: 0;
  padding-left: 14px;
  font-size: 10.5px;
  line-height: 1.75;
  color: #8f8f8f;
}
.ds-layer {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 6px;
  border-radius: 3px;
  cursor: pointer;
  border-left: 2px solid transparent;
}
.ds-layer:hover { background: #2c2c2c; }
.ds-layer.active {
  background: #2c3b2e;
  border-left-color: #4caf50;
}
.ds-layer.off { opacity: 0.5; }
.ds-layer-name {
  flex: 1;
  font-size: 11px;
  color: #c8c8c8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ds-layer-type {
  font-size: 9.5px;
  color: #7a7a7a;
}
.ds-history-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px 0 14px;
}
.ds-history-num {
  font-size: 34px;
  font-weight: 300;
  color: #d8d8d8;
  line-height: 1;
}
.ds-history-label {
  font-size: 10.5px;
  color: #7f7f7f;
  margin-top: 4px;
  letter-spacing: 1px;
}
.ds-hint-text {
  font-size: 10.5px;
  line-height: 1.7;
  color: #7f7f7f;
  margin: 10px 2px 0;
}
/* 菜单页面编辑器放弃固定的 74px 标签列，占满检查器整行 */
.ds-row-full {
  align-items: flex-start;
}
.ds-row-full > .ds-menu-pages {
  flex: 1;
  min-width: 0;
}
.ds-menu-pages {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ds-table-cells {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
}
.ds-table-toolbar {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 11px;
  color: #9aa4b2;
}
.ds-table-row {
  display: flex;
  align-items: center;
  gap: 4px;
}
.ds-table-cell {
  min-width: 0;
  flex: 1 1 0;
}
.ds-table-col-config {
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-top: 1px solid #3a3a3a;
  padding-top: 5px;
}
.ds-table-col-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #9aa4b2;
}
.ds-table-col-item input {
  width: 62px;
}
.ds-table-col-item select {
  flex: 1;
  min-width: 0;
}
.ds-menu-page {
  border: 1px solid #3a3a3a;
  border-radius: 4px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ds-menu-page-head {
  display: flex;
  align-items: center;
  gap: 4px;
}
.ds-menu-page-tag {
  font-size: 10px;
  color: #9aa4b2;
  white-space: nowrap;
}
.ds-menu-item-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
}
.ds-menu-item-row .ds-input {
  min-width: 0;
}
.ds-menu-item-text {
  flex: 1 1 100px;
}
.ds-menu-item-type {
  width: 66px;
  flex: none;
}
.ds-menu-item-target {
  flex: 1 1 100%;
  width: auto;
}
.ds-menu-icon-btn {
  width: 21px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ds-menu-icon-btn img,
.ds-menu-icon-btn svg {
  width: 14px;
  height: 14px;
  flex: none;
}
.ds-menu-icon-btn img {
  object-fit: contain;
}
.ds-font-item {
  padding: 6px 8px;
  border-bottom: 1px solid #303030;
}
.ds-font-name {
  font-size: 10px;
  color: #8a8a8a;
  margin-bottom: 2px;
}
.ds-font-sample {
  color: #d8d8d8;
  font-family: var(--text-family, Consolas, monospace) !important;
  line-height: 1.2;
  overflow: hidden;
  white-space: nowrap;
}

/* ---------- 状态栏 ---------- */
.ds-statusbar {
  height: 22px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 10px;
  background: #1f1f1f;
  border-top: 1px solid #333;
  font-size: 10.5px;
  color: #808080;
}
.ds-status-warn { color: #d8b28a; }
.ds-status-right { margin-left: auto; }
.ds-grid-input {
  width: 46px;
  flex: none;
  height: 22px;
  padding: 0 4px;
  text-align: center;
}
.ds-grid-input:disabled {
  opacity: 0.45;
}
.ds-grid-unit {
  font-size: 10px;
  color: #6d6d6d;
  margin-left: -3px;
}

/* ---------- 简约滚动条 ---------- */
.ds-left,
.ds-tree,
.ds-canvas-viewport,
.ds-bottom-body,
.ds-inspector-body,
.ds-code {
  scrollbar-width: thin;
  scrollbar-color: #4b4b4b transparent;
}
.ds-left::-webkit-scrollbar,
.ds-tree::-webkit-scrollbar,
.ds-canvas-viewport::-webkit-scrollbar,
.ds-bottom-body::-webkit-scrollbar,
.ds-inspector-body::-webkit-scrollbar,
.ds-code::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.ds-left::-webkit-scrollbar-track,
.ds-tree::-webkit-scrollbar-track,
.ds-canvas-viewport::-webkit-scrollbar-track,
.ds-bottom-body::-webkit-scrollbar-track,
.ds-inspector-body::-webkit-scrollbar-track,
.ds-code::-webkit-scrollbar-track {
  background: transparent;
}
.ds-left::-webkit-scrollbar-thumb,
.ds-tree::-webkit-scrollbar-thumb,
.ds-canvas-viewport::-webkit-scrollbar-thumb,
.ds-bottom-body::-webkit-scrollbar-thumb,
.ds-inspector-body::-webkit-scrollbar-thumb,
.ds-code::-webkit-scrollbar-thumb {
  background: #4b4b4b;
  border: 2px solid transparent;
  border-radius: 5px;
  background-clip: content-box;
}
.ds-left::-webkit-scrollbar-thumb:hover,
.ds-tree::-webkit-scrollbar-thumb:hover,
.ds-canvas-viewport::-webkit-scrollbar-thumb:hover,
.ds-bottom-body::-webkit-scrollbar-thumb:hover,
.ds-inspector-body::-webkit-scrollbar-thumb:hover,
.ds-code::-webkit-scrollbar-thumb:hover {
  background: #5c7a5f;
}
.ds-left::-webkit-scrollbar-corner,
.ds-canvas-viewport::-webkit-scrollbar-corner,
.ds-bottom-body::-webkit-scrollbar-corner,
.ds-inspector-body::-webkit-scrollbar-corner,
.ds-code::-webkit-scrollbar-corner {
  background: transparent;
}

/* ---------- 动效 ---------- */
.fade-enter-active,
.fade-leave-active { transition: opacity 0.18s ease; }
.fade-enter-from,
.fade-leave-to { opacity: 0; }

/* =====================================================================
   浅色主题（仅在 html 无 .dark 时生效）
   只覆盖编辑器外壳；画布工程表面与控件预览(.pv-*)保持用户配色不变。
   ===================================================================== */
html:not(.dark) .designer-page {
  background: #f2f3f5;
  color: #333a45;
  color-scheme: light;
}

/* ---------- 菜单栏 ---------- */
html:not(.dark) .ds-menubar {
  background: #f7f8fa;
  border-bottom-color: #d9dde3;
}
html:not(.dark) .ds-menu-label { color: #4a5261; }
html:not(.dark) .ds-menu-label:hover,
html:not(.dark) .ds-menu-label.active {
  background: #eef2f5;
  color: #1f2733;
  border-color: #c7ccd4;
}
html:not(.dark) .ds-dropdown {
  background: #ffffff;
  border-color: #d9dde3;
  box-shadow: 0 8px 24px rgba(15, 23, 32, 0.14);
}
html:not(.dark) .ds-menu-item { color: #333a45; }
html:not(.dark) .ds-menu-item:hover:not(:disabled) {
  background: #e6f2e7;
  color: #1f2733;
}
html:not(.dark) .ds-menu-item:disabled { color: #9aa1ab; }
html:not(.dark) .ds-menu-sep { background: #e4e7ec; }
html:not(.dark) .ds-menubar-title { color: #2b323d; }
html:not(.dark) .ds-menubar-right { color: #8b93a1; }

/* ---------- 工具栏 ---------- */
html:not(.dark) .ds-toolbar {
  background: #f7f8fa;
  border-bottom-color: #d9dde3;
}
html:not(.dark) .ds-icon-btn { color: #5b6472; }
html:not(.dark) .ds-icon-btn:hover:not(:disabled) {
  background: #eef2f5;
  border-color: #c7ccd4;
  color: #1f2733;
}
html:not(.dark) .ds-cfg-btn { background: #e8f1fb; border-color: #9dc2e8; color: #2b5f8a; }
html:not(.dark) .ds-cfg-btn:hover { background: #d6e8fa; border-color: #4a90d9; }
html:not(.dark) .ds-toolbar-sep { background: #d9dde3; }
html:not(.dark) .ds-meta { color: #6b7280; }
html:not(.dark) .ds-meta b { color: #333a45; }
html:not(.dark) .ds-select {
  background: #ffffff;
  border-color: #d9dde3;
  color: #333a45;
}
html:not(.dark) .ds-check { color: #5b6472; }
html:not(.dark) .ds-check input[type="checkbox"] { accent-color: #4caf50; }
html:not(.dark) .ds-run-btn {
  background: #e6f2e7;
  border-color: #b7d6ba;
  color: #2e7d32;
}
html:not(.dark) .ds-run-btn:hover:not(:disabled) {
  background: #d6ead8;
  border-color: #4caf50;
}
html:not(.dark) .ds-stop-btn {
  background: #ffffff;
  border-color: #e3cccc;
  color: #c0392b;
}
html:not(.dark) .ds-stop-btn:hover {
  background: #fdf1f1;
  border-color: #d99a9a;
  color: #a93226;
}

/* ---------- 画布命令栏 ---------- */
html:not(.dark) .ds-commandbar {
  background: #f7f8fa;
  border-bottom-color: #d9dde3;
}
html:not(.dark) .ds-cmd-group-label { color: #8b93a1; }
html:not(.dark) .ds-cmd-btn { color: #5b6472; }
html:not(.dark) .ds-cmd-btn:hover:not(:disabled) {
  background: #eef2f5;
  border-color: #c7ccd4;
  color: #1f2733;
}
html:not(.dark) .ds-cmd-btn.danger:hover:not(:disabled) {
  background: #fdf1f1;
  border-color: #e0b4b4;
  color: #c0392b;
}
html:not(.dark) .ds-cmd-sep { background: #d9dde3; }
html:not(.dark) .ds-cmd-meta { color: #7b8492; }
html:not(.dark) .ds-multi-note {
  background: #eef7ef;
  border-color: #cfe4d2;
  color: #3d6b45;
}

/* ---------- 消息提示 ---------- */
html:not(.dark) .ds-message { border-bottom-color: #d9dde3; }
html:not(.dark) .ds-message.info { background: #eaf3fb; color: #2b5f8a; }
html:not(.dark) .ds-message.success { background: #eaf6ec; color: #2e7d32; }
html:not(.dark) .ds-message.error { background: #fdeceb; color: #c0392b; }

/* ---------- 左侧面板 ---------- */
html:not(.dark) .ds-left {
  background: #f7f8fa;
  border-right-color: #d9dde3;
}
html:not(.dark) .ds-section-head {
  background: #eef0f4;
  border-top-color: #e1e4e9;
  border-bottom-color: #e1e4e9;
  color: #6b7280;
}
html:not(.dark) .ds-tree-root:hover,
html:not(.dark) .ds-tree-item:hover { background: #eef2f5; }
html:not(.dark) .ds-tree-root.active,
html:not(.dark) .ds-tree-item.active {
  background: #e6f2e7;
  border-left-color: #4caf50;
}
html:not(.dark) .ds-tree-name { color: #3a4048; }
html:not(.dark) .ds-tree-root.active .ds-tree-name,
html:not(.dark) .ds-tree-item.active .ds-tree-name { color: #2e7d32; }
html:not(.dark) .ds-screen-glyph {
  border-color: #57a05e;
  background: #e6f2e7;
}
html:not(.dark) .ds-tree-dot { background: #a3a9b3; }
html:not(.dark) .ds-eye { color: #9aa1ab; }
html:not(.dark) .ds-eye:hover { color: #4b5563; }
html:not(.dark) .ds-empty-small { color: #9aa1ab; }

/* 组件磁贴 */
html:not(.dark) .ds-tile {
  background: #ffffff;
  border-color: #d9dde3;
}
html:not(.dark) .ds-tile:hover {
  background: #eef2f5;
  border-color: #4caf50;
}
html:not(.dark) .ds-tile-name { color: #4a5261; }
html:not(.dark) .ds-left-tip { color: #9aa1ab; }

/* 组件磁贴内的示意图标 */
html:not(.dark) .ds-tile-icon {
  background: #f2f3f5;
  border-color: #a8b0ba;
}
html:not(.dark) .ico-label {
  background: repeating-linear-gradient(#8b93a1 0 1px, transparent 1px 4px);
}
html:not(.dark) .ico-button {
  background: #d5dae1;
  border-color: #a8b0ba;
}
html:not(.dark) .ico-circle {
  background: #c7ccd4;
  border-color: #a8b0ba;
}
html:not(.dark) .ico-line {
  background: linear-gradient(160deg, transparent 44%, #8b93a1 45%, #8b93a1 52%, transparent 53%);
}
html:not(.dark) .ico-ring { border-color: #8b93a1; }
html:not(.dark) .ico-roller { background: #f2f3f5; border-color: #a8b0ba; }
html:not(.dark) .ico-roller::after { background: #8b93a1; box-shadow: 0 4px 0 #c7ccd4, 0 -4px 0 #c7ccd4; }
html:not(.dark) .ico-switch::after { background: #ffffff; }
html:not(.dark) .ico-textbox { background: #f2f3f5; }
html:not(.dark) .ico-textbox::after { background: #8b93a1; }
html:not(.dark) .ico-qrcode {
  background-image: repeating-conic-gradient(#4b5563 0 25%, #f2f3f5 0 50%);
}
html:not(.dark) .ico-slider {
  background: linear-gradient(#a8b0ba, #a8b0ba) center / 100% 2px no-repeat;
}
html:not(.dark) .ico-slider::after {
  background: #ffffff;
  box-shadow: 0 0 0 1px #a8b0ba;
}
html:not(.dark) .ico-bar { background: #e1e4e9; }
html:not(.dark) .ico-scope {
  background-color: #eaf3eb;
  border-color: #57a05e;
  background-image:
    repeating-linear-gradient(0deg, transparent 0 3px, rgba(65, 115, 75, 0.28) 3px 4px),
    repeating-linear-gradient(90deg, transparent 0 3px, rgba(65, 115, 75, 0.28) 3px 4px);
}
html:not(.dark) .ico-scope::after { background: #2e9e48; }
html:not(.dark) .ico-barcode {
  background-color: #ffffff;
  border-color: #356392;
}
html:not(.dark) .ico-barcode::after { background: repeating-linear-gradient(
  90deg,
  #111820 0 1px, transparent 1px 2px,
  #111820 2px 4px, transparent 4px 5px,
  #111820 5px 6px, transparent 6px 8px
); }
html:not(.dark) .ico-menu {
  background-color: #155ea0;
  border-color: #356392;
  background-image: linear-gradient(to bottom, transparent 0 4px, #ffffff 4px 5px, transparent 5px);
}
html:not(.dark) .ico-menu::after {
  background: linear-gradient(to bottom,
    #7d9fc2 0 1px, transparent 1px 3px,
    #7d9fc2 3px 4px, transparent 4px 6px,
    #7d9fc2 6px 7px);
}
html:not(.dark) .ico-calendar {
  background-color: #ffffff;
  border-color: #356392;
  background-image: linear-gradient(to bottom, #155ea0 0 4px, transparent 4px);
}
html:not(.dark) .ds-menu-page { border-color: #cdd2d9; }
html:not(.dark) .ds-menu-page-tag { color: #5a6472; }
html:not(.dark) .ds-table-toolbar,
html:not(.dark) .ds-table-col-item { color: #5a6472; }
html:not(.dark) .ds-table-col-config { border-color: #cdd2d9; }
html:not(.dark) .ico-table {
  background-color: #ffffff;
  border-color: #356392;
  background-image: linear-gradient(to bottom, #155ea0 0 4px, transparent 4px);
}
html:not(.dark) .ico-stepper {
  background-color: #ffffff;
  border-color: #356392;
  background-image: linear-gradient(90deg, #dfe6ee 0 7px, transparent 7px 15px, #dfe6ee 15px 100%);
}
html:not(.dark) .ico-stepper::before,
html:not(.dark) .ico-stepper::after {
  color: #155ea0;
}
html:not(.dark) .ico-dropdown {
  background-color: #ffffff;
  border-color: #356392;
}
html:not(.dark) .ico-dropdown::before {
  border-right-color: #155ea0;
  border-bottom-color: #155ea0;
}
html:not(.dark) .ico-dropdown::after {
  background: linear-gradient(to bottom,
    #d6e3f1 0 2px, transparent 2px 3px,
    #eef2f7 3px 5px);
  border-top-color: #356392;
}
html:not(.dark) .ico-tabview {
  background-color: #ffffff;
  border-color: #356392;
}
html:not(.dark) .ico-tabview::before {
  background-color: #eef2f7;
  background-image: linear-gradient(to right,
    transparent 0 6px, #356392 6px 7px,
    transparent 7px 13px, #356392 13px 14px,
    transparent 14px 100%);
  border-bottom-color: #356392;
}
html:not(.dark) .ico-tabview::after {
  background: #155ea0;
}
html:not(.dark) .ico-screen {
  border-color: #57a05e;
  background: #e6f2e7;
}
html:not(.dark) .ico-screen::after {
  border-left-color: #57a05e;
  border-right-color: #57a05e;
}

/* ---------- 中间画布视口（工程表面保持原样） ---------- */
html:not(.dark) .ds-center { background: #f2f3f5; }
html:not(.dark) .ds-canvas-viewport {
  background-color: #e9ebef;
  background-image: radial-gradient(rgba(0, 0, 0, 0.07) 1px, transparent 1px);
}
html:not(.dark) .ds-screen-tab {
  background: #f7f8fa;
  border-color: #c7ccd4;
  color: #4a5261;
}
html:not(.dark) .ds-screen-size { color: #8b93a1; }
html:not(.dark) .ds-canvas {
  outline-color: #c7ccd4;
  box-shadow: 0 10px 30px rgba(15, 23, 32, 0.18);
}
html:not(.dark) .ds-canvas-grid {
  background-image: linear-gradient(rgba(0, 0, 0, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 0, 0, 0.07) 1px, transparent 1px);
}
html:not(.dark) .ds-canvas-hint { color: rgba(0, 0, 0, 0.28); }

/* ---------- 底部面板 ---------- */
html:not(.dark) .ds-bottom {
  background: #f7f8fa;
  border-top-color: #d9dde3;
}
html:not(.dark) .ds-bottom-resizer {
  background: #eef0f4;
  border-top-color: #d9dde3;
}
html:not(.dark) .ds-bottom-resizer::after { background: #c7ccd4; }
html:not(.dark) .ds-bottom-resizer:hover,
html:not(.dark) .ds-bottom-resizer.active { background: #e6f2e7; }
html:not(.dark) .ds-bottom-resizer:hover::after,
html:not(.dark) .ds-bottom-resizer.active::after { background: #4caf50; }
html:not(.dark) .ds-collapse-btn {
  background: #ffffff;
  border-color: #d9dde3;
  color: #6b7280;
}
html:not(.dark) .ds-collapse-btn:hover {
  color: #1f2733;
  border-color: #c7ccd4;
}
html:not(.dark) .ds-bottom-tabs {
  background: #f7f8fa;
  border-bottom-color: #d9dde3;
}
html:not(.dark) .ds-bottom-tab { color: #6b7280; }
html:not(.dark) .ds-bottom-tab:hover { color: #333a45; }
html:not(.dark) .ds-bottom-tab.active {
  color: #1f2733;
  border-bottom-color: #4caf50;
}
html:not(.dark) .ds-count {
  background: #e6e9ee;
  color: #6b7280;
}
html:not(.dark) .ds-count.warn {
  background: #fbe9e7;
  color: #c0392b;
}
html:not(.dark) .ds-mini-btn {
  background: #ffffff;
  border-color: #d9dde3;
  color: #4a5261;
}
html:not(.dark) .ds-mini-btn:hover:not(:disabled) {
  background: #e6f2e7;
  border-color: #4caf50;
  color: #2e7d32;
}
html:not(.dark) .ds-mini-btn.danger:hover:not(:disabled) {
  background: #fdf1f1;
  border-color: #e0b4b4;
  color: #c0392b;
}

/* 图标库 */
html:not(.dark) .ds-icons-count { color: #6b7280; }
html:not(.dark) .ds-icons-hint { color: #8b93a1; }
html:not(.dark) .ds-icon-cell {
  background: #ffffff;
  border-color: #d9dde3;
  color: #333a45;
}
html:not(.dark) .ds-icon-cell:hover {
  background: #e6f2e7;
  border-color: #4caf50;
  color: #1f2733;
}
html:not(.dark) .ds-load-more {
  background: #ffffff;
  border-color: #d9dde3;
  color: #4a5261;
}
html:not(.dark) .ds-load-more:hover {
  background: #e6f2e7;
  border-color: #4caf50;
  color: #2e7d32;
}
html:not(.dark) .ds-asset {
  background: #ffffff;
  border-color: #d9dde3;
}
html:not(.dark) .ds-asset:hover { border-color: #4caf50; }
html:not(.dark) .ds-asset.active {
  background: #e6f2e7;
  border-color: #4caf50;
}
html:not(.dark) .ds-asset-icon {
  background: #f2f3f5;
  border-color: #a8b0ba;
}
html:not(.dark) .ds-asset-name { color: #4a5261; }
html:not(.dark) .ds-asset-type { color: #8b93a1; }

/* 控制台 / 错误 / 编译 / 代码 */
html:not(.dark) .ds-console-line { color: #3c4652; }
html:not(.dark) .ds-console-line.success { color: #2e7d32; }
html:not(.dark) .ds-console-line.error { color: #c0392b; }
html:not(.dark) .ds-console-time { color: #9aa1ab; }
html:not(.dark) .ds-error-line { color: #a05a1d; }
html:not(.dark) .ds-bottom-empty { color: #8b93a1; }
html:not(.dark) .ds-bottom-empty.ok { color: #2e7d32; }
html:not(.dark) .ds-build { color: #3c4652; }
html:not(.dark) .ds-build-line.error { color: #c0392b; }
html:not(.dark) .ds-build-line.ok { color: #2e7d32; }
html:not(.dark) .ds-code { color: #2c3e63; }

/* ---------- 右侧检查器 ---------- */
html:not(.dark) .ds-right {
  background: #f7f8fa;
  border-left-color: #d9dde3;
}
html:not(.dark) .ds-inspector-tabs {
  background: #f7f8fa;
  border-bottom-color: #d9dde3;
}
html:not(.dark) .ds-inspector-tab { color: #6b7280; }
html:not(.dark) .ds-inspector-tab:hover { color: #333a45; }
html:not(.dark) .ds-inspector-tab.active {
  color: #1f2733;
  border-bottom-color: #4caf50;
}
html:not(.dark) .ds-group {
  background: #ffffff;
  border-color: #dfe3e8;
}
html:not(.dark) .ds-group summary {
  background: #eef0f4;
  color: #4a5261;
}
html:not(.dark) .ds-group summary::before { border-left-color: #8b93a1; }
html:not(.dark) .ds-label { color: #6b7280; }
html:not(.dark) .ds-value { color: #333a45; }
html:not(.dark) .ds-input {
  background: #ffffff;
  border-color: #d9dde3;
  color: #333a45;
}
html:not(.dark) .ds-input::placeholder { color: #9aa1ab; }
html:not(.dark) .ds-swatch {
  background: #ffffff;
  border-color: #c7ccd4;
}
html:not(.dark) .ds-switch-row { color: #4a5261; }
html:not(.dark) .ds-switch-row input[type="checkbox"] { accent-color: #4caf50; }
html:not(.dark) .ds-hints { color: #6b7280; }
html:not(.dark) .ds-layer:hover { background: #eef2f5; }
html:not(.dark) .ds-layer.active {
  background: #e6f2e7;
  border-left-color: #4caf50;
}
html:not(.dark) .ds-layer-name { color: #3a4048; }
html:not(.dark) .ds-layer-type { color: #8b93a1; }
html:not(.dark) .ds-history-num { color: #333a45; }
html:not(.dark) .ds-history-label { color: #8b93a1; }
html:not(.dark) .ds-hint-text { color: #7b8492; }
html:not(.dark) .ds-font-item { border-bottom-color: #e4e7ec; }
html:not(.dark) .ds-font-name { color: #7b8492; }
html:not(.dark) .ds-font-sample { color: #333a45; }

/* ---------- 状态栏 ---------- */
html:not(.dark) .ds-statusbar {
  background: #f7f8fa;
  border-top-color: #d9dde3;
  color: #6b7280;
}
html:not(.dark) .ds-status-warn { color: #a05a1d; }
html:not(.dark) .ds-grid-unit { color: #8b93a1; }

/* ---------- 滚动条 ---------- */
html:not(.dark) .ds-left,
html:not(.dark) .ds-tree,
html:not(.dark) .ds-canvas-viewport,
html:not(.dark) .ds-bottom-body,
html:not(.dark) .ds-inspector-body,
html:not(.dark) .ds-code {
  scrollbar-width: thin;
  scrollbar-color: #c7ccd4 transparent;
}
html:not(.dark) .ds-left::-webkit-scrollbar-thumb,
html:not(.dark) .ds-tree::-webkit-scrollbar-thumb,
html:not(.dark) .ds-canvas-viewport::-webkit-scrollbar-thumb,
html:not(.dark) .ds-bottom-body::-webkit-scrollbar-thumb,
html:not(.dark) .ds-inspector-body::-webkit-scrollbar-thumb,
html:not(.dark) .ds-code::-webkit-scrollbar-thumb {
  background: #c7ccd4;
  border: 2px solid transparent;
  border-radius: 5px;
  background-clip: content-box;
}
html:not(.dark) .ds-left::-webkit-scrollbar-thumb:hover,
html:not(.dark) .ds-tree::-webkit-scrollbar-thumb:hover,
html:not(.dark) .ds-canvas-viewport::-webkit-scrollbar-thumb:hover,
html:not(.dark) .ds-bottom-body::-webkit-scrollbar-thumb:hover,
html:not(.dark) .ds-inspector-body::-webkit-scrollbar-thumb:hover,
html:not(.dark) .ds-code::-webkit-scrollbar-thumb:hover {
  background: #9aa1ab;
}
.ds-font-section {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid #3a3a3a;
}
.ds-font-section-title {
  font-size: 12px;
  font-weight: 600;
  color: #d8d8d8;
  margin-bottom: 8px;
}
.ds-font-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ds-font-title-row .ds-font-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
html:not(.dark) .ds-font-section {
  border-top-color: #e1e4e8;
}
html:not(.dark) .ds-font-section-title {
  color: #444b55;
}

/* 从左侧组件库 / 底部资源库拖入时的落点提示 */
.ds-canvas.ds-drop-active {
  outline: 2px solid #7fb07f;
  outline-offset: -2px;
}
.ds-tile,
.ds-icon-cell {
  touch-action: none;
}
</style>
