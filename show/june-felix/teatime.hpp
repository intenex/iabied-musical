#pragma once
#include "grip.hpp"
#include "gesture.hpp"

namespace jf {
// A continuous lift, with position in kitchen coordinates and the grip
// in the kettle's own frame. Closing the hand, bearing the weight and
// releasing the fingers have separate timings.
inline void carryKettle(Action& a,Role actor,int side,Frame kettle,float weight,float closure,
                        V approach,V pole,bool reverse=false){
    a.prop[KETTLE].model=kettle;
    if(weight<=0)return;
    auto& p=a.actor[actor];
    Gesture hand(p,side);
    V pos={side?6.f:-6.f,294,75};
    auto moving=kettle.offset(approach);
    if(reverse)moving=moving.turn(Y,pi);
    auto goal=moving*Frame::look(pos,V{0,-.144f,-1});
    hand.solve(goal,weight,pole);
    moving.o+=hand.wrist.o-goal.o;
    Grip grasp(p,moving,side,pos);
    grasp.amount=weight*closure;
    grasp.follow(moving*Frame::look(pos,V{0,-.144f,-1}));
    grasp.kettle();
}
// Keep the ceramic on the table. Felix cups his palms around the
// hot drink, then frees the left hand for his argument. Orient the
// handle away from both sets of knuckles, with one thumb above the other.
inline void cradle(Action& a,bool sideScene){
    auto& p=a.actor[FELIX];
    auto& mug=a.prop[MUG].model;
    float t=a.time;
    float hands=sideScene?0:std::max(ss(6.126f,5.215f,t),bump(33.62f,34.42f,38.93f,40.08f,t));
    float relax=sideScene?0:ss(5.54f,7.72f,t);
    float closer=sideScene?0:bump(38.76f,41.38f,46.03f,50.49f,t);
    V o={428+18*relax+12*closer,630,124-14*relax-5*closer};
    mug=Frame{o};
    for(int hand=0;hand<2;hand++){
        float weight=hand?1:hands;
        if(weight<=0)continue;
        float sign=hand?-1:1;
        Frame wall=Frame{o}.turn(Y,-pi*.5f*sign);
        V slip={17*(1-weight),22*(1-weight),0};
        // Leave room for the heel of the returning hand to clear
        // the rim. The fingers still land on the same wall below.
        float heel=hand?64:77;
        auto goal=wall*Frame::look(V{heel,50,-sign*69}+slip,Z*sign,X);
        Gesture hold(p,hand);
        hold.solve(goal,weight,V{.33f,-.684f,sign});
        Grip grasp(p,wall,hand,{});
        grasp.amount=weight;
        // Palm already positioned by IK. Retain the partially released
        // pose on the way to the next gesture.
        Frame solved=hold.wrist;
        V elbow=hold.elbow.o;
        grasp.rim(40,sign);
        hold.elbow.o=elbow;hold.wrist=solved;
        if(hand)grasp.bend(4,{63,68,57},{41,65,51},{18,67,48},{1,68,50});
        else grasp.bend(4,{63,75,-57},{42,82,-54},{16,88,-49},{-4,91,-48});
        // Rotate the whole finger fan so the pairs of fingertips just
        // clear each other. A hard clamp would collapse a knuckle.
        for(int k=0;k<4;k++)for(auto& q:hold.finger[k]){
            V v=wall.local(q.xyz);
            q.xyz=wall.at(rot(v,Y,sign*.331f*weight));
        }
    }
}
// Open the thumb at its base before the palm rolls away from
// the mug. A straight path cuts across the ceramic and leaves
// the last joint to take the entire turn on its own.
inline void rollThumb(Action& a,const string& id){
    if(id!="16"||!a.prop[MUG].visible||!a.actor[FELIX].visible)return;
    auto& thumb=a.actor[FELIX].finger[0][4];
    const auto& mug=a.prop[MUG].model;
    // The two releases have different tempos. The return is a
    // smaller movement, leading with the pad closest to the rim.
    float frame=a.time*30;
    float release=bell((frame-175.9f)/6.2f)+bell((frame-1191.37f)/7.3f);
    float returnToCup=bell((frame-1015.5f)/5.41f);
    float turn=.563f*release+.307f*returnToCup;
    if(turn<.00001f)return;
    V axis=unit(-mug.y+.257f*mug.x);
    for(int j=1;j<4;j++){
        V delta=thumb[j].xyz-thumb[0].xyz;
        thumb[j].xyz=thumb[0].xyz+rot(delta,axis,turn);
    }
}
// The side of the mug widens under the fingertips. The oval pad of
// the thumb rolls off last, clear of the glaze as the palm turns.
inline void teaContact(Action& a,const string& id){
    if(!id.starts_with("16")||!a.prop[MUG].visible||!a.actor[FELIX].visible)return;
    auto& p=a.actor[FELIX];
    auto& cup=a.prop[MUG].model;
    // Free the upper thumb before the hand rolls off the cup. Keep it
    // above the lower thumb during the return to the glaze as well.
    if(id=="16"){
        auto pulse=[&](float t,float width){return bell((a.time-t)/width);};
        float lift=13.13f*pulse(5.702f,.108f)+13.62f*pulse(34.012f,.119f)+
                   10.41f*pulse(39.537f,.125f);
        auto& thumb=p.finger[0][4];
        V up=V{.072f,1,0}*lift+X*(2.14f*pulse(34.022f,.063f)+.54f*pulse(39.6f,.066f));
        thumb[1].xyz+=up*.26f;
        thumb[2].xyz+=up*.71f;
        thumb[3].xyz+=up;
    }
    for(int side:{0,1}){
        if(!side&&id!="16")continue;
        for(int j=0;j<5;j++)for(int k=1;k<4;k++){
            auto& q=p.finger[side][j][k];
            V v=cup.local(q.xyz);
            V radial={v.x,0,v.z};
            float r=len(radial)-q.w;
            if(v.y>110||v.y<0||r>47)continue;
            float band=ss(47,41,r)*ss(110,100,v.y);
            float delta=(j==4?(side?41.54f:42.75f)-r:
                         39.47f+.0202f*v.y-r);
            float shift=(j==4?std::max(0.f,delta):std::clamp(delta,-.71f,1.f));
            q.xyz+=cup.dir(unit(radial))*(shift*band*(k==1?.16f:1));
        }
    }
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
        float shift=ss(2.512f,3.072f,t);
        float lift=ss(2.484f,2.756f,t)*ss(3.135f,2.813f,t);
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
    if(id.rfind("16",0)==0&&a.prop[MUG].visible)cradle(a,id!="16");
    if(id=="16"){
        // We come in on the end of the pour. Pivot around the mouth
        // of the spout until the last drop, then around the grip as
        // the body swings back under the hand.
        a.pouring=t;
        float straighten=ss(1.364f,2.253f,t);
        float carry=ss(1.64f,2.541f,t);
        float lower=ss(2.197f,2.921f,t);
        float yaw=mix(.684f,.368f,carry);
        float tilt=(1.102f+.039f*sinf(2.426f*t))*(1-straighten);
        Frame pot=Frame{}.turn(Y,yaw).turn(Z,tilt);
        V arc=V{-394,839,-239}+V{4,7,-3}*sinf(t*3.1f);
        V up=arc-pot.dir({-131,141,0});
        // Hand height caps the initial upward arc after the whistle closes.
        V at=mix(up,V{-222,776,-336},ss(1.408f,2.041f,t));
        pot.o=mix(at,V{-143,776,-269},carry)-Y*(146*lower);
        float weight=ss(3.499f,3.051f,t);
        float release=ss(2.922f,3.143f,t);
        V slip={-61*release,58*release,-37*release};
        carryKettle(a,JUNE,1,pot,weight,1-release,slip,V{-1,-.52f,-.21f},true);
        a.kettle=1.56f-.56f*ss(0,10,t);
        if(t<1.935f)a.shot={INSERT,0,1.935f,-1,-1,MUG2,.18f};
    }
}
} // namespace jf
