#pragma once
#include "geometry.hpp"

namespace jf::crown {
// Measured in the skull, before the individual fibres are wound around
// the guide. The volume follows the head and the third term follows the
// length of the strand as the ends swing.
struct Tone {uint16_t index;int16_t r,g,b;};
#include "undertone.inc"
struct Fibre {uint32_t index;int16_t r,g,b;};
#include "fibre.inc"
struct Undertone {
    static constexpr int coarse=21*21*21,local=33*33*33;
    vector<V> gain,fibre;
    template<size_t N,size_t M> Undertone(const Tone (&source)[N],const Fibre (&shade)[M])
        :gain(coarse+local+301*13),fibre(301*15*24){
        for(auto v:shade)fibre.at(v.index)=V{float(v.r),float(v.g),float(v.b)}*(1.f/1024);
        for(auto v:source)gain.at(v.index)=V{float(v.r),float(v.g),float(v.b)}*(1.f/2048);
    }
    static V weights(float t){
        return {.5f*sq(.5f-t),.75f-t*t,.5f*sq(.5f+t)};
    }
    template<int n> static V sample(V q,const V* field){
        auto k=simd_clamp(V{floorf(q.x+.5f),floorf(q.y+.5f),floorf(q.z+.5f)},V{1,1,1},V{n-2,n-2,n-2});
        V a=simd_clamp(q-k,V{-.5f,-.5f,-.5f},V{.5f,.5f,.5f});
        V x=weights(a.x),y=weights(a.y),z=weights(a.z);
        int index=(int(k.z-1)*n+int(k.y-1))*n+int(k.x-1);
        V value{};
        for(int j=0;j<3;j++)for(int i=0;i<3;i++){
            auto p=field+index+(j*n+i)*n;
            value+=(p[0]*x.x+p[1]*x.y+p[2]*x.z)*(y[i]*z[j]);
        }
        return value;
    }
    V sheen(int id,float t,float spin)const{
        float s=spin*24.f,along=sat(t)*12.f;
        int i=int(floorf(s+.5f)),j=int(along+.5f);
        V a=weights(s-i),b=weights(along-j);
        V value{};
        auto base=fibre.data()+(id*15+j)*24;
        // Wrap the angular coordinate at the crown of each section.
        for(int k=0;k<3;k++){
            auto q=base+24*k;
            value+=(q[(i+23)%24]*a.x+q[(i+24)%24]*a.y+q[(i+25)%24]*a.z)*b[k];
        }
        return value;
    }
    V colour(V p,int id,float t)const{
        V bulk=sample<21>(p*(1.f/16)+V{10,8,10},gain.data());
        V cut=sample<33>(p*(1.f/9.3f)+V{16,13,16},gain.data()+coarse);
        float s=sat(t)*10.f;
        int i=int(s+.5f);
        V w=weights(s-i);
        auto q=gain.data()+coarse+local+13*id+i;
        return bulk+cut+q[0]*w.x+q[1]*w.y+q[2]*w.z;
    }
};
inline const Undertone& undertone(bool man){
    static const Undertone june(juneColour,juneFibre),felix(felixColour,felixFibre);
    return man?felix:june;
}
} // namespace jf::crown
