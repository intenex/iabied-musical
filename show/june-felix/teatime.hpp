#pragma once
#include "grip.hpp"
#include "gesture.hpp"

namespace jf {
// A continuous lift, with position in kitchen coordinates and the grip
// in the kettle's own frame. Closing the hand, bearing the weight and
// releasing the fingers have separate timings.
inline void carryKettle(Action& a,Role actor,int side,Frame kettle,float weight,float closure,
                        V approach,V pole){
    a.prop[KETTLE].model=kettle;
    if(weight<=0)return;
    auto& p=a.actor[actor];
    Gesture hand(p,side);
    V pos={side?6.f:-6.f,294,75};
    auto moving=kettle.offset(approach);
    auto goal=moving*Frame::look(pos,V{0,-.144f,-1});
    hand.solve(goal,weight,pole);
    moving.o+=hand.wrist.o-goal.o;
    Grip grasp(p,moving,side,pos);
    grasp.amount=weight*closure;
    grasp.kettle();
}
inline void tea(Action& a,const string& id){
    float t=a.time;
    if(id=="14"){
        // From the draining board to the front grate. Clear the edge
        // of the sink and carry the mass through the apex before set-down.
        float u=ss(.029f,1.086f,t);
        V pos=mix(V{821,932,-1697},V{1270,956,-1850},u);
        pos+=V{-23,84,28}*sinf(pi*u);
        Frame pot=Frame{pos}.turn(Y,mix(.288f,.4f,u)).turn(Z,.048f*sinf(tau*u));
        float weight=ss(1.973f,1.22f,t);
        float release=ss(1.093f,1.37f,t);
        V slip={-48*release,54*release,24*release};
        carryKettle(a,JUNE,0,pot,weight,1-release,slip,V{-1,-.46f,.13f});
        a.kettle=ss(.998f,1.19f,t)*(1+ss(34.52f,35.65f,t));
        if(t>=34.966f&&t<36.06f)a.shot={INSERT,34.966f,36.06f,-1,-1,KETTLE,.37f};
    }
    if(id=="15"){
        // The recorded whistle cuts out as Felix lifts the vessel. Set it
        // down one grate to the right before he turns back with his line.
        float shift=ss(2.474f,3.072f,t);
        float lift=ss(2.405f,2.719f,t)*ss(3.135f,2.813f,t);
        V pos=mix(V{1270,956,-1850},V{1492,956,-1850},shift);
        pos+=V{0,87,37}*lift;
        Frame pot=Frame{pos}.turn(Y,mix(.4f,-.104f,shift)).turn(Z,-.067f*sinf(shift*tau));
        float weight=bump(1.59f,2.429f,3.12f,3.767f,t);
        float closure=bump(2.115f,2.444f,3.135f,3.298f,t);
        float seek=ss(2.433f,2.186f,t);
        float back=ss(3.131f,3.409f,t);
        V slip={41*seek-59*back,62*seek+42*back,61*seek+26*back};
        if(t>3.12f&&t<3.62f){
            // On release, unwrap the wrist along the same side of the arch
            // each frame. Opposing poses otherwise cross the half-turn.
            Gesture hand(a.actor[FELIX],1);
            float path=ss(3.589f,3.409f,t);
            V toward=mix(hand.wrist.z,V{-.22f,.45f,.87f},path);
            V up=mix(hand.wrist.y,V{-.98f,-.08f,-.2f},path);
            V o=hand.wrist.o+V{-101,-183,62}*bell((t-3.377f)/.151f);
            hand.move(Frame::look(o,toward,up));
        }
        carryKettle(a,FELIX,1,pot,weight,closure,slip,V{1,-.548f,.82f});
        a.kettle=3-.46f*ss(2.398f,2.52f,t)-1.29f*ss(2.493f,3.13f,t)-.25f*ss(3,14,t);
        if(t>=1.939f&&t<3.38f)a.shot={INSERT,1.939f,3.38f,-1,-1,KETTLE,.38f};
    }
    if(id=="16"){
        // June uses her right hand here, setting it on the back edge of
        // the table beside the laptop. Let go before she withdraws.
        float lift=ss(.074f,.549f,t),down=ss(.674f,1.178f,t);
        float shift=ss(.167f,1.041f,t);
        V pos=mix(V{-475,666,-422},V{-143,630,-269},shift);
        pos.y+=113*lift-113*down;
        Frame pot=Frame{pos}.turn(Y,mix(-2.941f,-2.34f,shift)).turn(Z,-.042f*sinf(shift*tau));
        float weight=ss(1.746f,1.31f,t);
        float release=ss(1.179f,1.44f,t);
        V slip={63*release,52*release,42*release};
        carryKettle(a,JUNE,1,pot,weight,1-release,slip,V{-1,-.52f,-.41f});
        a.kettle=1.32f-.32f*ss(0,11,t);
    }
}
} // namespace jf
