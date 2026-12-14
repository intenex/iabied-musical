#pragma once
#include "geometry.hpp"

namespace jf {
// Optional small corrections in the actor's own moving frame. All distances
// are millimetres. Zero controls recover the original performance exactly.
struct Articulation {
    static constexpr int count=25;
    float value[count]{};

    static float curve(const float* knots,int n,float u){
        // Uniform cubic B-spline with repeated endpoints. Equal ordinates
        // translate the entire curve, including both mouth corners.
        float f=sat(.5f+.5f*u)*(n-1);
        int i=int(f);
        float t=f-i,s=1-t;
        float a=knots[std::max(0,i-1)],b=knots[i];
        float c=knots[std::min(n-1,i+1)],d=knots[std::min(n-1,i+2)];
        return b+((a-b)*s*s*s+(c-b)*(1+3*t+3*t*t-3*t*t*t)+(d-b)*t*t*t)/6;
    }
    float width()const{return value[0];}
    float offset()const{return value[1];}
    void seam(float u,float arc,float seal,float& top,float& gap)const{
        if(fabsf(u)>1.57f)return;
        float mid=ss(1.57f,1.f,fabsf(u))*curve(value+2,9,u);
        // Both lips follow the same curve in contact. Only the open
        // interior can separate, so the seam still welds at either end.
        float change=arc*(1-ss(.55f,.88f,seal))*curve(value+11,9,u);
        float next=change!=0.f?std::max(0.f,gap+change):gap;
        top+=mid+.5f*(next-gap);
        gap=next;
    }
    float incisor(float x)const{
        float a=std::clamp(x/21.f,-1.31f,1.31f);
        return value[20]+a*(value[21]+a*value[22]);
    }
    float mandible(float x)const{
        return value[23]+value[24]*std::min(1.42f,sq(x/21.f));
    }
};
} // namespace jf
