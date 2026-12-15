#pragma once
#include "geometry.hpp"

namespace jf {
// The roots and the loose hairs follow a smooth field around the comb.
// Its derivatives move tangents and normals along with each fibre.
struct HairField {
    static constexpr int nx=16,ny=17,nz=16,count=nx*ny*nz;
    static constexpr float cell=22.f;
    const Q* nodes=nullptr;
    struct Influence {
        int left;
        float w[3],d[3];
        Influence(float s,int n){
            int base=std::clamp(int(floorf(s+.5f)),1,n-2);
            left=base-1;
            float u=std::clamp(s-base,-.5f,.5f);
            w[0]=.5f*sq(.5f-u);
            w[1]=.75f-u*u;
            w[2]=.5f*sq(.5f+u);
            d[0]=(u-.5f)/cell;
            d[1]=-2*u/cell;
            d[2]=(u+.5f)/cell;
        }
    };
    Frame change(V p)const{
        p=p/cell+V{7,6,8};
        Influence x(p.x,nx),y(p.y,ny),z(p.z,nz);
        Frame a;
        for(int k=0;k<3;k++)for(int j=0;j<3;j++){
            auto m=nodes+((z.left+k)*ny+y.left+j)*nx+x.left;
            V b=m[0].xyz*x.w[0]+m[1].xyz*x.w[1]+m[2].xyz*x.w[2];
            V u=m[0].xyz*x.d[0]+m[1].xyz*x.d[1]+m[2].xyz*x.d[2];
            float w=y.w[j]*z.w[k];
            a.o+=b*w;
            a.x+=u*w;
            a.y+=b*(y.d[j]*z.w[k]);
            a.z+=b*(y.w[j]*z.d[k]);
        }
        return a;
    }
    void gather(Mesh& m,size_t start)const{
        if(!nodes||start==m.v.size())return;
        const auto& f=m.f;
        float gain=1/dot(f.x,f.x);
        auto local=[&](V d){return V{dot(d,f.x),dot(d,f.y),dot(d,f.z)};};
        for(size_t i=start;i<m.v.size();i++){
            auto& x=m.v[i];
            Frame a=change(f.local(x.p.xyz)*gain);
            x.p.xyz+=f.dir(a.o);
            V n=local(x.n.xyz);
            V normal=cross(a.y,a.z)*n.x+cross(a.z,a.x)*n.y+cross(a.x,a.y)*n.z;
            x.n.xyz=f.normal(normal);
            if(int(x.p.w)==int(HAIR)){
                V t={x.uv.z,x.uv.w,x.c.w};
                float r=len(t);
                t=f.normal(a.dir(local(t)))*r;
                x.uv.zw=t.xy;
                x.c.w=t.z;
            }
        }
    }
};

struct HairStyle {
    // Each station stores three offsets in mm, then log radius.
    vector<Q> offsets;
    vector<Q> roots;
#ifdef JF_TAKE
    const Q* motion=nullptr;
    struct Wisp {
        std::array<Q,12> path;
        Q tint;
    };
    vector<Wisp> wisps;
#endif
    vector<Q> curves;
    static constexpr int knots=11;
    Q guide(size_t index,float t)const{
        if(curves.empty())return {};
        float a=t*(knots-3);
        int k=int(a+.5f);
        float b=a-k;
        auto p=curves.data()+index*knots+k;
        return (.5f*sq(.5f-b))*p[0]+(.75f-b*b)*p[1]+(.5f*sq(.5f+b))*p[2];
    }
};
struct HairStation {
    int lock,index,segments,kind;
    bool shaped;
    V position;
    float radius,flat;
};
} // namespace jf
