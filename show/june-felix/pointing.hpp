#pragma once
#include "gesture.hpp"
#include "hands.hpp"

namespace jf {
// The hand has further to travel than the head. Start the reach on
// “Ada”, so the first warning has a point as well as the second.
// Keep the shoulder on the acting track and copy the free arm in
// shoulder space. The advance tapers out before his second jab.
inline void preparePoint(const Take& take,vector<Action>& frames){
    bool warning=take.id=="16";
    if(!warning&&take.id!="08")return;
    int first=warning?851:520,last=warning?976:598;
    if(int(frames.size())<=last)throw std::runtime_error("Missing pointing action");
    for(int i=first;i<=last;i++){
        float advance=warning?
            11.3f*bump(851,873,892,914,i)-4.1f*bump(929,944,954,976,i):
             4.7f*bump(520,538,550,563,i)-3.7f*bump(563,573,580,598,i);
        if(advance==0)continue;
        float at=i+advance;
        int j=int(at);
        float u=at-j;
        const auto& a=take.frames[j].actor[FELIX];
        const auto& b=take.frames[j+1].actor[FELIX];
        auto& dest=frames[i].actor[FELIX];
        V delta=dest.bone[UPPER_L].o-mix(a.bone[UPPER_L].o,b.bone[UPPER_L].o,u);
        for(int k:{UPPER_L,ELBOW_L,WRIST_L}){
            dest.bone[k]=shortTurn(a.bone[k],b.bone[k],u);
            dest.bone[k].o+=delta;
        }
        for(int d=0;d<5;d++)for(int k=0;k<4;k++){
            auto& target=dest.finger[0][d][k];
            target=mix(a.finger[0][d][k],b.finger[0][d][k],u);
            target.xyz+=delta;
        }
    }
}

// The wrist axis can miss the line through the index by many degrees.
// Intersect that line with a sphere centred at the wrist and passing
// through June, then swing the whole hand by the smaller angle. Preserve
// the crook of the other fingers, the elbow, and the settling forearm.
inline void finishPoint(Take& take){
    bool warning=take.id=="16";
    if(!warning&&take.id!="08")return;
    int first=warning?885:549,last=warning?950:573;
    // He reaches up from chest height. A high straight-arm point
    // would take the heel of his hand across his mouth on “Don't”.
    if(warning)for(int i=first-18;i<=last+18;i++){
        Pose& p=take.frames[i].actor[FELIX];
        Gesture hand(p,0);
        V u=p.bone[UPPER_L].o;
        Frame w=hand.wrist;
        V v=w.o-u;
        V side=unit(cross(Y,v),X);
        float weight=bump(first-18,first+1,last-1,last+18,i);
        float relax=bump(889,907,910,918,i);
        w.o=u+rot(v,side,weight*12*deg)+p.bone[CHEST].x*(30*weight);
        w.o-=(13*unit(w.o-u)+9*Y)*relax;
        hand.solve(w,1,hand.elbow.o-u);
    }
    vector<V> rotations;
    for(int i=first;i<=last;i++){
        auto& a=take.frames[i];
        auto& p=a.actor[FELIX];
        V wrist=p.bone[WRIST_L].o;
        auto& index=p.finger[0][0];
        float fall=warning?ss(888,914,i)-ss(912,919,i)+ss(919,950,i):ss(553,570,i);
        V target=a.actor[JUNE].skull(JUNE).at({0,-25-28*fall,44});
        V ray=unit(index[3].xyz-index[0].xyz);
        V r=index[0].xyz-wrist,aim=target-wrist;
        V side=r-ray*dot(r,ray);
        V line=side+ray*root(dot(aim,aim)-dot(side,side));
        V axis=cross(line,aim);
        rotations.push_back(unit(axis)*atan2f(len(axis),dot(line,aim)));
    }
    // Avoid tracking small changes in her head angle or freezing the
    // line during the hold. Wind in and out as the fingers unfold.
    for(int i=first-20;i<=last+20;i++){
        V turn{};
        float mass=0;
        for(int j=-5;j<=5;j++){
            float g=bell(j*.41f);
            turn+=rotations[std::clamp(i+j,first,last)-first]*g;
            mass+=g;
        }
        auto& p=take.frames[i].actor[FELIX];
        Gesture hand(p,0);
        auto& w=hand.wrist;
        // Drop the elbow into the plane of the palm, sharing the turn
        // between the shoulder, forearm and wrist.
        V upper=p.bone[UPPER_L].o;
        float arc=(warning?-94.f:-82.f)*deg*bump(first-17,first+1,last-1,last+17,i);
        hand.elbow.o=upper+rot(hand.elbow.o-upper,unit(w.o-upper),arc);
        float angle=len(turn)/mass*.957f*bump(first-12,first+1,last-1,last+12,i);
        auto flex=[&](V axis,float amount){
            if(fabsf(amount)<.0001f)return;
            hand.move({w.o,rot(w.x,axis,amount),rot(w.y,axis,amount),rot(w.z,axis,amount)});
        };
        flex(unit(turn),angle);
        // The palm turns over as he extends the index. Turning about
        // the sight line shares the bend without losing the target.
        V target=take.frames[i].actor[JUNE].skull(JUNE).at({0,-26,44});
        flex(unit(target-w.o),deg*(warning?23.f:18.f)*bump(first-9,first+2,last-2,last+9,i));
        if(!warning){
            float pass=bump(529,538,544,550,i)+bump(573,580,585,593,i);
            flex(Hand::plane(p,0).y,-14*deg*pass);
        }
    }
}
} // namespace jf
