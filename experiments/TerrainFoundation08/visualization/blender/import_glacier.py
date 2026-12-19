"""
Blender 数据导入接口（Stage33 M6-C / FIX-02～FIX-04）：把真实可视化 JSON 导入为可动画网格。
不制作最终渲染；仅提供后续材质/灯光/相机/渲染可继续使用的数据通道。

Blender 后台导入：
  blender -b --python import_glacier.py -- <visualization.json> [output.blend]

无 Blender 的数据校验（无需 bpy）：
  python import_glacier.py --validate <visualization.json>

数据契约：stage33-visualization-v1（见 ../schema/VISUALIZATION_SCHEMA.json）
通道身份、来源策略与布局唯一事实源：../schema/CHANNEL_IDENTITY.json。
支持环境变量 STAGE33_CHANNEL_IDENTITY_PATH 覆盖身份文件，供双端布局来源测试使用。
保留 SI 单位：1 Blender unit = 1 m；物理时间→动画时间映射由 time_scale.acceleration_ratio 给出。
概念冰碛（V_deposit 四类）仅作教学标签，不代表真实沉积预测。
"""
import json
import math
import os
import sys
from pathlib import Path

try:
    import bpy
except ImportError:  # 允许在无 Blender 环境做纯数据校验与静态测试
    bpy = None

SCHEMA_VERSION = "stage33-visualization-v1"
TRUTH_LABEL = "P2_TEACHING_APPROXIMATION"
BLENDER_FPS = 30
UNIT_WIDTH_M = 1.0
DEFAULT_IDENTITY_PATH = Path(__file__).resolve().parent.parent / "schema" / "CHANNEL_IDENTITY.json"
IDENTITY_PATH = Path(os.environ.get("STAGE33_CHANNEL_IDENTITY_PATH", str(DEFAULT_IDENTITY_PATH))).resolve()

with open(IDENTITY_PATH, "r", encoding="utf-8") as _fh:
    IDENTITY = json.load(_fh)

IDENTITY_VERSION = IDENTITY["identity_version"]
SOURCE_POLICY_VERSION = IDENTITY["source_policy_version"]
LAYOUT_VERSION = IDENTITY["layout_contract_version"]
CHANNELS = IDENTITY["channels"]
CHANNEL_NAMES = [c["name"] for c in CHANNELS]
CHANNEL_BY_NAME = {c["name"]: c for c in CHANNELS}
CHANNEL_LAYOUTS = {c["name"]: c["layout"] for c in CHANNELS}
ZERO_CONTRACT = IDENTITY["module_zero_contract"]
SOURCE_POLICIES = IDENTITY["source_policies"]
SOLVER_ONLY = set(IDENTITY["solver_only_channels"])
DERIVED_ONLY = set(IDENTITY["derived_only_channels"])
# FIX-03：来源策略逐通道绑定唯一身份定义；禁止在 Python 内复制第二套策略。
ALLOWED_SOURCE_POLICIES = {c["name"]: set(c.get("allowed_source_policies", [])) for c in CHANNELS}
# FIX-04：布局、类别键与 Schema 独立字段均从身份文件派生，不再维护 CELL/FACE/SCALAR 列表。
LAYOUT_CONTRACT = IDENTITY["layout_contract"]
EXTRA_CHANNEL_SPECS = IDENTITY["extra_channels"]
ALL_VALUE_CHANNELS = {**CHANNEL_LAYOUTS, **{name: spec["layout"] for name, spec in EXTRA_CHANNEL_SPECS.items()}}
# 载荷 data_channels 只携带身份字段；allowed_source_policies 等契约规则不下发到载荷。
IDENTITY_FIELDS = ("name", "source_field", "units", "layout", "meaning", "truth")
TOP_REQUIRED = (
    "schema_version", "model_version", "solver_commit", "parameter_set",
    "grid_definition", "physical_time", "animation_time", "time_scale",
    "spatial_units", "vertical_units", "data_channels", "validation_status",
    "truth_label", "frames",
)
TOP_ALLOWED = set(TOP_REQUIRED)
GRID_REQUIRED = ("dimension", "n", "x", "dx", "unit_width_m", "initial_bed_elevation_m")
GRID_ALLOWED = set(GRID_REQUIRED)
PHYSICAL_REQUIRED = ("t_start_s", "t_end_s", "dt_ice_s", "dt_ero_s")
PHYSICAL_ALLOWED = set(PHYSICAL_REQUIRED)
ANIM_REQUIRED = ("frame_count", "frame_duration_s", "total_duration_s")
ANIM_ALLOWED = set(ANIM_REQUIRED)
SCALE_REQUIRED = ("acceleration_ratio", "interpretation")
SCALE_ALLOWED = {"acceleration_ratio", "interpretation", "vertical_exaggeration"}
STATUS_REQUIRED = ("data_integrity", "solver_consistency", "truth_label")
STATUS_ALLOWED = set(STATUS_REQUIRED)
CHANNEL_IDENTITY_REQUIRED = IDENTITY_FIELDS
FRAME_REQUIRED = (
    "frame_index", "source_step", "physical_time_s", "animation_time_s",
    "is_final", "interpolated", "channel_sources", "channels",
)
FRAME_ALLOWED = set(FRAME_REQUIRED)
TOL = 1e-9


def read_payload(path):
    """文件入口：读取/解码错误给出清晰输入错误，绝不冒充物理校验通过。"""
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError) as exc:
        raise ValueError("可视化数据文件读取或 JSON 解码失败: {}".format(exc)) from exc
    if not isinstance(data, dict):
        raise ValueError("可视化数据顶层必须为对象")
    if data.get("schema_version") != SCHEMA_VERSION:
        raise ValueError("可视化数据 schema_version 不匹配")
    if data.get("truth_label") != TRUTH_LABEL:
        raise ValueError("truth_label 非 P2 教学近似，拒绝导入")
    return data


def _finite(v):
    """严格有限数值检查：拒绝 bool/字符串/容器；超大整数按 float 转换失败处理，不抛异常。"""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return False
    if isinstance(v, int):
        try:
            converted = float(v)
        except (OverflowError, ValueError):
            return False
        return math.isfinite(converted)
    return math.isfinite(v)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _err(errors, category, message):
    errors.append("{}: {}".format(category, message))


def _check_number(value, label, errors, minimum=None, exclusive_minimum=None,
                  allow_null=False, category="NONFINITE", minimum_category="LEDGER"):
    if allow_null and value is None:
        return True
    if not _finite(value):
        _err(errors, category, label + " 非有限数值或类型非法")
        return False
    if minimum is not None and value < minimum:
        _err(errors, minimum_category,
             "{} 小于允许下限 {}".format(label, minimum))
        return False
    if exclusive_minimum is not None and value <= exclusive_minimum:
        _err(errors, category, "{} 必须大于 {}".format(label, exclusive_minimum))
        return False
    return True


def _check_int(value, label, errors, minimum=None, category="STRUCTURE"):
    """整数校验：拒 bool、低于下限；超大整数须能表示为有限 JS Number。

    JS 侧 JSON.parse 将超出 Number 表示范围的整数解析为 Infinity，
    Number.isInteger(Infinity) 为 false；Python 的任意精度 int 若不加此检查会接受同一载荷，
    造成双端判断不一致。对齐语义为「有限且为整数」，不引入 2^53 安全整数限制。
    """
    if not _is_int(value):
        _err(errors, category, "{} 非法整数".format(label))
        return False
    if not _finite(value):
        _err(errors, category, "{} 整数无法表示为有限 JS Number".format(label))
        return False
    if minimum is not None and value < minimum:
        _err(errors, category, "{} 整数低于下限 {}".format(label, minimum))
        return False
    return True


def _check_string(value, label, errors, min_length=1, category="SCHEMA"):
    if not isinstance(value, str) or len(value) < min_length:
        _err(errors, category, "{} 必须为长度 >= {} 的字符串".format(label, min_length))
        return False
    return True


def _check_object_shape(value, label, errors, required, allowed):
    if not isinstance(value, dict):
        _err(errors, "STRUCTURE", label + " 必须为对象")
        return False
    ok = True
    for key in required:
        if key not in value:
            _err(errors, "STRUCTURE", "{} 缺少必需字段 {}".format(label, key))
            ok = False
    for key in value:
        if key not in allowed:
            _err(errors, "STRUCTURE", "{} 额外字段 {}".format(label, key))
            ok = False
    return ok


def _check_array(value, label, errors, expected_len, minimum=None):
    if not isinstance(value, list):
        _err(errors, "LAYOUT", label + " 非数组")
        return False
    if len(value) != expected_len:
        _err(errors, "LAYOUT", "{} 长度 {} != {}".format(label, len(value), expected_len))
        return False
    ok = True
    for i, v in enumerate(value):
        if not _finite(v):
            _err(errors, "NONFINITE", "{}[{}] 非有限数值或类型非法".format(label, i))
            ok = False
        elif minimum is not None and v < minimum:
            _err(errors, "LEDGER", "{}[{}] 小于 {}".format(label, i, minimum))
            ok = False
    return ok


def _layout_array_length(layout, n):
    rule = LAYOUT_CONTRACT.get(layout)
    if not rule or rule.get("kind") != "array":
        return None
    marker = rule.get("length")
    if marker == "n":
        return n
    if marker == "n+1":
        return n + 1 if isinstance(n, int) else None
    return None


def _check_layout_value(value, layout, spec, label, n, errors):
    rule = LAYOUT_CONTRACT.get(layout)
    if not rule:
        _err(errors, "LAYOUT", "{} 布局 {} 未在身份定义中登记".format(label, layout))
        return False
    minimum = spec.get("minimum") if isinstance(spec, dict) else None
    if rule.get("kind") == "array":
        return _check_array(value, label, errors, _layout_array_length(layout, n), minimum)
    if rule.get("kind") == "number":
        return _check_number(value, label, errors, minimum=minimum)
    if rule.get("kind") == "object":
        if not isinstance(value, dict):
            _err(errors, "LAYOUT", label + " 非对象")
            return False
        keys = list(rule.get("keys", []))
        if set(value.keys()) != set(keys) or len(value) != len(keys):
            _err(errors, "LAYOUT", "{} 必须且仅含 {}".format(label, ",".join(keys)))
            return False
        ok = True
        for key in keys:
            if not _check_number(value[key], "{}.{}".format(label, key), errors,
                                 minimum=rule.get("minimum")):
                ok = False
        return ok
    _err(errors, "LAYOUT", "{} 未知布局规则 {}".format(label, rule.get("kind")))
    return False


def _check_channel_values(ch, n, label, errors):
    """ channels 必需字段/额外字段/布局/数值约束均由 CHANNEL_IDENTITY.json 派生。 """
    allowed = set(ALL_VALUE_CHANNELS)
    if not isinstance(ch, dict):
        _err(errors, "STRUCTURE", label + ": channels 非对象")
        return {}
    for name in allowed:
        if name not in ch:
            _err(errors, "STRUCTURE", "{}: channels 缺少 {}".format(label, name))
    for name in ch:
        if name not in allowed:
            _err(errors, "STRUCTURE", "{}: channels 额外字段 {}".format(label, name))
    results = {}
    for name, layout in CHANNEL_LAYOUTS.items():
        results[name] = _check_layout_value(
            ch.get(name), layout, CHANNEL_BY_NAME[name],
            "{}:{}".format(label, name), n, errors
        )
    for name, spec in EXTRA_CHANNEL_SPECS.items():
        results[name] = _check_layout_value(
            ch.get(name), spec.get("layout"), spec,
            "{}:{}".format(label, name), n, errors
        )
    return results


def _all_zero(value):
    keys = LAYOUT_CONTRACT.get("categories", {}).get("keys", [])
    if isinstance(value, list):
        return all(_finite(v) and v == 0 for v in value)
    if isinstance(value, dict):
        return all(_finite(value.get(k)) and value[k] == 0 for k in keys)
    return _finite(value) and value == 0


def _check_source_policy_semantic(sources, label, errors):
    """Schema 层等价检查：13 通道齐全、无额外通道、来源策略符合唯一身份定义。"""
    if not isinstance(sources, dict):
        _err(errors, "SOURCE_POLICY", label + ": channel_sources 非对象")
        return
    keys = set(k for k in sources if isinstance(k, str))
    for name in CHANNEL_NAMES:
        if name not in keys:
            _err(errors, "SOURCE_POLICY", label + ": 缺少来源 " + name)
    for name in keys:
        if name not in CHANNEL_NAMES:
            _err(errors, "SOURCE_POLICY", label + ": 未知来源通道 " + name)
    if len(keys) != len(CHANNEL_NAMES):
        _err(errors, "SOURCE_POLICY", "{}: 来源通道数 {} != {}".format(label, len(keys), len(CHANNEL_NAMES)))
    for name, policy in sources.items():
        allowed = ALLOWED_SOURCE_POLICIES.get(name)
        if allowed is None:
            _err(errors, "SOURCE_POLICY", "{}: {} 无来源策略定义".format(label, name))
        elif not isinstance(policy, str) or policy not in allowed:
            _err(errors, "SOURCE_POLICY", "{}: {} 来源策略 {} 未在身份定义中允许".format(label, name, policy))


def _check_channel_identity(channels, errors):
    if not isinstance(channels, list):
        _err(errors, "CHANNEL_IDENTITY", "data_channels 非数组")
        return
    if len(channels) != len(CHANNELS):
        _err(errors, "CHANNEL_IDENTITY", "通道数 {} != {}".format(len(channels), len(CHANNELS)))
    seen = set()
    for i, c in enumerate(channels):
        if not isinstance(c, dict):
            _err(errors, "CHANNEL_IDENTITY", "data_channels[{}] 非对象".format(i))
            continue
        name = c.get("name")
        if not isinstance(name, str) or not name:
            _err(errors, "CHANNEL_IDENTITY", "data_channels[{}].name 必须为非空字符串".format(i))
            continue
        if name in seen:
            _err(errors, "CHANNEL_IDENTITY", "通道名称重复 {}".format(name))
        seen.add(name)
        expected = CHANNEL_BY_NAME.get(name)
        if expected is None:
            _err(errors, "CHANNEL_IDENTITY", "未知通道 {}".format(name))
            continue
        for key in IDENTITY_FIELDS:
            if key not in c:
                _err(errors, "CHANNEL_IDENTITY", "{} 缺少 {}".format(name, key))
            elif c[key] != expected[key]:
                _err(errors, "CHANNEL_IDENTITY", "{}.{} 与身份定义不一致".format(name, key))
        extra = [k for k in c if k not in IDENTITY_FIELDS]
        if extra:
            _err(errors, "CHANNEL_IDENTITY", "{} 含额外字段 {}".format(name, ",".join(extra)))
    for name in CHANNEL_NAMES:
        if name not in seen:
            _err(errors, "CHANNEL_IDENTITY", "缺少通道 {}".format(name))


def _check_sources(sources, interpolated, modules, channels, label, errors):
    _check_source_policy_semantic(sources, label, errors)
    if not isinstance(sources, dict):
        return
    for name, policy in sources.items():
        allowed = ALLOWED_SOURCE_POLICIES.get(name)
        if not isinstance(policy, str) or policy not in SOURCE_POLICIES:
            _err(errors, "SOURCE_POLICY", "{}: {} 非法来源标签 {}".format(label, name, policy))
            continue
        if allowed is None or policy not in allowed:
            _err(errors, "SOURCE_POLICY", "{}: {} 来源策略 {} 未在身份定义中允许".format(label, name, policy))
            continue
        if interpolated:
            if policy != "interpolated:display-only":
                _err(errors, "INTERPOLATION", "{}: 插值帧 {} 未标 display-only".format(label, name))
            continue
        if policy == "interpolated:display-only":
            _err(errors, "INTERPOLATION", "{}: 非插值帧 {} 误标 display-only".format(label, name))
            continue
        if name in SOLVER_ONLY and policy != "solver-field":
            _err(errors, "SOURCE_POLICY", "{}: {} 必须为 solver-field".format(label, name))
        if name in DERIVED_ONLY and policy != "derived-from-solver-fields":
            _err(errors, "SOURCE_POLICY", "{}: {} 必须为 derived-from-solver-fields".format(label, name))
        if policy.startswith("contract-zero:"):
            contract = ZERO_CONTRACT.get(name)
            if contract is None:
                _err(errors, "SOURCE_POLICY", "{}: {} 不允许零值契约".format(label, name))
                continue
            if contract["policy"] != policy:
                _err(errors, "SOURCE_POLICY", "{}: {} 零值契约标签错误".format(label, name))
            module_state = modules.get(contract["module"], True) if isinstance(modules, dict) else True
            if module_state is not False:
                _err(errors, "SOURCE_POLICY", "{}: 模块 {} 未关闭，零值契约无效".format(label, contract["module"]))
            if not _all_zero(channels.get(name) if isinstance(channels, dict) else None):
                _err(errors, "ZERO_CONTRACT", "{}: {} 标为零值契约但数值非零".format(label, name))


def validate_payload(data):
    """纯 Python 双端等价数据校验；不依赖 bpy。

    FIX-04：覆盖 VISUALIZATION_SCHEMA.json 当前实际使用的全部规则；
    任意畸形结构均返回结构化 ok=false，不向调用者抛未处理异常。
    """
    errors = []
    if not isinstance(data, dict):
        return {"ok": False, "errors": ["STRUCTURE: 顶层非对象"], "categories": ["STRUCTURE"]}

    # 顶层结构与 Schema required/additionalProperties/常量字段。
    _check_object_shape(data, "顶层", errors, TOP_REQUIRED, TOP_ALLOWED)
    if data.get("schema_version") != SCHEMA_VERSION:
        _err(errors, "SCHEMA", "schema_version 不匹配")
    for key in ("model_version", "solver_commit"):
        _check_string(data.get(key), key, errors)
    if data.get("spatial_units") != "m" or data.get("vertical_units") != "m":
        _err(errors, "SCHEMA", "空间/垂直单位必须为 m")
    if data.get("truth_label") != TRUTH_LABEL:
        _err(errors, "SCHEMA", "truth_label 非 P2 教学近似")
    _check_channel_identity(data.get("data_channels"), errors)

    status = data.get("validation_status")
    if _check_object_shape(status, "validation_status", errors, STATUS_REQUIRED, STATUS_ALLOWED):
        for key in ("data_integrity", "solver_consistency"):
            if status.get(key) not in ("PASS", "FAIL"):
                _err(errors, "SCHEMA", "validation_status.{} 非法".format(key))
        if status.get("truth_label") != TRUTH_LABEL:
            _err(errors, "SCHEMA", "validation_status.truth_label 非 P2")

    grid = data.get("grid_definition")
    grid_ok = _check_object_shape(grid, "grid_definition", errors, GRID_REQUIRED, GRID_ALLOWED)
    if not grid_ok:
        grid = {}
    if grid.get("dimension") != 1 or not _is_int(grid.get("dimension")):
        _err(errors, "STRUCTURE", "grid_definition.dimension 必须为整数 1")
    n = grid.get("n")
    if not _check_int(n, "grid.n", errors, minimum=3):
        n = 0
    x_ok = _check_array(grid.get("x"), "grid.x", errors, n if n else 3)
    initial_bed = grid.get("initial_bed_elevation_m")
    bed_ok = _check_array(initial_bed, "grid.initial_bed_elevation_m", errors, n if n else 3)
    for key in ("dx", "unit_width_m"):
        _check_number(grid.get(key), "grid.{}".format(key), errors, exclusive_minimum=0,
                      category="STRUCTURE")
    if not x_ok:
        pass

    parameter_set = data.get("parameter_set")
    modules = parameter_set.get("modules") if isinstance(parameter_set, dict) else None
    if not isinstance(modules, dict):
        _err(errors, "STRUCTURE", "parameter_set.modules 必须为对象")
        modules = {}

    # physical_time：补齐 Schema 四项必需字段与范围。
    physical_raw = data.get("physical_time")
    _check_object_shape(physical_raw, "physical_time", errors, PHYSICAL_REQUIRED, PHYSICAL_ALLOWED)
    physical = physical_raw if isinstance(physical_raw, dict) else {}
    _check_number(physical.get("t_start_s"), "physical_time.t_start_s", errors,
                  minimum=0, category="TIME_MAPPING", minimum_category="TIME_MAPPING")
    _check_number(physical.get("t_end_s"), "physical_time.t_end_s", errors,
                  exclusive_minimum=0, category="TIME_MAPPING")
    _check_number(physical.get("dt_ice_s"), "physical_time.dt_ice_s", errors,
                  exclusive_minimum=0, category="TIME_MAPPING")
    if "dt_ero_s" not in physical:
        _err(errors, "TIME_MAPPING", "physical_time.dt_ero_s 缺失")
    _check_number(physical.get("dt_ero_s"), "physical_time.dt_ero_s", errors,
                  minimum=0, allow_null=True, category="TIME_MAPPING", minimum_category="TIME_MAPPING")

    anim_raw = data.get("animation_time")
    _check_object_shape(anim_raw, "animation_time", errors, ANIM_REQUIRED, ANIM_ALLOWED)
    anim = anim_raw if isinstance(anim_raw, dict) else {}
    frame_count_value = anim.get("frame_count")
    if not _check_int(frame_count_value, "animation_time.frame_count", errors,
                      minimum=1, category="TIME_MAPPING"):
        frame_count_value = None
    for key in ("frame_duration_s", "total_duration_s"):
        _check_number(anim.get(key), "animation_time.{}".format(key), errors,
                      exclusive_minimum=0, category="TIME_MAPPING")

    scale_raw = data.get("time_scale")
    _check_object_shape(scale_raw, "time_scale", errors, SCALE_REQUIRED, SCALE_ALLOWED)
    scale = scale_raw if isinstance(scale_raw, dict) else {}
    accel = scale.get("acceleration_ratio")
    accel_ok = _check_number(accel, "acceleration_ratio", errors,
                             exclusive_minimum=0, category="TIME_MAPPING")
    _check_string(scale.get("interpretation"), "time_scale.interpretation", errors,
                  category="TIME_MAPPING")
    if "vertical_exaggeration" in scale:
        _check_number(scale.get("vertical_exaggeration"), "vertical_exaggeration", errors,
                      minimum=1, category="TIME_MAPPING", minimum_category="TIME_MAPPING")

    frames = data.get("frames")
    if not isinstance(frames, list) or not frames:
        _err(errors, "STRUCTURE", "frames 必须为非空数组")
        frames = []
    frame_count = len(frames)
    if _is_int(frame_count_value) and frame_count_value != frame_count:
        _err(errors, "TIME_MAPPING", "animation_time.frame_count 与帧数不一致")
    if _finite(anim.get("frame_duration_s")) and _finite(anim.get("total_duration_s")):
        if not math.isclose(anim["total_duration_s"], frame_count * anim["frame_duration_s"],
                            rel_tol=0, abs_tol=TOL):
            _err(errors, "TIME_MAPPING", "animation_time.total_duration_s 映射错误")

    final_count = 0
    prior_time = None
    prior_step = None
    for idx, frame in enumerate(frames):
        label = "frame {}".format(idx)
        if not isinstance(frame, dict):
            _err(errors, "STRUCTURE", label + " 非对象")
            continue
        _check_object_shape(frame, label, errors, FRAME_REQUIRED, FRAME_ALLOWED)
        f_index = frame.get("frame_index")
        if not _check_int(f_index, label + ": frame_index", errors, minimum=0):
            pass
        elif f_index != idx:
            _err(errors, "STRUCTURE", label + ": frame_index 不连续")
        step = frame.get("source_step")
        if not _check_int(step, label + ": source_step", errors, minimum=0, category="TIME_MAPPING"):
            step = None
        elif prior_step is not None and step <= prior_step:
            _err(errors, "TIME_MAPPING", label + ": source_step 未递增")
        prior_step = step
        if not isinstance(frame.get("is_final"), bool):
            _err(errors, "STRUCTURE", label + ": is_final 非布尔")
        if not isinstance(frame.get("interpolated"), bool):
            _err(errors, "STRUCTURE", label + ": interpolated 非布尔")

        t = frame.get("physical_time_s")
        a = frame.get("animation_time_s")
        time_ok = _check_number(t, label + ": physical_time_s", errors,
                                minimum=0, minimum_category="STRUCTURE") \
            and _check_number(a, label + ": animation_time_s", errors,
                              minimum=0, minimum_category="STRUCTURE")
        if time_ok:
            if prior_time is not None and t <= prior_time:
                _err(errors, "TIME_MAPPING", label + ": 物理时间重复/倒退")
            prior_time = t
            if accel_ok and accel > 0 and not math.isclose(a, t / accel, rel_tol=0, abs_tol=TOL):
                _err(errors, "TIME_MAPPING", label + ": 动画时间映射错误")

        if frame.get("is_final") is True:
            final_count += 1
            if idx != frame_count - 1:
                _err(errors, "STRUCTURE", label + ": 非末帧标记 is_final")
        interpolated = frame.get("interpolated") is True
        if interpolated and frame.get("is_final") is True:
            _err(errors, "INTERPOLATION", label + ": 插值帧不可标 is_final")
        ch = frame.get("channels")
        _check_sources(frame.get("channel_sources"), interpolated, modules, ch, label, errors)
        array_ok = _check_channel_values(ch, n, label, errors)

        if n and all(array_ok.get(k, False) for k in ("z_b", "s", "H", "delta_z_b")) and bed_ok \
                and isinstance(ch, dict):
            z_b, s, thick, dz = ch["z_b"], ch["s"], ch["H"], ch["delta_z_b"]
            for i in range(n):
                if not math.isclose(s[i], z_b[i] + thick[i], rel_tol=0, abs_tol=TOL):
                    _err(errors, "GEOMETRY", "{}: s != z_b+H @{}".format(label, i))
                if not math.isclose(dz[i], z_b[i] - initial_bed[i], rel_tol=0, abs_tol=TOL):
                    _err(errors, "GEOMETRY", "{}: delta_z_b 与初始基底差值不一致 @{}".format(label, i))

    if frames and (final_count != 1 or not isinstance(frames[-1], dict)
                   or frames[-1].get("is_final") is not True):
        _err(errors, "STRUCTURE", "必须且只有末帧 is_final=true")

    if frames:
        first, last = frames[0], frames[-1]
        if isinstance(first, dict) and _finite(physical.get("t_start_s")) and _finite(first.get("physical_time_s")):
            if not math.isclose(physical["t_start_s"], first["physical_time_s"], rel_tol=0, abs_tol=TOL):
                _err(errors, "TIME_MAPPING", "physical_time.t_start_s 与首帧不一致")
        if isinstance(last, dict) and _finite(physical.get("t_end_s")) and _finite(last.get("physical_time_s")):
            if not math.isclose(physical["t_end_s"], last["physical_time_s"], rel_tol=0, abs_tol=TOL):
                _err(errors, "TIME_MAPPING", "physical_time.t_end_s 与末帧不一致")

    categories = sorted({e.split(":", 1)[0] for e in errors})
    endpoint_times = [f.get("physical_time_s") if isinstance(f, dict) else None
                      for f in frames[:1] + frames[-1:]]
    return {
        "ok": not errors,
        "errors": errors[:50],
        "error_count": len(errors),
        "categories": categories,
        "frames": frame_count,
        "grid_n": n,
        "identity_version": IDENTITY_VERSION,
        "source_policy_version": SOURCE_POLICY_VERSION,
        "layout_version": LAYOUT_VERSION,
        "unit_width_m": UNIT_WIDTH_M,
        "truth_label": data.get("truth_label"),
        "physical_time_s": endpoint_times,
        "acceleration_ratio": accel,
    }


def frame_metadata(data, frame, idx):
    ch = frame["channels"]
    return {
        "frame_index": frame["frame_index"],
        "source_step": frame["source_step"],
        "physical_time_s": frame["physical_time_s"],
        "animation_time_s": frame["animation_time_s"],
        "is_final": frame["is_final"],
        "interpolated": frame["interpolated"],
        "channel_sources": dict(frame["channel_sources"]),
        "V_ice_m3": ch["V_ice"],
        "V_transit_m3": ch["V_transit"],
        "V_deposit_m3": dict(ch["V_deposit"]),
        "V_export_m3": ch["V_export"],
        "delta_z_b_min_m": min(ch["delta_z_b"]),
        "truth_note": "V_deposit 为概念沉积账本，不代表真实沉积地形",
    }


def geometry_for_frame(xs, frame):
    """返回 (bed_verts, bed_faces, ice_verts, ice_faces)。1 BU = 1 m。"""
    n = len(xs)
    ch = frame["channels"]
    z_b = ch["z_b"]
    s = ch["s"]
    h = ch["H"]
    half = UNIT_WIDTH_M / 2.0
    bed_verts = []
    for x, z in zip(xs, z_b):
        bed_verts.append((x, -half, z))
        bed_verts.append((x, half, z))
    bed_faces = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n - 1)]

    ice_verts = []
    for x, z in zip(xs, s):
        ice_verts.append((x, -half, z))
        ice_verts.append((x, half, z))
    for x, z in zip(xs, z_b):
        ice_verts.append((x, -half, z))
        ice_verts.append((x, half, z))
    for i in range(n):
        if not math.isclose(s[i] - h[i], z_b[i], rel_tol=0, abs_tol=TOL):
            raise ValueError("frame {}: 冰体底部 s-H 与 z_b 不一致".format(frame["frame_index"]))
    ice_faces = []
    for i in range(n - 1):
        a, b = 4 * i, 4 * i + 4
        ice_faces.append((a, b, b + 1, a + 1))          # 顶部
        ice_faces.append((a + 2, a + 3, b + 3, b + 2))  # 底部
        ice_faces.append((a, a + 1, a + 3, a + 2))      # 侧面（单元级闭合）
        ice_faces.append((b, b + 2, b + 3, b + 1))
    if len(bed_verts) != 2 * n or len(ice_verts) != 4 * n:
        raise ValueError("顶点数量不符：bed={} ice={} n={}".format(len(bed_verts), len(ice_verts), n))
    return bed_verts, bed_faces, ice_verts, ice_faces


def _new_mesh_object(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def _assert_topology(obj, expected_vertices, expected_faces, frame_idx):
    if len(obj.data.vertices) != expected_vertices or len(obj.data.polygons) != expected_faces:
        raise ValueError("frame {}: 顶点/面数量与拓扑不一致".format(frame_idx))


def configure_scene(data, frames):
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0  # 1 Blender unit = 1 m
    frame_duration_s = float(data["animation_time"]["frame_duration_s"])
    fps_base = BLENDER_FPS * frame_duration_s
    scene.render.fps = BLENDER_FPS
    scene.render.fps_base = fps_base
    scene.frame_start = 1
    scene.frame_end = len(frames)
    scene["stage33_schema"] = data["schema_version"]
    scene["stage33_channel_identity"] = IDENTITY_VERSION
    scene["stage33_acceleration_ratio"] = data["time_scale"]["acceleration_ratio"]
    scene["stage33_truth_label"] = data["truth_label"]
    scene["stage33_blender_fps"] = BLENDER_FPS
    scene["stage33_blender_fps_base"] = fps_base
    scene["stage33_frame_duration_s"] = frame_duration_s
    scene["stage33_animation_total_duration_s"] = len(frames) * frame_duration_s
    scene["stage33_physical_to_animation_note"] = (
        "animation_time_s = physical_time_s / acceleration_ratio; "
        "Blender 播放帧率只控制展示节奏，不改变物理时间映射"
    )
    return scene, fps_base


def import_visualization(payload_path, out_blend=None):
    data = read_payload(payload_path)
    report = validate_payload(data)
    if not report["ok"]:
        raise ValueError("数据校验失败: " + "; ".join(report["errors"]))
    if bpy is None:
        raise RuntimeError("Blender/bpy 未安装：实际导入 NOT_RUN；已执行纯数据校验")

    frames = data["frames"]
    xs = data["grid_definition"]["x"]
    scene, fps_base = configure_scene(data, frames)
    bed_verts, bed_faces, ice_verts, ice_faces = geometry_for_frame(xs, frames[0])
    bed_obj = _new_mesh_object("stage33_bedrock", bed_verts, bed_faces)
    ice_obj = _new_mesh_object("stage33_ice", ice_verts, ice_faces)
    bed_obj["stage33_channel"] = "z_b（前后两排逐帧同步）"
    ice_obj["stage33_channel"] = "s / z_b（顶/底/两侧逐帧同步）"
    ice_obj["stage33_truth"] = TRUTH_LABEL
    ice_obj["stage33_deposit_note"] = "概念沉积账本，不生成真实沉积地形"

    metadata = []
    for idx, frame in enumerate(frames):
        bv, bf, iv, iff = geometry_for_frame(xs, frame)
        _assert_topology(bed_obj, 2 * len(xs), len(bf), idx)
        _assert_topology(ice_obj, 4 * len(xs), len(iff), idx)
        scene.frame_set(idx + 1)

        # 基底两排必须同时更新（FIX-01 修复点）。
        for vi, coord in enumerate(bv):
            bed_obj.data.vertices[vi].co = coord
            bed_obj.data.vertices[vi].keyframe_insert(data_path="co", frame=idx + 1)
        # 冰体 4 排（顶部两侧 + 底部两侧）逐帧一致更新。
        for vi, coord in enumerate(iv):
            ice_obj.data.vertices[vi].co = coord
            ice_obj.data.vertices[vi].keyframe_insert(data_path="co", frame=idx + 1)

        meta = frame_metadata(data, frame, idx)
        metadata.append(meta)
        scene["stage33_frame_{:04d}".format(idx)] = json.dumps(meta, ensure_ascii=False, sort_keys=True)

    text = bpy.data.texts.new("stage33_frame_metadata")
    text.write(json.dumps(metadata, ensure_ascii=False, indent=2))
    scene.frame_set(1)
    if out_blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    return {
        "frames": len(frames),
        "bed_object": bed_obj.name,
        "ice_object": ice_obj.name,
        "bed_vertices_per_frame": 2 * len(xs),
        "ice_vertices_per_frame": 4 * len(xs),
        "acceleration_ratio": data["time_scale"]["acceleration_ratio"],
        "blender_fps": BLENDER_FPS,
        "blender_fps_base": fps_base,
        "topology_consistent": True,
        "schema": data["schema_version"],
        "channel_identity": IDENTITY_VERSION,
        "blender_import": "RUN",
    }


def main():
    argv = sys.argv[1:]
    if "--validate" in argv:
        idx = argv.index("--validate")
        if idx + 1 >= len(argv):
            raise SystemExit("用法: python import_glacier.py --validate <visualization.json>")
        try:
            payload = read_payload(Path(argv[idx + 1]))
        except ValueError as exc:
            # 文件读取/JSON 解码失败是输入错误，结构化返回；绝不冒充物理校验通过。
            print(json.dumps({
                "ok": False,
                "errors": ["INPUT_ERROR: " + str(exc)],
                "error_count": 1,
                "categories": ["INPUT_ERROR"]
            }, ensure_ascii=False, indent=2))
            return
        print(json.dumps(validate_payload(payload), ensure_ascii=False, indent=2))
        return
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    if not argv:
        raise SystemExit("用法: blender -b --python import_glacier.py -- <visualization.json> [output.blend]")
    result = import_visualization(Path(argv[0]), Path(argv[1]) if len(argv) > 1 else None)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
