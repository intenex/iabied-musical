#pragma once
#include "face.hpp"
#include <iostream>

namespace jf::reference {
// The order on disk is independent of the in-memory layout of Expression.
// Reserve four additional channels for compressed lips and exposed tongue.
inline void read(float& v){
    if(!(std::cin>>v)||!std::isfinite(v))throw std::runtime_error("Incomplete or non-finite study");
}
inline void readDetail(Articulation& controls,Head& h,bool extended,bool orbital=false,bool perimeter=false){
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
    if(orbital){
        auto& o=controls.orbit;
        for(auto& v:o.lens)read(v);
        for(auto& v:o.arc)read(v);
        for(auto& v:o.shelf)read(v);
        for(int s:{0,1}){
            const float* k=o.lens.data()+4*s;
            auto r=h.irisAxes();
            if(std::min(r.x+controls.value[27]+k[0],r.y+controls.value[28]+k[1])<1.f||
               fabsf(k[2])>.65f||fabsf(k[3])>.65f)
                throw std::runtime_error("Invalid corneal axes");
            for(int i=0;i<6;i++)
                if(fabsf(o.arc[s*o.arcCount+14+i])>1.5f||fabsf(o.shelf[s*6+i])>10.f)
                    throw std::runtime_error("Invalid orbital ridge");
        }
        o.active=true;
    }
    if(perimeter){
        float values[FacialCage::count*3];
        for(float& v:values){
            read(v);
            if(fabsf(v)>18)throw std::runtime_error("Perimeter control out of range");
        }
        controls.perimeter.set(FacialCage::perimeter(h.man),values);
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
    // Neutral basis for inverse fitting. Explicit controls replace the
    // shared fit used by the production costume.
    h.detail=nullptr;
    h.pupil=.567f;h.moisture=.151f;
    return h;
}
} // namespace jf::reference
