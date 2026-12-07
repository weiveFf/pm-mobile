const REMARK_SEP = '；说明：'
const NUMERIC_LOG_MARKER_RE =
  /(?:\|)?(?:fromUserId|toUserId|handlerFromUserId|handlerToUserId|responsibleUserId|handlerUserId|remindPhase|reassignApplyOpen|reassignApplyToDeptId):\d+(?:\|)?/gi
const NOTIFIED_USER_IDS_RE = /(?:\|)?notifiedUserIds:[\d,]+(?:\|)?/gi
const DEPT_NAME_MARKER_RE = /(?:\|)?(?:fromDeptName|toDeptName):[^|]*(?:\|)?/gi

export function stripFeedbackLogInternalMarkers(text) {
  if (text == null || text === '') return ''
  return String(text)
    // 业务日志不展示企微发送尾巴（「企微：张三、李四|notifiedUserIds:…|」）
    .replace(/\s*企微[：:][\s\S]*$/g, '')
    .replace(NUMERIC_LOG_MARKER_RE, '')
    .replace(NOTIFIED_USER_IDS_RE, '')
    .replace(DEPT_NAME_MARKER_RE, '')
    .replace(/\|+$/g, '')
    .replace(/^\|+/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([，,。；;])/g, '$1')
    .trim()
}

export function splitFeedbackLogContent(content) {
  if (content == null || content === '') {
    return { main: '', remark: '' }
  }
  const s = String(content)
  const i = s.indexOf(REMARK_SEP)
  if (i === -1) {
    return { main: stripFeedbackLogInternalMarkers(s), remark: '' }
  }
  return {
    main: stripFeedbackLogInternalMarkers(s.slice(0, i)),
    remark: stripFeedbackLogInternalMarkers(s.slice(i + REMARK_SEP.length).trim())
  }
}

function delayDateOnly(value) {
  const matched = String(value || '').match(/\d{4}-\d{2}-\d{2}/)
  return matched ? matched[0] : ''
}

function delayLogStamp(log) {
  return String(log?.create_time ?? log?.createTime ?? '')
}

function delayLogKey(log) {
  return String(log?.id ?? log?.Id ?? '')
}

function delayLogType(log) {
  return log?.actionType || log?.ActionType || ''
}

export function delayDateLabelForLog(log, logs, feedback) {
  const type = delayLogType(log)
  if (type !== 'DelayApply' && type !== 'DelayApprove') return ''
  const content = String(log?.content || log?.Content || '')
  if (content.includes('延期至') || content.includes('期望完成时间改为')) return ''

  const fb = feedback || {}
  const pending = Number(fb.delayApplyStatus ?? fb.DelayApplyStatus ?? 0) === 1
  const pendingDate = delayDateOnly(fb.delayApplyDemandFinishDate ?? fb.DelayApplyDemandFinishDate)
  const currentDate = delayDateOnly(fb.demandFinishTime ?? fb.DemandFinishTime)
  const list = (logs || []).slice().sort((a, b) => {
    const stampA = delayLogStamp(a)
    const stampB = delayLogStamp(b)
    if (stampA !== stampB) return stampA < stampB ? -1 : 1
    return Number(delayLogKey(a)) - Number(delayLogKey(b))
  })
  const same = (a, b) => a && b && delayLogKey(a) && delayLogKey(a) === delayLogKey(b)
  const lastApply = list.slice().reverse().find((item) => delayLogType(item) === 'DelayApply')
  const lastApprove = list.slice().reverse().find((item) => delayLogType(item) === 'DelayApprove')

  if (pending && same(log, lastApply) && pendingDate) return '延期至 ' + pendingDate
  if (!lastApprove || !currentDate) return ''
  if (same(log, lastApprove)) return '期望完成时间 ' + currentDate

  const applyBefore = list.slice().reverse().find((item) => {
    if (delayLogType(item) !== 'DelayApply') return false
    const earlierStamp = delayLogStamp(item) < delayLogStamp(lastApprove)
    const sameStampEarlierId = delayLogStamp(item) === delayLogStamp(lastApprove)
      && Number(delayLogKey(item)) < Number(delayLogKey(lastApprove))
    return earlierStamp || sameStampEarlierId
  })
  if (applyBefore && same(log, applyBefore) && !(pending && same(applyBefore, lastApply))) {
    return '延期至 ' + currentDate
  }
  return ''
}
