<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import {
  CONFIG_GROUPS,
  createConfigItems,
  buildConfigHeader,
  isModified,
  colorMacroToHex,
  hexToColorMacro,
  validateConfigValue,
} from '../utils/sglConfig'

const emit = defineEmits(['close', 'saved'])

const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const savedTip = ref('')
const configPath = ref('')
const persisted = ref(false)
const items = ref([])
const activeGroup = ref('all')
const search = ref('')
const onlyModified = ref(false)
const view = ref('items') // items | preview

let tipTimer = null

/* 记录最近一次加载/保存的完整配置；导出 C 代码时若配置页有未保存的修改，
 * 直接导出当前编辑内容，避免用户改完配置忘记点「保存并应用」。 */
const savedHeader = ref('')
const fullHeader = computed(() => buildConfigHeader(items.value))
const isDirty = computed(() =>
  !loading.value && !loadError.value && items.value.length > 0 && fullHeader.value !== savedHeader.value,
)

defineExpose({
  currentHeader: () => fullHeader.value,
  isDirty: () => isDirty.value,
  hasErrors: () => errors.value.length > 0,
})

const groups = computed(() => CONFIG_GROUPS.filter((g) => items.value.some((i) => i.group === g.id)))
const groupCount = (id) => items.value.filter((i) => i.group === id).length
const groupModified = (id) => items.value.filter((i) => i.group === id && isModified(i)).length
const modifiedCount = computed(() => items.value.filter(isModified).length)
const errors = computed(() => items.value.map((i) => ({ item: i, error: validateConfigValue(i) })).filter((e) => e.error))
const header = computed(() => buildConfigHeader(items.value, { onlyModified: onlyModified.value }))

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return items.value.filter((i) => {
    if (activeGroup.value !== 'all' && i.group !== activeGroup.value) return false
    if (!q) return true
    return `${i.name} ${i.label} ${i.comment} ${i.value}`.toLowerCase().includes(q)
  })
})

function colorOf(item) {
  return colorMacroToHex(item.value) || '#000000'
}

function onColorChange(item, hex) {
  const macro = hexToColorMacro(hex)
  if (macro) item.value = macro
}

function resetItem(item) {
  item.value = item.defaultValue
}

function resetAll() {
  for (const item of items.value) item.value = item.defaultValue
  savedTip.value = ''
}

function showTip(text) {
  savedTip.value = text
  if (tipTimer) clearTimeout(tipTimer)
  tipTimer = setTimeout(() => { savedTip.value = '' }, 4000)
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const data = await invoke('sgl_config_read')
    configPath.value = data.config_path || ''
    persisted.value = !!data.persisted
    items.value = createConfigItems(data.cfgfix || '', data.config || '')
    savedHeader.value = buildConfigHeader(items.value)
  } catch (err) {
    loadError.value = `${err}。若提示命令不存在，请重新编译 Rust 侧（npm run tauri dev / build）。`
  } finally {
    loading.value = false
  }
}

async function save() {
  if (errors.value.length || saving.value) return
  saving.value = true
  try {
    const path = await invoke('sgl_config_write', { content: header.value })
    configPath.value = path || configPath.value
    persisted.value = true
    savedHeader.value = fullHeader.value
    showTip('已保存 sgl_config.h；下次运行仿真会自动全量重新编译 SGL。')
    emit('saved', { path: configPath.value, count: items.value.length, modified: modifiedCount.value })
  } catch (err) {
    showTip(`保存失败：${err}`)
  } finally {
    saving.value = false
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  load()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (tipTimer) clearTimeout(tipTimer)
})
</script>

<template>
  <Teleport to="body">
    <div class="sgl-cfg">
      <div class="sgl-cfg-mask" @click="emit('close')"></div>
      <div class="sgl-cfg-panel" role="dialog" aria-label="SGL 配置">
        <header class="sgl-cfg-head">
          <div class="sgl-cfg-title-wrap">
            <div class="sgl-cfg-title">
              <svg viewBox="0 0 16 16" class="sgl-cfg-title-icon"><path d="M2 3 H14 M2 8 H14 M2 13 H14" stroke="currentColor" stroke-width="1.3" fill="none" /><circle cx="6" cy="3" r="2" fill="currentColor" /><circle cx="11" cy="8" r="2" fill="currentColor" /><circle cx="5" cy="13" r="2" fill="currentColor" /></svg>
              SGL 配置
              <span class="sgl-cfg-badge">sgl_config.h</span>
            </div>
            <div class="sgl-cfg-sub" :title="configPath">
              配置项来自 sgl_cfgfix.h，共 {{ items.length }} 项 · 导出 C 代码时一并生成 sgl_config.h
              <template v-if="configPath"> · 目标文件：{{ configPath }}</template>
              <span v-if="persisted" class="sgl-cfg-persisted">已在本机保存过配置</span>
            </div>
          </div>
          <button class="sgl-cfg-close" title="关闭 (Esc)" @click="emit('close')">×</button>
        </header>

        <div v-if="loading" class="sgl-cfg-loading">正在读取 SGL 配置…</div>
        <div v-else-if="loadError" class="sgl-cfg-error">{{ loadError }}</div>
        <template v-else>
          <div class="sgl-cfg-tools">
            <input v-model="search" class="sgl-cfg-search" type="text" placeholder="搜索配置项名称 / 说明 / 值" />
            <div class="sgl-cfg-tabs">
              <button class="sgl-cfg-tab" :class="{ active: view === 'items' }" @click="view = 'items'">配置项</button>
              <button class="sgl-cfg-tab" :class="{ active: view === 'preview' }" @click="view = 'preview'">代码预览</button>
            </div>
            <label class="sgl-cfg-check" title="只把与库默认值不同的宏写进 sgl_config.h">
              <input type="checkbox" v-model="onlyModified" /> 仅输出修改项
            </label>
          </div>

          <div class="sgl-cfg-body">
            <template v-if="view === 'items'">
              <nav class="sgl-cfg-nav">
                <button class="sgl-cfg-nav-item" :class="{ active: activeGroup === 'all' }" @click="activeGroup = 'all'">
                  <span>全部配置</span><em>{{ items.length }}</em>
                </button>
                <button
                  v-for="group in groups"
                  :key="group.id"
                  class="sgl-cfg-nav-item"
                  :class="{ active: activeGroup === group.id }"
                  :title="group.desc"
                  @click="activeGroup = group.id"
                >
                  <span>{{ group.label }}</span>
                  <em>{{ groupCount(group.id) }}<i v-if="groupModified(group.id)"> ·{{ groupModified(group.id) }}</i></em>
                </button>
                <div class="sgl-cfg-nav-tip">带 <i>数字</i> 表示该组有与库默认值不同的项。</div>
              </nav>

              <div class="sgl-cfg-list">
                <div v-if="!filtered.length" class="sgl-cfg-empty">没有匹配的配置项</div>
                <div v-for="item in filtered" :key="item.name" class="sgl-cfg-row" :class="{ changed: isModified(item), invalid: validateConfigValue(item) }">
                  <div class="sgl-cfg-row-main">
                    <div class="sgl-cfg-row-info">
                      <div class="sgl-cfg-row-name">
                        <code>{{ item.name.replace('CONFIG_SGL_', '') }}</code>
                        <span class="sgl-cfg-row-label">{{ item.label }}</span>
                        <span v-if="isModified(item)" class="sgl-cfg-tag changed">已修改</span>
                        <span v-if="item.isExtra" class="sgl-cfg-tag extra">扩展项</span>
                      </div>
                      <div class="sgl-cfg-row-desc">{{ item.comment || item.label }}<span v-if="item.note" class="sgl-cfg-note"> · {{ item.note }}</span></div>
                    </div>

                    <div class="sgl-cfg-control">
                      <template v-if="item.type === 'bool'">
                        <label class="sgl-cfg-switch">
                          <input type="checkbox" :checked="item.value === '1'" @change="item.value = $event.target.checked ? '1' : '0'" />
                          <span>{{ item.value === '1' ? '开启 (1)' : '关闭 (0)' }}</span>
                        </label>
                      </template>
                      <template v-else-if="item.type === 'select'">
                        <select v-model="item.value" class="sgl-cfg-input">
                          <option v-for="(opt, idx) in item.options" :key="opt" :value="opt">
                            {{ (item.optionLabels && item.optionLabels[idx]) || opt }}
                          </option>
                        </select>
                      </template>
                      <template v-else-if="item.type === 'color'">
                        <input class="sgl-cfg-color" type="color" :value="colorOf(item)" @input="onColorChange(item, $event.target.value)" />
                        <input v-model="item.value" class="sgl-cfg-input expr" type="text" spellcheck="false" />
                      </template>
                      <template v-else>
                        <input
                          v-model="item.value"
                          class="sgl-cfg-input"
                          :type="item.type === 'number' ? 'number' : 'text'"
                          :min="item.min"
                          :max="item.max"
                          spellcheck="false"
                        />
                      </template>
                      <button class="sgl-cfg-reset" :disabled="!isModified(item)" title="恢复为库默认值" @click="resetItem(item)">↺</button>
                    </div>
                  </div>
                  <div class="sgl-cfg-row-foot">
                    <span>默认：<code>{{ item.defaultValue }}</code></span>
                    <span v-if="validateConfigValue(item)" class="sgl-cfg-invalid-text">{{ validateConfigValue(item) }}</span>
                  </div>
                </div>
              </div>
            </template>

            <div v-else class="sgl-cfg-preview">
              <div class="sgl-cfg-preview-head">
                生成的 sgl_config.h（{{ onlyModified ? '仅修改项' : '全部配置项' }}）· 保存时写入此内容
              </div>
              <pre>{{ header }}</pre>
            </div>
          </div>

          <footer class="sgl-cfg-foot">
            <div class="sgl-cfg-status">
              <span>共 <b>{{ items.length }}</b> 项</span>
              <span>已修改 <b :class="{ hl: modifiedCount }">{{ modifiedCount }}</b> 项</span>
              <span v-if="errors.length" class="sgl-cfg-err-count">{{ errors.length }} 项值不合法</span>
              <span v-if="isDirty" class="sgl-cfg-dirty">有未保存修改（导出时会包含）</span>
              <span v-if="savedTip" class="sgl-cfg-saved-tip">{{ savedTip }}</span>
            </div>
            <div class="sgl-cfg-actions">
              <button class="sgl-cfg-btn" @click="resetAll">恢复全部默认</button>
              <button class="sgl-cfg-btn" @click="emit('close')">取消</button>
              <button class="sgl-cfg-btn primary" :disabled="!!errors.length || saving" @click="save">
                {{ saving ? '保存中…' : '保存并应用' }}
              </button>
            </div>
          </footer>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.sgl-cfg {
  --cfg-bg: #1e1e1e;
  --cfg-panel: #252526;
  --cfg-soft: #2d2d30;
  --cfg-border: #3e3e42;
  --cfg-text: #d7d7d7;
  --cfg-dim: #8d8d94;
  --cfg-accent: #4a9eff;
  --cfg-green: #4caf50;
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--cfg-text);
  font-size: 12px;
}
html:not(.dark) .sgl-cfg {
  --cfg-bg: #eef1f5;
  --cfg-panel: #ffffff;
  --cfg-soft: #f4f6f9;
  --cfg-border: #d8dee6;
  --cfg-text: #2b323d;
  --cfg-dim: #7b8492;
  --cfg-accent: #2b6cb0;
  --cfg-green: #2e7d32;
}
.sgl-cfg-mask { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.6); }
.sgl-cfg-panel {
  position: relative;
  width: min(1000px, 94vw);
  height: min(700px, 90vh);
  background: var(--cfg-panel);
  border: 1px solid var(--cfg-border);
  border-radius: 8px;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sgl-cfg-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid var(--cfg-border);
  background: var(--cfg-soft);
}
.sgl-cfg-title-wrap { flex: 1; min-width: 0; }
.sgl-cfg-title { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; }
.sgl-cfg-title-icon { width: 16px; height: 16px; color: var(--cfg-accent); }
.sgl-cfg-badge {
  font-size: 10px; font-weight: 500; font-family: Consolas, monospace;
  padding: 2px 6px; border-radius: 3px;
  background: var(--cfg-bg); border: 1px solid var(--cfg-border); color: var(--cfg-dim);
}
.sgl-cfg-sub {
  margin-top: 5px; font-size: 11px; color: var(--cfg-dim);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.sgl-cfg-persisted { color: var(--cfg-green); margin-left: 8px; }
.sgl-cfg-close {
  width: 26px; height: 26px; border: none; border-radius: 4px;
  background: transparent; color: var(--cfg-dim); font-size: 20px; line-height: 1; cursor: pointer;
}
.sgl-cfg-close:hover { background: var(--cfg-bg); color: var(--cfg-text); }
.sgl-cfg-loading, .sgl-cfg-error { flex: 1; display: flex; align-items: center; justify-content: center; color: var(--cfg-dim); padding: 24px; text-align: center; }
.sgl-cfg-error { color: #e06c6c; }

.sgl-cfg-tools {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 14px; border-bottom: 1px solid var(--cfg-border); background: var(--cfg-bg);
}
.sgl-cfg-search {
  flex: 1; max-width: 320px; height: 27px; padding: 0 9px;
  background: var(--cfg-panel); border: 1px solid var(--cfg-border); border-radius: 4px;
  color: var(--cfg-text); font-size: 11.5px; outline: none;
}
.sgl-cfg-search:focus { border-color: var(--cfg-accent); }
.sgl-cfg-tabs { display: flex; gap: 3px; }
.sgl-cfg-tab {
  height: 27px; padding: 0 12px; border: 1px solid transparent; border-radius: 4px;
  background: transparent; color: var(--cfg-dim); font-size: 11.5px; cursor: pointer;
}
.sgl-cfg-tab:hover { color: var(--cfg-text); }
.sgl-cfg-tab.active { background: var(--cfg-soft); border-color: var(--cfg-border); color: var(--cfg-accent); }
.sgl-cfg-check { margin-left: auto; display: flex; align-items: center; gap: 5px; color: var(--cfg-dim); font-size: 11px; cursor: pointer; white-space: nowrap; }
.sgl-cfg-check input { accent-color: var(--cfg-accent); }

.sgl-cfg-body { flex: 1; display: flex; min-height: 0; }
.sgl-cfg-nav {
  width: 178px; flex-shrink: 0; padding: 10px 8px; overflow-y: auto;
  background: var(--cfg-bg); border-right: 1px solid var(--cfg-border);
}
.sgl-cfg-nav-item {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 7px 9px; margin-bottom: 2px; border: 1px solid transparent; border-radius: 4px;
  background: transparent; color: var(--cfg-dim); font-size: 11.5px; text-align: left; cursor: pointer;
}
.sgl-cfg-nav-item:hover { background: var(--cfg-soft); color: var(--cfg-text); }
.sgl-cfg-nav-item.active { background: var(--cfg-soft); border-color: var(--cfg-border); color: var(--cfg-accent); font-weight: 600; }
.sgl-cfg-nav-item em { font-style: normal; font-size: 10px; opacity: 0.75; }
.sgl-cfg-nav-item em i { font-style: normal; color: var(--cfg-green); }
.sgl-cfg-nav-tip { margin: 12px 8px; font-size: 10px; line-height: 1.6; color: var(--cfg-dim); }
.sgl-cfg-nav-tip i { font-style: normal; color: var(--cfg-green); }

.sgl-cfg-list { flex: 1; overflow-y: auto; padding: 6px 12px 18px; }
.sgl-cfg-empty { padding: 40px; text-align: center; color: var(--cfg-dim); }
.sgl-cfg-row { padding: 9px 10px; border-bottom: 1px solid var(--cfg-border); border-radius: 4px; }
.sgl-cfg-row:hover { background: var(--cfg-soft); }
.sgl-cfg-row.changed { box-shadow: inset 2px 0 0 var(--cfg-green); }
.sgl-cfg-row.invalid { box-shadow: inset 2px 0 0 #e06c6c; }
.sgl-cfg-row-main { display: flex; align-items: center; gap: 14px; }
.sgl-cfg-row-info { flex: 1; min-width: 0; }
.sgl-cfg-row-name { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.sgl-cfg-row-name code { font-family: Consolas, "Courier New", monospace; font-size: 11.5px; color: var(--cfg-text); }
.sgl-cfg-row-label { font-size: 11px; color: var(--cfg-dim); }
.sgl-cfg-tag { font-size: 9.5px; padding: 1px 5px; border-radius: 3px; border: 1px solid var(--cfg-border); }
.sgl-cfg-tag.changed { color: var(--cfg-green); border-color: var(--cfg-green); }
.sgl-cfg-tag.extra { color: var(--cfg-accent); border-color: var(--cfg-accent); }
.sgl-cfg-row-desc { margin-top: 4px; font-size: 10.5px; line-height: 1.5; color: var(--cfg-dim); }
.sgl-cfg-note { color: #d7a44c; }
.sgl-cfg-control { display: flex; align-items: center; gap: 6px; flex-shrink: 0; width: 268px; justify-content: flex-end; }
.sgl-cfg-input {
  height: 26px; width: 150px; padding: 0 7px; font-size: 11.5px;
  background: var(--cfg-bg); border: 1px solid var(--cfg-border); border-radius: 4px;
  color: var(--cfg-text); outline: none; font-family: Consolas, monospace;
}
.sgl-cfg-input:focus { border-color: var(--cfg-accent); }
.sgl-cfg-input.expr { width: 132px; }
.sgl-cfg-color { width: 28px; height: 26px; padding: 1px; border: 1px solid var(--cfg-border); border-radius: 4px; background: var(--cfg-bg); cursor: pointer; }
.sgl-cfg-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; color: var(--cfg-text); cursor: pointer; width: 150px; }
.sgl-cfg-switch input { accent-color: var(--cfg-green); }
.sgl-cfg-reset {
  width: 24px; height: 24px; border: 1px solid var(--cfg-border); border-radius: 4px;
  background: transparent; color: var(--cfg-dim); cursor: pointer; font-size: 14px; line-height: 1;
}
.sgl-cfg-reset:hover:not(:disabled) { color: var(--cfg-accent); border-color: var(--cfg-accent); }
.sgl-cfg-reset:disabled { opacity: 0.3; cursor: default; }
.sgl-cfg-row-foot { display: flex; gap: 12px; margin-top: 5px; font-size: 10px; color: var(--cfg-dim); }
.sgl-cfg-row-foot code { font-family: Consolas, monospace; }
.sgl-cfg-invalid-text { color: #e06c6c; }

.sgl-cfg-preview { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.sgl-cfg-preview-head { padding: 9px 14px; font-size: 11px; color: var(--cfg-dim); border-bottom: 1px solid var(--cfg-border); }
.sgl-cfg-preview pre {
  flex: 1; margin: 0; padding: 14px 18px; overflow: auto;
  font-family: Consolas, "Courier New", monospace; font-size: 11.5px; line-height: 1.6;
  color: var(--cfg-text); background: var(--cfg-bg); white-space: pre;
}

.sgl-cfg-foot {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 14px; border-top: 1px solid var(--cfg-border); background: var(--cfg-soft);
}
.sgl-cfg-status { flex: 1; display: flex; gap: 14px; align-items: center; font-size: 11px; color: var(--cfg-dim); min-width: 0; }
.sgl-cfg-status b { color: var(--cfg-text); }
.sgl-cfg-status b.hl { color: var(--cfg-green); }
.sgl-cfg-err-count { color: #e06c6c; }
.sgl-cfg-dirty { color: #d99b3c; }
.sgl-cfg-saved-tip { color: var(--cfg-green); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sgl-cfg-actions { display: flex; gap: 8px; flex-shrink: 0; }
.sgl-cfg-btn {
  height: 28px; padding: 0 13px; border-radius: 4px; font-size: 11.5px; cursor: pointer;
  background: var(--cfg-panel); border: 1px solid var(--cfg-border); color: var(--cfg-text);
}
.sgl-cfg-btn:hover:not(:disabled) { border-color: var(--cfg-accent); }
.sgl-cfg-btn.primary { background: #2f6b35; border-color: #3f7a44; color: #eafaea; }
.sgl-cfg-btn.primary:hover:not(:disabled) { background: #3a8443; }
.sgl-cfg-btn:disabled { opacity: 0.45; cursor: default; }
</style>
