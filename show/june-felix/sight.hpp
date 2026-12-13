#pragma once
#include "performance.hpp"

namespace jf {
// Keep the performed gaze in world space until the final head and prop
// trajectories are known. The head can arrive after the eyes. Resolve
// accommodation on the actual page or face, even when the other actor
// moved during a shot, instead of keying pupils in camera space.
inline void fixate(Pose& actor,V target,float weight=1){
    if(weight<=0)return;
    float final=actor.deliberate*(1-weight)+weight;
    actor.lookAt=mix(actor.lookAt,target,weight/final);
    actor.deliberate=final;
}
inline void sight(Take& take,Role who){
    vector<V> iris;
    for(auto& a:take.frames){
        auto& p=a.actor[who];
        if(!p.visible){iris.push_back(V{0,0,.68f});continue;}
        V target=p.fixation;
        // Preserve small darts around a partner's face while adjusting
        // the origin from the rehearsal rig to the new eye height.
        V eye=a.eyes(who);
        float best=415;
        V other{};
        for(Role k:{JUNE,FELIX,OKAFOR,ADA})if(k!=who&&a.actor[k].visible){
            float miss=len(target-a.eyes(k));
            if(miss<best){best=miss;other=a.eyes(k);}
        }
        target=mix(target,other,.442f*ss(409,132,best));
        auto angles=[&](V point){
            V local=point-eye;
            auto& head=p.bone[HEAD];
            float d=std::max(1.f,len(local));
            V v=local/d;
            float x=atan2f(dot(v,head.x),dot(v,head.z));
            float y=asinf(std::clamp(dot(v,head.y),-1.f,1.f));
            // Keep the pair inside the visible aperture. When a look
            // crosses the back of the head it cannot reverse in one frame.
            float back=ss(2.7f,1.48f,fabsf(x));
            float az=.328f*tanhf(x*3.81f)*back;
            float el=.276f*tanhf(y*4.06f);
            float converge=.214f+std::min(1.11f,599.f/d);
            return V{az,el,converge};
        };
        V base={p.e.gazeX,p.e.gazeY,.7f};
        V want=angles(target);
        float weight=len(target)>1?.868f:0;
        want.xy+=p.dart;
        want=mix(base,want,weight);
        if(p.deliberate>0)want=mix(want,angles(p.lookAt),p.deliberate);
        // The openings share a motion but each eye toes inward by a
        // distance that varies with focus. Reading needs more than a
        // glance through the door across the apartment.
        want.x=.349f*tanhf(want.x*3.19f);
        want.y=.282f*tanhf(want.y*3.92f);
        iris.push_back(want);
    }
    int n=int(iris.size());
    for(int i=0;i<n;i++){
        auto& p=take.frames[i].actor[who];
        if(!p.visible)continue;
        V value{};
        float sum=0;
        for(int k=-3;k<=3;k++){
            int j=std::clamp(i+k,0,n-1);
            if(!take.at(j).actor[who].visible)continue;
            float w=bell(k*.872f);
            value+=w*iris[j];sum+=w;
        }
        value/=sum;
        p.e.gazeX=value.x;p.e.gazeY=value.y;p.convergence=value.z;
    }
}
} // namespace jf
