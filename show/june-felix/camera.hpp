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
    Q hip[4]{},shoe[8]{},chair[2]{},object[6]{};
};
struct Light {
    V center{0,0,0},key{.67f,.65f,.65f},rim{-.9f,.4f,-.7f};
    V keyRGB{2.15f,1.63f,1.31f}, skyRGB{.29f,.32f,.48f}, rimRGB{.32f,.63f,1.52f};
    float span=640, exposure=1, dawn=0, lamp=1;
    Q cup{},axis{},screen{},spout{};
    Floor floor{};
    float sun=0;
};
struct Params {
    Q eye,right,up,back,center,sx,sy,key,rim,keyRGB,skyRGB,rimRGB,film,jitter,cup,axis,screen,spout;
    Floor floor;
};
inline Params uniforms(Lens cam,Light light,int w,int h,P jitter,float t){
    auto f=cam.frame();
    float distance=len(cam.eye-cam.target);
    Frame s=Frame::look(light.center,light.key,fabsf(unit(light.key).y)>.97f?Z:Y);
    return {four(cam.eye,distance),four(f.x,cam.width),four(f.y,cam.width*h/w),
            four(f.z,cam.focus>0?cam.focus:distance),
            four(light.center,light.span),four(s.x),four(s.y),four(s.z,light.lamp),
            four(unit(light.rim),light.dawn),four(light.keyRGB,light.sun),four(light.skyRGB),four(light.rimRGB),
            {float(w),float(h),cam.aperture,light.exposure},{jitter.x,jitter.y,t,0},light.cup,light.axis,light.screen,light.spout,light.floor};
}
}
