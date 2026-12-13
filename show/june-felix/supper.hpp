#pragma once
#include "gesture.hpp"
#include "letter.hpp"

namespace jf {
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
    float lift=main?bump(-.707f,-.07f,.183f,.804f,u):0;
    float arrival=main?ss(.64f,-.21f,t):0;
    float bite=main?bump(-.268f,-.101f,.051f,.216f,u):0;
    float look=main?bump(-1.02f,-.68f,.007f,.244f,u):0;
    float chew=main?sat(ss(.6f,.29f,t)+bump(.13f,.241f,.482f,.67f,u)
                       +bump(44.48f,44.772f,45.048f,45.573f,t)):0;
    auto& e=f.e;
    if(main){
        a.bitten=ss(.036f,.162f,u);
        a.squeeze=bump(-.246f,-.071f,.176f,.342f,u);
        float rest=bell((t-2.87f)/.224f);
        float pulse=.5f+.5f*cosf(19.6f*u+.087f);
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
        e.jaw=mix(mix(e.jaw,1.16f,bite),.141f+.213f*pulse,chew);
        e.close=mix(e.close*(1-bite),.996f,chew);
        e.press+=.222f*chew;
        e.smile*=1-.63f*lift;
        e.lift+=.16f*bite;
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
        Frame next=Frame::look(mouth,h.dir({-.242f,-.039f,1}),h.dir({-.052f,1,-.11f}));
        next.o=mouth-next.dir({-47.7f,22,-48.6f});
        next.o+=h.dir({3.6f,-.23f,1.8f+19*arrival});
        float reach=std::max(lift,arrival);
        goal=shortTurn(rest,next,reach);
        goal.o+=h.dir({17,-16,48})*sinf(pi*reach);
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
} // namespace jf
