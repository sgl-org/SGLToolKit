/* 画布背景图片：高质量缩放 + RGB565 转换。
 *
 * 设计器在选择图片时一次性把「整张原图」高质量缩放到画布尺寸（默认拉伸铺满，
 * 也可切换为等比铺满后居中裁剪），转成 RGB565 小端字节。画布预览、SDL 仿真、
 * 导出的 C 代码都使用这一份转换后的像素，因此三者看到的颜色与几何完全一致，
 * 目标板上也不需要运行时缩放。
 *
 * 本文件只做纯数据运算（除 rgb565ToPreviewDataUrl 需要 DOM），可在 Node 下单测。
 */

/** 单张背景图允许的最大像素数：避免生成的 C 数组过大、拖慢 TCC 编译。 */
export const BG_MAX_PIXELS = 480000
/** sgl_pixmap_t 的 width / height 是 13 位位域 */
export const BG_MAX_SIDE = 8191

/** 背景图填充方式：整图拉伸铺满（默认）/ 等比铺满后居中裁剪。 */
export const BG_FIT_STRETCH = 'stretch'
export const BG_FIT_COVER = 'cover'

export function normalizeBgFitMode(mode) {
  return mode === BG_FIT_COVER ? BG_FIT_COVER : BG_FIT_STRETCH
}

export const BG_C_FILE_NAME = 'designer_bg_image.c'
export const BG_PIXMAP_SYMBOL = 'designer_bg_pixmap'
export const BG_DATA_SYMBOL = 'designer_bg_pixmap_data'

const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/**
 * 背景图的目标尺寸：默认与画布等大（SGL 1:1 绘制，无需运行时插值）；
 * 画布过大时按同一宽高比缩小，SGL 与画布预览会一起把它拉伸回全屏。
 */
export function backgroundTargetSize(canvasW, canvasH) {
  const w = clampInt(canvasW, 1, BG_MAX_SIDE, 320)
  const h = clampInt(canvasH, 1, BG_MAX_SIDE, 240)
  const total = w * h
  if (total <= BG_MAX_PIXELS) return { width: w, height: h, downscaled: false }
  const ratio = Math.sqrt(BG_MAX_PIXELS / total)
  return {
    width: Math.max(1, Math.min(BG_MAX_SIDE, Math.floor(w * ratio))),
    height: Math.max(1, Math.min(BG_MAX_SIDE, Math.floor(h * ratio))),
    downscaled: true,
  }
}

/* ---------------- 高质量重采样 ---------------- */

/** Lanczos3 核；缩小比例 > 1 时按 scale 扩展支撑域，抑制混叠。 */
function lanczos3(x, scale) {
  const t = x / scale
  if (t === 0) return 1
  if (Math.abs(t) >= 3) return 0
  const pt = Math.PI * t
  return (3 * Math.sin(pt) * Math.sin(pt / 3)) / (pt * pt)
}

/** 2x2 面积平均降采样：大图先降采样再走 Lanczos3，质量与速度都更好。 */
function boxReduce2(src, sw, sh) {
  const dw = Math.max(1, Math.floor(sw / 2))
  const dh = Math.max(1, Math.floor(sh / 2))
  const out = new Uint8ClampedArray(dw * dh * 4)
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let dy = 0; dy < 2; dy++) {
        const sy = Math.min(sh - 1, y * 2 + dy)
        for (let dx = 0; dx < 2; dx++) {
          const sx = Math.min(sw - 1, x * 2 + dx)
          const i = (sy * sw + sx) * 4
          r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3]
        }
      }
      const o = (y * dw + x) * 4
      out[o] = r / 4; out[o + 1] = g / 4; out[o + 2] = b / 4; out[o + 3] = a / 4
    }
  }
  return { data: out, width: dw, height: dh }
}

/** 单轴 Lanczos3 重采样（horizontal=true 时按列宽缩放，否则按行高缩放）。 */
function resampleAxis(src, sw, sh, dstLen, horizontal) {
  const srcLen = horizontal ? sw : sh
  const otherLen = horizontal ? sh : sw
  const outW = horizontal ? dstLen : sw
  const outH = horizontal ? sh : dstLen
  const out = new Float32Array(outW * outH * 4)
  const scale = Math.max(1, srcLen / dstLen)
  const support = 3 * scale

  for (let line = 0; line < otherLen; line++) {
    for (let d = 0; d < dstLen; d++) {
      const center = (d + 0.5) * srcLen / dstLen - 0.5
      const first = Math.max(0, Math.ceil(center - support))
      const last = Math.min(srcLen - 1, Math.floor(center + support))
      let r = 0, g = 0, b = 0, a = 0, wsum = 0
      for (let s = first; s <= last; s++) {
        const weight = lanczos3(center - s, scale)
        if (weight === 0) continue
        const i = horizontal
          ? (line * sw + s) * 4
          : (s * sw + line) * 4
        r += src[i] * weight
        g += src[i + 1] * weight
        b += src[i + 2] * weight
        a += src[i + 3] * weight
        wsum += weight
      }
      const o = horizontal
        ? (line * outW + d) * 4
        : (d * outW + line) * 4
      if (wsum > 0) {
        out[o] = r / wsum; out[o + 1] = g / wsum
        out[o + 2] = b / wsum; out[o + 3] = a / wsum
      } else {
        const nearest = Math.min(srcLen - 1, Math.max(0, Math.round(center)))
        const i = horizontal
          ? (line * sw + nearest) * 4
          : (nearest * sw + line) * 4
        out[o] = src[i]; out[o + 1] = src[i + 1]
        out[o + 2] = src[i + 2]; out[o + 3] = src[i + 3]
      }
    }
  }
  return { data: out, width: outW, height: outH }
}

/** 高质量缩放到指定尺寸；返回 Uint8ClampedArray(RGBA)。 */
export function resizeRgba(src, sw, sh, dstW, dstH) {
  const targetW = clampInt(dstW, 1, BG_MAX_SIDE, 1)
  const targetH = clampInt(dstH, 1, BG_MAX_SIDE, 1)
  if (!src || src.length < sw * sh * 4) throw new Error('图片像素数据不完整')

  let current = src instanceof Float32Array ? src : Uint8ClampedArray.from(src)
  let cw = sw, ch = sh
  // 缩小超过 2 倍时先做整数倍面积平均，避免 Lanczos3 的混叠与超大计算量
  let guard = 0
  while ((cw > targetW * 2 || ch > targetH * 2) && guard++ < 24) {
    const reduced = boxReduce2(current, cw, ch)
    current = reduced.data
    cw = reduced.width
    ch = reduced.height
    if (cw <= 1 && ch <= 1) break
  }

  const horizontal = resampleAxis(current, cw, ch, targetW, true)
  const vertical = resampleAxis(horizontal.data, horizontal.width, horizontal.height, targetH, false)
  return Uint8ClampedArray.from(vertical.data)
}

/**
 * 等比裁剪铺满：先按目标宽高比在源图上居中裁剪，再高质量缩放到画布尺寸。
 * 等价于「等比缩放铺满 + 居中裁剪」，但不会产生超宽 / 超高比例的巨型中间图。
 * 画面不变形，代价是宽高比不同时会裁掉原图边缘。
 */
export function fitBackgroundRgba(src, sw, sh, dstW, dstH) {
  const ratio = dstW / dstH
  let cropW = sw
  let cropH = sh
  if (sw / sh > ratio) cropW = Math.max(1, Math.round(sh * ratio))
  else cropH = Math.max(1, Math.round(sw / ratio))
  cropW = Math.min(sw, cropW)
  cropH = Math.min(sh, cropH)
  const left = Math.floor((sw - cropW) / 2)
  const top = Math.floor((sh - cropH) / 2)

  const crop = new Uint8ClampedArray(cropW * cropH * 4)
  for (let y = 0; y < cropH; y++) {
    const sy = Math.min(sh - 1, top + y)
    for (let x = 0; x < cropW; x++) {
      const sx = Math.min(sw - 1, left + x)
      const from = (sy * sw + sx) * 4
      const to = (y * cropW + x) * 4
      crop[to] = src[from]; crop[to + 1] = src[from + 1]
      crop[to + 2] = src[from + 2]; crop[to + 3] = src[from + 3]
    }
  }
  return resizeRgba(crop, cropW, cropH, dstW, dstH)
}

/**
 * 拉伸铺满：整张原图直接高质量缩放到画布尺寸，完整显示、不留白、不裁剪，
 * 保证背景图铺满整个屏幕；图片与画布宽高比不同时会按比例拉伸。
 */
export function stretchBackgroundRgba(src, sw, sh, dstW, dstH) {
  return resizeRgba(src, sw, sh, dstW, dstH)
}

/** 按填充方式把原图适配到画布，默认 stretch（整屏拉伸铺满）。 */
export function adaptBackgroundRgba(src, sw, sh, dstW, dstH, mode = BG_FIT_STRETCH) {
  return normalizeBgFitMode(mode) === BG_FIT_COVER
    ? fitBackgroundRgba(src, sw, sh, dstW, dstH)
    : stretchBackgroundRgba(src, sw, sh, dstW, dstH)
}

/* ---------------- RGB565 编码 / 解码 ---------------- */

function parseHexColor(hex) {
  const value = String(hex || '').trim().replace(/^#/, '')
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
  const int = parseInt(full, 16)
  if (!Number.isFinite(int) || full.length !== 6) return { r: 16, g: 17, b: 24 }
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 }
}

/** RGBA → RGB565 小端字节；半透明像素先与画布背景色混合（与图片转换工具一致）。 */
export function rgbaToRgb565(rgba, width, height, bgColor = '#101118') {
  const bg = parseHexColor(bgColor)
  const out = new Uint8Array(width * height * 2)
  for (let i = 0, o = 0; i < width * height * 4; i += 4, o += 2) {
    const alpha = rgba[i + 3] / 255
    const red = rgba[i] * alpha + bg.r * (1 - alpha)
    const green = rgba[i + 1] * alpha + bg.g * (1 - alpha)
    const blue = rgba[i + 2] * alpha + bg.b * (1 - alpha)
    const value = (Math.round(red / 255 * 31) << 11)
      | (Math.round(green / 255 * 63) << 5)
      | Math.round(blue / 255 * 31)
    out[o] = value & 0xFF
    out[o + 1] = (value >> 8) & 0xFF
  }
  return out
}

/** RGB565 → RGBA，用位复制回显，画布预览与 SGL 显示的颜色一致。 */
export function rgb565ToRgba(bytes, width, height) {
  if (!bytes || bytes.length < width * height * 2) throw new Error('背景图 RGB565 数据不完整')
  const out = new Uint8ClampedArray(width * height * 4)
  for (let p = 0; p < width * height; p++) {
    const value = bytes[p * 2] | (bytes[p * 2 + 1] << 8)
    const o = p * 4
    // 标准位复制：5bit -> <<3 | >>2，6bit -> <<2 | >>4
    out[o] = (((value >> 11) & 0x1F) << 3) | ((value >> 13) & 0x07)
    out[o + 1] = (((value >> 5) & 0x3F) << 2) | ((value >> 9) & 0x03)
    out[o + 2] = ((value & 0x1F) << 3) | ((value >> 2) & 0x07)
    out[o + 3] = 255
  }
  return out
}

/** 浏览器 / Node 都能用的 base64 编解码（分块避免 apply 参数过长）。 */
export function rgb565ToBase64(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunk))
  }
  if (typeof btoa === 'function') return btoa(binary)
  return Buffer.from(bytes).toString('base64')
}

export function base64ToRgb565(text) {
  const raw = String(text || '')
  const binary = typeof atob === 'function'
    ? atob(raw)
    : Buffer.from(raw, 'base64').toString('binary')
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i) & 0xFF
  return out
}

/** 从 RGB565 数据生成画布预览用的 PNG data URL（同步，无需异步解码图片）。 */
export function rgb565ToPreviewDataUrl(bytes, width, height) {
  if (typeof document === 'undefined') return ''
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const image = ctx.createImageData(width, height)
  image.data.set(rgb565ToRgba(bytes, width, height))
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}

/** 校验持久化下来的背景图资源，防止 localStorage / 工程文件里的数据损坏。 */
export function normalizeBackgroundAsset(asset) {
  if (!asset || typeof asset !== 'object') return null
  const width = clampInt(asset.width, 1, BG_MAX_SIDE, 0)
  const height = clampInt(asset.height, 1, BG_MAX_SIDE, 0)
  const pixels = typeof asset.pixels === 'string' ? asset.pixels : ''
  if (!width || !height || !pixels) return null
  let bytes
  try {
    bytes = base64ToRgb565(pixels)
  } catch {
    return null
  }
  if (bytes.length !== width * height * 2) return null
  return {
    id: String(asset.id || ''),
    name: String(asset.name || '背景图片'),
    width,
    height,
    pixels,
    // 旧版本只有「等比裁剪铺满」一种行为，没写 mode 的资源按 cover 还原
    mode: normalizeBgFitMode(asset.mode || BG_FIT_COVER),
  }
}
