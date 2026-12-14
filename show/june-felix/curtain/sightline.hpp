#pragma once
#include "call.hpp"

namespace jf::curtain {
// An eye can project into the gate and still be hidden by something on
// the street. Check the segment against both sets, using the same trim
// and mounting as Renderer::prepare. Patches are contiguous in memory.
struct Obstructions {
    struct Group {V a,b; size_t start,stop;};
    Mesh mesh;
    vector<Group> groups;
    size_t boundary=0;
    void index(){
        for(size_t base=0;base<mesh.tri.size();base+=576){
            Group q{vec(1e7f),vec(-1e7f),base,std::min(base+576,mesh.tri.size())};
            for(size_t i=q.start;i<q.stop;i++){
                V v=mesh.v[mesh.tri[i]].p.xyz;
                q.a=simd_min(q.a,v);q.b=simd_max(q.b,v);
            }
            groups.push_back(q);
        }
    }
    bool blocked(V eye,V target,V& where,int& kind)const{
        V span=target-eye,inv{};
        for(int k=0;k<3;k++)inv[k]=1/(fabsf(span[k])<1e-7f?1e-7f:span[k]);
        float first=.99998f;
        bool hit=false;
        for(auto& g:groups){
            V l=(g.a-eye)*inv,r=(g.b-eye)*inv;
            float a=simd_reduce_max(simd_min(l,r)),b=simd_reduce_min(simd_max(l,r));
            if(std::max(0.f,a)>std::min(first,b))continue;
            for(size_t i=g.start;i<g.stop;i+=3){
                uint32_t base=mesh.tri[i];
                auto& v=mesh.v[base];
                int m=int(v.p.w)%32;
                if(m==SKY||m==GLASS||(base<boundary&&(m==BLOCK||m==NEIGHBOUR)))continue;
                V p=v.p.xyz;
                V x=mesh.v[mesh.tri[i+1]].p.xyz-p;
                V y=mesh.v[mesh.tri[i+2]].p.xyz-p;
                V h=cross(span,y);
                float det=dot(h,x);
                if(fabsf(det)<1.e-8f)continue;
                V s=eye-p;
                float u=dot(s,h)/det;
                if(u<0||u>1)continue;
                V q=cross(s,x);
                float w=dot(span,q)/det;
                if(w<0||w+u>1)continue;
                float d=dot(y,q)/det;
                if(d*len(span)<12||d>=first)continue;
                first=d;where=eye+span*d;kind=m;hit=true;
            }
        }
        return hit;
    }
};

// Transform each sightline into the coordinate system of the closed
// casement. This checks the moving rails, hinges, handles and stiles as
// well as the brickwork, without rebuilding meshes for every exposure.
struct Sightline {
    Obstructions set,leaves[3];
    Sightline(){
        Apartment home(set.mesh);
        home.fixed();
        fitInterior(set.mesh,home.mount);
        set.boundary=set.mesh.v.size();
        buildStreet(set.mesh);
        set.index();
        for(int i=0;i<3;i++){
            Casement(leaves[i].mesh).leaf(i,0);
            leaves[i].index();
        }
    }
    bool blocked(V eye,V target,float opening,V& where,int& kind)const{
        if(set.blocked(eye,target,where,kind))return true;
        for(int i=0;i<3;i++){
            Frame rest=Casement::axis(i,0),now=Casement::axis(i,opening);
            auto back=[&](V p){return rest.at(now.local(p));};
            if(!leaves[i].blocked(back(eye),back(target),where,kind))continue;
            where=now.at(rest.local(where));
            return true;
        }
        return false;
    }
};
} // namespace jf::curtain
