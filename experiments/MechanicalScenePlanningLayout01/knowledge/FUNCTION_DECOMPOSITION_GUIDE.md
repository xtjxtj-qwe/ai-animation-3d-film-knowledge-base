# FUNCTION_DECOMPOSITION_GUIDE · 功能分解指南

> 证据等级：**DERIVED**。用于把设备级需求拆成功能原子，不用于选机构。

## 1. 分解原则

1. **功能动词优先，机构名词后置**。先写"要定位/要夹紧/要分度"，再谈"用哪个机构"。
2. **一个功能一个可验证输出**。功能必须是后续可检查的输入/输出接口，例如"定位 → 工件基准六自由度收敛"。
3. **未知即 UNKNOWN**。用户没说的功能不补，没说的参数不填。
4. **顺序 ≠ 拓扑**。文本里"先 A 后 B"只记录先后，不假定 A 的输出直接连 B 的输入；连接关系由规划器推导。
5. **功能冲突显式化**。两个功能争用同一输入轴时登记冲突，不静默合并。

## 2. 12 类功能与判定线索

| 类别 | 中文线索 | 英文线索 | 典型接口 |
|---|---|---|---|
| power_input | 动力输入、电机驱动、旋转输入 | power input, motor drive | → rotation |
| rotation | 旋转运动、回转、连续旋转 | rotation, rotary | rotation → rotation |
| linear_motion | 直线运动、直线输出 | linear motion/output | rotation → linear |
| reciprocating | 往复、来回 | reciprocating | rotation → linear (周期) |
| intermittent | 间歇运动 | intermittent | rotation → rotation+dwell |
| indexing | 分度、步进转位 | indexing | rotation → discrete angle |
| transport | 搬运、输送、送料 | transport, transfer | part A → part B |
| locating | 定位、找正 | locating, positioning | part DOF → constrained |
| clamping | 夹紧、夹持、压紧 | clamping | small linear → force |
| processing | 加工、钻孔、冲压 | machining | tool → workpiece |
| release | 释放、松开 | release, unclamp | clamp → free |
| output_unload | 卸料、出料、下料 | unload, output | part → out |

## 3. 分解流程

```
原句 → 抽取功能短语 → 映射 12 类 → 记录出现顺序 → 绑定邻近参数
     → 标记 REQUIRED / PREFERRED / OPTIONAL / UNKNOWN → 冲突检查
```

示例：
> "旋转输入，输出直线往复运动，目标行程 100mm，目标速度 0.2 m/s，工作节拍 2 秒。"

分解结果：
- `FUNC-01 power_input`（rotation 输入）
- `FUNC-02 reciprocating`（linear 输出）
- 参数：`input_type=rotation`、`output_type=linear_reciprocating`、`stroke=0.100 m`、`speed=0.2 m/s`、`cycle=2.0 s`
- 其余 8 项参数 UNKNOWN
- 无冲突

**注意**：上例未出现"曲柄滑块""凸轮""齿条"等词。规划器必须自行检索候选。

## 4. 常见错误（禁止）

| 错误 | 正确做法 |
|---|---|
| 把"夹紧"当成"定位" | 夹紧只限制工件相对夹具的松动；定位需独立约束工件自由度。缺定位资产时保留 `UNMET_REQUIREMENT`。 |
| 把"分度"并进"间歇" | 分度强调离散角位置，间歇强调运动/停歇节律；两者可共现但不可互相代替。 |
| 把功能数量多当方案优 | 功能多只说明需求复杂；方案质量看覆盖、兼容性、验证等级。 |
| 把"用户说行程 100mm"写成"机构行程 100mm" | 前者是需求，后者是资产能力；需要规划器做参数兼容检查。 |
| 从"然后"推出物理连接 | 时序连边需验证 input/output kind 匹配。 |

## 5. 与下游接口

`functions[].category` + `parameters` 是任务 2 规划器的唯一需求输入。
规划器不得读取 `raw_text` 之外的隐含信息，不得因某机构存在就反向添加功能。

## 6. 验证

`../validation/requirement_test_results.json`：10 条需求 / 61 项检查 / 61 PASS。
覆盖简单旋转、旋转转直线、往复搬运、间歇分度、定位夹紧、多机构组合、空间受限、需求不完整、需求矛盾、知识库无对应资产。
