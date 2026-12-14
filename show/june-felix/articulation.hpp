#pragma once
#include "cage.hpp"
#include "orbit.hpp"
#include "coiffure.hpp"

namespace jf {
// Optional small corrections in the actor's own moving frame. Position offsets
// are millimetres. Zero controls recover the original performance exactly.
struct Articulation {
    static constexpr int muscles=57;
    static constexpr int count=muscles+FacialCage::count*3;
    float value[count]{};
    FacialCage cage,perimeter;
    const HairStyle* style=nullptr;
    struct Naris {
        std::array<float,12> wall{};
#ifdef JF_TAKE
        std::array<float,24> bridge{};
#endif
        float aperture(float x,float u,float q,float w,float upper)const{
            auto side=[&](int i){return mix(wall[i],wall[6+i],ss(-1.34f,1.34f,x));};
            // Local shifts, slope and two log radii. The long axis points
            // from the septum toward the cheek on each side.
            float t=u-side(0);
            float v=q-side(1)-side(2)*t;
            t*=expf(-side(3));
            v*=expf(-side(4))/w;
            v/=1.366f-.716f*ss(-.37f,.23f,v*w);
            return bell(t/upper,v)*expf(side(5));
        }
    } naris;
    bool surfaces=false;
    void prepare(bool male){cage.set(male,value+muscles);}

    OrbitalDetail orbit;
    static float curve(const float* knots,int n,float u){
        return OrbitalDetail::curve(knots,n,u);
    }
    // Shape the two vermilion pads independently on a vowel. Both pads
    // follow the same seam in contact. Displacements decay through the
    // surrounding cheek, well before the columella or chin.
    static constexpr int lipKnots=17;
    static constexpr int lipCount=2*lipKnots+10;
    std::array<float,lipCount> rim{};
    V cushion(float u,float v,float gap,bool upper)const{
        float w=ss(10.f,0.f,fabsf(v))*ss(1.42f,1.f,fabsf(u));
        if(w<=0)return {};
        float common=curve(rim.data(),lipKnots,u);
        float part=ss(1.f,.868f,fabsf(u))*curve(rim.data()+lipKnots,lipKnots,u);
        float delta=gap>0.f?std::max(-gap,ss(0.f,1.13f,gap)*part):0.f;
        float x=curve(rim.data()+2*lipKnots,5,u);
        float z=curve(rim.data()+2*lipKnots+5,5,u);
        return V{x,common+(upper?.5f:-.5f)*delta,z}*w;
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
        if(orbit.active){
            // Keep the centre height anchored and let both sides of
            // each lid curve towards the corners independently.
            const float* p=orbit.side(s);
            a+=bell*(curve(p+20,8,q)-curve(p+20,8,0.f));
            b+=bell*(curve(p+28,8,q)-curve(p+28,8,0.f));
        }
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
        if(orbit.active){
            const float* p=orbit.side(s);
            x+=curve(p,7,2*t-1);
            y+=curve(p+7,7,2*t-1);
        }
    }
    struct Bite {
        static constexpr int count=16;
        float value[count]{};
        enum Part { UpperTeeth, LowerTeeth, UpperLip, LowerLip, Tongue };
        V move(Part surface,V p,float t=0)const{
            float u=std::clamp(p.x/21.f,-1.31f,1.31f);
            if(surface==UpperTeeth||surface==LowerTeeth){
                // The premolars, canines and incisors turn together,
                // with a shallow arch and a single depth for each row.
                const float* r=value+(surface==UpperTeeth?0:4);
                p.y+=r[0]+u*(r[1]+u*r[2]);
                p.z+=r[3];
            }else if(surface==UpperLip||surface==LowerLip){
                // Rotation into the cheek starts behind the shared
                // lip edge. Rolling the lip reveals the enamel.
                const float* r=value+(surface==UpperLip?8:11);
                float turn=ss(0.f,surface==UpperLip?.253f:.19f,t)*ss(1.f,.747f,t);
                float amount=turn*(r[0]+u*(r[1]+u*r[2]));
                p.x+=std::clamp(u,-1.f,1.f)*amount*(surface==UpperLip?.5f:1.175f);
                p.y+=(surface==UpperLip?1.f:-1.f)*amount;
            }else if(surface==Tongue){
                p.y+=value[14];
                p.z+=value[15];
            }
            return p;
        }
    } bite;
    static constexpr int extra=lipCount+Bite::count+12;
    float incisor(float x)const{
        float a=std::clamp(x/21.f,-1.31f,1.31f);
        return value[20]+a*(value[21]+a*value[22]);
    }
    float mandible(float x)const{
        return value[23]+value[24]*std::min(1.42f,sq(x/21.f));
    }
};
} // namespace jf
