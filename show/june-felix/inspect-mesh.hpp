#pragma once
#include "geometry.hpp"

namespace jf::inspect {
struct Bounds {
    V low{1e5,1e5,1e5},high{-1e5,-1e5,-1e5};
    void add(V v){low=simd_min(low,v);high=simd_max(high,v);}
    bool meets(const Bounds& b)const{return simd_all(low<b.high)&&simd_all(high>b.low);}
};
struct Cell {
    V v[4];
    Bounds box;
    int x,y;
};
// A proper segment crossing must be interior to a triangle. Leave
// endpoint, coplanar and tangential touches alone.
inline bool pierces(V a,V b,V p,V e,V f){
    V u=e-p,v=f-p,d=p-a,r=b-a;
    V normal=cross(u,v);
    float det=dot(normal,r);
    if(fabsf(det)<.00001f)return false;
    float t=dot(d,normal)/det;
    if(t<.0002f||t>.9998f)return false;
    V h=cross(d,r);
    float s=dot(h,v)/det,w=-dot(h,u)/det;
    return s>.0001f&&w>.0001f&&s+w<.9999f;
}
inline bool cuts(const Cell& a,const Cell& b){
    for(auto [i,j]:{std::pair{0,1},{1,2},{2,3},{3,0},{0,2}}){
        if(pierces(a.v[i],a.v[j],b.v[0],b.v[1],b.v[2]))return true;
        if(pierces(a.v[i],a.v[j],b.v[0],b.v[2],b.v[3]))return true;
    }
    return false;
}
inline bool adjacent(const Cell& a,const Cell& b){
    for(V p:a.v)for(V q:b.v)if(simd_all(p==q))return true;
    return false;
}
} // namespace jf::inspect
