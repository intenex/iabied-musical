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
// How he holds it, solved by tools/capture/grip.py: the thumb on top of the handle, the index and
// middle finger under it, the other two curled into the palm. The forearm comes up from below.
inline Frame spoonWrist(){
    return Frame::look({-10.02f,-44.84f,-47.43f},V{.76f,.54f,.37f},V{.57f,-.26f,-.78f});
}
inline void silverware(Pose& f,Frame& spoon,float ease=0){
    Gesture hand(f,0);
    hand.move(spoon*spoonWrist());
    Grip g(f,spoon,0,{});
    g.amount=1;
    g.bend(0,{39.39f,17.24f,-35.01f},{27.55f,33.59f,-6.79f},{9.63f,20.17f,-6.16f},{-4.12f,7.39f,-8.40f});
    g.bend(1,{48.01f,4.35f,-25.13f},{36.33f,17.69f,8.02f},{13.08f,17.34f,15.74f},{-5.71f,12.74f,12.61f});
    // the two short fingers loosen a little as the weight comes off the spoon
    g.bend(2,{50.87f,-11.77f,-16.05f},{45.87f,5.15f,14.99f},{23.86f,.03f,19.76f+2*ease},{9.87f,-9.71f-2*ease,12.06f+4*ease});
    g.bend(3,{49.57f,-28.57f,-7.19f},{44.98f,-16.44f,17.85f},{26.99f,-19.21f-ease,21.67f+3*ease},{13.94f,-26.12f-3*ease,15.25f+6*ease});
    g.bend(4,{-12.87f,-16.42f,-50.94f},{-19.08f,14.12f,-41.37f},{-12.83f,35.02f,-25.47f},{4.39f,36.23f,-9.52f});
}
// What the spoon does between mouthfuls. It stands in the tub while he listens, comes out when he
// talks, and lands on the words he leans on. Seconds in the scene; the words are in the comments.
struct Beat {float t,size;};
struct Talk {float from,to;};
inline const vector<Talk>& spoonTalks(const string& id){
    static const vector<Talk> main={{1.0f,10.4f},{21.7f,28.1f},{30.6f,33.f},{38.7f,43.1f},{53.f,54.9f},{60.7f,63.1f}},
        rest={},retrain={{0,2.4f},{9.2f,10.6f}};
    return id=="05"?main:id=="05~retrain"?retrain:rest;
}
inline const vector<Beat>& spoonBeats(const string& id){
    static const vector<Beat> main={{2.4f,.45f}/*things*/,{4.75f,.95f}/*right*/,{6.3f,.6f}/*do*/,{7.5f,.8f}/*please*/,{9.6f,.5f}/*build*/,
        {10.2f,.65f}/*bomb*/,{26.55f,.35f}/*reward*/,{31.75f,.55f}/*cope*/,{32.35f,.7f}/*one*/,{41.8f,.8f}/*watch*/,{42.25f,.75f}/*every*/,
        {42.65f,1}/*step*/,{53.3f,.8f}/*Galvanic*/,{54.45f,.5f}/*Mink*/,{61.85f,.9f}/*Mink*/,{62.55f,.5f}/*wanting*/},rest={};
    return id=="05"?main:rest;
}
inline float spoonOut(const string& id,float t){
    float w=0;
    for(auto& k:spoonTalks(id))w=fmaxf(w,bump(k.from-.5f,k.from+.05f,k.to+.25f,k.to+1.05f,t));
    return w;
}
inline void cutlery(Pose& f,Frame& spoon,float nudge){
    Frame hand=spoonWrist();
    auto goal=spoon*hand;
    Gesture left(f,0);
    // The elbow hangs where the wrist is straightest, and a little below that.
    V reach=.5f*(f.bone[UPPER_L].o+goal.o),easy=goal.o-goal.z*len(left.wrist.o-left.elbow.o);
    auto pole=mix(unit(easy-reach)-.35f*Y,V{.441f,-1,-.379f},nudge);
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
    const float out=main?fmaxf(spoonOut(id,t),bump(38.4f,39.2f,40.4f,41.2f,t)):spoonOut(id,t);
    float point=0,tick=0;
    for(auto& k:spoonBeats(id)){
        point=fmaxf(point,k.size*ss(k.t-.3f,k.t-.03f,t)*ss(k.t+.95f,k.t+.16f,t));
        tick+=k.size*bell((t-k.t)/.075f);
    }
    float slow=.6f*sinf(1.31f*t)+.4f*cosf(2.17f*t+1.f);
    Frame body=f.bone[CHEST];
    V left=unit(body.x*V{1,0,1}),front=cross(left,Y);
    // in the tub, stirring now and then / in the air over it / towards the person he is talking to
    const float stir=bump(15.2f,15.8f,17.4f,18.4f,t)+bump(35.4f,36.f,37.f,37.8f,t)+bump(57.f,57.6f,58.8f,59.6f,t);
    V tub=cup.at({0,112,0})+left*(6+9*stir*cosf(5.2f*t))+front*(4+9*stir*sinf(5.2f*t));
    V air=cup.at({0,166+4*slow,0})+left*(52+3*slow)+front*(26+4*slow);
    V bowl=mix(tub,air,out)+Y*(24*sinf(pi*out)); // over the rim, not through it
    bowl+=point*(front*92+left*22+Y*34)-Y*(9*tick)+front*(7*tick);
    bowl=mix(bowl,cup.at({0,136,0})-left*19,down);
    bowl=mix(bowl,cup.at({0,90+4*slow,0})+left*(29*ss(-1.25f,-.938f,u)-21),dig);
    V approach=unit(mix(-left*.55f-front*.12f-Y*.74f,-left*.94f-front*.1f-Y*.13f,out)*(1-point)+point*(front*.5f-left*.8f+Y*.16f));
    approach=unit(mix(approach,unit(-left*.62f-front*.3f-Y*.68f),dig));
    Frame rest=Frame::look(bowl,approach).offset({0,-13,-50});
    // Compute the lips after the nod, with the same head scale used
    // by the skin builder. The final few millimetres enter the opening.
    auto head=f.bone[HEAD];
    auto skull=f.skull(FELIX);
    Head shape(FELIX,e);
    V top=shape.skin(0,shape.mouthY,false,true).p.xyz;
    V low=shape.skin(0,shape.mouthY,false,false).p.xyz;
    V mouth=skull.at(mix(top,low,.438f));
    Frame bite=Frame::look(mouth,head.dir({-.6f,.08f,-.8f}),head.y);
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
