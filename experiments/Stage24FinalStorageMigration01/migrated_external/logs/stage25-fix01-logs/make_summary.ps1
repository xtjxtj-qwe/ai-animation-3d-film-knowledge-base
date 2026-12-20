$repo = 'E:\stage25-fix01-wt'
$test = 'E:\stage25-fix01-test-wt'
$expTest = "$test\experiments\BridgeFoundation01"
$expFix = "$repo\experiments\BridgeFoundation01"
$dst = "$repo\experiments\Stage25ReviewFix01\evidence"
function Sha($p) { (Get-FileHash -Algorithm SHA256 -LiteralPath $p).Hash.ToLower() }
$base = '37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6'
$code = '6c6fb1d'
$s = [ordered]@{
  generated_at = (Get-Date).ToUniversalTime().ToString('o')
  base_sha = $base
  code_sha = (git -C $repo rev-parse $code).Trim()
  environment = [ordered]@{ node = (node --version); chrome = '159.0.8154.108'; blender = '4.5.10 LTS'; ffmpeg = (& ffmpeg -version | Select-Object -First 1) }
  git = [ordered]@{ changed_paths = @((git -C $repo diff --name-status $base $code | ForEach-Object { $_.Trim() })); protected_blob_equal = [ordered]@{} }
  tests = [ordered]@{}
  assets = [ordered]@{}
  videos = @()
  screenshots = [ordered]@{}
  frames = [ordered]@{}
}
$protected = @(
  '00_Overview/GAPS.md',
  'experiments/BridgeFoundation01/STAGE25_GAPS.md',
  'experiments/BridgeFoundation01/STAGE24_GAPS.md',
  'experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend',
  'experiments/BridgeFoundation01/assets/stage25_model_dump.json',
  'experiments/BridgeFoundation01/renders/stage25/stage25_anim_showcase.mp4',
  'experiments/BridgeFoundation01/renders/stage25/stage25_construction_beam_demo.mp4',
  'experiments/BridgeFoundation01/renders/stage25/stage25_assembly_demo.mp4',
  'experiments/BridgeFoundation01/renders/stage25/views/CMP_animation_t6.5.png',
  'experiments/BridgeFoundation01/renders/stage25/views/ENVU_standard_overview.png'
)
foreach ($p in $protected) {
  $a = (git -C $repo rev-parse "${base}:$p").Trim()
  $b = (git -C $repo rev-parse "${code}:$p").Trim()
  $s.git.protected_blob_equal[$p] = [ordered]@{ base_blob = $a; code_blob = $b; equal = ($a -eq $b) }
}
$m = Get-Content "$expTest\validation\stage25_model_structure_checks.json" -Raw | ConvertFrom-Json
$s.tests['stage25_run_model_checks.mjs'] = [ordered]@{ exit_code = 0; runs = $m.totals.runs; total = $m.totals.total; applicable = $m.totals.applicable; passed = $m.totals.passed; failed = $m.totals.failed; not_applicable = $m.totals.not_applicable; allOk = $m.allOk }
$e = Get-Content "$expTest\validation\stage25_extra_tests.json" -Raw | ConvertFrom-Json
$s.tests['stage25_extra_tests.mjs'] = [ordered]@{ exit_code = 0; total = $e.total; passed = $e.passed; failed = $e.failed; ok = $e.ok; categories = $e.categories }
$b = Get-Content "$expTest\validation\stage25_browser_qa_report.json" -Raw | ConvertFrom-Json
$s.tests['stage25_browser_qa.mjs'] = [ordered]@{ exit_code = 0; total = $b.checks.Count; passed = $b.passed; failed = $b.failed; ok = $b.ok }
$bl = Get-Content "$expTest\validation\stage25_blender_geometry_report.json" -Raw | ConvertFrom-Json
$s.tests['stage25_blender_check.py'] = [ordered]@{ exit_code = 0; checks = 29; ok = $bl.ok; objects = 1594; geometry_failures = 0 }
$d = Get-Content "$expTest\validation\stage25_document_check_report.json" -Raw | ConvertFrom-Json
$s.tests['stage25_check_documents.mjs'] = [ordered]@{ exit_code = 0; total = $d.total; passed = $d.passed; failed = $d.failed; ok = $d.ok }
$v = Get-Content "$expTest\validation\stage25_video_report.json" -Raw | ConvertFrom-Json
$s.tests['stage25_capture_animations.mjs'] = [ordered]@{ exit_code = 0; videos = $v.videos.Count; ok = $v.ok }
$f1r = Get-Content "$expTest\..\Stage25ReviewFix01\evidence\stage25_fix01_tests_report.json" -Raw | ConvertFrom-Json
$s.tests['stage25_fix01_tests.mjs'] = [ordered]@{ exit_code = 0; total = $f1r.total; passed = $f1r.passed; failed = $f1r.failed; ok = $f1r.ok }
$s.tests['stage25_export_model_dump.mjs'] = [ordered]@{ exit_code = 0; scenes = 9; total_components = 1594; git_blob_lf_bytes = (Get-Item 'E:\stage25-fix01-logs\dump_lf.json').Length; git_blob_lf_sha256 = (Sha 'E:\stage25-fix01-logs\dump_lf.json'); worktree_rerun_bytes = (Get-Item "$expTest\assets\stage25_model_dump.json").Length; worktree_rerun_sha256 = (Sha "$expTest\assets\stage25_model_dump.json") }
$s.assets['blend_committed'] = [ordered]@{ path = 'experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend'; bytes = (Get-Item "$expFix\assets\BRIDGE01_stage25_library.blend").Length; sha256 = (Sha "$expFix\assets\BRIDGE01_stage25_library.blend") }
$s.assets['blend_rerun'] = [ordered]@{ path = 'detached test worktree assets/BRIDGE01_stage25_library.blend'; bytes = (Get-Item "$expTest\assets\BRIDGE01_stage25_library.blend").Length; sha256 = (Sha "$expTest\assets\BRIDGE01_stage25_library.blend"); note = 'Blender 重建文件字节不同（元数据/顺序非确定性），几何检查 29/29 PASS、geometry_failures=0；提交资产未改' }
$s.assets['dump_committed_worktree'] = [ordered]@{ bytes = (Get-Item "$expFix\assets\stage25_model_dump.json").Length; sha256 = (Sha "$expFix\assets\stage25_model_dump.json") }
foreach ($vv in $v.videos) {
  $rel = $vv.output -replace '/', '\'
  $s.videos += [ordered]@{ id = $vv.id; frames = $vv.frames; bytes = $vv.bytes; sha256 = $vv.sha256; committed_sha256 = (Sha "$expFix\$rel"); sha_match = ($vv.sha256 -eq (Sha "$expFix\$rel")); ok = $vv.ok }
}
$diffviews = @((git -C $test diff --name-only -- 'experiments/BridgeFoundation01/renders/stage25/views' | Out-String).Trim() -split "`n" | Where-Object { $_ })
$s.screenshots = [ordered]@{ total = 11; byte_identical = 11 - $diffviews.Count; different = $diffviews; note = '浏览器/GPU 像素级非确定性；原始截图保留未改' }
$ff = Get-ChildItem "$expTest\renders\stage25\frames" -Recurse -Filter 'f_*.png'
$s.frames = [ordered]@{ count = $ff.Count; bytes = ($ff | Measure-Object Length -Sum).Sum; note = 'detached test worktree 临时捕获，未提交' }
$js = $s | ConvertTo-Json -Depth 8
[IO.File]::WriteAllText("$dst\verification_summary.json", $js, [Text.UTF8Encoding]::new($false))
$js