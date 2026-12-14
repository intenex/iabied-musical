#pragma once
#include "face.hpp"
#include <iostream>

namespace jf::reference {
// The order on disk is independent of the in-memory layout of Expression.
// Reserve four additional channels for compressed lips and exposed tongue.
inline void read(float& v){
    if(!(std::cin>>v)||!std::isfinite(v))throw std::runtime_error("Incomplete or non-finite study");
}
inline void readDetail(Articulation& controls,Head& h,bool extended){
    for(float& v:controls.value)read(v);
    controls.prepare(h.man);
    if(extended){
        for(float& v:controls.rim)read(v);
        for(float& v:controls.bite.value)read(v);
        for(float& v:controls.naris.wall){
            read(v);
            if(fabsf(v)>6)throw std::runtime_error("Nasal control out of range");
        }
        controls.surfaces=true;
    }
    h.detail=&controls;
}
inline Expression expression(){
    Expression e;
    for(float* q:{&e.jaw,&e.smile,&e.inner,&e.knit,&e.outer,&e.gazeX,&e.gazeY,&e.squint,
                  &e.wide,&e.frown,&e.droop,&e.blink,&e.funnel,&e.close,&e.wry,&e.pout,
                  &e.stretch,&e.arch,&e.lift,&e.lower,&e.side,&e.pucker,&e.cheek,
                  &e.press,&e.tuck,&e.tongue,&e.th})read(*q);
    return e;
}
inline Role role(int n){
    if(n!=JUNE&&n!=FELIX)throw std::runtime_error("Expected June or Felix");
    return Role(n);
}
inline Head subject(Role id,const Expression& e){
    Head h(id,e,.67f);
    h.pupil=.567f;h.moisture=.151f;
    return h;
}
} // namespace jf::reference
