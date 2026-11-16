<template>
  <view class="pm-page">
    <app-nav-bar :title="isApplyMode ? '申请转派部门' : '重新分配部门'" />
    <view class="form">
      <view class="pm-card">
        <text class="label" :class="{ required: !isApplyMode }">{{ isApplyMode ? '建议目标部门（选填）' : '新部门' }}</text>
        <dept-tree-picker
          v-model="newDeptId"
          :depts="deptFlat"
          :before-select="beforeDeptSelect"
          placeholder="请选择转派部门（树形）"
        />
        <text v-if="isApplyMode" class="hint">目标部门可不选，由技术服务部负责人转派时指定。</text>
        <text v-else-if="presetDeptHint" class="hint">转派申请目标：{{ presetDeptHint }}（已自动选中）</text>
        <text class="label">{{ isApplyMode ? '申请说明' : '备注' }}</text>
        <textarea v-model="remark" class="textarea" placeholder="选填" />
        <button class="pm-btn-primary submit" :loading="submitting" @click="submit">{{ isApplyMode ? '提交申请' : '确认转派' }}</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { listDept } from '@/api/system.js'
import { reassignFeedbackDept, applyReassignFeedbackDept } from '@/api/after-sales.js'
import { normalizeDeptList } from '@/utils/apiResponse.js'
import { isSkippedDeptName } from '@/utils/deptDisplay.js'
import {
  buildDeptMapFromRows,
  isDeptBlockedByHandlerName,
  SELECT_CHILD_DEPT_TIP
} from '@/utils/feedbackDeptSelect.js'
import DeptTreePicker from '@/components/dept-tree-picker/dept-tree-picker.vue'

const id = ref('')
const isApplyMode = ref(false)
const presetDeptId = ref(null)
const presetDeptHint = ref('')
const currentDeptId = ref(null)
const deptFlat = ref([])
const deptMap = ref({})
const newDeptId = ref(undefined)
const remark = ref('')
const submitting = ref(false)

function mapReassignDepts(rows) {
  const map = buildDeptMapFromRows(rows)
  deptMap.value = map
  deptFlat.value = (rows || []).filter((d) => !isSkippedDeptName(d.deptName))
}

async function load() {
  try {
    const res = await listDept({ queryDeptAllName: true })
    mapReassignDepts(normalizeDeptList(res))
  } catch (e) {
    uni.showToast({ title: '部门加载失败', icon: 'none' })
  }
}

function beforeDeptSelect(node) {
  if (node && isDeptBlockedByHandlerName(deptMap.value, node.deptId)) {
    uni.showToast({ title: SELECT_CHILD_DEPT_TIP, icon: 'none' })
    return false
  }
  return true
}

async function submit() {
  if (!isApplyMode.value && !newDeptId.value) {
    uni.showToast({ title: '请选择部门', icon: 'none' })
    return
  }
  if (newDeptId.value) {
    const cur = Number(currentDeptId.value)
    const sel = Number(newDeptId.value)
    if (Number.isFinite(cur) && Number.isFinite(sel) && cur === sel) {
      uni.showToast({ title: '不能选择与当前相同的部门', icon: 'none' })
      return
    }
  }
  if (newDeptId.value && isDeptBlockedByHandlerName(deptMap.value, newDeptId.value)) {
    uni.showToast({ title: SELECT_CHILD_DEPT_TIP, icon: 'none' })
    return
  }
  submitting.value = true
  try {
    const payload = {
      feedbackId: Number(id.value),
      remark: remark.value || undefined
    }
    if (newDeptId.value) payload.newDeptId = newDeptId.value
    if (isApplyMode.value) {
      await applyReassignFeedbackDept(payload)
      uni.showToast({ title: '已提交申请', icon: 'success' })
    } else {
      await reassignFeedbackDept(payload)
      uni.showToast({ title: '已转派', icon: 'success' })
    }
    setTimeout(() => uni.navigateBack(), 500)
  } catch (e) {
    uni.showToast({ title: (e && e.message) || '失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

onLoad((q) => {
  id.value = q.id || ''
  isApplyMode.value = q.mode === 'apply'
  const preset = q.presetDeptId != null && q.presetDeptId !== '' ? Number(q.presetDeptId) : null
  presetDeptId.value = Number.isFinite(preset) && preset > 0 ? preset : null
  presetDeptHint.value = q.presetDeptName ? decodeURIComponent(q.presetDeptName) : ''
  const cur = q.deptId != null && q.deptId !== '' ? Number(q.deptId) : null
  currentDeptId.value = Number.isFinite(cur) ? cur : null
  load()
    .then(() => {
      if (presetDeptId.value) newDeptId.value = presetDeptId.value
    })
    .catch((e) => uni.showToast({ title: (e && e.message) || '加载失败', icon: 'none' }))
})
</script>

<style lang="scss" scoped>
@import '@/uni.scss';

.form {
  padding: 20rpx;
}
.label {
  display: block;
  font-size: 22rpx;
  color: $pm-muted;
  margin: 16rpx 0 10rpx;
  font-weight: 560;
}
.hint {
  display: block;
  font-size: 22rpx;
  color: $pm-muted;
  margin-bottom: 12rpx;
  line-height: 1.5;
}
.label.required::before {
  content: '*';
  color: $pm-danger;
}
.textarea {
  width: 100%;
  min-height: 160rpx;
  padding: 24rpx;
  background: $pm-surface;
  border-radius: 28rpx;
  box-sizing: border-box;
  box-shadow: $pm-shadow;
  line-height: 1.6;
}
.submit {
  margin-top: 28rpx;
  height: 84rpx;
  line-height: 84rpx;
}
</style>
