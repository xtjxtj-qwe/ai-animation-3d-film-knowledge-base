# Stage34 测试汇总（FIX-02 完整回归）

生成时间：2026-12-19T12:31:22.660Z
Node：v22.23.4

总计 50：PASS 49 / FAIL 0 / PARTIAL 1 / NOT_RUN 0

| ID | 名称 | 状态 | 证据/详情 |
|---|---|---|---|
| V1 | 零输沙静止基准 | PASS | max\|dxs\|=0, Q_bulk=0, V_error=0 |
| V2 | 恒定输沙均匀基准 | PASS | uniform Q=0.05, max\|dxs\|=0.00e+0 |
| V3 | 输沙通量梯度方向 | PASS | Q 先减后增：上游淤积、下游侵蚀，符号正确 |
| V4 | 一线模型解析解（高斯扩散） | PASS | eps=0.033640 m^2/s, T=216000 s, L1=6.319e-5, L2=1.274e-4, Linf=4.677e-4；阈值 L2<5e-4（假设：小角度线性化、常数eps/Dc、无限域近似、单一波向） |
| V5 | 封闭边界质量守恒 | PASS | V_initial=8021.208, V_final=8021.208, V_error=1.455e-11 |
| V6 | 开放(flux)边界质量守恒 | PASS | V_in=360.000, V_out=270.000, V_error=-5.684e-14 |
| V7 | 波浪方向变化与输沙反转 | PASS | theta 155° -> Q=0.10308 (+y); 205° -> Q=-0.10308 (-y); alpha 25.0° / -25.0° |
| V8 | 波高敏感性 | PASS | Q(Hs=0.5/1.5/2.5)=0.00850 / 0.13252 / 0.47521，倍率=55.90（含 cgb~sqrt(Hs) 贡献，符合 CERC Q~Hb^2*cgb） |
| V9 | 沙源供给受限与账本 | PASS | V_source_in=2050.0000, V_error=-9.095e-13, 供给上限截断通过 |
| V10 | 海平面敏感性与非 Bruun 声明 | PASS | z(SL=0)[0]=-6 -> z(SL=1)[0]=-5; conditional Bruun retreat=125.00 m，标 is_real_slr_prediction=false |
| V11 | 网格与时间步收敛趋势 | PASS | dy=100/50/25, L1=2.15e-5/5.06e-6/8.22e-7, L2=3.84e-5/8.97e-6/1.46e-6, Linf=1.24e-4/2.88e-5/4.67e-6；t∈[0,72000] s，空间 y∈[0,4000] m；严格单调且末项≤首项35%（经验自收敛，非理论收敛阶） |
| V12 | 非法输入拒绝 | PASS | 拒绝 10 类非法输入：NaN wave, negative Hs, negative T, illegal grid n, illegal lambda, rho_s<=rho_w, missing wave_series, illegal convention, illegal boundary, Infinity Dc |
| V13 | 确定性同输入同哈希 | PASS | SHA256=12f777b9d72810cfa3dd953c3fd0a15bcc82c7937bc5bd7067f181961a43fab7 |
| V14 | Stage27 只读与跨模块几何映射（FIX-02） | PARTIAL | Stage27 SHA256=272970165367fc00c4e5becd317075a32cfafba1b8ba0ac23fc55093b835e6ed；实际执行 generateCoastScene（49×49, cell=10 m, 岸线段=45）；26 项映射断言全部可失败且通过；Stage27 仅 beach/rock_cliff 两类，无第三类；dy/cell=10，470 m 合成岸段与 Stage34 4000 m 岸段不存在一一单元对应，跨模块一致性保留 PARTIAL；GEOMETRY_VALIDATED 未传递 |
| V14-N1 | 地貌特征点缺失必须失败 | PASS | 缺失 rock_cliff 类别：同一验证器已拒绝 |
| V14-N2 | 坐标轴交换必须失败 | PASS | 沿岸/横岸轴交换：同一验证器已拒绝 |
| V14-N3 | 坐标方向反转必须失败 | PASS | 沿岸方向反转：同一验证器已拒绝 |
| V14-N4 | 尺度错误必须失败 | PASS | 错误单位/网格比例：同一验证器已拒绝 |
| V14-N5 | 映射基准错误必须失败 | PASS | 映射原点偏移：同一验证器已拒绝 |
| V14-N6 | 地貌类别断言必须失败 | PASS | beach 错标为 rock_cliff：同一验证器已拒绝 |
| FA1 | 多帧开放边界输入账本 | PASS | V_in 逐帧=36.00 → 72.00 → 108.00 → 144.00 → 180.00 m³ |
| FA2 | 多帧开放边界输出账本 | PASS | V_out 逐帧=36.00 → 72.00 → 108.00 → 144.00 → 180.00 m³ |
| FA3 | 多帧沙源输入账本 | PASS | V_source_in 逐帧=369.000 → 738.000 → 1107.000 → 1476.000 → 1845.000 m³ |
| FA4 | 多帧沙源流失账本 | PASS | V_sink_out 逐帧=369.000 → 738.000 → 1107.000 → 1476.000 → 1845.000 m³ |
| FA5 | 中间帧 V_final 与当帧 shoreline 一致 | PASS | 逐帧 V_final=54.000 / 108.000 / 162.000 / 216.000 / 270.000 / 324.000 m³，均由当帧 xs 重算 |
| FA6 | 逐帧 V_error 独立计算且守恒 | PASS | V_error=-1.71e-13 / -3.41e-13 / 2.84e-13 / -6.82e-13 / 0.00e+0，快照 Object.freeze 通过 |
| FA7 | lambda 改变后固体体积因子正确 | PASS | lambda=0.3→solid_final=50.400；lambda=0.5→solid_final=36.000 m³ |
| FA8 | 后续步不得修改前帧账本快照 | PASS | frame0 V_final=36.000 保持不变；solids/mass 亦冻结 |
| FB1 | V11 负向：不收敛数据必须失败 | PASS | 人为构造 L2=0.1→0.05→0.08，断言按预期 FAIL |
| FB2 | V11/V4 负向：非法误差必须失败 | PASS | NaN L1 与 L2=0.02>5e-4 均按预期 FAIL |
| FC1 | wave_series 重复时间拒绝 | PASS | t=0,0 被拒绝 |
| FC2 | wave_series 倒序时间拒绝 | PASS | t=10→5 被拒绝 |
| FC3 | source_series 重复/倒序时间拒绝 | PASS | source_series 重复与倒序均被拒绝 |
| FC4 | 初始岸线 NaN/Infinity 拒绝 | PASS | 4 个初始岸线参数的 NaN/Infinity 全部拒绝 |
| FC5 | 350°→10° 最短角路径经过 0° | PASS | t=50 s 插值 theta_wave_deg=0.000°（经 0°，非 180°） |
| FC6 | 10°→350° 最短角路径经过 0° | PASS | t=50 s 插值 theta_wave_deg=0.000°（经 0°，非 180°） |
| FC7 | 正常单调时间序列与波向变化仍通过 | PASS | 严格递增 wave/source 序列通过，155°/205° 输沙方向仍反转 |
| FC8 | 时间序列 clamp 行为保持 | PASS | 左端 clamp=1m/350°，右端 clamp=2m/10°；非有限值拒绝 |
| FD1 | closed 与 open 行为不同 | PASS | closed Q_left=0；open Q_left=0.01，dxs[0] 差异 2.25e-2 m |
| FD2 | flux 与 open 行为不同 | PASS | flux Q_left=0.02（显式），open Q_left=0.01（外推）；方法=flux_explicit / open_one_sided_extrapolation_from_face_1 |
| FD3 | open 左边界正负流入/流出账本符号 | PASS | theta=155° Q=0.1031 in=371.08 out=0.00；theta=205° Q=-0.1031 in=0.00 out=371.08 |
| FD4 | open 右边界正负流入/流出账本符号 | PASS | theta=155° Q=0.1031 in=0.00 out=371.08；theta=205° Q=-0.1031 in=371.08 out=0.00 |
| FD5 | 三种边界下账本守恒 | PASS | closed: err=0.00e+0；flux: err=2.84e-14；open: err=0.00e+0 |
| FD6 | 非法边界输入拒绝 | PASS | flux 缺 q、open/flux 非有限 q 均拒绝；open 无 q 合法 |
| FH1 | 水下/前滨/后滨连续与前滨坡度 | PASS | xc[-120..38.0]，水线 z=0，前滨坡度=0.1111=B/Wf，分区连续 |
| FH2 | 海平面只改变高程，不改变横向几何 | PASS | SL+1 m 仅使所有 z 抬升 1 m；xc 与横移量不变，非 Bruun 预测 |
| FH3 | 剖面位移与岸线 xs 位移一致 | PASS | xs 向海 +2 m → 剖面 xc 向陆 -2 m；逐单元位移与均值一致 |
| DC1 | 输出数据契约逐帧验证 | PASS | 5 帧通过：required_fields, units_SI, array_lengths, finite_numbers, time_strictly_increasing, ledger_recomputed_from_xs, solid_mass_lambda, profile_shift_and_scales, frame_sha256, authenticity_label |
| DC2 | 契约验证器负向：篡改账本/哈希必须失败 | PASS | 篡改 V_final 与 provenance.sha256 均被独立验证器拒绝 |
| DC3 | 静态 Schema 文件存在且关键字段完整 | PASS | stage34_contract.schema.json 可解析且覆盖全部核心对象；跨字段规则由 contract.js 执行 |
