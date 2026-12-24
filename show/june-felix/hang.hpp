#pragma once
#include "laid.hpp"
#include "solids.hpp"

// An arm with nothing to do hangs. Marks where that is so (Pose::hang) and lets the fingers curl as they do when
// nobody thinks about them. How far down the hand then reaches is the drawn body's business: Body::fit in show/figure/rig.hpp.
namespace jf::hang {
constexpr float FLEX[4][3]={{13,21,11},{18,27,14},{24,31,17},{29,33,18}}; // degrees at each joint, index to little finger
constexpr float TOGETHER[]={-3.5f,-.5f,2.5f,6};                            // how the fingers lie beside each other
constexpr float BESIDE[]={212,196},HANGS=-78;                              // where a hanging wrist is, from the middle of the hips: him, and her
constexpr float EASE=5.2f;                                                // frames
// 1 where the arm is free and points down beside a standing or walking body.
inline float loose(const Take& take,int i,int who,int h){
    const int W=h?WRIST_R:WRIST_L;
    const auto& a=take.frames[i];const auto& p=a.actor[who];
    if(!p.visible||p.anchor[h]>.02f)return 0;
    const Frame &w=p.bone[W],&hip=p.bone[HIPS];
    V fore=unit(w.o-p.bone[W-1].o),upper=unit(p.bone[W-1].o-p.bone[W-2].o),side=unit(hip.x*V{1,0,1})*(h?-1.f:1.f),off=w.o-hip.o;
    float size=who==ADA?.62f:1;
    float ok=ss(640*size,720*size,hip.o.y)*ss(.62f,.82f,-fore.y)*ss(.7f,.86f,-upper.y)*ss(95,40,off.y)*ss(60,120,dot(off,side))*ss(330,280,dot(off,side));
    if(ok<=0)return 0;
    V palm=.5f*(w.o+p.finger[h][2][1].xyz);
    for(int k=0;k<COUNT;k++)if(a.prop[k].visible){
        const Frame& m=a.prop[k].model;
        ok*=k==BOX?ss(330,430,len(palm-m.o)):k==LAPTOP?ss(210,280,len(palm-m.o)):ss(120,190,len(palm-m.o));
    }
    for(int r=0;r<4;r++)if(r!=who&&a.actor[r].visible)for(int j=0;j<2;j++)ok*=ss(110,180,len(palm-.5f*(a.actor[r].bone[j?WRIST_R:WRIST_L].o+a.actor[r].finger[j][2][1].xyz)));
    // Hanging, the hand is a hand's breadth lower. Not where that would put it into the table, a chair or a cupboard.
    for(float down:{-40.f,-130.f,-230.f}){
        V s=w.o+Y*down;
        V d=simd_abs(s-intent::BOARD)-(intent::BOARD_HALF+V{45,30,45});
        ok*=ss(-4,14,simd_reduce_max(d));
        for(auto& c:a.chair){
            V l=Frame{{c.x,0,c.y}}.turn(Y,c.z).local(s);
            ok*=ss(-4,14,fmaxf(fmaxf(fabsf(l.x)-240,fabsf(l.z+10)-250),l.y-840));
        }
        for(auto& b:solids())ok*=ss(24,6,b.depth(s));
    }
    // Nor where it will hang (Body::fit): straight down beside the hip, with the forearm above it and the fingers below.
    for(float down:{110.f,0.f,-90.f,-175.f}){
        V s=hip.o+side*(BESIDE[who==JUNE]*size)+(w.o-hip.o-side*dot(off,side))*V{1,0,1}+Y*(HANGS*size+down*size);
        for(auto& b:solids())ok*=ss(18,4,b.depth(s)+(down>0?40:down<-100?12:26));
    }
    return ok;
}
inline void curl(Q (&f)[5][4],const Frame& w,int h,float t,float phase){
    V thumb=w.x*(h?1.f:-1.f),in=-1*w.y; // towards the thumb, and into the palm
    Q was[5][4];for(int d=0;d<5;d++)for(int k=0;k<4;k++)was[d][k]=f[d][k];
    for(int d=0;d<4;d++){
        float fan=-TOGETHER[d]*deg,flex[3];
        for(int k=0;k<3;k++)flex[k]=FLEX[d][k]*(1+.07f*sinf(.61f*t+phase+.8f*d+.5f*k));
        float l[3];for(int k=0;k<3;k++)l[k]=len(was[d][k+1].xyz-was[d][k].xyz);
        V z=w.z*cosf(fan)+thumb*sinf(fan),at=was[d][0].xyz;float sum=0;
        for(int k=0;k<3;k++){sum+=flex[k]*deg;at+=l[k]*(z*cosf(sum)+in*sinf(sum));f[d][k+1].xyz=at;}
    }
    const V along[]={unit(.46f*thumb+.34f*in+.82f*w.z),unit(.24f*thumb+.33f*in+.91f*w.z),unit(.08f*thumb+.38f*in+.92f*w.z)};
    V at=was[4][0].xyz;for(int k=0;k<3;k++){at+=len(was[4][k+1].xyz-was[4][k].xyz)*along[k];f[4][k+1].xyz=at;}
}
inline void letHang(Take& take){
    const int n=int(take.frames.size());
    for(int who=0;who<4;who++)for(int h=0;h<2;h++){
        vector<float> free(n,0),held(n,0);
        auto seen=[&](int i){return take.frames[i].actor[who].visible;};
        auto joined=[&](int i){return i>0&&i<n&&seen(i)&&seen(i-1)&&len(take.frames[i].actor[who].bone[HIPS].o-take.frames[i-1].actor[who].bone[HIPS].o)<140;};
        bool any=false;
        for(int i=0;i<n;i++){free[i]=loose(take,i,who,h);any|=free[i]>0;}
        if(!any)continue;
        // never more than the arm is free for in the frames about it, and eased
        for(int i=0;i<n;i++)if(seen(i)){float least=free[i];for(int way:{-1,1})for(int k=1;k<=4;k++){if(!joined(way>0?i+k:i-k+1))break;least=fminf(least,free[i+way*k]);}held[i]=least;}
        for(int i=0;i<n;i++)if(seen(i)){
            float sum=held[i],all=1;
            for(int way:{-1,1})for(int k=1;k<=14;k++){if(!joined(way>0?i+k:i-k+1))break;float g=bell(k/EASE);sum+=g*held[i+way*k];all+=g;}
            take.frames[i].actor[who].hang[h]=ss(0,1,sum/all);
        }
        const int W=h?WRIST_R:WRIST_L;
        for(int i=0;i<n;i++)if(float u=take.frames[i].actor[who].hang[h];u>.002f){
            Pose& p=take.frames[i].actor[who];const Frame& w=p.bone[W];
            HandShape was,easy;was.read(p.finger[h],w);
            Q f[5][4];for(int d=0;d<5;d++)for(int k=0;k<4;k++)f[d][k]=p.finger[h][d][k];
            curl(f,w,h,take.frames[i].time,1.3f*who+2.1f*h);
            easy.read(f,w);
            HandShape::between(was,easy,u,u).write(p.finger[h],w);
        }
    }
}
} // namespace jf::hang
