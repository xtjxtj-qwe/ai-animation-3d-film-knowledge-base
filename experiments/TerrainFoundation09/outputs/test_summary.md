# Stage34 测试汇总

生成时间：2026-12-19T09:44:17.333Z
Node：v22.23.4

总计 14：PASS 14 / FAIL 0 / PARTIAL 0 / NOT_RUN 0

| ID | 名称 | 状态 | 证据/详情 |
|---|---|---|---|
| V1 | 零输沙静止基准 | PASS | max\|dxs\|=0, Q_bulk=0, V_error=0 |
| V2 | 恒定输沙均匀基准 | PASS | uniform Q=0.05, max\|dxs\|=0.00e+0 |
| V3 | 输沙通量梯度方向 | PASS | Q 先减后增：上游淤积、下游侵蚀，符号正确 |
| V4 | 一线模型解析解（高斯扩散） | PASS | eps=0.033640 m^2/s, T=216000 s, L1=6.319e-5, L2=1.274e-4, Linf=4.677e-4（假设：小角度线性化、常数eps/Dc、无限域近似、单一波向） |
| V5 | 封闭边界质量守恒 | PASS | V_initial=0.000, V_final=0.000, V_error=0.000e+0 |
| V6 | 开放(flux)边界质量守恒 | PASS | V_in=360.000, V_out=270.000, V_error=-5.684e-14 |
| V7 | 波浪方向变化与输沙反转 | PASS | theta 155° -> Q=0.10308 (+y); 205° -> Q=-0.10308 (-y); alpha 25.0° / -25.0° |
| V8 | 波高敏感性（Q 随波高增大） | PASS | Q(Hs=0.5/1.5/2.5)=0.00850 / 0.13252 / 0.47521，倍率=55.90（含 cgb~sqrt(Hs) 贡献，符合 CERC Q~Hb^2*cgb） |
| V9 | 沙源供给受限与账本 | PASS | V_source_in=2050.0000, V_error=-9.095e-13, 供给上限截断通过 |
| V10 | 海平面敏感性与非 Bruun 声明 | PASS | z(SL=0)[0]=-6 -> z(SL=1)[0]=-5; conditional Bruun retreat=125.00 m，标 is_real_slr_prediction=false |
| V11 | 网格与时间步收敛趋势 | PASS | dy=100/50/25, L2=3.836e-5 / 8.968e-6 / 1.459e-6, 单调下降=true（经验自收敛，非理论收敛阶） |
| V12 | 非法输入拒绝 | PASS | 拒绝 10 类非法输入：NaN wave, negative Hs, negative T, illegal grid n, illegal lambda, rho_s<=rho_w, missing wave_series, illegal convention, illegal boundary, Infinity |
| V13 | 确定性同输入同哈希 | PASS | SHA256=122e1a2a1887f6614dbcea307b7746fb03b67945d8bbbe4ec1a9f304a653411d |
| V14 | Stage27 只读与跨模块一致性 | PASS | Stage27 water_system.js SHA256 未变；Stage34 y[0..4000] m，xs 向海为正；剖面为几何表达层 |
