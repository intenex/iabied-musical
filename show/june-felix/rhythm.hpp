#pragma once
#include "performance.hpp"

namespace jf {
// Keep the thought change, lose the metronome. Source rest blinks were
// seeded per actor, so two consecutive scenes often opened on the same
// numbered frames. Consider blinks in the context of the entire exchange.
// A directorial accent, laugh, rub or long closure is never rescheduled.
template<class Block> inline void phraseBlinks(Take& take,Block stage){
    int n=int(take.frames.size());
    vector<std::array<bool,4>> scripted(n);
    for(int i=0;i<n;++i){
        auto& a=take.frames[i];
        float was[4];
        for(int r=0;r<4;r++)was[r]=a.actor[r].e.blink;
        stage(a,take.id);
        for(int r=0;r<4;r++)scripted[i][r]=fabsf(a.actor[r].e.blink-was[r])>.01f;
    }
    struct Beat {int actor;float t,priority,aim,drift,duration,depth;};
    vector<Beat> held,queue;
    uint32_t seed=2166136261u;
    for(unsigned char c:take.id)seed=(seed^c)*16777619u;
    auto draw=[&](){
        seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;
        return float(seed>>8)/16777216.f;
    };
    for(int r=0;r<4;r++){
        auto pulse=[&](int i)->float&{return take.frames[i].actor[r].e.blink;};
        for(int i=0;i<n;){
            if(!take.frames[i].actor[r].visible||pulse(i)<.005f){i++;continue;}
            int l=i,b=i;
            bool cue=false;
            while(i<n&&take.frames[i].actor[r].visible&&pulse(i)>=.005f){
                cue|=scripted[i][r];if(pulse(i)>pulse(b))b=i;
                ++i;
            }
            float t=take.frames[b].time;
            if(cue||i-l>9||pulse(b)<.9f||l==0||i==n){
                if(pulse(b)>.67f)held.push_back({r,t,1,1,0,1,1});
                continue;
            }
            const Pose& x=take.sec(t-.105f).actor[r];
            const Pose& y=take.sec(t+.111f).actor[r];
            float turn=len(x.bone[HEAD].z-y.bone[HEAD].z);
            float shift=hypotf(y.e.gazeX-x.e.gazeX,y.e.gazeY-x.e.gazeY);
            float aim=sat(3.2f*turn+2.2f*shift);
            float release=r==JUNE?.152f:r==FELIX?.133f:.166f;
            float score=aim*.86f+draw()*.62f;
            // The eye leads a turn. Keep its occlusion on the saccade.
            float drift=(.046f+.495f*sq(1-aim))*(2*draw()-1);
            float depth=aim<.34f&&draw()<.085f?.63f+.21f*draw():1;
            queue.push_back({r,t,score,aim,drift,release*(.78f+.44f*draw()),depth});
            for(int j=l;j<i;j++)pulse(j)=0;
        }
    }
    std::stable_sort(queue.begin(),queue.end(),[](Beat a,Beat b){return a.priority>b.priority;});
    for(Beat b:queue){
        float center=b.t+b.drift;
        float space=(b.actor==FELIX?1.74f:1.58f)-.63f*b.aim;
        auto fits=[&](float t){
            if(t<.248f||t>take.duration-.209f)return false;
            auto& shot=take.sec(t).shot;
            if(shot.lead==b.actor&&t<shot.start+.251f)return false;
            if(!take.sec(t-.1f).actor[b.actor].visible||!take.sec(t+.19f).actor[b.actor].visible)return false;
            for(auto& a:held){
                float gap=b.actor==a.actor?space:mix(.253f,.06f,b.aim);
                if(fabsf(t-a.t)<gap)return false;
            }
            return true;
        };
        if(!fits(center))center=b.t-b.drift*.73f;
        if(!fits(center))center=b.t;
        if(!fits(center))continue;
        b.t=center;held.push_back(b);
        float close=.063f+.033f*draw();
        float hold=.017f+.031f*draw();
        for(int i=std::max(0,int((center-.12f)*take.fps));i<n;i++){
            auto& a=take.frames[i];if(a.time>center+.28f)break;
            auto& e=a.actor[b.actor].e;
            e.blink=std::max(e.blink,b.depth*bump(-close,0,hold,hold+b.duration,a.time-center));
        }
    }
    // Keep the sequence of rest blinks outside these exchanges intact.
    // The tail of a rest blink was reopening into the long deadpan
    // blink on “It's always password”. Give that stroke one start.
    if(take.id=="04")
        for(int i=600;i<614&&i<n;++i)
            take.frames[i].actor[JUNE].e.blink*=ss(610,613,i);
    // Swallow before defending the reward. Keep his eyes open for
    // “This” and the weary release after “a hard day” in place.
    if(take.id=="05")
        for(int i=764;i<793&&i<n;++i)
            take.frames[i].actor[FELIX].e.blink=bump(765,767.5f,768.8f,773.5f,i);
    // June inhales before “Our?”. Felix looks down at the offer and
    // comes back up with his eyes already open for “Their”.
    if(take.id=="11"){
        for(int i=712;i<794&&i<n;++i){
            auto& a=take.frames[i];
            if(i<741)a.actor[JUNE].e.blink=bump(713,715.6f,716.5f,721.2f,i);
            if(i>=738)a.actor[FELIX].e.blink=bump(741,743.3f,744.4f,749.3f,i);
        }
    }
}
} // namespace jf
