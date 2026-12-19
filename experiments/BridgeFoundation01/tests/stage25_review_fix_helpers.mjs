// Stage 25 独立审核修复（TASK-STAGE25-REVIEW-FIX-01）共享断言辅助函数。
// 供 stage25_extra_tests.mjs、stage25_browser_qa.mjs 与 stage25_fix01_tests.mjs 共用，
// 确保正向测试与负向测试使用同一判定口径。

/** 浏览器 timeline_motion 检查：动画初末态均为静止位；施工初态为安装位（moved0>0）、末态归位。
 *  tl: { d, moved0, movedMid, movedEnd }；src: 'animation' | 'construction' */
export function timelineMotionPass(tl, src) {
  if (!tl || typeof tl !== 'object') return false;
  if (!(Number.isFinite(tl.d) && tl.d > 0)) return false;
  if (!(Number.isFinite(tl.movedMid) && tl.movedMid > 0)) return false;
  if (tl.movedEnd !== 0) return false;
  if (src === 'animation') return tl.moved0 === 0;
  if (src === 'construction') return Number.isFinite(tl.moved0) && tl.moved0 > 0;
  return false;
}

/** API-ASM-STATE 检查：progress=0.5 应为 assembling 状态，且部分装配（0 < assembled_count < total）。 */
export function asmStatePass(state) {
  if (!state || typeof state !== 'object') return false;
  return state.state_label === 'assembling'
    && Number.isFinite(state.assembled_count)
    && Number.isFinite(state.total)
    && state.total > 0
    && state.assembled_count > 0
    && state.assembled_count < state.total;
}

/** OVR 参数覆盖检查：validateParams 实际返回 ok=true，且覆盖改变 hash、不改变构件数。 */
export function overridePass(validateResult, base, mod) {
  if (!validateResult || typeof validateResult !== 'object') return false;
  if (validateResult.ok !== true) return false;
  if (!base || !mod) return false;
  return mod.hash !== base.hash && mod.components.length === base.components.length;
}