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
// A three-point grip. The index rolls over the shank and the middle
// finger carries it from below. Turn in the wrist to present the bowl.
inline void cutlery(Pose& f,Frame& spoon,float nudge){
    Frame hand=Frame::look({-76,-29,-74},V{46,42,48},V{-1,.25f,.17f});
    auto goal=spoon*hand;
    auto pole=mix(f.bone[CHEST].dir({.88f,-1,.102f}),V{.441f,-1,-.379f},nudge);
    Gesture left(f,0);
    left.solve(goal,1,pole);
    spoon.o+=left.wrist.o-goal.o;
    Grip g(f,spoon,0,{});
    g.amount=1;
    g.bend(0,{-36,34,-26},{-9,39,-11},{8,32,-15},{12,18,-22});
    g.bend(1,{-32,15,-27},{-6,10,-10},{11,10,-19},{12,7,-35});
    g.bend(2,{-33,-3,-34},{-8,-8,-20},{5,-7,-35},{3,-3,-50});
    g.bend(3,{-39,-18,-42},{-16,-19,-34},{-6,-20,-47},{-9,-18,-60});
    g.bend(4,{-42,-5,-65},{-17,1,-75},{6,12,-68},{9,31,-54});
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
    float u=main?(t<8?t-.061f:t-24.114f):8;
    float down=bump(-1.999f,-1.563f,-1.283f,-.937f,u);
    float dig=bump(-1.548f,-1.221f,-1.045f,-.631f,u);
    float scoop=bump(-1.241f,-1.125f,-.058f,.138f,u);
    float reach=bump(-.854f,-.025f,.128f,.86f,u);
    float taste=bump(-.343f,-.122f,.047f,.288f,u);
    float pause=bump(.039f,.287f,.44f,.65f,u);
    float lift=bump(-1.953f,-1.316f,.251f,1.15f,u);
    float chew=bump(.245f,.381f,.42f,.591f,u)+
        (t<8?0:bump(.583f,.749f,.852f,1.014f,u));
    float still=main?bump(24.33f,24.733f,26.511f,27.31f,t):0;
    float peek=bump(-1.845f,-1.39f,-.244f,.372f,u);
    auto& e=f.e;
    e.jaw=mix(e.jaw,.93f,taste);
    e.close*=1-taste;
    e.close=mix(e.close,.994f,sat(chew+.833f*pause));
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
    V approach=unit(-left*.86f-front*.41f-Y*(.15f+.29f*dig-.2f*wave));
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
    Frame target=Frame::look(tip,path,mix(Y,head.y,reach)).offset({0,-22,-81});
    a.scoop=scoop;
    float nudge=main?bump(39.069f,39.725f,39.917f,40.79f,t):0;
    if(main)a.freezer=ss(40.59f,39.748f,t);
    if(nudge>0){
        // The outside of the wrist nudges the lower edge of the door.
        // Let the hinge coast through the last part of its travel.
        Frame door=freezerHinge(std::max(.872f,a.freezer));
        V point=door.at({-695+6*ss(39.766f,39.91f,t),1343,184});
        V wrist={-76,-29,-74};
        V direction=unit(V{-.164f,.947f,.504f});
        Frame lift=Frame::look(point,direction,X).turn(Z,-.34f).offset({36,-34,26});
        auto a0=simd_quaternion(simd_matrix(target.x,target.y,target.z));
        auto a1=simd_quaternion(simd_matrix(lift.x,lift.y,lift.z));
        auto r=simd_slerp(a0,a1,nudge);
        V arc=mix(target.at(wrist),lift.at(wrist),nudge)+Z*(sinf(pi*nudge)*96);
        target=Frame{arc,simd_act(r,X),simd_act(r,Y),simd_act(r,Z)}.offset(-wrist);
    }
    tool=target;
    cutlery(f,tool,nudge);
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
