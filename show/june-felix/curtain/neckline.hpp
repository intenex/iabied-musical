#pragma once
#include "../groom.hpp"
#include "../performance.hpp"

namespace jf::curtain {
// The camera goes behind Felix for the goodbye. Lay a short second
// course under the long waves where the window would otherwise light
// the exposed scalp lining. These ends are cut to the neckline and
// rigid in the frame of the skull, including on the turn back inside.
inline void neckline(Mesh& g,Frame head){
    Scope behind(g,head);
    static const Head shape=[](){
        Head rest(FELIX);
        rest.detail=nullptr;
        return rest;
    }();
    Groom comb(shape,g);
    comb.looseSince=g.v.size();
    Dice fine{24671};
    for(int i=0;i<36;i++){
        float angle=pi+(i-17.5f+.386f*fine.sym())*.049f;
        float size=fine.range(3.69f,5.41f);
        float roll=fine.range(-.039f,.038f);
        float reach=fine.range(.249f,.331f);
        float end=fine.range(-.01f,.0212f);
        float depth=fine.range(1.193f,3.77f);
        vector<Q> keys;
        for(int k=0;k<10;k++){
            float t=k/9.f;
            float a=angle-(1-t)*(.18f+.106f*sinf(3*angle))+
                    .088f*sinf(t*6.07f+angle*4.2f)+roll*sinf(t*9+.43f*i);
            float u=mix(reach,end,t);
            V p=comb.dome(remainderf(a,tau),u,-.18f);
            float c=-root(1-sq(p.x/std::max(1.f,shape.width(p.y))));
            float z=shape.contour(p.x,p.y,c)-1.94f;
            float d=p.z-z;
            p.z-=ss(-.19f,-.7f,cosf(a))*ss(19,4,p.y)*ss(.01f,.061f,u)
                *.5f*(d+root(d*d+1.21f));
            float volume=sinf(pi*t);
            float lift=-2.07f+ss(.04f,.33f,t)*ss(1,.73f,t)*(depth+2.07f);
            float r=.063f+size*powf(sat(volume),.43f);
            keys.push_back(four(p+comb.axis(p)*lift,r));
        }
        comb.lock(keys,.513f,6,24,comb.axis(keys[4].xyz),.82f,false,true);
    }
}
} // namespace jf::curtain
