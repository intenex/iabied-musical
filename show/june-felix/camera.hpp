#pragma once
#include "geometry.hpp"

namespace jf {
struct Lens {
    V eye{0,0,780},target{0,0,0};
    float width=620,focus=0,aperture=6,roll=0;
    Frame frame()const{return Frame::look(eye,eye-target).turn(Z,roll);}
};
// Contact patches for soft shadows below moving, grounded forms. Packed
// in float4s to match Metal. The cup, kettle, screen and steam use their
// tracked prop transforms, never a fixed camera position.
struct Floor {
    Q hip[4]{},shoe[8]{},chair[2]{},object[6]{},openings{};
};
struct Light {
    V center{0,0,0},key{.67f,.65f,.65f},rim{-.9f,.4f,-.7f};
    V keyRGB{2.15f,1.63f,1.31f}, skyRGB{.29f,.32f,.48f}, rimRGB{.32f,.63f,1.52f};
    float span=640, exposure=1, dawn=0, lamp=1;
    Q cup{},liquid{},screen{},spout{},jet{},drift{},phone{},normal{};
    Floor floor{};
    float sun=0;
#ifdef JF_STAGE
    // Theatre lamps: four float4s each, see show/numbers/stage.metal.
    std::array<Q,36> lamps{};
    Q air{};
#endif
};
struct Exposure {
    vector<V> velocity;
    Lens before,after;
    Light prior,next;
    float shutter=0;
    Lens sample(Lens a,float t)const{
        const Lens& b=t<0?before:after;
        float f=fabsf(t);
        return {mix(a.eye,b.eye,f),mix(a.target,b.target,f),mix(a.width,b.width,f),
                mix(a.focus,b.focus,f),mix(a.aperture,b.aperture,f),mix(a.roll,b.roll,f)};
    }
    Light sources(Light a,float t)const{
        const Light& b=t<0?prior:next;
        float f=fabsf(t);
        a.floor.openings=mix(a.floor.openings,b.floor.openings,f);
        if(a.cup.w&&b.cup.w){
            a.cup=mix(a.cup,b.cup,f);
            a.liquid=mix(a.liquid,b.liquid,f);
        }
        if(a.phone.w&&b.phone.w){
            a.phone=mix(a.phone,b.phone,f);
            a.normal=mix(a.normal,b.normal,f);
        }
        if(a.spout.w&&b.spout.w){
            a.spout=mix(a.spout,b.spout,f);
            a.drift=mix(a.drift,b.drift,f);
            a.jet=mix(a.jet,b.jet,f);
        }
        return a;
    }
};
struct Params {
    Q eye,right,up,back,center,sx,sy,key,rim,keyRGB,skyRGB,rimRGB,film,jitter,cup,liquid,screen,spout,jet,drift,phone,normal;
    Floor floor;
    Q motion{};
#ifdef JF_STAGE
    std::array<Q,36> lamps{};
    Q air{};
#endif
};
inline Params uniforms(Lens cam,Light light,int w,int h,P jitter,float t){
    auto f=cam.frame();
    float distance=len(cam.eye-cam.target);
    Frame s=Frame::look(light.center,light.key,fabsf(unit(light.key).y)>.97f?Z:Y);
    Params u={four(cam.eye,distance),four(f.x,cam.width),four(f.y,cam.width*h/w),
            four(f.z,cam.focus>0?cam.focus:distance),
            four(light.center,light.span),four(s.x),four(s.y),four(s.z,light.lamp),
            four(unit(light.rim),light.dawn),four(light.keyRGB,light.sun),four(light.skyRGB),four(light.rimRGB),
            {float(w),float(h),cam.aperture,light.exposure},{jitter.x,jitter.y,t,0},light.cup,light.liquid,light.screen,light.spout,light.jet,light.drift,light.phone,light.normal,light.floor};
#ifdef JF_STAGE
    u.lamps=light.lamps;u.air=light.air;
#endif
    return u;
}
}
