#pragma once
// Millimetres, +Y up, +Z out of the face, +X the actor's left.
// The same indexed surfaces feed the movie renderer and the interchange writer.
#include <simd/simd.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <stdexcept>
#include <string>
#include <vector>

namespace jf {
using std::vector, std::string;
// A fixed topology within each edition keeps velocity buffers, studio
// rigs and exported morph targets aligned across the whole performance.
#if defined(JF_FINE) && JF_FINE
constexpr bool highDetail=true;
#else
constexpr bool highDetail=false;
#endif
using V = simd_float3;
using P = simd_float2;
using Q = simd_float4;
constexpr V X{1,0,0}, Y{0,1,0}, Z{0,0,1};
constexpr float pi = 3.141592653589793f, tau = 2*pi, deg = pi/180;
inline float dot(V a,V b){return simd_dot(a,b);}
inline V cross(V a,V b){return simd_cross(a,b);}
inline float len(V a){return simd_length(a);}
inline V unit(V a,V fallback=Z){float l2=dot(a,a);return l2>1.e-15f?a/sqrtf(l2):fallback;}
inline float sat(float a){return std::clamp(a,0.f,1.f);}
inline float sq(float a){return a*a;}
inline float bell(float x){return expf(-x*x);}
inline float bell(float x,float y){return expf(-x*x-y*y);}
inline float root(float x){return sqrtf(std::max(0.f,x));}
inline float ramp(float a,float b,float x){return sat((x-a)/(b-a));}
inline float smooth(float x){return x*x*(3.f-2.f*x);}
inline float ss(float a,float b,float x){return smooth(ramp(a,b,x));}
inline float bump(float a,float b,float c,float d,float t){return ss(a,b,t)*ss(d,c,t);}
template<class T> inline T mix(T a,T b,float f){return a+(b-a)*f;}
inline Q four(V a,float b=0){return {a.x,a.y,a.z,b};}
inline V rgb(unsigned x){return V{float(x>>16&255),float(x>>8&255),float(x&255)}/255.f;}
inline V vec(float a){return {a,a,a};}
inline V rot(V p,V a,float t){
    float s=sinf(t),c=cosf(t);
    return p*c+a*dot(a,p)*(1-c)+cross(a,p)*s;
}
inline V along(V p,V a,V b,V c,V d){return a+b*p.x+c*p.y+d*p.z;}

struct Frame {
    V o{}, x=X, y=Y, z=Z;
    V dir(V p) const {return x*p.x+y*p.y+z*p.z;}
    V at(V p) const {return o+dir(p);}
    V local(V p) const {V v=p-o;return {dot(x,v),dot(y,v),dot(z,v)};}
    V normal(V p)const{return unit(dir(p));}
    Frame offset(V p)const{return {at(p),x,y,z};}
    Frame turn(V axis,float t)const{
        V a=unit(dir(axis));return {o,rot(x,a,t),rot(y,a,t),rot(z,a,t)};
    }
    Frame operator*(Frame b)const{return {at(b.o),dir(b.x),dir(b.y),dir(b.z)};}
    static Frame look(V o,V z,V up=Y){
        z=unit(z);V x=unit(cross(up,z),X);return {o,x,cross(z,x),z};
    }
};

struct Dice {
    uint32_t state;
    float operator()(){
        state=state*747796405u+2891336453u;
        auto v=((state>>((state>>28u)+4u))^state)*277803737u;
        return float((v>>22u)^v)*2.32830643654e-10f;
    }
    float range(float a,float b){return mix(a,b,(*this)());}
    float sym(){return (*this)()*2-1;}
};
template<class T> inline T cat(T a,T b,T c,T d,float t){
    return b+0.5f*t*(c-a+t*(2.f*a-5.f*b+4.f*c-d+t*(3.f*(b-c)+d-a)));
}
template<class List> inline auto spline(const List& s,float u){
    int n=int(s.size())-1;float f=sat(u)*n;int i=std::min(int(f),n-1);
    return cat(s[std::max(0,i-1)],s[i],s[i+1],s[std::min(n,i+2)],f-i);
}
// Cubic interpolation through unevenly spaced millimetre measurements.
template<int N> inline float profile(const P (&rows)[N],float x){
    if(x<=rows[0].x)return rows[0].y;
    if(x>=rows[N-1].x)return rows[N-1].y;
    int i=0;while(rows[i+1].x<x)++i;
    P a=rows[std::max(i-1,0)],b=rows[i],c=rows[i+1],d=rows[std::min(i+2,N-1)];
    float h=c.x-b.x,u=(x-b.x)/h,v=1-u;
    return mix(b.y,c.y,smooth(u))+u*v*h*(v*(c.y-a.y)/(c.x-a.x)-u*(d.y-b.y)/(d.x-b.x));
}

enum Kind { MATTE=0,SKIN=1,LIP=2,EYE=3,HAIR=4,ENAMEL=5,
            KNIT=6,DENIM=7,JERSEY=8,WOOD=9,BRASS=10,GLAZE=11,
            LAMP=12,GLASS=13,PAPER=14,SKY=15,VELVET=16,BEARD=17,
            PRINT=18,DISPLAY=19,WALL=20,TILE=21,STEEL=22,BREAD=23,LEAF=24,
            BLOCK=25,NEIGHBOUR=26,WATER=27,ICE=28,CLOTH=29,MENISCUS=30,FEATHER=31 };
struct Paint {
    V c;
    Kind kind;
    float rough;
    Paint(unsigned s,Kind k=MATTE,float r=.55f):c(rgb(s)),kind(k),rough(r){}
    Paint(V s,Kind k=MATTE,float r=.55f):c(s),kind(k),rough(r){}
    Paint tint(float amount)const{return {c*amount,kind,rough};}
};
struct Vertex {
    Q p,n,c,uv;
    Vertex(V v,Paint m,Q tex={},V normal={}):p(four(v,m.kind)),n(four(normal,m.rough)),c(four(m.c,1)),uv(tex){}
};
struct Mesh {
    vector<Vertex> v;
    vector<uint32_t> tri;
    Frame f;
#ifdef JF_STAGE
    struct Eye {V at,out;};vector<Eye> eyes;   // eyes that aren't of the kind EYE say where they are, for the check of covered faces (numbers/checks.hpp)
#endif
    struct Chart {uint32_t base;int nu,nv;};
    bool charted=false;
    vector<Chart> charts;
    // Most vertex grids also describe their own faces. At a branch
    // (the thumb leaving the palm), preserve the actual index range
    // for both shading and ray tracing. Keep the JFM chart format.
    struct Stitch {uint32_t base;size_t first,count;};
    vector<Stitch> stitches;
    void stitchedFrom(size_t first){
        if(charted)stitches.push_back({charts.back().base,first,tri.size()-first});
    }
    const Stitch* stitch(Chart chart,size_t& cursor)const{
        if(cursor<stitches.size()&&stitches[cursor].base==chart.base)
            return &stitches[cursor++];
        return nullptr;
    }
    void reset(){v.clear();tri.clear();charts.clear();stitches.clear();f={};
#ifdef JF_STAGE
        eyes.clear();
#endif
    }
    void append(const Mesh& src){
        // Already in world space. The component buffers are filled
        // independently and concatenated in actor order.
        uint32_t base=uint32_t(v.size());
        v.insert(v.end(),src.v.begin(),src.v.end());
        if(charted)for(auto patch:src.charts){
            patch.base+=base;charts.push_back(patch);
        }
        size_t start=tri.size();
        if(charted)for(auto s:src.stitches)stitches.push_back({base+s.base,start+s.first,s.count});
        tri.resize(start+src.tri.size());
        for(size_t i=0;i<src.tri.size();i++)tri[start+i]=base+src.tri[i];
    }
    void add(const Mesh& src){
        uint32_t base=uint32_t(v.size());
        for(auto a:src.v){
            a.p.xyz=f.at(a.p.xyz);a.n.xyz=f.dir(a.n.xyz);
            if(a.p.w==float(HAIR)){V t=f.dir(V{a.uv.z,a.uv.w,a.c.w});a.uv.zw=t.xy;a.c.w=t.z;}
            v.push_back(a);
        }
        for(auto i:src.tri)tri.push_back(i+base);
    }
    void quad(uint32_t a,uint32_t b,uint32_t c,uint32_t d){
        tri.push_back(a);tri.push_back(b);tri.push_back(c);
        tri.push_back(a);tri.push_back(c);tri.push_back(d);
    }
    // Parametric patch with optional joined U seam. Supply exact normals or ask
    // for central differences. The direction of increasing U cross V is outside.
    template<class Fn> uint32_t patch(int nu,int nv,Fn point,bool loop=false,float flip=1){
        uint32_t base=v.size();int nx=nu+1;
        if(charted)charts.push_back({base,nu,nv});
        for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++)
            v.push_back(point(float(i)/nu,float(j)/nv));
        auto p=[&](int i,int j)->V{return v[base+i+j*nx].p.xyz;};
        for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){
            int k=base+i+j*nx;
            Vertex &q=v[k];
            if(dot(q.n.xyz,q.n.xyz)<1.e-10f){
                V du=p(i<nu?i+1:loop?1:nu,j)-p(i?i-1:loop?nu-1:0,j);
                V dv=p(i,std::min(j+1,nv))-p(i,std::max(j-1,0));
                V face=cross(du,dv);
                if((j==0||j==nv)&&dot(du,du)<1.e-6f*dot(dv,dv)){ // the row closes to a point: it faces the way the ring round it does
                    face=V{};int r=j?nv-1:1;
                    for(int c=0;c<nu;c++)face+=cross(p(c+1,r)-p(c,r),j?p(c,nv)-p(c,r):p(c,r)-p(c,0));
                }
                q.n.xyz=unit(face)*flip;
            }
            if(i<nu&&j<nv){
                if(flip>0)quad(k,k+1,k+1+nx,k+nx);else quad(k,k+nx,k+nx+1,k+1);
            }
        }
        for(size_t k=base;k<v.size();k++){
            auto &q=v[k];q.p.xyz=f.at(q.p.xyz);q.n.xyz=f.normal(q.n.xyz);
        }
        return base;
    }
    void oval(V o,V r,Paint m,int nu=28,int nv=18){
        patch(nu,nv,[&](float u,float t){
            float a=u*tau,b=(t-.5f)*pi;
            V h={sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};
            return Vertex(o+h*r,m,Q{u,t,0,0},unit(h/r));
        },true);
    }
    template<class Fn> void tube(int n,int sides,Fn trace,Paint m,V guide=Y,float flat=1.f,float phase=0){
        // Parallel transport avoids pinched rings on hairpins and fingers.
        if(charted)charts.push_back({uint32_t(v.size()),sides,n});
        vector<Q> pts(n+1);
        for(int j=0;j<=n;j++) pts[j]=trace(float(j)/n);
        V a{},b{};float dist=0;
        for(int j=0;j<=n;j++){
            V tangent=unit(pts[std::min(j+1,n)].xyz-pts[std::max(0,j-1)].xyz);
            if(j==0&&fabsf(dot(guide,tangent))>.995f)guide=fabsf(tangent.x)<.8f?X:Z;
            a=unit(cross(guide,tangent),X);
            guide=b=unit(cross(tangent,a),Y);
            if(j)dist+=len(pts[j].xyz-pts[j-1].xyz);
            for(int i=0;i<=sides;i++){
                float u=float(i)/sides,ang=u*tau;
                V radial=a*sinf(ang)+b*(flat*cosf(ang));
                V norm=unit(a*(flat*sinf(ang))+b*cosf(ang));
                V p=pts[j].xyz+pts[j].w*radial;
                uint32_t k=v.size();
                v.emplace_back(f.at(p),m,Q{u+phase,float(j)/n,dist,pts[j].w},f.normal(norm));
                if(m.kind==KNIT||m.kind==JERSEY||m.kind==DENIM||m.kind==VELVET)
                    v.back().uv=Q{u*tau*pts[j].w,dist,0,0};
                if(m.kind==HAIR){
                    // Only lock guides encode optical density in the tangent
                    // length. Free strands stay at unit length at every rig scale.
                    V t=f.normal(tangent);
                    v.back().uv.zw=t.xy;v.back().c.w=t.z;
                }
                if(j&&i)quad(k-sides-2,k-1,k,k-sides-1);
            }
        }
    }
    void curve(const vector<Q>& controls,Paint m,int n=24,int sides=10,V guide=Y,float flat=1,float seed=0){
        tube(n,sides,[&](float t){return spline(controls,t);},m,guide,flat,seed);
    }
    void rod(V a,V b,float r,Paint m,int sides=12){
        tube(1,sides,[&](float t){return four(mix(a,b,t),r);},m);
    }
};
struct Scope {
    Mesh& mesh;Frame saved;
    Scope(Mesh& g,Frame local):mesh(g),saved(g.f){g.f=saved*local;}
    ~Scope(){mesh.f=saved;}
};
} // namespace jf
