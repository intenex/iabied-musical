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
// In a close two-shot a small head turn could pull the pupils past the
// other actor's face. Settle on the final eye height with the same
// response as the portraits. Preserve darts and deliberate looks away.
inline P focusCorrection(const Action& a,Role who,P gaze){
    const auto& p=a.actor[who];
    Role partner=who==JUNE?FELIX:JUNE;
    if(!a.actor[partner].visible)return {};
    V point=a.eyes(partner);
    float marked=p.deliberate;
    float natural=(1-marked)*ss(247,155,len(p.fixation-point));
    float directed=marked*ss(132,50,len(p.lookAt-point));
    // When directed to the screen, keep the chosen point on the
    // display. Its centre can be several degrees from what she reads.
    if(marked>.6f&&a.prop[LAPTOP].visible){
        V screen=a.prop[LAPTOP].model.at({0,132,-142});
        float reading=ss(227,145,len(p.lookAt-screen))*ss(.6f,.93f,marked);
        if(reading>0){
            point=p.lookAt;
            natural=0;
            directed=reading;
        }
    }
    float contact=natural+directed;
    if(contact<.0001f)return {};
    Frame h=p.skull(who);
    V ray=unit(point-a.eyes(who));
    float yaw=atan2f(dot(ray,h.x),dot(ray,h.z));
    float pitch=asinf(std::clamp(dot(ray,unit(h.y)),-1.f,1.f));
    P aim{gazeYaw*yaw,gazePitch*pitch};
    float guide=natural/contact;
    aim+=p.dart*guide;
    float range=ss(.62f,.385f,fabsf(yaw))*ss(.478f,.267f,fabsf(pitch));
    float glance=mix(1.f,ss(.149f,.048f,simd_length(p.dart)),guide);
    aim.x=std::clamp(aim.x,-.281f,.281f);
    aim.y=std::clamp(aim.y,-.234f,.234f);
    return (aim-gaze)*(range*glance*(.807f*natural+.911f*directed));
}
inline void sight(Take& take,Role who){
    vector<V> iris;
    vector<P> correction(take.frames.size());
    const bool focus=(who==JUNE||who==FELIX)&&take.id!="20";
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
            float converge=.164f+std::min(.982f,587.f/d);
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
        if(focus)correction[iris.size()]=focusCorrection(a,who,want.xy);
        iris.push_back(want);
    }
    int n=int(iris.size());
    // Ease only the adjustment through a change of target. A quick
    // intentional glance in the source retains its original timing.
    if(focus)for(int i=0;i<n;i++){
        auto at=[&](int j){return correction[std::clamp(j,0,n-1)];};
        iris[i].xy+=(at(i-2)+4*at(i-1)+6*at(i)+4*at(i+1)+at(i+2))/16;
    }
    // A head turn and a new fixation can cross between two samples.
    // If an uncommitted dart goes out and back in under a quarter of a
    // second, resolve it as one glance. Keep small darts, settled looks
    // and the directed reading marks on the page at their original pace.
    vector<float> turn(n);
    if(focus){
        for(int i=1;i<n-1;i++){
            auto& p=take.at(i).actor[who];
            if(!p.visible||p.deliberate>.6f)continue;
            int a=std::max(0,i-4),b=std::min(n-1,i+4);
            if(!take.at(a).actor[who].visible||!take.at(b).actor[who].visible)continue;
            P before=iris[i].xy-iris[a].xy,after=iris[i].xy-iris[b].xy;
            float reversal=ss(.014f,.089f,simd_dot(before,after));
            float speed=ss(.166f,.426f,simd_length(iris[i+1].xy-iris[i-1].xy));
            float broaden=std::max(reversal,speed*.54f);
            for(int j=a;j<=b;j++)turn[j]=std::max(turn[j],broaden*bell((j-i)*.367f));
        }
    }
    float aperture=-1,film=0;
    for(int i=0;i<n;i++){
        auto& p=take.frames[i].actor[who];
        if(!p.visible)continue;
        V value{};
        float sum=0;
        float rate=.872f/(1.f+1.64f*turn[i]);
        int radius=turn[i]>.14f?6:3;
        for(int k=-radius;k<=radius;k++){
            int j=std::clamp(i+k,0,n-1);
            if(!take.at(j).actor[who].visible)continue;
            float w=bell(k*rate);
            value+=w*iris[j];sum+=w;
        }
        value/=sum;
        p.e.gazeX=value.x;p.e.gazeY=value.y;p.convergence=value.z;
        // Iris adaptation carries across cuts. A near screen, a change in
        // focus and the arrival of daylight all work on different clocks.
        auto& a=take.frames[i];
        float t=a.time,dawn=ss(4.86f,6.64f,a.clock);
        float room=a.lamp*(1-a.blackout);
        float display=0;
        for(int item:{PHONE,LAPTOP}){
            auto& prop=a.prop[item];if(!prop.visible)continue;
            V light=prop.model.o-a.eyes(who);
            float amount=(item==PHONE?a.phone:a.screen)*ss(1624,318,len(light));
            display+=amount*ss(.28f,.91f,dot(unit(light),p.bone[HEAD].z));
        }
        float target=.657f-.097f*room-.044f*dawn-.061f*display-.032f*ss(.74f,1.27f,value.z);
        float response=target>aperture?.71f:.268f;
        if(aperture<0)aperture=target;
        aperture=mix(target,aperture,expf(-1/(response*take.fps)));
        float phase=t+2.17f*float(who);
        p.pupil=aperture+.009f*sinf(1.976f*phase)+.0043f*sinf(4.927f*phase);
        // Let a pool form at the lower lid on a caught breath. The lid
        // clears a little of it with each blink. Nothing runs down the face.
        float well=0;
        if(take.id=="01"&&who==JUNE)
            well=.97f*bump(13.42f,22.76f,29.31f,40.23f,t)+.49f*bump(68.8f,75.54f,76.97f,81.11f,t);
        if(take.id=="12"&&who==JUNE)well=.61f*bump(.4f,6.68f,9.6f,14.33f,t);
        if(take.id=="12"&&who==FELIX)well=.69f*bump(43.6f,47.41f,49.74f,55.01f,t);
        if(take.id=="16"&&who==JUNE)well=bump(22.39f,32.3f,37.43f,45.19f,t);
        film=mix(well,film,expf(-1/(.83f*take.fps)))*expf(-2.4f*p.e.blink/take.fps);
        p.moisture=film;
    }
}
} // namespace jf
