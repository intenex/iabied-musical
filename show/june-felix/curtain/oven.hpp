#pragma once
#include "../craft.hpp"

namespace jf::curtain {
// Use the baker's local coordinates for the cuts, dusting of flour
// and bubbles in the crust. A lip rises on the far edge of each cut.
struct Oven : Craft {
    using Craft::Craft;
    void boule(V o,float size,Paint dough){
        float seed=.0017f*o.x+.046f*o.z;
        Scope rack(g,Frame{o}.turn(Y,.183f*sinf(seed*2.61f)));
        g.patch(52,24,[&](float u,float v){
            float a=tau*u;
            float phi=1.82f*v-.248f;
            float uneven=1+.016f*sinf(5*a+seed)+.013f*cosf(7*a+4*v);
            float x=1.23f*uneven*sinf(a)*cosf(phi);
            float z=.936f*uneven*cosf(a)*cosf(phi);
            float y=.834f*(sinf(phi)+.244f);
            float s=x+.281f*z+.105f*sinf(2.93f*z+seed);
            float groove=s-.587f*std::clamp(roundf(s/.587f),-1.f,1.f);
            float k=ss(.21f,.76f,y)*ss(.811f,.458f,fabsf(z));
            float split=k*bell(groove/.106f);
            float ear=k*bell((groove+.149f)/.094f);
            y+=.067f*ear-.105f*split+.017f*cosf(6*a+seed)*cosf(phi);
            V p={x,y,z};
            float shade=ss(.0f,.24f,y)*.31f+.711f;
            float dist=(pi*.5f-phi)*size;
            return Vertex(size*p,dough.tint(shade),Q{dist*sinf(a),dist*cosf(a),split,ear});
        },true);
    }
    void baton(float h,float radius,Paint dough,float seed,bool sesame=false){
        g.patch(30,50,[&](float u,float v){
            float angle=tau*u;
            float length=.5f-.5f*cosf(pi*v);
            float t=(length-.1f)*1.136f;
            float height=t*h;
            float radiusU=powf(std::max(.00001f,sinf(v*pi)),.67f);
            float x=radiusU*sinf(angle),z=radiusU*cosf(angle);
            float s=t-.076f*x-.021f*sinf(seed+t*17);
            float cut=(s-.217f)-.203f*std::clamp(roundf((s-.217f)/.203f),0.f,3.f);
            float weight=ss(.32f,.83f,z);
            float score=bell(cut/.031f)*weight;
            float edge=bell((cut-.033f)/.019f)*weight;
            float ripple=.026f*sinf(3*angle+seed+t*4.3f);
            float bend=.163f*sinf(t*pi)*cosf(4.78f*seed);
            V p=radius*V{x*(1+ripple)+bend,0,z*(1+ripple-.197f*score+.053f*edge)};
            p.y=height;
            return Vertex(p,dough.tint(.921f+.104f*length),Q{u*tau*radius,height,score,edge});
        },true);
        if(!sesame)return;
        Dice d{uint32_t(seed*57217)};
        for(int j=0;j<79;j++){
            float a=d.range(-1.52f,1.52f);
            float length=d.range(.211f,.956f);
            float t=(length-.1f)*1.136f;
            float r=powf(root(1-sq(2*length-1)),.67f);
            float f=1+.026f*sinf(3*a+seed+t*4.3f);
            V p={sinf(a)*f*r+.163f*sinf(t*pi)*cosf(4.78f*seed),0,cosf(a)*f*r};
            Scope kernel(g,Frame{p*radius+Y*(t*h)}.turn(Y,a).turn(Z,d.sym()));
            g.oval({},{1.49f,3,1.1f},Paint(0xf3dd98,MATTE,.69f),5,3);
        }
    }
};
} // namespace jf::curtain
