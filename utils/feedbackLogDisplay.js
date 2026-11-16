const REMARK_SEP = '；说明：'
const NUMERIC_LOG_MARKER_RE =
  /(?:\|)?(?:fromUserId|toUserId|handlerFromUserId|handlerToUserId|responsibleUserId|handlerUserId|remindPhase|reassignApplyOpen|reassignApplyToDeptId):\d+(?:\|)?/gi
const NOTIFIED_USER_IDS_RE = /(?:\|)?notifiedUserIds:[\d,]+(?:\|)?/gi
const DEPT_NAME_MARKER_RE = /(?:\|)?(?:fromDeptName|toDeptName):[^|]*(?:\|)?/gi

export function stripFeedbackLogInternalMarkers(text) {
  if (text == null || text === '') return ''
  return String(text)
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
