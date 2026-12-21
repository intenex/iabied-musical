#pragma once
#include "gesture.hpp"
#include "grip.hpp"

namespace jf {
// The two tabletop contacts are the low point of the bowl and the tail
// of the handle. Roll the utensil off these points on the first lift.
inline void laySpoon(Action& a,const string& id){
    if(!a.prop[SPOON].visible)return;
    auto& p=a.prop[SPOON].model;
    float rest=ss(653.f,630.f,p.o.y);
    if(id=="09")rest*=ss(28.72f,28.441f,a.time);
    if(id.substr(0,2)=="05")return;
    if(rest>0){
        p=p.turn(X,-.0869f*rest);
        p.o.y-=14.188f*rest;
    }
}
// A left hand, with the thumb nearest the bowl. Keep the handle
// across the palm. The index through little finger wrap over the steel
// with the pads on the underside and the thumb opposing from the side.
inline Frame spoonWrist(){
    return Frame::look({-83,-1,-48},V{60,52,5},V{-.64f,.77f,.05f});
}
inline void silverware(Pose& f,Frame& spoon,float ease=0){
    Gesture hand(f,0);
    hand.move(spoon*spoonWrist());
    Grip g(f,spoon,0,{});
    g.amount=1;
    // Take the tight part of the curl at the middle joint. The end
    // pads continue that arc, with the little finger resting lightly
    // on the end of the handle until the weight comes off the spoon.
    g.bend(0,{-24,47,-15},{8.3f,44,-14},{11.62f,22.8f,-15},{5.11f,9.9f,-16});
    g.bend(1,{-22,51,-33.45f},{11.5f,47,-32.45f},{13.53f,23.9f,-33.45f},{-.36f,11,-34.45f});
    g.bend(2,{-24,51,-52},{8.8f,48,-51},{14.86f,27,-51},{3.6f+1.83f*ease,13-ease,-52});
    g.bend(3,{-30,47,-68.91f},{-4.8f,47,-67.91f},{10+ease,37+1.71f*ease,-66.91f-ease},
           {13+4.43f*ease,22+3.24f*ease,-66.91f-2.14f*ease});
    g.bend(4,{-54,-4,-27},{-32.5f,-5.37f,-10.55f},{-13.21f,9.82f,-15.02f},
           {-16.32f,26.26f,-27.91f});
}
inline void cutlery(Pose& f,Frame& spoon,float nudge){
    Frame hand=spoonWrist();
    auto goal=spoon*hand;
    auto pole=mix(f.bone[CHEST].dir({.88f,-1,.102f}),V{.441f,-1,-.379f},nudge);
    Gesture left(f,0);
    left.solve(goal,1,pole);
    spoon.o+=left.wrist.o-goal.o;
    silverware(f,spoon);
}
inline float tasteClock(float t){return t<8?t-.061f:t-24.114f;}
// The broad wrist swing does not shorten the spoon. Reseat the pads
// in utensil coordinates after the motion of the two hands has settled.
inline void dessertGrip(Action& a,const string& id){
    if(!id.starts_with("05")||!a.prop[SPOON].visible||!a.actor[FELIX].visible)return;
    auto& f=a.actor[FELIX];
    auto& spoon=a.prop[SPOON].model;
    float t=a.time;
    if(id=="05"){
        // As he brings the scoop up, steer with the forearm. The handle
        // sweeps out clear of the carton, then rises around the front of
        // the bowl to follow the line of his lips. The spoon and all its
        // contact points still share one rigid frame.
        float u=tasteClock(t);
        float carry=bump(-.835f,-.153f,-.058f,.564f,u);
        if(carry>0){
            float level=(t<8?12.9f:15.9f)*carry+6.5f*bump(-.824f,-.36f,-.281f,.019f,u);
            float seat=bump(-.41f,-.194f,.164f,.387f,u);
            V fulcrum={0,22,64};
            float yaw=t<8?-1.5f:-4.6f;
            spoon=spoon.offset(fulcrum).turn(Y,yaw*carry*deg).turn(X,level*deg)
                .offset(-fulcrum+V{0,1,t<8?-.542f:-1.26f}*seat);
            // The first mouthful is already in progress at the cut.
            // Let the rim just brush the lower lip on the way out,
            // before solving the wrist and all five finger contacts.
            if(t<8)spoon.o-=spoon.y*(.64f*bell((u-.159f)/.086f));
            Gesture arm(f,0);
            auto goal=spoon*spoonWrist();
            arm.solve(goal,1,arm.elbow.o-f.bone[UPPER_L].o);
            spoon.o+=arm.wrist.o-goal.o;
        }
        // Clear the rolled rim of the carton as the bowl goes in.
        float dig=bell((t-22.921f)/.201f)+.479f*bell((t-22.993f)/.234f);
        if(dig>.0001f){
            Gesture hand(f,0);
            V fulcrum=spoon.at({0,17,51});
            auto pivot=[&](V v){return rot(v,spoon.x,.223f*dig);};
            auto& h=hand.wrist;
            V travel=fulcrum+pivot(h.o-fulcrum)-h.o;
            hand.move({h.o+travel,pivot(h.x),pivot(h.y),pivot(h.z)});
            spoon=spoon.offset({0,17,51}).turn(X,.223f*dig).offset({0,-17,-51});
        }
        V rim=Y*(2.36f*bell((t-22.71f)/.195f)+2.2f*bell((t-23.049f)/.164f));
        // Tilt into the centre before dipping under the lip.
        rim-=a.prop[CARTON].model.dir({2.37f,0,1.89f})*bell((t-22.771f)/.186f);
        // The heel of his hand meets the radius on the lower corner of
        // the door. Let the hinge carry the last part of the movement.
        V corner=freezerHinge(a.freezer).dir({-.67f,-.72f,.18f});
        V roll=corner*(-.183f*bell((t-39.77f)/.056f)+.603f*bell((t-39.84f)/.061f));
        V delta=rim+roll;
        // Reach over the tub with the whole forearm as the bowl
        // rolls down. The wrist and all five contact points stay put.
        auto& elbow=f.bone[ELBOW_L];
        auto shoulder=f.bone[UPPER_L].o;
        auto axis=unit(f.bone[WRIST_L].o-shoulder);
        float rotation=.55f*bell((t-22.97f)/.224f);
        elbow.o=shoulder+rot(elbow.o-shoulder,axis,rotation);
        spoon.o+=delta;
        Gesture(f,0).shift(delta);
    }
    // A small release as the empty bowl leaves his lips.
    float relax=bell((tasteClock(a.time)-.574f)/.31f);
    silverware(f,spoon,id=="05"?relax:0);
}
// Let the spoon and carton lag the first stride back from the
// freezer just enough to absorb the transfer of weight. Translate the
// whole grip and its prop together, preserving every point of contact.
inline void balanceDessert(Take& take){
    if(take.id!="05"||take.frames.size()<=1411)return;
    for(int side=0;side<2;side++){
        int k=side?WRIST_R:WRIST_L;
        auto wrist=[&](int i){return take.frames[i].actor[FELIX].bone[k].o;};
        V shifts[21]{};
        for(int i=1387;i<=1407;i++){
            V delta{};
            float total=0;
            for(int j=-4;j<=4;j++){
                float w=bell(j*.505f);
                delta+=w*(wrist(i+j)-wrist(i));
                total+=w;
            }
            shifts[i-1387]=delta*(.901f*bump(1387,1393,1401,1407,i)/total);
        }
        for(int i=1387;i<=1407;i++){
            auto& a=take.frames[i];
            V step=shifts[i-1387];
            Gesture(a.actor[FELIX],side).shift(step);
            a.prop[side?CARTON:SPOON].model.o+=step;
        }
    }
}
inline void seatCarton(Action& a,const string& id){
    if(!id.starts_with("05")||!a.prop[CARTON].visible||!a.actor[FELIX].visible)return;
    auto& cup=a.prop[CARTON].model;
    auto& hand=a.actor[FELIX].finger[1];
    // The carton flares towards its top. The thumb and index touch the
    // broad shoulder, the little finger curls around the narrower foot.
    constexpr float seat[]={52.13f,51.18f,50.24f,49.19f,52.863f};
    for(int j=0;j<5;j++)for(int k=1;k<4;k++){
        auto& q=hand[j][k];
        V radial=cup.local(q.xyz)*V{1,0,1};
        float d=seat[j]-len(radial)+q.w;
        float w=k==1?.26f:k==2?.93f:1;
        q.xyz+=cup.dir(unit(radial))*(std::clamp(d,-2.2f,2.3f)*w);
    }
}
template<class Aim>
inline void dessert(Action& a,const string& id,Aim aim){
    if(!a.prop[SPOON].visible)return;
    laySpoon(a,id);
    if(id.substr(0,2)!="05")return;
    auto& f=a.actor[FELIX];
    auto& cup=a.prop[CARTON].model;
    auto& tool=a.prop[SPOON].model;
    float t=a.time;
    bool main=id=="05";
    // Come in on the tail of a mouthful. His next scoop crosses the cut
    // from June. She catches him just as he is trying to get rid of it.
    float u=main?tasteClock(t):8;
    float down=bump(-1.999f,-1.563f,-1.283f,-.937f,u);
    float dig=bump(-1.548f,-1.221f,-1.045f,-.631f,u);
    float scoop=bump(-1.294f,-.996f,-.038f,.141f,u);
    float reach=bump(-.854f,-.025f,.096f,.836f,u);
    float taste=bump(-.396f,-.122f,.07f,.304f,u);
    float pause=bump(.061f,.303f,.44f,.65f,u);
    float lift=bump(-1.953f,-1.316f,.251f,1.15f,u);
    float chew=bump(.245f,.381f,.42f,t<8?.493f:.591f,u)+
        (t<8?0:bump(.583f,.749f,.852f,1.014f,u));
    float still=main?bump(24.33f,24.733f,26.511f,27.31f,t):0;
    float peek=bump(-1.845f,-1.39f,-.244f,.372f,u);
    auto& e=f.e;
    e.jaw=mix(e.jaw,.93f,taste);
    e.close*=1-taste;
    e.close=mix(e.close,.994f,sat(chew+.833f*pause));
    // The tongue clears the spoon before the jaw settles. Keep the
    // first reaction short so that he can get the F in "Fine" out.
    float savor=t<8?ss(.524f,.378f,u):1.f;
    float swallow=bell((u-.943f)/.176f)*savor;
    e.jaw+=savor*(.191f*bell((u-.396f)/.128f)+.117f*bell((u-.677f)/.156f));
    e.press+=savor*(.111f*chew+.19f*swallow);
    e.lower+=savor*.051f*chew;
    e.squint+=.123f*swallow;
    e.wry+=savor*(.058f*chew-.04f*swallow);
    e.pucker+=.18f*taste+.172f*chew;
    e.pout+=.138f*pause+.25f*chew;
    e.lift+=.148f*taste;
    e.smile*=1-.83f*taste;
    e.cheek+=.216f*chew+.101f*still;
    e.side+=.443f*chew;
    e.squint+=.16f*taste;
    e.wide+=.244f*still;
    e.inner+=.138f*still;
    e.blink=std::max(e.blink,bump(.101f,.189f,.209f,.311f,u));
    V delta=lift*(Y*43-f.bone[CHEST].z*12-f.bone[CHEST].x*24);
    // Take the carton clear of the spoon hand as the bowl comes up.
    delta+=cup.dir({24,-21,22})*bump(-.524f,-.218f,-.073f,.301f,u);
    cup.o+=delta;
    Gesture(f,1).shift(delta);
    aim(FELIX,cup.at({0,97,0}),.046f,-.26f,.809f*peek,bump(-1.981f,-1.683f,-.422f,.133f,u),-.044f);
    if(main){
        float look=bump(23.13f,23.731f,25.387f,25.782f,t);
        aim(JUNE,cup.at({0,97,0}),.031f,-.044f,.772f*look,.985f*look,.044f);
        aim(FELIX,a.eyes(JUNE),.108f,.037f,.827f*still,.98f*still,.073f);
    }
    float idle=.87f*sinf(2.481f*t)+.42f*cosf(3.419f*t);
    float wave=main?bell((t-5.179f)/.621f)+bell((t-9.46f)/.514f)+.67f*bell((t-31.683f)/.56f):0;
    Frame body=f.bone[CHEST];
    V left=unit(body.x*V{1,0,1}),front=cross(left,Y);
    V bowl=cup.at({0,153+5*idle+43*wave,0})+left*(40+5*idle+54*wave)+front*(11+14*idle);
    bowl=mix(bowl,cup.at({0,136,0})-left*19,down);
    bowl=mix(bowl,cup.at({0,90+4*idle,0})+left*(29*ss(-1.25f,-.938f,u)-21),dig);
    V approach=unit(-left*.86f-front*.41f-Y*(.15f+.534f*dig-.2f*wave));
    Frame rest=Frame::look(bowl,approach).offset({0,-13,-50});
    // Compute the lips after the nod, with the same head scale used
    // by the skin builder. The final few millimetres enter the opening.
    auto head=f.bone[HEAD];
    auto skull=f.skull(FELIX);
    Head shape(FELIX,e);
    V top=shape.skin(0,shape.mouthY,false,true).p.xyz;
    V low=shape.skin(0,shape.mouthY,false,false).p.xyz;
    V mouth=skull.at(mix(top,low,.438f));
    Frame bite=Frame::look(mouth,head.dir({-.368f,.094f,-.946f}),head.y);
    bite=bite.offset({0,-22.4f,-64});
    V path=mix(rest.z,bite.z,reach);
    V tip=mix(rest.at({0,22,81}),bite.at({0,22,81}),reach);
    tip+=Y*(sinf(pi*reach)*-23)+left*(sinf(pi*reach)*37)+front*(sinf(pi*reach)*71);
    // Roll the spoon over the lower lip as it slides out. A small
    // lift is enough to let the jaw close behind the rounded tip.
    tip+=head.y*(4.905f*bell((u-.223f)/.059f)-1.63f*bell((u-.021f)/.114f));
    Frame target=Frame::look(tip,path,mix(Y,head.y,reach)).offset({0,-22,-81});
    a.scoop=scoop;
    float nudge=main?bump(38.816f,39.725f,39.917f,40.936f,t):0;
    if(main)a.freezer=ss(40.59f,39.748f,t);
    if(nudge>0){
        // The outside of the wrist nudges the lower edge of the door.
        // Let the hinge coast through the last part of its travel.
        Frame door=freezerHinge(std::max(.872f,a.freezer));
        auto hand=spoonWrist();
        V wrist=hand.o;
        // Carry the door on the outside of the palm. The spoon and
        // fingers ride on the same rotation, clear of the hinge.
        Frame palm=Frame::look(door.at({-657+4*ss(39.766f,39.91f,t),1320,105}),
                          door.dir({-.351f,.389f,.852f}),door.dir({.75f,.65f,.024f}));
        auto axis=[&](V v){return palm.dir(hand.local(hand.o+v));};
        Frame lift{palm.at(hand.local({})),axis(X),axis(Y),axis(Z)};
        auto a0=simd_quaternion(simd_matrix(target.x,target.y,target.z));
        auto a1=simd_quaternion(simd_matrix(lift.x,lift.y,lift.z));
        auto r=simd_slerp(a0,a1,nudge);
        V arc=mix(target.at(wrist),lift.at(wrist),nudge)+Z*(sinf(pi*nudge)*96);
        target=Frame{arc,simd_act(r,X),simd_act(r,Y),simd_act(r,Z)}.offset(-wrist);
    }
    tool=target;
    cutlery(f,tool,nudge);
    f.anchor[0]=1;
    // Widen for the kitchen geography only after the spoon is clear.
    if(main){
        if(t<1.531f)a.shot={SINGLE,0,1.531f,FELIX,JUNE,-1,.4f};
        else if(t<3.722f)a.shot={WIDE,1.531f,3.722f,-1,-1,-1,.22f};
        else if(t<10.46f)a.shot.start=3.722f;
        if(t>=22.936f&&t<28.18f)a.shot={SINGLE,22.936f,28.18f,FELIX,JUNE,-1,.32f};
        else if(t>10.46f&&t<22.936f)a.shot.end=22.936f;
    }
}
} // namespace jf
