#pragma once
// The lighting board: one shadowed follow spot, a rim light and up to eight more lamps, with haze in their beams.
#include "camera.hpp"

namespace jf::numbers {
// The key is a soft box: each sample of a frame has it from a slightly different side (render.hpp, `emitter`), and the map of the shadows turns with it.
// The directions at its rim, and its middle first.
inline vector<V> softBox(V key){
    const Frame e=Frame::look({},key);vector<V> out{e.z};
    for(int i=0;i<8;i++)out.push_back(unit(e.z+.206f*(e.x*cosf(i*pi/4)+e.y*sinf(i*pi/4))));
    return out;
}
struct Rig {
    Light light;
    int used=1;
    Rig(){
        light.sun=0;light.dawn=0;light.lamp=0;light.exposure=.78f;
        light.keyRGB={2.5f,2.12f,1.7f};light.skyRGB={.13f,.12f,.17f};light.rimRGB={.9f,.62f,.42f};
        light.key={-.32f,.62f,.9f};light.rim={.5f,.62f,-.85f};
        light.span=2400;
    }
    Q* lamp(int i){return &light.lamps[4*i];}
    // The follow spot: from the gallery at `from` onto `at`, a pool `radius` mm across the shoulders.
    Rig& follow(V from,V at,float radius,V rgb,float haze=.5f,float spill=.10f,float span=2400){
        V d=from-at;float l=len(d);
        light.key=unit(d);light.center=at;light.span=span;light.keyRGB=rgb;
        Q* q=lamp(0);
        float inner=cosf(atanf(radius/l)),outer=cosf(atanf(radius*1.17f/l));
        q[0]=four(from,inner);q[1]=four(-unit(d),outer);q[2]=four(rgb);q[3]={haze,spill,0,0};
        return *this;
    }
    Rig& flood(V key,V rgb,V centre,float span){
        light.key=key;light.keyRGB=rgb;light.center=centre;light.span=span;light.lamps[0]={};return *this;
    }
    // Any other lamp. half: where the beam starts to fade, in degrees; wrap: how softly it goes round a form.
    Rig& spot(V from,V at,float half,float soft,V rgb,float reach,float haze=0,float wrap=.25f,float shine=1){
        if(used>8)throw std::runtime_error("Nine lamps on the rig");
        Q* q=lamp(used++);
        q[0]=four(from,cosf(half*deg));q[1]=four(unit(at-from),cosf((half+soft)*deg));q[2]=four(rgb,reach);q[3]={haze,wrap,shine,0};
        return *this;
    }
    // Let the map of the key's shadows hold all the picture shows, from the front of the stage to the cloth at `back`, no higher than `top`.
    // Past the edge of the map nothing is in shadow: a straight line across the cloth. Give it the lens the shot opens with, so the map keeps still.
    Rig& cover(const Lens& l,float aspect,float front,float back,float top){
        const Frame f=l.frame();const float W=l.width*.5f/len(l.eye-l.target);vector<V> seen;
        for(int i:{-1,1})for(int j:{-1,1})for(float z:{front,back}){const V d=f.x*(i*W)+f.y*(j*W/aspect)-f.z;V p=l.eye+d*((z-l.eye.z)/d.z);p.y=std::clamp(p.y,0.f,top);seen.push_back(p);}
        auto reach=[&](V key,auto each){const Frame s=Frame::look(light.center,key,fabsf(unit(key).y)>.97f?Z:Y);for(V p:seen)each(s,dot(p-light.center,s.x),dot(p-light.center,s.y));};
        float x0=1e9f,x1=-1e9f,y0=1e9f,y1=-1e9f;Frame middle;
        reach(light.key,[&](const Frame& s,float x,float y){middle=s;x0=std::min(x0,x);x1=std::max(x1,x);y0=std::min(y0,y);y1=std::max(y1,y);});
        light.center=light.center+middle.x*((x0+x1)*.5f)+middle.y*((y0+y1)*.5f);
        light.center=light.center+middle.z*dot((seen[0]+seen[1])*.5f-light.center,middle.z)*.5f; // half-way between the front and the cloth, so the map turns least where it's looked at
        float most=0;for(V key:softBox(light.key))reach(key,[&](const Frame&,float x,float y){most=std::max({most,fabsf(x),fabsf(y)});});
        light.span=std::max(1200.f,most*1.01f);
        return *this;
    }
    Rig& air(float density,float t,float floor=-100){light.air={density,t*.16f,floor,0};return *this;}
};
} // namespace jf::numbers
