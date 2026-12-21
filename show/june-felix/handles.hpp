#pragma once
#include "settle.hpp"

namespace jf {
// Place the hand on the moving handle, after the follow-through
// of the wrist and the object. Local +Z points toward the heel of the
// hand. Open the fingers by rotating the three phalanges in sequence,
// so that they unwrap along the outside of the arch on the release.
inline void aroundHandle(Action& a,const string& id){
    const bool lever=id=="10",lift=id=="14",off=id=="15",pour=id=="16";
    if(!lever&&!lift&&!off&&!pour)return;
    const float t=a.time;
    const float set=lever?32.438f:lift?1.093f:off?3.118f:2.905f;
    float dt=t-set;
    float weight=ss(off?.427f:.449f,off?.092f:.162f,dt)*(off?ss(2.21f,2.442f,t):1.f);
    if(dt>.614f||(off&&t<2.12f))return;
    auto who=lever||off?FELIX:JUNE;
    auto& actor=a.actor[who];
    int side=lift||lever?0:1;
    auto fixture=lever?outsideLever(a.door):a.prop[KETTLE].model;
    if(pour||lever)fixture=fixture.turn(Y,pi);
    if(!lever)fixture=fixture.offset({0,260,0});
    float take=off?ss(2.533f,2.384f,t):0;
    float raise=ss(.011f,.237f,dt);
    float press=off?ss(2.478f,2.346f,t):0;
    float reach=off?ss(2.45f,1.975f,t):0;
    float rise=18*raise+30*press;
    float away=ss(.084f,.332f,dt);
    float s=side?-1:1;
    V slide={s*(lever?-102:off?128:lift?-29:-41)*away,
             rise,(lever?38:off?77:23)*away+537*reach};
    // Draw the little finger back from the rosette before the turn.
    if(lever)slide.z+=13.38f*bell((dt-.144f)/.068f);
    V at=V{lever?-1.f:-6*s,lever?44.f:34.f,lever?68.f:75.f}+slide;
    Frame goal=fixture*Frame::look(at,{0,lever?-.295f:-.144f,-1});
    Gesture hand(actor,side);
    hand.move(shortTurn(hand.wrist,goal,weight));
    Grip hold(actor,fixture,side,at);
    hold.amount=weight;
    hold.follow(goal);
    for(int j=0;j<4;j++){
        float x=s*(lever?26.1f-j*17.3f:25.f-16.52f*j);
        float arch=lever?0:-.0039f*x*x;
        float shift=(j-1.5f)*.008f;
        float open=ss(-.025f+shift,(off?.242f:.176f)+shift,dt)+(off?ss(2.531f+shift,2.256f+shift,t):0.f);
        V knuckle=V{x,arch+(lever?25.74f:off?26.932f:25.795f),lever?3.f:1.1f}+slide;
        auto joint=[&](float y,float z,float angle){
            return rot(V{0,y,z},X,angle*open);
        };
        bool large=off||lever;
        float length=j==3?(large?-22.6f:-21.5f):j==1?-25.4f:-23.6f;
        V b=knuckle+joint(j==3?-15.7f:-15,length,.536f);
        float drop=j==3?(large?-19.3f:-17.84f):j==1?-21.5f:large?-21.14f:-20.f;
        V c=b+joint(drop,j==3?.83f:2.34f,1.398f);
        V tip=c+joint(j==3?-10.45f:large?-11.13f:-10.f,j==3?11.3f:14.18f,2.21f);
        hold.bend(j,knuckle,b,c,tip);
    }
    float free=ss(-.044f,off?.16f:.125f,dt)+take;
    V swing={s*4*free,5*free,17*free};
    // Draw the base of the thumb along as it opens. Anchoring the
    // heel while the pad lifts would buckle the middle joint.
    if(lever){
        hold.bend(4,V{20,25,53}+slide+swing*.55f,V{28,12,34}+slide+swing*.73f,
            V{31,-5,23.72f}+slide+swing*.89f,V{27,-18,13}+slide+swing);
    }else{
        float close=off?0:1.21f;
        hold.bend(4,V{s*21,24,56}+slide+swing*.46f,V{s*20,11,32}+slide+swing*.66f,
            V{s*9,-10,22-close}+slide+swing*.82f,V{-s*8,-20,13-close}+slide+swing);
    }
    // Clear the bar before lowering the wrist toward the resting pose.
    float arc=bump(.152f,.312f,.404f,.613f,dt);
    if(arc>0)hand.shift(fixture.y*(arc*(lever?82:off?23:41)));
    if(off){
        // Leave room for the moving index pad between exposures.
        // Rise before wrapping the arch, then roll to the far side
        // of the handle as the thumb comes in underneath.
        float high=bell((t-2.314f)/.09f);
        float roll=bump(2.21f,2.351f,2.408f,2.466f,t);
        V clear={-.28f,1.13f,-2.17f};
        hand.shift(fixture.y*(17.4f*high+16.8f*bell((t-2.361f)/.073f))
                   +fixture.dir(clear)*roll);
        supportGrip(actor,side,bump(2.21f,2.377f,3.517f,3.736f,t)*.864f);
    }
    if(pour)supportGrip(actor,side,weight*.833f);
    actor.anchor[side]=weight;
}
// The stem of a spoon is only a few mm thick. Plant the two
// opposing pads on its own axes after the roll into the microphone.
inline void carrySpoon(Action& a,const string& id){
    if(!a.prop[SPOON].visible)return;
    auto& spoon=a.prop[SPOON].model;
    if(id=="09"||id=="09b"){
        auto& j=a.actor[JUNE];
        float close=id=="09b"?1:ss(27.981f,28.288f,a.time);
        if(!close)return;
        Grip grip(j,spoon,1,{});
        grip.amount=close;
        grip.spoon({a.time,id=="09b"});
        if(id=="09"){
            // Skim the near edge first. Centre the pinch as the thumb
            // arrives so the side of the index never crosses the stem.
            float air=close*ss(28.318f,28.078f,a.time);
            float pass=bell((a.time-28.178f)/.053f);
            Gesture(j,1).shift(spoon.y*(18*air)-spoon.x*(1.24f*pass));
        }
        j.anchor[1]=close;
        supportGrip(j,1,close);
    }
}
// Once clear of a latch or handle the wrist can turn back toward
// neutral. Link the last finger joints during that change of pose, so
// a curved fingertip never folds back against a straightened knuckle.
inline void releaseTools(Take& take){
    const bool door=take.id=="10",spoon=take.id=="09";
    const bool fire=take.id=="15",tap=take.id=="14",pour=take.id=="16";
    if(!door&&!spoon&&!fire&&!tap&&!pour)return;
    for(auto& a:take.frames){
        float t=a.time;
        float w=door?bump(32.815f,32.918f,33.242f,33.57f,t):
                fire?bump(3.232f,3.384f,3.664f,3.816f,t):
                spoon?bump(27.74f,28.01f,28.114f,28.264f,t):
                tap?bump(1.296f,1.437f,1.871f,2.08f,t):
                bump(3.18f,3.34f,3.71f,3.964f,t);
        if(!w)continue;
        Gesture hand(a.actor[door||fire?FELIX:JUNE],tap||door?0:1);
        V forward=unit((hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f-hand.wrist.o);
        V fore=unit(hand.wrist.o-hand.elbow.o);
        float angle=acosf(std::clamp(dot(forward,fore),-1.f,1.f));
        if(angle>1){
            float ease=w*ss(1,1.45f,angle)*(angle-1.014f);
            V axis=unit(cross(forward,fore));
            auto& h=hand.wrist;
            hand.move({h.o,rot(h.x,axis,ease),rot(h.y,axis,ease),rot(h.z,axis,ease)});
        }
        for(int j=0;j<4;j++){
            auto& d=hand.finger[j];
            V u=unit(d[2].xyz-d[1].xyz);
            V v=d[3].xyz-d[2].xyz;
            float bend=acosf(std::clamp(dot(u,unit(v)),-1.f,1.f));
            float turn=.888f*w*ss(1.02f,1.483f,bend)*std::max(0.f,bend-1.037f);
            if(turn>0)v=rot(v,unit(cross(v,u)),turn);
            // Keep the last phalanx in the curl plane as the grip
            // changes to a resting pose. Fade away at full extension
            // where that plane would be ambiguous.
            V hinge=cross(unit(d[1].xyz-d[0].xyz),u);
            float share=.88f*w*ss(.18f,.43f,len(hinge));
            if(share>0){
                V n=unit(hinge);
                v=unit(v-share*dot(n,v)*n)*len(v);
            }
            d[3].xyz=d[2].xyz+v;
        }
    }
}

// June takes the kettle to the stove in her left hand and pours with
// her right. Keep the loaded pads on the arch while the elbow swings
// about the shoulder-to-wrist line and the wrist rolls under the load.
inline void supportKettle(Take& take){
    const bool pour=take.id=="16";
    if(take.id!="14"&&!pour)return;
    const int side=pour?1:0;
    int end=std::min(int(take.frames.size()),pour?110:65);
    for(int i=0;i<end;i++){
        auto& a=take.frames[i];
        auto& p=a.actor[JUNE];
        if(!p.visible||!a.prop[KETTLE].visible)continue;
        Gesture hand(p,side);
        Frame u=Hand::plane(p,side);
        auto& wrist=hand.wrist;
        auto& elbow=hand.elbow.o;
        V shoulder=p.bone[pour?UPPER_R:UPPER_L].o;
        float swing=pour?25*deg*bump(54,69,96,110,i):27*deg*bell((i-15)/8.9f);
        elbow=shoulder+rot(elbow-shoulder,unit(wrist.o-shoulder),swing);
        if(pour&&i>=61)continue;
        V fore=unit(wrist.o-elbow);
        float tilt=asinf(std::clamp(dot(u.x,fore),-1.f,1.f));
        V knuckles=(hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f;
        float free=pour?0:ss(37,48,i);
        float angle=tilt*(pour?.266f*ss(61,49,i):(.334f+.125f*free)*ss(65,52,i));
        float pitch=pour?.291f*atan2f(-dot(fore,u.y),dot(fore,u.z))*ss(56,44,i):0;
        auto turn=[&](V d){return rot(rot(d,u.y,angle),u.x,pitch);};
        // On release, move the pivot back from the knuckles to the
        // palm. By the time she turns away the fingers turn with it.
        V pivot=mix(knuckles,wrist.o,.62f*free);
        Frame next{pivot+turn(wrist.o-pivot),turn(wrist.x),turn(wrist.y),turn(wrist.z)};
        V delta=next.o-wrist.o;
        for(auto& digit:hand.finger)for(auto& q:digit)
            q.xyz=mix(q.xyz,pivot+turn(q.xyz-pivot),free);
        auto& thumb=hand.finger[4];
        thumb[0].xyz+=delta*(.81f*(1-free));
        wrist=next;
        const auto& pot=a.prop[KETTLE].model;
        if(!pour){
            thumb[0].xyz+=u.dir({-6.1f,3.66f,-1.34f})*bump(4,15,38,48,i);
            // Lift the trailing index clear of the brass collar.
            hand.shift(pot.dir({-16,11,-12})*bump(34,42,44,54,i),.52f);
        }else{
            // Nest the thumb in the palm. Allow for the varying
            // thickness of the pads over the curved grip.
            Frame palm=Hand::plane(p,side);
            float tip=ss(56,44,i);
            thumb[0].xyz+=palm.dir({-3.6f,4.36f,1.67f})*tip;
            thumb[1].xyz+=palm.dir({4.28f,-8.64f,1.65f})*tip;
            constexpr float shift[]={.283f,.671f,.774f,1.17f};
            for(int j=0;j<4;j++){
                V room=pot.y*(shift[j]*ss(54,42,i));
                hand.finger[j][0].xyz+=room;
                hand.finger[j][1].xyz+=room*.49f;
            }
        }
        elbow+=delta*.41f;
        elbowArc(p,side,1);
    }
}
} // namespace jf
