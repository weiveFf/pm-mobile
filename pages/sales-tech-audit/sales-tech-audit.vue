<template>
  <view class="pm-page">
    <app-nav-bar
      :title="mode === 'reject' ? '审核驳回' : '审核通过'"
    />
    <view class="form">
      <view class="pm-card">
        <template v-if="mode === 'approve'">
          <text class="label required">审核通过后</text>
          <radio-group class="radio-group" @change="onRoute">
            <label class="radio-item">
              <radio value="reassign" :checked="route === 'reassign'" color="#0E5F3B" />
              <text>转派到其他部门</text>
            </label>
            <label class="radio-item">
              <radio value="internal" :checked="route === 'internal'" color="#0E5F3B" />
              <text>{{ internalAssignLabel }}</text>
            </label>
          </radio-group>

          <text v-if="route === 'reassign'" class="label required">目标部门</text>
          <dept-tree-picker
            v-if="route === 'reassign'"
            v-model="newDeptId"
            :depts="reassignDeptFlat"
            :default-expanded-dept-ids="reassignDeptRootExpandedIds"
            :before-select="beforeReassignDeptSelect"
            placeholder="请选择转派部门（树形）"
          />

          <text v-if="route === 'internal'" class="label required">内部处理人</text>
          <dept-user-tree-picker
            v-if="route === 'internal'"
            v-model="newTheFirstHandlerId"
            :depts="techDeptFlat"
            :users="techUsers"
            :placeholder="internalAssignPickerPlaceholder"
          />
        </template>

        <text class="label" :class="{ required: mode === 'reject' }">
          {{ mode === 'reject' ? '驳回说明' : '审核说明（可选）' }}
        </text>
        <textarea v-model="remark" class="textarea" placeholder="请输入" />

        <view class="ops">
          <view v-if="mode === 'approve'" class="approve" @click="doApprove">{{ submitting ? '…' : '确认通过' }}</view>
          <view v-else class="reject" @click="doReject">{{ submitting ? '…' : '确认驳回' }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { listDept, listUser } from '@/api/system.js'
import { approveSalesTechAudit, rejectSalesTechAudit, getProductFeedbackById } from '@/api/after-sales.js'
import { normalizeDeptList, normalizeUserList } from '@/utils/apiResponse.js'
import { isSkippedDeptName } from '@/utils/deptDisplay.js'
import DeptTreePicker from '@/components/dept-tree-picker/dept-tree-picker.vue'
import {
  buildDeptMapFromRows,
  isDeptBlockedByHandlerName,
  isDeptUnderRoot,
  SELECT_CHILD_DEPT_TIP,
  collectDeptFlatRootIds
} from '@/utils/feedbackDeptSelect.js'
import DeptUserTreePicker from '@/components/dept-user-tree-picker/dept-user-tree-picker.vue'

const TECH_SERVICE_DEPT_ID = 288

const id = ref('')
const usesSupplyChainLeaderAudit = ref(false)
const mode = ref('approve')
const remark = ref('')
const submitting = ref(false)
const route = ref('reassign')
const reassignDeptFlat = ref([])
const reassignDeptMap = ref({})
const techDeptFlat = ref([])
const techUsers = ref([])
const newDeptId = ref(undefined)
const reassignExcludeDeptId = ref(TECH_SERVICE_DEPT_ID)
const newTheFirstHandlerId = ref(undefined)
const processingDeptId = ref(TECH_SERVICE_DEPT_ID)
const processingDeptName = ref('处理部门')

const reassignDeptRootExpandedIds = computed(() => collectDeptFlatRootIds(reassignDeptFlat.value))
const internalAssignLabel = computed(() => `${processingDeptName.value}内部指派处理人（仅一次）`)
const internalAssignPickerPlaceholder = computed(() => `按部门树选择${processingDeptName.value}成员`)

function collectTechDeptIdSet(rows, rootId) {
  const set = new Set([rootId])
  ;(rows || []).forEach((d) => {
    const did = Number(d.deptId)
    if (!Number.isFinite(did) || did <= 0) return
    const ans = String(d.ancestors || '')
    if (did === rootId || ans.split(',').some((p) => Number(p) === rootId)) {
      set.add(did)
    }
  })
  return set
}

async function loadOptions() {
  const [deptRes, userRes] = await Promise.all([
    listDept({ queryDeptAllName: true }),
    listUser({ pageNum: 1, pageSize: 500, status: '0' })
  ])
  const rows = normalizeDeptList(deptRes)
  const map = buildDeptMapFromRows(rows)
  reassignDeptMap.value = map
  let excludeId = TECH_SERVICE_DEPT_ID
  if (usesSupplyChainLeaderAudit.value) {
    const supplyRoot = rows.find((d) => String(d.deptName || '').includes('供应链'))
    excludeId = supplyRoot ? Number(supplyRoot.deptId) : 0
  }
  reassignExcludeDeptId.value = excludeId > 0 ? excludeId : TECH_SERVICE_DEPT_ID
  excludeId = reassignExcludeDeptId.value
  reassignDeptFlat.value = rows
    .filter((d) => !isSkippedDeptName(d.deptName))
    .map((d) => ({
      ...d,
      disabled: Number(d.deptId) === excludeId
    }))

  let assignRoot = Number(processingDeptId.value) > 0 ? Number(processingDeptId.value) : TECH_SERVICE_DEPT_ID
  if (usesSupplyChainLeaderAudit.value) {
    const supplyRoot = rows.find((d) => String(d.deptName || '').includes('供应链'))
    const supplyRootId = supplyRoot ? Number(supplyRoot.deptId) : 0
    if (supplyRootId > 0) {
      const hint = Number(processingDeptId.value)
      assignRoot = hint > 0 && isDeptUnderRoot(map, hint, supplyRootId) ? hint : supplyRootId
      processingDeptId.value = assignRoot
    }
  } else if (!(assignRoot > 0)) {
    assignRoot = TECH_SERVICE_DEPT_ID
  }
  const assignIds = collectTechDeptIdSet(rows, assignRoot)
  const assignRow = rows.find((d) => Number(d.deptId) === assignRoot)
  processingDeptName.value = String(assignRow?.deptName || '').trim() || '处理部门'
  techDeptFlat.value = rows.filter((d) => assignIds.has(Number(d.deptId)))

  techUsers.value = normalizeUserList(userRes).filter((u) => assignIds.has(Number(u.deptId)))
}

function onRoute(e) {
  route.value = e.detail.value === 'internal' ? 'internal' : 'reassign'
}

function beforeReassignDeptSelect(node) {
  if (node && isDeptBlockedByHandlerName(reassignDeptMap.value, node.deptId)) {
    uni.showToast({ title: SELECT_CHILD_DEPT_TIP, icon: 'none' })
    return false
  }
  return true
}

async function doApprove() {
  if (route.value === 'reassign' && !newDeptId.value) {
    return uni.showToast({ title: '请选择转派部门', icon: 'none' })
  }
  if (route.value === 'reassign' && isDeptBlockedByHandlerName(reassignDeptMap.value, newDeptId.value)) {
    return uni.showToast({ title: SELECT_CHILD_DEPT_TIP, icon: 'none' })
  }
  if (route.value === 'internal' && !newTheFirstHandlerId.value) {
    return uni.showToast({ title: '请选择内部处理人', icon: 'none' })
  }
  submitting.value = true
  try {
    await approveSalesTechAudit({
      feedbackId: Number(id.value),
      route: route.value,
      newDeptId: route.value === 'reassign' ? newDeptId.value : undefined,
      newTheFirstHandlerId: route.value === 'internal' ? newTheFirstHandlerId.value : undefined,
      remark: remark.value.trim() || undefined
    })
    uni.showToast({ title: '已通过', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 500)
  } catch (e) {
    uni.showToast({ title: (e && e.message) || '失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

async function doReject() {
  if (!remark.value.trim()) {
    return uni.showToast({ title: '请填写驳回说明', icon: 'none' })
  }
  submitting.value = true
  try {
    await rejectSalesTechAudit({ feedbackId: Number(id.value), remark: remark.value.trim() })
    uni.showToast({ title: '已驳回', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 500)
  } catch (e) {
    uni.showToast({ title: (e && e.message) || '失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

onLoad(async (q) => {
  id.value = q.id || ''
  mode.value = q.mode === 'reject' ? 'reject' : 'approve'
  try {
    if (id.value) {
      const fb = await getProductFeedbackById(id.value)
      const data = fb?.data || fb
      const abnormal = String(data?.abnormalType ?? data?.AbnormalType ?? '').trim()
      usesSupplyChainLeaderAudit.value = abnormal === '交货'
      const deptId = Number(data?.deptId ?? data?.DeptId)
      if (deptId > 0) processingDeptId.value = deptId
    }
  } catch (e) {
  void e
  }
  loadOptions().catch(() => uni.showToast({ title: '选项加载失败', icon: 'none' }))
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
  margin: 20rpx 0 12rpx;
  font-weight: 560;
}
.label.required::before {
  content: '*';
  color: $pm-danger;
  margin-right: 4rpx;
}
.radio-group {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 8rpx;
}
.radio-item {
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 28rpx;
}
.textarea {
  width: 100%;
  min-height: 220rpx;
  padding: 24rpx;
  background: $pm-surface;
  border-radius: 28rpx;
  box-sizing: border-box;
  box-shadow: $pm-shadow;
  line-height: 1.6;
}
.ops {
  margin-top: 28rpx;
}
.approve,
.reject {
  height: 88rpx;
  line-height: 88rpx;
  text-align: center;
  border-radius: 999rpx;
  font-weight: 800;
}
.approve {
  background: $pm-primary;
  color: #fff;
}
.reject {
  background: $pm-danger-soft;
  color: $pm-danger;
}
</style>
