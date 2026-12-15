#pragma once
#include "geometry.hpp"

namespace jf {
// Fine controls around the moving eye. The surface follows the upper
// orbital rim in three dimensions, including the skin below the hair.
struct OrbitalDetail {
    bool active=false;
    std::array<float,8> lens{};
    P irisUV(float s,P axes,float ix,float iy)const{
        const float* d=lens.data()+(s>0?4:0);
        float x=ix/std::max(.01f,axes.x+d[0]),y=iy/std::max(.01f,axes.y+d[1]);
        return P{x+d[2]*y,y+d[3]*x};
    }
    static float curve(const float* knots,int n,float u){
        // Uniform cubic B-spline with repeated endpoints. Equal ordinates
        // translate the entire curve, including its endpoints.
        float f=sat(.5f+.5f*u)*(n-1);
        int i=int(f);
        float t=f-i,s=1-t;
        float a=knots[std::max(0,i-1)],b=knots[i];
        float c=knots[std::min(n-1,i+1)],d=knots[std::min(n-1,i+2)];
        return b+((a-b)*s*s*s+(c-b)*(1+3*t+3*t*t-3*t*t*t)+(d-b)*t*t*t)/6;
    }
    static constexpr int arcCount=36;
    std::array<float,2*arcCount> arc{};
    const float* side(float s)const{return arc.data()+(s>0?arcCount:0);}
    float thickness(float s,float t)const{
        return expf(curve(side(s)+14,6,2*t-1));
    }
    // Depth of the orbital rim, applied to every surface over the bone.
    // A change in the far temple moves both hair and skin in profile.
    std::array<float,12> shelf{};
    static float dv(float a,float b,float v){
        float t=sat((v-a)/(b-a));
        return 6*t*(1-t)/(b-a);
    }
    // d(curve(2t-1))/dt, for transporting the shading normal.
    static float slope(const float* knots,int n,float t){
        if(t<=0||t>=1)return 0.f;
        float f=t*(n-1);
        int i=int(f);
        float q=f-i,s=1-q;
        float a=knots[std::max(0,i-1)],b=knots[i];
        float c=knots[std::min(n-1,i+1)],d=knots[std::min(n-1,i+2)];
        return (n-1)*(.5f*(b-a)*s*s+(c-b)*(.5f+q-q*q)+.5f*(d-c)*q*q);
    }
    static float height(V p){
        return ss(9.f,18.f,p.y)*ss(66.f,39.f,p.y)*ss(3.f,53.f,p.z);
    }
    V ridge(V p,V* normal=nullptr)const{
        float x=fabsf(p.x),y=p.y,z=p.z;
        if(y<=9||y>=66||x>=81||z<=3)return p;
        float h=height(p),lat=ss(81.f,64.f,x),med=ss(1.6f,12.f,x);
        const float* k=shelf.data()+(p.x>0?6:0);
        float t=(x-8.f)/50.f;
        float a=curve(k,6,2*t-1);
        if(normal){
            float dx=((dv(81,64,x)*med+lat*dv(1.6f,12,x))*a+lat*med*slope(k,6,t)/50)*h;
            float dy=lat*med*a*(dv(9,18,y)*ss(66,39,y)+ss(9,18,y)*dv(66,39,y))*ss(3,53,z);
            float dz=lat*med*a*ss(9,18,y)*ss(66,39,y)*dv(3,53,z);
            // Inverse transpose of p -> p + Z * displacement, up to
            // the positive scale factor removed by normalization.
            V n=*normal;
            *normal=unit(n*(1+dz)-n.z*V{p.x>0?dx:-dx,dy,dz},n);
        }
        return p+Z*(a*h*lat*med);
    }
    void shape(Mesh& mesh,size_t start)const{
        Frame f=mesh.f;
        float inv=1.f/dot(f.x,f.x);
        for(size_t i=start;i<mesh.v.size();++i){
            auto& a=mesh.v[i];
            V p=f.local(a.p.xyz)*inv;
            if(p.y<=9||p.y>=66||fabsf(p.x)>=81||p.z<=3)continue;
            V n={dot(a.n.xyz,f.x),dot(a.n.xyz,f.y),dot(a.n.xyz,f.z)};
            a.p.xyz=f.at(ridge(p,&n));
            a.n.xyz=f.normal(n);
        }
    }
};
} // namespace jf
