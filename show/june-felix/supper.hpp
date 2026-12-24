#pragma once
#include "gesture.hpp"
#include "grip.hpp"
#include "letter.hpp"

namespace jf {
// How he holds the sandwich in 03, solved by tools/capture/grip.py toast: four fingers under the
// bread, the thumb on top, the forearm coming up from below. In 04 he puts it down on a plate, so
// there he keeps it from above.
inline Frame toastWrist(){
    return Frame::look({127.68f,8.20f,-10.46f},V{-.95f,-.27f,.13f},V{.30f,-.92f,.27f});
}
inline void toastFingers(Pose& f,Frame& meal,float dent){
    Grip g(f,meal,0,{});
    g.amount=1;
    g.bend(0,{57.39f,-6.21f,25.61f},{23.19f,-11.51f,28.06f},{1.02f,-8.35f,27.66f},{-17.55f,-4.84f,27.08f});
    g.bend(1,{53.76f,-12.93f,8.88f},{16.16f,-13.08f,9.49f},{-7.91f,-8.61f,8.52f},{-27.17f,-5.06f,7.75f});
    g.bend(2,{55.68f,-16.33f,-9.42f},{20.07f,-13.75f,-9.66f},{-2.42f,-8.64f,-10.84f},{-20.65f,-4.58f,-11.78f});
    g.bend(3,{60.47f,-16.65f,-27.85f},{32.44f,-13.59f,-28.23f},{14.66f,-8.29f,-29.47f},{-.76f,-3.76f,-30.52f});
    g.bend(4,{115.49f,18.23f,13.59f},{91.72f,36.38f-.3f*dent,26.56f},{68.13f,48.59f-.6f*dent,31.39f},{45.73f,55.41f-dent,29.37f});
}
template<class Aim>
inline void supper(Action& a,const string& id,Aim aim){
    if(!a.prop[SANDWICH].visible)return;
    bool main=id=="03";
    if(id.substr(0,2)!="03"&&id!="04")return;
    float t=a.time;
    auto& f=a.actor[FELIX];
    auto& meal=a.prop[SANDWICH].model;
    float scale=id=="04"?ss(29.53f,28.74f,t):1;
    if(!scale)return;
    int side=id=="04"?1:0;
    Gesture hand(f,side);
    V bind={111,44,side?-11.f:11.f};
    if(len(meal.local(hand.wrist.o)-bind)>46)return;
    // Play a small counterpoint to the dialogue: the interruption
    // before "Go on", a pause while processing the idea, a swallow.
    float u=t-23.286f;
    float lift=main?bump(-1.027f,-.061f,.081f,1.04f,u):0;
    float arrival=main?ss(.64f,-.21f,t):0;
    float bite=main?bump(-.527f,-.219f,-.009f,.217f,u):0;
    float look=main?bump(-1.02f,-.68f,.007f,.244f,u):0;
    float chew=main?sat(ss(.6f,.29f,t)+bump(.124f,.29f,.505f,.654f,u)
                       +bump(44.48f,44.772f,45.048f,45.573f,t)):0;
    auto& e=f.e;
    if(main){
        a.bitten=ss(.041f,.186f,u);
        a.squeeze=bump(-.378f,-.193f,.194f,.377f,u);
        float rest=bell((t-2.87f)/.224f);
        float pulse=.5f+.5f*cosf(15.3f*u+.812f);
        aim(FELIX,meal.o,-.082f,-.346f,.42f*look,look,.04f);
        float stuck=bump(.026f,.376f,1.353f,1.865f,u);
        aim(FELIX,a.eyes(JUNE),.16f,.063f,.676f*stuck,.969f*ss(-.053f,.189f,u)*stuck,.067f);
        e.inner+=.154f*stuck;
        e.droop+=.18f*lift;
        e.cheek+=.232f*chew+.128f*bite;
        e.side+=.14f*bite+chew*(.142f+.341f*pulse);
        e.blink=mix(e.blink,bump(.021f,.109f,.153f,.291f,u),bump(-.78f,-.431f,.56f,.895f,u));
        e.squint+=.138f*chew+.179f*bite;
        e.pout+=.14f*chew;
        e.jaw=mix(mix(e.jaw,1.125f-.246f*ss(-.19f,.036f,u),bite),.141f+.213f*pulse,chew);
        e.close=mix(e.close*(1-bite),.996f,chew);
        e.press+=.222f*chew;
        e.smile*=1-.63f*lift;
        e.lift+=.242f*bite;
        e.lower+=.679f*bite;
        e.stretch+=.227f*bite;
        f.bone[HEAD]=f.bone[HEAD].turn(X,.037f*chew*pulse-.057f*rest);
        if(t>=19.28f&&t<22.58f)a.shot.end=22.58f;
        if(t>=22.58f&&t<25.56f)a.shot={SINGLE,22.58f,25.56f,FELIX,JUNE,-1,.19f};
    }
    Frame body=f.bone[CHEST];
    float beat=main?bell((t-10.57f)/.412f)+bell((t-18.4f)/.47f)+.64f*bell((t-46.7f)/.46f):0;
    float taste=main?bump(42.8f,43.44f,44.16f,44.82f,t):0;
    float drift=(.53f*cosf(t*2.03f)+.47f*sinf(t*3.319f));
    float roll=.09f*sinf(1.051f*t)+.059f*drift-.077f*beat;
    Frame rest=meal.offset(bind).turn(Y,roll*scale).turn(Z,.088f*drift*scale).offset(-bind);
    rest.o+=body.dir({(side?-1.f:1.f)*(12*drift+14*beat),9*drift+42*beat+47*taste,
                      10*sinf(1.136f*t)+27*beat-19*taste})*scale;
    if(main&&t>49.65f){
        // He starts another bite before “Time”. Let him get just far
        // enough to see the intention, suspend it while the answer
        // sinks in, then lower both the hand and the sandwich together.
        float pause=bump(49.68f,50.62f,51.22f,52.24f,t);
        float settle=bump(51.14f,51.92f,52.62f,53.71f,t);
        rest.o+=body.dir({-8*pause,36*pause-9*settle,-13*pause});
        rest=rest.offset(bind).turn(X,.079f*pause).offset(-bind);
    }
    // Bring the open side towards the camera as he tears away.
    // Keep it in view while he chews, then let the forearm settle.
    float reveal=main?bump(.069f,.693f,1.196f,1.97f,u):0;
    if(reveal>0){
        rest=rest.turn(Y,-.225f*reveal).turn(Z,.005f*reveal).turn(X,.512f*reveal);
        float tilt=bump(.317f,.854f,1.362f,2.02f,u);
        rest=rest.turn(Y,-.481f*tilt).turn(Z,.374f*tilt);
        rest.o+=Y*(114*reveal);
    }
    Frame goal=rest;
    if(lift>0||arrival>0){
        // Derive the bite point from the animated lips. The top crust
        // squashes first, the filling following as the corner breaks away.
        Head shape(FELIX,e);
        auto skull=f.skull(FELIX);
        V top=shape.skin(0,shape.mouthY,false,true).p.xyz;
        V low=shape.skin(0,shape.mouthY,false,false).p.xyz;
        V mouth=skull.at(mix(top,low,.48f));
        auto h=f.bone[HEAD];
        Frame next=Frame::look(mouth,h.dir({-.198f,.059f,.983f}),h.dir({.069f,1,-.113f}));
        next.o=mouth-next.dir({-41.1f,22,-38.78f});
        next.o+=h.dir({.34f,1.99f,2.4f+12*arrival});
        float reach=std::max(lift,arrival);
        goal=shortTurn(rest,next,reach);
        float exit=ss(.067f,.389f,u);
        goal=goal.turn(Y,.192f*reach*std::max(exit,arrival));
        goal.o+=h.dir({6,-1,35})*sinf(pi*reach);
        goal.o+=h.dir({8,-6,25})*(exit*reach);
    }
    Frame old=hand.wrist;
    auto map=[&](V v){return goal.dir(V{dot(v,meal.x),dot(v,meal.y),dot(v,meal.z)});};
    Frame wrist{goal.at(meal.local(old.o)),map(old.x),map(old.y),map(old.z)};
    // Retain his own elbow pole except as he brings the food to his face.
    V fore=unit(old.o-f.bone[side?UPPER_R:UPPER_L].o);
    V elbow=hand.elbow.o-old.o;
    V pole=unit(elbow-fore*dot(fore,elbow));
    hand.solve(wrist,1,mix(pole,body.dir({.884f,-1,.421f}),std::max(lift,arrival)));
    goal.o+=hand.wrist.o-wrist.o;
    meal=goal;
}
// Let the weight of his lunch damp the bounce of his steps. The grip
// is rebuilt from this single rigid transform, including the thumb.
inline void steadyLunch(Take& t){
    bool carry=t.id=="04";
    if(t.id!="03"&&!carry)return;
    vector<Frame> samples;
    for(const auto& a:t.frames)samples.push_back(a.prop[SANDWICH].model);
    int n=int(samples.size());
    for(int i=0;i<n;i++){
        auto& a=t.frames[i];
        float pass=carry?bump(.032f,.674f,3.144f,3.835f,a.time)
                        :bump(23.81f,24.29f,25.691f,26.316f,a.time);
        if(!pass)continue;
        auto& food=a.prop[SANDWICH].model;
        V center{};
        Q q{},ref=simd_quaternion(simd_matrix(food.x,food.y,food.z)).vector;
        float total=0;
        for(int j=std::max(0,i-10);j<=std::min(n-1,i+10);j++){
            auto& p=samples[j];
            float w=bell((j-i)*(carry?.179f:.254f));
            auto r=simd_quaternion(simd_matrix(p.x,p.y,p.z)).vector;
            q+=r*(simd_dot(r,ref)<0?-w:w);
            center+=p.o*w;
            total+=w;
        }
        auto r=simd_quaternion(simd_normalize(q));
        food=shortTurn(food,{center/total,simd_act(r,X),simd_act(r,Y),simd_act(r,Z)},pass*.938f);
    }
}
// Rebuild the pinch after the walk. Smoothing the sandwich and
// the finger bones separately cuts the inside corner of a quick turn.
inline void carryLunch(Action& a,const string& id){
    bool plate=id=="04";
    float fall=0;
    // Leave room for the handset beside the saucer. The bread follows
    // the plate only as he sets it down, never on the walk past the chair.
    if(a.prop[PLATE].visible&&a.prop[PLATE].model.o.y<635){
        constexpr V shift={-18,0,-8};
        a.prop[PLATE].model.o+=shift;
        if(a.prop[SANDWICH].visible){
            auto& food=a.prop[SANDWICH].model;
            float set=plate?ss(29.746f,30.226f,a.time):1;
            food.o+=(shift-Y*2.72f)*set;
            food=food.turn(Y,-.309f*set);
            if(plate){
                // Centre the sandwich while it is still supported.
                // The last few centimetres are a short free fall.
                float dt=a.time-30.281f;
                float down=std::max(dt,0.f);
                float height=std::max(0.f,35.f-43.f*dt-4905.f*down*down);
                V at=a.prop[PLATE].model.o+Y*(9.28f+height);
                // The wrist follows through without dropping with the bread.
                fall=std::max(0.f,35.f-43.f*down-height);
                food.o=mix(food.o,at,ss(-.331f,-.015f,dt));
            }
        }
    }
    if((!plate&&!id.starts_with("03"))||!a.prop[SANDWICH].visible||!a.actor[FELIX].visible)return;
    float t=a.time;
    constexpr float clearPlate=31.124f;
    if(plate&&t>clearPlate)return;
    auto& p=a.actor[FELIX];
    auto& meal=a.prop[SANDWICH].model;
    if(id=="03"){
        float u=t-23.286f;
        auto head=p.bone[HEAD];
        // Seat the corner between his lips just before the bread gives.
        meal.o+=head.dir({0,.125f,-4.29f})*bump(-.237f,-.106f,.024f,.153f,u);
    }
    if(plate){
        // During the quick turn at the door, carry the sandwich in
        // front of his ribs. The holding hand follows the same arc.
        float turn=bump(.657f,.897f,1.681f,2.014f,t);
        meal.o+=p.bone[CHEST].dir({-17,4,34})*turn;
    }
    if(!plate){
        Gesture left(p,0);
        auto goal=meal*toastWrist();
        // The elbow hangs where the wrist is straightest, and a little below that.
        V reach=.5f*(p.bone[UPPER_L].o+goal.o),easy=goal.o-goal.z*len(left.wrist.o-left.elbow.o);
        left.solve(goal,1,unit(easy-reach)-.35f*Y);
        meal.o+=left.wrist.o-goal.o;
        left.move(meal*toastWrist());
        toastFingers(p,meal,.878f*ss(.758f,1.021f,a.bitten));
        p.anchor[0]=1;
        return;
    }
    int side=1;
    float sign=-1;
    // Slide the thumb clear of the bottom crust before bringing it
    // up. Unweight the other fingers in sequence. Finish the reach
    // above the plate, then let the forearm settle onto the table.
    float slide=ss(30.165f,30.36f,t);
    float lift=ss(30.272f,30.444f,t);
    float off=ss(30.423f,clearPlate,t);
    // Let the pad roll under the rounded edge before it lifts.
    float thumb=1.28f*slide+12*lift-1.91f*bump(.446f,.811f,.86f,1.f,slide);
    V shift={37*slide,6.5f*lift+fall,5*lift};
    auto goal=meal*Frame::look(V{111,44,sign*11}+shift,-X+.216f*Y,Y);
    Gesture hand(p,side);
    V relaxed[5][4];
    for(int j=0;j<5;j++)for(int k=0;k<4;k++)
        relaxed[j][k]=hand.wrist.local(hand.finger[j][k].xyz);
    hand.move(shortTurn(goal,hand.wrist,off));
    Grip grip(p,meal,side,{});
    grip.amount=1;
    grip.holdToast(sign);
    for(int j=0;j<5;j++)for(int k=0;k<4;k++){
        V move=shift;
        float release=ss(30.219f+.005f*j,30.431f+.01f*j,t);
        if(j==4)move+=V{8.97f*slide,thumb,0}*(k/3.f);
        // Lift from the first knuckle. The shorter end segment should
        // trail the middle one as the bread drops away from the hand.
        else move.y+=11*release*(k==0?0:k==1?.5f:k==2?.853f:1);
        auto& q=hand.finger[j][k];
        V hold=goal.local(q.xyz+meal.dir(move));
        q.xyz=hand.wrist.at(mix(hold,relaxed[j][k],off));
    }
    hand.shift(Y*(80*sinf(pi*off))+meal.x*(32*bump(30.475f,30.601f,30.638f,30.931f,t)));
    p.anchor[side]=1-off;
}
} // namespace jf
