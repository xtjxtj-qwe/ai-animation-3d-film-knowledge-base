import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(taskDir, f), 'utf8'));
const git = read('evidence/git_baseline.json');
const prot = read('evidence/archive_protection.json');
const gaps = read('evidence/gap_audit.json');
const env = read('evidence/environment_checks.json');
const ledger = read('ASSET_SOURCE_LEDGER.json');
const conflicts = read('evidence/status_conflicts.json');
const contentCommit = process.env.PREFLIGHT_CONTENT_COMMIT || null;

const out = {
  schema: 'stage36-preflight-report-v1',
  task_id: 'TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01',
  generated_at_utc: new Date().toISOString(),
  repository: git.repository,
  project_root: git.project_root,
  task_branch: git.task_branch,
  baseline_sha: git.task_branch_start_sha,
  baseline_equals_maintenance_head: git.task_branch_start_equals_maintenance_head,
  final_sha_semantics: {
    baseline_sha: git.task_branch_start_sha,
    content_freeze_commit_sha: contentCommit,
    note: 'A Git commit cannot contain its own SHA. Baseline is exact; the content-freeze commit SHA is recorded in the follow-up documentation commit if present, and the final remote branch HEAD must be read from git ls-remote origin audit/stage36-preflight-asset-lock-01 after push.'
  },
  stage_states: {
    stage24: { status: 'ARCHIVED_WITH_DISCLOSED_LIMITATIONS', archive_branch: 'archive/stage24-bridge-foundation-01', archive_sha: '7d619ea0531f01777b3410d651f2c0c25429edde', independent_review_branch: 'audit/stage24-independent-review-01', independent_review_sha: '3c21fccb8b9d364ef7ec46d9d0502424f729b111', audited_dev_sha: '7af74da443627712e10b94d992b08f886a38a01f', conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS', gaps_166_173: 'OPEN' },
    stage25: { status: 'ARCHIVED_WITH_DISCLOSED_LIMITATIONS', archive_branch: 'archive/stage25-bridge-foundation-01', archive_sha: '0deb0e13a17fe498653f23408901c6418c5f27a3', review01_branch: 'audit/stage25-independent-review-01', review01_sha: '37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6', review_fix_branch: 'audit/stage25-review-fix-01', review_fix_sha: 'c6724800350ec4b1cc909396a5e24240e6b4f1e6', review02_branch: 'audit/stage25-independent-review-02', review02_sha: 'e062df6bbb65f604b4815eb2c83dd9c250714d43', conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS', gaps_174_181: 'OPEN' },
    stage35: { status: 'ARCHIVED', archive_branch: 'archive/stage35-ero-07', archive_sha: '0047d59087b8266cf361a6a3bf7d58ee4e126fc0', conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS', gaps_215_224: 'OPEN' },
    stage36: { status: 'NOT_STARTED', development_branch_created: false, production_directory_created: false },
    stage37_and_later: { status: 'NOT_STARTED / MUST_NOT_START' }
  },
  wp01_stage_status_reverification: {
    protected_remote_baselines: git.required_baseline_checks,
    all_match: git.all_required_baselines_match,
    stage36_remote_branches: git.stage36_remote_branches_found,
    stage36_local_branches: git.stage36_local_branches_found,
    stale_or_conflicting_docs_recorded_not_modified: {
      evidence_file: 'evidence/status_conflicts.json',
      scanned_files: conflicts.stale_or_conflicting_statements_in_global_docs_on_fix02_branch.map((x) => ({ path: x.path, matches: x.matches.length })),
      note: conflicts.historical_roadmap_fix02_audit_status_vs_current_reality
    }
  },
  wp02_scope_lock: {
    course_code: 'BRDG-PROD-01',
    candidate_title: '桥梁工程三维表现、Cycles 渲染与 Remotion 成片',
    stage: 'Stage36',
    candidate_status: 'Candidate scope locked by preflight; NOT an authorization to start Stage36',
    unified_case: '跨平原河流三跨连续梁桥 — Stage25 CMP 综合场景（221 构件 / 125 关系），只读引用 DECK/ASM/CONB/ANIM/ENVP',
    modules: [
      { id: 'M0', code: 'S36-01', title: '基线、只读资产盘点、同源契约 bridge-visualization-v1' },
      { id: 'M1', code: 'S36-02', title: 'Blender 场景重建/组织、材质、灯光、4 类机位（不含 Cycles）' },
      { id: 'M2', code: 'S36-03', title: 'Cycles 静帧与短序列（降级须披露）' },
      { id: 'M3', code: 'S36-04', title: 'Three.js 同源浏览、QA、运行时回读、离线镜头捕获' },
      { id: 'M4', code: 'S36-05', title: 'Remotion 6 章节分镜、字幕、45–60 s 1920×1080 30 fps 成片' },
      { id: 'M5', code: 'S36-06', title: '跨引擎一致性、回归、人工视觉验收、保护/GAP、交付' }
    ],
    candidate_branch_name: 'learning/bridge-production-01（备选 learning/bridge-foundation-04，仅候选，未创建）',
    candidate_directory: 'experiments/BridgeProduction01/（仅候选，未创建）',
    classification: {
      'Blender建模和场景组织': 'CORE',
      '桥梁结构的三维视觉表现': 'CORE',
      '材质、灯光与摄影机': 'CORE',
      'Cycles静帧和动画渲染': 'CORE',
      'Three.js实时预览或动态展示': 'CORE',
      'Remotion视频包装、字幕、章节和输出': 'CORE',
      '多软件之间的资产传递及一致性检查': 'CORE',
      'Three.js交互式调试/检查器界面（辅助UI细节）': 'SUPPORTING',
      '自动化文档/路径/哈希一致性检查脚本': 'SUPPORTING',
      '声音、配乐、配音、音效': 'OPTIONAL',
      '多语言字幕/ProRes/透明通道等扩展输出': 'OPTIONAL',
      '多桥型/多环境扩展、wide轨道扩展': 'OPTIONAL / 后续扩展',
      '施工阶段真实物理/连续梁悬臂浇筑/悬索桥施工仿真': 'OUT_OF_SCOPE',
      '结构力学、载荷、索力/找形、应力/挠度、抗震/抗风/疲劳计算': 'OUT_OF_SCOPE',
      '工程规范/施工图/审图/IFC/BIM交换/跨GPU性能基准': 'OUT_OF_SCOPE',
      '地形DEM/GIS/水文/道路设计/侵蚀过程求解': 'OUT_OF_SCOPE',
      '外部商业贴图/HDRI/素材采购与非授权网络图片使用': 'OUT_OF_SCOPE',
      'AI生图/AI视频模型作为Stage36课程正式素材': 'OUT_OF_SCOPE'
    },
    cycles_policy: 'Cycles 进入正式学习（M2），但作为教学视觉渲染不得成为主线额外阻塞；允许按提案 §7.1 降级并必须逐项披露源时间点/帧率/采样间隔/实际渲染帧数/分辨率/采样/降噪/设备/每帧耗时；不得把插值/补帧冒充真实模拟；静态/短序列证据不得升级为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。',
    authenticity_ceiling: ['STRUCTURE_VALIDATED (declared scope)', 'KINEMATICS_VALIDATED (programmatic declared scope)', 'VISUAL_VALIDATED (teaching-level)', 'cross-engine expression consistency only'],
    excluded_claims: ['PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED', 'real construction simulation', 'engineering calculation or code compliance']
  },
  wp03_asset_ledger: {
    files: ['ASSET_SOURCE_LEDGER.md', 'ASSET_SOURCE_LEDGER.json'],
    total_entries: ledger.counts.total,
    by_status: ledger.counts.by_status,
    by_category: ledger.counts.by_category,
    archived_audio_inventory_found: 0,
    key_pending: ['REM-LIC-001 Remotion/React runtime license and version lock', 'AUD-000/AUD-NEW-001 audio inventory/strategy', 'Stage36 new contract/Blender/materials-lights-cameras/Three.js/Remotion/tests not yet authored'],
    rejected_external_candidates: ['MAT-EXT-001', 'AUD-EXT-001', 'REF-EXT-001'],
    notes: ledger.global_notes
  },
  wp04_technical_environment: {
    report: 'TECHNICAL_ENVIRONMENT_AUDIT.md',
    machine_summary: 'evidence/environment_checks.json',
    available_tools: env.tool_inventory.map((t) => ({ tool: t.tool, version: t.version, status: t.status })),
    tests_executed: env.tests_executed.map((t) => ({ test_id: t.test_id, name: t.name, classification: t.classification, exit_code: t.exit_code, log: t.log || t.logs || t.probe_file || null })),
    tests_not_run: env.tests_not_run,
    conclusion: env.environment_conclusion
  },
  wp05_validation_matrix: {
    report: 'VALIDATION_MATRIX.md',
    authenticity_levels: ['STRUCTURE_VALIDATED', 'KINEMATICS_VALIDATED', 'VISUAL_VALIDATED', 'PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'],
    designed_test_cases: ['TV-01 Blender static scene + structure contract', 'TV-02 Cycles still', 'TV-03 Cycles short sequence', 'TV-04 Three.js scene load + runtime contract readback', 'TV-05 Camera motion validation', 'TV-06 Remotion video output', 'TV-07 Full output video decode', 'TV-08 Cross-software key-asset consistency', 'TV-09 Blender→Three.js transfer', 'TV-10 Blender→Remotion delivery chain', 'TV-11 Human visual acceptance', 'TV-12 Contract/negative tests', 'TV-13 Static frame spot check (auxiliary only)'],
    stage36_test_status: 'ALL_NOT_RUN',
    note: 'Preflight smoke ENV-T01..T08 only; not Stage36 acceptance. Teaching approximation models must not be marked PHYSICS_VALIDATED; static images cannot replace full sequence validation.'
  },
  wp06_gap_and_protection: {
    gap_report: 'DEPENDENCY_AND_GAP_AUDIT.md',
    protection_report: 'ARCHIVE_PROTECTION_REPORT.md',
    gap_total: gaps.total_gap_rows,
    gap_open: gaps.open_count,
    gap_closed: gaps.closed_count,
    gap_closed_ids: gaps.closed_ids,
    stage24_25_relevant_gap_ids: Array.from({ length: 16 }, (_, i) => `GAP-${166 + i}`),
    stage35_relevant_gap_ids: ['GAP-215', 'GAP-216', 'GAP-217', 'GAP-218', 'GAP-219', 'GAP-220', 'GAP-221', 'GAP-222', 'GAP-223', 'GAP-224'],
    all_related_status: 'OPEN',
    gap_file_modified: false,
    gap_tree_identical_to_stage35_archive: gaps.identical_to_stage35_archive_gaps,
    prerequisite_gap_analysis: gaps.prerequisite_gap_analysis,
    protected_remote_match: prot.protected_remote_equals_expected,
    key_archive_hashes_checked: prot.keys_checked,
    key_archive_hashes_with_expected: prot.keys_with_expected,
    key_archive_hashes_mismatch: prot.keys_mismatch,
    archive_modified_by_task: false,
    main_modified_by_task: false,
    eol_byte_basis_note: prot.supplemental_encoding_checks
  },
  wp07_storage_compliance: {
    report: 'STORAGE_POLICY_COMPLIANCE.md',
    sole_write_disk: 'G:',
    project_root: git.project_root,
    preflight_worktree: git.preflight_worktree,
    worktree_inside_project_root: true,
    worktrees_total_observed: 2,
    node_modules_created: false,
    dependencies_downloaded: false,
    external_residual_scan_matches: 0,
    temp_redirected_to_g_worktree_scratch: true,
    scratch_removed_before_commit: true,
    root_worktree_user_changes_untouched: true,
    destructive_git_cleanup_used: false,
    history_rewritten: false,
    remote_branches_deleted: false
  },
  wp08_start_gates: {
    G1_stage_status: { status: 'MET', evidence: ['evidence/git_baseline.json', 'ARCHIVE_PROTECTION_REPORT.md', 'STAGE36_PREFLIGHT_REPORT.md §1'], note: 'Stage24/25/35 archived states verified from archive branches/reports; stale doc lines recorded only.' },
    G2_curriculum_scope: { status: 'MET', evidence: ['STAGE36_PREFLIGHT_REPORT.md §2', 'STAGE36_PREFLIGHT_REPORT.json wp02_scope_lock'], note: 'Scope/boundaries explicitly locked as candidate; not a start authorization.' },
    G3_asset_sources: { status: 'PARTIALLY_MET', evidence: ['ASSET_SOURCE_LEDGER.md', 'ASSET_SOURCE_LEDGER.json'], note: '42 archived read-only references VERIFIED with hashes; 12 PENDING incl. Remotion/React license/version (REM-LIC-001), audio (0 archived), new Stage36 assets not authored; 3 external candidates REJECTED.' },
    G4_technical_environment: { status: 'PARTIALLY_MET', evidence: ['TECHNICAL_ENVIRONMENT_AUDIT.md', 'evidence/environment_checks.json'], note: 'Blender/Cycles CPU/Three.js r160/Chrome/FFmpeg smoke OK; Remotion runtime UNAVAILABLE and output NOT_RUN; Cycles GPU NOT_RUN; Blender→Three.js/Remotion Stage36 chain NOT_RUN; Node dual version unlocked.' },
    G5_validation_system: { status: 'MET', evidence: ['VALIDATION_MATRIX.md'], note: 'Inputs/outputs/criteria/failure handling explicitly defined; all Stage36 tests remain NOT_RUN.' },
    G6_history_protection: { status: 'MET', evidence: ['ARCHIVE_PROTECTION_REPORT.md', 'evidence/archive_protection.json', 'evidence/gap_audit.json'], note: 'Protected refs/SHAs match; GAP 224/217/7 unchanged; no archive/main modifications.' },
    G7_storage_governance: { status: 'MET', evidence: ['STORAGE_POLICY_COMPLIANCE.md', 'evidence/environment_checks.json'], note: 'Only G:, worktree in project, TEMP redirected, no outside remnants, no node_modules/downloads, scratch removed before commit.' }
  },
  overall: {
    gates_met: ['G1', 'G2', 'G5', 'G6', 'G7'],
    gates_partially_met: ['G3', 'G4'],
    gates_not_met: [],
    all_core_gates_met: false,
    stage36_start_ready: false,
    recommendation: 'NOT_RECOMMENDED_TO_START_STAGE36_NOW',
    required_before_reapplication: [
      'Verify Remotion 4.0.550 + React 18.3.1 third-party license terms, choose/lock exact versions and lockfile, install in G: project scope as approved, run Remotion output smoke/test; lock Node version (v22 vs v26).',
      'Decide audio strategy: no-audio core or original synthesized/licensed audio recorded in ledger with license/attribution/SHA-256; no unverified external audio.',
      'Prepare bridge-visualization-v1 derivation mapping/export-format validation plan without creating Stage36 assets, or obtain independent auditor ruling on whether not-yet-created self-authored assets are post-start deliverables for G3 scope.',
      'Independent review (ChatGPT) of this preflight package; this task does not self-approve Stage36.'
    ],
    unresolved: [
      'Remotion/React runtime unavailable & license not locally verified (REM-LIC-001 PENDING); Remotion video output NOT_RUN.',
      'Archived audio inventory 0; audio strategy PENDING; external audio/texture/image candidates REJECTED.',
      'Stage36 new assets PENDING and not created by rule.',
      'Blender→Three.js export format untested; Cycles GPU render NOT_RUN; Stage36 cross-engine/camera/animation tests NOT_RUN.',
      'Node dual versions v22.23.2 (PATH) and v26.11.1 (Program Files) not locked.',
      'Historical/global docs contain stale status lines, recorded in evidence/status_conflicts.json but not modified.',
      'Stage24 historical HEAD citation lag (64695f2 vs current 7d619ea) and Stage25 dump LF/CRLF byte-basis difference recorded.'
    ]
  },
  stop_condition: {
    stage36_started: false,
    stage36_dev_branch_created: false,
    stage36_assets_created: false,
    main_modified: false,
    archive_branches_modified: false,
    waits_for: 'ChatGPT independent review; do not auto-approve'
  }
};
fs.writeFileSync(path.join(taskDir, 'STAGE36_PREFLIGHT_REPORT.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('report json written', fs.statSync(path.join(taskDir, 'STAGE36_PREFLIGHT_REPORT.json')).size, 'bytes; contentCommit=', contentCommit);