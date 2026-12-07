<template>
  <view class="pm-page detail-page">
    <view v-if="fb" class="content">
      <!-- 企微通知等外链直达时无页面栈，原生返回会退出应用，提供回首页入口 -->
      <view v-if="isEntryPage" class="entry-nav">
        <text class="entry-nav-link pressable" @click="goHome">工作台</text>
        <text class="entry-nav-sep">|</text>
        <text class="entry-nav-link pressable" @click="goFeedbackList">反馈列表</text>
      </view>

      <!-- Hero：森林渐变卡 -->
      <view class="hero">
        <view class="deco" />
        <view class="hero-top">
          <view class="serial-pill">
            <text>{{ serial }}</text>
          </view>
          <view class="hero-status" :class="statusTone">{{ statusLabel }}</view>
        </view>
        <text class="hero-title">{{ fb.abnormalType || '-' }} · {{ fb.problemType || '-' }}</text>
        <view class="hero-tags">
          <text class="htag">期望 {{ formatDateOnly(fb.demandFinishTime) }}</text>
          <text class="htag">{{ urgencyLabel }}</text>
        </view>
        <view class="hero-meta">
          <text class="hero-sub">{{ fb.deptName || '—' }} · {{ handler }}</text>
          <text class="hero-sub">{{ fb.createByNickName || fb.createNickName || fb.create_by || '—' }} · {{ fb.create_time || fb.createTime || '' }}</text>
        </view>
      </view>

      <view v-if="showExt" class="panel">
        <view v-for="item in extView" :key="item.label" class="kv">
          <text class="k">{{ item.label }}</text>
          <text class="v">{{ item.value }}</text>
        </view>
      </view>

      <scroll-view scroll-x class="tabs-scroll" :show-scrollbar="false">
        <view class="tabs">
          <text
            v-for="t in tabs"
            :key="t"
            class="tab"
            :class="{ active: activeTab === t }"
            @click="activeTab = t"
          >{{ t }}</text>
        </view>
      </scroll-view>

      <view v-show="activeTab === '问题描述'" class="panel body rich-body" v-html="problemHtml || '<p>暂无描述</p>'" @click="onRichClick($event, problemHtml)"></view>
      <view v-show="activeTab === '处理要求'" class="panel body rich-body" v-html="demandHtml || '<p>暂无要求</p>'" @click="onRichClick($event, demandHtml)"></view>

      <!-- 悬浮评论入口：点击弹出独立评论浮层 -->
      <view class="fab pressable" @click="openComments">
        <svg class="fab-ic" viewBox="0 0 24 24"><path d="M4 4h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8l-4 4V5a1 1 0 0 1 1-1z" fill="currentColor" /></svg>
        <text v-if="commentViews.length" class="fab-badge">{{ commentViews.length }}</text>
      </view>

      <!-- 评论浮层：底部弹出 -->
      <view class="cm-mask" :class="{ show: showComments }" @click="closeComments" />
      <view class="cm-sheet" :class="{ show: showComments }">
        <view class="cm-head">
          <view class="cm-head-left">
            <text class="cm-title">评论</text>
            <text v-if="commentViews.length" class="cm-count">{{ commentViews.length }}</text>
          </view>
          <text class="cm-close" @click="closeComments">✕</text>
        </view>

        <scroll-view class="cm-list" scroll-y :scroll-into-view="cmIntoView" :show-scrollbar="false">
          <view v-for="c in commentViews" :key="c.id" class="cm-item" :class="{ me: c.mine }">
            <view class="cm-avatar" :style="c.avatarUrl ? null : { background: c.avatarBg }">
              <image v-if="c.avatarUrl" class="cm-avatar-img" :src="c.avatarUrl" mode="aspectFill" />
              <text v-else>{{ c.avatarChar }}</text>
            </view>
            <view class="cm-body">
              <view class="cm-meta">
                <text class="cm-name">{{ c.name }}</text>
                <text class="cm-time">{{ c.time }}</text>
                <text class="cm-quote-btn" @click.stop="quoteComment(c)">引用</text>
              </view>
              <view class="cm-bubble">
                <view v-if="c.quoteName" class="cm-quote">
                  <text class="cm-quote-name">引用 {{ c.quoteName }}</text>
                  <view class="cm-quote-body" v-html="c.quoteHtml"></view>
                </view>
                <view v-if="c.html" class="cm-rich" v-html="c.html" @click="onRichClick($event, c.html)"></view>
                <!-- 评论图片（PC 端粘贴的截图存 imageUrls 字段，与正文分开） -->
                <view v-if="c.images.length" class="cm-imgs">
                  <image
                    v-for="(u, i) in c.images"
                    :key="'cm-img-' + i"
                    class="cm-img"
                    :class="{ 'cm-img-single': c.images.length === 1 }"
                    :mode="c.images.length === 1 ? 'aspectFit' : 'aspectFill'"
                    :src="u"
                    @click.stop="openPreview(u, c.images)"
                  />
                </view>
              </view>
            </view>
          </view>
          <view v-if="!commentViews.length" class="cm-nil">还没有评论，来说一句吧</view>
          <view id="cm-bottom-anchor" class="cm-anchor" />
        </scroll-view>

        <view class="cm-composer-wrap">
          <!-- @ 提及候选 -->
          <view v-if="mentionOpen" class="cm-mention">
            <view class="cm-mention-head">
              <text class="cm-mention-hint">{{
                mentionQuery ? '筛选：' + mentionQuery : '输入姓名可筛选同事'
              }}</text>
              <text class="cm-mention-close pressable" @click="closeMention">✕</text>
            </view>
            <view v-if="!mentionList.length" class="cm-mention-empty">无匹配同事</view>
            <scroll-view v-else scroll-y class="cm-mention-list">
              <view
                v-for="u in mentionList"
                :key="u.userId"
                class="cm-mention-item"
                @click="pickMention(u)"
              >
                <text class="cm-mention-name">{{ u.nickName || u.userName }}</text>
                <text v-if="u.deptName" class="cm-mention-dept">{{ u.deptName }}</text>
              </view>
            </scroll-view>
          </view>

          <!-- 引用草稿 -->
          <view v-if="quoteTarget" class="cm-quote-draft">
            <view class="cm-quote-draft-main">
              <text class="cm-quote-draft-label">引用 {{ quoteTarget.name }}</text>
              <text class="cm-quote-draft-text">{{ quoteTarget.text }}</text>
            </view>
            <text class="cm-quote-draft-clear" @click="clearQuote">✕</text>
          </view>

          <!-- 待发图片（与 PC 端 Ctrl+V 粘贴截图等价） -->
          <view v-if="pendingImages.length || uploadingImg" class="cm-pending">
            <view v-for="(img, i) in pendingImages" :key="'pend-' + i" class="cm-pending-item">
              <image class="cm-pending-img" :src="img.url" mode="aspectFill" @click="previewPendingImage(i)" />
              <view class="cm-pending-del" @click.stop="removeCommentImage(i)"><text class="cm-pending-x">×</text></view>
            </view>
            <view v-if="uploadingImg" class="cm-pending-item cm-pending-wait">
              <text class="cm-pending-tip">上传中</text>
            </view>
          </view>

          <view class="cm-composer">
            <view class="cm-img-btn pressable" @click="pickCommentImage">
              <svg
                class="cm-img-ic"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
                <circle cx="8.6" cy="9.8" r="1.5" />
                <path d="M4.2 17.6l4.4-4.1 3.1 2.9 3.3-3.3 4.8 4.5" />
              </svg>
            </view>
            <text class="cm-at-btn pressable" @click="openMention">@</text>
            <textarea
              class="cm-input"
              :value="commentText"
              :focus="commentFocus"
              placeholder="写评论，@ 提及同事"
              :auto-height="false"
              confirm-type="send"
              @input="onCommentInput"
              @confirm="sendComment"
              @blur="commentFocus = false"
            />
            <view class="cm-send pressable" :class="{ off: !canSendComment }" @click="sendComment">
              {{ commenting ? '…' : '发送' }}
            </view>
          </view>
        </view>
      </view>

      <view v-show="activeTab === '操作记录'" class="panel">
        <view v-for="log in logViews" :key="log.id" class="log">
          <view class="log-rail">
            <view class="log-dot" />
            <view class="log-line" />
          </view>
          <view class="log-body">
            <text class="log-time">{{ log.time }}</text>
            <text class="log-main">{{ log.main }}</text>
            <text v-if="log.delayDate" class="log-delay-date">{{ log.delayDate }}</text>
            <view v-if="log.remark" class="log-remark">
              <text class="log-remark-label">留言</text>
              <view
                v-if="log.remarkIsHtml"
                class="log-remark-body"
                v-html="log.remarkHtml"
                @click="onRichClick($event, log.remarkHtml)"
              ></view>
              <text v-else class="log-remark-text">{{ log.remark }}</text>
            </view>
          </view>
        </view>
        <view v-if="!logViews.length" class="nil">还没有记录</view>
      </view>

      <!-- 图片查看器（微信风格：黑底 / 单击关闭 / 左右切换 / 页码） -->
      <view v-if="previewVisible" class="pv" @click="closePreview">
        <swiper
          class="pv-swiper"
          :current="previewIndex"
          :circular="previewUrls.length > 1"
          @change="onPvChange"
        >
          <swiper-item v-for="(u, i) in previewUrls" :key="i" class="pv-item">
            <image class="pv-img" :src="u" mode="aspectFit" />
          </swiper-item>
        </swiper>
        <view v-if="previewUrls.length > 1" class="pv-index">{{ previewIndex + 1 }} / {{ previewUrls.length }}</view>
        <view class="pv-close" @click.stop="closePreview">✕</view>
      </view>

      <view class="dock">
        <scroll-view scroll-x class="dock-scroll" :show-scrollbar="false" enable-flex>
          <view class="dock-inner">
            <view v-if="canRespond" class="dock-btn main" @click="doRespond">响应</view>
            <view v-if="canProcess" class="dock-btn main" @click="goProcess">处理</view>
            <view v-if="canWithdraw" class="dock-btn danger" @click="doWithdraw">撤回</view>
            <view v-if="canReapply" class="dock-btn warn" @click="goReapply">再处理</view>
            <view v-if="canClose" class="dock-btn success" @click="doClose">关闭</view>
            <view v-if="canDelayApply" class="dock-btn" @click="goDelay">申请延期</view>
            <view v-if="canReviewDelay" class="dock-btn main" @click="goDelayReview('approve')">同意延期</view>
            <view v-if="canReviewDelay" class="dock-btn danger" @click="goDelayReview('reject')">驳回延期</view>
            <view v-if="canAssignRecipient" class="dock-btn" @click="goChangeRecipient">改处理人</view>
            <view v-if="canReassignDept" class="dock-btn" @click="goReassign">改部门</view>
            <view v-if="canApplyReassignDept" class="dock-btn" @click="goReassignApply">申请改部门</view>
            <view v-if="canComplaintAudit" class="dock-btn warn" @click="goComplaint">客诉审核</view>
            <view v-if="canSubmitSalesComplete" class="dock-btn main" @click="doSubDeptAuditPass">审核通过</view>
            <view v-if="canSubmitSalesComplete" class="dock-btn danger" @click="goSalesTechAudit('reject')">审核驳回</view>
            <view v-if="canReviewSalesTech" class="dock-btn main" @click="goSalesTechAudit('approve')">审核通过</view>
            <view v-if="canReviewSalesTech" class="dock-btn danger" @click="goSalesTechAudit('reject')">审核驳回</view>
            <view v-if="canResubmitSalesTech" class="dock-btn warn" @click="goSalesResubmit">修改重提</view>
          </view>
        </scroll-view>
      </view>
    </view>
    <view v-else class="pm-empty">{{ loading ? '加载中' : '未找到反馈' }}</view>
  </view>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { getUserId, getAccount, getIsDeptLeader, getIsFirstContact, getBaseURL } from '@/utils/auth.js'
import {
  getProcessFeedbackContext,
  getProductFeedbackById,
  getFeedbackComments,
  addFeedbackComment,
  markProcessResponded,
  closeProductFeedbackList,
  withdrawProductFeedbackList,
  submitSalesSubDeptToTechAudit
} from '@/api/after-sales.js'
import { listDept, listUser } from '@/api/system.js'
import {
  resolveFeedbackWorkflowDisplay,
  formatHandlerPair,
  canRespondFeedbackRow,
  isFeedbackProcessCompleted,
  isAfterSalesProcessOpen
} from '@/utils/feedbackWorkflow.js'
import { getUrgencyLabel, formatDateOnly } from '@/utils/urgencyDisplay.js'
import { delayDateLabelForLog, splitFeedbackLogContent } from '@/utils/feedbackLogDisplay.js'
import { afterSalesExtFields, hasAfterSalesExtData, deserializeAfterSalesExt } from '@/utils/afterSalesExt.js'
import { FEEDBACK_WORKFLOW_STATUS } from '@/constants/feedbackWorkflow.js'
import { extractArray, normalizeDeptList, normalizeUserList } from '@/utils/apiResponse.js'
import { fixRichTextImageUrls, extractImageSrcs, escapeHtml } from '@/utils/richText.js'
import { uploadImage } from '@/api/common.js'
import { resolveUploadUrl, extractUploadPath } from '@/utils/uploadUrl.js'
import { goHome, goFeedbackList, isEntryPage as checkEntryPage } from '@/utils/nav.js'

const id = ref('')
const isEntryPage = ref(false)
const loading = ref(false)
const fb = ref(null)
const processList = ref([])
const logs = ref([])
const comments = ref([])
const activeTab = ref('问题描述')
const tabs = ['问题描述', '处理要求', '操作记录']
const commentText = ref('')
const commenting = ref(false)
/** 待发评论图片：[{ url: 可访问地址(预览), path: /uploads/xxx(提交) }]，与 PC 端 imageUrls 对齐 */
const pendingImages = ref([])
const uploadingImg = ref(false)
const statusLabel = ref('-')
const statusTone = ref('')
const statusKey = ref('')

const TECH_SERVICE_DEPT_ID = 288

const uid = computed(() => Number(getUserId()))
/** 登录账号：后端 create_by / Create_by 存的是账号（不是 userId、不是昵称） */
const account = computed(() => String(getAccount() || '').trim())
const baseURL = getBaseURL()

const urgencyLabel = computed(() => getUrgencyLabel(fb.value && fb.value.urgencyLevel))
const handler = computed(() => formatHandlerPair(fb.value))
const serial = computed(() => {
  const v = String((fb.value && (fb.value.serialNumber || fb.value.id)) || '')
  return '#' + v.replace(/^#/, '')
})
const problemHtml = computed(() => fixRichTextImageUrls(fb.value && fb.value.problemDescription, baseURL))
const demandHtml = computed(() => fixRichTextImageUrls(fb.value && fb.value.demand, baseURL))
const showExt = computed(() => {
  return fb.value && fb.value.abnormalType === '售后' && hasAfterSalesExtData(fb.value.afterSalesExt)
})
const extView = computed(() => {
  const ext = (fb.value && fb.value.afterSalesExt) || {}
  deserializeAfterSalesExt(ext)
  return afterSalesExtFields.map((f) => {
    let value = '-'
    if (f.type === 'datetimerange') {
      value = (ext.occurrenceStartTime || '-') + ' ~ ' + (ext.occurrenceEndTime || '-')
    } else if (ext[f.prop] != null && ext[f.prop] !== '') {
      value = String(ext[f.prop])
    }
    return { label: f.label, value }
  })
})

/* —— 富文本判定 & 渲染：内容含标签按 HTML 渲染，否则按纯文本 —— */
function isHtml(s) {
  return /<[a-z!/][\s\S]*>/i.test(String(s || ''))
}
function rich(html) {
  return fixRichTextImageUrls(html, baseURL)
}

const AVATAR_COLORS = ['#0E5F3B', '#B8744A', '#3F6CB0', '#C2872A', '#8E5BA6', '#3D805E', '#C0504D', '#4A7C8C']

function avatarChar(name) {
  const s = String(name || '用').trim()
  return s ? s.charAt(0).toUpperCase() : '用'
}
function avatarColor(name) {
  const s = String(name || '')
  let hash = 0
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

/** 评论内容渲染：富文本原样；纯文本转义后换行 + 高亮 @昵称 */
function renderCommentContent(content) {
  const raw = String(content || '')
  if (isHtml(raw)) return rich(raw)
  return escapeHtml(raw)
    .replace(/\n/g, '<br/>')
    .replace(/@([^\s@<]+)/g, '<span class="cm-at">@$1</span>')
}

/** 解析引用格式：「引用 昵称」\n原文\n\n回复（与 PC parseQuotedContent 一致） */
function parseQuotedContent(text) {
  const raw = String(text || '')
  const m = raw.match(/^「引用\s+(.+?)」\n([\s\S]*?)(?:\n\n([\s\S]*))?$/)
  if (!m) return { quoteName: '', quoteBody: '', body: raw }
  return { quoteName: m[1] || '', quoteBody: m[2] || '', body: m[3] || '' }
}

/** 评论图片：后端存 /uploads/xxx 或 ImageUrlsJson，转成当前环境绝对地址 */
function commentImages(c) {
  let raw = (c && (c.imageUrls || c.ImageUrls)) || []
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch (e) {
      raw = []
    }
  }
  if ((!raw || !raw.length) && c && (c.imageUrlsJson || c.ImageUrlsJson)) {
    try {
      raw = JSON.parse(c.imageUrlsJson || c.ImageUrlsJson)
    } catch (e) {
      raw = []
    }
  }
  if (!Array.isArray(raw)) return []
  return raw.map((u) => resolveUploadUrl(u, baseURL)).filter(Boolean)
}

const commentViews = computed(() =>
  (comments.value || []).map((c) => {
    // PC 端评论人字段是 createNickName / create_by；此前误用 createByNickName 导致显示「用户」
    const name =
      c.createNickName || c.CreateNickName || c.createByNickName || c.create_by || c.Create_by || '用户'
    const parts = parseQuotedContent(c.content)
    const avatarRaw = c.createAvatar || c.CreateAvatar || ''
    return {
      id: c.id,
      name,
      avatarChar: avatarChar(name),
      avatarBg: avatarColor(name),
      avatarUrl: avatarRaw ? resolveUploadUrl(avatarRaw, baseURL) : '',
      time: c.create_time || c.createTime || '',
      mine: isMine(c),
      images: commentImages(c),
      quoteName: parts.quoteName,
      quoteHtml: parts.quoteBody ? renderCommentContent(parts.quoteBody) : '',
      html: parts.quoteName ? renderCommentContent(parts.body) : renderCommentContent(c.content),
      rawText: parts.body || parts.quoteBody || String(c.content || '')
    }
  })
)

/* —— 悬浮评论浮层 —— */
const showComments = ref(false)
const cmIntoView = ref('')

function openComments() {
  showComments.value = true
  nextTick(() => {
    cmIntoView.value = 'cm-bottom-anchor'
  })
}
function closeComments() {
  showComments.value = false
  cmIntoView.value = ''
  mentionOpen.value = false
}

/* —— @ 提及（与 PC 一致：输入 @ 弹出成员，选中插入 @昵称，提交带 mentionUserIds） —— */
const mentionUsers = ref([])
const mentionLoaded = ref(false)
const mentionOpen = ref(false)
const mentionQuery = ref('')
const mentionStart = ref(-1)
const mentionCursor = ref(-1)
const mentionUserIds = ref([])
/** 评论框最近一次已知的光标位置（点 @ 按钮时用它决定插入点） */
const commentCursor = ref(-1)
/** 评论框聚焦状态（非 H5 端用 focus 属性兜底） */
const commentFocus = ref(false)

const mentionList = computed(() => {
  const list = (mentionUsers.value || []).filter((u) => {
    const uid = String(u.userId || '')
    return !!uid
  })
  const q = String(mentionQuery.value || '').toLowerCase()
  if (!q) return list.slice(0, 30)
  return list
    .filter((u) => String(u.nickName || u.userName || '').toLowerCase().includes(q))
    .slice(0, 30)
})

async function ensureMentionUsers() {
  if (mentionLoaded.value) return
  try {
    const res = await listUser({ pageNum: 1, pageSize: 500, status: '0', delFlag: '0' })
    mentionUsers.value = normalizeUserList(res)
    mentionLoaded.value = true
  } catch (e) {
    /* 拉取失败则候选为空 */
  }
}

function onCommentInput(e) {
  const val = (e && e.detail && e.detail.value) || ''
  commentText.value = val
  const cursor = e && e.detail && e.detail.cursor != null ? e.detail.cursor : val.length
  commentCursor.value = cursor
  const before = val.slice(0, cursor)
  const at = before.lastIndexOf('@')
  if (at < 0) {
    mentionOpen.value = false
    return
  }
  const seg = before.slice(at + 1)
  if (/[\s@]/.test(seg)) {
    mentionOpen.value = false
    return
  }
  mentionStart.value = at
  mentionCursor.value = cursor
  mentionQuery.value = seg
  mentionOpen.value = true
  ensureMentionUsers()
}

/** 找到评论框的原生 textarea（仅 H5 拿得到） */
function findCommentInput() {
  // #ifdef H5
  try {
    return (
      document.querySelector('.cm-input textarea') ||
      document.querySelector('.cm-composer textarea')
    )
  } catch (e) {
    return null
  }
  // #endif
  // #ifndef H5
  return null
  // #endif
}

/**
 * 写入评论内容并把光标定位到指定位置。
 *
 * ⚠️ 关键：评论框是「受控」的（`:value` + `@input` 手动同步），程序化改 `commentText`
 * 不一定能刷到界面上的 textarea，所以 H5 下**同时直接写原生 textarea**；
 * 并且聚焦要**同步**执行（`await nextTick()` 之后再 focus 会丢掉用户手势，iOS 键盘不弹）。
 * 写完在下一帧和 260ms 各兜一次：若被框架重渲染覆盖就重写；用户已继续输入则不动。
 */
function applyCommentText(text, caret) {
  const next = String(text == null ? '' : text)
  const at = Math.max(0, Math.min(Number(caret) || 0, next.length))
  commentText.value = next

  // #ifdef H5
  const el0 = findCommentInput()
  if (el0) {
    try {
      if (el0.value !== next) el0.value = next
      el0.focus()
      if (el0.setSelectionRange) el0.setSelectionRange(at, at)
      commentCursor.value = at
    } catch (e) {
      /* 忽略 */
    }
    const fix = () => {
      if (commentText.value !== next) return // 用户已继续输入，不要回写
      try {
        const el = findCommentInput()
        if (!el) return
        if (el.value !== next) {
          el.value = next
          if (el.setSelectionRange) el.setSelectionRange(at, at)
          commentCursor.value = at
        }
      } catch (e) {
        /* 忽略 */
      }
    }
    nextTick(fix)
    setTimeout(fix, 260)
    return
  }
  // #endif

  commentCursor.value = at
  commentFocus.value = false
  nextTick(() => {
    commentFocus.value = true
  })
}

/**
 * 「@」按钮：把 @ 插入输入框的光标处并聚焦，
 * 之后继续打字即可按姓名筛选候选（与 PC 端「输入 @ 唤起」的体验一致）。
 */
function openMention() {
  ensureMentionUsers()
  const val = String(commentText.value || '')
  let pos = Number(commentCursor.value)
  if (!Number.isFinite(pos) || pos < 0 || pos > val.length) pos = val.length

  // 光标前已经是 @（例如连点两下按钮）→ 只把候选重新唤出，不重复插入
  if (pos > 0 && val.charAt(pos - 1) === '@') {
    mentionStart.value = pos - 1
    mentionCursor.value = pos
    mentionQuery.value = ''
    mentionOpen.value = true
    applyCommentText(val, pos)
    return
  }

  const next = pos + 1
  mentionStart.value = pos
  mentionCursor.value = next
  mentionQuery.value = ''
  mentionOpen.value = true
  applyCommentText(val.slice(0, pos) + '@' + val.slice(pos), next)
}

/** 关闭候选：若刚插入的 @xxx 还没选人，一并抹掉，避免留下孤立的 @ */
function closeMention() {
  mentionOpen.value = false
  const val = String(commentText.value || '')
  const start = mentionStart.value
  mentionStart.value = -1
  mentionCursor.value = -1
  mentionQuery.value = ''
  if (start >= 0 && start < val.length) {
    const m = val.slice(start).match(/^@[^\s@]*/)
    if (m) {
      applyCommentText(val.slice(0, start) + val.slice(start + m[0].length), start)
    }
  }
}

function pickMention(u) {
  const name = (u && (u.nickName || u.userName)) || ''
  if (!name) return
  const val = String(commentText.value || '')
  const start = mentionStart.value >= 0 ? mentionStart.value : val.length
  const cursor = mentionCursor.value >= 0 ? mentionCursor.value : val.length
  const insert = '@' + name + ' '
  if (u.userId != null && !mentionUserIds.value.includes(u.userId)) {
    mentionUserIds.value.push(u.userId)
  }
  mentionOpen.value = false
  mentionStart.value = -1
  mentionCursor.value = -1
  mentionQuery.value = ''
  // 选完把光标停在插入内容之后，方便接着打字（不打断输入）
  applyCommentText(val.slice(0, start) + insert + val.slice(cursor), start + insert.length)
}

/** 从文本里回捞 @ 到的成员 ID（与 PC collectMentionIdsFromContent 一致） */
function collectMentionIds(text) {
  const t = String(text || '')
  const ids = []
  const add = (id) => {
    const n = Number(id)
    if (!Number.isFinite(n) || n <= 0 || ids.includes(n)) return
    ids.push(n)
  }
  const picked = new Set((mentionUserIds.value || []).map((id) => Number(id)))
  const me = Number(getUserId() || 0)
  const byNick = new Map()
  ;(mentionUsers.value || []).forEach((u) => {
    const nick = String(u.nickName || u.userName || '').trim()
    const uid = Number(u.userId)
    if (!nick || !Number.isFinite(uid) || uid <= 0) return
    if (!byNick.has(nick)) byNick.set(nick, [])
    byNick.get(nick).push(uid)
  })
  byNick.forEach((userIds, nick) => {
    if (!t.includes('@' + nick)) return
    if (userIds.length === 1) {
      add(userIds[0])
      return
    }
    const chosen = userIds.filter((id) => picked.has(id))
    if (chosen.length) {
      chosen.forEach(add)
      return
    }
    if (me > 0 && userIds.includes(me)) add(me)
  })
  picked.forEach(add)
  return ids
}

/* —— 引用评论（与 PC 一致：「引用 昵称」+ 原文 + 回复） —— */
const quoteTarget = ref(null)

function quoteComment(c) {
  const text = String((c && c.rawText) || '').trim() || '[图片]'
  quoteTarget.value = {
    name: (c && c.name) || '用户',
    text: text.length > 200 ? text.slice(0, 200) + '…' : text
  }
}
function clearQuote() {
  quoteTarget.value = null
}

const logViews = computed(() =>
  (logs.value || []).map((log) => {
    const parts = splitFeedbackLogContent(log.content)
    return {
      id: log.id,
      time: log.create_time || log.createTime || '',
      main: parts.main,
      delayDate: delayDateLabelForLog(log, logs.value, fb.value),
      remark: parts.remark,
      remarkIsHtml: isHtml(parts.remark),
      remarkHtml: parts.remark ? rich(parts.remark) : ''
    }
  })
)

/** 把相对图片地址补成绝对地址（H5），保证 previewImage 的 current 能对上列表 */
function toAbsUrl(u) {
  const s = String(u || '')
  if (!s || /^(https?:|data:|blob:)/i.test(s)) return s
  // #ifdef H5
  try {
    return new URL(s, window.location.origin).href
  } catch (e) {
    return s
  }
  // #endif
  // #ifndef H5
  return s
  // #endif
}

/** 图片查看器（微信风格：黑底全屏 / 单击关闭 / 左右切换 / 页码） */
const previewVisible = ref(false)
const previewUrls = ref([])
const previewIndex = ref(0)

/**
 * 打开图片查看器。
 * @param {string} src 当前图
 * @param {string[]} [urls] 指定浏览列表（如某条评论的多张图）；不传则回落到「页面内所有图片」
 */
function openPreview(src, urls) {
  const s = String(src || '')
  if (!s) return
  const given = Array.isArray(urls) ? urls.filter(Boolean) : []
  let list = given.length ? given : [s]
  if (!given.length) {
    // #ifdef H5
    try {
      const all = Array.prototype.slice
        .call(document.querySelectorAll(PAGE_SEL + ' img, ' + PAGE_SEL + ' uni-image img'))
        .map((i) => i.src)
        .filter(Boolean)
      if (all.length) list = all
    } catch (e) {}
    // #endif
  }
  previewUrls.value = list
  previewIndex.value = Math.max(0, list.indexOf(s))
  previewVisible.value = true
}
function closePreview() {
  previewVisible.value = false
}
function onPvChange(e) {
  previewIndex.value = (e && e.detail && e.detail.current) || 0
}

/** 点富文本里的图片 → 打开查看器（非 H5 兜底；H5 走下方原生事件委托） */
function onRichClick(e, html) {
  const target = (e && (e.target || (e.detail && e.detail.target))) || null
  const tag = target ? String(target.tagName || target.nodeName || '').toUpperCase() : ''
  if (tag !== 'IMG') return
  openPreview(toAbsUrl(target.src || (target.getAttribute && target.getAttribute('src'))))
}

/* —— H5：v-html 内部节点不会冒泡到 uni 的 @click，改用原生事件委托做图片预览 —— */
// #ifdef H5
const PAGE_SEL = '.detail-page'
let boundPreviewEl = null

function onPageClickCapture(e) {
  const t = e && e.target
  const tag = t ? String(t.tagName || t.nodeName || '').toUpperCase() : ''
  if (tag !== 'IMG') return
  // 查看器内部的点击由查看器自己处理（单击关闭），不要重复打开
  if (t.closest && t.closest('.pv')) return
  // 评论图片 / 待发图片是 uni <image>，用 @click 精确指定浏览列表，这里不再重复处理
  if (t.closest && (t.closest('.cm-imgs') || t.closest('.cm-pending'))) return
  openPreview(t.src || (t.getAttribute && t.getAttribute('src')))
}

function bindPagePreview() {
  const el = document.querySelector(PAGE_SEL)
  if (!el || el === boundPreviewEl) return
  unbindPagePreview()
  el.addEventListener('click', onPageClickCapture, false)
  boundPreviewEl = el
}

function unbindPagePreview() {
  if (boundPreviewEl) {
    boundPreviewEl.removeEventListener('click', onPageClickCapture, false)
    boundPreviewEl = null
  }
}
// #endif

/** 自己的评论靠右(聊天气泡)：评论 Create_by 也是登录账号，账号优先、userId 兜底 */
function isMine(c) {
  const by = String(c.create_by || c.Create_by || c.createBy || '')
  if (!by) return false
  const acc = String(getAccount() || '')
  if (acc && by === acc) return true
  const uid = String(getUserId() || '')
  return !!uid && by === uid
}

/* —— 权限：与 PC 端 FeedbackDetailsTabDialog 对齐 —— */
const isCompleted = computed(() => isFeedbackProcessCompleted(processList.value))
const openProcess = computed(() => (processList.value || []).find((p) => isAfterSalesProcessOpen(p)) || null)

/** 是否反馈创建人（create_by === 登录账号） */
const isCreator = computed(() => {
  const f = fb.value
  if (!f || !account.value) return false
  const creator = String(f.createBy ?? f.create_by ?? '').trim()
  return creator !== '' && creator === account.value
})

/** 当前处理人 / 干预人（PC 用 open.recipientId） */
const isRecipientOrIv = computed(() => {
  const u = uid.value
  if (!u) return false
  const f = fb.value || {}
  const iv = f.interventionPersonnelId != null ? Number(f.interventionPersonnelId) : null
  const op = openProcess.value
  const recipientId = op ? Number(op.recipientId ?? op.recipient_id) : NaN
  return (Number.isFinite(recipientId) && recipientId === u) || (iv != null && u === iv)
})

/* 部门负责人 / 第一接口人映射（判定「本部门负责人」身份用） */
const deptLeaderByDeptId = ref({})
const deptFirstContactByDeptId = ref({})
const supplyChainDeptId = ref(null)
const deptsLoaded = ref(false)

function scopeDeptId(f) {
  if (!f) return null
  if (f.deptId != null && f.deptId !== '' && Number(f.deptId) > 0) return Number(f.deptId)
  const u = f.theFirstHandlerUser || f.TheFirstHandlerUser
  if (u && u.deptId != null && Number(u.deptId) > 0) return Number(u.deptId)
  return null
}

function parseDeptLeaderUserIds(leaderField) {
  if (leaderField == null || leaderField === '') return []
  return String(leaderField)
    .split(/[,，]/)
    .map((s) => Number(String(s).trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
}

async function loadDeptRoleMap() {
  if (deptsLoaded.value) return
  try {
    const res = await listDept({ queryDeptAllName: true })
    const rows = normalizeDeptList(res)
    const lm = {}
    const fm = {}
    rows.forEach((d) => {
      lm[String(d.deptId)] = d.leader != null && d.leader !== '' ? d.leader : null
      const fc = d.firstContactUserId
      fm[String(d.deptId)] = fc != null && fc !== '' && Number(fc) > 0 ? Number(fc) : null
    })
    deptLeaderByDeptId.value = lm
    deptFirstContactByDeptId.value = fm
    const supply = rows.find((d) => String(d.deptName || '').includes('供应链'))
    supplyChainDeptId.value = supply ? Number(supply.deptId) : null
    deptsLoaded.value = true
  } catch (e) {
    /* 部门数据拉取失败不阻塞详情 */
  }
}

function isUserExactDeptLeaderForFeedback(f, deptId) {
  if (!deptId || !uid.value) return false
  return parseDeptLeaderUserIds(deptLeaderByDeptId.value[String(deptId)]).includes(uid.value)
}

function isDeptAuditorForDeptId(deptId) {
  const u = uid.value
  if (!u || !deptId) return false
  const leaderIds = parseDeptLeaderUserIds(deptLeaderByDeptId.value[String(deptId)])
  const fcRaw = deptFirstContactByDeptId.value[String(deptId)]
  const fcId = fcRaw != null && fcRaw !== '' ? Number(fcRaw) : null
  if (leaderIds.includes(u)) return true
  if (fcId != null && u === fcId) return true
  return false
}

function isTechServiceAuditorUser() {
  return isDeptAuditorForDeptId(TECH_SERVICE_DEPT_ID)
}

function isSupplyChainAuditorUser() {
  return supplyChainDeptId.value ? isDeptAuditorForDeptId(supplyChainDeptId.value) : false
}

const isDeliveryAbnormal = computed(() => String(fb.value?.abnormalType ?? fb.value?.AbnormalType ?? '').trim() === '交货')

/** getInfo 是否标记为部门负责人/第一接口人；后端未返回时不做限制，避免按钮全部消失 */
function hasDeptRole() {
  const a = getIsDeptLeader()
  const b = getIsFirstContact()
  if (a === '' && b === '') return true
  return a === '1' || b === '1'
}

/** 是否对当前处理部门具备操作权（处理人 / 本部门负责人 / 本部门第一接口人） */
const canOperateDeptWorkflow = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (isCompleted.value) return false
  const u = uid.value
  if (!u) return false
  if (u === Number(f.theFirstHandlerId)) return true
  const did = scopeDeptId(f)
  if (did == null) return false
  if (parseDeptLeaderUserIds(deptLeaderByDeptId.value[String(did)]).includes(u)) return true
  const fid = deptFirstContactByDeptId.value[String(did)]
  if (fid != null && u === fid) return true
  return false
})

const isComplaintPending = computed(() => statusKey.value === FEEDBACK_WORKFLOW_STATUS.COMPLAINT_PENDING_AUDIT)

const techServiceAuditStatus = computed(() =>
  Number(fb.value?.techServiceAuditStatus ?? fb.value?.TechServiceAuditStatus ?? 0)
)
const isSalesTechPendingSubDept = computed(() =>
  statusKey.value === FEEDBACK_WORKFLOW_STATUS.SALES_TECH_PENDING_SUBDEPT_COMPLETE ||
  techServiceAuditStatus.value === 4
)
const isSalesTechPendingAudit = computed(() =>
  statusKey.value === FEEDBACK_WORKFLOW_STATUS.SALES_TECH_PENDING_AUDIT || techServiceAuditStatus.value === 1
)
const isSalesTechRejected = computed(() =>
  statusKey.value === FEEDBACK_WORKFLOW_STATUS.SALES_TECH_REJECTED || techServiceAuditStatus.value === 3
)

const canSubmitSalesComplete = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (!isSalesTechPendingSubDept.value) return false
  if (f.canSubmitSalesSubDeptToTechAudit === true || f.CanSubmitSalesSubDeptToTechAudit === true) return true
  const did = scopeDeptId(f)
  return isUserExactDeptLeaderForFeedback(f, did)
})

const usesSupplyChainLeaderAudit = computed(() => {
  if (!isSalesTechPendingAudit.value) return false
  const t = String(fb.value?.abnormalType ?? fb.value?.AbnormalType ?? '').trim()
  return t === '交货'
})

const canReviewSalesTech = computed(() => {
  const f = fb.value
  if (!f || f.isClose) return false
  if (!isSalesTechPendingAudit.value) return false
  if (usesSupplyChainLeaderAudit.value) return isSupplyChainAuditorUser()
  return isTechServiceAuditorUser()
})

const canResubmitSalesTech = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (!isSalesTechRejected.value) return false
  return isCreator.value
})

const salesTechBlocksNormalWorkflow = computed(
  () =>
    isSalesTechPendingSubDept.value || isSalesTechPendingAudit.value || isSalesTechRejected.value
)

const canRespond = computed(() => {
  if (salesTechBlocksNormalWorkflow.value || isComplaintPending.value) return false
  return canRespondFeedbackRow({ feedback: fb.value, processList: processList.value }, uid.value)
})
const canProcess = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (salesTechBlocksNormalWorkflow.value || isComplaintPending.value) return false
  if (!openProcess.value) return false
  return isRecipientOrIv.value
})
const canWithdraw = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (!isCreator.value) return false
  return !isCompleted.value
})
const canClose = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (!isCreator.value) return false
  return isCompleted.value
})
const canReapply = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (!isCreator.value) return false
  return isCompleted.value
})
/** 申请延期：与 PC canApplyDelay 一致——须存在未完结处理单，且为接收人或干预人；预审/客诉待审阶段不展示 */
const canDelayApply = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (isCompleted.value) return false
  if (Number(f.delayApplyStatus || 0) === 1) return false
  if (
    isComplaintPending.value ||
    isSalesTechPendingSubDept.value ||
    isSalesTechPendingAudit.value ||
    isSalesTechRejected.value
  ) {
    return false
  }
  const op = openProcess.value
  if (!op) return false
  const u = uid.value
  if (!u) return false
  const iv = f.interventionPersonnelId != null ? Number(f.interventionPersonnelId) : null
  const recipientId = Number(op.recipientId ?? op.recipient_id)
  return recipientId === u || (iv != null && u === iv)
})
/** 创建人：有延期待审批时可同意 / 驳回（与 PC canReviewDelay 一致） */
const canReviewDelay = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (isCompleted.value) return false
  if (Number(f.delayApplyStatus || 0) !== 1) return false
  return isCreator.value
})
const canAssignRecipient = computed(() => {
  const f = fb.value
  if (!f || f.isClose || f.isWithdrawn) return false
  if (!hasDeptRole()) return false
  if (
    isComplaintPending.value ||
    isSalesTechPendingSubDept.value ||
    isSalesTechPendingAudit.value ||
    isSalesTechRejected.value
  ) {
    return false
  }
  if (Number(f.complaintAuditStatus ?? f.ComplaintAuditStatus ?? 0) === 3) return false
  return canOperateDeptWorkflow.value
})
const canReassignDept = computed(() => {
  const f = fb.value
  if (f?.canUserDirectReassignDept === true || f?.CanUserDirectReassignDept === true) return true
  if (!canAssignRecipient.value) return false
  const restricted =
    f?.requiresTechServiceLeaderForReassign === true || f?.RequiresTechServiceLeaderForReassign === true
  if (restricted) return false
  return true
})
const canApplyReassignDept = computed(() => {
  if (!canAssignRecipient.value) return false
  const f = fb.value
  return f?.canUserApplyReassignDept === true || f?.CanUserApplyReassignDept === true
})
const canComplaintAudit = computed(() => {
  const f = fb.value
  if (!f || f.isClose) return false
  if (!isComplaintPending.value) return false
  return canOperateDeptWorkflow.value
})

async function load() {
  if (!id.value) return
  loading.value = true
  try {
    const [res, detailRes] = await Promise.all([
      getProcessFeedbackContext(id.value),
      getProductFeedbackById(id.value).catch(() => null)
    ])
    const data = res.data || {}
    fb.value = data.feedback || data
    const detail = detailRes && (detailRes.data || detailRes)
    if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
      fb.value = {
        ...fb.value,
        techServiceAuditStatus:
          detail.techServiceAuditStatus ?? detail.TechServiceAuditStatus ?? fb.value.techServiceAuditStatus,
        canSubmitSalesSubDeptToTechAudit:
          detail.canSubmitSalesSubDeptToTechAudit ?? detail.CanSubmitSalesSubDeptToTechAudit,
        canCombinedCompleteAndTechAudit:
          detail.canCombinedCompleteAndTechAudit ?? detail.CanCombinedCompleteAndTechAudit,
        requiresTechServiceLeaderForReassign:
          detail.requiresTechServiceLeaderForReassign ?? detail.RequiresTechServiceLeaderForReassign,
        canUserDirectReassignDept:
          detail.canUserDirectReassignDept ?? detail.CanUserDirectReassignDept,
        canUserApplyReassignDept:
          detail.canUserApplyReassignDept ?? detail.CanUserApplyReassignDept,
        pendingReassignApplyDeptId:
          detail.pendingReassignApplyDeptId ?? detail.PendingReassignApplyDeptId,
        pendingReassignApplyDeptName:
          detail.pendingReassignApplyDeptName ?? detail.PendingReassignApplyDeptName
      }
    }
    processList.value = data.processList || []
    logs.value = data.operationLogs || data.logs || []
    const display = resolveFeedbackWorkflowDisplay({
      feedback: fb.value,
      processList: processList.value,
      workflowStatus: data.workflowStatus,
      workflowStatusLabel: data.workflowStatusLabel,
      workflowOverdueType: data.workflowOverdueType
    })
    statusLabel.value = display.label
    statusKey.value = display.status || ''
    statusTone.value = display.overdueType ? 'danger' : ''
    const cRes = await getFeedbackComments(id.value)
    comments.value = extractArray(cRes)
    loadDeptRoleMap()
  } catch (e) {
    uni.showToast({ title: (e && e.message) || '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

/** 可发送：有文字、有引用、或已选图片（与后端「内容或图片至少一项」的校验一致） */
const canSendComment = computed(
  () => !!commentText.value.trim() || !!quoteTarget.value || pendingImages.value.length > 0
)

/** 选择并发评论图片（与 PC 端「Ctrl+V 粘贴截图」等价，移动端走相册/拍照） */
function pickCommentImage() {
  const max = 9
  const remain = max - pendingImages.value.length
  if (remain <= 0) {
    uni.showToast({ title: `最多 ${max} 张图片`, icon: 'none' })
    return
  }
  uni.chooseImage({
    count: remain,
    sizeType: ['compressed'],
    success: (r) => uploadCommentImages(r.tempFilePaths || []),
    fail: (err) => {
      if (err && err.errMsg && !err.errMsg.includes('cancel')) {
        uni.showToast({ title: '选择图片失败', icon: 'none' })
      }
    }
  })
}

async function uploadCommentImages(paths) {
  const list = (paths || []).filter(Boolean)
  if (!list.length) return
  uploadingImg.value = true
  uni.showLoading({ title: '上传中…', mask: true })
  let failed = 0
  try {
    for (const p of list) {
      try {
        const url = await uploadImage(p)
        pendingImages.value.push({ url, path: extractUploadPath(url) })
      } catch (e) {
        failed += 1
      }
    }
  } finally {
    uni.hideLoading()
    uploadingImg.value = false
  }
  if (failed) {
    uni.showToast({ title: `${failed} 张图片上传失败`, icon: 'none' })
  }
}

function removeCommentImage(i) {
  pendingImages.value.splice(i, 1)
}

/** 预览待发图片（按已选列表浏览） */
function previewPendingImage(i) {
  const urls = pendingImages.value.map((x) => x.url)
  openPreview(urls[i], urls)
}

async function sendComment() {
  const body = commentText.value.trim()
  if (!body && !quoteTarget.value && !pendingImages.value.length) return
  if (commenting.value || uploadingImg.value) return
  commenting.value = true
  try {
    const content = quoteTarget.value
      ? `「引用 ${quoteTarget.value.name}」\n${quoteTarget.value.text}\n\n${body}`
      : body
    await addFeedbackComment(id.value, {
      content,
      imageUrls: pendingImages.value.map((x) => x.path),
      mentionUserIds: collectMentionIds(content)
    })
    commentText.value = ''
    quoteTarget.value = null
    pendingImages.value = []
    mentionUserIds.value = []
    mentionOpen.value = false
    const cRes = await getFeedbackComments(id.value)
    comments.value = extractArray(cRes)
  } catch (e) {
    uni.showToast({ title: (e && e.message) || '发送失败', icon: 'none' })
  } finally {
    commenting.value = false
  }
}

async function doRespond() {
  const f = fb.value
  const u = uid.value
  const firstHandlerId = Number(f && f.theFirstHandlerId)
  const firstHandlerName = (f && f.theFirstHandlerUser && f.theFirstHandlerUser.nickName) || '原处理人'
  const msg = u !== firstHandlerId
    ? `响应后，${firstHandlerName}将没有权限处理该反馈并不可转派其他部门，确认响应吗？`
    : '响应后不可转派其他部门请尽快处理，确认响应吗？'
  uni.showModal({
    title: '确认响应',
    content: msg,
    success: async (r) => {
      if (!r.confirm) return
      try {
        await markProcessResponded(id.value)
        uni.showToast({ title: '已响应', icon: 'success' })
        load()
      } catch (e) {
        uni.showToast({ title: (e && e.message) || '失败', icon: 'none' })
      }
    }
  })
}

async function doClose() {
  const serialText = (fb.value && fb.value.serialNumber) || ''
  uni.showModal({
    title: '确认关闭',
    content: `确定要关闭${serialText}的反馈单吗？`,
    success: async (r) => {
      if (!r.confirm) return
      try {
        await closeProductFeedbackList(id.value)
        uni.showToast({ title: '该反馈已关闭', icon: 'success' })
        load()
      } catch (e) {
        uni.showToast({ title: (e && e.message) || '失败', icon: 'none' })
      }
    }
  })
}

async function doWithdraw() {
  const serialText = (fb.value && fb.value.serialNumber) || ''
  uni.showModal({
    title: '确认撤回',
    content: `确定撤回${serialText}吗？撤回后将通知处理人。`,
    success: async (r) => {
      if (!r.confirm) return
      try {
        await withdrawProductFeedbackList(id.value)
        uni.showToast({ title: '已撤回该反馈', icon: 'success' })
        load()
      } catch (e) {
        uni.showToast({ title: (e && e.message) || '失败', icon: 'none' })
      }
    }
  })
}

function goProcess() {
  uni.navigateTo({ url: '/pages/process/process?id=' + id.value })
}
function goReapply() {
  uni.navigateTo({ url: '/pages/reapply/reapply?id=' + id.value })
}
function goChangeRecipient() {
  uni.navigateTo({ url: '/pages/change-recipient/change-recipient?id=' + id.value })
}
function goReassign() {
  const deptId = fb.value?.deptId ?? fb.value?.DeptId
  const preset = fb.value?.pendingReassignApplyDeptId ?? fb.value?.PendingReassignApplyDeptId
  let url = '/pages/reassign-dept/reassign-dept?id=' + id.value
  if (deptId != null && deptId !== '') url += '&deptId=' + deptId
  if (preset != null && preset !== '' && Number(preset) > 0) url += '&presetDeptId=' + preset
  uni.navigateTo({ url })
}
function goReassignApply() {
  const deptId = fb.value?.deptId ?? fb.value?.DeptId
  let url = '/pages/reassign-dept/reassign-dept?id=' + id.value + '&mode=apply'
  if (deptId != null && deptId !== '') url += '&deptId=' + deptId
  uni.navigateTo({ url })
}
function goDelay() {
  uni.navigateTo({ url: '/pages/delay/delay?id=' + id.value })
}
function goDelayReview(mode) {
  uni.navigateTo({ url: '/pages/delay/delay?id=' + id.value + '&mode=' + mode })
}
function goComplaint() {
  uni.navigateTo({ url: '/pages/complaint-audit/complaint-audit?id=' + id.value })
}
function doSubDeptAuditPass() {
  if (!id.value) return
  uni.showModal({
    title: '审核通过',
    content: '通过后进入待处理，反馈内容不可修改。',
    success: (res) => {
      if (!res.confirm) return
      submitSalesSubDeptToTechAudit({ id: Number(id.value) }).then(() => {
        uni.showToast({ title: '审核已通过', icon: 'success' })
        load()
      })
    }
  })
}
function goSalesResubmit() {
  uni.navigateTo({ url: '/pages/sales-tech-edit/sales-tech-edit?id=' + id.value + '&flow=resubmit' })
}
function goSalesTechAudit(mode) {
  uni.navigateTo({ url: '/pages/sales-tech-audit/sales-tech-audit?id=' + id.value + '&mode=' + mode })
}

function refreshEntryPage() {
  isEntryPage.value = checkEntryPage()
}

onLoad((q) => {
  id.value = q.id || q.feedbackId || ''
  refreshEntryPage()
})
onShow(() => {
  refreshEntryPage()
  if (id.value) load()
})

onMounted(() => {
  // #ifdef H5
  nextTick(bindPagePreview)
  // DOM 挂载可能延迟，再兜底一次
  setTimeout(bindPagePreview, 300)
  // #endif
})

onUnmounted(() => {
  // #ifdef H5
  unbindPagePreview()
  // #endif
})
</script>

<style lang="scss" scoped>
@import '@/uni.scss';

.detail-page .content {
  padding: 32rpx 24rpx 180rpx;
}

.entry-nav {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  margin-bottom: 20rpx;
  padding: 18rpx 24rpx;
  border-radius: $pm-radius-lg;
  background: $pm-surface;
  box-shadow: $pm-shadow;
}
.entry-nav-link {
  font-size: 28rpx;
  font-weight: 650;
  color: $pm-primary;
}
.entry-nav-sep {
  font-size: 24rpx;
  color: $pm-muted;
}

/* —— Hero：森林渐变 —— */
.hero {
  position: relative;
  overflow: hidden;
  border-radius: $pm-radius-lg;
  padding: 32rpx;
  margin-bottom: 20rpx;
  background: $pm-grad-hero;
  color: #fff;
  box-shadow: $pm-shadow-lg;
}
.deco {
  position: absolute;
  right: -60rpx;
  top: -70rpx;
  width: 280rpx;
  height: 280rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
}
.hero-top {
  position: relative;
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18rpx;
}
.serial-pill {
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  font-size: 22rpx;
  font-weight: 750;
}
.hero-status {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.94);
  color: $pm-primary-deep;
  font-size: 22rpx;
  font-weight: 800;
}
.hero-status.danger {
  color: $pm-danger;
}
.hero-status.warn {
  color: $pm-warn;
}
.hero-title {
  position: relative;
  display: block;
  font-size: 40rpx;
  font-weight: 800;
  color: #fff;
  letter-spacing: -0.8rpx;
  margin-bottom: 16rpx;
}
.hero-tags {
  position: relative;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-bottom: 16rpx;
}
.htag {
  margin-right: 10rpx;
  margin-bottom: 8rpx;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.18);
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.95);
  font-weight: 650;
}
.hero-meta {
  position: relative;
}
.hero-sub {
  display: block;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.6;
}

.panel {
  background: $pm-surface;
  border-radius: $pm-radius;
  padding: 28rpx;
  margin-bottom: 20rpx;
  box-shadow: $pm-shadow;
}
.kv {
  display: flex;
  flex-direction: row;
  padding: 14rpx 0;
  border-bottom: 1px solid $pm-line;
}
.kv:last-child {
  border-bottom: none;
}
.k {
  width: 180rpx;
  font-size: 24rpx;
  color: $pm-muted;
  flex-shrink: 0;
}
.v {
  flex: 1;
  font-size: 24rpx;
  color: $pm-text;
  font-weight: 600;
}
.tabs-scroll {
  width: 100%;
  white-space: nowrap;
  margin-bottom: 16rpx;
}
.tabs {
  display: inline-flex;
  flex-direction: row;
  padding: 6rpx;
  background: $pm-surface;
  border-radius: 999rpx;
  box-shadow: $pm-shadow;
}
.tab {
  padding: 16rpx 28rpx;
  font-size: 24rpx;
  color: $pm-muted;
  font-weight: 650;
  border-radius: 999rpx;
}
.tab.active {
  background: $pm-primary;
  color: #fff;
  font-weight: 800;
}
.body {
  white-space: pre-wrap;
  font-size: 28rpx;
  line-height: 1.7;
  color: $pm-text;
  min-height: 160rpx;
}
.rich-body {
  white-space: normal;
}

/* 注：富文本（v-html）里 <p> / <img> / @高亮 的样式在 styles/richtext.scss。
   写在这里一律无效 —— v-html 节点没有 data-v 属性，而本页每个 style 块
   都会被构建成 scoped（含下面那个不带 scoped 的块），详见 richtext.scss 文件头。 */

/* —— 悬浮评论入口（FAB） —— */
.fab {
  position: fixed;
  right: 32rpx;
  bottom: calc(140rpx + constant(safe-area-inset-bottom));
  bottom: calc(140rpx + env(safe-area-inset-bottom));
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: $pm-grad-brand;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16rpx 32rpx -8rpx rgba(14, 95, 59, 0.5);
  z-index: 60;
}
.fab-ic {
  width: 46rpx;
  height: 46rpx;
}
.fab-badge {
  position: absolute;
  top: -6rpx;
  right: -6rpx;
  min-width: 34rpx;
  height: 34rpx;
  line-height: 34rpx;
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: $pm-copper;
  color: #fff;
  font-size: 20rpx;
  font-weight: 800;
  text-align: center;
  box-sizing: border-box;
  border: 3rpx solid $pm-bg;
}

/* —— 评论浮层（底部弹出） —— */
.cm-mask {
  position: fixed;
  inset: 0;
  background: rgba(20, 30, 24, 0.45);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.26s ease, visibility 0.26s ease;
  z-index: 70;
}
.cm-mask.show {
  opacity: 1;
  visibility: visible;
}
.cm-sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: 82vh;
  display: flex;
  flex-direction: column;
  background: $pm-bg;
  border-radius: 32rpx 32rpx 0 0;
  transform: translateY(100%);
  transition: transform 0.3s $pm-press-ease;
  z-index: 71;
  box-sizing: border-box;
}
.cm-sheet.show {
  transform: translateY(0);
}
.cm-head {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 32rpx 20rpx;
  border-bottom: 1px solid $pm-line;
}
.cm-head-left {
  display: flex;
  flex-direction: row;
  align-items: center;
}
.cm-title {
  font-size: 32rpx;
  font-weight: 800;
  color: $pm-text;
}
.cm-count {
  margin-left: 12rpx;
  min-width: 36rpx;
  height: 36rpx;
  line-height: 36rpx;
  padding: 0 10rpx;
  border-radius: 999rpx;
  background: $pm-accent;
  color: $pm-primary-deep;
  font-size: 22rpx;
  font-weight: 800;
  text-align: center;
  box-sizing: border-box;
}
.cm-close {
  width: 52rpx;
  height: 52rpx;
  line-height: 52rpx;
  text-align: center;
  border-radius: 50%;
  background: $pm-bg-2;
  color: $pm-text-secondary;
  font-size: 26rpx;
}
.cm-list {
  flex: 1;
  min-height: 0;
  padding: 20rpx 24rpx 0;
  box-sizing: border-box;
}
.cm-item {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: 24rpx;
}
.cm-item.me {
  flex-direction: row-reverse;
}
.cm-avatar {
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  color: #fff;
  font-size: 26rpx;
  font-weight: 800;
  text-align: center;
  line-height: 64rpx;
  overflow: hidden;
}
.cm-avatar-img {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: block;
}
.cm-body {
  flex: 1;
  min-width: 0;
  margin: 0 16rpx;
  display: flex;
  flex-direction: column;
}
.cm-item.me .cm-body {
  align-items: flex-end;
}
.cm-meta {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  margin-bottom: 8rpx;
}
.cm-item.me .cm-meta {
  flex-direction: row-reverse;
}
.cm-name {
  font-size: 24rpx;
  font-weight: 750;
  color: $pm-text;
}
.cm-time {
  font-size: 20rpx;
  color: $pm-muted;
  margin: 0 12rpx;
}
.cm-bubble {
  max-width: 100%;
  padding: 18rpx 24rpx;
  background: $pm-surface;
  border-radius: 6rpx 22rpx 22rpx 22rpx;
  box-shadow: $pm-shadow;
}
.cm-item.me .cm-bubble {
  background: $pm-primary-soft;
  border-radius: 22rpx 6rpx 22rpx 22rpx;
}
.cm-text,
.cm-rich {
  font-size: 27rpx;
  color: $pm-text;
  line-height: 1.55;
  word-break: break-word;
}
.cm-item.me .cm-text,
.cm-item.me .cm-rich {
  color: $pm-text;
}
.cm-nil {
  padding: 60rpx 0;
  text-align: center;
  color: $pm-muted;
  font-size: 24rpx;
}
.cm-anchor {
  height: 8rpx;
}
.cm-composer-wrap {
  position: relative;
  flex-shrink: 0;
  border-top: 1px solid $pm-line;
  background: $pm-surface;
}
.cm-mention {
  position: absolute;
  left: 24rpx;
  right: 24rpx;
  bottom: calc(100% + 8rpx);
  max-height: 420rpx;
  background: $pm-surface;
  border-radius: 20rpx;
  box-shadow: $pm-shadow-lg;
  overflow: hidden;
  z-index: 5;
}
.cm-mention-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 24rpx;
  border-bottom: 1px solid $pm-line;
  background: $pm-bg-2;
}
.cm-mention-hint {
  font-size: 22rpx;
  color: $pm-muted;
}
.cm-mention-close {
  flex-shrink: 0;
  font-size: 24rpx;
  color: $pm-muted;
  padding: 0 10rpx;
}
.cm-mention-list {
  max-height: 420rpx;
}
.cm-mention-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 24rpx;
  border-bottom: 1px solid $pm-line;
}
.cm-mention-item:last-child {
  border-bottom: none;
}
.cm-mention-name {
  font-size: 26rpx;
  font-weight: 700;
  color: $pm-text;
}
.cm-mention-dept {
  font-size: 22rpx;
  color: $pm-muted;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cm-mention-empty {
  padding: 28rpx;
  text-align: center;
  color: $pm-muted;
  font-size: 24rpx;
}
/* —— 评论里的图片（PC 端粘贴的截图存在 imageUrls 字段）—— */
.cm-imgs {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 10rpx;
}
.cm-img {
  width: 176rpx;
  height: 176rpx;
  border-radius: 14rpx;
  background: rgba(20, 30, 24, 0.06);
  /* 气泡过窄时不允许压缩，否则比例失真（放不下就换行） */
  flex-shrink: 0;
}
/* 只有一张时给大图（截图类内容要看得清），点击进查看器看全屏。
   ⚠️ 宽度必须用固定值，不能写 100%：`.cm-item.me .cm-body` 是 align-items:flex-end，
   自己发的评论其 `.cm-bubble` 会「按内容定宽」，此时 100% = 文字那一丁点宽度，
   图片会被压成竖条（配合固定高度 + aspectFit 就完全变形）。给固定宽度后，
   内容反过来把气泡撑宽，这才是聊天气泡里图片该有的行为。 */
.cm-img-single {
  width: 420rpx;
  height: 240rpx;
  border-radius: 16rpx;
}
.cm-item.me .cm-img {
  background: rgba(255, 255, 255, 0.5);
}

/* —— 待发图片 —— */
.cm-pending {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 12rpx;
  padding: 16rpx 24rpx 0;
}
.cm-pending-item {
  position: relative;
  width: 124rpx;
  height: 124rpx;
  border-radius: 16rpx;
  overflow: hidden;
  background: $pm-bg-2;
}
.cm-pending-img {
  width: 100%;
  height: 100%;
}
.cm-pending-del {
  position: absolute;
  top: 0;
  right: 0;
  width: 38rpx;
  height: 38rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(20, 30, 24, 0.55);
  border-radius: 0 0 0 14rpx;
}
.cm-pending-x {
  color: #fff;
  font-size: 26rpx;
  line-height: 1;
}
.cm-pending-wait {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2rpx dashed $pm-line;
  background: $pm-bg;
}
.cm-pending-tip {
  font-size: 20rpx;
  color: $pm-muted;
}

/* 评论框左侧的「图片」按钮 */
.cm-img-btn {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: $pm-bg-2;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12rpx;
  flex-shrink: 0;
}
.cm-img-ic {
  width: 34rpx;
  height: 34rpx;
  color: $pm-primary;
}

.cm-at-btn {
  width: 72rpx;
  height: 72rpx;
  line-height: 72rpx;
  text-align: center;
  border-radius: 50%;
  background: $pm-bg-2;
  color: $pm-primary;
  font-size: 34rpx;
  font-weight: 800;
  margin-right: 12rpx;
  flex-shrink: 0;
}
.cm-composer {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 16rpx 20rpx calc(16rpx + constant(safe-area-inset-bottom));
  padding: 16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.cm-input {
  flex: 1;
  min-width: 0;
  width: 0;
  height: 72rpx;
  line-height: 72rpx;
  padding: 0 24rpx;
  background: $pm-bg-2;
  border-radius: 999rpx;
  font-size: 24rpx;
  box-sizing: border-box;
}
.cm-send {
  margin-left: 12rpx;
  padding: 0 24rpx;
  min-width: 96rpx;
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 999rpx;
  background: $pm-primary;
  color: #fff;
  font-size: 24rpx;
  font-weight: 750;
  flex-shrink: 0;
  text-align: center;
  box-sizing: border-box;
}
/* 无内容可发时用米灰禁用态（避免半透明绿看起来像「坏了」） */
.cm-send.off {
  background: $pm-bg-2;
  color: $pm-muted;
}
.nil {
  padding: 36rpx 0;
  text-align: center;
  color: $pm-muted;
  font-size: 24rpx;
}

/* —— 操作记录：时间线 —— */
.log {
  display: flex;
  flex-direction: row;
}
.log-rail {
  width: 24rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 8rpx;
}
.log-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: $pm-primary;
  box-shadow: 0 0 0 6rpx rgba(14, 95, 59, 0.12);
}
.log-line {
  flex: 1;
  width: 2rpx;
  background: $pm-line;
  margin: 6rpx 0;
  min-height: 20rpx;
}
.log:last-child .log-line {
  display: none;
}
.log-body {
  flex: 1;
  min-width: 0;
  padding-left: 20rpx;
  padding-bottom: 24rpx;
}
.log-time {
  display: block;
  font-size: 22rpx;
  color: $pm-muted;
  font-variant-numeric: tabular-nums;
  margin-bottom: 6rpx;
}
.log-main {
  display: block;
  font-size: 26rpx;
  color: $pm-text;
  line-height: 1.6;
  word-break: break-word;
}
.log-delay-date {
  display: block;
  margin-top: 6rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: #b45309;
  line-height: 1.5;
}
.log-remark {
  margin-top: 12rpx;
  padding: 16rpx 20rpx;
  background: $pm-bg;
  border-radius: 14rpx;
  border-left: 6rpx solid $pm-primary;
}
.log-remark-label {
  display: block;
  font-size: 22rpx;
  color: $pm-muted;
  font-weight: 700;
  margin-bottom: 6rpx;
}
.log-remark-body,
.log-remark-text {
  font-size: 25rpx;
  color: $pm-text;
  line-height: 1.6;
  word-break: break-word;
}

/* —— 底部操作 Dock —— */
.dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(250, 248, 244, 0.94);
  backdrop-filter: blur(16px);
  padding: 16rpx 0;
  padding-bottom: calc(16rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  z-index: 50;
  border-top: 1px solid $pm-line;
}
.dock-scroll {
  width: 100%;
}
.dock-inner {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  padding: 0 24rpx;
  width: max-content;
  min-width: 100%;
  box-sizing: border-box;
}
.dock-btn {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  margin-right: 12rpx;
  padding: 0 28rpx;
  min-width: 96rpx;
  height: 72rpx;
  line-height: 1;
  border-radius: 999rpx;
  background: $pm-surface;
  color: $pm-text;
  font-size: 24rpx;
  font-weight: 700;
  box-shadow: $pm-shadow;
  box-sizing: border-box;
}
.dock-btn.main {
  background: $pm-primary;
  color: #fff;
  box-shadow: 0 10rpx 24rpx rgba(14, 95, 59, 0.28);
}
.dock-btn.danger {
  background: $pm-danger-soft;
  color: $pm-danger;
}
.dock-btn.warn {
  background: $pm-warn-soft;
  color: $pm-warn;
}
.dock-btn.success {
  background: $pm-primary-soft;
  color: $pm-primary-deep;
}
</style>

<style lang="scss">
@import '@/uni.scss';

/* 注：富文本（v-html）相关样式已移到 styles/richtext.scss（由 App.vue 全局引入）。
   原因：本项目的 H5 构建会把**页面组件里的每个 style 块**都编译成 scoped ——
   即便这里写的是不带 scoped 属性的 style 块，产物里选择器也带 [data-v-*]，
   对 v-html 注入的节点完全不生效（图片自适应、@高亮 等都受此影响）。
   所以 v-html 内容的样式只能写在 App.vue 引入的全局样式表里，别再写回这里。 */

/* —— 图片查看器（微信风格：黑底 / 单击关闭 / 左右切换 / 页码） —— */
.pv {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: #000;
  z-index: 200;
}
.pv-swiper {
  width: 100%;
  height: 100%;
}
.pv-item {
  display: flex;
  align-items: center;
  justify-content: center;
}
.pv-img {
  width: 100%;
  height: 100%;
}
.pv-index {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(48rpx + env(safe-area-inset-bottom));
  text-align: center;
  color: rgba(255, 255, 255, 0.9);
  font-size: 26rpx;
  font-weight: 600;
  pointer-events: none;
}
.pv-close {
  position: fixed;
  top: calc(24rpx + env(safe-area-inset-top));
  right: 32rpx;
  width: 64rpx;
  height: 64rpx;
  line-height: 64rpx;
  text-align: center;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
  font-size: 30rpx;
  z-index: 201;
}

/* —— 评论引用块 —— */
.cm-quote {
  margin-bottom: 10rpx;
  padding: 12rpx 18rpx;
  border-radius: 10rpx;
  border-left: 6rpx solid $pm-line;
  background: $pm-bg-2;
}
.cm-item.me .cm-quote {
  border-left-color: $pm-primary;
  background: rgba(255, 255, 255, 0.75);
}
.cm-quote-name {
  display: block;
  font-size: 22rpx;
  font-weight: 700;
  color: $pm-muted;
  margin-bottom: 4rpx;
}
.cm-item.me .cm-quote-name {
  color: $pm-primary-deep;
}
.cm-quote-body {
  font-size: 25rpx;
  line-height: 1.5;
  color: $pm-text-secondary;
  word-break: break-word;
}
.cm-item.me .cm-quote-body {
  color: $pm-text-secondary;
}
/* 注：.cm-quote-body .cm-at 与 .cm-quote-body img（v-html 内容）在 styles/richtext.scss */
.cm-quote-btn {
  margin-left: 8rpx;
  font-size: 20rpx;
  font-weight: 700;
  color: $pm-primary;
}
.cm-item.me .cm-quote-btn {
  color: $pm-primary-deep;
}
.cm-quote-draft {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 14rpx 24rpx 0;
}
.cm-quote-draft-main {
  flex: 1;
  min-width: 0;
  padding: 12rpx 18rpx;
  background: $pm-bg-2;
  border-left: 6rpx solid $pm-line;
  border-radius: 10rpx;
}
.cm-quote-draft-label {
  display: block;
  font-size: 22rpx;
  font-weight: 700;
  color: $pm-muted;
  margin-bottom: 4rpx;
}
.cm-quote-draft-text {
  display: block;
  font-size: 24rpx;
  color: $pm-text-secondary;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cm-quote-draft-clear {
  flex-shrink: 0;
  width: 48rpx;
  height: 48rpx;
  line-height: 48rpx;
  text-align: center;
  color: $pm-muted;
  font-size: 26rpx;
  margin-left: 8rpx;
}
</style>
