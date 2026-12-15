#pragma once
#include "edit.hpp"

namespace jf::curtain {
// Pan in angle space, keeping azimuth unwrapped as the camera turns
// through south. A cubic spline through the departure and the river
// marks makes position, velocity and acceleration continuous across
// the tank, skyline and sun. Arrive at the last card at rest.
struct Crane {
    struct Mark {
        float t;
        Q track; // eye in millimetres, focus distance
        Q head;  // azimuth and elevation in degrees, gate/focus, iris
    };
    static constexpr int count=10;
    using Curve=std::array<Q,count>;
    std::array<Mark,count> marks;
    Curve track,head;

    // Solve for the second derivatives. Durations need not be equal.
    Curve clamp(Q Mark::*axis,Q incoming)const{
        Curve rhs{},result{};
        float u[count]{};
        for(int i=0;i<count;i++){
            auto a=marks[std::max(0,i-1)],b=marks[i],c=marks[std::min(i+1,count-1)];
            float l=b.t-a.t,r=c.t-b.t;
            Q in=i?(b.*axis-a.*axis)/l:incoming;
            Q out=i+1<count?(c.*axis-b.*axis)/r:Q{};
            float diag=2*(l+r)-(i?l*u[i-1]:0);
            u[i]=r/diag;
            rhs[i]=(6*(out-in)-(i?l*rhs[i-1]:Q{}))/diag;
        }
        for(int i=count-1;i>=0;--i)
            result[i]=rhs[i]-(i+1<count?u[i]*result[i+1]:Q{});
        return result;
    }
    static Mark measured(float t,const Lens& l){
        V d=unit(l.target-l.eye);
        return {t,four(l.eye,l.focus),{atan2f(d.x,-d.z)/deg,asinf(d.y)/deg,l.width/l.focus,l.aperture}};
    }
    Crane(const Edit& edit,float duration,bool tall,Lens first,Lens prior){
        float start=edit.lift-.18f;
        auto a=measured(start,first),b=measured(start-.02f,prior);
        auto second=[&](float offset){return mix(start,edit.button,offset/35.692f);};
        marks={{
            a,
            {second(1.85f),{-2210,2250,-14023,11621},{183.59f,3.12f,tall?.506f:1.32f,3.33f}},
            {second(3.72f),{-3740,5470,-15220,13210},{199.128f,10.13f,tall?.587f:1.316f,1.84f}},
            {second(5.91f),{-4970,10910,-17720,14841},{260.922f,16.11f,tall?.612f:1.36f,1.5f}},
            {second(7.87f),{-4150,14620,-21170,15419},{317.622f,10.39f,tall?.618f:1.394f,1.483f}},
            {second(9.98f),{-2210,17110,-26350,16896},{342.422f,7.65f,tall?.611f:1.422f,1.41f}},
            {second(11.68f),{-1150,18500,-28700,16985},{344.951f,7.12f,tall?.611f:1.421f,1.403f}},
            {second(19.67f),{2760,24120,-38460,17200},{345.524f,6.09f,tall?.601f:1.399f,1.37f}},
            {edit.button,{9167,29810,-49080,17010},{346.32f,7.013f,tall?.588f:1.381f,1.31f}},
            {duration,{10218,30910,-50830,16930},{346.49f,7.62f,tall?.58f:1.375f,1.3f}}
        }};
        if(tall)for(auto& m:marks)
            m.head.x-=1.93f*ss(second(5.4f),second(9.94f),m.t);
        track=clamp(&Mark::track,(a.track-b.track)/.02f);
        head=clamp(&Mark::head,(a.head-b.head)/.02f);
    }
    Lens operator()(float t)const{
        int i=0;
        while(i<count-2&&t>marks[i+1].t)++i;
        auto& a=marks[i];
        auto& b=marks[i+1];
        float h=b.t-a.t,v=ramp(a.t,b.t,t),u=1-v;
        auto axis=[&](Q Mark::*p,const Curve& second){
            return u*(a.*p)+v*(b.*p)+h*h/6*((u*u*u-u)*second[i]+(v*v*v-v)*second[i+1]);
        };
        Q eye=axis(&Mark::track,track),aim=axis(&Mark::head,head);
        float phi=aim.x*deg,theta=aim.y*deg;
        V d={sinf(phi)*cosf(theta),sinf(theta),-cosf(phi)*cosf(theta)};
        return {eye.xyz,eye.xyz+eye.w*d,eye.w*aim.z,eye.w,aim.w};
    }
};
} // namespace jf::curtain
