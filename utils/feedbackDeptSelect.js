/** 创建反馈：技术研发部本节点不可选（选中提示，不禁用树节点；转派不受影响） */

export const TECH_RD_DEPT_NAME = '技术研发部'

function isTechRdDeptName(deptName) {
  const n = String(deptName || '').trim()
  if (!n) return false
  if (n === TECH_RD_DEPT_NAME) return true
  return n.indexOf(TECH_RD_DEPT_NAME) === 0
}

function findTechRdDeptId(deptMap) {
  const map = deptMap || {}
  const ids = Object.keys(map)
  for (let i = 0; i < ids.length; i++) {
    const id = Number(ids[i])
    const dept = map[id] || map[ids[i]]
    if (String(dept?.deptName || '').trim() === TECH_RD_DEPT_NAME) return id
  }
  for (let i = 0; i < ids.length; i++) {
    const id = Number(ids[i])
    const dept = map[id] || map[ids[i]]
    if (isTechRdDeptName(dept?.deptName)) return id
  }
  return undefined
}

export function buildTechRdSubtreeIdSet(deptMap) {
  const rootId = findTechRdDeptId(deptMap)
  if (!rootId) return null
  const idSet = {}
  idSet[rootId] = true
  const keys = Object.keys(deptMap || {})
  for (let i = 0; i < keys.length; i++) {
    const dept = deptMap[keys[i]]
    const id = Number(dept?.deptId != null ? dept.deptId : keys[i])
    if (!Number.isFinite(id) || id <= 0 || id === rootId) continue
    if (Number(dept.parentId) === rootId) {
      idSet[id] = true
      continue
    }
    const ans = String(dept?.ancestors || '')
    if (ans.length > 0) {
      const parts = ans.split(',')
      for (let j = 0; j < parts.length; j++) {
        if (Number(String(parts[j]).trim()) === rootId) {
          idSet[id] = true
          break
        }
      }
    }
  }
  return idSet
}

export function isTechRdSubtreeDeptId(idSet, deptId) {
  if (!idSet) return false
  const id = Number(deptId)
  return Number.isFinite(id) && id > 0 && !!idSet[id]
}

export function isDeptUnderRoot(deptMap, deptId, rootId) {
  const id = Number(deptId)
  const root = Number(rootId)
  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(root) || root <= 0) return false
  if (id === root) return true
  const dept = (deptMap || {})[id]
  if (!dept) return false
  if (Number(dept.parentId) === root) return true
  const parts = String(dept.ancestors || '')
    .split(',')
    .map((s) => Number(String(s).trim()))
    .filter((n) => n > 0)
  return parts.includes(root)
}

export function isCreateFeedbackDeptBlocked(deptMap, techRdIdSet, deptId) {
  return isDeptBlockedByHandlerName(deptMap, deptId) || isTechRdSubtreeDeptId(techRdIdSet, deptId)
}

export const BLOCKED_FEEDBACK_HANDLER_NAMES = ['肖秋贵']
export const SELECT_CHILD_DEPT_TIP = '请选择下属子部门进行反馈'
export const TECH_SERVICE_ROOT_DEPT_TIP = '请选择技术服务部下属子部门，不可选技术服务部本部门'

export function isTechServiceRootDeptId(deptId, techServiceDeptId = 288) {
  return Number(deptId) === Number(techServiceDeptId)
}

export function collectDeptFlatRootIds(rows) {
  const list = rows || []
  const idSet = {}
  for (let i = 0; i < list.length; i++) {
    idSet[String(list[i].deptId)] = true
  }
  const out = []
  for (let i = 0; i < list.length; i++) {
    const r = list[i]
    if (!idSet[String(r.parentId)]) {
      const id = Number(r.deptId)
      if (Number.isFinite(id) && id > 0) out.push(id)
    }
  }
  return out
}

export function isBlockedHandlerPersonName(name) {
  const n = String(name || '').trim()
  if (!n) return false
  return BLOCKED_FEEDBACK_HANDLER_NAMES.some((x) => n === x || n.indexOf(x) >= 0)
}

export function findNearestDeptWithLeader(deptMap, currentId) {
  if (currentId == null || currentId === '') return null
  const deptId = Number(currentId)
  if (!Number.isFinite(deptId) || deptId <= 0) return null
  const dept = deptMap[deptId] || deptMap[String(deptId)]
  if (!dept) return null
  const leaderId = Number(dept.leader || 0)
  if (leaderId > 0) return dept
  const parentId = Number(dept.parentId || 0)
  if (parentId > 0) return findNearestDeptWithLeader(deptMap, parentId)
  return null
}

export function isDeptBlockedByHandlerName(deptMap, deptId) {
  const dept = findNearestDeptWithLeader(deptMap, deptId)
  if (!dept) return false
  const names = [
    dept.viewInfo && dept.viewInfo.firstContactNameText,
    dept.viewInfo && dept.viewInfo.leaderNameText,
    dept.firstContactUserName,
    dept.leaderName
  ]
  return names.some((n) => isBlockedHandlerPersonName(n))
}

export function buildDeptMapFromRows(deptRows) {
  const map = {}
  ;(deptRows || []).forEach((d) => {
    map[d.deptId] = d
  })
  return map
}
