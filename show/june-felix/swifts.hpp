#pragma once
#include "performance.hpp"

namespace jf {
// Three swifts in the open sky of The Plan. Work in millimetres with
// +Z through the bill. The wing root leads the wrist on the downstroke,
// the primaries fold on the return. Each wing has its own camber.
struct Swift {
    Mesh& g;
    static constexpr int count=3, poses=16;
    Paint mantle{0x373749,FEATHER,.77f},underside{0x635460,FEATHER,.76f};
    static string name(int i){return string("Swift ")+char('1'+i);}
    struct Flight {Frame f;float phase;bool visible;};
    static Flight flight(const Action& a,int i){
        float call=a.clock-a.time/3600;
        if(fabsf(call-6.15f)>.002f||a.time<.37f||a.time>4.95f)return {};
        float t=a.time-(2.283f+.286f*i+.021f*i*i);
        float speed=2480-120*i,depth=2360+332*i;
        float swing=.85f*t+1.64f*i;
        float beats=4.36f+.514f*i;
        float phase=beats*t+.34f*i-.132f*sinf(swing);
        V point={-651+speed*t+147*sinf(swing),
                 2062+189*t-233*i+32*sq(float(i))+58*sinf(2.38f*swing)-11*cosf(tau*phase),
                 -5480-depth*t-868*i};
        Frame bank=Frame::look(point,{speed+125*cosf(swing),196+117*cosf(2.38f*swing),-depth});
        bank=bank.turn(Z,.29f+.34f*sinf(swing));
        return {bank,phase-floorf(phase),point.z< -2820&&point.z> -13520};
    }
    void build(float phase,bool glide=false){
        // Broad breast tapering to a narrow fork.
        g.curve({Q{0,1,-73,4},Q{0,0,-48,12},Q{0,0,-8,18},
                 Q{0,0,24,21},Q{0,5,45,16},Q{0,6,57,10}},mantle,21,11,X,.91f);
        g.oval({0,-9,18},{15,13,28},underside,15,8);
        g.oval({0,8,52},{16,15,18},mantle,13,8);
        g.oval({0,-.5f,57},{12,8,11},Paint(0xb09c8b,FEATHER),10,7);
        g.curve({Q{0,9,57,10},Q{0,9,68,6},Q{0,6,79,.69f}},mantle.tint(.643f),8,7,X,.43f);
        float p=phase*tau;
        for(float s:{-1.f,1.f}){
            g.oval({s*13,9,60},{2,3,3},mantle.tint(.45f),7,5);
            float pitch=.113f+.926f*cosf(p);
            float wrist=.91f*cosf(p-.913f);
            float fold=.52f*ss(-.53f,.96f,-sinf(p-.396f));
            if(glide){pitch=.103f;wrist=-.021f;fold=0;}
            auto span=[&](float u,float v){
                float root=std::min(u/.39f,1.f);
                float tip=sat((u-.39f)/.61f);
                float bend=ss(.23f,.6f,u);
                float sweep=fold*tip;
                float x=12+root*64*cosf(pitch)+tip*125*cosf(wrist)*(1-.36f*fold);
                float y=7+root*64*sinf(pitch)+tip*125*sinf(wrist)-9*sq(tip);
                float chord=11+50*ss(1,.16f,u);
                float z=36+root*9-77*tip*tip-49*sweep;
                y+=v*chord*(.21f*sinf(p-.27f)-.091f*bend)+5.1f*sinf(v*pi)*(1-tip);
                z-=v*chord;
                return V{x*s,y,z};
            };
            g.patch(21,6,[&](float u,float v){
                V q=span(u,v);
                return Vertex(q,mainColor(v,u));
            },false,s);
            for(int i=0;i<12;i++){
                float f=i/11.f;
                V a=span(.083f+.618f*f,.34f);
                V b=span(.21f+.79f*f,.89f);
                V d=span(.253f+.747f*f,1)+V{s*(8+17*f),-6*sq(f),-19-13*f};
                Paint pen=mantle.tint(.864f+.074f*cosf(4.73f*i));
                g.curve({four(a,6),four(b,10-f),four(mix(b,d,.7f),6-.7f*f),four(d,.61f)},
                        pen,7,6,X,.14f);
            }
            for(int j=0;j<4;j++){
                float f=j/3.f,k=7+22*f;
                g.curve({Q{0,1,-42,6},Q{s*k*.67f,2,-73,7.23f},
                         Q{s*k,3+4*sinf(p-.87f),-84-38*f*f,1.31f}},mantle,7,6,X,.193f);
            }
        }
    }
    Paint mainColor(float v,float u)const{
        return mantle.tint(1.12f-.33f*v+.076f*sinf(u*22));
    }
    void flock(const Action& a){
        for(int i=0;i<count;i++){
            auto bird=flight(a,i);
            if(!bird.visible)continue;
            Scope local(g,bird.f);
            build(bird.phase);
        }
    }
};
} // namespace jf
