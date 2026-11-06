/** 创建反馈：处理部门中排除技术研发部（转派等其它入口不受影响） */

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

export function filterDeptsExcludeTechRdForCreate(deptRows, idSet) {
  if (!idSet) return deptRows || []
  const rows = deptRows || []
  const out = []
  for (let i = 0; i < rows.length; i++) {
    const d = rows[i]
    if (!idSet[Number(d.deptId)]) out.push(d)
  }
  return out
}
