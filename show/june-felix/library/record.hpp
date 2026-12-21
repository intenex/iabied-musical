#pragma once
#include "../fitting.hpp"
#include <filesystem>

// Both stages record the final bone, finger, blink and lip performance.
// The JFA stream is independent of the camera and the display frame.
namespace jf::portable {
namespace fs=std::filesystem;
// Evaluate landmarks on the shared lip rings. The sagittal split
// stays at index 0 even when one corner pulls sideways in a smile.
constexpr int around=41, cushion=11;
constexpr int samples=4*(around+cushion);
inline void sample(float*& q,const Head& head){
    auto band=[&](int n,int step,float offset){
        for(int side:{0,1})for(int i=-n/2;i<=n/2;i++){
            float a=Head::lipAngle(Head::commissureSpans/2+i*step);
            V p=head.fitted(head.skin(a,head.mouthY+(side?offset:-offset),false,side).p.xyz);
            *q++=p.y;
            *q++=p.z;
        }
    };
    band(around,4,0.f);
    band(cushion,12,3.65f);
}
// Keep the 41 fitting meridians and also record the actual opening at
// every intervening vertex. On a rounded vowel a corner can travel the
// entire distance between two fitting points in a single frame.
constexpr int edge=4*around+1;
inline void aperture(float*& q,const Head& head){
    for(int i=-edge/2;i<=edge/2;i++){
        float a=Head::lipAngle(Head::commissureSpans/2+i);
        auto y=[&](bool top){
            return head.fitted(head.skin(a,head.mouthY,false,top).p.xyz).y;
        };
        *q++=y(true)-y(false);
    }
}
constexpr int fields=420,dialogue=fields+2+samples+edge;
inline void put(std::ostream& f,const Pose& p,Role who,bool measured){
    // The geometry portion shares the 388-float fitting.mts convention.
    float row[dialogue],*q=row;
    for(auto& b:p.bone)for(auto v:{b.o,b.x,b.y,b.z}){
        *q++=v.x;*q++=v.y;*q++=v.z;
    }
    for(auto& digits:p.finger)for(auto& digit:digits)for(auto v:digit){
        *q++=v.x;*q++=v.y;*q++=v.z;*q++=v.w;
    }
    auto& e=p.e;
    for(float v:{e.jaw,e.close,e.press,e.pucker,e.funnel,e.tuck,e.stretch,e.lift,e.lower,e.side,
                 e.tongue,e.th,e.smile,e.wry,e.frown,e.pout,e.cheek,e.blink,e.squint,e.wide,e.droop,
                 e.inner,e.outer,e.knit,e.arch,e.gazeX,e.gazeY})*q++=v;
    Head head(who,e,p.convergence);
    auto seam=head.lips(0);
    *q++=p.visible?1.f:0.f;
    *q++=p.convergence;
    *q++=p.pupil;
    *q++=seam.top;
    *q++=seam.low;
    if(measured){
        *q++=e.speech;
        *q++=e.sibilant;
        sample(q,head);
        aperture(q,head);
    }
    if(q!=row+(measured?dialogue:fields))throw std::runtime_error("Performance row width changed");
    for(auto t=row;t<q;t++)if(!std::isfinite(*t))throw std::runtime_error("Invalid pose");
    f.write(reinterpret_cast<const char*>(row),(q-row)*sizeof(float));
}
template<class Source>
void track(fs::path root,string id,Role who,int n,Source get){
    int start=n,end=-1,count=0;
    for(int i=0;i<n;i++)if(get(i).visible){
        start=std::min(start,i);end=i;count++;
    }
    if(!count)return;
    auto folder=root/castName[who];
    fs::create_directories(folder);
    auto dest=folder/(id+".jfa");
    std::ofstream f(dest,std::ios::binary);
    // Keep the existing stream for the studio and the silent send-off.
    // A book actor keeps the same rig through speaking and listening.
    bool measured=id!="study"&&id!="20"&&who!=ADA;
    uint32_t header[]={uint32_t(who),30,uint32_t(n),uint32_t(measured?dialogue:fields),uint32_t(start),uint32_t(end)};
    f.write(measured?"JFA3":"JFA1",4);
    f.write(reinterpret_cast<const char*>(header),sizeof(header));
    // Keep time relative to the film. Hold the last real pose outside of
    // the entrance and exit, while retaining the actual visibility bit.
    Pose prev=get(start);
    for(int i=0;i<n;i++){
        auto& next=get(i);
        if(next.visible)prev=next;
        prev.visible=next.visible;
        put(f,prev,who,measured);
    }
    f.close();
    if(!f)throw std::runtime_error("Cannot write "+dest.string());
    printf("%s,%s,%d,%d,%d,%d\n",castName[who],id.c_str(),n,count,start,end);
}
} // namespace jf::portable
