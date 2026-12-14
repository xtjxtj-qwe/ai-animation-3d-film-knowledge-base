"""Asset registry: what mechanisms exist, what they can do, how far they are proven.

The registry is the single answer to "the knowledge base already has a Geneva
drive - may I call it, and what does it accept?".  Two sources are merged:

1. **Authored profile** (this file) - the parts a human can state: names,
   capability vocabulary, ports, limitations, search keywords.
2. **Evidence** (``asset_discovery.py``) - the parts a machine can check:
   does the module import, do tests pass, is there a Blender readback file.

Evidence never inherits from a profile.  A profile cannot claim ``VERIFIED``;
only the evidence ladder can, and a missing file downgrades the level instead
of being silently trusted.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Iterable, Sequence

HERE = Path(__file__).resolve().parent
STAGE_ROOT = HERE.parent
REPO_ROOT = STAGE_ROOT.parents[1]
REGISTRY_PATH = HERE / "asset_registry.json"

VERIFICATION_LEVELS = ("VERIFIED", "DERIVED", "APPROXIMATION", "UNVERIFIED", "UNKNOWN")
_LEVEL_RANK = {name: i for i, name in enumerate(VERIFICATION_LEVELS)}  # lower index = stronger


# ---------------------------------------------------------------------------
# controlled capability vocabulary
# ---------------------------------------------------------------------------
CAPABILITIES = {
    "rotation_source": {
        "label_zh": "连续旋转输入",
        "port_in": "none",
        "port_out": "rotation",
        "note": "电机/手柄一类的连续转动源",
    },
    "rotation_reduction": {
        "label_zh": "减速与定比传动",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "恒定传动比，从动件转向与主动件相反（外啮合）",
    },
    "rotation_reversal": {
        "label_zh": "换向",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "输出角速度符号与输入相反，且比值固定",
    },
    "intermittent_indexing": {
        "label_zh": "间歇分度",
        "port_in": "rotation",
        "port_out": "rotation_intermittent",
        "note": "连续输入转成分度角 + 停歇（dwell）",
    },
    "rotation_to_translation": {
        "label_zh": "转动变直线",
        "port_in": "rotation",
        "port_out": "linear",
        "note": "凸轮/齿条/丝杆把转角换成直线位移",
    },
    "linear_push": {
        "label_zh": "推料往复",
        "port_in": "rotation",
        "port_out": "linear",
        "note": "带停歇的直线往复，用于推工件出工位",
    },
    "clamping": {
        "label_zh": "夹紧",
        "port_in": "rotation",
        "port_out": "linear",
        "note": "夹爪/压脚的小行程直线夹紧",
    },
    "clamping_lock": {
        "label_zh": "过中心锁止",
        "port_in": "rotation",
        "port_out": "linear",
        "note": "肘节过死点后靠几何自锁保持夹紧",
    },
    "parallel_offset_coupling": {
        "label_zh": "平行偏置联轴",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "1:1 传扭，允许两轴横向偏心",
    },
    "angle_transmission": {
        "label_zh": "相交轴传动",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "两轴有夹角时的角传动",
    },
    "constant_velocity_joint": {
        "label_zh": "等速万向节",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "双万向节相位补偿后的近似等速输出",
    },
    "torque_interruption": {
        "label_zh": "转矩接通/切断",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "离合器式接合与打滑",
    },
    "braking": {
        "label_zh": "制动",
        "port_in": "rotation",
        "port_out": "none",
        "note": "摩擦制动，消耗动能",
    },
    "fixed_ratio_belt": {
        "label_zh": "带传动定比",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "两轮中心距可调、同向传动",
    },
    "fixed_ratio_chain": {
        "label_zh": "链传动定比",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "链节啮合、同向传动、有多边形效应",
    },
    "linear_advance": {
        "label_zh": "螺旋直线推进",
        "port_in": "rotation",
        "port_out": "linear",
        "note": "丝杆螺母，导程决定每转位移",
    },
    "self_locking": {
        "label_zh": "自锁",
        "port_in": "torque",
        "port_out": "none",
        "note": "摩擦角条件满足时的不可逆传动",
    },
    "torque_split": {
        "label_zh": "转矩分流",
        "port_in": "rotation",
        "port_out": "rotation",
        "note": "差速器的双输出",
    },
    "unidirectional_indexing": {
        "label_zh": "单向分度",
        "port_in": "rotation",
        "port_out": "rotation_intermittent",
        "note": "棘轮只允许一个方向步进",
    },
    "quick_return": {
        "label_zh": "急回",
        "port_in": "rotation",
        "port_out": "linear",
        "note": "工作行程慢、回程快",
    },
    "phase_scheduling": {
        "label_zh": "多机构相位编排",
        "port_in": "rotation",
        "port_out": "rotation_intermittent",
        "note": "组合装置：分度 + 推料 + 工件流转",
    },
    "workpiece_transfer": {
        "label_zh": "工件流转",
        "port_in": "rotation_intermittent",
        "port_out": "linear",
        "note": "把工件从上料位送到下料位",
    },
}


# ---------------------------------------------------------------------------
# authored profiles
# ---------------------------------------------------------------------------
def _port(name: str, kind: str, unit: str, note: str = "") -> dict:
    return {"name": name, "kind": kind, "unit": unit, "note": note}


PROFILES: list = [
    {
        "asset_id": "MECH-GNV-001",
        "experiment": "MechanicalGenevaDrive01",
        "name": "外日内瓦槽轮分度机构",
        "name_en": "External Geneva drive (Maltese cross)",
        "category": "mechanism",
        "role": "indexer",
        "capabilities": ["intermittent_indexing"],
        "inputs": [_port("crank_angle_rad", "rotation", "rad", "曲柄连续转角")],
        "outputs": [
            _port("table_angle_rad", "rotation_intermittent", "rad", "槽轮转角，阶梯式负向"),
            _port("index_fraction", "ratio", "1", "当前分度区间内的进度 0..1"),
            _port("output_omega_ratio", "ratio", "1", "瞬时速比，停歇期为 0"),
        ],
        "module_entry": "reusable",
        "module_symbols": ["GenevaSpec", "GenevaDrive", "GenevaState", "build_geneva_wheel", "build_lock_cam", "build_crank_arm"],
        "adapter": "geneva",
        "dependencies": [],
        "parameters": {"slots": 4, "center_distance_m": 0.220, "thickness_m": 0.022},
        "limitations": [
            "理想槽线运动学，无销/槽接触、间隙、冲击",
            "锁止弧为近似 C 形，不是共轭锁止面",
            "分度角固定为 360/slots，不能连续调速",
        ],
        "keywords": ["geneva", "日内瓦", "槽轮", "分度", "间歇", "indexing", "maltese", "dwell"],
        "geometry_recipe": "geneva_set",
    },
    {
        "asset_id": "MECH-GPR-001",
        "experiment": "MechanicalGearPair01",
        "name": "外啮合直齿轮副",
        "name_en": "External spur gear pair",
        "category": "mechanism",
        "role": "reducer",
        "capabilities": ["rotation_reduction", "rotation_reversal"],
        "inputs": [_port("driver_angle_rad", "rotation", "rad", "主动轮转角")],
        "outputs": [
            _port("driven_angle_rad", "rotation", "rad", "从动轮转角（反向）"),
            _port("ratio_abs", "ratio", "1", "z2/z1"),
            _port("center_distance_m", "length", "m", "标准中心距"),
        ],
        "module_entry": "reusable",
        "module_symbols": ["SpurGear", "ExternalGearPair", "standard_external_pair", "center_positions"],
        "adapter": "gear_pair",
        "dependencies": [],
        "parameters": {"module_m": 0.004, "driver_teeth": 12, "driven_teeth": 36},
        "limitations": [
            "刚体运动学，未求解齿面接触、重合度、强度",
            "相位约定要求从动轮为偶数齿",
            "齿根为径向段 + 圆弧近似",
        ],
        "keywords": ["gear", "齿轮", "齿轮副", "减速", "spur", "reduction", "ratio", "外啮合"],
        "geometry_recipe": "spur_gear",
    },
    {
        "asset_id": "MECH-CAM-001",
        "experiment": "MechanicalCamFollower01",
        "name": "盘形凸轮—直动从动件",
        "name_en": "Radial cam with translating follower",
        "category": "mechanism",
        "role": "cam",
        "capabilities": ["rotation_to_translation", "linear_push"],
        "inputs": [
            _port("cam_angle_rad", "rotation", "rad", "凸轮转角"),
        ],
        "outputs": [
            _port("lift_m", "linear", "m", "从动件升程 0..h"),
            _port("velocity_m_s", "linear", "m/s", "从动件速度"),
            _port("phase", "state", "-", "dwell_low / rise / dwell_high / return"),
        ],
        "module_entry": "reusable",
        "module_symbols": ["CamMotion", "PhaseConfig", "MotionSample"],
        "adapter": "cam_follower",
        "dependencies": [],
        "parameters": {"law": "345", "lift_m": 0.110, "rise_start_deg": 165.6, "rise_end_deg": 187.2, "high_dwell_end_deg": 223.2, "return_end_deg": 295.2},
        "limitations": [
            "只有运动规律，无弹簧预紧、接触力、压力角校核",
            "升程/回程边界角度必须严格递增",
            "滚子自转与导轨间隙未建模",
        ],
        "keywords": ["cam", "凸轮", "从动件", "follower", "升程", "lift", "3-4-5", "推料"],
        "geometry_recipe": "cam_disc",
    },
    {
        "asset_id": "MECH-TGL-001",
        "experiment": "MechanicalToggleLinkage01",
        "name": "肘节夹紧机构",
        "name_en": "Toggle clamp linkage",
        "category": "mechanism",
        "role": "clamp",
        "capabilities": ["clamping", "clamping_lock"],
        "inputs": [_port("cam_angle_rad", "rotation", "rad", "驱动凸轮/摇杆的轴转角；adapter 把它映射成 phi")],
        "outputs": [
            _port("joint", "point2d", "m", "肘节铰点 (x, z)"),
            _port("pin", "point2d", "m", "曲柄销 (x, z)"),
            _port("pad_z_m", "linear", "m", "压脚中心高度"),
            _port("gap_m", "length", "m", "压脚与工件顶面间隙"),
            _port("mechanical_gain", "ratio", "1", "dx/dy 位移放大比（力放大指标）"),
            _port("locked", "state", "-", "过中心锁止判定"),
        ],
        "module_entry": "reusable",
        "module_symbols": ["ToggleSpec", "ToggleDrive", "ToggleState", "link_between", "build_crank_disk", "build_clamp_pad"],
        "adapter": "toggle",
        "dependencies": [],
        "parameters": {"crank_radius_m": 0.035, "input_link_m": 0.095, "output_link_m": 0.075},
        "limitations": [
            "平面刚性两杆闭链，未求解弹性、铰间隙、摩擦",
            "夹紧行程本身很小（本参数约 3.8 mm），靠力放大而非行程",
            "`locked` 只是到达运动学限位，不是载荷自锁证明",
        ],
        "keywords": ["toggle", "肘节", "夹紧", "clamp", "过中心", "over-centre", "锁止", "压脚"],
        "geometry_recipe": "toggle_set",
    },
    {
        "asset_id": "MECH-SLC-001",
        "experiment": "MechanicalSliderCrank01",
        "name": "曲柄滑块机构",
        "name_en": "Slider-crank mechanism",
        "category": "mechanism",
        "role": "pusher_alt",
        "capabilities": ["rotation_to_translation", "linear_push"],
        "inputs": [_port("crank_angle_rad", "rotation", "rad", "曲柄转角")],
        "outputs": [
            _port("slider_x_m", "linear", "m", "滑块位移（已乘 scale_m）"),
            _port("velocity_m_s", "linear", "m/s", "滑块速度"),
            _port("rod_angle_rad", "rotation", "rad", "连杆摆角"),
        ],
        "module_entry": "scripts/slider_kinematics.py",
        "module_entry_mode": "file",
        "module_symbols": ["solve", "unwrap_deg"],
        "adapter": "slider_crank",
        "dependencies": [],
        "parameters": {"r": 1.0, "rod_l": 3.0, "scale_m": 0.05},
        "limitations": [
            "旧实验没有 reusable 包，只能按文件适配（adapter 层承担）",
            "模块内把 omega 写死为 360 deg/s，速度需重标定",
            "尺寸以 r=1/L=3 的无量纲值给出，必须乘 scale 才能进场景",
        ],
        "keywords": ["slider crank", "曲柄滑块", "往复", "推料", "reciprocating"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-IDX-001",
        "experiment": "MechanicalIndexingAssembly01",
        "name": "间歇送料组合装置",
        "name_en": "Indexing-and-pusher assembly",
        "category": "assembly",
        "role": "reference_assembly",
        "capabilities": ["phase_scheduling", "workpiece_transfer", "intermittent_indexing", "linear_push"],
        "inputs": [_port("time_s", "time", "s", "绝对时间")],
        "outputs": [
            _port("table_angle_rad", "rotation_intermittent", "rad", "工作台角"),
            _port("pusher_x_m", "linear", "m", "推料头位置"),
            _port("cam_lift_m", "linear", "m", "推料凸轮升程"),
            _port("phase", "state", "-", "七段相位名"),
        ],
        "module_entry": "reusable",
        "module_symbols": ["IndexingSpec", "IndexingAssemblyDrive", "AssemblyState", "phase_at"],
        "adapter": None,
        "dependencies": ["MECH-GNV-001", "MECH-CAM-001"],
        "parameters": {"cycle_seconds": 3.0, "cam_lift_m": 0.140},
        "limitations": [
            "整机相位写死在一张表里，不能换机构组合",
            "工件只沿 X 推、不建模掉落与卡料",
            "喂料与分度起始有 4% 重叠，属教学取舍",
        ],
        "keywords": ["间歇送料", "indexing assembly", "组合装置", "workpiece", "节拍"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-UJ-001",
        "experiment": "MechanicalUniversalJoint01",
        "name": "十字轴万向节",
        "name_en": "Cardan (cross-trunion) universal joint",
        "category": "mechanism",
        "role": "coupling",
        "capabilities": ["angle_transmission"],
        "inputs": [_port("theta_rad", "rotation", "rad", "主动叉转角")],
        "outputs": [
            _port("phi_rad", "rotation", "rad", "从动叉转角"),
            _port("ratio", "ratio", "1", "瞬时速比"),
        ],
        "module_entry": "reusable",
        "module_symbols": ["UJSpec", "UniversalJoint", "build_fork", "build_cross", "build_tube"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"angle_deg": 12.0},
        "limitations": ["刚性运动学，无二次力矩、轴承载荷、间隙", "夹角 > 30 deg 未做样片验证"],
        "keywords": ["universal joint", "万向节", "十字轴", "cardan", "夹角"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-DUJ-001",
        "experiment": "MechanicalDoubleUniversalJoint01",
        "name": "双万向节等速补偿",
        "name_en": "Double Cardan joint",
        "category": "mechanism",
        "role": "coupling",
        "capabilities": ["constant_velocity_joint", "angle_transmission"],
        "inputs": [_port("theta_rad", "rotation", "rad", "主动叉转角")],
        "outputs": [_port("phi_rad", "rotation", "rad", "输出转角"), _port("ripple", "ratio", "1", "残余波动")],
        "module_entry": "reusable",
        "module_symbols": ["DoubleUJSpec", "DoubleUniversalJoint"],
        "adapter": None,
        "dependencies": ["MECH-UJ-001"],
        "parameters": {"psi_deg": 90.0},
        "limitations": ["中间轴弯振与临界转速未建模", "只有三组固定工况"],
        "keywords": ["double cardan", "双万向节", "等速", "constant velocity"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-OLH-001",
        "experiment": "MechanicalOldhamCoupling01",
        "name": "Oldham 十字滑块联轴器",
        "name_en": "Oldham coupling",
        "category": "mechanism",
        "role": "coupling",
        "capabilities": ["parallel_offset_coupling"],
        "inputs": [_port("theta_rad", "rotation", "rad", "输入轴转角")],
        "outputs": [_port("phi_rad", "rotation", "rad", "输出轴转角 1:1"), _port("centre", "point2d", "m", "中间盘盘心")],
        "module_entry": "reusable",
        "module_symbols": ["OldhamSpec", "OldhamCoupling", "mesh_box", "mesh_cylinder"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"offset_m": 0.008},
        "limitations": ["榫槽摩擦磨损、空程、盘不平衡未建模", "槽必须严格垂直，否则过约束"],
        "keywords": ["oldham", "十字滑块", "联轴器", "偏置", "offset coupling"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-CLB-001",
        "experiment": "MechanicalClutchBrake01",
        "name": "多片离合器与盘式制动器",
        "name_en": "Multi-plate clutch and disc brake",
        "category": "mechanism",
        "role": "torque_control",
        "capabilities": ["torque_interruption", "braking"],
        "inputs": [_port("engagement", "ratio", "1", "接合度 0..1"), _port("omega_in_rad_s", "rotation", "rad/s", "输入角速度")],
        "outputs": [_port("omega_out_rad_s", "rotation", "rad/s", "负载角速度"), _port("slip", "ratio", "1", "打滑量"), _port("torque_nm", "torque", "N*m", "传递转矩")],
        "module_entry": "reusable",
        "module_symbols": ["ClutchSpec", "BrakeSpec", "CombinedDrive", "clutch_stack_offsets"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"plates": 3, "mu": 0.28, "force_n": 1800.0},
        "limitations": ["μ 不随速度/温度变化，静动摩擦不分", "无热传导、磨损寿命、粘滑"],
        "keywords": ["clutch", "离合器", "brake", "制动", "摩擦", "接合"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-DRV-001",
        "experiment": "MechanicalDrivetrainAssembly01",
        "name": "完整轴系动力传动组合",
        "name_en": "Full drivetrain assembly",
        "category": "assembly",
        "role": "reference_assembly",
        "capabilities": ["phase_scheduling", "angle_transmission", "parallel_offset_coupling", "torque_interruption", "braking"],
        "inputs": [_port("time_s", "time", "s", "绝对时间")],
        "outputs": [_port("theta_load", "rotation", "rad", "负载轴转角"), _port("phase", "state", "-", "六段相位")],
        "module_entry": "reusable",
        "module_symbols": ["DrivetrainSpec", "Drivetrain", "CycleSchedule"],
        "adapter": None,
        "dependencies": ["MECH-UJ-001", "MECH-OLH-001", "MECH-CLB-001"],
        "parameters": {"cycle_s": 2.5, "alpha_deg": 12.0},
        "limitations": ["单负载拓扑，未并入齿轮副/差速器", "无转子动力学、承载、装配公差"],
        "keywords": ["drivetrain", "轴系", "传动链", "转矩竞争", "组合"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-RKP-001",
        "experiment": "MechanicalRackPinion01",
        "name": "齿轮齿条",
        "name_en": "Rack and pinion",
        "category": "mechanism",
        "role": "linear_drive",
        "capabilities": ["rotation_to_translation"],
        "inputs": [_port("pinion_angle_rad", "rotation", "rad", "小齿轮转角")],
        "outputs": [_port("rack_x_m", "linear", "m", "齿条位移"), _port("velocity_m_s", "linear", "m/s", "齿条速度")],
        "module_entry": "reusable",
        "module_symbols": ["RackPinionPair", "RackSpec"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"module_m": 0.004},
        "limitations": ["导轨间隙、齿侧间隙、负载/摩擦未建模", "只有刚体运动学与离散重叠筛查"],
        "keywords": ["rack", "齿条", "齿轮齿条", "直线", "pinion"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-PLG-001",
        "experiment": "MechanicalPlanetaryGear01",
        "name": "简单行星齿轮排",
        "name_en": "Simple planetary gear set",
        "category": "mechanism",
        "role": "reducer",
        "capabilities": ["rotation_reduction"],
        "inputs": [_port("sun_angle_rad", "rotation", "rad", "太阳轮转角")],
        "outputs": [_port("carrier_angle_rad", "rotation", "rad", "行星架转角")],
        "module_entry": "reusable",
        "module_symbols": ["PlanetarySpec", "PlanetaryTrain"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"sun_teeth": 24, "ring_teeth": 72},
        "limitations": ["内齿圈为二维近似", "行星轮均载、轴承、效率未建模"],
        "keywords": ["planetary", "行星", "行星轮", "减速"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-BLT-001",
        "experiment": "MechanicalBeltDrive01",
        "name": "带传动",
        "name_en": "Belt drive",
        "category": "mechanism",
        "role": "reducer",
        "capabilities": ["fixed_ratio_belt", "rotation_reduction"],
        "inputs": [_port("driver_angle_rad", "rotation", "rad", "主动带轮转角")],
        "outputs": [_port("driven_angle_rad", "rotation", "rad", "从动带轮转角")],
        "module_entry": "reusable",
        "module_symbols": ["BeltSpec", "BeltDrive"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"ratio": 2.0},
        "limitations": ["无弹性伸长、打滑、张力、寿命", "带体为刚性中心线"],
        "keywords": ["belt", "带传动", "皮带", "同向"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-CHN-001",
        "experiment": "MechanicalChainDrive01",
        "name": "链传动",
        "name_en": "Chain drive",
        "category": "mechanism",
        "role": "reducer",
        "capabilities": ["fixed_ratio_chain", "rotation_reduction"],
        "inputs": [_port("driver_angle_rad", "rotation", "rad", "主动链轮转角")],
        "outputs": [_port("driven_angle_rad", "rotation", "rad", "从动链轮转角"), _port("polygon_speed_residual", "ratio", "1", "多边形速度残差")],
        "module_entry": "reusable",
        "module_symbols": ["ChainSpec", "ChainDrive", "PolygonChainPath"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"pitch_m": 0.009525},
        "limitations": ["滚子/轮齿接触、销轴间隙、张力未建模", "链轮齿形为示意轮廓"],
        "keywords": ["chain", "链传动", "链条", "多边形"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-SCR-001",
        "experiment": "MechanicalScrewDrive01",
        "name": "丝杆螺母传动",
        "name_en": "Lead screw drive",
        "category": "mechanism",
        "role": "linear_drive",
        "capabilities": ["linear_advance", "self_locking"],
        "inputs": [_port("screw_angle_rad", "rotation", "rad", "丝杆转角")],
        "outputs": [_port("nut_x_m", "linear", "m", "螺母位移"), _port("self_locking", "state", "-", "tanλ<μ 指示")],
        "module_entry": "reusable",
        "module_symbols": ["ScrewSpec", "ScrewDrive"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"lead_m": 0.004},
        "limitations": ["牙侧接触、效率、温升、寿命未建模", "自锁只是几何/摩擦指示"],
        "keywords": ["screw", "丝杆", "丝杠", "螺母", "lead screw"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-WRM-001",
        "experiment": "MechanicalWormGear01",
        "name": "蜗轮蜗杆",
        "name_en": "Worm gear",
        "category": "mechanism",
        "role": "reducer",
        "capabilities": ["rotation_reduction", "self_locking"],
        "inputs": [_port("worm_angle_rad", "rotation", "rad", "蜗杆转角")],
        "outputs": [_port("wheel_angle_rad", "rotation", "rad", "蜗轮转角")],
        "module_entry": "reusable",
        "module_symbols": ["WormSpec", "WormGear"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"starts": 1, "wheel_teeth": 30},
        "limitations": ["共轭齿面、接触斑、效率、温升未建模", "反驱/自锁不可当作安全结论"],
        "keywords": ["worm", "蜗轮", "蜗杆", "大减速比", "自锁"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-BVL-001",
        "experiment": "MechanicalBevelGear01",
        "name": "直齿锥齿轮",
        "name_en": "Straight bevel gear pair",
        "category": "mechanism",
        "role": "angle_transmission",
        "capabilities": ["angle_transmission", "rotation_reduction"],
        "inputs": [_port("pinion_angle_rad", "rotation", "rad", "小锥齿轮转角")],
        "outputs": [_port("gear_angle_rad", "rotation", "rad", "大锥齿轮转角")],
        "module_entry": "reusable",
        "module_symbols": ["BevelSpec", "BevelPair"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"shaft_angle_deg": 90.0},
        "limitations": ["矩形/梯形块齿，不是共轭齿面", "接触斑、强度、噪声未建模"],
        "keywords": ["bevel", "锥齿轮", "90度", "相交轴"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-DIF-001",
        "experiment": "MechanicalDifferential01",
        "name": "开放式差速器",
        "name_en": "Open differential",
        "category": "mechanism",
        "role": "splitter",
        "capabilities": ["torque_split"],
        "inputs": [_port("carrier_angle_rad", "rotation", "rad", "行星架转角")],
        "outputs": [_port("left_angle_rad", "rotation", "rad", "左半轴"), _port("right_angle_rad", "rotation", "rad", "右半轴")],
        "module_entry": "reusable",
        "module_symbols": ["DifferentialSpec", "OpenDifferential"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"side_teeth": 20},
        "limitations": ["无扭矩分配、摩擦、限滑", "只做对称等齿数教学运动学"],
        "keywords": ["differential", "差速器", "半轴", "分流"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-RAT-001",
        "experiment": "MechanicalRatchetPawl01",
        "name": "棘轮棘爪",
        "name_en": "Ratchet and pawl",
        "category": "mechanism",
        "role": "indexer",
        "capabilities": ["unidirectional_indexing"],
        "inputs": [_port("drive_angle_rad", "rotation", "rad", "驱动摆角")],
        "outputs": [_port("wheel_angle_rad", "rotation_intermittent", "rad", "棘轮角"), _port("holding", "state", "-", "是否被棘爪挡住")],
        "module_entry": "reusable",
        "module_symbols": ["RatchetSpec", "RatchetDrive"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"teeth": 24},
        "limitations": ["齿面法向力、弹簧、冲击、越齿失效未建模", "单向性只是模型约定"],
        "keywords": ["ratchet", "棘轮", "棘爪", "单向"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "MECH-WQR-001",
        "experiment": "MechanicalWhitworthQuickReturn01",
        "name": "Whitworth 急回机构",
        "name_en": "Whitworth quick-return",
        "category": "mechanism",
        "role": "pusher_alt",
        "capabilities": ["quick_return", "rotation_to_translation"],
        "inputs": [_port("crank_angle_rad", "rotation", "rad", "曲柄转角")],
        "outputs": [_port("ram_x_m", "linear", "m", "滑枕位移"), _port("return_ratio", "ratio", "1", "急回系数")],
        "module_entry": "reusable",
        "module_symbols": ["WhitworthSpec", "WhitworthDrive"],
        "adapter": None,
        "dependencies": [],
        "parameters": {"ratio": 0.5},
        "limitations": ["销/槽接触力、死点冲击、驱动扭矩未建模", "连杆长度按过中心反推"],
        "keywords": ["whitworth", "急回", "quick return", "牛头刨"],
        "geometry_recipe": None,
    },
    {
        "asset_id": "INTF-TRN-001",
        "experiment": "MechanicalTransmissionAPI",
        "name": "传动模块接口加固",
        "name_en": "Transmission API guard",
        "category": "interface",
        "role": "guard",
        "capabilities": [],
        "inputs": [],
        "outputs": [],
        "module_entry": None,
        "module_symbols": [],
        "adapter": None,
        "dependencies": [],
        "parameters": {},
        "limitations": ["只提供构造期参数检查，不是机构", "没有可调用运动学"],
        "keywords": ["api", "接口", "guard", "参数校验"],
        "geometry_recipe": None,
    },
]

LEGACY_PROFILES: list = [
    {
        "asset_id": "MECH-FBR-001",
        "experiment": "MechanicalFourBar01",
        "name": "四杆机构（历史实验）",
        "name_en": "Four-bar linkage (legacy)",
        "category": "mechanism_legacy",
        "role": "linkage",
        "capabilities": [],
        "limitations": ["没有 reusable 包，只有脚本与样片", "不能作为场景模块直接调用"],
        "keywords": ["four bar", "四杆", "连杆"],
    },
    {
        "asset_id": "MECH-HGP-001",
        "experiment": "MechanicalHingePiston01",
        "name": "铰链活塞（历史实验）",
        "name_en": "Hinge piston (legacy)",
        "category": "mechanism_legacy",
        "role": "actuator",
        "capabilities": [],
        "limitations": ["没有 reusable 包，只有脚本与样片", "不能作为场景模块直接调用"],
        "keywords": ["hinge", "piston", "活塞", "铰链"],
    },
]


# ---------------------------------------------------------------------------
# record
# ---------------------------------------------------------------------------
@dataclass
class AssetRecord:
    asset_id: str
    name: str
    name_en: str
    category: str
    capabilities: list = field(default_factory=list)
    inputs: list = field(default_factory=list)
    outputs: list = field(default_factory=list)
    module_entry: str | None = None
    module_entry_mode: str = "package"
    module_symbols: list = field(default_factory=list)
    adapter: str | None = None
    dependencies: list = field(default_factory=list)
    verification_level: str = "UNKNOWN"
    limitations: list = field(default_factory=list)
    source_path: str = ""
    keywords: list = field(default_factory=list)
    role: str = ""
    parameters: dict = field(default_factory=dict)
    geometry_recipe: str | None = None
    executable: bool = False
    evidence: dict = field(default_factory=dict)
    declared_status: str = "UNKNOWN"
    notes: list = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)

    # -- small helpers ---------------------------------------------------
    @property
    def level_rank(self) -> int:
        return _LEVEL_RANK.get(self.verification_level, len(VERIFICATION_LEVELS))

    @property
    def input_kinds(self) -> set:
        return {p.get("kind") for p in self.inputs}

    @property
    def output_kinds(self) -> set:
        return {p.get("kind") for p in self.outputs}

    def haystack(self) -> str:
        parts = [self.asset_id, self.name, self.name_en, self.category, self.role,
                 *self.capabilities, *self.keywords]
        return " ".join(str(p) for p in parts).lower()


@dataclass
class Registry:
    assets: list
    skipped: list = field(default_factory=list)
    scanned_at: str = ""
    repo_root: str = ""
    version: str = "1.0"

    def __iter__(self):
        return iter(self.assets)

    def __len__(self) -> int:
        return len(self.assets)

    def ids(self) -> list:
        return [a.asset_id for a in self.assets]

    def to_dict(self) -> dict:
        return {
            "version": self.version,
            "repo_root": self.repo_root,
            "scanned_at": self.scanned_at,
            "asset_count": len(self.assets),
            "capability_vocabulary": CAPABILITIES,
            "assets": [a.to_dict() for a in self.assets],
            "skipped": self.skipped,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "Registry":
        assets = [AssetRecord(**item) for item in data.get("assets", [])]
        return cls(
            assets=assets,
            skipped=list(data.get("skipped", [])),
            scanned_at=data.get("scanned_at", ""),
            repo_root=data.get("repo_root", ""),
            version=data.get("version", "1.0"),
        )


# ---------------------------------------------------------------------------
# queries
# ---------------------------------------------------------------------------
def _match_text(record: AssetRecord, query: str) -> bool:
    if not query:
        return True
    return query.strip().lower() in record.haystack()


def _apply_filters(record: AssetRecord, filters: dict) -> bool:
    for key, value in (filters or {}).items():
        if key == "capabilities":
            wanted = value if isinstance(value, (list, tuple, set)) else [value]
            if not set(wanted) <= set(record.capabilities):
                return False
        elif key == "any_capability":
            wanted = value if isinstance(value, (list, tuple, set)) else [value]
            if not set(wanted) & set(record.capabilities):
                return False
        elif key == "category":
            wanted = value if isinstance(value, (list, tuple, set)) else [value]
            if record.category not in wanted:
                return False
        elif key == "executable":
            if bool(record.executable) != bool(value):
                return False
        elif key == "adapter":
            if record.adapter != value:
                return False
        elif key == "verification_level":
            if record.level_rank > _LEVEL_RANK.get(str(value), 99):
                return False
        elif key == "min_verification":
            if record.level_rank > _LEVEL_RANK.get(str(value), 99):
                return False
        elif key == "input_kind":
            if value not in record.input_kinds:
                return False
        elif key == "output_kind":
            if value not in record.output_kinds:
                return False
        elif key == "asset_id":
            wanted = value if isinstance(value, (list, tuple, set)) else [value]
            if record.asset_id not in wanted:
                return False
        elif key == "role":
            if record.role != value:
                return False
        elif key == "has_capability":
            if value not in record.capabilities:
                return False
        else:
            raise ValueError(f"unknown filter key: {key}")
    return True


def search_assets(registry, query: str = "", filters: dict | None = None) -> list:
    """Deterministic search: strongest verification first, then asset_id."""
    if isinstance(registry, (str, Path)):
        registry = load_registry(registry)
    results = [r for r in registry.assets if _match_text(r, query) and _apply_filters(r, filters)]
    results.sort(key=lambda r: (r.level_rank, r.asset_id))
    return results


def get_asset(registry, asset_id: str) -> AssetRecord:
    if isinstance(registry, (str, Path)):
        registry = load_registry(registry)
    for record in registry.assets:
        if record.asset_id == asset_id:
            return record
    raise KeyError(f"asset not found: {asset_id}")


def assets_with_capability(registry, capability: str, **filters) -> list:
    filters["has_capability"] = capability
    return search_assets(registry, "", filters)


# ---------------------------------------------------------------------------
# persistence
# ---------------------------------------------------------------------------
def save_registry(registry: Registry, path: str | Path | None = None) -> Path:
    target = Path(path) if path else REGISTRY_PATH
    target.write_text(json.dumps(registry.to_dict(), indent=2, ensure_ascii=False), encoding="utf-8")
    return target


def load_registry(path: str | Path | None = None) -> Registry:
    target = Path(path) if path else REGISTRY_PATH
    if not target.exists():
        raise FileNotFoundError(
            f"{target} is missing - run `python experiments/MechanicalSceneAutoAssembly01/reusable/asset_discovery.py --write`"
        )
    return Registry.from_dict(json.loads(target.read_text(encoding="utf-8")))


# ---------------------------------------------------------------------------
# validation
# ---------------------------------------------------------------------------
REQUIRED_FIELDS = (
    "asset_id", "name", "name_en", "category", "capabilities", "inputs", "outputs",
    "module_entry", "dependencies", "verification_level", "limitations", "source_path", "keywords",
)


def validate_registry(registry=None) -> dict:
    """Structural + semantic checks.  Returns {"ok": bool, "errors": [...], "warnings": [...]}."""
    if registry is None:
        registry = load_registry()
    elif isinstance(registry, (str, Path)):
        registry = load_registry(registry)

    errors: list = []
    warnings: list = []
    seen_ids: dict = {}
    seen_paths: dict = {}

    for record in registry.assets:
        missing = [f for f in REQUIRED_FIELDS if not hasattr(record, f)]
        if missing:
            errors.append(f"{record.asset_id}: missing fields {missing}")
        if record.verification_level not in VERIFICATION_LEVELS:
            errors.append(f"{record.asset_id}: illegal verification_level {record.verification_level!r}")
        if record.asset_id in seen_ids:
            errors.append(f"duplicate asset_id {record.asset_id}")
        seen_ids[record.asset_id] = True
        if record.source_path in seen_paths:
            errors.append(f"duplicate source_path {record.source_path} ({record.asset_id} vs {seen_paths[record.source_path]})")
        seen_paths[record.source_path] = record.asset_id

        for cap in record.capabilities:
            if cap not in CAPABILITIES:
                errors.append(f"{record.asset_id}: capability {cap!r} outside vocabulary")
        for dep in record.dependencies:
            if dep not in seen_ids and dep not in {r.asset_id for r in registry.assets}:
                errors.append(f"{record.asset_id}: dependency {dep} not in registry")

        if record.executable:
            if not record.module_entry:
                errors.append(f"{record.asset_id}: executable but no module_entry")
            else:
                entry = (REPO_ROOT / "experiments" / record.source_path / record.module_entry)
                if not entry.exists():
                    errors.append(f"{record.asset_id}: module_entry missing on disk ({entry})")
            if not record.adapter:
                warnings.append(f"{record.asset_id}: executable without adapter binding")
        else:
            if record.category != "interface":
                if record.verification_level in ("VERIFIED", "DERIVED"):
                    errors.append(f"{record.asset_id}: non-executable asset must not claim {record.verification_level}")
                if record.capabilities:
                    warnings.append(f"{record.asset_id}: non-executable asset declares capabilities")

        if record.verification_level == "VERIFIED":
            ev = record.evidence or {}
            if not ev.get("blender_readback"):
                errors.append(f"{record.asset_id}: VERIFIED without blender_readback evidence")
            if not ev.get("tests_pass"):
                errors.append(f"{record.asset_id}: VERIFIED without passing automated tests")

        if record.category == "interface" and record.capabilities:
            errors.append(f"{record.asset_id}: interface assets must not claim motion capabilities")

    if not registry.assets:
        errors.append("registry is empty")

    return {"ok": not errors, "errors": errors, "warnings": warnings,
            "asset_count": len(registry.assets)}


def summary(registry=None) -> dict:
    if registry is None:
        registry = load_registry()
    by_level: dict = {}
    by_category: dict = {}
    for record in registry.assets:
        by_level[record.verification_level] = by_level.get(record.verification_level, 0) + 1
        by_category[record.category] = by_category.get(record.category, 0) + 1
    return {
        "asset_count": len(registry.assets),
        "executable": sum(1 for r in registry.assets if r.executable),
        "by_level": dict(sorted(by_level.items())),
        "by_category": dict(sorted(by_category.items())),
        "capabilities_covered": sorted({c for r in registry.assets for c in r.capabilities}),
    }


if __name__ == "__main__":  # pragma: no cover - manual inspection
    reg = load_registry()
    print(json.dumps(summary(reg), indent=2, ensure_ascii=False))
    check = validate_registry(reg)
    print(json.dumps(check, indent=2, ensure_ascii=False))