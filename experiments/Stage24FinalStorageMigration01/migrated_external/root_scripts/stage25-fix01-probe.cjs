const Model=require('E:/stage25-fix01-wt/experiments/BridgeFoundation01/src/core/stage25/model25.js');
const vr=Model.validateParams('DECK',{variant:'standard',overrides:{pavement_thickness_mm:110}});
const bad=Model.validateParams('DECK',{variant:'standard',overrides:{pavement_thickness_mm:-1}});
const m=Model.build('ASM'); const st=Model.applyAssemblyState(m,{mode:'sequence',direction:'assemble',progress:0.5});
console.log('vr keys',Object.keys(vr),JSON.stringify(vr).slice(0,200));
console.log('bad',JSON.stringify(bad).slice(0,300));
console.log('asm state',JSON.stringify(st.assembly_state));
const m2=Model.build('ANIM'); console.log('track keys',Object.keys(m2.animation.tracks[0]),'constraint',JSON.stringify(m2.animation.constraints[0]));
