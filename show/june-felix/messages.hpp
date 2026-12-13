#pragma once
#include "gesture.hpp"
#include "grip.hpp"

namespace jf {
// One movement in three cuts. The actor rotates the device around its
// long axis, then tips the top away to see it. When releasing the phone,
// his thumb has to clear the bezel before the glass can touch the table.
template<class Aim>
inline void messages(Action& a,const string& id,Aim aim){
    auto& f=a.actor[FELIX];
    if(!f.visible||!a.prop[PHONE].visible)return;
    const bool text=id=="11",scroll=id=="02";
    if(!(text||scroll||id=="12"))return;
    float t=a.time;
    float u=text?t-43.86f:(scroll?14.57f:1.313f)-t;
    float grip=ss(-.321f,-.029f,u),lift=ss(0,.609f,u),roll=ss(.059f,.486f,u);
    float thumb=ss(.135f,.342f,u);
    auto& cell=a.prop[PHONE].model;
    a.phone=ss(.135f,.313f,u);
    V rest={460,639,-210};
    float read=text?ss(50.621f,49.49f,t):scroll?ss(7.893f,6.79f,t):ss(.81f,.12f,t)*.327f;
    float accent=text?bell((t-47.587f)/.54f):scroll?bell((t-5.033f)/.477f):0;
    float swipe=scroll?bump(.331f,.594f,.651f,1.04f,t)+bump(4.886f,5.309f,5.47f,5.915f,t):0;
    float beat=ss(.15f,.58f,u);
    V hold=mix(V{403,799,36},V{335,914,42},read)+V{7,-12,7}*accent;
    hold+=V{4.1f*sinf(2.346f*t),2.5f*cosf(4.151f*t)-3*swipe,3.2f*sinf(3.5f*t)};
    V foot=mix(rest,hold,lift)+V{-18,61,-13}*sinf(pi*lift);
    V forward=mix(V{-.995f,0,.09983f},V{-.978f,.03f,.176f},beat);
    float lean=mix(.349f,.832f,read)+.017f*sinf(4.23f*t)+.047f*swipe;
    float turn=mix(-pi,-.149f+.03f*sinf(2.512f*t),roll);
    cell=Frame::look(foot,forward).turn(X,-lean*beat).turn(Z,turn);
    if(grip>.0001f){
        auto pose=cell * Frame::look({0,-29,-89},Z+.18f*Y,-Y);
        Gesture(f,1).solve(pose,grip,V{.67f,-.823f,-.894f});
        Grip palm(f,cell,1,{});
        palm.amount=grip;
        palm.phone(thumb,swipe);
    }
    float eye=text?bump(43.214f,43.405f,49.673f,49.89f,t):
              scroll?1-bump(3.064f,3.52f,5.291f,5.689f,t)-ss(7.22f,7.547f,t):ss(1.584f,.798f,t);
    float head=text?bump(43.334f,43.785f,49.827f,50.345f,t):
               scroll?1-bump(3.272f,3.948f,5.419f,5.868f,t)-ss(7.354f,7.853f,t):ss(1.946f,.987f,t);
    float line=text?ss(45.624f,47.036f,t)-ss(47.148f,47.323f,t):.37f;
    float gather=ss(.018f,.356f,u);
    aim(FELIX,cell.at({14-31*line,9,2-9*line}),-.073f,-.167f,
        (.46f+.45f*gather)*head,.992f*eye,-.039f);
    if(text){
        f.e.wide+=.18f*bump(44.26f,44.71f,45.23f,45.92f,t)+.164f*bell((t-48.076f)/.32f);
        f.e.inner+=.162f*bump(47.832f,48.292f,49.68f,50.38f,t);
    }
    // Cut in after the joke has landed, and come back to the reaction
    // before the bot's quiet last sentence.
    float in=text?45.3667f:scroll?5.711f:0;
    float out=text?48.033f:scroll?7.52f:1.986f;
    if(t>=in&&t<out)a.shot={INSERT,in,out,-1,-1,PHONE,.25f};
    else if(t<in&&a.shot.end>in)a.shot.end=in;
    else if(t>=out&&a.shot.start<out)a.shot.start=out;
}
} // namespace jf
