#pragma once
#include "cage.hpp"

namespace jf {
// Optional small corrections in the actor's own moving frame. All distances
// are millimetres. Zero controls recover the original performance exactly.
struct Articulation {
    static constexpr int muscles=57;
    static constexpr int count=muscles+FacialCage::count*3;
    float value[count]{};
    FacialCage cage;
    void prepare(bool male){cage.set(male,value+muscles);}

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
    // Corrections to ocular convergence and vertical disparity are equal
    // and opposite. Common eye travel still belongs to the gaze controls.
    float convergence()const{return value[25];}
    float irisHeight(float side)const{return side*value[26];}
    P radius(P axes)const{return {axes.x+value[27],axes.y+value[28]};}
    void eyelid(float s,float q,float bell,float& top,float& low,float& shut)const{
        if(bell<=0)return;
        const float* k=value+(s<0?29:37);
        float a=bell*curve(k,4,q);
        float b=bell*curve(k+4,4,q);
        if(a==0.f&&b==0.f)return;
        // Preserve a shared closed seam. On a blink the lower lid is
        // comparatively stationary and the upper lid meets it.
        float center=(top+low+a+b)*.5f;
        float radius=std::max(0.f,(top-low+a-b)*.5f);
        top=center+radius;
        low=center-radius;
        shut+=.23f*a+.77f*b;
    }
    void brow(float s,float t,float& x,float& y)const{
        const float* k=value+(s<0?45:51);
        x+=mix(k[0],k[1],sat(t));
        y+=curve(k+2,4,t*2-1);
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
